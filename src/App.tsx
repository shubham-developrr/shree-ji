import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import {
  MapPin,
  Clock3,
  Phone,
  Search,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  FileBadge,
  Files,
  House,
  IdCard,
  CalendarCheck,
  Vote,
  Fingerprint,
  BookOpen,
  Car,
  Receipt,
  Tractor,
  HandCoins,
  Landmark,
  HeartPulse,
  PiggyBank,
  Wallet,
  Smartphone,
  Zap,
  Droplet,
  Flame,
  Tv,
  Wifi,
  Train,
  Bus,
  Plane,
  Menu,
  X,
  LockKeyhole,
  Printer,
  Headphones,
  Info,
  UserRound,
  Contrast,
} from "lucide-react";
import { services } from "./catalog";
import { request, centre, local, login, verify, endSession } from "./api";
const Staff = lazy(() => import("./Staff")),
  Request = lazy(() => import("./Request")),
  Tracking = lazy(() => import("./Tracking"));
const icons = [
  FileBadge,
  Files,
  House,
  IdCard,
  CalendarCheck,
  CalendarCheck,
  Vote,
  Fingerprint,
  BookOpen,
  Car,
  Receipt,
  Tractor,
  HandCoins,
  Wallet,
  Landmark,
  HeartPulse,
  PiggyBank,
  HandCoins,
  Smartphone,
  Zap,
  Droplet,
  Flame,
  Smartphone,
  Tv,
  Wifi,
  Train,
  Bus,
  Plane,
];
const groups = [
  ["प्रमाण पत्र", "Certificates"],
  ["पहचान और सरकारी सेवाएँ", "ID and government"],
  ["सरकारी योजनाएँ", "Schemes"],
  ["बैंकिंग और बीमा", "Banking and insurance"],
  ["बिल और रिचार्ज", "Bills and recharge"],
  ["यात्रा", "Travel"],
];
const missing = !centre.phone || !centre.address || !centre.hours;
type Rate = { service: string; amount: number; until: string };
export default function App({ english = false }: { english?: boolean }) {
  const [en, L] = useState(english),
    [page, P] = useState("home"),
    [group, G] = useState(-1),
    [q, Q] = useState(""),
    [large, F] = useState(100),
    [dark, D] = useState(false),
    [menu, M] = useState(false),
    [signed, A] = useState(false),
    [factor, K] = useState({ id: "", qr: "" }),
    [error, E] = useState(""),
    [rates, R] = useState<Rate[]>([]),
    [guides, H] = useState<any[]>([]),
    [offline, O] = useState(false),
    [busy, B] = useState(false);
  const t = useCallback(
    (hi: string, english: string) => (en ? english : hi),
    [en],
  );
  const api = useCallback((a: string, p?: any) => request(t, a, p), [t]);
  const go = (s: string) => {
    if (s === "services") {
      Q("");
      G(-1);
    }
    location.hash = s;
    M(false);
  };
  const logout = () => {
    endSession();
    K({ id: "", qr: "" });
    A(false);
    go("home");
  };
  useEffect(() => {
    const change = () => {
      P(location.hash.slice(1) || "home");
      M(false);
      E("");
      window.scrollTo(0, 0);
      document.getElementById("main")?.focus({ preventScroll: true });
    };
    change();
    window.addEventListener("hashchange", change);
    L(
      location.pathname === "/en/" ||
        (location.pathname !== "/hi/" && localStorage.getItem("lang") === "en"),
    );
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "hi";
    document.documentElement.style.fontSize = large + "%";
    document.documentElement.classList.toggle("contrast", dark);
  }, [large, dark, en]);
  useEffect(() => {
    let alive = true;
    api("config")
      .then((x) => {
        if (alive) {
          R(x.rates);
          H(x.guidance || []);
          O(false);
        }
      })
      .catch(() => alive && O(true));
    return () => {
      alive = false;
    };
  }, [api, page]);
  useEffect(() => {
    if (!signed && page !== "track") return;
    let timer: number;
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(
        () => {
          endSession();
          location.replace(location.pathname);
          location.reload();
        },
        signed ? 900000 : 180000,
      );
    };
    reset();
    window.addEventListener("keydown", reset);
    window.addEventListener("pointerdown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", reset);
      window.removeEventListener("pointerdown", reset);
    };
  }, [signed, page]);
  const home = page === "home",
    walkin = page.startsWith("walk-") && signed;
  const service = services.find(
    (s) => s.id === (walkin ? page.slice(5) : page),
  );
  const guide = guides.find((g) => g.service === service?.id);
  const list = services
    .filter((s) => group < 0 || s.group === group)
    .filter((s) =>
      q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((k) =>
          (s.hi + " " + s.en + " " + s.aliases).toLowerCase().includes(k),
        ),
    );
  const nav = [
    ["home", t("मुखपृष्ठ", "Home")],
    ["services", t("सभी सेवाएँ", "All services")],
    ["fees", t("शुल्क और दस्तावेज़", "Fees and documents")],
    ["track", t("आवेदन की स्थिति", "Track request")],
    ["help", t("सहायता", "Help")],
    ["contact", t("संपर्क", "Contact")],
  ];
  const search = (
    <form
      className="finder"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        G(-1);
        location.hash = "services";
        document.getElementById("directory")?.focus();
      }}
    >
      <Search />
      <input
        type="search"
        aria-label={t("सेवा खोजें", "Search for a service")}
        value={q}
        onChange={(e) => Q(e.target.value)}
        placeholder={t(
          "जैसे आय प्रमाण पत्र, पैन कार्ड, पेंशन",
          "Try income certificate, PAN, pension",
        )}
      />
      <button>{t("खोजें", "Search")}</button>
    </form>
  );
  const cards = (ids: string[], counter = false) => (
    <div className="grid">
      {ids.map((id) => {
        const i = services.findIndex((s) => s.id === id),
          s = services[i],
          Icon = icons[i] || Files;
        return (
          <a
            className="tile"
            key={id}
            href={"#" + (counter ? "walk-" : "") + id}
          >
            <span>
              <Icon />
            </span>
            <div>
              <strong>{t(s.hi, s.en)}</strong>
              <small>
                {counter
                  ? t("अनुरोध बनाएँ", "New request")
                  : id === "pan"
                    ? t("नया पैन या सुधार", "New or correction")
                    : i < 4
                      ? t("शुल्क और दस्तावेज़", "Fees and documents")
                      : t("जानकारी देखें", "View guidance")}
              </small>
            </div>
            <ChevronRight />
          </a>
        );
      })}
    </div>
  );
  const reminder = missing && (
    <p className="warning">
      <Info />
      {t(
        "प्रकाशन से पहले केंद्र का पता, समय और फ़ोन नंबर भरें।",
        "Before publishing, replace the centre address, hours and phone placeholders.",
      )}
    </p>
  );
  return (
    <>
      <header>
        <div className="utility">
          <div className="wrap bar">
            <a
              href="#main"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("main")?.focus();
              }}
            >
              {t("मुख्य सामग्री पर जाएँ", "Skip to content")}
            </a>
            <div>
              <button onClick={() => F(Math.max(85, large - 10))}>A−</button>
              <button onClick={() => F(100)}>A</button>
              <button onClick={() => F(Math.min(145, large + 10))}>A+</button>
              <button
                aria-label={t("उच्च कंट्रास्ट", "High contrast")}
                aria-pressed={dark}
                onClick={() => D(!dark)}
              >
                <Contrast />
              </button>
              <button
                className="language"
                onClick={() => {
                  L(!en);
                  localStorage.setItem("lang", en ? "hi" : "en");
                  history.replaceState(
                    null,
                    "",
                    (en ? "/hi/" : "/en/") + location.hash,
                  );
                }}
              >
                {en ? "हिन्दी" : "English"}
              </button>
            </div>
          </div>
        </div>
        <div className="wrap brand">
          <a
            href="#home"
            onClick={() => {
              Q("");
              G(-1);
            }}
          >
            <img src="/mark.svg" alt="" width="64" />
            <div>
              <b>{t("श्रीजी इंटरनेट", "Shreeji Internet")}</b>
              <span>
                {t("जन सेवा केंद्र, वाराणसी", "Jan Seva Kendra, Varanasi")}
              </span>
            </div>
          </a>
          <a href="#contact">
            <MapPin />
            <div>
              <strong>
                {t("वाराणसी, उत्तर प्रदेश", "Varanasi, Uttar Pradesh")}
              </strong>
              <span>
                {t("केंद्र का पता और समय देखें", "Centre address and hours")}
              </span>
            </div>
          </a>
        </div>
        <nav>
          <div className="wrap">
            <button
              className="mobile"
              aria-expanded={menu}
              onClick={() => M(!menu)}
            >
              {menu ? <X /> : <Menu />}
              {t("मेन्यू", "Menu")}
            </button>
            <div className={menu ? "links open" : "links"}>
              {nav.map(([key, label]) => (
                <a
                  key={key}
                  className={
                    (service ? "services" : page) === key ? "current" : ""
                  }
                  href={"#" + key}
                  onClick={() => go(key)}
                >
                  {label}
                </a>
              ))}
            </div>
            <a href="#staff" className="stafflink">
              <UserRound />
              {t("कर्मचारी कक्ष", "Staff desk")}
            </a>
          </div>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {(service || page === "track") && local() && (
          <div className="wrap">
            <p className="warning">
              {t(
                "स्थानीय अभ्यास • केवल काल्पनिक जानकारी डालें।",
                "Local training only. Use fictitious data.",
              )}
            </p>
          </div>
        )}
        {home && (
          <div className="hero">
            <div className="wrap heroInside">
              <div className="searchBox">
                <h1>
                  {t("आपको किस सेवा की ज़रूरत है?", "Which service do you need?")}
                </h1>
                {search}
                {q.trim() ? (
                  <div className="suggest">
                    {list.length
                      ? list.slice(0, 5).map((s) => (
                          <a key={s.id} href={"#" + s.id}>
                            {t(s.hi, s.en)} <ChevronRight />
                          </a>
                        ))
                      : t("सेवा नहीं मिली", "No results")}
                  </div>
                ) : (
                  <p>
                    {t(
                      "हिन्दी, अंग्रेज़ी या रोमन हिन्दी में खोजें।",
                      "Search in Hindi, English or Roman Hindi.",
                    )}
                  </p>
                )}
              </div>
              <aside>
                <h2>
                  <Files />
                  {t("पहले ही आवेदन कर चुके हैं?", "Already applied?")}
                </h2>
                <p>
                  {t(
                    "अनुरोध संख्या और निजी कोड पास रखें।",
                    "Keep your reference and private code handy.",
                  )}
                </p>
                <a href="#track">
                  {t("आवेदन की स्थिति देखें", "Track your request")}
                  <ArrowRight />
                </a>
              </aside>
            </div>
          </div>
        )}
        <div className="wrap content">
          <Suspense
            fallback={<p role="status">{t("कृपया प्रतीक्षा करें…", "Loading…")}</p>}
          >
            {home ? (
              <>
                <div className="sectionTitle">
                  <h2>{t("प्रमुख सेवाएँ", "Popular services")}</h2>
                  <button onClick={() => go("services")}>
                    {t("सभी 28 सेवाएँ देखें", "All 28 services")} <ArrowRight />
                  </button>
                </div>
                {cards([
                  "income",
                  "caste",
                  "domicile",
                  "pan",
                  "birth",
                  "voter",
                ])}
                <div className="warning">
                  <ShieldCheck />
                  <strong>{t("सावधान", "Stay safe")}</strong>
                  {t(
                    "अपना ओटीपी या यूपीआई पिन किसी को न बताएँ। भुगतान के बाद रसीद ज़रूर लें।",
                    "Never share your OTP or UPI PIN. Always collect a receipt.",
                  )}
                </div>
                <div className="sectionTitle">
                  <h2>{t("सेवा श्रेणियाँ", "Browse by category")}</h2>
                </div>
                <div className="categories">
                  {groups.map(([hi, english], i) => (
                    <button
                      key={hi}
                      onClick={() => {
                        G(i);
                        Q("");
                        location.hash = "services";
                      }}
                    >
                      {t(hi, english)} <ChevronRight />
                    </button>
                  ))}
                </div>
              </>
            ) : page === "services" ? (
              <>
                <h1 id="directory" tabIndex={-1}>
                  {t("सभी सेवाएँ", "All services")}
                </h1>
                {search}
                <div className="filters">
                  {[["सभी", "All"], ...groups].map(([hi, english], i) => (
                    <button
                      key={hi}
                      aria-pressed={group === i - 1}
                      onClick={() => G(i - 1)}
                    >
                      {t(hi, english)}
                    </button>
                  ))}
                </div>
                {list.length ? (
                  cards(list.map((s) => s.id))
                ) : (
                  <p>
                    {t(
                      "कोई सेवा नहीं मिली। अलग शब्द आज़माएँ।",
                      "No matching services. Try another search.",
                    )}
                  </p>
                )}
              </>
            ) : service ? (
              <>
                {offline && (
                  <p className="warning">
                    {t(
                      "अनुरोध सुविधा उपलब्ध नहीं है। जानकारी नीचे देखें।",
                      "Intake unavailable. Guidance remains available.",
                    )}
                  </p>
                )}
                {guide &&
                  guide.expires >=
                    new Date(Date.now() + 19800000)
                      .toISOString()
                      .slice(0, 10) &&
                  guide.hi && (
                    <p className="warning">
                      <Info />
                      {t(guide.hi, guide.en)}
                    </p>
                  )}
                <Request
                  paused={guide?.paused}
                  key={page}
                  {...{ service, api, walkin, go, t, centre }}
                  rate={rates.find((r) => r.service === service.id)}
                />
              </>
            ) : page === "track" ? (
              <Tracking {...{ api, t }} />
            ) : page === "walkin" && signed ? (
              <>
                <h1>{t("काउंटर पर नया अनुरोध", "New counter request")}</h1>
                {cards(["income", "caste", "domicile", "pan"], true)}
              </>
            ) : page === "staff" ? (
              <>
                {reminder}
                {signed ? (
                  <Staff {...{ api, t, logout }} walkin={() => go("walkin")} />
                ) : (
                  <section className="sheet">
                    <h1>
                      <LockKeyhole /> {t("कर्मचारी प्रवेश", "Staff sign in")}
                    </h1>
                    {local() ? (
                      <>
                        <p>
                          {t(
                            "स्थानीय अभ्यास • केवल काल्पनिक जानकारी डालें।",
                            "Local training only. Use fictitious data.",
                          )}
                        </p>
                        <button
                          className="primary"
                          onClick={async () => {
                            await verify("", "");
                            A(true);
                          }}
                        >
                          {t("अभ्यास डैशबोर्ड खोलें", "Open training dashboard")}
                        </button>
                      </>
                    ) : (
                      <form
                        key={factor.id}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          B(true);
                          E("");
                          const v = new FormData(e.currentTarget);
                          try {
                            if (factor.id) {
                              await verify(factor.id, String(v.get("code")));
                              A(true);
                            } else
                              K(
                                await login(
                                  String(v.get("email")),
                                  String(v.get("password")),
                                ),
                              );
                          } catch {
                            E(
                              t(
                                "प्रवेश नहीं हुआ। जानकारी जाँचें।",
                                "Sign in failed. Check your details.",
                              ),
                            );
                          } finally {
                            B(false);
                          }
                        }}
                      >
                        {factor.id ? (
                          <>
                            {factor.qr && (
                              <img
                                width="190"
                                src={factor.qr}
                                alt="Authenticator QR"
                              />
                            )}
                            <label>
                              {t("ऑथेंटिकेटर कोड", "Authenticator code")}
                              <input
                                required
                                name="code"
                                inputMode="numeric"
                                pattern="[0-9]{6}"
                              />
                            </label>
                          </>
                        ) : (
                          <>
                            <label>
                              {t("ईमेल", "Email")}
                              <input required name="email" type="email" />
                            </label>
                            <label>
                              {t("पासवर्ड", "Password")}
                              <input required name="password" type="password" />
                            </label>
                          </>
                        )}
                        <button className="primary" disabled={busy}>
                          {t("आगे बढ़ें", "Continue")}
                        </button>
                        {error && <p role="alert">{error}</p>}
                      </form>
                    )}
                  </section>
                )}
              </>
            ) : page === "fees" ? (
              <>
                <h1>{t("शुल्क और दस्तावेज़", "Fees and documents")}</h1>
                <p>
                  {t(
                    "विभागीय शुल्क अलग हो सकता है। भुगतान से पहले कुल राशि की पुष्टि करें। सूची के लिए सेवा चुनें।",
                    "Department charges may be separate. Confirm the total before paying. Choose a service for its checklist.",
                  )}
                </p>
                <div className="priceList">
                  {services.map((s) => {
                    const rate = rates.find((r) => r.service === s.id);
                    return (
                      <a key={s.id} href={"#" + s.id}>
                        <strong>{t(s.hi, s.en)}</strong>
                        <span>
                          {rate
                            ? "₹" + rate.amount + " · " + rate.until
                            : t("शुल्क की पुष्टि करें", "Confirm applicable fee")}
                        </span>
                        <ChevronRight />
                      </a>
                    );
                  })}
                </div>
              </>
            ) : page === "contact" ? (
              <section className="sheet">
                <h1>{t("केंद्र से संपर्क करें", "Contact the centre")}</h1>
                <p>
                  <MapPin />{" "}
                  {centre.address ||
                    t(
                      "[पूरा पता जोड़ें], वाराणसी, उत्तर प्रदेश",
                      "[Add street address], Varanasi, Uttar Pradesh",
                    )}
                </p>
                <p>
                  <Clock3 />{" "}
                  {centre.hours || t("[समय जोड़ें]", "[Add opening hours]")}
                </p>
                <p>
                  <Phone />{" "}
                  {centre.phone ? (
                    <a href={"tel:" + centre.phone}>{centre.phone}</a>
                  ) : (
                    t("[फ़ोन नंबर जोड़ें]", "[Add phone number]")
                  )}
                </p>
                {reminder}
              </section>
            ) : (
              <section className="sheet">
                <h1>
                  <Headphones /> {t("सहायता और गोपनीयता", "Help and privacy")}
                </h1>
                {[
                  [
                    t("अनुरोध कैसे करें?", "How do I apply?"),
                    t(
                      "सेवा चुनें, ज़रूरी कागज़ात देखें और अनुरोध बनाएँ। मूल कागज़ात केंद्र पर लाएँ। अंतिम निर्णय विभाग लेता है।",
                      "Choose a service, check the documents and start a request. Bring originals to the centre. The department makes the decision.",
                    ),
                  ],
                  [
                    t("निजी कोड खो गया?", "Lost your code?"),
                    t(
                      "पहचान के साथ केंद्र पर आकर नया कोड लें।",
                      "Visit the centre with identification to replace your code.",
                    ),
                  ],
                  [
                    t("भुगतान या शिकायत", "Payment or complaint"),
                    t(
                      "दोबारा भुगतान न करें। स्थिति पेज से शिकायत करें। रसीद सहित केंद्र पर रिफंड का अनुरोध करें। विभागीय नियम लागू होंगे।",
                      "Do not pay twice. Open a ticket from tracking. Take your receipt to the centre for refund review under the applicable rules.",
                    ),
                  ],
                  [
                    t("आपकी गोपनीयता", "Your privacy"),
                    t(
                      "सेवा, क्षेत्र, मुलाकात, भुगतान और स्थिति का सीमित रिकॉर्ड रखा जाता है। यहाँ पहचान पत्र अपलोड न करें। सुधार या रिकॉर्ड हटाने के लिए केंद्र से संपर्क करें।",
                      "We retain limited service, area, visit, payment and status records. Do not upload IDs. Contact the centre for correction or deletion requests.",
                    ),
                  ],
                ].map(([label, body]) => (
                  <details key={label}>
                    <summary>{label}</summary>
                    <p>{body}</p>
                  </details>
                ))}
                <a href="#track">
                  {t("स्थिति और शिकायत", "Tracking and complaints")}
                </a>
              </section>
            )}
          </Suspense>
        </div>
      </main>
      <footer>
        <div className="wrap">
          <strong>
            {t(
              "श्रीजी इंटरनेट • जन सेवा केंद्र, वाराणसी",
              "Shreeji Internet • Jan Seva Kendra, Varanasi",
            )}
          </strong>
          <p>
            {t(
              "यह पोर्टल श्रीजी इंटरनेट चलाता है। आवेदन पर अंतिम निर्णय संबंधित विभाग लेता है।",
              "Operated by Shreeji Internet. Decisions rest with the relevant department.",
            )}
          </p>
          <a href="#help">
            {t("गोपनीयता और शिकायत", "Privacy and complaints")}
          </a>{" "}
          · <a href="#contact">{t("संपर्क", "Contact")}</a>
        </div>
      </footer>
    </>
  );
}
