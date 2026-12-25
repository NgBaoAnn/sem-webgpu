import { execFile, execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

const exec = promisify(execFile);

// Whole-GPU figure: Windows does not report NVIDIA memory per process.
export const vram = () => Number(execFileSync("nvidia-smi", ["--query-gpu=memory.used",
  "--format=csv,noheader,nounits", "-i", "0"], { encoding: "utf8" })) * 1024 ** 2 / 1e6;

async function rssMac(pids) {
  const { stdout } = await exec("ps", ["-o", "rss=", "-p", pids.join(",")], { encoding: "utf8" });
  return stdout.trim().split(/\s+/).reduce((sum, kb) => sum + Number(kb), 0) * 1024 / 1e6;
}

// One helper per session: starting PowerShell for each sample would disturb the timings.
function rssWindows() {
  const helper = spawn("powershell", ["-NoProfile", "-Command", "while ($l = [Console]::In.ReadLine()) { $s = 0;" +
    "foreach ($p in Get-Process -Id ($l -split ',') -ErrorAction SilentlyContinue) { $s += $p.WorkingSet64 };" +
    "[Console]::Out.WriteLine($s) }"], { stdio: ["pipe", "pipe", "ignore"] });
  const lines = createInterface({ input: helper.stdout })[Symbol.asyncIterator]();
  return {
    async read(pids) {
      helper.stdin.write(pids.join(",") + "\n");
      const { value, done } = await lines.next();
      if (done || !(Number(value) > 0)) throw Error("No working set sample");
      return Number(value) / 1e6;
    },
    close: () => helper.stdin.end(),
  };
}

// Resolves after the baseline sample, then keeps sampling until stop().
export async function watchMemory(getPids, phase, memory, env) {
  const windows = process.platform === "win32" ? rssWindows() : null;
  env.memory_method = "process RSS sum via " + (windows ? "WorkingSet64" : "ps") + ", decimal MB, 250 ms sleep";
  const sample = async label => {
    const pids = await getPids();
    memory.push({ ms: performance.now(), phase: label ?? phase(), mb: windows ? await windows.read(pids) : await rssMac(pids) });
  };
  await sample("baseline");
  let sampling = true;
  const loop = (async () => {
    while (sampling) {
      await sleep(250);
      if (sampling) await sample();
    }
  })().catch(() => { env.memory_error = "RSS sampling interrupted"; });
  return { async stop() { sampling = false; await loop; windows?.close(); } };
}
