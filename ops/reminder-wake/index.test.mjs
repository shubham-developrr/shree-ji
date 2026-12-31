import assert from "node:assert/strict";
import test from "node:test";
import worker from "./index.mjs";

function request(id, name = "appointment-reminders") {
  return new Request("https://example.org/wake", {
    method: "POST",
    headers: id ? { "x-neon-trigger-invocation-id": id } : {},
    body: JSON.stringify({
      version: 1,
      invocation_id: "test",
      trigger: { type: "schedule", name },
    }),
  });
}

test("Reject unknown callers before any outbound request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.error());
  for (const req of [request(), request("different"), request("test", "other")])
    assert.equal((await worker.fetch(req)).status, 401);
  assert.equal(fetch.mock.callCount(), 0);
});

test("Retry a cold start and a loading page, checking only the public key", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://shreeji-janseva.onrender.com/api/portal");
    assert.deepEqual(JSON.parse(options.body), { action: "pushKey" });
    calls++;
    if (calls === 1) throw new Error("timeout");
    if (calls === 2) return new Response("<html>Starting</html>");
    return Response.json({ key: "B" + "a".repeat(86) });
  });
  assert.equal((await worker.fetch(request("test"))).status, 204);
  assert.equal(calls, 3);
});

test("Fail after three checks when push is unavailable", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ key: null }));
  assert.equal((await worker.fetch(request("test"))).status, 503);
  assert.equal(fetch.mock.callCount(), 3);
});
