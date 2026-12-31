import { ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { brokenRule, renameOption } from "./site";
import type { Field, Pair, ServiceForm } from "./site";
import { kinds, type Translate } from "./FormFields";
const empty = (): Field => ({
  label: ["", ""],
  type: "text",
  required: true,
  options: [],
});
const initial = (): ServiceForm => ({
  enabled: true,
  visits: true,
  fields: [empty()],
  steps: [
    { label: ["जाँच जारी है", "Under review"], paid: false, owner: false },
    {
      label: ["सेवा तैयार है", "Ready for collection"],
      paid: false,
      owner: false,
    },
  ],
});
function reOrder<T>(items: T[], index: number, move: number) {
  const out = items.slice();
  const [item] = out.splice(index, 1);
  if (move) out.splice(index + move, 0, item);
  return out;
}
function names(v: Pair, change: (v: Pair) => void, title: string, max = 80) {
  return (
    <div className="desk-pair">
      {v.map((text, i) => (
        <label key={i}>
          {title} · {i ? "English" : "हिन्दी"}
          <input
            required
            maxLength={max}
            value={text}
            onChange={(e) =>
              change(i ? [v[0], e.target.value] : [e.target.value, v[1]])
            }
          />
        </label>
      ))}
    </div>
  );
}
function distinct(labels: Pair[]) {
  return [0, 1].every(
    (i) =>
      new Set(labels.map((v) => v[i].toLowerCase().trim())).size ===
      labels.length,
  );
}
export const duplicate = (form: ServiceForm) =>
  !distinct(form.fields.map((f) => f.label)) ||
  !distinct(form.steps.map((s) => s.label)) ||
  form.fields.some(
    (f, i) => !distinct(f.options) || brokenRule(form.fields, i),
  );
export default function Builder({
  value,
  set,
  t,
}: {
  value?: ServiceForm;
  set: (v: ServiceForm) => void;
  t: Translate;
}) {
  const v = value ?? initial();
  const patch = (changes: Partial<ServiceForm>) => set({ ...v, ...changes });
  const field = (i: number, changes: Partial<Field>) =>
    patch({
      fields: v.fields.map((f, j) => (i === j ? { ...f, ...changes } : f)),
    });
  const controls = (
    i: number,
    size: number,
    move: (offset: number) => void,
    min = 1,
  ) => (
    <div className="sortTools">
      <button
        type="button"
        aria-label={t("ऊपर", "Move up")}
        disabled={!i}
        onClick={() => move(-1)}
      >
        <ArrowUp />
      </button>
      <button
        type="button"
        aria-label={t("नीचे", "Move down")}
        disabled={i === size - 1}
        onClick={() => move(1)}
      >
        <ArrowDown />
      </button>
      <button
        type="button"
        aria-label={t("हटाएँ", "Remove")}
        disabled={size <= min}
        onClick={() => move(0)}
      >
        <Trash2 />
      </button>
    </div>
  );
  return (
    <div className="desk-stack formBuilder">
      <h3>{t("आवेदन फ़ॉर्म और कार्यप्रवाह", "Application form and workflow")}</h3>
      <label className="desk-check">
        <input
          type="checkbox"
          checked={!!value?.enabled}
          onChange={(e) => patch({ enabled: e.target.checked })}
        />
        {t(
          "ऑनलाइन और काउंटर पर आवेदन लें",
          "Accept online and walk-in applications",
        )}
      </label>
      {!value?.enabled ? (
        <small>
          {t(
            "अभी केवल मार्गदर्शन। फ़ॉर्म चालू करने पर नए आवेदन ले सकेंगे।",
            "Guidance only. Enable the form to accept new applications.",
          )}
        </small>
      ) : (
        <>
          <p>
            {t(
              "आधार, पैन नंबर, बैंक विवरण, पासवर्ड या ओटीपी न माँगें। केवल सेवा के लिए ज़रूरी जानकारी लें।",
              "Collect only essential details. Never ask for ID numbers, banking details, passwords or OTPs.",
            )}
          </p>
          <label className="desk-check">
            <input
              type="checkbox"
              checked={v.visits}
              onChange={(e) => patch({ visits: e.target.checked })}
            />
            {t("केंद्र की बुकिंग चालू करें", "Enable centre appointments")}
          </label>
          {v.fields.map((f, i) => (
            <div className="formBlock desk-stack" key={i}>
              <div className="desk-between">
                <strong>
                  {t("प्रश्न", "Field")} {i + 1}
                </strong>
                {controls(i, v.fields.length, (d) =>
                  patch({ fields: reOrder(v.fields, i, d) }),
                )}
              </div>
              {names(
                f.label,
                (label) => field(i, { label }),
                t("प्रश्न", "Label"),
              )}
              <div className="desk-pair">
                <label>
                  {t("उत्तर का प्रकार", "Field type")}
                  <select
                    value={f.type}
                    onChange={(e) => {
                      const type = e.target.value as Field["type"];
                      field(i, {
                        type,
                        todayFor: undefined,
                        afterDeparture: undefined,
                        requiredFor:
                          type === "select" ? undefined : f.requiredFor,
                        options:
                          type === "select"
                            ? [
                                ["", ""],
                                ["", ""],
                              ]
                            : [],
                      });
                    }}
                  >
                    {Object.entries(kinds).map(([key, label]) => (
                      <option key={key} value={key}>
                        {t(...label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="desk-check">
                  <input
                    type="checkbox"
                    disabled={f.requiredFor !== undefined || !!f.todayFor}
                    checked={f.required}
                    onChange={(e) => field(i, { required: e.target.checked })}
                  />
                  {t("अनिवार्य", "Required")}
                </label>
              </div>
              {f.todayFor !== undefined ? (
                <label>
                  {t(
                    "इस विकल्प पर यात्रा आज या बाद की हो",
                    "Require today or later for this choice",
                  )}
                  <select
                    value={f.todayFor}
                    onChange={(e) => field(i, { todayFor: e.target.value })}
                  >
                    {v.fields
                      .slice(0, i)
                      .flatMap((q) => q.options)
                      .map((o, j) => (
                        <option key={j} value={o[1]}>
                          {t(...o)}
                        </option>
                      ))}
                  </select>
                </label>
              ) : (
                (f.requiredFor !== undefined ||
                  (f.type !== "select" &&
                    v.fields.slice(0, i).some((q) => q.options.length))) && (
                  <label>
                    {t(
                      "सिर्फ़ इस विकल्प पर दिखाएँ और अनिवार्य करें",
                      "Show and require only for this choice",
                    )}
                    <select
                      value={f.requiredFor ?? ""}
                      onChange={(e) =>
                        field(i, {
                          requiredFor: e.target.value || undefined,
                          required: !!e.target.value,
                        })
                      }
                    >
                      {brokenRule(v.fields, i) && (
                        <option disabled value={f.requiredFor}>
                          {t("शर्त फिर चुनें", "Reconnect choice")} ·{" "}
                          {f.requiredFor}
                        </option>
                      )}
                      <option value="">{t("हमेशा दिखाएँ", "Always show")}</option>
                      {v.fields
                        .slice(0, i)
                        .flatMap((q) => q.options)
                        .filter(
                          (o, j, a) =>
                            o[1] && a.filter((v) => v[1] === o[1]).length === 1,
                        )
                        .map((o) => (
                          <option key={o[1]} value={o[1]}>
                            {t(...o)}
                          </option>
                        ))}
                    </select>
                  </label>
                )
              )}
              {f.afterDeparture && (
                <label className="desk-check">
                  <input
                    type="checkbox"
                    checked
                    onChange={() => field(i, { afterDeparture: undefined })}
                  />
                  {t(
                    "वापसी यात्रा की तारीख से पहले नहीं",
                    "Return on or after departure",
                  )}
                </label>
              )}
              {brokenRule(v.fields, i) && (
                <p role="alert">
                  {t(
                    "संबंधित विकल्प हट गया है, दोहराया गया है या इस प्रश्न के बाद है। सहेजने से पहले शर्त ठीक करें।",
                    "The linked choice is missing, duplicated or below this question. Fix the condition before saving.",
                  )}
                </p>
              )}
              {f.options.map((o, j) => (
                <div key={j}>
                  {names(
                    o,
                    (label) =>
                      patch({ fields: renameOption(v.fields, i, j, label) }),
                    t("विकल्प", "Option") + " " + (j + 1),
                    64,
                  )}
                  {controls(
                    j,
                    f.options.length,
                    (d) => field(i, { options: reOrder(f.options, j, d) }),
                    2,
                  )}
                </div>
              ))}
              {f.type === "select" && f.options.length < 10 && (
                <button
                  type="button"
                  onClick={() =>
                    field(i, { options: [...f.options, ["", ""]] })
                  }
                >
                  <Plus />
                  {t("विकल्प जोड़ें", "Add option")}
                </button>
              )}
            </div>
          ))}
          {v.fields.length < 24 && (
            <button
              type="button"
              onClick={() => patch({ fields: [...v.fields, empty()] })}
            >
              <Plus />
              {t("प्रश्न जोड़ें", "Add field")}
            </button>
          )}
          <h3>{t("आवेदन के चरण", "Workflow steps")}</h3>
          <p>
            {t(
              "नया आवेदन → आपके चरण → कार्य पूरा। चरण आवेदक को भी दिखेंगे। काम पूरा करने से पहले देय शुल्क का भुगतान ज़रूरी है।",
              "Received → your steps → completed. Applicants see these labels. Any fee must be settled before completion.",
            )}
          </p>
          {v.steps.map((s, i) => {
            const edit = (changes: Partial<typeof s>) =>
              patch({
                steps: v.steps.map((step, j) =>
                  i === j ? { ...step, ...changes } : step,
                ),
              });
            return (
              <div className="formBlock desk-stack" key={i}>
                <div className="desk-between">
                  <strong>
                    {t("चरण", "Step")} {i + 1}
                  </strong>
                  {controls(i, v.steps.length, (d) =>
                    patch({ steps: reOrder(v.steps, i, d) }),
                  )}
                </div>
                {names(
                  s.label,
                  (label) => edit({ label }),
                  t("स्थिति", "Status"),
                  60,
                )}
                <label className="desk-check">
                  <input
                    type="checkbox"
                    checked={s.owner}
                    onChange={(e) => edit({ owner: e.target.checked })}
                  />
                  {t(
                    "केवल संचालक इस चरण की पुष्टि कर सकता है",
                    "Owner confirmation required to enter this step",
                  )}
                </label>
                <label className="desk-check">
                  <input
                    type="checkbox"
                    checked={s.paid}
                    onChange={(e) => edit({ paid: e.target.checked })}
                  />
                  {t(
                    "इस चरण से पहले देय शुल्क का भुगतान ज़रूरी है",
                    "Require payment before this step if a fee is due",
                  )}
                </label>
              </div>
            );
          })}
          {v.steps.length < 10 && (
            <button
              type="button"
              onClick={() =>
                patch({
                  steps: [
                    ...v.steps,
                    { label: ["", ""], owner: false, paid: false },
                  ],
                })
              }
            >
              <Plus />
              {t("चरण जोड़ें", "Add step")}
            </button>
          )}
          {duplicate(v) &&
            !v.fields.some((_, i) => brokenRule(v.fields, i)) && (
              <p role="alert">
                {t(
                  "प्रश्न, विकल्प और चरण के नाम अलग रखें।",
                  "Use distinct field names, options and steps.",
                )}
              </p>
            )}
        </>
      )}
      <small>
        {t(
          "बदलाव केवल नए आवेदनों पर लागू होंगे। शुल्क अलग से शुल्क अनुभाग में तय करें।",
          "Changes apply to new applications only. Set the charge separately under Fees.",
        )}
      </small>
    </div>
  );
}
