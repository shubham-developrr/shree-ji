import { sampleAnswers } from "./intake.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { handle } from "../backend/core.ts";
test("full request, assignment, tracking, reconciliation and access control", async () => {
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
    assert.equal((await api("desk", {}, cashier)).role, "cashier");
    assert.equal(
      (
        await api(
          "rate",
          { service: "pan", amount: 20, until: "2099-12-31" },
          operator,
        )
      ).error,
      "forbidden",
    );
    const guide = {
      service: "pan",
      hi: "सूचना",
      en: "Test",
      paused: 1,
      expires: "2099-12-31",
    };
    assert.deepEqual(await admin("guide", guide), {});
    assert.equal((await api("config")).guidance[0].hi, guide.hi);
    const pan = {
      service: "pan",
      amount: 0,
      consent: true,
      variant: "new",
      answers: sampleAnswers("pan", "new"),
      key: crypto.randomUUID(),
    };
    assert.equal((await api("create", pan)).error, "paused");
    await admin("guide", { ...guide, paused: 0 });
    const walk = await admin("create", { ...pan, walkin: true });
    assert.equal(walk.code.length, 12);
    const follow = { ref: walk.ref, date: "2099-04-12", previous: "" };
    for (const actor of [null, cashier, operator])
      assert.equal((await api("followUp", follow, actor)).error, "forbidden");
    for (const date of ["2020-01-01", "2099-02-30", "invalid"])
      assert.equal(
        (await admin("followUp", { ...follow, date })).error,
        "invalid",
      );
    assert.deepEqual(await admin("followUp", follow), {});
    assert.equal((await admin("followUp", follow)).error, "conflict");
    assert.equal((await admin("desk")).cases[0].followUp, follow.date);
    for (const actor of [operator, cashier])
      assert.equal((await api("desk", {}, actor)).cases[0].followUp, undefined);
    const publicStatus = await api("track", walk);
    assert.equal(publicStatus.followUp, undefined);
    assert.equal(publicStatus.slot, walk.slot);
    assert.equal(
      (await api("stage", { ref: walk.ref, stage: "review" }, operator)).error,
      "forbidden",
    );
    assert.deepEqual(
      await api("assign", { ref: walk.ref, email: operator }, operator),
      {},
    );
    assert.deepEqual(
      await api("stage", { ref: walk.ref, stage: "review" }, operator),
      {},
    );
    assert.equal(
      (await api("rotate", { ref: walk.ref }, cashier)).error,
      "forbidden",
    );
    assert.equal(
      (await api("desk", {}, operator)).cases[0].followUp,
      follow.date,
    );
    assert.deepEqual(
      await api(
        "followUp",
        { ...follow, previous: follow.date, date: "" },
        operator,
      ),
      {},
    );
    assert.equal((await admin("desk")).cases[0].followUp, undefined);
    await admin("member", { email: operator, role: "disabled" });
    assert.equal((await api("desk", {}, operator)).error, "forbidden");
    await admin("rate", { service: "income", amount: 20, until: "2099-12-31" });
    const payload = {
      key: crypto.randomUUID(),
      consent: true,
      amount: 20,
      area: "sadar",
      answers: sampleAnswers("income"),
      service: "income",
    };
    const result = await api("create", payload);
    assert.ok(result.ref);
    assert.deepEqual(await api("create", payload), result);
    const { ref, code } = result;
    assert.equal(
      (await api("track", { ref, code: "000000000000" })).error,
      "access",
    );
    assert.equal((await api("track", { ref, code })).stage, "new");
    assert.equal((await api("report", { ref, code })).payment, "pending");
    assert.equal(
      (await admin("verify", { ref, method: "cash" })).error,
      "balance",
    );
    assert.equal(
      (await admin("stage", { ref, stage: "filed" })).error,
      "transition",
    );
    await admin("verify", { ref, method: "upi", transaction: "111122223333" });
    assert.deepEqual(await admin("followUp", { ...follow, ref }), {});
    for (const stage of [
      "review",
      "missing",
      "review",
      "ready",
      "filed",
      "approved",
      "delivered",
    ]) {
      if (stage === "filed")
        assert.equal((await admin("stage", { ref, stage })).error, "invalid");
      assert.deepEqual(
        await admin("stage", {
          ref,
          stage,
          ...(stage === "filed" ? { suffix: "AB12" } : {}),
        }),
        {},
      );
    }
    const desk = await admin("desk");
    assert.equal(desk.cases.length, 2);
    assert.ok(desk.cases.every((c: any) => !c.followUp));
    assert.equal(
      (await admin("followUp", { ...follow, ref })).error,
      "transition",
    );
    assert.equal(desk.today.upi, 20);
    const tracked = await api("track", { ref, code });
    assert.equal(tracked.stage, "delivered");
    assert.equal(
      tracked.timeline.find((e: any) => e.stage === "filed").suffix,
      "AB12",
    );
    const rotated = await admin("rotate", { ref });
    assert.equal((await api("track", { ref, code })).error, "access");
    assert.equal(
      (await api("track", { ref, code: rotated.code })).payment,
      "paid",
    );
    const second = await api("create", {
      ...payload,
      key: crypto.randomUUID(),
    });
    assert.equal(
      (
        await admin("verify", {
          ref: second.ref,
          method: "upi",
          transaction: "111122223333",
        })
      ).error,
      "duplicate",
    );
    assert.deepEqual(
      await api("verify", { ref: second.ref, method: "cash" }, cashier),
      {},
    );
    assert.equal((await admin("desk")).today.cash, 20);
    assert.deepEqual(await admin("refund", { ref: second.ref }), {});
    assert.equal((await admin("desk")).today.cash, 0);
    assert.equal((await admin("close", { cash: 0, upi: 0 })).error, "balance");
    assert.deepEqual(await admin("close", { cash: 0, upi: 20 }), {});
  } finally {
    await db.close();
  }
});
