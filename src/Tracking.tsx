import Alerts from "./Alerts";
import { visitTime } from "./calendar";
import { hours, visitDays, dateText, timeText } from "./appointments";
import { useState } from "react";
import { Printer, LockKeyhole, ShieldCheck, RefreshCw } from "lucide-react";
import { centre } from "./api";
const digits = (x: string) =>
  x
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/\D/g, "")
    .slice(0, 12);
export default function Tracking({
  api,
  fullSlots,
  t,
}: {
  fullSlots: string[];
  api: (a: string, p: any) => Promise<any>;
  t: (h: string, e: string) => string;
}) {
  const [ref, R] = useState(""),
    [code, C] = useState(""),
    [error, E] = useState(""),
    [item, I] = useState<any>(),
    [blocked, block] = useState<string[]>([]),
    [busy, B] = useState(false);
  const stages: Record<string, string> = {
    new: t("केंद्र को अनुरोध मिला", "Received by the centre"),
    review: t("जाँच जारी है", "Under review"),
    missing: t(
      "कागज़ात के लिए केंद्र से संपर्क करें",
      "Contact the centre about missing documents",
    ),
    ready: t("आवेदन तैयार है", "Ready for filing"),
    filed: t("विभाग में जमा हुआ", "Filed with the department"),
    approved: t("स्वीकृत • केंद्र से संपर्क करें", "Approved • contact the centre"),
    rejected: t(
      "अस्वीकृत • केंद्र से कारण जानें",
      "Rejected • contact the centre for details",
    ),
    delivered: t("दस्तावेज़ मिल गया", "Delivered"),
    cancelled: t("अनुरोध रद्द हुआ", "Cancelled"),
  };
  const payments: Record<string, string> = {
    due: t("भुगतान बाकी है", "Due"),
    pending: t(
      "भुगतान की जाँच बाकी है। दोबारा भुगतान न करें।",
      "Verification pending. Do not pay twice.",
    ),
    paid: t("भुगतान मिल गया", "Payment received"),
    refunded: t("राशि वापस की गई", "Refund recorded"),
    none: t("ऑनलाइन कोई शुल्क देय नहीं", "Nothing due online"),
  };
  const topics: Record<string, string> = {
    delay: t("देरी", "Delay"),
    payment: t("भुगतान", "Payment"),
    documents: t("दस्तावेज़", "Documents"),
    other: t("अन्य", "Other"),
  };
  async function run(action: string, topic?: string, slot?: string) {
    B(true);
    E("");
    try {
      I(await api(action, { ref, code, topic, slot, previous: item?.slot }));
    } catch (e: any) {
      if (action === "appointment" && e.code === "slot" && slot) {
        block((prev) => [...prev, slot]);
        try {
          I(await api("track", { ref, code }));
        } catch {
          I(null);
        }
      }
      E(e.message);
      if (action !== "appointment") I(null);
    } finally {
      B(false);
    }
  }
  return (
    <section className="sheet">
      <h1>
        <LockKeyhole /> {t("आवेदन की स्थिति", "Track your request")}
      </h1>
      {!item ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("track");
          }}
        >
          <p>
            {t(
              "केंद्र की पावती पर दिए गए दोनों नंबर डालें। कोड खो गया हो तो केंद्र आएँ।",
              "Enter both numbers from your centre slip. Visit the centre if you lost your code.",
            )}
          </p>
          <label>
            {t("अनुरोध संख्या", "Request number")}
            <input
              required
              autoComplete="off"
              inputMode="numeric"
              pattern="[0-9]{12}"
              value={ref}
              onChange={(e) => R(digits(e.target.value))}
            />
          </label>
          <label>
            {t("निजी जाँच कोड", "Private tracking code")}
            <input
              type="password"
              autoComplete="new-password"
              inputMode="numeric"
              pattern="[0-9]{12}"
              value={code}
              onChange={(e) => C(digits(e.target.value))}
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "…" : t("स्थिति देखें", "Check status")}
          </button>
        </form>
      ) : (
        <div>
          <h2>
            <ShieldCheck />{" "}
            {item.label ? t(item.label[0], item.label[1]) : stages[item.stage]}
          </h2>
          <p>
            {t("अनुरोध संख्या", "Request number")} <b>{ref}</b>
          </p>
          {item.slot &&
            !["cancelled", "rejected", "delivered"].includes(item.stage) && (
              <p>
                <strong>
                  {visitTime(item.slot) > Date.now() &&
                  visitTime(item.slot) - Date.now() <= 86400000
                    ? t("अगले 24 घंटे में मुलाकात", "Visit within 24 hours")
                    : t("मुलाकात", "Visit")}
                </strong>{" "}
                {dateText(item.slot.split("/")[0], t)} ·{" "}
                {timeText(item.slot.split("/")[1], t)} IST
              </p>
            )}
          {item.canBook && (
            <details className="no-print" key={item.slot}>
              <summary>
                {item.slot
                  ? t("मुलाकात का समय बदलें", "Reschedule centre visit")
                  : t("केंद्र पर समय लें", "Book a centre visit")}
              </summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    "appointment",
                    undefined,
                    String(new FormData(e.currentTarget).get("slot")),
                  );
                }}
              >
                <label>
                  {t("दिन और समय", "Date and time")} (IST)
                  <select
                    key={blocked.length}
                    required
                    name="slot"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      {t("समय चुनें", "Choose a slot")}
                    </option>
                    {visitDays().flatMap((day) =>
                      hours.map((hour) => {
                        const value = day + "/" + hour;
                        return value === item.slot ||
                          fullSlots.includes(value) ||
                          blocked.includes(value) ? null : (
                          <option key={value} value={value}>
                            {dateText(day, t)} · {timeText(hour, t)}
                          </option>
                        );
                      }),
                    )}
                  </select>
                </label>
                <button className="primary" disabled={busy}>
                  {t("समय पक्का करें", "Confirm visit")}
                </button>
              </form>
            </details>
          )}
          <p>
            {t("अंतिम अपडेट", "Last updated")}{" "}
            {new Date(item.updated).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </p>
          {!!item.originals?.length && (
            <p>
              {t("केंद्र पर मूल दस्तावेज़ लाएँ", "Bring originals to the centre")} —{" "}
              {item.originals
                .map((label: [string, string]) => t(...label))
                .join(", ")}
            </p>
          )}
          <Alerts
            request={ref}
            code={code}
            slot={item.slot}
            api={api}
            t={t}
            closed={["delivered", "cancelled", "rejected"].includes(item.stage)}
          />
          {item.timeline?.length > 0 && (
            <details>
              <summary>{t("अनुरोध का इतिहास", "Request history")}</summary>
              <ol>
                {item.timeline.map((event: any, i: number) => (
                  <li key={i}>
                    {event.label
                      ? t(event.label[0], event.label[1])
                      : stages[event.stage]}{" "}
                    {event.suffix && (
                      <b>
                        {t("विभाग की पावती", "Department acknowledgement")} ••••
                        {event.suffix}
                      </b>
                    )}
                    <br />
                    {new Date(event.at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    IST
                  </li>
                ))}
              </ol>
            </details>
          )}
          {item.stage !== "cancelled" && (
            <>
              <h3>
                {item.amount > 0 ? "₹" + item.amount + " · " : ""}
                {payments[item.payment]}
              </h3>
              {item.receipt && (
                <p>
                  {t("रसीद", "Receipt")} {item.receipt} ·{" "}
                  {item.method.toUpperCase()} ·{" "}
                  {new Date(item.paidAt).toLocaleDateString("en-IN")}
                </p>
              )}
              {item.payment === "due" && (
                <>
                  <p>{t("केंद्र पर भुगतान करें।", "Pay at the centre.")}</p>
                  {centre.upi && centre.payee && (
                    <div>
                      <b>
                        {centre.payee} · {centre.upi}
                      </b>
                      <p>
                        <a
                          href={
                            "upi://pay?" +
                            new URLSearchParams({
                              pa: centre.upi,
                              pn: centre.payee,
                              am: String(item.amount),
                              cu: "INR",
                              tn: "SJ " + ref,
                            })
                          }
                        >
                          {t("यूपीआई से भुगतान करें", "Pay with UPI")}
                        </a>
                      </p>
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => run("report")}
                      >
                        {t(
                          "मैंने भुगतान कर दिया है",
                          "Report payment for verification",
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          <div className="no-print">
            <h3>{t("सहायता या शिकायत", "Help or complaint")}</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  "ticket",
                  String(new FormData(e.currentTarget).get("topic")),
                );
              }}
            >
              <select name="topic" aria-label={t("विषय", "Topic")}>
                {Object.entries(topics).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
              <button disabled={busy} className="primary">
                {t("शिकायत दर्ज करें", "Open support ticket")}
              </button>
            </form>
            {item.tickets.map((o: any) => (
              <p key={o.topic}>
                {topics[o.topic]} ·{" "}
                {o.resolved ? t("निस्तारित", "Resolved") : t("दर्ज हुई", "Open")}
              </p>
            ))}
            <div className="actions">
              <button disabled={busy} onClick={() => run("track")}>
                <RefreshCw />
                {t("फिर जाँचें", "Refresh")}
              </button>
              <button onClick={() => print()}>
                <Printer />
                {t("प्रिंट", "Print")}
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  I(null);
                  E("");
                  block([]);
                  R("");
                  C("");
                }}
              >
                {t("सुरक्षित निकास", "Clear and exit")}
              </button>
            </div>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
