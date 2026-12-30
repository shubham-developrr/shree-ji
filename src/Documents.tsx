import { useEffect, useRef, useState } from "react";
import type { Requirement } from "./site";
type Translate = (hi: string, en: string) => string;
export function Requirements({
  items,
  set,
  t,
}: {
  items: Requirement[];
  set: (list: Requirement[]) => void;
  t: Translate;
}) {
  return (
    <section className="desk-stack formBuilder">
      <h3>
        {t("दस्तावेज़ अपलोड", "Document uploads")} · {items.length}/5
      </h3>
      <small>
        {t(
          "केवल ज़रूरी फ़ोटो या स्कैन माँगें। पहचान पत्र, आधार और बैंक विवरण न माँगें। मूल कागज़ों की सूची अलग है।",
          "Request only essential photos or scans. Exclude IDs, Aadhaar and banking details. The originals checklist is separate.",
        )}
      </small>
      {items.map((d, i) => {
        const update = (change: Partial<Requirement>) =>
          set(items.map((v, j) => (i === j ? { ...v, ...change } : v)));
        return (
          <div key={i} className="formBlock desk-stack">
            {([0, 1] as const).map((k) => (
              <label key={k}>
                {k === 0 ? "दस्तावेज़ का नाम" : "Document name"} {i + 1}
                <input
                  required
                  maxLength={80}
                  value={d.label[k]}
                  onChange={(e) => {
                    const label = structuredClone(d.label);
                    label[k] = e.target.value;
                    update({ label });
                  }}
                />
              </label>
            ))}
            <div className="scanOptions">
              <label className="desk-check">
                <input
                  type="checkbox"
                  checked={d.required}
                  onChange={(e) => update({ required: e.target.checked })}
                />
                {t("अनिवार्य", "Required")}
              </label>
              <button
                type="button"
                onClick={() => set(items.filter((_, j) => i !== j))}
              >
                {t("हटाएँ", "Remove")}
              </button>
            </div>
          </div>
        );
      })}
      {items.length < 5 && (
        <button
          type="button"
          onClick={() => set([...items, { label: ["", ""], required: true }])}
        >
          + {t("दस्तावेज़ जोड़ें", "Add document")}
        </button>
      )}
    </section>
  );
}

