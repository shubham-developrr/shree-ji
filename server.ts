import { PGlite } from "@electric-sql/pglite";
import { readFileSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { handle } from "./backend/core.ts";
import { createServer } from "node:http";
import { dev, preview } from "astro";
const dir = ".local-pilot";
mkdirSync(dir, { recursive: true });
if (!existsSync(dir + "/key"))
  writeFileSync(dir + "/key", randomBytes(48).toString("base64"), {
    mode: 0o600,
  });
const secret = readFileSync(dir + "/key", "utf8");
const db = new PGlite(dir + "/pg");
{
  await db.exec(readFileSync("backend/schema.sql", "utf8"));
  await db.exec(
    "insert into centre.members values('owner@example.invalid','owner') on conflict do nothing",
  );
}
const astro = process.argv.includes("--preview") ? preview : dev;
const server = await astro({ server: { host: "127.0.0.1", port: 4321 } });
const origin =
  "http://127.0.0.1:" +
  ("address" in server ? server.address.port : server.port);
createServer(async (req, res) => {
  if (req.headers.origin !== origin || req.headers.host !== "127.0.0.1:4322") {
    res.writeHead(403);
    res.end();
    return;
  }
  res.setHeaders(
    new Headers({
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "content-type,authorization",
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    }),
  );
  if (req.method === "OPTIONS") {
    res.end();
    return;
  }
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      body += part;
      if (body.length > 20971520) throw Error();
    }
    const result = await handle(
      JSON.parse(body),
      req.headers.authorization === "Bearer local"
        ? "owner@example.invalid"
        : null,
      "local",
      secret,
      false,
      async (a, p, actor, ip) => {
        const { rows } = await db.query<{ r: any }>(
          "select public.centre_action($1,$2::jsonb,$3,$4) as r",
          [a, JSON.stringify(p), actor, ip],
        );
        return rows[0].r;
      },
    );
    if (Buffer.isBuffer(result.pdf)) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment");
      res.end(result.pdf);
      return;
    }
    res.end(JSON.stringify(result));
  } catch (e) {
    console.error("Local request failed");
    res.end('{"error":"invalid"}');
  }
}).listen(4322, "127.0.0.1", () => console.log("LOCAL TRAINING ONLY", origin));
