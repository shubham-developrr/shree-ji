const env = import.meta.env;
export const centre = {
  address: env.PUBLIC_ADDRESS || "",
  phone: env.PUBLIC_PHONE || "",
  hours: env.PUBLIC_HOURS || "",
  upi: env.PUBLIC_UPI || "",
  payee: env.PUBLIC_PAYEE || "",
};
const url = env.PUBLIC_SUPABASE_URL;
export const local = () =>
  !url &&
  typeof window !== "undefined" &&
  location.origin === "http://127.0.0.1:4321";
type T = (h: string, e: string) => string;
let client: any = null;
let staff = false;
export async function login(email: string, password: string) {
  const { createClient } = await import("@supabase/supabase-js");
  client = createClient(url, env.PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  const existing = data.user.factors?.find(
    (f: any) => f.status === "verified" && f.factor_type === "totp",
  );
  if (existing) return { id: existing.id, qr: "" };
  for (const f of data.user.factors ?? [])
    if (f.status === "unverified")
      await client.auth.mfa.unenroll({ factorId: f.id });
  const result = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Shreeji",
  });
  if (result.error) throw result.error;
  return { id: result.data.id, qr: result.data.totp.qr_code };
}
export async function verify(factorId: string, code: string) {
  if (!local()) {
    const { error } = await client.auth.mfa.challengeAndVerify({
      factorId,
      code,
    });
    if (error) throw error;
  }
  staff = true;
}
export function endSession() {
  staff = false;
  void client?.auth.signOut({ scope: "local" });
  client = null;
}
export async function request(t: T, action: string, payload: any = {}) {
  const errors: Record<string, string> = {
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
  if (!url && !local()) throw Error(errors.offline);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (url) {
    headers.apikey = env.PUBLIC_SUPABASE_ANON_KEY;
    headers["x-region"] = "ap-south-1";
  }
  if (staff)
    headers.Authorization =
      "Bearer " +
      (local()
        ? "local"
        : (await client.auth.getSession()).data.session?.access_token);
  let result;
  try {
    const res = await fetch(
      local() ? "http://127.0.0.1:4322" : url + "/functions/v1/portal",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action, payload }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );
    result = await res.json();
    if (!res.ok) throw Error();
  } catch {
    throw Error(errors.offline);
  }
  if (result.error) throw Error(errors[result.error] || errors.invalid);
  return result;
}
