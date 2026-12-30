import { services } from "../src/catalog.ts";

import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { handle } from "../backend/core.ts";
test("Custom forms validate submissions and preserve workflow, privacy and payment boundaries", async () => {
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
    const fields = [
      "text",
      "textarea",
      "checkbox",
      "date",
      "select",
      "number",
    ].map((type, i) => ({
      type,
      label: ["प्रश्न " + i, "Field " + i],
      required: i !== 1,
      options:
        type === "select"
          ? [
              ["एक", "one"],
              ["दो", "two"],
            ]
          : [],
    }));
    const steps = [
      { label: ["जाँच", "Checking"], owner: false, paid: false },
      { label: ["तैयार", "Prepared"], owner: true, paid: true },
    ];
    const form = { enabled: true, visits: false, fields, steps };
    const service = "extra1";
    const value = { ...services[0], id: service, hidden: false, form };
    const pub = { key: "service_" + service, version: 0, value };
    assert.equal((await api("publish", pub, operator)).error, "forbidden");
    assert.equal(
      (
        await admin("publish", {
          ...pub,
          value: { ...value, form: { ...form, steps: [] } },
        })
      ).error,
      "invalid",
    );
    assert.deepEqual(await admin("publish", pub), {});
    assert.deepEqual(
      await admin("rate", { service, amount: 25, until: "2099-01-01" }),
      {},
    );
    const answers = ["fictional answer", "", "yes", "2026-03-03", "1", "8"];
    const draft = {
      key: crypto.randomUUID(),
      service,
      version: 1,
      amount: 25,
      answers,
      consent: true,
    };
    for (const [i, bad] of [
      [0, " "],
      [2, "false"],
      [3, "2026-02-30"],
      [4, "9"],
      [5, "-1"],
    ] as const) {
      const copy = answers.slice();
      copy[i] = bad;
      assert.equal(
        (await api("create", { ...draft, answers: copy })).error,
        "invalid",
      );
    }
    assert.equal(
      (await api("create", { ...draft, slot: "2030-10-10/12" })).error,
      "slot",
    );
    const slip = await api("create", draft);
    assert.ok(slip.ref, JSON.stringify(slip));
    const { ref } = slip;
    const read = async (actor: string) =>
      (await api("desk", {}, actor)).cases.find((c: any) => c.ref === ref);
    const stage = (seq: number, stage: string, actor = owner) =>
      api("stage", { ref, stage, seq }, actor);
    assert.equal((await read(cashier)).answers, undefined);
    assert.equal((await read(operator)).answers, undefined);
    assert.equal((await read(owner)).answers, undefined);
    for (const actor of [null, cashier, operator])
      assert.equal((await api("answers", { ref }, actor)).error, "forbidden");
    assert.deepEqual((await admin("answers", { ref })).answers, answers);
    assert.deepEqual(await admin("assign", { ref, email: operator }), {});
    assert.deepEqual(
      (await api("answers", { ref }, operator)).answers,
      answers,
    );
    assert.deepEqual(
      await admin("publish", {
        ...pub,
        version: 1,
        value: { ...value, form: { ...form, steps: steps.slice(0, 1) } },
      }),
      {},
    );
    assert.equal(
      (await api("create", { ...draft, key: crypto.randomUUID() })).error,
      "formChanged",
    );
    assert.deepEqual(await api("create", draft), slip);
    assert.equal((await stage(0, "delivered")).error, "transition");
    assert.deepEqual(await stage(0, "next", operator), {});
    assert.equal((await stage(0, "next")).error, "transition");
    const tracked = await api("track", slip);
    assert.deepEqual(tracked.label, steps[0].label);
    assert.equal(tracked.answers, undefined);
    assert.equal((await stage(1, "next")).error, "balance");
    assert.equal((await stage(1, "next", operator)).error, "forbidden");
    assert.deepEqual(await api("verify", { ref, method: "cash" }, cashier), {});
    assert.deepEqual(await stage(1, "next"), {});
    assert.deepEqual(await stage(2, "back"), {});
    assert.deepEqual(await stage(3, "next"), {});
    assert.deepEqual(await stage(4, "next"), {});
    assert.equal((await stage(5, "back")).error, "transition");
    const result = await api("track", slip);
    assert.equal(result.stage, "delivered");
    assert.equal(result.timeline[2].label[1], "Prepared");
    assert.equal(result.timeline.at(-1).label[1], "Completed");
    assert.equal(JSON.stringify(result).includes("fictional answer"), false);
  } finally {
    await db.close();
  }
});
