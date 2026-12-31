// Neon scheduled function. No database access, credentials or customer input.
const portal = "https://shreeji-janseva.onrender.com";

export default {
  async fetch(request) {
    const id = request.headers.get("x-neon-trigger-invocation-id");
    if (!id || request.method !== "POST" || new URL(request.url).pathname !== "/wake")
      return new Response(null, { status: 401 });
    const body = await request.json().catch(() => null);
    if (
      body?.version !== 1 ||
      body.invocation_id !== id ||
      body.trigger?.type !== "schedule" ||
      body.trigger.name !== "appointment-reminders"
    ) return new Response(null, { status: 401 });

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(portal + "/api/portal", {
          method: "POST",
          redirect: "error",
          headers: { Origin: portal, "Content-Type": "application/json" },
          body: JSON.stringify({ action: "pushKey" }),
          signal: AbortSignal.timeout(60000),
        });
        if (response.ok && /^B[A-Za-z0-9_-]{86}$/.test((await response.json())?.key)) {
          console.log("Shreeji reminder check passed", attempt);
          return new Response(null, { status: 204 });
        }
      } catch {
        // A cold start may time out or return HTML while the server starts.
      }
    }
    console.error("Shreeji reminder check failed");
    return new Response(null, { status: 503 });
  },
};
