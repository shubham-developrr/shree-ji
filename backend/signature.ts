import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
const local =
  process.platform === "win32"
    ? ".local-verify/Scripts/python.exe"
    : ".local-verify/bin/python";
const python = existsSync(local)
  ? local
  : process.platform === "win32"
    ? "python"
    : "python3";
let busy = 0;
export async function verifySignature(pdf: Buffer) {
  if (busy >= 2) return { error: "limit" };
  busy++;
  try {
    return await new Promise((resolve) => {
      const child = execFile(
        python,
        ["-I", "-B", "-W", "ignore", "backend/verify.py"],
        {
          windowsHide: true,
          timeout: 11000,
          killSignal: "SIGKILL",
          maxBuffer: 65536,
          env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
        },
        (err, stdout) => {
          try {
            if (err) throw err;
            const result = JSON.parse(stdout);
            resolve({ ...result, checkedAt: new Date().toISOString() });
          } catch {
            resolve({ error: "offline" });
          }
        },
      );
      child.stdin?.on("error", () => {});
      child.stdin?.end(pdf);
    });
  } finally {
    busy--;
  }
}
