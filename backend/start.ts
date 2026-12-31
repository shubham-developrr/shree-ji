import { brevo } from "./email.ts";
import { dispatcher, identity } from "./push.ts";
import { bucket, checkBucket, hostedRPC } from "./storage.ts";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { makeApp } from "./app.ts";
import type { Account } from "./auth.ts";
async function start() {
  const env = process.env;
  const origin = env.SITE_ORIGIN || env.RENDER_EXTERNAL_URL || "";
  const secret = env.TRACKING_SECRET || "";
  if (
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    secret.length < 32 ||
    !env.DATABASE_URL
  )
    throw Error();
  const accounts: Account[] = JSON.parse(env.STAFF_USERS || "[]");
  if (
    !Array.isArray(accounts) ||
    !accounts.length ||
    !accounts.every(
      (a) =>
        /^\S+@\S+\.\S+$/.test(a.email) &&
        /^[a-f0-9]{128}$/.test(a.hash) &&
        a.salt?.length >= 32 &&
        a.secret?.length >= 32,
    )
  )
    throw Error();
  const url = new URL(env.DATABASE_URL);
  if (
    !url.hostname.endsWith(".neon.tech") ||
    !["postgres:", "postgresql:"].includes(url.protocol)
  )
    throw Error();
  url.search = "";
  const sql = postgres(url.href, {
    ssl: { rejectUnauthorized: true },
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
    onnotice: () => {},
  });
  await sql.begin(async (tx) => {
    await tx.unsafe(readFileSync("backend/schema.sql", "utf8")).simple();
    await tx`insert into centre.members(email,role) select ${accounts[0].email},'owner' where not exists(select from centre.members)`;
  });
  const storage = bucket(env);
  await checkBucket(storage);
  console.log("Private storage write, read and cleanup passed");
  let alerts;
  try {
    const pushKeys = await identity(sql, secret);
    const mail = brevo(sql, origin, env);
    alerts = {
      mail,
      publicKey: pushKeys.publicKey,
      wake: dispatcher(sql, secret, origin, pushKeys, mail),
    };
  } catch {
    console.warn("Push notifications unavailable. Tracking remains enabled.");
  }
  const app = makeApp({
    alerts,
    origin,
    accounts,
    secret,
    upi: env.ENABLE_UPI === "true" && !!env.PUBLIC_UPI && !!env.PUBLIC_PAYEE,
    consume: async (email, step) => {
      const result =
        await sql`insert into centre.last_login(email,step) select email,${step} from centre.members where email=${email} and role<>'disabled' on conflict(email) do update set step=excluded.step where centre.last_login.step<excluded.step returning email`;
      return result.length === 1;
    },
    run: hostedRPC(sql, storage),
  });
  app.listen(Number(env.PORT || 10000), "0.0.0.0", () =>
    console.log("Shreeji server ready"),
  );
}
start().catch(() => {
  console.error(
    "Startup failed. Check private service settings and Neon connectivity.",
  );
  process.exit(1);
});
