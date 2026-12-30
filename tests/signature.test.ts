import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { samplePdf } from "./pdf.ts";
import { verifySignature } from "../backend/signature.ts";

test("Offline PDF signature checks distinguish intact, unsigned, untrusted, incomplete and changed files", async () => {
  const win = process.platform === "win32";
  const local = win
    ? ".local-verify/Scripts/python.exe"
    : ".local-verify/bin/python";
  const python = existsSync(local) ? local : win ? "python" : "python3";
  const output = execFileSync(
    python,
    ["-I", "-B", "-W", "ignore", "tests/signatures.py"],
    { input: samplePdf(), timeout: 25000, windowsHide: true },
  );
  assert.deepEqual(output.toString().trim().split(/\s+/), [
    "unsigned",
    "untrusted",
    "trusted",
    "evidence",
    "invalid",
  ]);
  assert.equal(
    ((await verifySignature(Buffer.from("invalid"))) as any).state,
    "unsupported",
  );
});