async function convert(file: File) {
  if (
    !["image/jpeg", "image/png"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    if (Math.min(canvas.width, canvas.height) < 32) throw Error();
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const q of [0.9, 0.78, 0.65, 0.5]) {
      const data = canvas.toDataURL("image/jpeg", q).split(",")[1];
      if (data && data.length <= 650000) return data;
    }
    throw Error();
  } finally {
    image.close();
  }
}
export type Files = ({ pages: string[]; original?: File } | null)[];
export async function attachments(files: Files) {
  return Promise.all(
    files.map(async (file) => {
      if (!file?.original) return file?.pages ?? null;
      const pdf = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(Error());
        reader.readAsDataURL(file.original!);
      });
      return { pdf };
    }),
  );
}
function Pager({
  pages,
  t,
  render,
}: {
  pages: string[];
  t: Translate;
  render: (image: string) => React.ReactNode;
}) {
  const [index, select] = useState(0);
  return (
    <>
      {pages.length > 1 && (
        <div className="scanPages">
          <button
            type="button"
            disabled={!index}
            onClick={() => select(index - 1)}
          >
            {t("पिछला", "Previous")}
          </button>
          <span aria-live="polite">
            {t("पृष्ठ", "Page")} {index + 1} / {pages.length}
          </span>
          <button
            type="button"
            disabled={index === pages.length - 1}
            onClick={() => select(index + 1)}
          >
            {t("अगला", "Next")}
          </button>
        </div>
      )}
      {render(pages[index])}
    </>
  );
}
export function Uploads({
  onBusy,
  items,
  t,
  files,
  set,
}: {
  items: Requirement[];
  t: Translate;
  onBusy: (state: boolean) => void;
  files: Files;
  set: (files: Files) => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(false);
  return (
    <fieldset className="scans">
      <legend>{t("दस्तावेज़ अपलोड", "Document uploads")}</legend>
      <small>
        {t(
          "JPG, PNG या PDF, प्रति फ़ाइल 8 MB तक। प्रति PDF अधिकतम 8 पृष्ठ, पूरे आवेदन में 10 पृष्ठ। मूल PDF भी रखी जाएगी। सभी PDF मिलाकर 12 MB तक। आधार, पहचान पत्र या बैंक विवरण न भेजें।",
          "JPG, PNG or PDF up to 8 MB each. Up to 8 pages per PDF and 10 pages total. Original PDFs are retained. All PDFs combined must fit within 12 MB. Do not send Aadhaar, IDs or bank details.",
        )}
      </small>
      {items.map((d, i) => (
        <div key={i}>
          <label>
            {t(...d.label)} ·{" "}
            {d.required ? t("अनिवार्य", "Required") : t("वैकल्पिक", "Optional")}
            {!files[i] && (
              <input
                type="file"
                required={d.required}
                disabled={busy}
                accept="image/jpeg,image/png,application/pdf,.pdf"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  wait(true);
                  onBusy(true);
                  fail(false);
                  try {
                    const next = [...files];
                    const left =
                      10 -
                      files.reduce((n, f) => n + (f?.pages.length ?? 0), 0);
                    if (!left || file.size > 8 * 1024 * 1024) throw Error();
                    const isPdf =
                      file.type === "application/pdf" ||
                      /\.pdf$/i.test(file.name);
                    if (
                      isPdf &&
                      file.size +
                        files.reduce(
                          (sum, f) => sum + (f?.original?.size ?? 0),
                          0,
                        ) >
                        12 * 1024 * 1024
                    )
                      throw Error();
                    next[i] = isPdf
                      ? {
                          pages: await (
                            await import("./pdf")
                          ).rasterize(file, left),
                          original: file,
                        }
                      : { pages: [await convert(file)] };
                    set(next);
                  } catch {
                    fail(true);
                  } finally {
                    wait(false);
                    onBusy(false);
                  }
                }}
              />
            )}
          </label>
          {files[i] && (
            <div>
              <Pager
                t={t}
                pages={files[i]!.pages}
                render={(image) => (
                  <img
                    alt={t(...d.label)}
                    src={"data:image/jpeg;base64," + image}
                  />
                )}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => set(files.map((v, j) => (i === j ? null : v)))}
              >
                {t("हटाएँ", "Remove")}
              </button>
            </div>
          )}
        </div>
      ))}
      {busy && (
        <p role="status">{t("दस्तावेज़ तैयार हो रहा है…", "Preparing document…")}</p>
      )}
      {error && (
        <p role="alert">
          {t(
            "फ़ाइल और पृष्ठ सीमा जाँचें। बिना पासवर्ड की PDF, JPG या PNG चुनें।",
            "Check the file and page limits. Choose an unlocked PDF, JPG or PNG.",
          )}
        </p>
      )}
    </fieldset>
  );
}

