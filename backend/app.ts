import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes } from "node:crypto";
import { authenticate, type Account } from "./auth.ts";
import { handle } from "./core.ts";
type Options = {
  origin: string;
  alerts?: {
    publicKey: string;
    wake: () => void;
    mail?: Parameters<typeof handle>[6];
  };
  accounts: Account[];
  secret: string;
  upi: boolean;
  run: Parameters<typeof handle>[5];
  consume: (email: string, step: number) => Promise<boolean>;
};
export function makeApp(opts: Options) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "script-src": ["'self'", "'unsafe-inline'"],
          "frame-ancestors": ["'none'"],
        },
      },
    }),
  );
  app.get("/healthz", (_, res) => res.send("OK"));
  const sessions = new Map<string, { email: string; until: number }>();
  const sweep = () => {
    for (const [key, s] of sessions)
      if (s.until <= Date.now()) sessions.delete(key);
  };
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (req.get("origin") !== opts.origin || req.method !== "POST") {
        res.sendStatus(403);
        return;
      }
      sweep();
      next();
    },

    rateLimit({ windowMs: 60000, limit: 120 }),
  );
  let inflight = 0;
  app.post(
    "/api/intake",
    rateLimit({ windowMs: 600000, limit: 15 }),
    (req, res, next) => {
      if (inflight >= 2) {
        res.status(429).json({ error: "limit" });
        return;
      }
      inflight++;
      res.once("close", () => {
        inflight--;
      });
      next();
    },
    express.json({ limit: "20mb", inflate: false }),
    (req, res, next) => {
      if (
        req.body?.action !== "create" ||
        !Array.isArray(req.body.payload?.files)
      )
        return res.status(400).json({ error: "invalid" });
      next();
    },
  );
  app.use("/api", (req, res, next) => {
    const key = req.get("authorization")?.slice(7);
    return express.json({
      limit: key && sessions.has(key) ? "1150kb" : "24kb",
      inflate: false,
    })(req, res, next);
  });
  app.post(
    "/api/login",
    rateLimit({ windowMs: 600000, limit: 10 }),
    async (req, res) => {
      const user = await authenticate(opts.accounts, req.body);
      if (!user || !(await opts.consume(user.email, user.step))) {
        res.status(403).json({ error: "forbidden" });
        return;
      }
      const token = randomBytes(32).toString("hex");
      sessions.set(token, { email: user.email, until: Date.now() + 900000 });
      res.json({ token });
    },
  );
  app.post("/api/logout", (req, res) => {
    sessions.delete(req.get("authorization")?.slice(7) ?? "");
    res.sendStatus(204);
  });
  app.post(["/api/portal", "/api/intake"], async (req, res) => {
    const auth = req.get("authorization");
    const session = auth?.startsWith("Bearer ")
      ? sessions.get(auth.slice(7))
      : undefined;
    if (auth && !session) {
      res.json({ error: "forbidden" });
      return;
    }
    if (session) session.until = Date.now() + 900000;
    const action = req.body?.action;
    if (
      action === "alerts" &&
      !opts.alerts &&
      req.body?.payload?.mode === "on"
    ) {
      res.json({ error: "offline" });
      return;
    }
    if (action === "pushKey") {
      res.json({ key: opts.alerts?.publicKey ?? null });
      return;
    }
    const result = await handle(
      req.body,
      session?.email ?? null,
      req.ip ?? "unknown",
      opts.secret,
      opts.upi,
      opts.run,
      opts.alerts?.mail,
    );
    if (
      !result.error &&
      [
        "email",
        "alerts",
        "stage",
        "reviewScan",
        "appointment",
        "rotate",
      ].includes(action) &&
      !(
        ["alerts", "email"].includes(action) &&
        req.body?.payload?.mode === "check"
      )
    )
      opts.alerts?.wake();
    if (Buffer.isBuffer(result.pdf)) {
      res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="original.pdf"',
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(result.pdf);
      return;
    }
    res.json(result);
  });
  app.use(express.static("dist", { dotfiles: "deny" }));
  const fail: express.ErrorRequestHandler = (_err, _req, res, _next) => {
    res.status(400).json({ error: "invalid" });
  };
  app.use(fail);
  return app;
}
