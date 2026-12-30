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
export function applies(fields: Field[], answers: string[], index: number) {
  const match = fields[index].requiredFor;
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
