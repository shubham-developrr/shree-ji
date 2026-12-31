import { useEffect, useState } from "react";
import { Bell, CalendarDays } from "lucide-react";
import { calendar, visitTime } from "./calendar";
import "./alerts.css";

type Props = {
  request: string;
  code: string;
  slot?: string;
  closed?: boolean;
  t: (h: string, e: string) => string;
  api: (a: string, p: any) => Promise<any>;
};
export default function Alerts({ request, code, slot, closed, t, api }: Props) {
  const [state, set] = useState<
    "checking" | "off" | "on" | "unsupported" | "denied" | "error"
  >("checking");
  const [pending, busy] = useState(false);
  const [message, note] = useState("");
  const [key, saveKey] = useState("");
  const lang = t("hi", "en");
  const future = !closed && slot && visitTime(slot) > Date.now();
  const settings = (mode: string, sub: PushSubscription) =>
    api("alerts", {
      ref: request,
      code,
      mode,
      lang,
      subscription: sub.toJSON(),
    });
  useEffect(() => {
    let alive = true;
    async function check() {
      if (closed) return "off";
      if (!(
        "serviceWorker" in navigator &&
        "Notification" in window &&
        "PushManager" in window &&
        window.isSecureContext
      ))
        return "unsupported";
      if (Notification.permission === "denied") return "denied";
      const { key } = await api("pushKey", {});
      if (!key) return "unsupported";
      if (alive) saveKey(key);
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      return sub && (await settings("check", sub)).enabled ? "on" : "off";
    }
    check()
      .then((v) => {
        if (alive) set(v);
      })
      .catch(() => {
        if (alive) set("error");
      });
    return () => {
      alive = false;
    };
  }, [request, code, api, closed]);
  async function change() {
    busy(true);
    note("");
    try {
      const enabling = state !== "on";
      if (enabling && (await Notification.requestPermission()) !== "granted") {
        if (Notification.permission === "denied") set("denied");
        else
          note(
            t(
              "अनुमति नहीं मिली। सूचनाएँ बंद हैं।",
              "No permission granted. Alerts are off.",
            ),
          );
        return;
      }
      await navigator.serviceWorker.register("/alerts.js", { scope: "/" });
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub && enabling)
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
      if (!sub) {
        set("off");
        return;
      }
      const { enabled } = await settings(enabling ? "on" : "off", sub);
      set(enabled ? "on" : "off");
      note(
        enabled
          ? t("इस आवेदन की सूचनाएँ चालू हैं।", "Alerts enabled for this request.")
          : t("इस आवेदन की सूचनाएँ बंद हैं।", "Alerts disabled for this request."),
      );
    } catch (e) {
      note(
        e instanceof Error && "code" in e
          ? e.message
          : t(
              "सेटिंग नहीं बदली। ब्राउज़र की अनुमति जाँचें और फिर कोशिश करें।",
              "Settings unchanged. Check browser permissions and retry.",
            ),
      );
    } finally {
      busy(false);
    }
  }
  function download() {
    if (!slot || !(visitTime(slot) > Date.now())) return;
    const url = URL.createObjectURL(
      new Blob([calendar(slot, lang === "en")], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Shreeji-visit.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  if (closed) return null;
  return (
    <aside className="citizen-alerts no-print">
      <strong>
        <Bell size={18} />
        {t("मेरी सूचनाएँ", "My notifications")}
      </strong>
      {state === "unsupported" || state === "denied" || state === "error" ? (
        <p>
          {state === "denied"
            ? t(
                "सूचनाएँ अवरुद्ध हैं। ब्राउज़र की सेटिंग में अनुमति दें और पेज फिर खोलें।",
                "Notifications blocked. Allow them in browser settings and reopen this page.",
              )
            : t(
                "इस समय ब्राउज़र सूचनाएँ उपलब्ध नहीं हैं। स्थिति पेज पर अपडेट देखें। iPhone पर साइट होम स्क्रीन में जोड़कर वहाँ से खोलें।",
                "Browser notifications unavailable. Check tracking for updates. On iPhone, add this site to the Home Screen and open it there.",
              )}
        </p>
      ) : (
        <>
          <p>
            {t(
              "आवेदन, ज़रूरी कागज़ात और मुलाकात के अपडेट इस डिवाइस पर पाएँ। केवल अपने निजी फ़ोन या कंप्यूटर पर चालू करें।",
              "Get application, document and visit updates on this device. Enable only on a personal phone or computer.",
            )}
          </p>
          <button
            type="button"
            disabled={pending || state === "checking"}
            onClick={change}
          >
            {pending || state === "checking"
              ? "…"
              : state === "on"
                ? t("सूचनाएँ बंद करें", "Turn off alerts")
                : t("सूचनाएँ चालू करें", "Enable alerts")}
          </button>
          <small>
            {t(
              "इस डिवाइस का सूचना पता सुरक्षित रूप से 90 दिन तक रखा जाता है। आवेदन बंद होने पर सूचनाएँ रुकती हैं। स्थिति पेज से बंद करें। 2 घंटे पहले की सूचना देर से आ सकती है या छूट सकती है।",
              "The device subscription is encrypted for up to 90 days. Alerts stop at closure. Turn off in tracking on this device. Two-hour reminders can be late or missed.",
            )}
          </small>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {future && (
        <>
          <button type="button" onClick={download}>
            <CalendarDays size={17} />
            {t("कैलेंडर में जोड़ें", "Add to calendar")}
          </button>
          <small>
            {t(
              "फ़ाइल खोलकर सेव करें। समय बदलने या रद्द होने पर पुरानी प्रविष्टि हटाएँ। फ़ोन की कैलेंडर सेटिंग जाँचें।",
              "Open and save the file. Remove old entries after changes or cancellation. Check your calendar’s reminder settings.",
            )}
          </small>
        </>
      )}
    </aside>
  );
}
