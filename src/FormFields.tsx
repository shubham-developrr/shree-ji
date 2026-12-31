import { applies, minimumDate } from "./site";
import type { Field, Pair, ServiceForm } from "./site";
export type Translate = (hi: string, en: string) => string;
export const kinds: Record<Field["type"], Pair> = {
  text: ["छोटा उत्तर", "Short text"],
  textarea: ["विवरण", "Long text"],
  number: ["पूर्ण संख्या", "Whole number"],
  date: ["तारीख", "Date"],
  past: ["आज या पहले की तारीख", "Date up to today"],
  phone: ["मोबाइल नंबर", "Mobile number"],
  pin: ["डाक पिन कोड", "Postal PIN code"],
  email: ["ईमेल", "Email"],
  select: ["विकल्प सूची", "Dropdown"],
  checkbox: ["सहमति बॉक्स", "Checkbox"],
};
export function answerText(f: Field, value: string, t: Translate) {
  if (f.type === "checkbox") return value ? t("हाँ", "Yes") : t("नहीं", "No");
  if (!value) return "—";
  return f.type === "select" && f.options[+value]
    ? t(...f.options[+value])
    : value;
}
export function FormFields({
  form,
  t,
  answers,
  change,
}: {
  form: ServiceForm;
  t: Translate;
  answers: string[];
  change?: (i: number, v: string) => void;
}) {
  return (
    <div className="customFields">
      {form.fields.map((f, i) => {
        if (!applies(form.fields, answers, i)) return null;
        const label = t(...f.label) || t(...kinds[f.type]);
        const common = {
          required: f.required,
          disabled: !change,
          name: "answer" + i,
          autoComplete: "off",
          value: answers[i] ?? "",
          onChange: (e: { target: { value: string } }) =>
            change?.(i, e.target.value),
        };
        return (
          <label key={i} className={f.type === "checkbox" ? "customCheck" : ""}>
            {f.type === "checkbox" && (
              <input
                {...common}
                type="checkbox"
                checked={!!answers[i]}
                onChange={(e) => change?.(i, e.target.checked ? "yes" : "")}
              />
            )}
            <span>
              {label}
              {f.required ? " *" : t(" (वैकल्पिक)", " (optional)")}
            </span>
            {f.type === "select" ? (
              <select {...common}>
                <option value="">{t("चुनें", "Select")}</option>
                {f.options.map((v, j) => (
                  <option key={j} value={j}>
                    {t(...v)}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea {...common} maxLength={400} rows={3} />
            ) : f.type === "checkbox" ? null : [
                "phone",
                "pin",
                "number",
              ].includes(f.type) ? (
              <input
                {...common}
                inputMode="numeric"
                pattern={
                  f.type === "phone"
                    ? "[6-9][0-9]{9}"
                    : f.type === "pin"
                      ? "[1-9][0-9]{5}"
                      : "[0-9]{1,9}"
                }
                placeholder={
                  f.type === "phone"
                    ? t("10 अंक", "10 digits")
                    : f.type === "pin"
                      ? t("6 अंक", "6 digits")
                      : undefined
                }
                maxLength={f.type === "phone" ? 10 : f.type === "pin" ? 6 : 9}
                onChange={(e) =>
                  change?.(
                    i,
                    e.target.value.replace(/[०-९]/g, (d) =>
                      String(d.charCodeAt(0) - 2406),
                    ),
                  )
                }
              />
            ) : (
              <input
                {...common}
                type={f.type === "past" ? "date" : f.type}
                min={minimumDate(form.fields, answers, i)}
                max={
                  f.type === "past"
                    ? new Date(Date.now() + 19800000).toISOString().slice(0, 10)
                    : undefined
                }
                maxLength={120}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
