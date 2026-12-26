import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

// A pid on stdin raises that window unless it is already in front. Every line answers with the foreground pid.
// The ALT tap is what lets a background process call SetForegroundWindow on Windows.
const script = `
Add-Type -Namespace B1 -Name W -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
'@
function Get-Front { $q = 0; [void][B1.W]::GetWindowThreadProcessId([B1.W]::GetForegroundWindow(), [ref]$q); $q }
while ($l = [Console]::In.ReadLine()) {
  $p = [int]$l
  if ($p -gt 0 -and (Get-Front) -ne $p) {
    $h = (Get-Process -Id $p).MainWindowHandle
    if ([B1.W]::IsIconic($h)) { [void][B1.W]::ShowWindow($h, 9) }
    [B1.W]::keybd_event(18, 0, 0, [UIntPtr]::Zero)
    [void][B1.W]::SetForegroundWindow($h)
    [B1.W]::keybd_event(18, 0, 2, [UIntPtr]::Zero)
    Start-Sleep -Milliseconds 500
  }
  [Console]::Out.WriteLine((Get-Front))
}`;

// Windows gives a browser behind other windows far less GPU, so the benchmark must know which one is in front.
export function windowsFocus() {
  const helper = spawn("powershell", ["-NoProfile", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")],
    { stdio: ["pipe", "pipe", "ignore"] });
  const lines = createInterface({ input: helper.stdout })[Symbol.asyncIterator]();
  const ask = async pid => {
    helper.stdin.write(pid + "\n");
    return Number((await lines.next()).value);
  };
  return { raise: async pid => await ask(pid) === pid, current: () => ask(0), close: () => helper.stdin.end() };
}
