import sharp from "sharp";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

function key(secret: string, ref: string, index: number) {
  return Buffer.from(
    hkdfSync(
      "sha256",
      secret,
      "centre.documents.v1",
      JSON.stringify([ref, index]),
      32,
    ),
  );
}

let processing = 0;
export async function seal(files: unknown, secret: string, ref: string) {
  if (!Array.isArray(files) || files.length > 5 || processing >= 2)
    throw Error();
  processing++;
  try {
    const result: (string | null)[] = [];
    let count = 0;
    for (const file of files) {
      if (file === null) {
        result.push(null);
        continue;
      }
      const pages = Array.isArray(file) ? file : [file];
      count += pages.length;
      if (!pages.length || pages.length > 8 || count > 10) throw Error();
      const parts: Buffer[] = [];
      for (const file of pages) {
        if (
          typeof file !== "string" ||
          !file.length ||
          file.length > 650000 ||
          /[^A-Za-z0-9+/=]/.test(file)
        )
          throw Error();
        const bytes = Buffer.from(file, "base64");
        if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
          throw Error();
        const img = sharp(bytes, {
          limitInputPixels: 4000000,
          failOn: "warning",
        });
        const info = await img.metadata();
        if (info.format !== "jpeg" || info.width < 32 || info.height < 32)
          throw Error();
        const clean = await img
          .rotate()
          .resize({
            width: 1800,
            height: 1800,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 86 })
          .toBuffer();
        if (clean.length > 600000) throw Error();
        parts.push(clean);
      }
      const clean =
        parts.length === 1
          ? parts[0]
          : Buffer.concat(
              parts.flatMap((part) => {
                const size = Buffer.alloc(4);
                size.writeUInt32BE(part.length);
                return [size, part];
              }),
            );
      const iv = randomBytes(12);
      const cipher = createCipheriv(
        "aes-256-gcm",
        key(secret, ref, result.length),
        iv,
      );
      result.push(
        Buffer.concat([
          iv,
          cipher.update(clean),
          cipher.final(),
          cipher.getAuthTag(),
        ]).toString("base64"),
      );
    }
    return result;
  } finally {
    processing--;
  }
}

export function unseal(
  value: string,
  secret: string,
  ref: string,
  index: number,
) {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    key(secret, ref, index),
    bytes.subarray(0, 12),
  );
  cipher.setAuthTag(bytes.subarray(-16));
  const data = Buffer.concat([
    cipher.update(bytes.subarray(12, -16)),
    cipher.final(),
  ]);
  if (data[0] === 255) return [data.toString("base64")];
  const pages: string[] = [];
  for (let pos = 0; pos < data.length;) {
    const n = data.readUInt32BE(pos);
    pos += 4;
    if (!n || pos + n > data.length || pages.length >= 8) throw Error();
    pages.push(data.subarray(pos, pos + n).toString("base64"));
    pos += n;
  }
  return pages;
}
