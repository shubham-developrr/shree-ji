import { Requirements } from "./Documents";
import { useEffect, useState, type ReactNode } from "react";
import {
  Check,
  Eye,
  MapPin,
  Clock3,
  Phone,
  Image,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  catalog,
  defaultName,
  defaultBanner,
  groups,
  featured,
  type Profile,
  type Pair,
  type Site,
  type Listing,
  type Banner,
} from "./site";
import Builder, { duplicate } from "./Builder";
import { standardIds } from "./site";
import { FormFields } from "./FormFields";
import { centre } from "./api";
type Props = {
  site: Site;
  t: (hi: string, en: string) => string;
  api: (a: string, p: any) => Promise<any>;
  publish: (payload: any, title: string) => void;
};
const blank: Listing = {
  id: "",
  hi: "",
  en: "",
  aliases: "",
  group: 0,
  url: "",
  info: ["", ""],
  docs: [],
  hidden: false,
};
function Fields({
  label,
  pair,
  change,
  max = 80,
  area = false,
  required = true,
}: {
  label: string;
  pair: Pair;
  change: (v: Pair) => void;
  max?: number;
  area?: boolean;
  required?: boolean;
}) {
  const Field = area ? "textarea" : "input";
  return (
    <div className="desk-pair">
      {pair.map((v, i) => (
        <label key={i}>
          {label} · {i ? "English" : "हिन्दी"}
          <Field
            lang={i ? "en" : "hi"}
            required={required}
            maxLength={max}
            value={v}
            onChange={(e) =>
              change(i ? [pair[0], e.target.value] : [e.target.value, pair[1]])
            }
          />
        </label>
      ))}
    </div>
  );
}
function Edit({
  title,
  children,
  preview,
  save,
  t,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  preview: ReactNode;
  save: () => void;
  t: Props["t"];
  disabled?: boolean;
}) {
  return (
    <div className="siteLayout">
      <form
        className="desk-card desk-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled) save();
        }}
      >
        <h2>{title}</h2>
        {children}
        <button className="desk-positive" disabled={disabled}>
          <Check />
          {t("वेबसाइट पर प्रकाशित करें", "Publish to website")}
        </button>
      </form>
      <div className="desk-card desk-stack sitePreview">
        <h3>
          <Eye /> {t("पूर्वावलोकन", "Preview")}
        </h3>
        {preview}
      </div>
    </div>
  );
}
export function ProfileEditor({ site, t, publish }: Props) {
  const [v, set] = useState<Profile>(
    site.profile ?? {
      name: defaultName,
      address: [centre.address, centre.address],
      phone: centre.phone,
      hours: [centre.hours, centre.hours],
    },
  );
  const title = t("केंद्र की जानकारी", "Centre details");
  return (
    <Edit
      {...{ title, t }}
      disabled={!!v.phone && !validPhone(v.phone)}
      save={() => publish({ key: "profile", value: v }, title)}
      preview={
        <>
          <h2>{t(...v.name)}</h2>
          <p>
            <MapPin /> {t(...v.address) || v.address[0] || v.address[1]}
          </p>
          <p>
            <Clock3 /> {t(...v.hours) || v.hours[0] || v.hours[1]}
          </p>
          <p>
            <Phone /> {v.phone}
          </p>
        </>
      }
    >
      <Fields
        label={t("केंद्र का नाम", "Centre name")}
        pair={v.name}
        change={(name) => set({ ...v, name })}
      />
      <Fields
        label={t("पूरा पता", "Address")}
        pair={v.address}
        area
        max={260}
        required={false}
        change={(address) => set({ ...v, address })}
      />
      <Fields
        label={t("दिन और समय", "Opening days and hours")}
        pair={v.hours}
        max={160}
        required={false}
        change={(hours) => set({ ...v, hours })}
      />
      <label>
        {t("सार्वजनिक फ़ोन नंबर", "Public phone")}
        <input
          type="tel"
          maxLength={22}
          value={v.phone}
          onChange={(e) => set({ ...v, phone: e.target.value })}
        />
      </label>
      {v.phone && !validPhone(v.phone) && (
        <p role="alert">
          {t("10 से 13 अंक लिखें।", "Enter a phone number with 10 to 13 digits.")}
        </p>
      )}
      <small>
        {t(
          "अंग्रेज़ी में पता या समय खाली होने पर हिन्दी का विवरण दिखेगा।",
          "Leave English address or hours blank to use Hindi.",
        )}
      </small>
    </Edit>
  );
}
const validPhone = (phone: string) =>
  /^\+?[\d ()-]+$/.test(phone) && /^\d{10,13}$/.test(phone.replace(/\D/g, ""));
