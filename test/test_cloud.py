import importlib
import json
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from tokenizers import Tokenizer, models

from src.cloud.api import create_api
from src.cloud.engine import profile_ops


class FakeEngine:
    info = {}
    tokenizer = Tokenizer(models.WordLevel({"ok": 1}))

    def encode(self, prompt):
        return [1] * len(prompt)

    def tokens(self, ids):
        yield 1


class CloudTest(unittest.TestCase):
    def test_api(self):
        slots = iter([1, 2])
        client = TestClient(create_api(FakeEngine(), lambda: next(slots, None), "loopback"))
        for prompt in ["", " ", "x" * 513]:
            self.assertEqual(client.post("/generate", json={"prompt": prompt}).status_code, 422)
        for cold in [True, False]:
            response = client.post("/generate", json={"prompt": "test"})
            self.assertTrue(response.headers["content-type"].startswith("text/event-stream"))
            frames = [json.loads(s[6:]) for s in response.text.strip().split("\n\n")]
            self.assertEqual(frames[0]["cold_start"], cold)
            self.assertEqual(frames[1]["id"], 1)
            self.assertEqual(frames[2]["text"], "ok")
        self.assertEqual(client.post("/generate", json={"prompt": "test"}).status_code, 429)

    def test_no_cuda_q4(self):
        with self.assertRaises(RuntimeError):
            profile_ops([{"cat": "Node", "args": {"provider": "CPUExecutionProvider",
                                                   "op_name": "MatMulNBits"}}])

    def test_modal_limit_offline(self):
        with patch.dict("os.environ", {"B1_BUDGET_ID": "unit", "B1_CREDIT_USD": "1",
                                       "B1_ZERO_SPEND_CONFIRMED": "yes"}):
            app = importlib.import_module("src.cloud.modal_app")

            class Ledger(dict):
                def put(self, key, value, skip_if_exists=False):
                    if skip_if_exists and key in self:
                        return False
                    self[key] = value
                    return True

            with patch.object(app, "ledger", Ledger()):
                self.assertEqual([app.reserve() for _ in range(64)], list(range(1, 65)))
                self.assertIsNone(app.reserve())
