import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID, randomBytes } from "node:crypto";
import type postgres from "postgres";
import type { handle } from "./core.ts";

export function bucket(env: NodeJS.ProcessEnv) {
  const {
    SCAN_ENDPOINT: endpoint,
    SCAN_ACCESS_KEY: accessKeyId,
    SCAN_SECRET: secretAccessKey,
  } = env;
  if (
    !endpoint ||
    !/^https:\/\/br-[a-z0-9-]+\.storage\.c-\d+\.ap-southeast-1\.aws\.neon\.tech$/.test(
      endpoint,
    ) ||
    !accessKeyId ||
    !secretAccessKey
  )
    throw Error();
  const client = new S3Client({
    endpoint,
    region: "ap-southeast-1",
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
    maxAttempts: 2,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const target = (Key: string) => ({ Bucket: "shreeji-documents", Key });
  return {
    async put(key: string, Body: Buffer) {
      await client.send(
        new PutObjectCommand({
          ...target(key),
          Body,
          ContentType: "application/octet-stream",
        }),
        { abortSignal: AbortSignal.timeout(12000) },
      );
    },
    async get(key: string) {
      const data = await client.send(new GetObjectCommand(target(key)), {
        abortSignal: AbortSignal.timeout(12000),
      });
      if (
        !data.Body ||
        !data.ContentLength ||
        data.ContentLength > 8 * 1024 * 1024 + 28
      )
        throw Error();
      return Buffer.from(await data.Body.transformToByteArray());
    },
    async remove(key: string) {
      await client.send(new DeleteObjectCommand(target(key)), {
        abortSignal: AbortSignal.timeout(10000),
      });
    },
  };
}
type Store = ReturnType<typeof bucket>;
export async function checkBucket(store: Store) {
  const key = "health/" + randomUUID(),
    value = randomBytes(64);
  await store.put(key, value);
  try {
    if (!(await store.get(key)).equals(value)) throw Error();
  } finally {
    await store.remove(key);
  }
}

const capacity = 4_000_000_000;
export function hostedRPC(
  sql: postgres.Sql,
  store: Store,
): Parameters<typeof handle>[5] {
  let sweeping = false,
    last = 0;
  async function sweep() {
    if (sweeping) return;
    sweeping = true;
    last = Date.now();
    try {
      const batch =
        await sql`select object_key from centre.scan_objects where due<=now() order by due limit 50`;
      for (const { object_key } of batch) {
        await store.remove(object_key);
        await sql`delete from centre.scan_objects where object_key=${object_key}`;
      }
    } catch {
      console.warn("Document cleanup will retry.");
    } finally {
      sweeping = false;
    }
  }
  return async (a, p, actor, client) => {
    const invoke = async (
      tx: postgres.Sql | postgres.TransactionSql,
      data: typeof p,
    ) =>
      (
        await tx`select public.centre_action(${a},${tx.json(data as postgres.JSONValue)}::jsonb,${actor},${client}) as r`
      )[0].r;
    try {
      if (a === "create" && Array.isArray(p.files) && p.files.some(Boolean)) {
        const batch: { object_key: string; bytes: number; body: Buffer }[] = [];
        const prepare = (value: string | null) => {
          if (!value) return null;
          const body = Buffer.from(value, "base64"),
            object_key = "scan/" + randomUUID();
          batch.push({ object_key, body, bytes: body.length });
          return object_key;
        };
        const files = p.files.map(prepare);
        const pdfs = (p.pdfs as (string | null)[]).map(prepare);
        // Reserve before any PUT. A crashed or rolled-back write expires automatically.
        const reserved = await sql.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(414561)`;
          const [row] =
            await tx`select coalesce(sum(bytes),0) as used from centre.scan_objects`;
          if (
            Number(row.used) + batch.reduce((sum, o) => sum + o.bytes, 0) >
            capacity
          )
            return false;
          await tx`insert into centre.scan_objects ${tx(batch.map(({ object_key, bytes }) => ({ object_key, bytes })))}`;
          return true;
        });
        if (!reserved) return { error: "capacity" };
        const keys = batch.map((o) => o.object_key);
        const result = await sql.begin(async (tx) => {
          const r = await invoke(tx, { ...p, files, pdfs });
          // An idempotent replay returns an old slip without inserting the new keys.
          const linked =
            await tx`update centre.scan_objects o set due=s.expires from centre.scans s where s.encrypted=o.object_key and o.object_key in ${tx(keys)} returning o.object_key`;
          if (!linked.length) {
            await tx`delete from centre.scan_objects where object_key in ${tx(keys)}`;
            return r;
          }
          if (linked.length !== keys.length) throw Error();
          await Promise.all(batch.map((o) => store.put(o.object_key, o.body)));
          return r;
        });
        return result;
      }
      const result = await invoke(sql, p);
      if (a === "desk" && result.role === "owner") {
        const [row] =
          await sql`select coalesce(sum(bytes),0) as used from centre.scan_objects`;
        result.storage = { used: Number(row.used), capacity };
      }
      if (
        (a === "viewScan" || a === "downloadPdf" || a === "verifyPdf") &&
        /^scan\/[a-f0-9-]{36}$/.test(result.encrypted)
      ) {
        result.encrypted = (await store.get(result.encrypted)).toString(
          "base64",
        );
      }
      return result;
    } catch {
      return { error: "offline" };
    } finally {
      if (a === "stage" || Date.now() - last > 60000) void sweep();
    }
  };
}
