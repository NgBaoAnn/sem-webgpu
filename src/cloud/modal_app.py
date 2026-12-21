"""Run only via modal serve after checking the workspace budget."""
import os
import re
from pathlib import Path

import modal

DIR = Path(__file__).parent
app = modal.App("sem-webgpu-q4")
ledger = modal.Dict.from_name("sem-webgpu-q4-slots", create_if_missing=True)
campaign = os.getenv("B1_BUDGET_ID", "")
if modal.is_local() and (
    not re.fullmatch(r"[a-zA-Z0-9_-]{1,48}", campaign)
    or not float(os.getenv("B1_CREDIT_USD", "0")) >= 1
    or os.getenv("B1_ZERO_SPEND_CONFIRMED") != "yes"
):
    raise RuntimeError("Check credits, set the zero spend limit and confirm the budget per README.")

image = (
    modal.Image.from_registry("nvidia/cuda:12.8.1-cudnn-runtime-ubuntu22.04", add_python="3.12")
    .pip_install_from_requirements(str(DIR / "requirements.txt"))
    .add_local_file(DIR / "model.json", "/root/src/cloud/model.json", copy=True)
    .add_local_file(DIR / "engine.py", "/root/src/cloud/engine.py", copy=True)
    .run_commands("python /root/src/cloud/engine.py /opt/qwen")
    .add_local_python_source("src.cloud")
)


def reserve():
    # Named ledger survives a cold start. Never release a slot after a failed request.
    key = os.environ["B1_BUDGET_ID"]
    slot = ledger.get(key, 0) + 1
    if slot > 64 or not ledger.put((key, slot), True, skip_if_exists=True):
        return None
    ledger.put(key, slot)
    return slot


@app.cls(image=image, gpu="T4", cpu=(2, 2), memory=(8192, 8192), min_containers=0,
         max_containers=1, scaledown_window=60, timeout=90, startup_timeout=180,
         retries=0, env={"B1_BUDGET_ID": campaign})
class Qwen:
    @modal.enter()
    def setup(self):
        from src.cloud.engine import Engine

        self.engine = Engine(Path("/opt/qwen"))

    @modal.asgi_app(requires_proxy_auth=True)
    def web(self):
        from src.cloud.api import create_api

        return create_api(self.engine, reserve, "modal")
