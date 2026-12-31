import type postgres from "postgres";

export type Mailer = (
  to: string,
  lang: string,
  kind: string,
  pin?: string,
) => Promise<void>;

export function validAddress(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    !value.includes("..") &&
    /^[a-z0-9_%+\-][a-z0-9._%+\-]{0,63}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      value,
    )
  );
}

const messages: Record<string, string[]> = {
  status: ["आवेदन की स्थिति बदली है।", "Your application status has changed."],
  documents: ["कागज़ात के बारे में ज़रूरी सूचना है।", "Your documents need attention."],
  appointment: [
    "केंद्र पर मुलाकात का समय तय हुआ या बदला है। नया समय जाँचें।",
    "Your visit was booked or changed. Check the latest time.",
  ],
  reminder: [
    "आज केंद्र पर आपकी मुलाकात है। समय जाँचें और कागज़ साथ लाएँ।",
    "Your visit is today. Check the time and bring your documents.",
  ],
  closed: [
    "आपके आवेदन का अंतिम अपडेट उपलब्ध है।",
    "A final update is available for your application.",
  ],
};

export function brevo(
  sql: postgres.Sql,
  origin: string,
  env: NodeJS.ProcessEnv,
): Mailer | undefined {
  const key = env.BREVO_API_KEY?.trim(),
    sender = env.BREVO_SENDER_EMAIL?.trim();
  if (!key || !validAddress(sender)) return;
  return async (to, lang, kind, pin) => {
    if (!validAddress(to)) throw Error();
    const en = lang === "en";
    const title = en ? "Shreeji Jan Seva Kendra" : "श्रीजी जन सेवा केंद्र";
    const link = origin + (en ? "/en/" : "/hi/") + "#track";
    const textContent =
      kind === "verify" && pin
        ? en
          ? `Your email verification code is ${pin}. It expires in 10 minutes. Enter it only on the Shreeji portal. Never share it. Ignore this email if you did not request it.`
          : `ईमेल सत्यापन कोड ${pin} है। यह 10 मिनट तक मान्य है। इसे केवल श्रीजी पोर्टल पर दर्ज करें। किसी से साझा न करें। यदि आपने कोड नहीं माँगा है तो इस ईमेल को अनदेखा करें।`
        : messages[kind][en ? 1 : 0] +
          "\n\n" +
          (en
            ? "Use your slip to check details or stop email alerts. "
            : "पावती से विवरण देखें या ईमेल सूचनाएँ बंद करें। ") +
          link;
    // Reserve before HTTP so concurrent workers and retries share a single cap.
    const [quota] =
      await sql`insert into centre.limits values('mail-day:'||(now() at time zone 'UTC')::date,now()+interval '2 days',1)
      on conflict(k) do update set hits=centre.limits.hits+1 where centre.limits.hits<300 returning hits`;
    if (!quota) throw Error("limit");
    const result = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: { "api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: title, email: sender },
        to: [{ email: to }],
        subject:
          title +
          " · " +
          (kind === "verify"
            ? en
              ? "Verify email"
              : "ईमेल सत्यापन"
            : en
              ? "Update"
              : "सूचना"),
        textContent,
      }),
    });
    if (result.status !== 201) throw Error("delivery");
  };
}
