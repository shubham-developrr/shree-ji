import { intake } from "./intake";
import { services, type Service } from "./catalog";
export type Pair = [string, string];
export type Profile = { name: Pair; address: Pair; hours: Pair; phone: string };
export type Banner = {
  title: Pair;
  label: Pair;
  enabled: boolean;
  image?: boolean;
};
export const standardIds = ["income", "caste", "domicile", "pan"];
// Dependencies are stored as English choice labels on published forms.
// Keep them attached through intermediate edits (including an empty input).
export function renameOption(
  fields: Field[],
  index: number,
  choice: number,
  label: Pair,
) {
  const previous = fields[index].options[choice][1];
  return fields.map((f, i) => {
    if (i === index)
      return {
        ...f,
        options: f.options.map((o, j) => (j === choice ? label : o)),
      };
    if (i <= index || (f.requiredFor !== previous && f.todayFor !== previous))
      return f;
    const matches = fields
      .slice(0, i)
      .flatMap((q) => q.options)
      .filter((o) => o[1] === previous);
    return matches.length === 1
      ? {
          ...f,
          ...(f.requiredFor === previous ? { requiredFor: label[1] } : {}),
          ...(f.todayFor === previous ? { todayFor: label[1] } : {}),
        }
      : f;
  });
}
export function brokenRule(fields: Field[], i: number) {
  const choice = fields[i].todayFor ?? fields[i].requiredFor;
  if (fields[i].afterDeparture && !fields.slice(0, i).some((q) => q.todayFor))
    return true;
  return (
    choice !== undefined &&
    (!choice.trim() ||
      fields
        .slice(0, i)
        .flatMap((q) => q.options)
        .filter((o) => o[1].trim() === choice.trim()).length !== 1)
  );
}
export function minimumDate(fields: Field[], answers: string[], i: number) {
  const f = fields[i];
  if (f.todayFor && matchesChoice(fields, answers, i, f.todayFor))
    return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  if (f.afterDeparture)
    return answers[fields.findIndex((q) => q.todayFor)] || undefined;
}
export function applies(fields: Field[], answers: string[], index: number) {
  return matchesChoice(fields, answers, index, fields[index].requiredFor);
}
function matchesChoice(
  fields: Field[],
  answers: string[],
  index: number,
  match?: string,
) {
  return (
    !match ||
    fields
      .slice(0, index)
      .some(
        (f, j) =>
          f.type === "select" &&
          answers[j] !== "" &&
          f.options[Number(answers[j])]?.[1] === match,
      )
  );
}
export type Field = {
  requiredFor?: string;
  todayFor?: string;
  afterDeparture?: boolean;
  label: Pair;
  type:
    | "text"
    | "textarea"
    | "number"
    | "date"
    | "phone"
    | "pin"
    | "past"
    | "email"
    | "select"
    | "checkbox";
  required: boolean;
  options: Pair[];
};
export type Step = { label: Pair; owner: boolean; paid: boolean };
export type ServiceForm = {
  enabled: boolean;
  visits: boolean;
  fields: Field[];
  steps: Step[];
};
export type Requirement = { label: Pair; required: boolean };
export type Listing = Service & {
  visitRequired?: boolean;
  uploads?: Requirement[];
  hidden?: boolean;
  form?: ServiceForm;
};
export type Site = {
  fullSlots?: string[];
  profile?: Profile;
  home?: { ids: string[] };
} & Partial<Record<`service_${string}`, Listing>> &
  Partial<Record<`banner${number}`, Banner>> & {
    versions?: Record<string, number>;
  };
export const defaultName: Pair = [
  "श्रीजी इंटरनेट, वाराणसी",
  "Shreeji Internet, Varanasi",
];
export const defaultBanner: Banner = {
  title: ["आपको कौन सी सेवा चाहिए?", "Which service do you need?"],
  label: ["नागरिक सेवा पोर्टल", "Citizen services portal"],
  enabled: true,
};
export const featured = [
  "income",
  "caste",
  "domicile",
  "pan",
  "birth",
  "voter",
];
export const groups = [
  ["प्रमाण पत्र", "Certificates"],
  ["पहचान और सरकारी सेवाएँ", "ID and government"],
  ["सरकारी योजनाएँ", "Schemes"],
  ["बैंकिंग और बीमा", "Banking and insurance"],
  ["बिल और रिचार्ज", "Bills and recharge"],
  ["यात्रा", "Travel"],
];
export function catalog(site: Site): Listing[] {
  const map = new Map<string, Listing>(services.map((s) => [s.id, s]));
  for (const [key, value] of Object.entries(site))
    if (key.startsWith("service_") && value)
      map.set(key.slice(8), value as Listing);
  return Array.from(map.values(), (service) =>
    standardIds.includes(service.id) || service.form || service.hidden
      ? service
      : { ...service, form: intake(service.id) },
  );
}
export function slides(site: Site) {
  const choices = [1, 2, 3]
    .map((i) => ({
      slot: i,
      banner: site[`banner${i}`] ?? { ...defaultBanner, enabled: i === 1 },
    }))
    .filter((x) => x.banner.enabled);
  return choices.length ? choices : [{ slot: 0, banner: defaultBanner }];
}
