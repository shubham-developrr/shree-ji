import { sampleAnswers } from "./intake.ts";
import sharp from "sharp";
import { services } from "../src/catalog.ts";

import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { handle } from "../backend/core.ts";
test("Private document validation, assignment, review, encryption and expiry", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("backend/schema.sql", "utf8"));
    const owner = "owner@example.invalid";
    await db.exec(
      "insert into centre.members values ('owner@example.invalid','owner')",
    );
    const api = (
      action: string,
      payload: any = {},
      actor: string | null = null,
    ) =>
      handle(
        { action, payload },
        actor,
        "test",
        "localtestsecret",
        true,
        async (a, p, email, client) =>
          (
            await db.query<any>(
              "select public.centre_action($1,$2::jsonb,$3,$4) as r",
              [a, JSON.stringify(p), email, client],
            )
          ).rows[0].r,
      );
    assert.equal((await api("desk")).error, "forbidden");
    const admin = (a: string, p?: any) => api(a, p, owner);
    const operator = "operator@example.invalid";
    const cashier = "cashier@example.invalid";
    await admin("member", { email: operator, role: "operator" });

    await admin("member", { email: cashier, role: "cashier" });

    const service = "income";
    const uploads = [
      { label: ["फ़ोटो", "Photo"], required: true },
      { label: ["पत्र", "Letter"], required: false },
    ];
    const value = {
      ...services.find((v) => v.id === service),
      hidden: false,
      uploads,
    };
    const publish = { key: "service_income", version: 0, value };
    assert.deepEqual(await admin("publish", publish), {});
    const image = (
      await sharp({
        create: { width: 400, height: 400, channels: 3, background: "orange" },
      })
        .jpeg()
        .withMetadata()
        .toBuffer()
    ).toString("base64");
    const draft = {
      key: crypto.randomUUID(),
      service,
      area: "sadar",
      answers: sampleAnswers("income"),
      amount: 0,
      version: 1,
      consent: true,
      files: [image, null],
    };
    for (const files of [
      [],
      [null, null],
      ["bWFsd2FyZQ==", null],
      [image, null, image],
    ]) {
      assert.equal(
        (await api("create", { ...draft, files })).error,
        "documents",
      );
    }
    assert.equal(
      (await api("create", { ...draft, version: 0 })).error,
      "formChanged",
    );
    const { ref, code } = await api("create", draft);
    assert.ok(ref);
    const lookup = { ref, index: 0 };
    const stored = (await db.query<any>("select encrypted from centre.scans"))
      .rows[0].encrypted;
    assert.ok(!stored.includes(image.slice(0, 32)));
    assert.equal(
      (await api("assign", { ref, email: operator }, operator)).error,
      "forbidden",
    );
    const view = await admin("viewScan", lookup);
    assert.ok(view.image);
    assert.equal(
      (await sharp(Buffer.from(view.image, "base64")).metadata()).exif,
      undefined,
    );
    for (const actor of [null, cashier, operator]) {
      assert.equal((await api("viewScan", lookup, actor)).error, "forbidden");
      assert.equal(
        (
          await api(
            "reviewScan",
            { ...lookup, status: "pending", decision: "verified" },
            actor,
          )
        ).error,
        "forbidden",
      );
    }
    assert.deepEqual(await admin("assign", { ref, email: operator }), {});
    assert.equal((await api("viewScan", lookup, operator)).image, view.image);
    assert.deepEqual(await admin("assign", { ref, email: owner }), {});
    assert.equal((await api("viewScan", lookup, operator)).error, "forbidden");
    const advance = (stage: string) =>
      admin("stage", { ref, stage, suffix: "1234" });
    await advance("review");
    await advance("ready");
    assert.equal((await advance("filed")).error, "pendingScan");
    assert.deepEqual(
      await admin("reviewScan", {
        ...lookup,
        status: "pending",
        decision: "original",
      }),
      {},
    );
    const track = await api("track", { ref, code });
    assert.deepEqual(track.originals, [uploads[0].label]);
    for (const item of [
      track,
      await admin("desk"),
      (await db.query("select detail from centre.audit")).rows,
    ]) {
      assert.ok(!JSON.stringify(item).includes(view.image));
      assert.ok(!JSON.stringify(item).includes(stored));
    }
    assert.deepEqual(
      await admin("reviewScan", {
        ...lookup,
        status: "original",
        decision: "verified",
      }),
      {},
    );
    assert.deepEqual(await advance("filed"), {});
    await advance("approved");
    await advance("delivered");
    assert.equal((await db.query("select * from centre.scans")).rows.length, 0);
    const another = await api("create", { ...draft, key: crypto.randomUUID() });
    assert.ok(another.ref);
    await db.exec("update centre.scans set expires=now()-interval '1 minute'");
    assert.equal(
      (await admin("viewScan", { ...lookup, ref: another.ref })).error,
      "documents",
    );
    assert.equal((await db.query("select * from centre.scans")).rows.length, 0);
  } finally {
    await db.close();
  }
});
