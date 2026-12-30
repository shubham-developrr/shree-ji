# श्रीजी इंटरनेट · जन सेवा केंद्र, वाराणसी

This Hindi-first Astro and React portal offers English translations and guidance for 28 services. The centre accepts assistance requests for income, caste and domicile certificates and new or corrected PAN cards. The other 24 entries provide guidance. Citizens can choose a visit, print a slip, check progress and raise a complaint without creating an account.

**A centre slip confirms a request for help.** Staff file applications separately through authorised channels and update the desk manually. The portal has no direct government filing, document upload, Aadhaar authentication, banking, automatic payment verification, SMS or email delivery.

## Run the training demo

Use Node.js 22.19 or later and npm from the repository root. Leave Supabase and UPI variables unset. No `.env` file or hosted account is needed.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:4321](http://127.0.0.1:4321) exactly. Keep ports 4321 and 4322 free. The second port runs the local API. The staff entrance grants **demo owner** access without hosted authentication. Use fictional requests and amounts only. Never expose this server through a public tunnel.

1. Select **आय प्रमाण पत्र**, choose a tehsil, review, consent and submit. Keep both 12-digit numbers on the slip.
2. Open **आवेदन की स्थिति** with both numbers. Try a wrong code, then the correct one.
3. Open [कर्मचारी कक्ष](http://127.0.0.1:4321/#staff) → **अभ्यास डैशबोर्ड खोलें**. Find the reference, move it into review and refresh tracking. Set a test fee before creating another request to practise counter payments.

The PGlite database and its key persist together in the ignored `.local-pilot/` directory. To start fresh, stop the server and rename that directory. The demo reapplies the idempotent schema on startup. The original prototype is archived in `legacy/` and excluded from the build. Never upload its data or key.

Run `npm run check`, `npm test` and `npm run build` before release. Stop the dev server before `npm run preview`. The preview uses the built frontend and the same local training API when hosted settings are absent. Publish only `dist/`.

## Configure a hosted pilot

Use a separate [Supabase Free project](https://supabase.com/docs/guides/getting-started) in **Mumbai (`ap-south-1`)**. The client requests Mumbai and the Edge Function rejects execution elsewhere. Reserve a single HTTPS origin for the site. An existing free Render subdomain is enough.

### 1. Install the database and function

From the repository root, use [Supabase CLI v3](https://supabase.com/docs/reference/cli/introduction). Replace `YOUR_PROJECT_REF`, check the target and review the dry run before applying [the migration](supabase/migrations/001_portal.sql).

```sh
npx supabase@3 login
npx supabase@3 link YOUR_PROJECT_REF
npx supabase@3 db push --remote --dry-run
npx supabase@3 db push --remote
```

Keep the `centre` schema private. Only the trusted server role should execute `public.centre_action`. Under [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets), set these values **in Supabase only**.

| Secret | Value |
| --- | --- |
| `SITE_ORIGIN` | Exact browser origin such as `https://your-site.onrender.com`, with no path or trailing slash |
| `TRACKING_SECRET` | A new random secret of at least 32 bytes, saved separately in a password manager. Changing it invalidates existing tracking codes. |
| `ENABLE_UPI` | `false` initially. Set to `true` only after merchant approval and verification. |

Confirm the [function](supabase/functions/portal/index.ts) can read the Supabase-provided `SUPABASE_URL` and server credential (`SUPABASE_SERVICE_ROLE_KEY` for legacy keys). Never put a server key, database password or tracking secret in frontend variables. Deploy with `npx supabase@3 functions deploy portal --use-api`. The [gateway](supabase/config.toml) permits citizen requests without a sign-in token. The function checks staff sessions and MFA, and the database enforces roles.

### 2. Provision the team

In [Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration), set the site URL to the same HTTPS origin, disable public and anonymous signups, enable email/password sign-in and allow [authenticator app MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp). Create each staff account manually with its own strong password and confirmed email. Verify ownership before confirming an address.

For the first owner, run this once in the project's SQL editor after replacing the example with that user's lower-case email.

```sql
insert into centre.members (email, role)
values ('owner@example.invalid', 'owner');
```

On first login, scan the QR code in an authenticator app and verify the code. The owner assigns operator or cashier access in **टीम / Team**. A role entry alone creates no Auth account. When access ends, disable the role and revoke Auth access.

### 3. Publish the static frontend

Choose a [Render Static Site](https://render.com/docs/static-sites) in a Hobby workspace **without a payment method**. Connect the reviewed repository and branch, use `npm ci && npm run build` and set the publish directory to `dist`. Set `NODE_VERSION` to a compatible Node release. Set the public build variables in [.env.example](.env.example) on Render and rebuild after changes.

| Variable | Value |
| --- | --- |
| `PUBLIC_SUPABASE_URL` | Supabase project URL without a trailing slash |
| `PUBLIC_SUPABASE_ANON_KEY` | Browser-safe publishable key (`sb_publishable_…`) |
| `PUBLIC_ADDRESS`, `PUBLIC_HOURS`, `PUBLIC_PHONE` | Replace all placeholders with verified centre details before going live |
| `PUBLIC_UPI`, `PUBLIC_PAYEE` | Leave both empty until authorised. Then use the verified merchant UPI ID and matching payee name. |

If Render first assigns the hostname during creation, set `SITE_ORIGIN` and the Auth site URL to that exact address before testing. Get owner approval before connecting a custom domain or enabling payments. When changing domains, update both origin settings and direct visitors to the canonical HTTPS URL.

## Operating checklist

- **Before launch** verify the centre's service authorisations, document lists, visit times, approved fees, privacy notice, retention rules and contact details. Test real hosted sign-in, MFA, role restrictions, request and tracking flows, printing, lost-code recovery and complaint handling with fictional data.
- **At the desk** require independent proof that a request belongs to someone before replacing a lost code. Identity alone cannot establish ownership because the portal stores no applicant name. Keep slips out of shared downloads. Mark a case filed only after checking the department acknowledgement. Give the original to the applicant and record only the last four letters or digits in the portal.
- **Payments** default to ₹0 centre fee when no current rate exists. Set approved whole-rupee amounts and expiry dates in **शुल्क / Fees**. Department fees are separate. Confirm cash only when received. For UPI, match the actual merchant credit, amount and unique 12-digit reference before issuing a receipt. A citizen's payment report stays pending. Avoid collecting twice. Issue refunds through the original channel before recording them here.
- **Day close** reconcile net cash and UPI against actual records before closing the IST day. Closing locks payment and refund entries for that day.
- **Recovery** keep encrypted off-site [backups](https://supabase.com/docs/guides/platform/backups) and test restoring them in isolation. With Docker running, use `npx supabase@3 db dump --remote --schema centre --data-only --use-copy -f BACKUP_PATH` with a fresh protected path outside the repo. Retain the matching migrations and secure the tracking secret separately. Plan Auth recovery separately because this export omits Auth users.
- **₹0 limits** monitor [Render usage](https://render.com/docs/free) and [Supabase inactivity](https://supabase.com/docs/guides/platform/free-project-pausing). Free builds or services can pause. Keep a counter fallback. Printing, merchant services and a purchased domain may still cost money. Confirm capacity, support and recovery before relying on the pilot for live operations.
