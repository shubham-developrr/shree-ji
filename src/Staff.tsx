import { ReviewScans, type Scan } from "./Documents";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Settings,
  BookOpen,
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Clock3,
  FileChartColumn,
  FileText,
  HandCoins,
  KeyRound,
  LogOut,
  MapPin,
  MessageSquareText,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Tags,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { applies, catalog, type Site, defaultName } from "./site";
import { ProfileEditor, Listings, Banners, Shortcuts } from "./Website";
import "./staff.css";

type Translate = (hi: string, en: string) => string;
type Role = "owner" | "operator" | "cashier";
type StaffRole = Role | "disabled";
type Method = "cash" | "upi";
type Payment = "none" | "due" | "pending" | "paid" | "refunded";
type Stage =
  | "new"
  | "review"
  | "missing"
  | "ready"
  | "filed"
  | "approved"
  | "rejected"
  | "delivered"
  | "cancelled";
import { type Field, type Pair, type Step } from "./site";
import { answerText } from "./FormFields";
type Case = {
  serviceLabel?: Pair;
  label?: Pair;

  steps?: Step[];
  pos?: number;
  seq?: number;
  ref: string;
  service: string;
  variant: string | null;
  area: string | null;
  slot: string | null;
  walkin?: boolean;
  created: string;
  followUp?: string;
  restricted?: boolean;
  hasAnswers?: boolean;
  documents?: Scan[];
  expires?: string;
  stage: Stage;
  assigned: string | null;
  amount: number;
  payment: Payment;
  receipt: string | null;
  method: Method | null;
  paidAt: string | null;
  refundedAt: string | null;
  events: { label?: Pair; at: string; action: string; actor: string }[];
};
type Member = { email: string; role: StaffRole };
type Rate = { service: string; amount: number; until: string };
type Desk = {
  site: Site;
  guidance: {
    service: string;
    hi: string;
    en: string;
    expires: string;
    paused: boolean;
  }[];
  email: string;
  role: Role;
  storage?: { used: number; capacity: number };
  cases: Case[];
  staff: Member[];
  rates: Rate[];
  tickets: { ref: string; topic: string; resolved: boolean }[];
  today: { cash: number; upi: number };
  closed: boolean;
};
type Request = {
  action:
    | "publish"
    | "guide"
    | "reviewScan"
    | "stage"
    | "assign"
    | "followUp"
    | "verify"
    | "refund"
    | "clear"
    | "resolve"
    | "rotate"
    | "rate"
    | "member"
    | "close";
  payload: Record<string, any>;
  title: string;
  message: string;
  danger?: boolean;
};
type Workspace = {
  api: (action: string, payload?: any) => Promise<any>;
  data: Desk;
  t: Translate;
  ask: (request: Request) => void;
  open: (ref: string) => void;
  today: string;
};
type Section =
  | "profile"
  | "listings"
  | "banners"
  | "shortcuts"
  | "payments"
  | "guides"
  | "queue"
  | "tickets"
  | "reports"
  | "members"
  | "rates";
type Filter =
  | "all"
  | "outstanding"
  | "active"
  | "upcoming"
  | "overdue"
  | "today"
  | "scheduled"
  | "oldest"
  | "visits"
  | "mine"
  | "unassigned"
  | "pending"
  | "due"
  | "paid"
  | "refunded";

const stages: Record<Stage, [string, string]> = {
  new: ["नया अनुरोध", "New"],
  review: ["जाँच जारी", "In review"],
  missing: ["दस्तावेज़ बाकी", "Missing documents"],
  ready: ["जमा करने के लिए तैयार", "Ready to file"],
  filed: ["पोर्टल पर जमा", "Filed"],
  approved: ["स्वीकृत", "Approved"],
  rejected: ["अस्वीकृत", "Rejected"],
  delivered: ["सौंप दिया", "Delivered"],
  cancelled: ["रद्द", "Cancelled"],
};
const transitions: Record<Stage, Stage[]> = {
  new: ["review", "cancelled"],
  review: ["missing", "ready", "cancelled"],
  missing: ["review", "cancelled"],
  ready: ["filed", "missing", "cancelled"],
  filed: ["approved", "rejected", "missing"],
  approved: ["delivered"],
  rejected: [],
  delivered: [],
  cancelled: [],
};
const stageActions: Record<Stage, [string, string]> = {
  new: ["नया अनुरोध", "New request"],
  review: ["जाँच शुरू करें", "Start review"],
  missing: ["दस्तावेज़ माँगें", "Request documents"],
  ready: ["तैयार दर्ज करें", "Mark ready"],
  filed: ["जमा होने की पुष्टि करें", "Mark as filed"],
  approved: ["स्वीकृति दर्ज करें", "Record approval"],
  rejected: ["अस्वीकृति दर्ज करें", "Record rejection"],
  delivered: ["सौंपने की पुष्टि करें", "Mark delivered"],
  cancelled: ["अनुरोध रद्द करें", "Cancel request"],
};
const payments: Record<Payment, [string, string]> = {
  none: ["ऑनलाइन कोई शुल्क देय नहीं", "Nothing due online"],
  due: ["भुगतान बाकी", "Payment due"],
  pending: ["पुष्टि बाकी", "Awaiting verification"],
  paid: ["भुगतान मिला", "Paid"],
  refunded: ["राशि लौटाई गई", "Refunded"],
};
const roles: Record<StaffRole, [string, string]> = {
  owner: ["संचालक", "Owner"],
  operator: ["ऑपरेटर", "Operator"],
  cashier: ["कैशियर", "Cashier"],
  disabled: ["निष्क्रिय", "Disabled"],
};
const areas: Record<string, [string, string]> = {
  sadar: ["सदर", "Sadar"],
  pindra: ["पिंड्रा", "Pindra"],
  rajatalab: ["राजातालाब", "Rajatalab"],
};
const topics: Record<string, [string, string]> = {
  delay: ["देरी", "Delay"],
  payment: ["भुगतान", "Payment"],
  documents: ["दस्तावेज़", "Documents"],
  other: ["अन्य", "Other"],
};
const events: Record<string, [string, string]> = {
  verifyPdf: ["डिजिटल हस्ताक्षर की जाँच", "Signature check requested"],
  downloadPdf: ["मूल PDF का अनुरोध", "Original PDF requested"],
  viewScan: ["दस्तावेज़ देखा", "Document viewed"],
  original: ["मूल कागज़ माँगा", "Original requested"],
  verified: ["दस्तावेज़ सत्यापित", "Document verified"],
  ...stages,
  ...payments,
  new: ["अनुरोध दर्ज हुआ", "Request created"],
  followUp: ["अगली जाँच की तारीख बदली", "Follow-up updated"],
  assign: ["ज़िम्मेदारी सौंपी गई", "Assigned"],
  rotate: ["नया कोड जारी", "Code replaced"],
  appointment: ["मुलाकात का समय तय हुआ", "Visit scheduled"],
  ticket: ["शिकायत दर्ज हुई", "Complaint opened"],
  verify: ["भुगतान की पुष्टि", "Payment verified"],
  resolve: ["शिकायत सुलझी", "Complaint resolved"],
  clear: ["UPI भुगतान नहीं मिला", "UPI payment not received"],
  refund: ["राशि लौटाई गई", "Refund recorded"],
};
function describeEvent(action: string, t: Translate) {
  const key = action.replace(/^stage[: ]+/, "");
  return Object.hasOwn(events, key)
    ? t(...events[key])
    : action.replaceAll("_", " ");
}
function serviceName(id: string, t: Translate, site: Site) {
  const services = catalog(site);
  const s = services.find((item) => item.id === id);
  return s ? t(s.hi, s.en) : id;
}
function caseStage(c: Case, t: Translate) {
  return t(...(c.label ?? stages[c.stage]));
}
function caseName(c: Case, t: Translate, site: Site) {
  if (c.serviceLabel) return t(...c.serviceLabel);
  const variant =
    c.variant === "correction"
      ? t("सुधार", "Correction")
      : c.variant === "new"
        ? t("नया", "New")
        : c.variant === "reprint"
          ? t("दोबारा प्रिंट", "Reprint")
          : "";
  return serviceName(c.service, t, site) + (variant ? " · " + variant : "");
}
function methodName(method: Method | null, t: Translate) {
  return method === "cash" ? t("नकद", "Cash") : method === "upi" ? "UPI" : "—";
}
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const money = (amount: number) => rupees.format(amount);
const indiaDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
function day(iso: string | null) {
  return iso && Number.isFinite(Date.parse(iso))
    ? indiaDay.format(new Date(iso))
    : "";
}
function when(iso: string | null, t: Translate, withTime = true) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "—";
  return new Date(iso).toLocaleString(t("hi-IN", "en-IN"), {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
  });
}
function appointment(c: Case, t: Translate) {
  if (c.walkin) return t("काउंटर पर", "Walk-in");
  if (!c.slot) return t("समय नहीं चुना", "No appointment");
  const [date, hour] = c.slot.split("/");
  return when(date + "T" + hour + ":00:00+05:30", t);
}
const active = (c: Case) => transitions[c.stage].length > 0;
const assignedTo = (c: Case, email: string) =>
  c.assigned?.toLowerCase() === email.toLowerCase();
const isVisit = (c: Case, date: string) =>
  c.slot?.split("/")[0] === date &&
  !["cancelled", "rejected"].includes(c.stage);
const latinDigits = (value: string) =>
  value.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 2406));

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      className="desk-dialog"
      ref={dialog}
      aria-labelledby="desk-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2 id="desk-dialog-title">{title}</h2>
      {children}
    </dialog>
  );
}

