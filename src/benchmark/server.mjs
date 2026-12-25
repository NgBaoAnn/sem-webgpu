import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { capture } from "../cloud/stream.mjs";
import { watchMemory } from "./memory.mjs";

// Arm A on a laptop: one Python process hosting the CUDA API on 127.0.0.1.
export async function startServer(memory, info) {
  const child = spawn(process.env.B1_PYTHON || "python", ["-m", "src.cloud.smoke", "public/models/qwen", "--serve"],
    { stdio: ["pipe", "pipe", "ignore"] });
  const exited = new Promise(resolve => child.once("close", resolve).once("error", resolve));
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const next = async () => {
    const { value, done } = await Promise.race([lines.next(), exited.then(() => ({ done: true }))]);
    if (done) throw Error("CUDA API did not start. Check B1_PYTHON and run python -m src.cloud.smoke public/models/qwen");
    return JSON.parse(value);
  };
  let watcher, active;
  async function close() {
    await watcher?.stop();
    child.stdin.end();
    await exited;
  }
  try {
    const { pid } = await next();
    watcher = await watchMemory(async () => [pid], () => active ?? "load", memory, info);
    child.stdin.write("load\n");
    const { port, seconds } = await next();
    info.load = { seconds };
    return { close, run: task => { active = task.id; return capture(task, { port }); } };
  } catch (error) {
    await close();
    throw error;
  }
}
