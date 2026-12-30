import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { TOTP, Secret } from "otpauth";
export type Account = {
  email: string;
  salt: string;
  hash: string;
  secret: string;
};
export function otp(a: Account) {
  return new TOTP({
    issuer: "Shreeji",
    label: a.email,
    secret: Secret.fromBase32(a.secret),
  });
}
const derive = promisify(scrypt);
export async function makeAccount(email: string, password: string) {
  const salt = randomBytes(24).toString("hex");
  return {
    email,
    salt,
    hash: ((await derive(password, salt, 64)) as Buffer).toString("hex"),
    secret: new Secret({ size: 20 }).base32,
  };
}
export async function authenticate(accounts: Account[], body: any) {
  const { email, password, code } = body ?? {};
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code)
  )
    return null;
  const a = accounts.find((x) => x.email === email.toLowerCase().trim());
  const derived = (await derive(
    password,
    a?.salt ?? accounts[0].salt,
    64,
  )) as Buffer;
  if (!a || !timingSafeEqual(derived, Buffer.from(a.hash, "hex"))) return null;
  const timestamp = Date.now();
  const delta = otp(a).validate({ token: code, window: 1, timestamp });
  return delta === null
    ? null
    : { email: a.email, step: Math.floor(timestamp / 30000) + delta };
}
