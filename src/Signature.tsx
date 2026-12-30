import { useEffect, useState, useRef } from "react";
type T = (h: string, e: string) => string;
const states = {
  trusted: [
    "हस्ताक्षर और प्रमाणपत्र सत्यापित",
    "Signature and certificate verified",
  ],
  unsigned: ["डिजिटल हस्ताक्षर नहीं मिला", "No embedded signature found"],
  invalid: ["हस्ताक्षर मेल नहीं खाता", "Signature mismatch"],
  revoked: ["प्रमाणपत्र रद्द है", "Certificate revoked"],
  revision: ["हस्ताक्षर के बाद बदलाव", "Changes after signing"],
  expired: ["प्रमाणपत्र अभी मान्य नहीं है", "Certificate outside validity period"],
  untrusted: [
    "प्रमाणपत्र का भरोसा स्थापित नहीं हुआ",
    "Certificate trust not established",
  ],
  evidence: ["निरस्तीकरण की पुष्टि बाकी", "Revocation evidence incomplete"],
  unsupported: ["पूरी जाँच नहीं हो सकी", "Check inconclusive"],
  failed: ["जाँच उपलब्ध नहीं है", "Check unavailable"],
} as const;
type Item = {
  state: keyof typeof states;
  signer?: string;
  organisation?: string;
  issuer?: string;
  algorithm?: string;
  fingerprint?: string;
  validUntil?: string;
  whole?: boolean;
  intact?: boolean;
};
type Report = { state: Item["state"]; checkedAt?: string; signatures: Item[] };
// A case may have five original documents. Avoid starting all workers together.
let queue = Promise.resolve();
export function Signature({
  id,
  index,
  expires,
  t,
  api,
}: {
  id: string;
  index: number;
  expires: string;
  t: T;
  api: (action: string, data: any) => Promise<any>;
}) {
  const [report, set] = useState<Report | null>(null),
    [round, retry] = useState(0);
  const send = useRef(api);
  send.current = api;
  useEffect(() => {
    let current = true;
    const end = Date.parse(expires);
    const clear = () => {
      current = false;
      set(null);
    };
    const hidden = () => {
      if (document.hidden) clear();
      else if (Date.now() < end) retry((v) => v + 1);
    };
    document.addEventListener("visibilitychange", hidden);
    const timer = setTimeout(clear, Math.max(0, end - Date.now()));
    set(null);
    queue = queue.then(async () => {
      if (!current || document.hidden || Date.now() >= end) return;
      try {
        const data = await send.current("verifyPdf", { ref: id, index });
        if (current && Date.now() < end) set(data);
      } catch {
        if (current) set({ state: "failed", signatures: [] });
      }
    });
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", hidden);
      clearTimeout(timer);
    };
  }, [id, index, expires, round]);
  if (Date.now() >= Date.parse(expires)) return null;
  const state = report?.state;
  const note =
    state === "trusted"
      ? t(
          "विभाग और हस्ताक्षरकर्ता का मिलान करें।",
          "Match the signer to the expected department.",
        )
      : state === "unsigned"
        ? t(
            "मुहर या स्कैन से प्रामाणिकता सिद्ध नहीं होती।",
            "A stamp or scan alone does not establish authenticity.",
          )
        : state === "invalid" || state === "revoked"
          ? t(
              "इस प्रति पर भरोसा न करें। जारीकर्ता से जाँचें।",
              "Do not rely on this copy. Contact the issuer.",
            )
          : state === "revision"
            ? t(
                "कम से कम एक हस्ताक्षर केवल पुराने संस्करण पर है। नई प्रति जाँचें।",
                "A signature covers an earlier revision. Review subsequent changes.",
              )
            : t(
                "जारीकर्ता के आधिकारिक पोर्टल से पुष्टि करें।",
                "Confirm with the issuer’s official portal.",
              );
  return (
    <section className="signatureReport" aria-live="polite" data-state={state}>
      <strong>{t("डिजिटल हस्ताक्षर", "Digital signature")}</strong>
      {!report ? (
        <span>
          {t("मूल PDF की जाँच हो रही है…", "Checking the original PDF…")}
        </span>
      ) : (
        <>
          <b>{t(states[report.state][0], states[report.state][1])}</b>
          <small>{note}</small>
          {report.signatures.map((s, i) => (
            <details key={i}>
              <summary>
                {i + 1}. <bdi>{s.signer || t("हस्ताक्षर", "Signature")}</bdi> ·{" "}
                {t(states[s.state][0], states[s.state][1])}
              </summary>
              {s.fingerprint && (
                <div>
                  <p>
                    {t("संगठन", "Organisation")} ·{" "}
                    <bdi>{s.organisation || "—"}</bdi>
                  </p>
                  <p>
                    {t("प्रमाणपत्र जारीकर्ता", "Certificate issuer")} ·{" "}
                    <bdi>{s.issuer || "—"}</bdi>
                  </p>
                  <p>
                    {t("मान्य अवधि का अंत", "Valid until")} · {s.validUntil} UTC
                  </p>
                  <p>
                    {t("हस्ताक्षर मेल खाता है", "Signature matches")} ·{" "}
                    {s.intact ? t("हाँ", "Yes") : t("नहीं", "No")} ({s.algorithm})
                  </p>
                  <p>
                    {t("पूरी PDF शामिल", "Entire PDF covered")} ·{" "}
                    {s.whole ? t("हाँ", "Yes") : t("नहीं", "No")}
                  </p>
                  <small>
                    {t("प्रमाणपत्र का SHA-256", "Certificate SHA-256")} ·{" "}
                    <bdi>{s.fingerprint}</bdi>
                  </small>
                </div>
              )}
            </details>
          ))}
          {report.checkedAt && (
            <small>
              {t("जाँच", "Checked")} ·{" "}
              {new Date(report.checkedAt).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST
            </small>
          )}
          <button type="button" onClick={() => retry((n) => n + 1)}>
            {t("फिर जाँचें", "Check again")}
          </button>
        </>
      )}
    </section>
  );
}
