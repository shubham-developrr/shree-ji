import { z } from "zod";
import sharp from "sharp";
import { services } from "../src/catalog.ts";
const text = (limit: number) => z.string().trim().max(limit);
const pair = (n: number) => z.tuple([text(n).min(1), text(n).min(1)]);
const id = z
  .string()
  .refine(
    (v) =>
      services.some((s) => s.id === v) ||
      /^extra([1-9]|[1-4][0-9]|50)$/.test(v),
  );
const profile = z
  .object({
    name: pair(80),
    address: z.tuple([text(260), text(260)]),
    hours: z.tuple([text(160), text(160)]),
    phone: text(22).refine(
      (v) =>
        !v ||
        (/^\+?[\d ()-]+$/.test(v) && /^\d{10,13}$/.test(v.replace(/\D/g, ""))),
    ),
  })
  .strict();
const banner = z
  .object({ title: pair(72), label: pair(55), enabled: z.boolean() })
  .strict();
const home = z
  .object({
    ids: z
      .array(id)
      .min(1)
      .max(6)
      .refine((a) => new Set(a).size === a.length),
  })
  .strict();
const distinct = (labels: string[][]) =>
  [0, 1].every(
    (i) =>
      new Set(labels.map((pair) => pair[i].toLowerCase())).size ===
      labels.length,
  );
const form = z
  .object({
    enabled: z.boolean(),
    visits: z.boolean(),
    fields: z
      .array(
        z
          .object({
            type: z.enum([
              "text",
              "textarea",
              "number",
              "date",
              "phone",
              "pin",
              "past",
              "email",
              "select",
              "checkbox",
            ]),
            todayFor: text(64).min(1).optional(),
            afterDeparture: z.boolean().optional(),
            requiredFor: text(64).min(1).optional(),
            label: pair(80),
            required: z.boolean(),
            options: z.array(pair(64)).max(10),
          })
          .strict()
          .refine((f) =>
            f.type === "select"
              ? f.options.length >= 2 && distinct(f.options)
              : !f.options.length,
          ),
      )
      .min(1)
      .max(24)
      .refine(
        (fs) =>
          fs.filter((f) => f.todayFor).length <= 1 &&
          fs.every((f, i) => {
            if (f.todayFor)
              return (
                f.type === "date" &&
                f.required &&
                !f.requiredFor &&
                !f.afterDeparture &&
                fs
                  .slice(0, i)
                  .flatMap((q) => q.options)
                  .filter((o) => o[1] === f.todayFor).length === 1
              );
            return (
              !f.afterDeparture ||
              (f.type === "date" && fs.slice(0, i).some((q) => q.todayFor))
            );
          }),
      )
      .refine((fs) =>
        fs.every(
          (f, i) =>
            !f.requiredFor ||
            (f.required &&
              f.type !== "select" &&
              fs
                .slice(0, i)
                .flatMap((q) => q.options)
                .filter((o) => o[1] === f.requiredFor).length === 1),
        ),
      )
      .refine((fs) => distinct(fs.map((f) => f.label))),
    steps: z
      .array(
        z
          .object({ label: pair(60), owner: z.boolean(), paid: z.boolean() })
          .strict(),
      )
      .min(1)
      .max(10)
      .refine((ss) => distinct(ss.map((s) => s.label))),
  })
  .strict();
const listing = z
  .object({
    id,
    visitRequired: z.boolean().optional(),
    uploads: z
      .array(z.object({ label: pair(80), required: z.boolean() }).strict())
      .max(5)
      .refine((items) =>
        [0, 1].every(
          (i) =>
            new Set(items.map((d) => d.label[i].toLowerCase())).size ===
            items.length,
        ),
      )
      .optional(),
    form: form.optional(),
    hi: text(84).min(1),
    en: text(84).min(1),
    hidden: z.boolean(),
    info: pair(750),
    docs: z.array(pair(200)).max(16),
    group: z.number().int().min(0).max(5),
    aliases: text(400),
    url: text(500),
  })
  .strict()
  .refine((s) => {
    if (s.visitRequired && s.form && !s.form.visits) return false;
    if (s.form && ["income", "caste", "domicile", "pan"].includes(s.id))
      return false;
    if (!s.url || services.some((x) => x.id === s.id && x.url === s.url))
      return true;
    try {
      const u = new URL(s.url);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        !u.port &&
        /\.(gov|nic)\.in$/.test(u.hostname)
      );
    } catch {
      return false;
    }
  });
export async function validatePublish(raw: unknown) {
  const { key, version, value, picture } = z
    .object({
      key: text(32),
      version: z.number().int().nonnegative(),
      value: z.record(z.string(), z.unknown()),
      picture: z.string().optional(),
    })
    .strict()
    .parse(raw);
  const result = { key, version };
  if (key === "profile" && !picture)
    return { ...result, value: profile.parse(value) };
  if (key === "home" && !picture)
    return { ...result, value: home.parse(value) };
  if (key.startsWith("service_") && !picture && key === "service_" + value.id)
    return { ...result, value: listing.parse(value) };
  if (!/^banner[123]$/.test(key)) throw Error();
  const slide = banner.parse(value);
  if (!picture || picture === "reset")
    return { ...result, value: slide, picture };
  if (!/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(picture)) throw Error();
  const input = Buffer.from(picture.split(",")[1], "base64");
  const img = sharp(input, { limitInputPixels: 4000000 });
  const meta = await img.metadata();
  if (meta.format !== "webp" || (meta.pages && meta.pages > 1)) throw Error();
  const data = await img
    .resize({
      width: 1800,
      height: 600,
      fit: "cover",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer();
  if (data.length > 550000) throw Error();
  return {
    ...result,
    value: slide,
    picture: "data:image/webp;base64," + data.toString("base64"),
  };
}
export const validService = (v: unknown) => id.safeParse(v).success;