export type Scan = Requirement & {
  hasPdf?: boolean;
  status: "pending" | "verified" | "original" | "omitted";
};
export function ReviewScans({
  items,
  t,
  id,
  api,
  decide,
  closed,
  expires,
}: {
  items: Scan[];
  t: Translate;
  id: string;
  api: (action: string, p: any) => Promise<any>;
  decide: (index: number, decision: string) => void;
  closed: boolean;
  expires: string;
}) {
  const [saving, save] = useState(false);
  const [zoom, enlarge] = useState(false);
  const [preview, show] = useState<{ index: number; pages: string[] } | null>(
    null,
  );
  const [error, fail] = useState(false);
  const request = useRef(0);
  function hide() {
    request.current++;
    enlarge(false);
    show(null);
  }
  useEffect(() => {
    const changed = () => {
      if (document.hidden) hide();
    };
    document.addEventListener("visibilitychange", changed);
    window.addEventListener("beforeprint", hide);
    return () => {
      request.current++;
      document.removeEventListener("visibilitychange", changed);
      window.removeEventListener("beforeprint", hide);
    };
  }, []);
  useEffect(() => {
    if (preview) {
      const timer = setTimeout(
        hide,
        Math.min(90000, Date.parse(expires) - Date.now()),
      );
      return () => clearTimeout(timer);
    }
  }, [preview, expires]);
  const expired = Date.parse(expires) <= Date.now();
  return (
    <section className="desk-stack scanReview">
      <h3>{t("दस्तावेज़ जाँच", "Document review")}</h3>
      <small>
        {closed
          ? t("दस्तावेज़ों तक पहुँच बंद है।", "Document access has ended.")
          : expired
            ? t("समय समाप्त। मूल कागज़ जाँचें।", "Images expired. Check originals.")
            : t(
                "फ़ोटो 90 सेकंड में छिप जाएगी। उपलब्धता",
                "Images hide after 90 seconds. Available until",
              ) +
              " " +
              new Date(expires).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              }) +
              " IST"}
      </small>
      {items.map((d, index) => (
        <div className="formBlock desk-stack" key={index}>
          <strong>
            {t(...d.label)}
            {d.required ? " *" : ""}
          </strong>
          <span>
            {
              {
                verified: t("सत्यापित", "Verified"),
                pending: t("जाँच बाकी", "Pending"),
                original: t("मूल कागज़ चाहिए", "Original needed"),
                omitted: t("नहीं भेजा", "Not submitted"),
              }[d.status]
            }
          </span>
          {!closed && d.status !== "omitted" && (
            <>
              {d.hasPdf && !expired && (
                <>
                  <small>
                    {t(
                      "हस्ताक्षर की वैधता के लिए मूल फ़ाइल विश्वसनीय PDF रीडर में जाँचें।",
                      "Check signature validity in a trusted PDF reader. The portal does not validate signatures.",
                    )}
                  </small>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          t(
                            "यह आवेदक की मूल PDF है। केवल अधिकृत डिवाइस पर सहेजें। पोर्टल की समय सीमा डाउनलोड की गई प्रति पर लागू नहीं होती। काम के बाद प्रति मिटाएँ।",
                            "This is an untrusted applicant file. Save only on an authorized device. Downloaded copies do not expire with the portal. Delete the local copy after use.",
                          ),
                        )
                      )
                        return;
                      hide();
                      fail(false);
                      save(true);
                      const n = request.current;
                      try {
                        const file = await api("downloadPdf", {
                          ref: id,
                          index,
                        });
                        if (
                          n !== request.current ||
                          document.hidden ||
                          Date.parse(expires) <= Date.now()
                        )
                          return;
                        if (
                          !(file instanceof Blob) ||
                          file.type !== "application/pdf"
                        )
                          throw Error();
                        const url = URL.createObjectURL(file);
                        const a = document.createElement("a");
                        a.download = "document-" + (index + 1) + ".pdf";
                        a.href = url;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 30000);
                      } catch {
                        fail(true);
                      } finally {
                        save(false);
                      }
                    }}
                  >
                    {saving
                      ? t("डाउनलोड हो रहा है…", "Downloading…")
                      : t("मूल PDF डाउनलोड करें", "Download original PDF")}
                  </button>
                </>
              )}
              {!expired && (
                <button
                  type="button"
                  onClick={async () => {
                    hide();
                    fail(false);
                    if (preview?.index === index) return;
                    const n = request.current;
                    try {
                      const result = await api("viewScan", { ref: id, index });
                      if (n === request.current && !document.hidden)
                        show({ index, pages: result.pages ?? [result.image] });
                    } catch {
                      fail(true);
                    }
                  }}
                >
                  {preview?.index === index
                    ? t("छिपाएँ", "Hide image")
                    : t("फ़ोटो देखें", "View image")}
                </button>
              )}
              {preview?.index === index && (
                <>
                  <button
                    type="button"
                    aria-pressed={zoom}
                    onClick={() => enlarge(!zoom)}
                  >
                    {zoom ? t("पूरा देखें", "Fit image") : t("बड़ा करें", "Zoom in")}
                  </button>
                  <Pager
                    pages={preview.pages}
                    t={t}
                    render={(image) => (
                      <div className="scanFrame" tabIndex={0}>
                        <img
                          className={zoom ? "expanded" : ""}
                          alt={t(...d.label)}
                          src={"data:image/jpeg;base64," + image}
                        />
                      </div>
                    )}
                  />
                </>
              )}
              <div className="desk-inline">
                {(["verified", "original"] as const)
                  .filter((v) => v !== d.status)
                  .map((v) => (
                    <button
                      type="button"
                      key={v}
                      onClick={() => {
                        hide();
                        decide(index, v);
                      }}
                    >
                      {v === "original"
                        ? t("मूल कागज़ माँगें", "Require original")
                        : preview?.index === index
                          ? t("सत्यापित करें", "Verify scan")
                          : t("मूल देखा", "Verify in person")}
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      ))}
      {error && (
        <small role="alert">
          {t(
            "दस्तावेज़ नहीं मिला। पहुँच जाँचें।",
            "Unable to retrieve document. Check access.",
          )}
        </small>
      )}
    </section>
  );
}
