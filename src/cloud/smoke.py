"""Exercise the production engine over loopback with no cloud credentials."""
import argparse
import json
import os
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import onnxruntime as ort
import uvicorn

from .api import create_api
from .engine import Engine


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("model_dir", type=Path)
    parser.add_argument("--serve", action="store_true", help="host one benchmark round for src/benchmark/server.mjs")
    args = parser.parse_args()
    ort.preload_dlls(directory="")
    if args.serve:
        print(json.dumps({"pid": os.getpid()}), flush=True)
        sys.stdin.readline()  # the parent takes its memory baseline before the model loads
    engine = Engine(args.model_dir)
    slots = iter(range(1, 65 if args.serve else 3))
    app = create_api(engine, lambda: next(slots, None), "loopback")
    server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        worker = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        worker.start()
        try:
            while not server.started:
                if not worker.is_alive():
                    raise RuntimeError("Loopback server failed")
                time.sleep(0.02)
            port = sock.getsockname()[1]
            if args.serve:
                print(json.dumps({"port": port, "seconds": engine.info["load_s"]}), flush=True)
                sys.stdin.read()  # serve until the parent closes the pipe
            else:
                subprocess.run(["node", "src/cloud/measure.mjs", "--loopback", str(port)], check=True)
        finally:
            server.should_exit = True
            worker.join(timeout=5)


if __name__ == "__main__":
    main()
