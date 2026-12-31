import Alerts from "./Alerts";
import { hours, visitDays, dateText, timeText } from "./appointments";
import { applies } from "./site";
import { intake, visitAdvice } from "./intake";
import { Uploads, attachments, type Files } from "./Documents";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ExternalLink,
  Info,
  LockKeyhole,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { type Listing as Service } from "./site";
import { FormFields, answerText } from "./FormFields";
import "./request.css";

type Translate = (hi: string, en: string) => string;
type Props = {
  fullSlots: string[];
  version?: number;
  paused?: boolean;
  service: Service;
  t: Translate;
  api: (action: string, payload?: any) => Promise<any>;
  walkin: boolean;
  go: (id: string) => void;
  rate?: { amount: number; until: string };
  centre: {
    name: string;
    address: string;
    hours: string;
    phone: string;
    upi: string;
    payee: string;
  };
};
type Slip = { ref: string; code: string; amount: number; slot: string };
const areas = [
  ["sadar", "सदर", "Sadar"],
  ["pindra", "पिंड्रा", "Pindra"],
  ["rajatalab", "राजातालाब", "Rajatalab"],
] as const;
const variants = [
  ["new", "मेरा पहला पैन", "My first PAN"],
  ["reprint", "पैन दोबारा प्रिंट", "Reprint PAN"],
  ["correction", "मौजूदा पैन में सुधार", "Correct an existing PAN"],
] as const;
const assisted = new Set(["income", "caste", "domicile", "pan"]);
function rupees(amount: number) {
  return "₹" + amount.toLocaleString("en-IN");
}

export default function Request(props: Props) {
  const [generation, reset] = useState(0);
  // A different service or a switch to the staff counter starts a separate intake.
  return (
    <ServiceRequest
      key={
        props.service.id + (props.walkin ? "-counter" : "-online") + generation
      }
      clearDraft={() => reset((i) => i + 1)}
      {...props}
    />
  );
}

