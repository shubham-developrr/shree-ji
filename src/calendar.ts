// UTC timestamps avoid changing the visit time when the phone is outside India.
export function visitTime(slot: string) {
  if (!/^\d{4}-\d{2}-\d{2}\/(10|12|14|16)$/.test(slot)) return NaN;
  return Date.parse(slot.slice(0, 10) + "T" + slot.slice(-2) + ":00:00+05:30");
}
const stamp = (time: number) =>
  new Date(time).toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
function fold(line: string) {
  let out = "",
    bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (bytes + size > 74) {
      out += "\r\n ";
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}
export function calendar(slot: string, en: boolean, now = Date.now()) {
  const at = visitTime(slot);
  if (!(at > now)) throw Error();
  const title = en
    ? "Visit Shreeji Jan Seva Kendra"
    : "श्रीजी जन सेवा केंद्र पर मुलाकात";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shreeji//Visit//IN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@shreeji.local",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(at),
    "DTEND:" + stamp(at + 1800000),
    "CLASS:PRIVATE",
    "SUMMARY:" + title,
  ];
  for (const [ms, trigger] of [
    [86400000, "-P1D"],
    [7200000, "-PT2H"],
  ] as const)
    if (at - now > ms)
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER:" + trigger,
        "DESCRIPTION:" + title,
        "END:VALARM",
      );
  return [...lines, "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}
