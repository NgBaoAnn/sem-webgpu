"""SSE protocol used both on Modal and by the local integration test."""
import json
import uuid
from threading import Lock

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from tokenizers.decoders import DecodeStream

from .engine import GEN


class Request(BaseModel):
    prompt: str = Field(min_length=1, max_length=2048)


def event(kind, **data):
    return f"data: {json.dumps(dict(type=kind, **data), ensure_ascii=False)}\n\n"


def create_api(engine, reserve, deployment):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    container = uuid.uuid4().hex
    lock = Lock()
    requests = 0

    @app.post("/generate")
    def generate(request: Request):
        nonlocal requests
        if not request.prompt.strip():
            raise HTTPException(422, "Empty prompt")
        ids = engine.encode(request.prompt)
        if len(ids) > 512:
            raise HTTPException(422, "Input exceeds 512 tokens")
        with lock:
            slot = reserve()
            if not slot:
                raise HTTPException(429, "Session limit")
            requests += 1
            cold = requests == 1

        def stream():
            yield event("meta", **engine.info, deployment=deployment, container=container,
                        cold_start=cold, slot=slot, input_ids=ids)
            output = []
            decoder = DecodeStream(skip_special_tokens=True)
            try:
                for token in engine.tokens(ids):
                    output.append(token)
                    yield event("token", id=token, delta=decoder.step(engine.tokenizer, token) or "")
                yield event("done", count=len(output), text=engine.tokenizer.decode(output),
                            finish="length" if len(output) == GEN["max_new_tokens"] else "eos")
            except Exception as exc:
                yield event("error", code=type(exc).__name__)

        return StreamingResponse(stream(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-store, no-transform",
                                          "X-Accel-Buffering": "no"})

    return app
