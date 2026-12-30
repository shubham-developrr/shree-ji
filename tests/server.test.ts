import { sampleAnswers } from "./intake.ts";
import { samplePdf } from "./pdf.ts";
import sharp from "sharp";
import { services } from "../src/catalog.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { makeApp } from "../backend/app.ts";
import { makeAccount, otp } from "../backend/auth.ts";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("Hosted API requires MFA, handles sign-out and rejects replay, training tokens and foreign origins", async () => {
  const db = new PGlite();
  const schema = readFileSync("backend/schema.sql", "utf8");
  await db.exec(schema);
  await db.exec(schema);
  const email = "owner@example.invalid",
    password = "test-only";
  const account = await makeAccount(email, password);
  await db.query("insert into centre.members values ($1,'owner')", [email]);
  const origin = "https://test.invalid";
  const app = makeApp({
    origin,
    accounts: [account],
    secret: "x".repeat(48),
    upi: false,
    consume: async (email, step) =>
      (
        await db.query(
          "insert into centre.last_login(email,step) select email,$2 from centre.members where email=$1 and role<>'disabled' on conflict(email) do update set step=excluded.step where centre.last_login.step<excluded.step returning email",
          [email, step],
        )
      ).rows.length === 1,
    run: async (a, p, actor, client) =>
      (
        await db.query<any>(
          "select public.centre_action($1,$2::jsonb,$3,$4) as r",
          [a, JSON.stringify(p), actor, client],
        )
      ).rows[0].r,
  });
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const addr = server.address();
    assert(addr && typeof addr !== "string");
    const base = "http://127.0.0.1:" + addr.port;
    const post = (path: string, body: unknown, token = "", site = origin) =>
      fetch(base + "/api/" + path, {
        method: "POST",
        headers: {
          Origin: site,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
    const desk = { action: "desk" };
    assert.equal(
      (await post("portal", desk, "", "https://other.invalid")).status,
      403,
    );
    assert.equal(
      (await (await post("portal", desk, "local")).json()).error,
      "forbidden",
    );
    assert.equal(
      (await (await post("portal", desk)).json()).error,
      "forbidden",
    );
    const login = { email, password, code: otp(account).generate() };
    assert.equal(
      (await post("login", { ...login, password: "wrong" })).status,
      403,
    );
    const { token } = await (await post("login", login)).json();
    assert.ok(token);
    assert.equal((await post("login", login)).status, 403);
    assert.equal(
      (await (await post("portal", desk, token)).json()).role,
      "owner",
    );
    assert.equal((await post("intake", desk, token)).status, 400);
    const service = "income";
    const value = {
      ...services.find((v) => v.id === service),
      hidden: false,
      uploads: [{ label: ["पत्र", "Letter"], required: true }],
    };
    const published = await post(
      "portal",
      {
        action: "publish",
        payload: { key: "service_income", version: 0, value },
      },
      token,
    );
    assert.deepEqual(await published.json(), {});
    const file = (
      await sharp({
        create: { width: 1200, height: 1200, channels: 3, background: "white" },
      })
        .jpeg()
        .toBuffer()
    ).toString("base64");
    const intake = await post("intake", {
      action: "create",
      payload: {
        key: crypto.randomUUID(),
        consent: true,
        area: "sadar",
        answers: sampleAnswers("income"),
        amount: 0,
        service,
        version: 1,
        files: [file],
      },
    });
    const { ref } = await intake.json();
    assert.ok(ref);
    const lookup = { action: "viewScan", payload: { ref, index: 0 } };
    const preview = await post("portal", lookup, token);
    assert.equal(preview.headers.get("cache-control"), "no-store");
    assert.ok((await preview.json()).image);
    assert.equal(
      (await (await post("portal", lookup)).json()).error,
      "forbidden",
    );
    assert.equal(
      (
        await (
          await post("portal", { ...lookup, action: "downloadPdf" }, token)
        ).json()
      ).error,
      "documents",
    );
    const original = samplePdf();
    const submit = (pdf: Buffer) =>
      post("intake", {
        action: "create",
        payload: {
          key: crypto.randomUUID(),
          consent: true,
          area: "sadar",
          answers: sampleAnswers("income"),
          amount: 0,
          service,
          version: 1,
          files: [{ pdf: pdf.toString("base64") }],
        },
      }).then((r) => r.json());
    assert.equal(
      (await submit(Buffer.from("%PDF-1.7 invalid %%EOF"))).error,
      "documents",
    );
    const record = await submit(original);
    assert.ok(record.ref, JSON.stringify(record));
    const download = {
      action: "downloadPdf",
      payload: { ref: record.ref, index: 0 },
    };
    assert.equal(
      (await (await post("portal", download)).json()).error,
      "forbidden",
    );
    const attachment = await post("portal", download, token);
    assert.equal(attachment.headers.get("content-type"), "application/pdf");
    assert.equal(attachment.headers.get("cache-control"), "no-store");
    assert.match(attachment.headers.get("content-disposition")!, /^attachment/);
    assert.equal(attachment.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(Buffer.from(await attachment.arrayBuffer()), original);
    await db.exec("update centre.scans set expires=now()-interval '1 minute'");
    assert.equal(
      (await (await post("portal", download, token)).json()).error,
      "documents",
    );
    assert.equal((await post("logout", {}, token)).status, 204);
    assert.equal(
      (await (await post("portal", desk, token)).json()).error,
      "forbidden",
    );
    assert.equal((await fetch(base + "/healthz")).status, 200);
  } finally {
    server.close();
    await db.close();
  }
});
