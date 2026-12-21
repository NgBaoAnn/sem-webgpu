// Optional cross-check using Transformers.js and local files only.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve, basename, dirname } from "node:path";
import { deepStrictEqual } from "node:assert";
import { events } from "../src/cloud/stream.mjs";

const [modelDir, run, prefix = "."] = process.argv.slice(2);
const require = createRequire(resolve(prefix, "package.json"));
const { AutoTokenizer, env } = require("@huggingface/transformers");
env.allowRemoteModels = false;
env.localModelPath = dirname(resolve(modelDir)) + "/";
const tokenizer = await AutoTokenizer.from_pretrained(basename(modelDir));
for (const name of readdirSync(join(run, "raw")).filter(n => n.endsWith(".json"))) {
  const raw = JSON.parse(readFileSync(join(run, "raw", name)));
  const frames = [...events(raw)];
  const text = tokenizer.apply_chat_template([{ role: "user", content: raw.prompt }],
    { add_generation_prompt: true, tokenize: false });
  const ids = Array.from(tokenizer(text, { add_special_tokens: false }).input_ids.data, Number);
  deepStrictEqual(ids, frames[0].data.input_ids);
  const output = frames.filter(e => e.data.type === "token").map(e => e.data.id);
  deepStrictEqual(tokenizer.decode(output, { skip_special_tokens: true }), frames.at(-1).data.text);
  console.log(raw.id, ids.length, "input IDs match,", output.length, "output IDs decode correctly");
}
