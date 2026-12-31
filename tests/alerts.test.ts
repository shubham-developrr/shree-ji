import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import {
  generateRequestDetails,
  generateVAPIDKeys,
  type sendNotification,
} from "web-push";
import { handle } from "../backend/core.ts";
import { brevo } from "../backend/email.ts";
import { identity, drain } from "../backend/push.ts";
import { sampleAnswers } from "./intake.ts";
import { calendar, visitTime } from "../src/calendar.ts";
import { visitDays } from "../src/appointments.ts";

test("Calendar uses IST, folds Hindi text and excludes past alarms", () => {
  const slot = "2030-04-10/10";
  const now = visitTime(slot);
  const text = calendar(slot, false, now - 90000000);
  assert.match(text, /DTSTART:20300410T043000Z/);
  assert.ok(text.includes("श्रीजी"));
  assert.equal(text.match(/BEGIN:VALARM/g)?.length, 2);
  assert.ok(text.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(!calendar(slot, true, now - 3600000).includes("VALARM"));
  assert.throws(() => calendar(slot, false, now));
});

test("Opt-in push, private payloads, document alerts, delivery retries and visit reminders", async () => {
  const db = await PGlite.create();
  await db.exec(readFileSync("backend/schema.sql", "utf8"));
  await db.exec(
    "insert into centre.members values ('owner@example.invalid','owner')",
  );
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await server.start();
  const sql = postgres({
    host: "127.0.0.1",
    port: Number(server.getServerConn().split(":").at(-1)),
    max: 1,
    username: "postgres",
    database: "postgres",
    prepare: false,
  });
  try {
    const secret = "test-only",
      origin = "https://example.invalid";
    const keys = await identity(sql, secret);
    assert.deepEqual(await identity(sql, secret), keys);
    const emails: { to: string; lang: string; kind: string; pin?: string }[] =
      [];
    const mail = async (
      to: string,
      lang: string,
      kind: string,
      pin?: string,
    ) => {
      emails.push({ to, lang, kind, pin });
    };
    const api = (action: string, payload: any, staff = false) =>
      handle(
        { action, payload },
        staff ? "owner@example.invalid" : null,
        "test",
        secret,
        false,
        async (a, p, actor, ip) =>
          (
            await db.query<any>(
              "select public.centre_action($1,$2::jsonb,$3,$4) as r",
              [a, JSON.stringify(p), actor, ip],
            )
          ).rows[0].r,
        mail,
      );
    const slot = visitDays()[2] + "/10";
    const slip = await api("create", {
      service: "income",
      area: "sadar",
      answers: sampleAnswers("income"),
      key: crypto.randomUUID(),
      consent: true,
      amount: 0,
      slot,
    });
    assert.ok(slip.ref);
    const subscription = {
      endpoint: "https://fcm.googleapis.com/fcm/send/test-only",
      keys: {
        auth: randomBytes(16).toString("base64url"),
        p256dh: generateVAPIDKeys().publicKey,
      },
    };
    const args = { ref: slip.ref, code: slip.code, subscription, mode: "on" };
    const queue = async () => [
      ...(await sql`select kind,due,until_at from centre.push_queue order by kind`),
    ];
    assert.equal((await api("alerts", { ...args, code: "" })).error, "access");
    assert.equal(
      (
        await api("alerts", {
          ...args,
          subscription: {
            ...subscription,
            endpoint: "https://example.invalid/",
          },
        })
      ).error,
      "invalid",
    );
    assert.deepEqual(await queue(), []);
    assert.deepEqual(await api("alerts", args), { enabled: true });
    assert.deepEqual(await api("alerts", { ...args, mode: "check" }), {
      enabled: true,
    });
    const [row] = await sql`select sealed from centre.push_devices`;
    assert.ok(!row.sealed.includes(subscription.endpoint));
    assert.equal((await queue())[0].due.getTime(), visitTime(slot) - 7200000);
    const sent: string[] = [];
    const mock: typeof sendNotification = async (sub, payload, options) => {
      assert.deepEqual(sub, subscription);
      const request = generateRequestDetails(sub, String(payload), options);
      assert.ok(request.body.length > 0);
      const msg = JSON.parse(String(payload));
      assert.deepEqual(Object.keys(msg).sort(), ["kind", "lang"]);
      assert.equal(msg.lang, "hi");
      sent.push(msg.kind);
      return { statusCode: 201, body: "", headers: {} };
    };
    const send = () => drain(sql, secret, origin, keys, mock);
    const email = (mode: string, extra = {}) =>
      api("email", { ref: slip.ref, code: slip.code, mode, ...extra });
    const signup = { email: "test@example.invalid", consent: true };
    assert.equal(
      (await email("start", { ...signup, code: "" })).error,
      "access",
    );
    assert.equal(
      (await email("start", { ...signup, consent: false })).error,
      "invalid",
    );
    assert.equal(
      (await email("start", { ...signup, email: "bad\\naddr" })).error,
      "invalid",
    );
    assert.equal(emails.length, 0);
    assert.equal((await email("start", signup)).pending, true);
    assert.equal(emails[0].kind, "verify");
    const pin = emails[0].pin;
    assert.match(pin!, /^\d{6}$/);
    assert.equal((await email("verify", { pin: "000000" })).error, "emailPin");
    assert.equal((await email("check")).enabled, false);
    assert.equal((await queue()).length, 1);
    assert.equal((await email("verify", { pin })).enabled, true);
    assert.equal((await email("verify", { pin })).error, "transition");
    assert.equal((await queue()).length, 2);
    assert.ok(
      !JSON.stringify(await sql`select * from centre.push_devices`).includes(
        signup.email,
      ),
    );
    await sql`update centre.push_queue set due=now() where device='email'`;
    const deliver = () => drain(sql, secret, origin, keys, mock, mail);
    await deliver();
    await deliver();
    assert.deepEqual(emails[1], {
      to: signup.email,
      lang: "hi",
      kind: "reminder",
      pin: undefined,
    });
    assert.equal(emails.length, 2);
    await sql`select centre.notify_request(${slip.ref},'documents','','email')`;
    await deliver();
    assert.equal(emails[2].kind, "documents");
    await sql`select centre.notify_request(${slip.ref},'status','','email')`;
    assert.equal((await email("off")).enabled, false);
    await deliver();
    assert.equal(emails.length, 3);
    assert.equal((await queue()).length, 1);
    await email("start", signup);
    await sql`update centre.email_pending set expires=now()`;
    assert.equal(
      (await email("verify", { pin: emails[3].pin })).error,
      "emailPin",
    );
    await email("start", signup);
    for (let i = 0; i < 5; i++) await email("verify", { pin: "000000" });
    assert.equal(
      (await email("verify", { pin: emails[4].pin })).error,
      "emailPin",
    );
    assert.equal((await email("start", signup)).error, "limit");
    await email("off");
    assert.equal(brevo(sql, origin, {}), undefined);
    const sendEmail = brevo(sql, origin, {
      BREVO_API_KEY: "test",
      BREVO_SENDER_EMAIL: "sender@example.invalid",
    })!;
    const realFetch = globalThis.fetch;
    const deliveries: any[] = [];
    try {
      globalThis.fetch = async (url, options) => {
        assert.equal(url, "https://api.brevo.com/v3/smtp/email");
        deliveries.push(JSON.parse(String(options?.body)));
        return new Response("{}", { status: 201 });
      };
      await sendEmail(signup.email, "hi", "verify", "123456");
      await sendEmail(signup.email, "en", "appointment");
      assert.match(deliveries[0].textContent, /123456/);
      assert.match(deliveries[1].textContent, /en\/#track/);
      assert.ok(!JSON.stringify(deliveries).includes(slip.ref));
      await sql`update centre.limits set hits=300 where k like 'mail-day:%'`;
      await assert.rejects(sendEmail(signup.email, "hi", "status"), /limit/);
      assert.equal(deliveries.length, 2);
    } finally {
      globalThis.fetch = realFetch;
    }
    const stage = (stage: string) =>
      api("stage", { ref: slip.ref, stage }, true);
    await sql`update centre.cases set item=item||'{"documents":[{"label":["प्रमाण","Proof"],"status":"pending"}]}'::jsonb`;
    assert.deepEqual(
      await api(
        "reviewScan",
        { ref: slip.ref, index: 0, decision: "original", status: "pending" },
        true,
      ),
      {},
    );
    await send();
    assert.deepEqual(sent.splice(0), ["documents"]);
    const tracking = await api("track", slip);
    assert.deepEqual(tracking.originals, [["प्रमाण", "Proof"]]);
    assert.ok(!JSON.stringify(tracking).includes(subscription.endpoint));
    await stage("review");
    await send();
    assert.deepEqual(sent, ["status"]);
    await stage("missing");
    await drain(sql, secret, origin, keys, async () => {
      throw Error("temporary");
    });
    assert.ok((await queue()).some((job) => job.kind === "documents"));
    await sql`update centre.push_queue set due=now() where kind='documents'`;
    await send();
    assert.equal(sent.at(-1), "documents");
    const moved = visitDays()[3] + "/14";
    assert.equal(
      (await api("appointment", { ...slip, previous: slot, slot: moved })).slot,
      moved,
    );
    await send();
    assert.equal(sent.at(-1), "appointment");
    const jobs = await queue();
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].until_at.getTime(), visitTime(moved));
    // Both scheduled wake-ups must leave the same future reminder armed.
    for (let i = 0; i < 2; i++) {
      assert.equal(await send(), visitTime(moved) - 7200000);
      assert.ok(!sent.includes("reminder"));
    }
    await sql`update centre.push_queue set due=now()`;
    await send();
    await send();
    assert.equal(sent.filter((k) => k === "reminder").length, 1);
    assert.deepEqual(await api("alerts", { ...args, mode: "off" }), {
      enabled: false,
    });
    await stage("review");
    assert.deepEqual(await queue(), []);
    await api("alerts", args);
    await stage("missing");
    await drain(sql, secret, origin, keys, async () => {
      throw { statusCode: 410 };
    });
    assert.equal((await sql`select * from centre.push_devices`).length, 0);
    await api("alerts", args);
    await stage("cancelled");
    assert.deepEqual(
      (await queue()).map((r) => r.kind),
      ["closed"],
    );
    await send();
    assert.equal((await sql`select * from centre.push_devices`).length, 0);
    assert.equal((await api("alerts", args)).error, "transition");
  } finally {
    await sql.end();
    await server.stop();
    await db.close();
  }
});
