import { execFile, execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

const exec = promisify(execFile);

// Whole-GPU figure: Windows does not report NVIDIA memory per process.
export const vram = () => Number(execFileSync("nvidia-smi", ["--query-gpu=memory.used",
  "--format=csv,noheader,nounits", "-i", "0"], { encoding: "utf8" })) * 1024 ** 2 / 1e6;

// Laptop drivers move the GPU clock between sessions, which changes the results. Log it with every round.
export function watchGpu() {
  const samples = [];
  const helper = spawn("nvidia-smi", ["--query-gpu=pstate,clocks.sm,power.draw,temperature.gpu",
    "--format=csv,noheader,nounits", "-i", "0", "-lms", "500"], { stdio: ["ignore", "pipe", "ignore"] });
  createInterface({ input: helper.stdout }).on("line", line => {
    const [pstate, sm_mhz, power_w, temp_c] = line.split(",").map(s => s.trim());
    samples.push({ ms: performance.now(), pstate, sm_mhz: Number(sm_mhz), power_w: Number(power_w), temp_c: Number(temp_c) });
  });
  return { samples, stop: () => helper.kill() };
}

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
