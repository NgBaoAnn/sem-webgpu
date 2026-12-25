"""Pinned one-turn Qwen inference. No Modal account needed to test the engine."""
import hashlib
import json
import subprocess
import tempfile
import time
from collections import Counter
from pathlib import Path
from urllib.request import urlretrieve

SPEC = json.loads(Path(__file__).with_name("model.json").read_text())
GEN = SPEC["generation"]


def verify(root):
    for name, expected in SPEC["sha256"].items():
        with (root / name).open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                raise ValueError(f"SHA-256 mismatch: {name}")


def download(root):
    base = f"https://huggingface.co/{SPEC['model']}/resolve/{SPEC['revision']}"
    for name in SPEC["sha256"]:
        path = root / name
        path.parent.mkdir(exist_ok=True, parents=True)
        urlretrieve(f"{base}/{name}", path)
    verify(root)


def profile_ops(events):
    counts = Counter()
    for event in events:
        args = event.get("args", {})
        if event["cat"] == "Node" and args.get("provider") and args.get("op_name"):
            counts[args["provider"], args["op_name"]] += 1
    if not counts["CUDAExecutionProvider", "MatMulNBits"]:
        raise RuntimeError("No q4 MatMulNBits on CUDA in the ONNX trace")
    return {provider: {op: n for (p, op), n in counts.items() if p == provider}
            for provider in sorted({p for p, _ in counts})}


class Engine:
    def __init__(self, root):
        import numpy as np
        import onnxruntime as ort
        import tokenizers
        from jinja2.sandbox import ImmutableSandboxedEnvironment

        start = time.monotonic()
        verify(root)
        load_start = time.monotonic()
        self.tokenizer = tokenizers.Tokenizer.from_file(str(root / "tokenizer.json"))
        template = json.loads((root / "tokenizer_config.json").read_text("utf8"))["chat_template"]
        self.chat = ImmutableSandboxedEnvironment(trim_blocks=True, lstrip_blocks=True).from_string(template)
        gpu = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,driver_version", "--format=csv,noheader", "-i", "0"],
            text=True,
        ).strip()
        with tempfile.TemporaryDirectory() as tmp:
            opts = ort.SessionOptions()
            opts.enable_profiling = True
            opts.profile_file_prefix = str(Path(tmp) / "probe")
            self.session = ort.InferenceSession(
                str(root / "onnx/model_q4.onnx"), opts, providers=["CUDAExecutionProvider"]
            )
            if self.session.get_providers()[0] != "CUDAExecutionProvider":
                raise RuntimeError("CUDA is unavailable")
            self.session.disable_fallback()
            load_s = time.monotonic() - load_start
            self.cache_names = {
                v.name.replace("present.", "past_key_values."): v.name
                for v in self.session.get_outputs() if v.name.startswith("present.")
            }
            # Profile prefill and one decode step on the same session used for requests.
            probe = self.tokens(self.encode("Test"))
            next(probe)
            next(probe)
            probe.close()
            trace = json.loads(Path(self.session.end_profiling()).read_text("utf8"))
            ops = profile_ops(trace)
        self.info = dict(**SPEC, gpu=gpu, onnxruntime=ort.__version__, numpy=np.__version__,
                         tokenizers=tokenizers.__version__, probe_ops=ops,
                         load_s=load_s, init_s=time.monotonic() - start)

    def encode(self, prompt):
        text = self.chat.render(messages=[{"role": "user", "content": prompt}],
                                add_generation_prompt=True)
        return self.tokenizer.encode(text, add_special_tokens=False).ids

    def tokens(self, ids):
        import numpy as np
        # Keep KV tensors on the GPU across steps, never across requests.
        cache = {}
        past = 0
        for _ in range(GEN["max_new_tokens"]):
            total = past + len(ids)
            io = self.session.io_binding()
            io.bind_cpu_input("input_ids", np.array([ids], dtype=np.int64))
            io.bind_cpu_input("attention_mask", np.ones((1, total), dtype=np.int64))
            io.bind_cpu_input("position_ids", np.arange(past, total, dtype=np.int64)[None, :])
            for name, output in self.cache_names.items():
                if past:
                    io.bind_ortvalue_input(name, cache[name])
                else:
                    io.bind_cpu_input(name, np.empty((1, 2, 0, 64), dtype=np.float32))
                io.bind_output(output, "cuda")
            io.bind_output("logits", "cpu")
            self.session.run_with_iobinding(io)
            *values, logits = io.get_outputs()
            cache = dict(zip(self.cache_names, values, strict=True))
            token = int(logits.numpy()[0, -1].argmax())
            if token in GEN["eos_token_id"]:
                return
            yield token
            past, ids = total, [token]


if __name__ == "__main__":
    import sys
    download(Path(sys.argv[1]))
