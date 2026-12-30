type Translate = (hi: string, en: string) => string;
export const hours = ["10", "12", "14", "16"];

// Calendar arithmetic in India, independent of the visitor's browser time zone.
export function visitDays() {
  const day = new Date(Date.now() + 330 * 60_000);
  const result: string[] = [];
  for (let n = 0; n < 14; n++) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() !== 0) result.push(day.toISOString().slice(0, 10));
  }
  return result;
}

export function dateText(date: string, t: Translate) {
  return new Date(date.slice(0, 10) + "T12:00:00+05:30").toLocaleDateString(
    t("hi-IN", "en-IN"),
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      weekday: "short",
      timeZone: "Asia/Kolkata",
    },
  );
}

export function timeText(hour: string, t: Translate) {
  return t(
    hour === "10"
      ? "सुबह 10 बजे"
      : hour === "12"
        ? "दोपहर 12 बजे"
        : hour === "14"
          ? "दोपहर 2 बजे"
          : "शाम 4 बजे",
    hour === "10" ? "10 AM" : (Number(hour) % 12 || 12) + " PM",
  );
}