export default function Staff({
  api,
  t,
  logout,
  walkin,
  reminder,
  setSite,
}: {
  setSite: (v: Site) => void;
  reminder: ReactNode;
  api: (action: string, payload?: any) => Promise<any>;
  t: Translate;
  logout: () => void;
  walkin: () => void;
}) {
  const [data, setData] = useState<Desk | null>(null);
  const [page, setPage] = useState<{
    section: Section;
    filter: Filter;
    ref: string;
    visit: number;
  }>({ section: "queue", filter: "all", ref: "", visit: 0 });
  const [notice, setNotice] = useState<{
    error: boolean;
    message: string;
  } | null>(null);
  const [request, ask] = useState<Request | null>(null);
  const [issued, setIssued] = useState<{ ref: string; code: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(true);
  const [updated, setUpdated] = useState("");
  const lock = useRef(false);
  const content = useRef<HTMLDivElement>(null);
  const today = day(updated);

  // Refresh from the server after every write. A failed refresh must not leave stale controls live.
  async function run(change?: Request) {
    if (lock.current) return;
    if (change && today !== indiaDay.format(new Date())) {
      ask(null);
      setData(null);
      setNotice({
        error: true,
        message: t(
          "तारीख बदल गई है। फिर से लोड करके आज का हिसाब जाँचें।",
          "The date changed in India. Reload and check today’s totals before continuing.",
        ),
      });
      return;
    }
    lock.current = true;
    setBusy(true);
    setNotice(null);
    ask(null);
    let saved = false;
    try {
      if (change) {
        const result = await api(change.action, change.payload);
        saved = true;
        if (change.action === "rotate")
          setIssued({ ref: String(change.payload.ref), code: result.code });
      }
      const next: Desk = await api("desk");
      setData(next);
      setSite(next.site ?? {});
      setUpdated(new Date().toISOString());
      if (saved)
        setNotice({
          error: false,
          message:
            change?.action === "publish"
              ? t("वेबसाइट पर प्रकाशित हो गया।", "Published to the website.")
              : t("बदलाव सहेजे गए।", "Changes saved."),
        });
    } catch (error) {
      if (!change || saved) setData(null);
      const problem =
        error instanceof Error
          ? error.message
          : t("कृपया फिर कोशिश करें।", "Please try again.");
      setNotice({
        error: true,
        message: saved
          ? t(
              "बदलाव सहेजे गए। ताज़ा जानकारी फिर लोड करें।",
              "Saved. Reload to see the latest details.",
            )
          : problem,
      });
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    void run();
  }, []);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function go(section: Section, filter: Filter = "all", ref = "") {
    setPage((previous) => ({
      section,
      filter,
      ref,
      visit: previous.visit + 1,
    }));
    if (content.current && content.current.getBoundingClientRect().top < 0)
      content.current.scrollIntoView({ block: "start" });
  }
  function workspace(d: Desk) {
    const props: Workspace = {
      api,
      data: d,
      t,
      today,
      ask,
      open: (ref) => go("queue", "all", ref),
    };
    const owner = d.role === "owner";
    const handlesCases = d.role !== "cashier";
    const edit = {
      site: d.site,
      t,
      api,
      publish: (payload: { key: string }, title: string) =>
        ask({
          action: "publish",
          payload: { ...payload, version: d.site.versions?.[payload.key] ?? 0 },
          title,
          message: t(
            "ये बदलाव सीधे वेबसाइट पर दिखेंगे। प्रकाशित करें?",
            "Visitors will see these changes immediately. Publish now?",
          ),
        }),
    };
    const settings = [
      "members",
      "profile",
      "listings",
      "banners",
      "shortcuts",
      "guides",
      "rates",
    ].includes(page.section);
    const outstanding = d.cases.filter(
      (c) =>
        c.stage !== "cancelled" &&
        (c.payment === "due" || c.payment === "pending"),
    );
    const unresolved = d.tickets.filter((ticket) => !ticket.resolved).length;
    const summary = [
      {
        label: t("लंबित आवेदन", "Open applications"),
        count: d.cases.filter(active).length,
        icon: ClipboardList,
        action: () => go("queue", "active"),
      },
      {
        label: t("आज की बुकिंग", "Today’s visits"),
        count: d.cases.filter((c) => isVisit(c, today)).length,
        icon: CalendarDays,
        action: () => go("queue", "visits"),
      },
      {
        label: t("भुगतान बाकी", "Outstanding payments"),
        count: outstanding.length,
        icon: HandCoins,
        action: () => go("payments", "outstanding"),
      },
      handlesCases
        ? {
            label: t("खुली शिकायतें", "Open complaints"),
            count: unresolved,
            icon: MessageSquareText,
            action: () => go("tickets"),
          }
        : {
            label: t("आज की वसूली", "Net collected today"),
            count: money(d.today.cash + d.today.upi),
            icon: ReceiptText,
            action: () => go("reports"),
          },
    ];
    function nav(id: Section, icon: ReactNode, text: string) {
      return (
        <button
          type="button"
          aria-current={id === page.section ? "page" : undefined}
          onClick={() => go(id)}
        >
          {icon}
          {text}
        </button>
      );
    }
    return (
      <>
        <div className="desk-heading">
          <div>
            <h1>{t("कर्मचारी कार्यपटल", "Staff dashboard")}</h1>
            <p>
              <strong>{t(...roles[d.role])}</strong> · {d.email}
            </p>
          </div>
          <div className="desk-actions">
            {handlesCases && (
              <button className="desk-positive" onClick={walkin}>
                <Plus />
                {t("नया आवेदन", "New walk-in")}
              </button>
            )}
            <button onClick={() => void run()}>
              <RefreshCw className={busy ? "desk-spin" : ""} />
              {t("रीफ़्रेश", "Refresh")}
            </button>
            <button onClick={logout}>
              <LogOut />
              {t("लॉग आउट", "Sign out")}
            </button>
          </div>
        </div>
        <div className="desk-summary">
          {summary.map(({ label, count, icon: Icon, action }) => (
            <button key={label} onClick={action}>
              <Icon />
              <span>
                <b>{count}</b>
                {label}
              </span>
            </button>
          ))}
        </div>
        <div ref={content} className="desk-content">
          <div
            className="desk-sections"
            role="navigation"
            aria-label={t("केंद्र के अनुभाग", "Staff sections")}
          >
            {nav("queue", <ClipboardList />, t("आवेदन", "Applications"))}
            {nav("payments", <HandCoins />, t("भुगतान", "Payments"))}
            {handlesCases &&
              nav("tickets", <MessageSquareText />, t("शिकायतें", "Complaints"))}
            {nav("reports", <FileChartColumn />, t("रिपोर्ट", "Reports"))}
            {owner && (
              <button
                type="button"
                aria-current={settings ? "page" : undefined}
                onClick={() => go("profile")}
              >
                <Settings />
                {t("सेटिंग्स", "Settings")}
                {reminder && (
                  <span
                    className="setupDot"
                    title={t(
                      "केंद्र की जानकारी अधूरी है",
                      "Centre details incomplete",
                    )}
                  />
                )}
              </button>
            )}
            <small>
              {t("अपडेट", "Updated")} {when(updated, t)} IST
            </small>
          </div>
          {settings && owner && (
            <>
              <div className="desk-actions desk-settings siteMenu">
                {nav("profile", <MapPin />, t("केंद्र", "Centre"))}
                {nav("listings", <ClipboardList />, t("सेवाएँ", "Services"))}
                {nav("shortcuts", <Plus />, t("मुखपृष्ठ", "Homepage"))}
                {nav("banners", <FileText />, t("बैनर", "Banners"))}
                {nav("rates", <Tags />, t("शुल्क", "Fees"))}
                {nav("guides", <BookOpen />, t("सेवा सूचना", "Service notices"))}
                {nav("members", <UsersRound />, t("टीम", "Team"))}
              </div>
              {page.section === "listings" && d.storage && (
                <div className="desk-card desk-inline storageUsage">
                  <strong>{t("दस्तावेज़ संग्रह", "Document storage")}</strong>
                  <progress
                    aria-label={t("उपयोग", "Used")}
                    max={d.storage.capacity}
                    value={d.storage.used}
                  />
                  <span>
                    {Math.ceil(d.storage.used / 1e6)} MB /{" "}
                    {d.storage.capacity / 1e9} GB
                  </span>
                  {d.storage.used >= d.storage.capacity * 0.8 && (
                    <strong role="alert">
                      {t(
                        "जगह कम है। लंबित दस्तावेज़ों की जाँच करें।",
                        "Space is low. Review outstanding documents.",
                      )}
                    </strong>
                  )}
                </div>
              )}
              {page.section === "profile" && (
                <>
                  {reminder}
                  <ProfileEditor key={d.site.versions?.profile} {...edit} />
                </>
              )}
              {page.section === "listings" && <Listings {...edit} />}
              {page.section === "shortcuts" && (
                <Shortcuts key={d.site.versions?.home} {...edit} />
              )}
              {page.section === "banners" && <Banners {...edit} />}
            </>
          )}
          {page.section === "payments" && d.role !== "operator" && (
            <div className="desk-cashbar">
              <span>
                {t("आज नकद", "Cash today")} <b>{money(d.today.cash)}</b>
              </span>
              <span>
                {t("आज यूपीआई", "UPI today")} <b>{money(d.today.upi)}</b>
              </span>
              <span>
                {t("कुल प्राप्ति", "Net today")}{" "}
                <b>{money(d.today.cash + d.today.upi)}</b>
              </span>
              <button className="desk-link" onClick={() => go("reports")}>
                {t("दिन का हिसाब", "Daily reconciliation")} <ChevronRight />
              </button>
            </div>
          )}
          {(page.section === "queue" || page.section === "payments") && (
            <Queue
              key={page.visit}
              {...props}
              billing={page.section === "payments"}
              initial={page.filter}
              target={page.ref}
            />
          )}
          {page.section === "tickets" && handlesCases && (
            <Complaints {...props} />
          )}
          {page.section === "reports" && <Reports {...props} />}
          {page.section === "rates" && owner && <Rates {...props} />}
          {page.section === "guides" && owner && <Guides {...props} />}
          {page.section === "members" && owner && <Team {...props} />}
        </div>
      </>
    );
  }
  return (
    <section
      className="desk"
      aria-label={t("कर्मचारी कार्यपटल", "Staff workspace")}
    >
      {notice && (
        <div
          role={notice.error ? "alert" : "status"}
          className={"desk-notice" + (notice.error ? " desk-error" : "")}
        >
          {notice.error ? <CircleAlert /> : <CircleCheck />}
          <span>{notice.message}</span>
          {data && (
            <button
              aria-label={t("बंद करें", "Dismiss")}
              onClick={() => setNotice(null)}
            >
              <X />
            </button>
          )}
        </div>
      )}
      <div className="desk-work" aria-busy={busy} inert={busy || undefined}>
        {data ? (
          workspace(data)
        ) : (
          <div className="desk-empty">
            {busy ? (
              <>
                <RefreshCw className="desk-spin" />
                {t("जानकारी लोड हो रही है…", "Loading workspace…")}
              </>
            ) : (
              <div className="desk-actions">
                <button onClick={() => void run()}>
                  <RefreshCw />
                  {t("फिर कोशिश करें", "Retry")}
                </button>
                <button onClick={logout}>
                  <LogOut />
                  {t("लॉग आउट", "Sign out")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {request && (
        <Modal title={request.title} close={() => ask(null)}>
          <p>{request.message}</p>
          <div className="desk-actions">
            <button onClick={() => ask(null)}>{t("वापस", "Go back")}</button>
            <button
              className={request.danger ? "desk-danger" : "desk-primary"}
              onClick={() => void run(request)}
            >
              <Check />
              {t("पुष्टि करें", "Confirm")}
            </button>
          </div>
        </Modal>
      )}
      {issued && (
        <Modal
          title={t("नया निजी कोड", "New private code")}
          close={() => setIssued(null)}
        >
          <p>
            {t("अनुरोध", "Request")} #{issued.ref}
          </p>
          <strong className="desk-secret">{issued.code}</strong>
          <p>
            {t(
              "पुराना कोड अब नहीं चलेगा। यह कोड केवल आवेदक को बताकर बंद करें।",
              "The old code no longer works. Share this code only with the applicant, then close this window.",
            )}
          </p>
          <button className="desk-primary" onClick={() => setIssued(null)}>
            {t("बंद करें", "Close")}
          </button>
        </Modal>
      )}
    </section>
  );
}

function Queue(
  props: Workspace & { initial: Filter; target: string; billing: boolean },
) {
  const { data, t, today, initial, target, billing } = props;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initial);
  const [person, setPerson] = useState("");
  const openCases = data.cases.filter(active);
  const workload = new Map<string, number>();
  for (const member of data.staff)
    if (["owner", "operator"].includes(member.role))
      workload.set(member.email, 0);
  for (const c of openCases)
    if (c.assigned)
      workload.set(c.assigned, (workload.get(c.assigned) ?? 0) + 1);
  const unassigned = openCases.filter((c) => !c.assigned).length;
  const overdue = openCases.filter(
    (c) => c.followUp && c.followUp < today,
  ).length;
  const dueToday = openCases.filter((c) => c.followUp === today).length;
  const [stage, setStage] = useState<Stage | "">("");
  const [selected, setSelected] = useState(target);
  const [limit, setLimit] = useState(35);
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const filters: Record<Filter, string> = {
    all: billing
      ? t("सभी भुगतान", "All payments")
      : t("सभी आवेदन", "All applications"),
    outstanding: t("बाकी और अपुष्ट", "Outstanding"),
    active: t("खुले अनुरोध", "Open requests"),
    oldest: t("पुराने खुले आवेदन पहले", "Oldest open first"),
    overdue:
      t("जाँच की तारीख बीती", "Overdue follow-ups") + " (" + overdue + ")",
    today: t("आज जाँचें", "Follow up today") + " (" + dueToday + ")",
    scheduled: t("सभी तय जाँच", "All follow-ups"),
    upcoming: t("आगामी मुलाकातें", "Upcoming visits"),
    visits: t("आज की बुकिंग", "Today’s visits"),
    mine: t("मेरे अनुरोध", "Assigned to me"),
    unassigned: t("किसी को नहीं सौंपे", "Unassigned"),
    pending: t("पुष्टि बाकी", "Awaiting verification"),
    due: t("भुगतान बाकी", "Payment due"),
    paid: t("भुगतान मिला", "Paid"),
    refunded: t("राशि लौटाई", "Refunded"),
  };
  const search = latinDigits(query.toLowerCase().trim().replace(/^#/, ""));
  const byId = new Map(catalog(data.site).map((s) => [s.id, s]));
  const rows = data.cases.filter((c) => {
    if (
      person &&
      (!active(c) ||
        (person === "unassigned" ? !!c.assigned : c.assigned !== person))
    )
      return false;
    if (
      billing &&
      (c.payment === "none" || (c.stage === "cancelled" && c.payment === "due"))
    )
      return false;
    if (stage && stage !== c.stage) return false;
    if (search) {
      const s = byId.get(c.service);
      const haystack = [
        c.ref,
        c.receipt,
        c.assigned,
        c.service,
        ...(c.serviceLabel ?? []),
        ...(c.label ?? []),
        s?.hi,
        s?.en,
        s?.aliases,
        c.area,
        c.area && areas[c.area]?.[0],
        c.slot,
      ];
      if (!haystack.join(" ").toLowerCase().includes(search)) return false;
    }
    switch (filter) {
      case "all":
        return true;
      case "outstanding":
        return c.payment === "due" || c.payment === "pending";
      case "active":
        return active(c);
      case "oldest":
        return active(c);
      case "overdue":
        return active(c) && !!c.followUp && c.followUp < today;
      case "today":
        return active(c) && c.followUp === today;
      case "scheduled":
        return active(c) && !!c.followUp;
      case "upcoming":
        return (
          !!c.slot &&
          c.slot.slice(0, 10) > today &&
          !["cancelled", "rejected", "delivered"].includes(c.stage)
        );
      case "visits":
        return isVisit(c, today);
      case "mine":
        return assignedTo(c, data.email);
      case "unassigned":
        return active(c) && !c.assigned;
      default:
        return (
          c.payment === filter && !(filter === "due" && c.stage === "cancelled")
        );
    }
  });
  if (filter === "oldest")
    rows.sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  if (["today", "scheduled", "overdue"].includes(filter))
    rows.sort(
      (a, b) =>
        a.followUp!.localeCompare(b.followUp!) ||
        Date.parse(a.created) - Date.parse(b.created),
    );
  if (filter === "visits" || filter === "upcoming")
    rows.sort((a, b) => a.slot!.localeCompare(b.slot!));
  if (billing) {
    const order = { pending: 0, due: 1, paid: 2, refunded: 3, none: 4 };
    rows.sort((a, b) => order[a.payment] - order[b.payment]);
  }
  // Keep the receipt visible if verification moved the selected payment out of the filter.
  const retained =
    billing && selected && !rows.some((c) => c.ref === selected)
      ? data.cases.find((c) => c.ref === selected)
      : undefined;
  useEffect(() => {
    if (retained) setFilter("all");
  }, [retained]);
  const current = retained || rows.find((c) => c.ref === selected) || rows[0];
  const showing = selected && current?.ref === selected;
  function resetList() {
    setLimit(35);
    setSelected("");
    if (list.current) list.current.scrollTop = 0;
  }
  function select(ref: string) {
    setSelected(ref);
    if (window.matchMedia("(max-width: 780px)").matches) {
      requestAnimationFrame(() => (ref ? panel : list).current?.focus());
    }
  }
  return (
    <div
      className={
        "desk-columns" +
        (showing ? " desk-selected" : "") +
        (!current ? " noResults" : "")
      }
    >
      <div className="desk-list desk-card">
        <div className="desk-search">
          {!billing &&
            data.role !== "cashier" &&
            (overdue > 0 || dueToday > 0) && (
              <div className="desk-reminders">
                {(["overdue", "today"] as const).map(
                  (key) =>
                    (key === "today" ? dueToday : overdue) > 0 && (
                      <button
                        className={key}
                        key={key}
                        aria-pressed={filter === key}
                        onClick={() => {
                          setFilter(key === filter ? "all" : key);
                          setStage("");
                          setQuery("");
                          setPerson("");
                          resetList();
                        }}
                      >
                        {filters[key]}
                      </button>
                    ),
                )}
              </div>
            )}
          <label>
            <Search />
            <input
              type="search"
              placeholder={t(
                "आवेदन संख्या, रसीद या सेवा",
                "Reference, receipt or service",
              )}
              aria-label={t("अनुरोध खोजें", "Search requests")}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetList();
              }}
            />
          </label>
          <div className={billing ? "payFilter" : "desk-pair"}>
            <select
              aria-label={t("अनुरोध का फ़िल्टर", "Filter requests")}
              value={filter}
              onChange={(e) => {
                if (["all", "mine", "unassigned"].includes(e.target.value))
                  setPerson("");
                setFilter(e.target.value as Filter);
                resetList();
              }}
            >
              {(Object.keys(filters) as Filter[])
                .filter((key) =>
                  billing
                    ? [
                        "all",
                        "pending",
                        "due",
                        "paid",
                        "refunded",
                        "outstanding",
                      ].includes(key)
                    : key !== "outstanding" &&
                      (data.role !== "cashier" ||
                        ![
                          "mine",
                          "unassigned",
                          "today",
                          "overdue",
                          "scheduled",
                        ].includes(key)),
                )
                .map((key) => (
                  <option key={key} value={key}>
                    {filters[key]}
                  </option>
                ))}
            </select>
            {!billing && (
              <select
                aria-label={t("स्थिति का फ़िल्टर", "Filter by stage")}
                value={stage}
                onChange={(e) => {
                  setStage(e.target.value as Stage | "");
                  resetList();
                }}
              >
                <option value="">{t("सभी स्थितियाँ", "All stages")}</option>
                {(Object.keys(stages) as Stage[]).map((key) => (
                  <option key={key} value={key}>
                    {t(...stages[key])}
                  </option>
                ))}
              </select>
            )}
          </div>
          {!billing && data.role === "owner" && (
            <select
              className="desk-workload"
              aria-label={t("कर्मचारी के खुले आवेदन", "Open workload by staff")}
              value={person}
              onChange={(e) => {
                setPerson(e.target.value);
                setFilter(e.target.value ? "active" : "all");
                setStage("");
                setQuery("");
                resetList();
              }}
            >
              <option value="">{t("सभी कर्मचारी", "All staff")}</option>
              <option value="unassigned">
                {t("किसी को नहीं सौंपे", "Unassigned")} · {unassigned}
              </option>
              {[...workload].map(([email, count]) => (
                <option key={email} value={email}>
                  {email} · {count} {t("खुले", "open")}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="desk-count">
          <span aria-live="polite">
            {rows.length}{" "}
            {billing
              ? t("भुगतान", rows.length === 1 ? "payment" : "payments")
              : t("आवेदन", rows.length === 1 ? "application" : "applications")}
          </span>
          {(query || stage || person || filter !== "all") && (
            <button
              className="desk-link"
              onClick={() => {
                setQuery("");
                setFilter("all");
                setPerson("");
                setStage("");
                resetList();
              }}
            >
              {t("फ़िल्टर हटाएँ", "Clear filters")}
            </button>
          )}
        </div>
        <div ref={list} tabIndex={-1} className="desk-rows">
          {rows.slice(0, limit).map((c) => (
            <button
              key={c.ref}
              className="desk-row"
              aria-pressed={c.ref === current?.ref}
              onClick={() => select(c.ref)}
            >
              <span className="desk-between">
                <b>#{c.ref}</b>
                <span
                  className={"desk-pill is-" + (billing ? c.payment : c.stage)}
                >
                  {billing ? t(...payments[c.payment]) : caseStage(c, t)}
                </span>
              </span>
              <span className="desk-row-title">
                {caseName(c, t, data.site)}
                <ChevronRight />
              </span>
              <span className="desk-row-sub">
                {billing ? (
                  <>
                    <ReceiptText />
                    {money(c.amount)} {c.receipt && " · " + c.receipt}
                  </>
                ) : (
                  <>
                    <Clock3 />
                    {appointment(c, t)}
                  </>
                )}
              </span>
              {!billing && active(c) && c.followUp && (
                <span
                  className={c.followUp <= today ? "desk-warn" : "desk-row-sub"}
                >
                  {c.followUp < today
                    ? t("जाँच की तारीख बीती", "Follow-up overdue")
                    : c.followUp === today
                      ? t("आज जाँचें", "Follow up today")
                      : t("अगली जाँच", "Follow-up")}{" "}
                  · {when(c.followUp, t, false)}
                </span>
              )}
              {!billing && filter === "oldest" && (
                <span className="desk-row-sub">
                  {t("दर्ज हुआ", "Created")} · {when(c.created, t, false)}
                </span>
              )}
              {!billing &&
                data.tickets.some(
                  (ticket) => !ticket.resolved && ticket.ref === c.ref,
                ) && (
                  <span className="desk-warn">
                    <MessageSquareText /> {t("खुली शिकायत", "Open complaint")}
                  </span>
                )}
              {!billing && c.payment === "pending" && (
                <span className="desk-warn">
                  UPI · {t(...payments.pending)}
                </span>
              )}
            </button>
          ))}
          {rows.length > limit && (
            <button
              className="desk-link"
              onClick={() => setLimit((n) => n + 35)}
            >
              {t("और देखें", "Show more")}
            </button>
          )}
          {!rows.length && (
            <div className="desk-empty">
              {billing ? <ReceiptText /> : <FileText />}
              <strong>
                {billing
                  ? t("कोई भुगतान नहीं मिला।", "No matching payments.")
                  : t("कोई आवेदन नहीं मिला।", "No matching applications.")}
              </strong>
              <small>
                {query || stage || filter !== "all"
                  ? t(
                      "दूसरी संख्या खोजें या फ़िल्टर हटाएँ।",
                      "Try a different reference or clear filters.",
                    )
                  : billing
                    ? t(
                        "यहाँ केवल शुल्क वाली सेवाओं के आवेदन दिखेंगे।",
                        "Requests with a fee appear here. See Applications for free services.",
                      )
                    : t(
                        "नए आवेदन यहाँ दिखेंगे।",
                        "New applications will appear here.",
                      )}
              </small>
            </div>
          )}
        </div>
      </div>
      <div className="desk-detail" ref={panel} tabIndex={-1}>
        <button className="desk-back" onClick={() => select("")}>
          <ArrowLeft />
          {billing
            ? t("भुगतान सूची", "Back to payments")
            : t("आवेदन सूची", "Back to applications")}
        </button>
        {current && billing ? (
          <>
            <div className="desk-card desk-between">
              <div>
                <p className="desk-ref">#{current.ref}</p>
                <h2>{caseName(current, t, data.site)}</h2>
              </div>
              <button
                className="desk-link"
                onClick={() => props.open(current.ref)}
              >
                {t("आवेदन देखें", "View application")}
                <ChevronRight />
              </button>
            </div>
            <Collection
              {...props}
              key={current.ref + current.payment}
              item={current}
              ask={(request) => {
                setSelected(current.ref);
                props.ask(request);
              }}
            />
          </>
        ) : current ? (
          <CaseDetail
            key={current.ref + current.stage}
            {...props}
            item={current}
          />
        ) : (
          <div className="desk-card desk-empty">
            <FileText />
            {t(
              "विवरण देखने के लिए सूची से अनुरोध चुनें।",
              "Choose a request to view its details.",
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Responses({
  api,
  t,
  id,
}: {
  api: Workspace["api"];
  t: Translate;
  id: string;
}) {
  const [result, set] = useState<{ fields: Field[]; answers: string[] } | null>(
      null,
    ),
    [loading, busy] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => set(null), 90000);
    const hide = () => {
      if (document.hidden) set(null);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [result]);
  return (
    <div className="desk-block">
      <button
        type="button"
        aria-expanded={!!result}
        disabled={loading}
        onClick={async () => {
          if (result) {
            set(null);
            return;
          }
          fail(false);
          busy(true);
          try {
            const r = await api("answers", { ref: id });
            if (!document.hidden) set(r);
          } catch {
            fail(true);
          } finally {
            busy(false);
          }
        }}
      >
        <FileText />
        {result
          ? t("उत्तर छिपाएँ", "Hide answers")
          : t("आवेदन के उत्तर देखें", "View answers")}
      </button>
      {error && (
        <p role="alert">
          {t(
            "उत्तर नहीं मिले। पहुँच जाँचें।",
            "Could not load answers. Check your access.",
          )}
        </p>
      )}
      {result && (
        <>
          <small>
            {" "}
            {t("90 सेकंड बाद छिप जाएँगे।", "Hidden after 90 seconds.")}
          </small>
          <dl className="desk-facts">
            {result.fields.map(
              (f, i) =>
                applies(result.fields, result.answers, i) && (
                  <div key={i}>
                    <dt>{t(...f.label)}</dt>
                    <dd>{answerText(f, result.answers[i], t)}</dd>
                  </div>
                ),
            )}
          </dl>
        </>
      )}
    </div>
  );
}
function CustomProgress({
  api,
  item: c,
  ask,
  t,
  canAct,
  owner,
}: {
  item: Case;
  api: Workspace["api"];
  ask: Workspace["ask"];
  t: Translate;
  canAct: boolean;
  owner: boolean;
}) {
  const pos = c.pos ?? 0,
    steps = c.steps!,
    next = steps[pos],
    back = steps[pos - 2];
  const settled = ["none", "paid"].includes(c.payment);
  const refundable = ["paid", "pending"].includes(c.payment);
  const name = (step?: Step) =>
    step ? t(...step.label) : t("कार्य पूरा हुआ", "Completed");
  const move = (stage: string, label: string, danger = false) =>
    ask({
      action: "stage",
      title: label,
      message: "#" + c.ref + " · " + caseStage(c, t) + " → " + label,
      payload: { stage, ref: c.ref, seq: c.seq! },
      danger,
    });
  const needOwner = next?.owner && !owner,
    needPayment = (!next || next.paid) && !settled;
  return (
    <>
      {canAct && <Responses key={c.ref} id={c.ref} t={t} api={api} />}
      <div className="desk-block">
        <h3>{t("कार्यप्रवाह", "Workflow")}</h3>
        <ol className="flowSteps">
          {steps.map((step, i) => (
            <li
              key={i}
              aria-current={pos === i + 1 ? "step" : undefined}
              className={pos > i + 1 ? "done" : ""}
            >
              {i + 1}. {name(step)}
            </li>
          ))}
        </ol>
        {canAct && active(c) && (
          <>
            <div className="desk-actions">
              <button
                className="desk-primary"
                disabled={needPayment || needOwner}
                onClick={() => move("next", name(next))}
              >
                {next
                  ? t("अगला", "Next") + " · " + name(next)
                  : t("कार्य पूरा करें", "Complete request")}
              </button>
              {pos > 0 && (
                <button
                  disabled={(back?.owner && !owner) || (back?.paid && !settled)}
                  onClick={() =>
                    move("back", back ? name(back) : t(...stages.new))
                  }
                >
                  <ArrowLeft />
                  {t("पिछला चरण", "Previous step")}
                </button>
              )}
              {(["rejected", "cancelled"] as const).map((stage) => (
                <button
                  key={stage}
                  className="desk-negative"
                  disabled={refundable}
                  onClick={() => move(stage, t(...stages[stage]), true)}
                >
                  {t(...stageActions[stage])}
                </button>
              ))}
            </div>
            {needOwner && (
              <p className="desk-help">
                {t(
                  "अगले चरण के लिए संचालक की पुष्टि चाहिए।",
                  "The owner must confirm the next step.",
                )}
              </p>
            )}
            {needPayment && (
              <p className="desk-help">
                {t(
                  "आगे बढ़ने से पहले भुगतान की पुष्टि करें।",
                  "Verify payment before continuing.",
                )}
              </p>
            )}
            {refundable && (
              <p className="desk-help">
                {t(
                  "रद्द या अस्वीकार करने से पहले भुगतान का मिलान या रिफंड करें।",
                  "Reconcile or refund payment before cancellation or rejection.",
                )}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
function CaseDetail(props: Workspace & { item: Case }) {
  const { data, t, ask, item: c } = props;
  const [suffix, setSuffix] = useState("");
  const [assignee, setAssignee] = useState("");
  const owner = data.role === "owner";
  const canAct =
    owner || (data.role === "operator" && assignedTo(c, data.email));
  const hasFiled = c.events.some((e) => e.action === "filed");
  const actions = transitions[c.stage].filter(
    (next) => next !== "cancelled" || !hasFiled,
  );
  const needsPayment =
    c.stage === "ready" && !["none", "paid"].includes(c.payment);
  const unsettled = c.payment === "pending" || c.payment === "paid";
  const ref = c.ref;
  function assign(email: string) {
    ask({
      action: "assign",
      payload: { ref, email },
      title: t("अनुरोध सौंपें", "Assign request"),
      message: "#" + ref + " → " + email,
    });
  }
  function advance(stage: Stage) {
    const message =
      stage === "filed"
        ? t(
            "पहले अधिकृत पोर्टल पर आवेदन जमा करके पावती जाँच लें। यह बटन केवल केंद्र की स्थिति बदलता है।",
            "Confirm you submitted the application through the authorised portal and checked its acknowledgement. This updates the centre record only.",
          )
        : stage === "cancelled"
          ? t(
              "अनुरोध रद्द करने के बाद दोबारा नहीं खुलेगा।",
              "A cancelled request cannot be reopened.",
            )
          : stage === "approved" || stage === "rejected"
            ? t(
                "संबंधित विभाग का निर्णय जाँचने के बाद ही पुष्टि करें।",
                "Confirm only after checking the authority’s decision.",
              )
            : stage === "delivered"
              ? t(
                  "आवेदक को परिणाम सौंपने के बाद पुष्टि करें।",
                  "Confirm delivery to the applicant.",
                )
              : t(...stages[c.stage]) + " → " + t(...stages[stage]);
    ask({
      action: "stage",
      payload: { ref, stage, ...(stage === "filed" ? { suffix } : {}) },
      title: "#" + ref + " · " + t(...stages[stage]),
      message,
      danger: stage === "cancelled" || stage === "rejected",
    });
  }
  return (
    <>
      <div className="desk-card">
        <div className="desk-between">
          <div>
            <p className="desk-ref">
              {t("अनुरोध", "Request")} #{ref}
            </p>
            <h2>{caseName(c, t, data.site)}</h2>
          </div>
          <span className={"desk-pill is-" + c.stage}>{caseStage(c, t)}</span>
        </div>
        <dl className="desk-facts">
          <div>
            <dt>
              <CalendarDays />
              {t("मुलाकात", "Visit")}
            </dt>
            <dd>{appointment(c, t)}</dd>
          </div>
          <div>
            <dt>
              <Clock3 />
              {t("दर्ज हुआ", "Created")}
            </dt>
            <dd>{when(c.created, t)}</dd>
          </div>
          {c.area && (
            <div>
              <dt>
                <MapPin />
                {t("तहसील", "Tehsil")}
              </dt>
              <dd>{areas[c.area] ? t(...areas[c.area]) : c.area}</dd>
            </div>
          )}
          {data.role !== "cashier" && (
            <div>
              <dt>
                <UserRound />
                {t("ज़िम्मेदार कर्मचारी", "Assigned to")}
              </dt>
              <dd>{c.assigned || t("अभी किसी को नहीं", "Unassigned")}</dd>
            </div>
          )}
        </dl>
        {owner && (
          <div className="desk-inline">
            <select
              aria-label={t("कर्मचारी चुनें", "Select staff member")}
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="">{t("कर्मचारी चुनें", "Select staff member")}</option>
              {data.staff
                .filter((m) => ["owner", "operator"].includes(m.role))
                .map((m) => (
                  <option key={m.email} value={m.email}>
                    {m.email}
                  </option>
                ))}
            </select>
            <button
              disabled={!assignee || assignee === c.assigned}
              onClick={() => assign(assignee)}
            >
              {t("सौंपें", "Assign")}
            </button>
          </div>
        )}
        {c.restricted && (
          <small>
            {t(
              "दस्तावेज़ वाले आवेदन संचालक सौंपेंगे।",
              "An owner must assign applications with uploads.",
            )}
          </small>
        )}
        {data.role === "operator" && !c.assigned && !c.restricted && (
          <button className="desk-primary" onClick={() => assign(data.email)}>
            <UserRound />
            {t("मुझे सौंपें", "Assign to me")}
          </button>
        )}
        {canAct && active(c) && (
          <form
            className="desk-review"
            key={c.followUp || "none"}
            onSubmit={(event) => {
              event.preventDefault();
              const date = String(
                new FormData(event.currentTarget).get("date") ?? "",
              );
              if (date !== (c.followUp ?? ""))
                ask({
                  action: "followUp",
                  payload: { ref, date, previous: c.followUp ?? "" },
                  title: date
                    ? t("अगली जाँच तय करें", "Schedule follow-up")
                    : t("जाँच की तारीख हटाएँ", "Clear follow-up"),
                  message:
                    "#" +
                    ref +
                    " · " +
                    (date
                      ? when(date, t, false)
                      : when(c.followUp ?? null, t, false)),
                });
            }}
          >
            <label>
              {t("अगली जाँच • केवल कर्मचारी", "Staff follow-up")} (IST)
              <input
                type="date"
                name="date"
                min={props.today}
                max="9999-12-31"
                required={!c.followUp}
                defaultValue={c.followUp ?? ""}
              />
            </label>
            <button type="submit">{t("तारीख सहेजें", "Save date")}</button>
            {c.followUp && (
              <button
                type="button"
                className="desk-link"
                onClick={() =>
                  ask({
                    action: "followUp",
                    payload: { ref, date: "", previous: c.followUp },
                    title: t("जाँच की तारीख हटाएँ", "Clear follow-up"),
                    message: "#" + ref + " · " + when(c.followUp!, t, false),
                  })
                }
              >
                {t("तारीख हटाएँ", "Clear date")}
              </button>
            )}
          </form>
        )}
        {canAct && c.documents && (
          <ReviewScans
            id={ref}
            expires={c.expires!}
            closed={["delivered", "cancelled", "rejected"].includes(c.stage)}
            items={c.documents}
            t={t}
            api={props.api}
            decide={(index, decision) =>
              ask({
                action: "reviewScan",
                title: t(...c.documents![index].label),
                message:
                  decision === "verified"
                    ? t(
                        "मैंने दस्तावेज़ की जाँच कर ली है।",
                        "I have checked this document.",
                      )
                    : t(
                        "आवेदक को मूल कागज़ लाने का निर्देश दिखाएँ।",
                        "Ask the applicant to bring the original on their tracking page.",
                      ),
                payload: {
                  ref,
                  index,
                  decision,
                  status: c.documents![index].status,
                },
              })
            }
          />
        )}
        {c.hasAnswers && canAct && (
          <Responses key={c.ref} id={c.ref} api={props.api} t={t} />
        )}
        {c.steps && (
          <CustomProgress
            api={props.api}
            item={c}
            ask={ask}
            t={t}
            canAct={canAct}
            owner={owner}
          />
        )}
        {!c.steps && canAct && actions.length > 0 && (
          <div className="desk-block">
            <h3>{t("अगला चरण", "Next stage")}</h3>
            {c.stage === "ready" && (
              <label>
                {t(
                  "विभाग की पावती के अंतिम 4 अक्षर या अंक • पूरी पावती आवेदक को दें",
                  "Last 4 letters or digits of department acknowledgement • give the original to the applicant",
                )}
                <input
                  autoComplete="off"
                  value={suffix}
                  maxLength={4}
                  onChange={(e) =>
                    setSuffix(
                      e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase(),
                    )
                  }
                />
              </label>
            )}
            <div className="desk-actions">
              {actions.map((stage, i) => (
                <button
                  key={stage}
                  className={
                    stage === "cancelled" || stage === "rejected"
                      ? "desk-negative"
                      : i === 0
                        ? "desk-primary"
                        : ""
                  }
                  disabled={
                    (stage === "filed" &&
                      (needsPayment || suffix.length !== 4)) ||
                    (stage === "cancelled" && unsettled)
                  }
                  onClick={() => advance(stage)}
                >
                  {t(...stageActions[stage])}
                </button>
              ))}
            </div>
            {needsPayment && (
              <p className="desk-help">
                {t(
                  "जमा करने से पहले भुगतान की पुष्टि ज़रूरी है।",
                  "Confirm payment before marking this as filed.",
                )}
              </p>
            )}
            {unsettled && actions.includes("cancelled") && (
              <p className="desk-help">
                {t(
                  "रद्द करने से पहले लंबित भुगतान जाँचें या मिली राशि लौटाएँ।",
                  "Resolve the pending payment or refund the amount received before cancelling.",
                )}
              </p>
            )}
          </div>
        )}
      </div>
      {data.tickets.some((x) => x.ref === ref && !x.resolved) && (
        <Complaints {...props} caseRef={ref} />
      )}
      <Collection {...props} key={c.payment} />
      <div className="desk-card">
        <div className="desk-between">
          <h3>{t("अनुरोध का इतिहास", "Request history")}</h3>
          {canAct && (
            <button
              className="desk-link"
              onClick={() =>
                ask({
                  action: "rotate",
                  payload: { ref },
                  title: t("नया कोड जारी करें?", "Issue a new code?"),
                  message:
                    "#" +
                    ref +
                    " · " +
                    t(
                      "पहले आवेदक की पहचान जाँचें। पुराना कोड तुरंत बंद हो जाएगा।",
                      "Verify the applicant’s identity first. The old code will stop working immediately.",
                    ),
                  danger: true,
                })
              }
            >
              <KeyRound />
              {t("नया कोड", "Replace code")}
            </button>
          )}
        </div>
        <ol className="desk-log">
          {[...c.events].reverse().map((event, i) => (
            <li key={event.at + i}>
              <span>
                <strong>
                  {event.label
                    ? t(...event.label)
                    : describeEvent(event.action, t)}
                </strong>
                <small>
                  {event.actor === "citizen"
                    ? t("आवेदक", "Applicant")
                    : event.actor}
                </small>
              </span>
              <time dateTime={event.at}>{when(event.at, t)}</time>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

function Collection({ data, t, ask, item: c }: Workspace & { item: Case }) {
  const pending = c.payment === "pending";
  const [method, setMethod] = useState<Method>(pending ? "upi" : "cash");
  const [transaction, setTransaction] = useState("");
  const canTake =
    (data.role === "owner" || data.role === "cashier") &&
    c.stage !== "cancelled";
  const canRefund = data.role === "owner" && c.payment === "paid";
  const ref = c.ref;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    ask({
      action: "verify",
      payload: {
        ref,
        method,
        transaction: method === "upi" ? transaction : "",
      },
      title: t("भुगतान की पुष्टि करें", "Confirm payment"),
      message:
        "#" +
        ref +
        " · " +
        money(c.amount) +
        " · " +
        methodName(method, t) +
        " — " +
        (method === "upi"
          ? t(
              "बैंक खाते में पूरी राशि और लेनदेन संख्या का मिलान किया है?",
              "Have you matched the full credit and transaction number in the bank account?",
            )
          : t(
              "क्या आपने पूरी नकद राशि प्राप्त कर ली है?",
              "Have you received the full amount in cash?",
            )),
    });
  }
  return (
    <div className="desk-card desk-payment">
      <div className="desk-between">
        <h3>
          {t("केंद्र शुल्क", "Centre fee")}
          {c.amount > 0 && " · " + money(c.amount)}
        </h3>
        <span className={"desk-pill is-" + c.payment}>
          {t(...payments[c.payment])}
        </span>
      </div>
      {c.receipt && (
        <div className="desk-receipt">
          <h3>{t(...(data.site.profile?.name ?? defaultName))}</h3>
          <div className="desk-between">
            <strong>
              {t("भुगतान रसीद", "Payment receipt")} {c.receipt}
            </strong>
            <span>{when(c.paidAt, t)} IST</span>
          </div>
          <p>
            #{ref} · {caseName(c, t, data.site)}
          </p>
          <p>
            {methodName(c.method, t)} · <strong>{money(c.amount)}</strong>
          </p>
          {c.payment === "refunded" && (
            <p className="desk-warn">
              {t(...payments.refunded)} · {when(c.refundedAt, t)} IST
            </p>
          )}
          <small>
            {t(
              "यह केवल केंद्र की रसीद है। आवेदन जमा होने या स्वीकृत होने का प्रमाण अलग है।",
              "Centre receipt only. Official filing and approval require separate acknowledgement.",
            )}
          </small>
          <button onClick={() => window.print()}>
            <Printer />
            {t("रसीद प्रिंट करें", "Print receipt")}
          </button>
        </div>
      )}
      {data.closed &&
        (canRefund || (canTake && (c.payment === "due" || pending))) && (
          <p className="desk-help">
            {t("आज का हिसाब बंद हो चुका है।", "Today’s shift is closed.")}
          </p>
        )}
      {!data.closed && canTake && (c.payment === "due" || pending) && (
        <form onSubmit={submit} className="desk-collect">
          <div className="desk-pair">
            <label>
              {t("भुगतान का तरीका", "Payment method")}
              <select
                value={method}
                disabled={pending}
                onChange={(e) => {
                  setMethod(e.target.value as Method);
                  setTransaction("");
                }}
              >
                {!pending && <option value="cash">{t("नकद", "Cash")}</option>}
                <option value="upi">UPI</option>
              </select>
            </label>
            {method === "upi" && (
              <label>
                {t("UPI लेनदेन संख्या", "UPI transaction number")}
                <input
                  required
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={t("12 अंक", "12 digits")}
                  pattern="[0-9]{12}"
                  value={transaction}
                  onChange={(e) =>
                    setTransaction(
                      latinDigits(e.target.value).replace(/\s/g, ""),
                    )
                  }
                />
              </label>
            )}
          </div>
          {method === "upi" && (
            <p className="desk-help">
              {t(
                "बैंक खाते में रकम और लेनदेन संख्या जाँचें। केवल स्क्रीनशॉट पर भरोसा न करें।",
                "Match the credit and transaction number in the bank account. A screenshot alone is insufficient.",
              )}
            </p>
          )}
          <div className="desk-actions">
            <button className="desk-positive" type="submit">
              <Check />
              {t("भुगतान दर्ज करें", "Record payment")}
            </button>
            {pending && data.role === "owner" && (
              <button
                className="desk-negative"
                type="button"
                onClick={() =>
                  ask({
                    action: "clear",
                    payload: { ref },
                    danger: true,
                    title: t(
                      "UPI भुगतान नहीं मिला?",
                      "UPI payment not received?",
                    ),
                    message:
                      "#" +
                      ref +
                      " · " +
                      t(
                        "बैंक में जाँचें कि कोई भुगतान लंबित नहीं है। अनुरोध में फिर से भुगतान बाकी दिखेगा।",
                        "Check with the bank that no credit is pending. The payment will be marked due again.",
                      ),
                  })
                }
              >
                {t("राशि नहीं मिली", "No credit found")}
              </button>
            )}
          </div>
        </form>
      )}
      {canRefund && !data.closed && (
        <button
          className="desk-negative"
          onClick={() =>
            ask({
              action: "refund",
              payload: { ref },
              danger: true,
              title: t("राशि वापसी दर्ज करें?", "Record a refund?"),
              message:
                "#" +
                ref +
                " · " +
                money(c.amount) +
                " · " +
                methodName(c.method, t) +
                " — " +
                t(
                  "राशि लौटाने के बाद ही पुष्टि करें। यह बटन केवल हिसाब में वापसी दर्ज करता है।",
                  "Confirm only after returning the funds. This records a refund in the ledger and cannot transfer money.",
                ),
            })
          }
        >
          {t("राशि वापसी दर्ज करें", "Record refund")}
        </button>
      )}
    </div>
  );
}

function Complaints({
  data,
  t,
  ask,
  open,
  caseRef,
}: Workspace & { caseRef?: string }) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const byRef = new Map(data.cases.map((c) => [c.ref, c]));
  const needle = latinDigits(query.trim().replace(/^#/, "").toLowerCase());
  const [filter, setFilter] = useState("open");
  const tickets = data.tickets.filter((item) => {
    if (caseRef) return item.ref === caseRef && !item.resolved;
    if (subject && item.topic !== subject) return false;
    const record = byRef.get(item.ref);
    return (
      (filter === "all" || item.resolved === (filter === "resolved")) &&
      [
        item.ref,
        record?.service,
        record && caseName(record, t, data.site),
        ...(topics[item.topic] || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  });
  return (
    <div className="desk-card">
      <div className="desk-between">
        <h2>
          {caseRef
            ? t("खुली शिकायतें", "Open complaints")
            : t("शिकायतें", "Complaints")}{" "}
          · {tickets.length}
        </h2>
      </div>
      {!caseRef && (
        <div className="ticketFilters">
          <input
            type="search"
            placeholder={t("आवेदन संख्या या सेवा खोजें", "Find reference or service")}
            aria-label={t("शिकायत खोजें", "Search complaints")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label={t("शिकायत का विषय", "Complaint topic")}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option value="">{t("सभी विषय", "All topics")}</option>
            {Object.entries(topics).map(([id, label]) => (
              <option key={id} value={id}>
                {t(...label)}
              </option>
            ))}
          </select>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label={t("शिकायत की स्थिति", "Complaint status")}
          >
            <option value="open">{t("खुली", "Open")}</option>
            <option value="resolved">{t("सुलझी", "Resolved")}</option>
            <option value="all">{t("सभी", "All")}</option>
          </select>
        </div>
      )}
      {tickets.map((ticket) => {
        const { ref, topic, resolved } = ticket;
        const item = byRef.get(ref);
        const label = topics[topic] ? t(...topics[topic]) : topic;
        return (
          <div className="desk-line" key={ref + topic}>
            <div>
              <strong>{label}</strong>{" "}
              {!caseRef && (
                <>
                  {" "}
                  ·{" "}
                  <button className="desk-link" onClick={() => open(ref)}>
                    #{ref}
                    <ChevronRight />
                  </button>
                  {item && (
                    <small>
                      {caseName(item, t, data.site)} · {caseStage(item, t)} ·{" "}
                      {t(...payments[item.payment])}
                    </small>
                  )}
                </>
              )}
            </div>
            {resolved ? (
              <span className="desk-pill is-paid">{t("सुलझी", "Resolved")}</span>
            ) : (
              <button
                className="desk-positive"
                onClick={() =>
                  ask({
                    action: "resolve",
                    payload: { ref, topic },
                    title: t("शिकायत सुलझ गई?", "Resolve complaint?"),
                    message:
                      "#" +
                      ref +
                      " · " +
                      label +
                      " — " +
                      t(
                        "इस विषय पर सहायता देने के बाद पुष्टि करें।",
                        "Confirm you have addressed this issue.",
                      ),
                  })
                }
              >
                <Check />
                {t("सुलझी दर्ज करें", "Mark resolved")}
              </button>
            )}
          </div>
        );
      })}
      {!tickets.length && (
        <div className="desk-empty">
          <CircleCheck />
          {t("इस सूची में कोई शिकायत नहीं है।", "No complaints in this view.")}
        </div>
      )}
    </div>
  );
}

function Reports(props: Workspace) {
  const { data, t, today, open } = props;
  const [date, setDate] = useState(today);
  const isToday = date === today;
  const financial = data.role !== "operator";
  const created = data.cases.filter((c) => day(c.created) === date);
  const deliveries = data.cases.filter((c) =>
    c.events.some((ev) => ev.action === "delivered" && day(ev.at) === date),
  );
  const entries = data.cases
    .flatMap((c) => [
      ...(c.paidAt && day(c.paidAt) === date
        ? [{ item: c, amount: c.amount, at: c.paidAt }]
        : []),
      ...(c.refundedAt && day(c.refundedAt) === date
        ? [{ item: c, amount: -c.amount, at: c.refundedAt }]
        : []),
    ])
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  function total(method: Method) {
    if (isToday) return data.today[method];
    return entries.reduce(
      (sum, row) => sum + (row.item.method === method ? row.amount : 0),
      0,
    );
  }
  const cash = total("cash");
  const upi = total("upi");
  return (
    <div className="desk-stack">
      <div className="desk-card">
        <div className="desk-between">
          <h2>{t("दैनिक रिपोर्ट", "Daily report")}</h2>
          <label className="desk-date">
            {t("तारीख", "Date")} (IST)
            <input
              type="date"
              required
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value || today)}
            />
          </label>
        </div>
        {!financial && (
          <p className="desk-help">
            {t(
              "रिपोर्ट में केवल आपको दिखने वाले अनुरोध हैं।",
              "This report covers requests visible to you.",
            )}
          </p>
        )}
        <div className="desk-metrics">
          <span>
            {t("नए अनुरोध", "Requests created")}
            <strong>{created.length}</strong>
          </span>
          <span>
            {t("मुलाकातें तय", "Visits scheduled")}
            <strong>{data.cases.filter((c) => isVisit(c, date)).length}</strong>
          </span>
          <span>
            {t("दस्तावेज़ सौंपे", "Delivered")}
            <strong>{deliveries.length}</strong>
          </span>
        </div>
        {created.length > 0 && (
          <div className="desk-breakdown">
            {Array.from(new Set(created.map((c) => c.service))).map((id) => (
              <span key={id}>
                {serviceName(id, t, data.site)}{" "}
                <strong>
                  {created.filter((c) => c.service === id).length}
                </strong>
              </span>
            ))}
          </div>
        )}
      </div>
      {financial && (
        <>
          <div className="desk-card">
            <div className="desk-between">
              <h2>{t("हिसाब", "Collections")}</h2>
              {isToday && (
                <span
                  className={
                    "desk-pill " + (data.closed ? "is-delivered" : "is-review")
                  }
                >
                  {data.closed
                    ? t("हिसाब बंद", "Shift closed")
                    : t("हिसाब खुला", "Shift open")}
                </span>
              )}
            </div>
            <p className="desk-help">
              {t("वापस की गई राशि घटाकर।", "Net of refunds.")}
            </p>
            <div className="desk-metrics">
              <span>
                {t("नकद", "Cash")}
                <strong>{money(cash)}</strong>
              </span>
              <span>
                UPI<strong>{money(upi)}</strong>
              </span>
              <span>
                {t("कुल", "Total")}
                <strong>{money(cash + upi)}</strong>
              </span>
            </div>
            {entries.map(({ item, amount, at }) => (
              <div className="desk-line" key={item.ref + at + amount}>
                <div>
                  <button className="desk-link" onClick={() => open(item.ref)}>
                    {item.receipt} · #{item.ref}
                    <ChevronRight />
                  </button>
                  <small>
                    {when(at, t)} IST · {methodName(item.method, t)}
                  </small>
                </div>
                <strong className={amount < 0 ? "desk-warn" : ""}>
                  {amount < 0 && t("वापसी · ", "Refund · ")}
                  {money(amount)}
                </strong>
              </div>
            ))}
            {!entries.length && (
              <p className="desk-help">
                {t(
                  "इस तारीख पर कोई लेनदेन नहीं है।",
                  "No transactions on this date.",
                )}
              </p>
            )}
          </div>
          {isToday && !data.closed && <Shift {...props} />}
        </>
      )}
    </div>
  );
}

function Shift({ data, t, ask, today }: Workspace) {
  const [cash, setCash] = useState("");
  const [upi, setUpi] = useState("");
  const complete = cash !== "" && upi !== "";
  const matches =
    complete &&
    Number(cash) === data.today.cash &&
    Number(upi) === data.today.upi;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!matches) return;
    ask({
      action: "close",
      payload: { cash: Number(cash), upi: Number(upi) },
      danger: true,
      title: t("आज का हिसाब बंद करें?", "Close today’s shift?"),
      message:
        when(today, t, false) +
        " · " +
        money(Number(cash) + Number(upi)) +
        " — " +
        t(
          "आज नए भुगतान या राशि वापसी दर्ज नहीं कर पाएँगे।",
          "This prevents further payments or refunds from being recorded today.",
        ),
    });
  }
  return (
    <form className="desk-card desk-stack" onSubmit={submit}>
      <h3>{t("आज का मिलान", "Reconcile today’s shift")}</h3>
      <p>
        {t(
          "नकद गिनें और बैंक में UPI मिलाएँ। दोनों में से लौटाई गई राशि घटाकर लिखें।",
          "Count cash and check UPI credits in the bank. Enter each total after refunds.",
        )}
      </p>
      <div className="desk-pair">
        <label>
          {t("नकद", "Cash")} (₹)
          <input
            type="number"
            step="1"
            required
            value={cash}
            onChange={(e) => setCash(e.target.value)}
          />
        </label>
        <label>
          UPI (₹)
          <input
            type="number"
            step="1"
            required
            value={upi}
            onChange={(e) => setUpi(e.target.value)}
          />
        </label>
      </div>
      {complete && !matches && (
        <small className="desk-warn" role="alert">
          {t(
            "राशियों का मिलान नहीं हुआ। रसीदें दोबारा जाँचें।",
            "Amounts do not match. Recheck the receipts.",
          )}
        </small>
      )}
      <div>
        <button className="desk-primary" disabled={!matches}>
          <ShieldCheck />
          {t("हिसाब बंद करें", "Close shift")}
        </button>
      </div>
    </form>
  );
}

function Team({ data, t, ask }: Workspace) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Exclude<StaffRole, "owner">>("operator");
  const address = email.trim().toLowerCase();
  const current = data.staff.find((m) => m.email === address);
  const input = useRef<HTMLInputElement>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!address || current?.role === "owner" || address === data.email) return;
    ask({
      action: "member",
      payload: { email: address, role },
      danger: role === "disabled",
      title: t("टीम की अनुमति बदलें?", "Change team access?"),
      message: address + " → " + t(...roles[role]),
    });
  }
  return (
    <div className="desk-settings">
      <div className="desk-card">
        <h2>{t("केंद्र की टीम", "Centre team")}</h2>
        {data.staff.map((m) => (
          <div key={m.email} className="desk-line">
            <div>
              <strong>{m.email}</strong>
              <small>{t(...roles[m.role])}</small>
            </div>
            {m.role !== "owner" && (
              <button
                onClick={() => {
                  setEmail(m.email);
                  if (m.role !== "owner") setRole(m.role);
                  input.current?.focus();
                }}
              >
                {t("बदलें", "Edit")}
              </button>
            )}
          </div>
        ))}
      </div>
      <form className="desk-card desk-stack" onSubmit={submit}>
        <h3>{t("कर्मचारी की भूमिका", "Staff access")}</h3>
        <p>
          {t(
            "कर्मचारी के मौजूदा सत्यापित खाते का ईमेल दर्ज करें। टीम से हटाने से पहले उसके अनुरोध दूसरे कर्मचारी को सौंप दें।",
            "Use an existing verified sign-in email. Reassign open work before disabling someone’s access.",
          )}
        </p>
        <label>
          {t("ईमेल", "Email")}
          <input
            ref={input}
            required
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          {t("भूमिका", "Role")}
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
          >
            {(["operator", "cashier", "disabled"] as const).map((r) => (
              <option key={r} value={r}>
                {t(...roles[r])}
              </option>
            ))}
          </select>
        </label>
        {current?.role === "owner" && (
          <small className="desk-warn">
            {t(
              "संचालक की भूमिका नहीं बदली जा सकती।",
              "The owner’s role is fixed.",
            )}
          </small>
        )}
        <div>
          <button
            className="desk-primary"
            disabled={
              !address ||
              current?.role === "owner" ||
              role === current?.role ||
              (!current && role === "disabled")
            }
          >
            <ShieldCheck />
            {t("भूमिका सहेजें", "Save role")}
          </button>
        </div>
      </form>
    </div>
  );
}

function Guides({ data, t, today, ask }: Workspace) {
  const [id, choose] = useState("income");
  const editor = useRef<HTMLTextAreaElement>(null);
  const g = data.guidance.find((row) => row.service === id);
  const canPause =
    ["income", "pan", "domicile", "caste"].includes(id) ||
    !!catalog(data.site).find((s) => s.id === id)?.form?.enabled;
  function checkNotice(field: HTMLTextAreaElement) {
    field.setCustomValidity(
      field.value.trim() ? "" : t("सूचना लिखें।", "Enter a notice."),
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const paused = form.has("paused");
    const expires = String(form.get("expires"));
    const message =
      serviceName(id, t, data.site) + " · " + when(expires, t, false);
    const operation = paused
      ? t("नए अनुरोध बंद रहेंगे।", "New requests will be paused.")
      : t("नए अनुरोध लिए जाएँगे।", "New requests will be accepted.");
    ask({
      action: "guide",
      title: t("सूचना प्रकाशित करें?", "Publish notice?"),
      payload: {
        service: id,
        hi: String(form.get("hi")).trim(),
        en: String(form.get("en")).trim(),
        expires,
        paused: paused ? 1 : 0,
      },
      message: canPause ? message + " · " + operation : message,
    });
  }
  return (
    <div className="desk-settings">
      <form className="desk-card desk-stack" onSubmit={submit}>
        <h2>{t("सेवा की सूचना", "Service notice")}</h2>
        <label>
          {t("सेवा", "Service")}
          <select value={id} onChange={(e) => choose(e.target.value)}>
            {catalog(data.site).map((s) => (
              <option value={s.id} key={s.id}>
                {t(s.hi, s.en)}
              </option>
            ))}
          </select>
        </label>
        <p>
          {t(
            "केवल सत्यापित सार्वजनिक सूचना लिखें। व्यक्तिगत विवरण न डालें।",
            "Publish verified public information only. Never include personal details.",
          )}
        </p>
        <div className="desk-stack" key={id + JSON.stringify(g)}>
          <label lang="hi">
            हिन्दी
            <textarea
              ref={editor}
              name="hi"
              required
              maxLength={400}
              rows={3}
              onInput={(e) => checkNotice(e.currentTarget)}
              defaultValue={g?.hi}
            />
          </label>
          <label lang="en">
            English
            <textarea
              name="en"
              required
              maxLength={400}
              rows={3}
              onInput={(e) => checkNotice(e.currentTarget)}
              defaultValue={g?.en}
            />
          </label>
          <label>
            {t("अंतिम तारीख", "Notice expiry")}
            <input
              name="expires"
              type="date"
              min={today}
              required
              defaultValue={g?.expires}
            />
          </label>
          {canPause && (
            <label className="desk-check">
              <input type="checkbox" name="paused" defaultChecked={g?.paused} />
              {t(
                "अगले बदलाव तक नए अनुरोध बंद करें",
                "Pause new intake until manually reopened",
              )}
            </label>
          )}
        </div>
        <div>
          <button className="desk-primary">
            <Check />
            {t("प्रकाशित करें", "Publish")}
          </button>
        </div>
      </form>
      <div className="desk-card">
        <h3>{t("सेवा सूचनाएँ", "Service notices")}</h3>
        {!data.guidance.length && (
          <p className="desk-help">
            {t("अभी कोई सूचना नहीं है।", "No notices yet.")}
          </p>
        )}
        {data.guidance.map((notice) => (
          <div key={notice.service} className="desk-line">
            <div>
              <strong>{serviceName(notice.service, t, data.site)}</strong>
              <small>
                {notice.expires < today
                  ? t("समाप्त ", "Expired ")
                  : t("अंतिम तारीख ", "Valid through ")}
                {when(notice.expires, t, false)}
              </small>
              {notice.paused && (
                <small className="desk-warn">
                  {t("नए अनुरोध बंद हैं", "Intake paused")}
                </small>
              )}
            </div>
            <button
              onClick={() => {
                choose(notice.service);
                requestAnimationFrame(() => editor.current?.focus());
              }}
            >
              {t("बदलें", "Edit")}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Rates({ data, t, today, ask }: Workspace) {
  const choices = catalog(data.site);
  const [query, search] = useState("");
  const [service, setService] = useState(choices[0].id);
  const current = data.rates.find((r) => r.service === service);
  const amountField = useRef<HTMLInputElement>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = Number(form.get("amount"));
    const until = String(form.get("until"));
    ask({
      action: "rate",
      payload: { service, amount, until },
      title: t("शुल्क की पुष्टि करें", "Confirm fee"),
      message:
        serviceName(service, t, data.site) +
        " · " +
        money(amount) +
        " · " +
        t("अंतिम तारीख ", "Valid through ") +
        when(until, t, false),
    });
  }
  return (
    <div className="desk-settings rateEditor">
      <div className="desk-card">
        <h2>{t("केंद्र शुल्क", "Centre fees")}</h2>
        <input
          type="search"
          placeholder={t("सेवा खोजें", "Find service")}
          aria-label={t("सेवा खोजें", "Find service")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {choices
          .filter((s) =>
            (s.hi + " " + s.en + " " + s.aliases)
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
          )
          .map((s) => {
            const rate = data.rates.find((r) => r.service === s.id);
            const expired = rate && rate.until < today;
            return (
              <div key={s.id} className="desk-line">
                <div>
                  <strong>{t(s.hi, s.en)}</strong>
                  <small className={expired ? "desk-warn" : ""}>
                    {rate
                      ? money(rate.amount) +
                        " · " +
                        (expired
                          ? t("समाप्त ", "Expired ")
                          : t("अंतिम तारीख ", "Valid through ")) +
                        when(rate.until, t, false)
                      : t("शुल्क तय नहीं", "No fee set")}
                  </small>
                </div>
                <button
                  onClick={() => {
                    setService(s.id);
                    requestAnimationFrame(() => amountField.current?.focus());
                  }}
                >
                  {t("बदलें", "Edit")}
                </button>
              </div>
            );
          })}
      </div>
      <form className="desk-card desk-stack" onSubmit={submit}>
        <h3>{t("शुल्क तय करें", "Set fee")}</h3>
        <p>
          {t(
            "केवल अधिकृत शुल्क दर्ज करें। बदलाव नए अनुरोधों पर लागू होगा। तारीख बीतने पर ऑनलाइन कोई राशि नहीं ली जाएगी।",
            "Enter approved fees only. Changes apply to new requests. After expiry no amount will be collected online.",
          )}
        </p>
        <label>
          {t("सेवा", "Service")}
          <select value={service} onChange={(e) => setService(e.target.value)}>
            {choices.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.hi, s.en)}
              </option>
            ))}
          </select>
        </label>
        <div
          className="desk-stack"
          key={service + "/" + current?.amount + "/" + current?.until}
        >
          <label>
            {t("राशि", "Amount")} (₹)
            <input
              ref={amountField}
              type="number"
              name="amount"
              min="0"
              max="100000"
              step="1"
              required
              inputMode="numeric"
              defaultValue={current?.amount ?? ""}
            />
          </label>
          <label>
            {t("अंतिम तारीख", "Valid through")}
            <input
              type="date"
              name="until"
              min={today}
              required
              defaultValue={
                current && current.until >= today ? current.until : ""
              }
            />
          </label>
        </div>
        <div>
          <button className="desk-primary">
            <Check />
            {t("शुल्क सहेजें", "Save fee")}
          </button>
        </div>
      </form>
    </div>
  );
}
