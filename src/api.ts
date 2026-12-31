const env = import.meta.env;
export const centre = {
  address: env.PUBLIC_ADDRESS || "",
  phone: env.PUBLIC_PHONE || "",
  hours: env.PUBLIC_HOURS || "",
  upi: env.PUBLIC_UPI || "",
  payee: env.PUBLIC_PAYEE || "",
};
export const local = () =>
  typeof window !== "undefined" && location.origin === "http://127.0.0.1:4321";
type T = (h: string, e: string) => string;
let token = "";
export async function login(email: string, password: string, code: string) {
  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, code }),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok || !data.token) throw Error();
  token = data.token;
}
export async function verify() {
  if (local()) token = "local";
}
export function endSession() {
  if (token && !local())
    void fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
      keepalive: true,
    }).catch(() => {});
  token = "";
}
export async function request(t: T, action: string, payload: any = {}) {
  const errors: Record<string, string> = {
    emailPin: t(
      "ईमेल कोड गलत है या समय समाप्त हो गया है। नया कोड माँगें।",
      "Incorrect or expired email code. Try again or request a new code.",
    ),
    emailFailed: t(
      "ईमेल नहीं भेजा जा सका। बाद में फिर प्रयास करें।",
      "Email could not be sent. Try again later.",
    ),
    travelDate: t(
      "नई यात्रा के लिए आज या आगे की तारीख चुनें। वापसी पहले नहीं हो सकती।",
      "New journeys must start today or later. Return cannot precede departure.",
    ),
    documents: t(
      "दस्तावेज़ जाँचें या केंद्र से संपर्क करें।",
      "Check the documents or contact the centre.",
    ),
    capacity: t(
      "अभी जगह नहीं है। केंद्र से संपर्क करें।",
      "Document storage is full. Contact the centre.",
    ),
    pendingScan: t(
      "पहले आवश्यक दस्तावेज़ सत्यापित करें।",
      "Verify required documents first.",
    ),
    formChanged: t(
      "फ़ॉर्म बदल गया है। पेज फिर खोलकर नई जानकारी जाँचें।",
      "The form changed. Reopen this service to review the updated fields.",
    ),
    conflict: t(
      "किसी अन्य व्यक्ति ने इसे बदल दिया है। रीफ़्रेश करके फिर संपादित करें।",
      "This item was edited elsewhere. Refresh and edit the latest version.",
    ),
    paused: t(
      "इस सेवा के अनुरोध अभी बंद हैं।",
      "New requests for this service are paused.",
    ),
    access: t(
      "अनुरोध संख्या या निजी कोड सही नहीं है।",
      "Check your reference and private code.",
    ),
    forbidden: t("यह काम करने की अनुमति नहीं है।", "This action is not permitted."),
    invalid: t(
      "जानकारी जाँचें और फिर से प्रयास करें।",
      "Check your details and try again.",
    ),
    duplicate: t(
      "लेनदेन संख्या जाँचें।",
      "Invalid or previously used transaction number.",
    ),
    slot: t("दूसरा समय चुनें।", "Choose another visit slot."),
    price: t("शुल्क बदला है। पेज फिर खोलें।", "Fees changed. Reload the service."),
    limit: t("कुछ देर बाद प्रयास करें।", "Try again in a few minutes."),
    balance: t(
      "भुगतान का मिलान करें।",
      "Reconcile the outstanding payment first.",
    ),
    transition: t(
      "स्थिति बदल गई है। फिर जाँचें।",
      "Refresh to check the current stage.",
    ),
    offline: t(
      "ऑनलाइन सुविधा अभी उपलब्ध नहीं है। कृपया केंद्र से संपर्क करें।",
      "Online requests are unavailable. Please contact the centre.",
    ),
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = "Bearer " + token;
  let result;
  try {
    const res = await fetch(
      local()
        ? "http://127.0.0.1:4322"
        : action === "create" && payload.files
          ? "/api/intake"
          : "/api/portal",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action, payload }),
        cache: "no-store",
        signal: AbortSignal.timeout(
          action === "create" && payload.files
            ? 45000
            : action === "verifyPdf"
              ? 30000
              : 15000,
        ),
      },
    );
    if (
      action === "downloadPdf" &&
      res.ok &&
      res.headers.get("content-type") === "application/pdf"
    )
      return await res.blob();
    result = await res.json();
    if (!res.ok) throw Error();
  } catch {
    throw Error(errors.offline);
  }
  if (result.error)
    throw Object.assign(Error(errors[result.error] || errors.invalid), {
      code: result.error,
    });
  return result;
}
