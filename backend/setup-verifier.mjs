import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const win = process.platform === "win32";
const local = win
  ? ".local-verify/Scripts/python.exe"
  : ".local-verify/bin/python";
const python = existsSync(local) ? local : win ? "python" : "python3";
function run(exe, args) {
  execFileSync(exe, args, { stdio: "inherit" });
}
if (!existsSync(local) || process.env.RENDER) {
  run(python, [
    "-m",
    "pip",
    "install",
    "--no-cache-dir",
    "--only-binary=:all:",
    "--target",
    ".local-deps",
    "--upgrade",
    "--require-hashes",
    "-r",
    "backend/verify.lock",
  ]);
}
run(python, ["-I", "-B", "-W", "ignore", "backend/verify.py", "--ready"]);
if (process.env.npm_lifecycle_event === "prebuild") {
  run(process.execPath, ["--import", "tsx", "--test", "tests/signature.test.ts"]);
}
