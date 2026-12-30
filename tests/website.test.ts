import { services } from "../src/catalog.ts";
import { defaultBanner } from "../src/site.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { handle } from "../backend/core.ts";
test("Website publishing is owner-only, validated, persistent and revision checked", async () => {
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
    const profile = {
      key: "profile",
      version: 0,
      value: {
        name: ["परीक्षण", "Demo"],
        hours: ["सोम", "Mon"],
        phone: "0123456789",
        address: ["पता", "Test street"],
      },
    };
    for (const role of [null, operator, cashier])
      assert.equal((await api("publish", profile, role)).error, "forbidden");
    assert.equal(
      (
        await admin("publish", {
          ...profile,
          value: { ...profile.value, phone: "abc" },
        })
      ).error,
      "invalid",
    );
    assert.deepEqual(await admin("publish", profile), {});
    assert.equal((await admin("publish", profile)).error, "conflict");
    assert.deepEqual((await api("config")).site.profile, profile.value);
    const item = services[0];
    assert.equal(
      (
        await admin("publish", {
          key: "service_" + item.id,
          version: 0,
          value: { ...item, url: "javascript:alert(1)", hidden: false },
        })
      ).error,
      "invalid",
    );
    for (const service of services) {
      const value = { ...service, hidden: service.id === "income" };
      assert.deepEqual(
        await admin("publish", {
          key: "service_" + service.id,
          version: 0,
          value,
        }),
        {},
        service.id,
      );
    }
    assert.deepEqual((await api("config")).site.service_income, {
      id: "income",
      hidden: true,
    });
    assert.equal(
      (
        await api("create", {
          service: "income",
          amount: 0,
          area: "sadar",
          consent: true,
          key: crypto.randomUUID(),
        })
      ).error,
      "paused",
    );
    assert.deepEqual(
      await admin("publish", {
        key: "service_extra1",
        version: 0,
        value: { ...item, id: "extra1", hidden: false },
      }),
      {},
    );
    assert.deepEqual(
      await admin("rate", {
        service: "extra1",
        amount: 12,
        until: "2099-12-31",
      }),
      {},
    );
    assert.equal((await api("config")).rates[0].amount, 12);
    const banner = { key: "banner1", value: defaultBanner, version: 0 };
    assert.equal(
      (
        await admin("publish", {
          ...banner,
          picture: "data:text/html;base64,aA==",
        })
      ).error,
      "invalid",
    );
    const picture =
      "data:image/webp;base64," +
      readFileSync("public/kashi.webp").toString("base64");
    assert.deepEqual(await admin("publish", { ...banner, picture }), {});
    assert.equal((await api("config")).site.banner1.image, true);
    assert.ok(
      (await api("picture", { key: "banner1" })).picture.startsWith(
        "data:image/webp;base64,",
      ),
    );
    assert.deepEqual(
      await admin("publish", {
        ...banner,
        version: 1,
        value: { ...defaultBanner, enabled: false },
      }),
      {},
    );
    assert.deepEqual(await api("picture", { key: "banner1" }), {});
    assert.ok((await admin("picture", { key: "banner1" })).picture);
    assert.deepEqual(
      await admin("publish", { ...banner, version: 2, picture: "reset" }),
      {},
    );
    await db.exec(readFileSync("backend/schema.sql", "utf8"));
    assert.equal((await api("config")).site.banner1.image, false);
    assert.equal((await api("config")).site.profile.phone, profile.value.phone);
  } finally {
    await db.close();
  }
});
