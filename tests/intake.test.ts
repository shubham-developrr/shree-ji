import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { handle } from "../backend/core.ts";
import { applies, catalog } from "../src/site.ts";
import { intake, visitAdvice } from "../src/intake.ts";
import { sampleAnswers } from "./intake.ts";

test("All catalogue forms, protected answers and Varanasi centre appointment capacity", async () => {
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
      actor: string | null = owner,
    ) =>
      handle(
        { action, payload },
        actor,
        crypto.randomUUID(),
        "localtestsecret",
        false,
        async (a, p, email, client) =>
          (
            await db.query<any>(
              "select public.centre_action($1,$2::jsonb,$3,$4) as r",
              [a, JSON.stringify(p), email, client],
            )
          ).rows[0].r,
      );
    const listings = catalog({});
    assert.equal(listings.length, 28);
    const draft = (service: string, variant = "") => ({
      service,
      variant,
      consent: true,
      amount: 0,
      area: "sadar",
      answers: sampleAnswers(service, variant),
      key: crypto.randomUUID(),
    });
    const day = new Date(Date.now() + 19800000 + 86400000);
    if (!day.getUTCDay()) day.setUTCDate(day.getUTCDate() + 1);
    const slot = day.toISOString().slice(0, 10) + "/10";
    let branches = 0;
    for (const item of listings) {
      const id = item.id;
      assert.ok(visitAdvice(id), id);
      const input = draft(id, id === "pan" ? "new" : "");
      assert.equal(
        (await api("create", { ...input, answers: [] }, null)).error,
        "invalid",
        id,
      );
      const fields = intake(id, input.variant)!.fields;
      for (const [i, f] of fields.entries()) {
        if (!f.requiredFor) continue;
        branches++;
        const source = fields
          .slice(0, i)
          .findIndex((q) => q.options.some((o) => o[1] === f.requiredFor));
        assert.ok(source >= 0, id + " missing trigger " + f.requiredFor);
        const option = fields[source].options.findIndex(
          (o) => o[1] === f.requiredFor,
        );
        const answers = [...input.answers];
        answers[source] = String(option);
        for (const [j, q] of fields.entries()) {
          if (!applies(fields, answers, j)) answers[j] = "";
          if (q.requiredFor === f.requiredFor)
            answers[j] = ["date", "past"].includes(q.type)
              ? "2020-01-01"
              : "Test value";
        }
        const send = () =>
          api("create", { ...input, key: crypto.randomUUID(), answers }, null);
        assert.ok((await send()).ref, id + " " + f.requiredFor);
        const valid = answers[i];
        answers[i] = "";
        assert.equal(
          (await send()).error,
          "invalid",
          id + " missing " + f.label[1],
        );
        answers[i] = valid;
        answers[source] = String(option === 0 ? 1 : 0);
        assert.equal(
          (await send()).error,
          "invalid",
          id + " hidden " + f.label[1],
        );
      }
      const result = await api("create", input, null);
      assert.ok(result.ref, id + " " + JSON.stringify(result));
      assert.deepEqual(
        (await api("answers", { ref: result.ref })).answers,
        input.answers,
      );
      assert.equal(
        (await api("answers", { ref: result.ref }, null)).error,
        "forbidden",
      );
      assert.ok(
        !JSON.stringify(await api("track", result, null)).includes(
          "9876543210",
        ),
      );
      assert.deepEqual(
        await api("publish", {
          key: "service_" + id,
          value: { ...item, hidden: false, visitRequired: true },
          version: 0,
        }),
        {},
        id,
      );
      const updated = { ...input, key: crypto.randomUUID(), version: 1 };
      assert.equal((await api("create", updated, null)).error, "slot", id);
      assert.ok((await api("create", { ...updated, walkin: true })).ref, id);
    }
    assert.ok(branches >= 20);
    const desk = await api("desk");
    assert.ok(!JSON.stringify(desk.cases).includes("9876543210"));
    const refs = [];
    for (const [id, v] of [
      ["pan", "correction"],
      ["pan", "reprint"],
      ["birth", ""],
      ["passport", ""],
    ]) {
      const input = { ...draft(id, v), slot, version: 1 };
      const result = await api("create", input, null);
      assert.equal(result.slot, slot);
      assert.deepEqual(await api("create", input, null), result);
      refs.push(result.ref);
    }
    assert.deepEqual((await api("config")).site.fullSlots, [slot]);
    const extra = { ...draft("income"), slot, version: 1 };
    assert.equal((await api("create", extra, null)).error, "slot");
    assert.deepEqual(
      await api("stage", { ref: refs[0], stage: "cancelled" }),
      {},
    );
    assert.deepEqual((await api("config")).site.fullSlots, []);
    for (const [i, value] of [
      [1, "123"],
      [2, "2099-10-01"],
      [6, "000000"],
    ] as const) {
      const answers = [...extra.answers];
      answers[i] = value;
      assert.equal(
        (await api("create", { ...extra, answers }, null)).error,
        "invalid",
      );
    }
    const booked = await api("create", extra, null);
    assert.ok(booked.ref);
    const change = {
      ...booked,
      previous: slot,
      slot: slot.slice(0, -2) + "12",
    };
    assert.equal(
      (await api("appointment", { ...change, code: "" }, null)).error,
      "access",
    );
    assert.equal(
      (await api("appointment", { ...change, slot: "2027-02-31/10" }, null))
        .error,
      "slot",
    );
    assert.equal((await api("appointment", change, null)).slot, change.slot);
    assert.equal((await api("appointment", change, null)).error, "slot");
    assert.equal((await api("track", booked, null)).slot, change.slot);
    assert.deepEqual((await api("config")).site.fullSlots, []);
  } finally {
    await db.close();
  }
});
