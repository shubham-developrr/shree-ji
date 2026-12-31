import { randomInt } from "node:crypto";
import { validAddress, type Mailer } from "./email.ts";
import { alertSettings, seal as sealAddress } from "./push.ts";
import { intake } from "../src/intake.ts";
import { services } from "../src/catalog.ts";
import { verifySignature } from "./signature.ts";
import { seal, unseal, openPdf } from "./documents.ts";
import { validatePublish, validService } from "./content.ts";
type RPC = (
  a: string,
  p: Record<string, unknown>,
  actor: string | null,
  client: string,
) => Promise<any>;
const encode = (s: string) => new TextEncoder().encode(s);
async function mac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return [
    ...new Uint8Array(await crypto.subtle.sign("HMAC", key, encode(value))),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function handle(
  input: any,
  actor: string | null,
  ip: string,
  secret: string,
  upi: boolean,
  run: RPC,
  mail?: Mailer,
) {
  const { action: a, payload: source = {} } = input;
  if (
    typeof a !== "string" ||
    !secret ||
    !source ||
    JSON.stringify(a === "create" ? { ...source, files: undefined } : source)
      .length >
      (a === "publish" && actor ? 1100000 : a === "create" ? 10000 : 1800)
  )
    return { error: "invalid" };
  if (a === "publish") {
    if (!actor) return { error: "forbidden" };
    let payload;
    try {
      payload = await validatePublish(source);
    } catch {
      return { error: "invalid" };
    }
    return run(a, payload, actor, await mac(secret, "client:" + ip));
  }
  if ((a === "rate" || a === "guide") && !validService(source.service))
    return { error: "invalid" };
  const p = { ...source };
  delete p.digest;
  delete p.newref;
  delete p.pdfs;
  delete p.template;
  if (a === "create") {
    const service = services.find((s) => s.id === p.service);
    if (service)
      p.template = {
        hi: service.hi,
        en: service.en,
        form: intake(service.id, p.variant),
      };
  }
  const code = String(p.code || "");
  delete p.code;
  const client = await mac(secret, "client:" + ip);
  let issue = "";
  if (a === "create" || a === "rotate") {
    const id = a === "create" ? p.key : crypto.randomUUID();
    if (typeof id !== "string" || !/^[-a-f0-9]{36}$/i.test(id))
      return { error: "invalid" };
    const digits = async (label: string) =>
      String(BigInt("0x" + (await mac(secret, label + id)))).slice(-12);
    issue = await digits("private");
    if (a === "create") p.newref = await digits("ref");
  }
  if (
    ["track", "report", "ticket", "appointment", "alerts", "email"].includes(
      a,
    ) &&
    !/^\d{12}$/.test(code)
  )
    return { error: "access" };
  if (a === "email") {
    const { ref, mode } = source;
    if (
      typeof ref !== "string" ||
      !/^\d{12}$/.test(ref) ||
      !["start", "verify", "check", "off"].includes(mode)
    )
      return { error: "invalid" };
    if (!mail && (mode === "start" || mode === "verify"))
      return { error: "offline" };
    const lang = source.lang === "en" ? "en" : "hi";
    const data: Record<string, unknown> = {
      ref,
      mode,
      lang,
      digest: await mac(secret, "verify:" + ref + ":" + code),
    };
    const pin =
      mode === "start" ? String(randomInt(100000, 1000000)) : source.pin;
    if (mode === "start" || mode === "verify") {
      if (typeof pin !== "string" || !/^\d{6}$/.test(pin))
        return { error: "emailPin" };
      data.proof = await mac(secret, "mail-pin:" + ref + ":" + pin);
    }
    if (mode === "start") {
      if (!validAddress(source.email) || source.consent !== true)
        return { error: "invalid" };
      data.addressKey = await mac(
        secret,
        "mail-address:" + source.email.toLowerCase(),
      );
      data.sealed = sealAddress(
        { email: source.email },
        secret,
        ref + ":email",
      );
    }
    const state = await run(a, data, actor, client);
    if (state.error) return state;
    if (mode === "start" && state.pending && mail) {
      try {
        await mail(source.email, lang, "verify", pin);
      } catch (e) {
        return {
          error:
            e instanceof Error && e.message === "limit"
              ? "limit"
              : "emailFailed",
        };
      }
    }
    return { ...state, available: !!mail };
  }
  if (a === "alerts") {
    try {
      Object.assign(p, alertSettings(p, secret));
      delete p.subscription;
    } catch {
      return { error: "invalid" };
    }
  }
  if (a === "report" && !upi) return { error: "forbidden" };
  if (issue || code)
    p.digest = await mac(
      secret,
      "verify:" + (p.newref || p.ref) + ":" + (issue || code),
    );
  if (a === "create" && p.files !== undefined) {
    try {
      Object.assign(p, await seal(p.files, secret, p.newref));
    } catch {
      return { error: "documents" };
    }
  }
  if (
    ["viewScan", "reviewScan", "downloadPdf", "verifyPdf"].includes(a) &&
    (!actor ||
      typeof p.ref !== "string" ||
      !/^\d{12}$/.test(p.ref) ||
      !Number.isInteger(p.index) ||
      p.index < 0 ||
      p.index > 4)
  )
    return { error: "forbidden" };
  const result = await run(a, p, actor, client);
  if (a === "verifyPdf" && result.encrypted) {
    try {
      return await verifySignature(
        openPdf(result.encrypted, secret, p.ref, p.index),
      );
    } catch {
      return { error: "documents" };
    }
  }
  if (a === "downloadPdf" && result.encrypted) {
    try {
      return { pdf: openPdf(result.encrypted, secret, p.ref, p.index) };
    } catch {
      return { error: "documents" };
    }
  }
  if (a === "viewScan" && result.encrypted) {
    try {
      const pages = unseal(result.encrypted, secret, p.ref, p.index);
      return pages.length === 1 ? { image: pages[0] } : { pages };
    } catch {
      return { error: "documents" };
    }
  }
  return issue && !result.error ? { ...result, code: issue } : result;
}
