import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./core.ts";
const env = (k: string) => Deno.env.get(k) || "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});
Deno.serve(async (req) => {
  const origin = env("SITE_ORIGIN");
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers":
      "content-type, authorization, apikey, x-region",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Cache-Control": "no-store",
  };
  const send = (o: unknown) => Response.json(o, { headers });
  if (!origin || req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (
    req.method !== "POST" ||
    env("SB_REGION") !== "ap-south-1" ||
    Number(req.headers.get("content-length")) > 4096
  )
    return send({ error: "offline" });
  try {
    const input = await req.json();
    const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
    let actor = null;
    if (token) {
      const {
        data: { user },
      } = await db.auth.getUser(token);
      if (
        !user?.email_confirmed_at ||
        !user.email ||
        !user.factors?.some(
          (f) => f.status === "verified" && f.factor_type === "totp",
        )
      )
        return send({ error: "forbidden" });
      const { data } = await db.auth.getClaims(token);
      if (data?.claims.aal !== "aal2") return send({ error: "forbidden" });
      actor = user.email;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    return send(
      await handle(
        input,
        actor,
        ip,
        env("TRACKING_SECRET"),
        env("ENABLE_UPI") === "true",
        async (a, p, actor_id, client_id) => {
          const { data, error } = await db.rpc("centre_action", {
            a,
            p,
            actor_id,
            client_id,
          });
          if (error) throw error;
          return data;
        },
      ),
    );
  } catch {
    return send({ error: "invalid" });
  }
});