function ServiceRequest({
  clearDraft,
  service,
  t,
  api,
  walkin,
  go,
  rate,
  centre,
  paused,
  fullSlots,
  version,
}: Props & { clearDraft: () => void }) {
  const [choice, setChoice] = useState("");
  const [day, setDay] = useState("");
  const [unavailable, blockSlot] = useState<string[]>([]);
  const dateSelect = useRef<HTMLSelectElement>(null);
  const [hour, setHour] = useState("");
  const [quote, setQuote] = useState<{ amount: number; until: string } | null>(
    null,
  );
  const [consent, setConsent] = useState(false);
  const [slip, setSlip] = useState<Slip | "cleared" | null>(null);
  const [idleWarning, setIdleWarning] = useState(false);
  const [converting, setConverting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = () => requestAnimationFrame(() => heading.current?.focus());
  const pan = service.id === "pan";
  const standard = assisted.has(service.id);
  const form = standard
    ? intake(service.id, choice)
    : service.form?.enabled
      ? service.form
      : null;
  const advice = visitAdvice(service.id);
  const requiredVisit = !walkin && !!service.visitRequired;
  const pendingRate = t("शुल्क की पुष्टि बाकी", "Fee to be confirmed");
  const [entry, fill] = useState<{ version?: number; values: string[] }>({
    values: [],
  });
  const answers =
    form?.fields.map((_, i) =>
      applies(form.fields, entry.values, i) ? (entry.values[i] ?? "") : "",
    ) ?? [];
  const requirements = service.uploads ?? [];
  const [bundle, updateBundle] = useState<{ version?: number; files: Files }>();
  const files = bundle?.files ?? requirements.map(() => null);
  const stale =
    (!!bundle && bundle.version !== version) ||
    (entry.values.length > 0 && entry.version !== version);
  const available = (assisted.has(service.id) || !!form) && !paused;
  const name = t(service.hi, service.en);
  const choices = pan ? variants : areas;
  const selected = choices.find(([value]) => value === choice);
  const choiceText = selected ? t(selected[1], selected[2]) : "";
  const availableHours = (date: string) =>
    hours.filter(
      (h) =>
        !fullSlots.includes(date + "/" + h) &&
        !unavailable.includes(date + "/" + h),
    );
  const days = visitDays().filter((d) => availableHours(d).length);
  const slot = day && hour ? day + "/" + hour : "";
  const amount = rate?.amount || 0;
  const hasUPI = Boolean(centre.upi && centre.payee);
  const portal = pan
    ? t(
        "https://www.incometaxindia.gov.in/hi/pan",
        "https://www.incometaxindia.gov.in/en/pan",
      )
    : /^https?:\/\//i.test(service.url)
      ? service.url
      : "";
  const visit = (value: string) => {
    if (walkin) return t("काउंटर पर", "At the counter");
    if (!value) return t("समय नहीं चुना", "No appointment selected");
    const [d, h] = value.split("/");
    return dateText(d, t) + " · " + timeText(h, t) + " IST";
  };
  const back = () => go(walkin ? "staff" : "services");
  const backText = walkin
    ? t("काउंटर पर लौटें", "Back to counter")
    : t("सभी सेवाएँ", "All services");

  useEffect(() => {
    if (!slip || slip === "cleared") return;
    let warn: number;
    let clear: number;
    function stop() {
      window.clearTimeout(warn);
      window.clearTimeout(clear);
    }
    function removeSlip() {
      stop();
      setSlip("cleared");
    }
    function extend() {
      stop();
      setIdleWarning(false);
      warn = window.setTimeout(() => setIdleWarning(true), 150_000);
      clear = window.setTimeout(removeSlip, 180_000);
    }
    extend();
    const activity = ["pointerdown", "keydown", "afterprint"];
    activity.forEach((event) => window.addEventListener(event, extend));
    window.addEventListener("beforeprint", stop);
    window.addEventListener("pagehide", removeSlip);
    return () => {
      stop();
      activity.forEach((event) => window.removeEventListener(event, extend));
      window.removeEventListener("beforeprint", stop);
      window.removeEventListener("pagehide", removeSlip);
    };
  }, [slip]);

  const renewDraft = useRef<() => void>(() => {});
  const [draftWarning, warnDraft] = useState(false);
  const [expired, expire] = useState(false);
  const hasDraft = !!(choice || entry.values.length || bundle || quote || day);
  useEffect(() => {
    if (!hasDraft || busy || slip || expired) {
      warnDraft(false);
      return;
    }
    let warning: number,
      expiry: number,
      deadline = 0;
    function stop() {
      clearTimeout(warning);
      clearTimeout(expiry);
    }
    function discard() {
      if (submitting.current) return;
      stop();
      attempt.current = null;
      updateBundle(undefined);
      fill({ values: [] });
      setChoice("");
      setDay("");
      setHour("");
      setQuote(null);
      setConsent(false);
      setError("");
      expire(true);
    }
    function check() {
      if (Date.now() >= deadline) discard();
    }
    function extend() {
      if (deadline && Date.now() >= deadline) {
        discard();
        return;
      }
      stop();
      warnDraft(false);
      deadline = Date.now() + 600000;
      warning = window.setTimeout(() => warnDraft(true), 540000);
      expiry = window.setTimeout(discard, 600000);
    }
    renewDraft.current = extend;
    extend();
    const activity = ["pointerdown", "keydown", "input", "wheel", "touchmove"];
    activity.forEach((name) =>
      window.addEventListener(name, extend, { passive: true }),
    );
    window.addEventListener("pagehide", discard);
    document.addEventListener("visibilitychange", check);
    return () => {
      stop();
      activity.forEach((name) => window.removeEventListener(name, extend));
      window.removeEventListener("pagehide", discard);
      document.removeEventListener("visibilitychange", check);
    };
  }, [hasDraft, busy, slip, expired]);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (converting || (standard && !selected) || !form) return;
    if (
      form &&
      form.fields.some(
        (f, i) =>
          applies(form.fields, answers, i) && f.required && !answers[i].trim(),
      )
    ) {
      setError(
        t("सभी अनिवार्य प्रश्नों के उत्तर दें।", "Complete all required fields."),
      );
      return;
    }
    if (requirements.some((d, i) => d.required && !files[i])) {
      setError(t("सभी अनिवार्य फ़ोटो जोड़ें।", "Attach all required scans."));
      return;
    }
    if (
      (requiredVisit && !slot) ||
      (day && (!days.includes(day) || !availableHours(day).includes(hour)))
    ) {
      setDay("");
      setHour("");
      setError(
        t(
          "मुलाकात की तारीख और समय फिर चुनें।",
          "Choose the visit date and time again.",
        ),
      );
      return;
    }
    setError("");
    setConsent(false);
    setQuote({ amount, until: rate?.until || "" });
    focusStep();
  }

  function edit() {
    setQuote(null);
    setConsent(false);
    setError("");
    focusStep();
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !consent ||
      !quote ||
      submitting.current ||
      slip ||
      stale ||
      (standard && !selected)
    )
      return;
    if (
      quote.amount !== amount ||
      quote.until !== (rate?.until || "") ||
      (requiredVisit && !slot) ||
      (day && (!days.includes(day) || !availableHours(day).includes(hour)))
    ) {
      edit();
      setError(
        t(
          "शुल्क या तारीख बदल गई है। फिर से जाँचें।",
          "The fee or date changed. Review your choices again.",
        ),
      );
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const payload = {
        service: service.id,
        ...(form ? { answers, version } : {}),
        ...(requirements.length
          ? { files: await attachments(files), version }
          : {}),
        variant: pan ? choice : "",
        area: pan ? "" : choice,
        slot,
        walkin,
        consent: true,
        amount: quote.amount,
      };
      const signature = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(JSON.stringify(payload)),
          ),
        ),
      ).join("-");
      if (attempt.current?.signature !== signature) {
        attempt.current = { signature, key: crypto.randomUUID() };
      }
      const result: Slip = await api("create", {
        ...payload,
        key: attempt.current.key,
      });
      if (!result?.ref || !result.code) {
        throw new Error(
          t(
            "पर्ची नहीं मिली। इसी अनुरोध को फिर भेजें।",
            "No slip received. Retry this same request.",
          ),
        );
      }
      attempt.current = null;
      updateBundle(undefined);
      fill({ values: [] });
      setSlip(result);
      focusStep();
    } catch (reason) {
      if (
        reason instanceof Error &&
        "code" in reason &&
        reason.code === "slot"
      ) {
        if (slot) blockSlot((prev) => [...prev, slot]);
        setHour("");
        setDay("");
        setQuote(null);
        setConsent(false);
        requestAnimationFrame(() => dateSelect.current?.focus());
      }
      setError(
        reason instanceof Error
          ? reason.message
          : t("फिर कोशिश करें।", "Please try again."),
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const centreInfo = (centre.address || centre.phone || centre.hours) && (
    <div className="rq-centre">
      <h3>{centre.name}</h3>
      {centre.address && (
        <p>
          <MapPin />
          {centre.address}
        </p>
      )}
      {centre.hours && (
        <p>
          <Clock3 />
          {centre.hours}
        </p>
      )}
      {centre.phone && (
        <p>
          <Phone />
          <a href={"tel:" + centre.phone.replace(/[^+\d]/g, "")}>
            {centre.phone}
          </a>
        </p>
      )}
    </div>
  );

  const summary = (fee: number, appointment: string, until?: string) => (
    <dl className="rq-summary">
      <div>
        <dt>{t("सेवा", "Service")}</dt>
        <dd>{name}</dd>
      </div>
      {form &&
        !slip &&
        form.fields.map(
          (field, i) =>
            applies(form.fields, answers, i) && (
              <div key={i}>
                <dt>{t(...field.label)}</dt>
                <dd>{answerText(field, answers[i], t)}</dd>
              </div>
            ),
        )}
      {standard && (
        <div>
          <dt>{pan ? t("अनुरोध", "Request") : t("तहसील", "Tehsil")}</dt>
          <dd>{choiceText}</dd>
        </div>
      )}
      <div>
        <dt>{t("केंद्र पर मुलाकात", "Centre visit")}</dt>
        <dd>{visit(appointment)}</dd>
      </div>
      <div>
        <dt>{t("केंद्र का शुल्क", "Centre fee")}</dt>
        <dd>{until || fee ? rupees(fee) : pendingRate}</dd>
      </div>
      {until && (
        <div>
          <dt>{t("शुल्क की वैधता", "Rate valid through")}</dt>
          <dd>{dateText(until, t)}</dd>
        </div>
      )}
    </dl>
  );

  if (expired)
    return (
      <section className="request">
        <h1 role="status">
          {t(
            "निष्क्रियता के कारण अधूरा फ़ॉर्म हटा दिया गया।",
            "The unfinished form was cleared after inactivity.",
          )}
        </h1>
        <button type="button" className="rq-button" onClick={clearDraft}>
          {t("फिर शुरू करें", "Start again")}
        </button>
      </section>
    );
  if (slip === "cleared")
    return (
      <section className="request" aria-labelledby="rq-title">
        <div className="rq-slip">
          <h1 id="rq-title" aria-live="polite">
            {t("पर्ची स्क्रीन से हटा दी गई है", "Slip cleared from this screen")}
          </h1>
          <p>
            {t(
              "आपका अनुरोध दर्ज है। स्थिति देखने के लिए पर्ची के दोनों नंबर डालें। कोड खो गया हो तो केंद्र आएँ।",
              "Your request is saved. Use both numbers from your slip to track it. Visit the centre if you lost your code.",
            )}
          </p>
          <div className="rq-actions">
            <button type="button" onClick={back} className="rq-link">
              <ArrowLeft />
              {backText}
            </button>
            <button
              type="button"
              className="rq-button"
              onClick={() => go("track")}
            >
              {t("स्थिति देखें", "Track request")}
              <ArrowRight />
            </button>
          </div>
        </div>
      </section>
    );

  if (slip)
    return (
      <section className="request" aria-labelledby="rq-title">
        <article className="rq-slip">
          <div className="rq-done">
            <CheckCircle2 aria-hidden="true" />
            <div>
              <p>{centre.name}</p>
              <h1 id="rq-title" ref={heading} tabIndex={-1}>
                {t("अनुरोध दर्ज हुआ", "Request received")}
              </h1>
            </div>
          </div>
          <p>
            {!standard
              ? t(
                  "यह केंद्र पर अनुरोध दर्ज होने की पर्ची है।",
                  "This slip confirms that the centre received your request.",
                )
              : t(
                  "यह केंद्र की पर्ची है। विभाग में आवेदन जमा होना अभी बाकी है।",
                  "This slip records your request at the centre. Official filing is still pending.",
                )}
          </p>
          <dl className="rq-keys">
            <div>
              <dt>{t("अनुरोध संख्या", "Request number")}</dt>
              <dd dir="ltr">{slip.ref}</dd>
            </div>
            <div>
              <dt>
                <LockKeyhole />
                {t("निजी कोड", "Private code")}
              </dt>
              <dd dir="ltr">{slip.code}</dd>
            </div>
          </dl>
          <p className="rq-note rq-save">
            {t(
              "दोनों अभी लिख लें या पर्ची प्रिंट करें। निजी कोड सिर्फ़ एक बार दिखेगा। इसे किसी से साझा न करें।",
              "Write down both values or print the slip now. Your private code is shown only once. Keep it confidential.",
            )}
          </p>
          <p className="rq-hint rq-idle" role="status">
            {idleWarning
              ? t(
                  "पर्ची 30 सेकंड में हट जाएगी। इसे देखने के लिए स्क्रीन छुएँ या कोई कुंजी दबाएँ।",
                  "The slip will clear in 30 seconds. Tap the screen or press any key to keep it open.",
                )
              : t(
                  "3 मिनट तक कोई गतिविधि न होने पर पर्ची स्क्रीन से हट जाएगी।",
                  "The slip clears after 3 minutes of inactivity.",
                )}
          </p>
          {summary(slip.amount, slip.slot, quote?.until)}
          {!walkin && (
            <Alerts
              request={slip.ref}
              code={slip.code}
              slot={slip.slot}
              api={api}
              t={t}
            />
          )}
          {slip.slot && (
            <p className="rq-note">
              {t(
                "श्रीजी केंद्र पर समय आरक्षित है। यह सरकारी कार्यालय की बुकिंग नहीं है।",
                "Your time at Shreeji is reserved. Government appointments are separate.",
              )}
            </p>
          )}
          <p>
            {t(
              "स्थिति देखने के लिए अनुरोध संख्या और निजी कोड डालें।",
              "Use your request number and private code to check progress.",
            )}{" "}
            {slip.amount > 0 &&
              (hasUPI
                ? t(
                    "ट्रैकिंग पेज पर UPI भुगतान का विवरण देखें और भुगतान की जानकारी दें।",
                    "Open tracking for UPI details and to report a payment.",
                  )
                : t(
                    "भुगतान केंद्र पर करें और रसीद लें।",
                    "Pay at the counter and collect a receipt.",
                  ))}
          </p>
          {centreInfo}
          <div className="rq-actions">
            <button
              type="button"
              className="rq-button rq-outline"
              onClick={() => window.print()}
            >
              <Printer />
              {t("पर्ची प्रिंट करें", "Print slip")}
            </button>
            <button
              type="button"
              className="rq-button"
              onClick={() => go("track")}
            >
              {t("स्थिति देखें", "Track request")}
              <ArrowRight />
            </button>
          </div>
          <button type="button" onClick={back} className="rq-link rq-return">
            <ArrowLeft />
            {backText}
          </button>
        </article>
      </section>
    );

  return (
    <section className="request" aria-labelledby="rq-title">
      <button type="button" className="rq-link" disabled={busy} onClick={back}>
        <ArrowLeft />
        {backText}
      </button>
      <h1 id="rq-title">{name}</h1>
      {draftWarning && !busy && (
        <div className="rq-timeout" role="alert">
          {t(
            "एक मिनट में अधूरा फ़ॉर्म हट जाएगा।",
            "This unfinished form will clear in one minute.",
          )}{" "}
          <button
            type="button"
            className="rq-button"
            onClick={() => renewDraft.current()}
          >
            {t("जारी रखें", "Keep working")}
          </button>
        </div>
      )}
      {paused && (
        <p role="alert">
          {t("नए अनुरोध फिलहाल बंद हैं।", "New requests temporarily paused.")}
        </p>
      )}
      <p className="rq-intro">{t(service.info[0], service.info[1])}</p>
      {available && (
        <button
          type="button"
          className="rq-link rq-jump"
          onClick={() => {
            heading.current?.focus();
            heading.current?.scrollIntoView({ block: "start" });
          }}
        >
          {t("सीधे अनुरोध फ़ॉर्म पर जाएँ", "Skip to request form")}
          <ArrowDown />
        </button>
      )}
      <div className="rq-columns">
        <div className="rq-guide">
          {available && (
            <section className="visitAdvice">
              <h2>
                <CalendarDays />
                {t("क्या केंद्र आना होगा?", "Do I need to visit?")}
              </h2>
              <p>
                <strong>
                  {walkin
                    ? t("काउंटर पर आवेदन", "Walk-in request")
                    : requiredVisit
                      ? t(
                          "श्रीजी केंद्र पर अपॉइंटमेंट ज़रूरी है।",
                          "A Shreeji appointment is required.",
                        )
                      : t(
                          "ऑनलाइन अनुरोध के लिए श्रीजी आना ज़रूरी नहीं है।",
                          "No Shreeji visit is needed to send this request.",
                        )}
                </strong>
              </p>
              {advice && <p>{t(...advice)}</p>}
              {!walkin && form?.visits && (
                <small>
                  {t(
                    "नीचे चुना गया समय केवल श्रीजी केंद्र के लिए है। विभाग की बुकिंग अलग है।",
                    "Book below for Shreeji only. Department appointments are separate.",
                  )}
                </small>
              )}
            </section>
          )}
          {service.docs.length > 0 && (
            <>
              <h2>
                <ClipboardList />
                {t("क्या तैयार रखें", "What to have ready")}
              </h2>
              <p>
                {t(
                  "अपने काम से जुड़े कागज़ ही तैयार रखें। अंतिम सूची विभाग या सेवा प्रदाता से जाँचें।",
                  "Prepare only the items for your request. Confirm the final list with the issuing office or provider.",
                )}
              </p>
              <ul>
                {service.docs.map(([hi, en], i) => (
                  <li key={i}>
                    <Check />
                    {t(hi, en)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {pan && (
            <p className="rq-note">
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={t(
                  "https://www.incometax.gov.in/iec/foportal/hi/help/e-filing-generate-instant-e-pan-faq",
                  "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/Instant%20e-PAN-faq",
                )}
              >
                {t(
                  "निःशुल्क तत्काल ई-पैन की पात्रता जाँचें",
                  "Check eligibility for free Instant e-PAN",
                )}
                <ExternalLink />
              </a>
            </p>
          )}
          {available && portal && (
            <a
              className="rq-portal"
              href={portal}
              target="_blank"
              rel="noopener noreferrer"
            >
              {pan
                ? t(
                    "आवेदन, सुधार और दोबारा प्रिंट के विकल्प देखें",
                    "Find PAN application, correction and reprint options",
                  )
                : t(
                    "खुद आवेदन करने के लिए आधिकारिक पोर्टल खोलें",
                    "Visit the official portal to apply yourself",
                  )}
              <ExternalLink />
            </a>
          )}
          <p className="rq-safety">
            <ShieldCheck />
            {t(
              "मूल कागज़ अपने पास रखें। ओटीपी और यूपीआई पिन खुद दर्ज करें। इन्हें किसी को न बताएँ।",
              "Keep originals with you. Enter OTPs and UPI PINs yourself in the official app or portal. Never share them.",
            )}
          </p>
          {centreInfo}
        </div>
        {!available ? (
          <div className="rq-panel">
            <h2>{t("आगे कैसे बढ़ें", "Where to go next")}</h2>
            {rate && (
              <p>
                <strong>
                  {t("केंद्र शुल्क", "Centre fee")} {rupees(rate.amount)}
                </strong>{" "}
                · {t("मान्य", "Valid through")} {rate.until}
              </p>
            )}
            <p>
              {t(
                "इस सेवा के लिए यहाँ मार्गदर्शन मिलता है। आवेदन या भुगतान संबंधित विभाग या अधिकृत सेवा प्रदाता के पास करें।",
                "This page provides guidance. Apply or pay directly with the department or authorised provider.",
              )}
            </p>
            {portal ? (
              <a
                className="rq-button"
                href={portal}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("आधिकारिक वेबसाइट खोलें", "Open official website")}
                <ExternalLink />
              </a>
            ) : (
              <p className="rq-note">
                {t(
                  "अपने सेवा प्रदाता की आधिकारिक वेबसाइट या नज़दीकी अधिकृत शाखा से संपर्क करें।",
                  "Use your provider’s official website or contact its nearest authorised branch.",
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="rq-panel">
            <div className="rq-stage">
              <span>
                {walkin
                  ? t("काउंटर पर सहायता", "Counter assistance")
                  : t("केंद्र की सहायता", "Centre assistance")}
              </span>
              <span>
                {quote
                  ? t("चरण 2 / 2", "Step 2 of 2")
                  : t("चरण 1 / 2", "Step 1 of 2")}
              </span>
            </div>
            <h2 ref={heading} tabIndex={-1}>
              {quote
                ? t("अनुरोध जाँचें", "Review your request")
                : t("सहायता का अनुरोध करें", "Request assistance")}
            </h2>
            <p className="rq-hint">
              {t(
                "10 मिनट तक कोई गतिविधि न होने पर अधूरा फ़ॉर्म हट जाएगा।",
                "Unfinished forms clear after 10 minutes of inactivity.",
              )}{" "}
              {hasDraft && !busy && (
                <button
                  type="button"
                  className="rq-link"
                  onClick={() => {
                    if (
                      window.confirm(
                        t(
                          "सभी उत्तर और संलग्नक हटाएँ?",
                          "Clear all answers and attachments?",
                        ),
                      )
                    )
                      clearDraft();
                  }}
                >
                  {t("फ़ॉर्म साफ़ करें", "Clear form")}
                </button>
              )}
            </p>
            {stale ? (
              <div role="alert">
                <p>
                  {t(
                    "फ़ॉर्म बदल गया है। नए प्रश्नों के साथ फिर शुरू करें।",
                    "This form changed. Restart with the new questions.",
                  )}
                </p>
                <button
                  className="rq-button"
                  onClick={() => {
                    updateBundle(undefined);
                    fill({ values: [] });
                    setDay("");
                    setHour("");
                    edit();
                  }}
                >
                  {t("फिर शुरू करें", "Restart")}
                </button>
              </div>
            ) : !quote ? (
              <form key="details" onSubmit={review}>
                {standard && (
                  <fieldset>
                    <legend>
                      {pan
                        ? t("आपको क्या चाहिए?", "What do you need?")
                        : t(
                            "वाराणसी में अपनी तहसील चुनें",
                            "Choose your tehsil in Varanasi",
                          )}
                    </legend>
                    <div className="rq-choices">
                      {choices.map(([value, hi, en]) => (
                        <label key={value}>
                          <input
                            type="radio"
                            required
                            name={pan ? "variant" : "area"}
                            value={value}
                            checked={choice === value}
                            onChange={() => {
                              if (pan && choice !== value) fill({ values: [] });
                              setChoice(value);
                            }}
                          />
                          {t(hi, en)}
                        </label>
                      ))}
                    </div>
                    <p className="rq-hint">
                      {pan
                        ? t(
                            "कार्ड खो गया है? आधिकारिक पोर्टल पर दोबारा प्रिंट का विकल्प देखें। दूसरा पैन न बनवाएँ।",
                            "Lost your card? Use the reprint option on the official portal. Avoid applying for a second PAN.",
                          )
                        : t(
                            "दूसरे ज़िले के लिए आधिकारिक पोर्टल पर अपना ज़िला चुनें।",
                            "For another district, select it on the official portal.",
                          )}
                    </p>
                  </fieldset>
                )}
                {form && (!pan || choice) && (
                  <>
                    <p className="rq-hint">
                      {t(
                        "तारे वाले प्रश्न अनिवार्य हैं। पहचान पत्र संख्या, बैंक विवरण, पासवर्ड या ओटीपी न लिखें।",
                        "Starred fields are required. Bring sensitive originals for verification or use the official portal. Never enter ID numbers, banking details, passwords or OTPs here.",
                      )}
                    </p>
                    <FormFields
                      form={form}
                      t={t}
                      answers={answers}
                      change={(i, value) => {
                        const values = [...answers];
                        values[i] = value;
                        fill({
                          values: values.map((v, j) =>
                            applies(form.fields, values, j) ? v : "",
                          ),
                          version,
                        });
                      }}
                    />
                  </>
                )}
                {!walkin && (!form || form.visits) && (
                  <fieldset>
                    <legend>
                      <CalendarDays />
                      {requiredVisit
                        ? t("श्रीजी अपॉइंटमेंट *", "Shreeji appointment *")
                        : t(
                            "श्रीजी अपॉइंटमेंट (वैकल्पिक)",
                            "Shreeji appointment (optional)",
                          )}
                    </legend>
                    <p className="rq-hint">
                      {days.length
                        ? t(
                            "सोमवार से शनिवार • अगले 14 दिन • केवल उपलब्ध समय (IST)",
                            "Monday–Saturday • next 14 days • available times only (IST)",
                          )
                        : t(
                            "सभी समय बुक हैं। काउंटर पर संपर्क करें।",
                            "All slots are booked. Contact the centre.",
                          )}
                    </p>
                    <div className="rq-visit">
                      <label>
                        {t("तारीख", "Date")}
                        <select
                          ref={dateSelect}
                          name="date"
                          required={requiredVisit}
                          value={day}
                          onChange={(event) => {
                            setDay(event.target.value);
                            setHour("");
                          }}
                        >
                          <option value="">
                            {requiredVisit
                              ? t("तारीख चुनें", "Choose a date")
                              : t(
                                  "अभी समय नहीं चुनना है",
                                  "No appointment for now",
                                )}
                          </option>
                          {days.map((d) => (
                            <option key={d} value={d}>
                              {dateText(d, t)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {day && (
                        <label>
                          {t("समय (IST)", "Time (IST)")}
                          <select
                            name="time"
                            required
                            value={hour}
                            onChange={(event) => setHour(event.target.value)}
                          >
                            <option value="">
                              {t("समय चुनें", "Select time")}
                            </option>
                            {availableHours(day).map((h) => (
                              <option key={h} value={h}>
                                {timeText(h, t)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </fieldset>
                )}
                {!!requirements.length && (
                  <Uploads
                    onBusy={setConverting}
                    items={requirements}
                    t={t}
                    files={files}
                    set={(files) => updateBundle({ files, version })}
                  />
                )}
                <div className="rq-fee">
                  <span>{t("केंद्र का शुल्क", "Centre fee")}</span>
                  <strong>{rate ? rupees(amount) : pendingRate}</strong>
                </div>
                <p className="rq-hint">
                  {t(
                    "विभाग का शुल्क, यदि लागू हो, अलग है।",
                    "Government charges may apply separately.",
                  )}
                </p>
                {error && (
                  <p role="alert" className="rq-error">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={converting}
                  className="rq-button rq-wide"
                >
                  {t("अनुरोध जाँचें", "Review request")}
                  <ArrowRight />
                </button>
              </form>
            ) : (
              <form key="review" onSubmit={create} aria-busy={busy}>
                {summary(quote.amount, slot, quote.until)}
                {!!requirements.length && (
                  <div className="scans">
                    <strong>{t("संलग्न दस्तावेज़", "Attached documents")}</strong>
                    {requirements.map((d, i) => (
                      <div key={i}>
                        {t(...d.label)} ·{" "}
                        {files[i]
                          ? t("संलग्न", "Attached")
                          : t("नहीं भेजा", "Not included")}
                      </div>
                    ))}
                    <small>
                      {t(
                        "सहमति देने पर फ़ोटो और मूल PDF सिंगापुर में एन्क्रिप्ट करके रखी जाएँगी। केवल संचालक और नियुक्त कर्मचारी इन्हें 7 दिन तक या आवेदन बंद होने तक देख सकते हैं और मूल PDF डाउनलोड कर सकते हैं।",
                        "With consent, images and original PDFs are stored encrypted in Singapore. Only the owner and assigned operator can view documents and download original PDFs for up to 7 days or until closure, whichever comes first.",
                      )}
                    </small>
                  </div>
                )}
                <p className="rq-safety">
                  <Info />
                  {form
                    ? t(
                        "आपके उत्तर आवेदन के साथ सिंगापुर में रखे जाएँगे। इन्हें केवल संचालक और नियुक्त कर्मचारी देख सकते हैं। यह केंद्र का अनुरोध है। विभागीय आवेदन और शुल्क अलग हैं।",
                        "Your answers are stored with the request in Singapore. Only the owner and assigned operator can read them. This records a centre request. Official submission and charges are separate.",
                      )
                    : t(
                        "इससे केवल केंद्र पर अनुरोध दर्ज होगा। विभाग में आवेदन और उसका शुल्क अलग हैं।",
                        "This creates a centre request only. Official filing and any government fees are separate.",
                      )}
                </p>
                <label className="rq-consent">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    disabled={busy}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  {walkin
                    ? t(
                        "मैंने आवेदक को विवरण और शुल्क पढ़कर सुनाए हैं। उन्होंने केंद्र पर यह अनुरोध दर्ज करने की सहमति दी है।",
                        "I read the details and fee to the applicant. They agreed to record this request at the centre.",
                      )
                    : t(
                        "मैंने विवरण और शुल्क जाँच लिए हैं। सहायता और स्थिति दिखाने के लिए केंद्र इन जानकारियों को मेरी सहमति से दर्ज कर सकता है।",
                        "I checked the details and fee. I agree that the centre may record these choices to provide assistance and tracking.",
                      )}
                </label>
                {error && (
                  <p role="alert" className="rq-error">
                    {error}
                  </p>
                )}
                <div className="rq-actions">
                  <button
                    type="button"
                    disabled={busy}
                    className="rq-button rq-outline"
                    onClick={edit}
                  >
                    <ArrowLeft />
                    {t("बदलें", "Edit")}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rq-button rq-submit"
                  >
                    {busy
                      ? t("दर्ज हो रहा है…", "Submitting…")
                      : t("अनुरोध दर्ज करें", "Submit request")}
                    <Check />
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
