import { randomBytes } from "node:crypto";
import qr from "qrcode";
import { makeAccount, otp } from "./auth.ts";
import { writeFileSync, mkdirSync } from "node:fs";
const email = process.argv[2]?.toLowerCase().trim();
if (!email || !/^\S+@\S+\.\S+$/.test(email) || !process.stdout.isTTY)
  throw Error("Run npm run staff -- staff@example.org in a private terminal");
const password = randomBytes(18).toString("base64url");
const account = await makeAccount(email, password);
mkdirSync(".local-staff", { recursive: true, mode: 0o700 });
const path = ".local-staff/" + randomBytes(8).toString("hex") + ".json";
const image = await qr.toString(otp(account).toString(), {
  type: "terminal",
  small: true,
});
writeFileSync(path, JSON.stringify([account]), { mode: 0o600, flag: "wx" });
console.log(
  "Scan this with your authenticator, save the password privately and clear terminal history. Never share these in chat.",
);
console.log(image);
console.log("Password:", password);
console.log("Private STAFF_USERS file:", path);
