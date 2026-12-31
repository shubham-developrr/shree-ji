import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  ECDH,
} from "node:crypto";
import type { Mailer } from "./email.ts";
import type postgres from "postgres";
import { generateVAPIDKeys, sendNotification } from "web-push";

// Never forward an arbitrary browser-provided URL. Accept only push service paths.
function allowed(endpoint: unknown): endpoint is string {
  return (
    typeof endpoint === "string" &&
    endpoint.length < 1100 &&
    /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)|updates\.push\.services\.mozilla\.com\/wpush\/v[12]|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com\/w)\/[a-zA-Z0-9:_=.%~-]+$/.test(
      endpoint,
    )
  );
}
function key(secret: string) {
  return Buffer.from(
    hkdfSync("sha256", secret, "centre.push.v1", "private", 32),
  );
}
export function seal(value: unknown, secret: string, context: string) {
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(secret), nonce);
  cipher.setAAD(Buffer.from(context));
  return Buffer.concat([
    nonce,
    cipher.update(JSON.stringify(value)),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
function open(value: string, secret: string, context: string) {
  const b = Buffer.from(value, "base64"),
    cipher = createDecipheriv("aes-256-gcm", key(secret), b.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(b.subarray(-16));
  return JSON.parse(
    Buffer.concat([
      cipher.update(b.subarray(12, -16)),
      cipher.final(),
    ]).toString(),
  );
}
export function alertSettings(raw: any, secret: string) {
  const endpoint = raw.subscription?.endpoint;
  if (
    !allowed(endpoint) ||
    !["on", "off", "check"].includes(raw.mode) ||
    !/^\d{12}$/.test(raw.ref)
  )
    throw Error();
  const device = createHmac("sha256", secret)
    .update("push:" + raw.ref + ":" + endpoint)
    .digest("hex");
  const data = {
    device,
    mode: raw.mode,
    lang: raw.lang === "en" ? "en" : "hi",
    sealed: "",
  };
  if (data.mode === "on") {
    const { p256dh, auth } = raw.subscription.keys ?? {};
    if (
      typeof p256dh !== "string" ||
      typeof auth !== "string" ||
      !/^B[A-Za-z0-9_-]{86}$/.test(p256dh) ||
      !/^[-_A-Za-z0-9]{22}$/.test(auth)
    )
      throw Error();
    ECDH.convertKey(Buffer.from(p256dh, "base64url"), "prime256v1");
    data.sealed = seal(
      { endpoint, keys: { p256dh, auth } },
      secret,
      raw.ref + ":" + device,
    );
  }
  return data;
}
export async function identity(sql: postgres.Sql, secret: string) {
  const [row] =
    await sql`select sealed from centre.push_identity where singleton`;
  if (row) return open(row.sealed, secret, "vapid");
  const fresh = seal(generateVAPIDKeys(), secret, "vapid");
  await sql`insert into centre.push_identity values(true,${fresh}) on conflict do nothing`;
  const [stored] =
    await sql`select sealed from centre.push_identity where singleton`;
  return open(stored.sealed, secret, "vapid");
}

type Keys = { publicKey: string; privateKey: string };
export async function drain(
  sql: postgres.Sql,
  secret: string,
  subject: string,
  keys: Keys,
  send: typeof sendNotification = sendNotification,
  mail?: Mailer,
) {
  await sql`delete from centre.email_pending where expires<=now()`;
  await sql`delete from centre.push_devices where expires<=now()`;
  await sql`delete from centre.push_queue where until_at<=now() or tries>=5`;
  // Short lease permits recovery after a server restart. Never hold SQL locks over HTTP.
  for (let i = 0; i < 30; i++) {
    const [job] =
      await sql`update centre.push_queue set due=now()+interval '90 seconds',tries=tries+1
 where id=(select id from centre.push_queue where due<=now() and until_at>now() and tries<5 order by due limit 1 for update skip locked)
 returning id,ref,device,kind,tries,until_at`;
    if (!job) break;
    const [target] =
      await sql`select d.sealed,d.lang from centre.push_devices d join centre.push_queue q using(ref,device) where q.id=${job.id} and d.expires>now()`;
    if (!target) continue;
    try {
      const sub = open(target.sealed, secret, job.ref + ":" + job.device);

      const ttl = Math.floor(
        (new Date(job.until_at).getTime() - Date.now()) / 1000,
      );
      if (ttl > 0 && job.device === "email") {
        if (!mail) throw Error();
        await mail(sub.email, target.lang, job.kind);
      } else if (ttl > 0) {
        if (!allowed(sub.endpoint)) throw Error();
        await send(sub, JSON.stringify({ kind: job.kind, lang: target.lang }), {
          TTL: ttl,
          timeout: 6000,
          vapidDetails: { ...keys, subject },
        });
      }
      await sql`delete from centre.push_queue where id=${job.id}`;
      if (job.kind === "closed")
        await sql`delete from centre.push_devices where ref=${job.ref} and device=${job.device}`;
    } catch (e: any) {
      if ([404, 410].includes(e.statusCode))
        await sql`delete from centre.push_devices where ref=${job.ref} and device=${job.device} and sealed=${target.sealed}`;
      else {
        console.warn(
          "Notification delivery unavailable. Retrying within the delivery window.",
        );
        await sql`update centre.push_queue set due=now()+interval '1 minute' * power(2,tries) where id=${job.id}`;
      }
    }
  }
  const [next] =
    await sql`select least((select min(expires) from centre.email_pending),(select min(due) from centre.push_queue),(select min(expires) from centre.push_devices)) as wake`;
  return next.wake ? new Date(next.wake).getTime() : null;
}
export function dispatcher(
  sql: postgres.Sql,
  secret: string,
  subject: string,
  keys: Keys,
  mail?: Mailer,
) {
  let busy = false,
    pending = false,
    timer: NodeJS.Timeout | undefined;
  function wake() {
    clearTimeout(timer);
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    void drain(sql, secret, subject, keys, sendNotification, mail)
      .catch(() => {
        console.warn("Notification queue will retry.");
        return Date.now() + 60000;
      })
      .then((next) => {
        busy = false;
        if (pending) {
          pending = false;
          wake();
        } else if (next)
          timer = setTimeout(
            wake,
            Math.min(2147483000, Math.max(500, next - Date.now())),
          ).unref();
      });
  }
  wake();
  return wake;
}
