import { applies } from "../src/site.ts";
import { intake } from "../src/intake.ts";
export function sampleAnswers(id: string, variant = "") {
  const fields = intake(id, variant)!.fields;
  const values = fields.map((f) => {
    if (!f.required) return "";
    return {
      phone: "9876543210",
      past: "1990-04-20",
      date: "2030-12-31",
      pin: "221001",
      number: "12000",
      select: "0",
      text: "Test applicant",
      textarea: "Test address",
      email: "test@example.invalid",
      checkbox: "yes",
    }[f.type];
  });
  return values.map((v, i) => (applies(fields, values, i) ? v : ""));
}
