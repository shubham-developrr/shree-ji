import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { services } from "../src/catalog.ts";
import sharp from "sharp";
import { hostedRPC } from "../backend/storage.ts";
import { handle } from "../backend/core.ts";

test("Private object storage, multiple pages, replay, rollback and closure", async () => {
  const db = await PGlite.create();
  await db.exec(readFileSync("backend/schema.sql", "utf8"));
  await db.exec(
    "insert into centre.members values ('owner@example.invalid','owner')",
  );
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await server.start();
  const port = Number(server.getServerConn().split(":").at(-1));
  const sql = postgres({
    host: "127.0.0.1",
    port,
    max: 1,
    username: "postgres",
    database: "postgres",
    prepare: false,
    connect_timeout: 4,
  });
  try {
    const objects = new Map<string, Buffer>();
    let fail = false;
    const rpc = hostedRPC(sql, {
      put: async (key, value) => {
        if (fail) throw Error();
        objects.set(key, value);
      },
      get: async (key) => Buffer.from(objects.get(key)!),
      remove: async (key) => {
        objects.delete(key);
      },
    });
    const api = (
      action: string,
      payload: any,
      actor: string | null = "owner@example.invalid",
    ) => handle({ action, payload }, actor, "test", "secret", false, rpc);
    const service = "income",
      uploads = [{ label: ["पत्र", "Letter"], required: true }];
    const value = {
      ...services.find((v) => v.id === service),
      hidden: false,
      uploads,
    };
    assert.deepEqual(
      await api("publish", { key: "service_income", version: 0, value }),
      {},
    );
    const page = async (background: string) =>
      (
        await sharp({
          create: { width: 160, height: 100, channels: 3, background },
        })
          .jpeg()
          .toBuffer()
      ).toString("base64");
    const pages = [await page("red"), await page("blue")];
    const draft = {
      key: crypto.randomUUID(),
      service,
      area: "sadar",
      amount: 0,
      version: 1,
      consent: true,
      files: [pages],
    };
    assert.equal(
      (
        await api(
          "create",
          { ...draft, files: [Array(9).fill(pages[0])] },
          null,
        )
      ).error,
      "documents",
    );
    fail = true;
    assert.equal((await api("create", draft, null)).error, "offline");
    assert.equal((await sql`select ref from centre.cases`).length, 0);
    fail = false;
    const slip = await api("create", draft, null);
    assert.ok(slip.ref, JSON.stringify(slip));
    assert.deepEqual(await api("create", draft, null), slip);
    assert.equal(objects.size, 1);
    const [{ encrypted }] = await sql`select encrypted from centre.scans`;
    assert.match(encrypted, /^scan\//);
    const lookup = { ref: slip.ref, index: 0 };
    assert.equal((await api("viewScan", lookup, null)).error, "forbidden");
    const result = await api("viewScan", lookup);
    assert.equal(result.pages.length, 2);
    assert.notEqual(result.pages[0], result.pages[1]);
    objects.get(encrypted)![15] ^= 1;
    assert.equal((await api("viewScan", lookup)).error, "documents");
    assert.deepEqual(
      await api("stage", { ref: slip.ref, stage: "cancelled" }),
      {},
    );
    for (let i = 0; i < 30 && objects.size; i++)
      await new Promise((r) => setTimeout(r, 50));
    assert.equal(objects.size, 0);
  } finally {
    await sql.end();
    await server.stop();
    await db.close();
  }
});