function ListingEditor({ item, t, publish }: Props & { item: Listing }) {
  const [v, set] = useState({ ...item, hidden: !!item.hidden });
  const [docs, update] = useState<Pair>([
    v.docs.map((x) => x[0]).join("\n"),
    v.docs.map((x) => x[1]).join("\n"),
  ]);
  const lines = docs.map((d) =>
    d
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const mismatch =
    lines[0].length !== lines[1].length ||
    lines.some((col) => col.length > 16 || col.some((x) => x.length > 200));
  const title = t("सेवा का विवरण", "Service details");
  return (
    <Edit
      title={title}
      t={t}
      disabled={mismatch || !!(v.form?.enabled && duplicate(v.form))}
      save={() =>
        publish(
          {
            key: "service_" + v.id,
            value: {
              ...v,
              visitRequired:
                ((standardIds.includes(v.id) || v.form?.visits) &&
                  !!v.visitRequired) ||
                false,
              form: v.form?.enabled
                ? v.form
                : item.form
                  ? { ...item.form, enabled: false }
                  : undefined,
              docs: lines[0].map((line, i) => [line, lines[1][i]]),
            },
          },
          t(v.hi, v.en),
        )
      }
      preview={
        <>
          <h2>{t(v.hi, v.en)}</h2>
          <small>
            {v.hidden ? t("सूची से छिपी", "Hidden") : t("सार्वजनिक", "Public")}
          </small>
          <p>{t(...v.info)}</p>
          <ul>
            {lines[t("0", "1") === "0" ? 0 : 1].map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
          {(standardIds.includes(v.id) || v.form?.enabled) &&
            !!v.uploads?.length && (
              <>
                <h3>{t("दस्तावेज़ अपलोड", "Document uploads")}</h3>
                <ul>
                  {v.uploads.map((d, i) => (
                    <li key={i}>
                      {t(...d.label)} ·{" "}
                      {d.required
                        ? t("अनिवार्य", "Required")
                        : t("वैकल्पिक", "Optional")}
                    </li>
                  ))}
                </ul>
              </>
            )}
          {v.form?.enabled && (
            <>
              <h3>{t("आवेदन फ़ॉर्म", "Application form")}</h3>
              <FormFields form={v.form} t={t} answers={[]} />
              <h3>{t("कार्यप्रवाह", "Workflow")}</h3>
              <ol>
                {v.form.steps.map((s, i) => (
                  <li key={i}>{t(...s.label)}</li>
                ))}
              </ol>
            </>
          )}
        </>
      }
    >
      <Fields
        label={t("नाम", "Name")}
        pair={[v.hi, v.en]}
        change={([hi, en]) => set({ ...v, hi, en })}
      />
      <label>
        {t("श्रेणी", "Category")}
        <select
          value={v.group}
          onChange={(e) => set({ ...v, group: Number(e.target.value) })}
        >
          {groups.map(([h, e], i) => (
            <option key={i} value={i}>
              {t(h, e)}
            </option>
          ))}
        </select>
      </label>
      <Fields
        label={t("जानकारी", "Guidance")}
        pair={v.info}
        change={(info) => set({ ...v, info })}
        max={750}
        area
      />
      <Fields
        label={t("दस्तावेज़", "Documents")}
        pair={docs}
        change={update}
        area
        max={3300}
        required={false}
      />
      <small>
        {t(
          "एक पंक्ति में एक दस्तावेज़। दोनों भाषाओं में एक ही क्रम रखें।",
          "One document per line in the same order in both languages.",
        )}
      </small>
      {mismatch && (
        <p role="alert">
          {t(
            "दोनों सूचियों में बराबर पंक्तियाँ रखें। अधिकतम 16 पंक्तियाँ, हर पंक्ति 200 अक्षर।",
            "Match both lists. Use up to 16 lines of 200 characters each.",
          )}
        </p>
      )}
      <label>
        {t("खोज के शब्द", "Search keywords")}
        <input
          maxLength={400}
          value={v.aliases}
          onChange={(e) => set({ ...v, aliases: e.target.value })}
        />
      </label>
      {v.id !== "pan" && (
        <label>
          {t("आधिकारिक लिंक (वैकल्पिक)", "Official link (optional)")}
          <input
            type="url"
            maxLength={500}
            value={v.url}
            onChange={(e) => set({ ...v, url: e.target.value })}
          />
          <small>
            {t(
              "नए लिंक केवल HTTPS gov.in या nic.in वेबसाइटों के लिए।",
              "New links must use HTTPS on gov.in or nic.in.",
            )}
          </small>
        </label>
      )}
      <label className="desk-check">
        <input
          type="checkbox"
          checked={!v.hidden}
          onChange={(e) => set({ ...v, hidden: !e.target.checked })}
        />
        {t("वेबसाइट पर दिखाएँ", "Show on website")}
      </label>
      {!standardIds.includes(v.id) && (
        <Builder t={t} value={v.form} set={(form) => set({ ...v, form })} />
      )}
      {(standardIds.includes(v.id) || (v.form?.enabled && v.form.visits)) && (
        <label className="desk-check">
          <input
            type="checkbox"
            checked={!!v.visitRequired}
            onChange={(e) => set({ ...v, visitRequired: e.target.checked })}
          />
          {t(
            "ऑनलाइन अनुरोध के लिए श्रीजी अपॉइंटमेंट अनिवार्य करें",
            "Require a Shreeji appointment for online requests",
          )}
        </label>
      )}
      {(standardIds.includes(v.id) || v.form?.enabled) && (
        <Requirements
          items={v.uploads ?? []}
          t={t}
          set={(uploads) => set({ ...v, uploads })}
        />
      )}
      <small>
        {standardIds.includes(v.id) || v.form?.enabled
          ? t(
              "छिपाने पर नए आवेदन बंद हो जाएँगे। पुराने आवेदन सुरक्षित रहेंगे।",
              "Hiding stops intake and keeps existing cases.",
            )
          : t(
              "केवल मार्गदर्शन। ऑनलाइन आवेदन नहीं लिए जाएँगे।",
              "Guidance only. No online intake.",
            )}
      </small>
    </Edit>
  );
}
export function Listings(props: Props) {
  const { site, t } = props,
    items = catalog(site);
  const [id, select] = useState("income");
  const next = Array.from({ length: 50 }, (_, i) => "extra" + (i + 1)).find(
    (key) => !items.some((s) => s.id === key),
  );
  const item = items.find((x) => x.id === id);
  return (
    <>
      <div className="desk-card desk-inline siteSelect">
        <select
          aria-label={t("सेवा चुनें", "Choose service")}
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          {items.map((x) => (
            <option key={x.id} value={x.id}>
              {t(x.hi, x.en)}
              {x.hidden ? t(" (छिपी)", " (hidden)") : ""}
            </option>
          ))}
          {!item && <option value={id}>{t("नई सेवा", "New service")}</option>}
        </select>
        {next && (
          <button onClick={() => select(next)}>
            <Plus />
            {t("सेवा जोड़ें", "Add service")}
          </button>
        )}
      </div>
      <ListingEditor
        key={id + ":" + site.versions?.["service_" + id]}
        {...props}
        item={item ?? { ...blank, id }}
      />
    </>
  );
}
export function Shortcuts({ t, site, publish }: Props) {
  const items = catalog(site).filter((x) => !x.hidden);
  const [ids, set] = useState(
    (site.home?.ids ?? featured).filter((id) => items.some((i) => i.id === id)),
  );
  const title = t("मुखपृष्ठ की लोकप्रिय सेवाएँ", "Homepage shortcuts");
  return (
    <Edit
      t={t}
      title={title}
      disabled={!ids.filter(Boolean).length}
      save={() =>
        publish({ key: "home", value: { ids: ids.filter(Boolean) } }, title)
      }
      preview={
        <>
          {ids.map((id) => {
            const s = items.find((i) => i.id === id);
            return s ? <strong key={id}>{t(s.hi, s.en)}</strong> : null;
          })}
        </>
      }
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <label key={i}>
          {t("स्थान", "Position")} {i + 1}
          <select
            value={ids[i] ?? ""}
            onChange={(e) => {
              const arr = [...ids];
              arr[i] = e.target.value;
              set(arr);
            }}
          >
            <option value="">—</option>
            {items.map((x) => (
              <option
                key={x.id}
                value={x.id}
                disabled={ids.includes(x.id) && ids[i] !== x.id}
              >
                {t(x.hi, x.en)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </Edit>
  );
}
async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8000000
  )
    throw Error();
  const src = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1800;
    canvas.height = 600;
    const w = Math.min(src.width, src.height * 3),
      h = w / 3;
    canvas
      .getContext("2d")!
      .drawImage(
        src,
        (src.width - w) / 2,
        (src.height - h) / 2,
        w,
        h,
        0,
        0,
        1800,
        600,
      );
    const value = canvas.toDataURL("image/webp", 0.82);
    if (value.length > 1050000 || !value.startsWith("data:image/webp;"))
      throw Error();
    return value;
  } finally {
    src.close();
  }
}
function BannerForm({ t, api, publish, site, slot }: Props & { slot: number }) {
  const key = "banner" + slot;
  const current = site[`banner${slot}`];
  const [v, set] = useState<Banner>(
    current ?? { ...defaultBanner, enabled: true },
  );
  const [image, load] = useState("");
  const [picture, replace] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  useEffect(() => {
    if (current?.image)
      api("picture", { key })
        .then((x) => load(x.picture))
        .catch(() => fail(true));
  }, [current?.image, key, api]);
  const title = t("मुखपृष्ठ बैनर", "Homepage banner") + " " + slot;
  return (
    <Edit
      title={title}
      t={t}
      disabled={busy || error}
      save={() =>
        publish(
          {
            key,
            value: { enabled: v.enabled, label: v.label, title: v.title },
            picture: picture || undefined,
          },
          title,
        )
      }
      preview={
        <>
          <img
            className="siteArt"
            src={
              picture === "reset"
                ? "/kashi.webp"
                : picture || image || "/kashi.webp"
            }
            alt=""
          />
          <strong>{t(...v.label)}</strong>
          <h2>{t(...v.title)}</h2>
          <small>{v.enabled ? t("सार्वजनिक", "Public") : t("बंद", "Off")}</small>
        </>
      }
    >
      <Fields
        label={t("छोटा शीर्षक", "Label")}
        max={55}
        pair={v.label}
        change={(label) => set({ ...v, label })}
      />
      <Fields
        label={t("मुख्य शीर्षक", "Headline")}
        max={72}
        pair={v.title}
        change={(title) => set({ ...v, title })}
      />
      <label>
        {t("चित्र बदलें", "Replace image")}
        <input
          type="file"
          disabled={busy}
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            wait(true);
            fail(false);
            try {
              replace(await compress(file));
            } catch {
              fail(true);
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <small>
        {t(
          "JPG, PNG या WebP · 8 MB तक। बीच से 3:1 में काटा जाएगा। सभी बैनर बंद होने पर मूल बैनर दिखेगा।",
          "JPG, PNG or WebP up to 8 MB. Cropped centrally to 3:1. If all are off, the original banner appears.",
        )}
      </small>
      {error && (
        <p role="alert">
          {t(
            "चित्र नहीं खुला। छोटा चित्र चुनें।",
            "Could not load image. Try a smaller file.",
          )}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          fail(false);
          replace("reset");
          set(defaultBanner);
        }}
      >
        <RotateCcw />
        {t("मूल बैनर वापस लाएँ", "Restore original banner")}
      </button>
      <label className="desk-check">
        <input
          type="checkbox"
          checked={v.enabled}
          onChange={(e) => set({ ...v, enabled: e.target.checked })}
        />
        {t("बैनर दिखाएँ", "Show banner")}
      </label>
    </Edit>
  );
}
export function Banners(props: Props) {
  const [slot, set] = useState(1);
  return (
    <>
      <div className="desk-actions siteSelect">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            className={slot === n ? "desk-primary" : ""}
            onClick={() => set(n)}
          >
            <Image />
            {props.t("बैनर", "Banner")} {n}
          </button>
        ))}
      </div>
      <BannerForm
        {...props}
        key={slot + ":" + props.site.versions?.["banner" + slot]}
        slot={slot}
      />
    </>
  );
}
