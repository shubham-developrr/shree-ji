# श्रीजी इंटरनेट · जन सेवा केंद्र, वाराणसी

All 28 services have Hindi and English preparation forms. Income, caste, domicile and PAN use dedicated filing rules. PAN has distinct questions for new applications, corrections and reprints. The other 24 use editable templates. Each page explains which checks or appointments belong to the department or provider. Citizens can choose a visit, print a slip, check progress and raise a complaint without creating an account.

### Customer alerts

On a private HTTPS device, choose **सूचनाएँ चालू करें / Enable alerts** on the online slip or after entering the two tracking numbers. Use the same browser and request to turn alerts off. Choose the display language before enabling. Up to three devices per application can subscribe for up to 90 days. Replacing a lost tracking code revokes subscriptions. The local training site does not deliver Web Push.

The service worker displays generic application, document or appointment messages. It opens tracking without credentials. The server stores encrypted subscriptions and a persistent encrypted VAPID identity in the existing database, using the existing server secret. Push services receive encrypted payloads. No SMS service, paid worker, or separate credentials are required. The delivery queue retries transient failures and discards expired reminders. A final status message can remain queued for up to a day after closure.

### Optional email alerts

Use a dedicated [Brevo Free](https://www.brevo.com/products/transactional-email/) account with transactional sending enabled and a verified sender. Set `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` only in the Render service environment and deploy. Leave both unset to hide sign-up. Never put credentials in a public variable. Test with your own slip and mailbox. The portal caps attempts at 300 per UTC day including codes and retries. Brevo may enforce a lower remaining quota. Keep paid features and automatic purchases disabled. A full quota can cause missed reminders.

Customers opt in separately from browser push on a receipt or in tracking. Confirm the address with a six-digit email code within ten minutes (five attempts). Only one verified address per request. Turn email off in tracking to remove it and cancel queued mail before changing addresses. Delivery uses Brevo HTTPS with the recipient and a generic message in the selected language. No case numbers, tracking credentials, uploads or applicant names are sent. Addresses are encrypted in the portal and expire after 90 days or sooner on closure or tracking code rotation. Brevo processes mail under its own retention settings.

Appointment pushes target two hours before the visit. The worker resumes queued work at startup. The primary scheduler is Neon Function `reminderwake` on the Singapore project `shreeji-portal`, branch `main`. Trigger `appointment-reminders` posts to `/wake` on UTC cron `18,26 2,4,6,8 * * 1-6` independently of repository activity. Monday through Saturday it calls the public pushKey endpoint 12 and 4 minutes before 08:00, 10:00, 12:00 and 14:00 IST. This wakes Render within its 15-minute idle window. Only the portal reads the queue and sends notifications. The check verifies push configuration, not receipt. The [GitHub Actions workflow](https://github.com/shubham-developrr/shree-ji/actions/workflows/appointment-reminders.yml) on the fork’s `main` branch is redundant. Its 60-day inactivity cutoff does not affect Neon. Render runs `shreeji-portal`.

Check Neon function logs for "Shreeji reminder check passed" or "Shreeji reminder check failed". Test locally with `node ops/reminder-wake/index.test.mjs`. For updates deploy only `ops/reminder-wake/index.mjs` as root `index.mjs` to the Node.js 24 function. No custom secrets are required. Change both schedules if slots or reminder times change.

Browser delivery requires permission and connectivity. Download the private calendar event and save it on the phone for one-day and two-hour alarms where still upcoming. Calendar support depends on the device. Remove old entries after cancellation or rescheduling.

In Applications, owners and assigned operators can set or clear an internal follow-up date on open cases. Dates use India time. The dashboard shows overdue and due-today lists at refresh, with an oldest-first option and owner workload filters. These reminders do not send messages, alter visit bookings or promise department deadlines. Closing the case removes its reminder.

Shreeji appointments run Monday through Saturday over the next 14 days at 10 am, noon, 2 pm and 4 pm IST. Each time has four places. Cancelled and rejected requests release their slots. Owners can require booking per service. For eligible new online requests, both slip numbers allow booking or rescheduling in tracking. Staff can filter today's and upcoming visits separately. A centre appointment does not reserve a government appointment.

**A centre slip confirms a request for help.** Staff file applications separately through authorised channels and update the desk manually. The portal has no direct government filing, Aadhaar authentication, banking, automatic payment verification, SMS or email delivery.

## Run the training demo

Use Node.js 24.24.0, Python 3.11–3.13 with pip and npm from the repository root. Leave Neon and UPI variables unset. No `.env` file or hosted account is needed.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:4321](http://127.0.0.1:4321) exactly. Keep ports 4321 and 4322 free. The second port runs the local API. The staff entrance grants **demo owner** access without hosted authentication. Use fictional requests and amounts only. Never expose this server through a public tunnel.

1. Select **आय प्रमाण पत्र**, choose a tehsil, review, consent and submit. Keep both 12-digit numbers on the slip.
2. Open **आवेदन की स्थिति** with both numbers. Try a wrong code, then the correct one.
3. Open [कर्मचारी कक्ष](http://127.0.0.1:4321/#staff) → **अभ्यास डैशबोर्ड खोलें**. Find the reference, move it into review and refresh tracking. Set a test fee before creating another request to practise counter payments.

The PGlite database and its key persist together in the ignored `.local-pilot/` directory. To start fresh, stop the server and rename that directory. The demo reapplies the idempotent schema on startup. The original prototype is archived in `legacy/` and excluded from the build. Never upload its data or key.

Run `npm run check`, `npm test` and `npm run build` before release. Stop the dev server before `npm run preview`. The preview uses the built frontend and the same local training API when hosted settings are absent. Deploy with the Node server below.

## Host on Neon and Render

Use a dedicated [Neon Free](https://neon.com/pricing) project in AWS Singapore and one [Render Free web service](https://render.com/docs/free) in Singapore. Both the site and its API run in the same Node process. The server applies [the schema](backend/schema.sql) in a transaction at startup. PostgreSQL holds case records. Encrypted documents use a private Neon Object Storage bucket in the same project. The browser never receives the database credentials.

1. Select the GitHub branch `shreeji-portal` in Render, Node runtime, Free instance, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/healthz`. Leave paid features and automatic deploys off. Use a workspace without a payment method.
2. On a private local terminal in this repository run `npm run staff -- your-email@example.org` with the actual owner's email. Enrol the QR in the owner's authenticator app and store the generated password in a password manager. The command puts the account array in a new ignored file in `.local-staff/`. Treat that file as a secret. Keep it outside of shared folders and never send it in chat.
3. Set these private variables in Render. Never add them to the repository or a frontend variable.
   - `STAFF_USERS` holds the JSON array from step 2. The first account becomes owner only when there are no members. For another employee, generate their credentials in private, append their account object to the same array and give them a role in Team. Disable their role before removing an account. Staff sessions expire after 15 idle minutes or on service restart.
   - Set `NODE_VERSION=24.24.0`. Create the private `shreeji-documents` bucket. Set `SCAN_ENDPOINT` to the branch's Singapore S3 endpoint, `SCAN_ACCESS_KEY` to its storage token ID and `SCAN_SECRET` to the S3 secret. Scope the credential to storage read/write. Startup checks a random test object with put, get and delete.
   - `DATABASE_URL` holds the direct Neon PostgreSQL connection string for the dedicated database owner. The server verifies the TLS certificate.
   - `TRACKING_SECRET` holds a permanent random secret of at least 32 bytes. Keep an encrypted backup. Changing it invalidates tracking codes.
   - `SITE_ORIGIN` defaults to Render's external URL. Override it only for a custom HTTPS origin without a trailing slash.
   - Leave `ENABLE_UPI=false` until merchant verification is complete. Set `PUBLIC_UPI` and `PUBLIC_PAYEE` only after approval.
4. Sign in as the owner, open Settings → Centre and publish the name, address, hours and phone. Public environment variables for these fields only supply initial defaults. Test the public homepage, request, tracking and staff login with fictional data before distributing the URL.

## Edit the website

Open **कर्मचारी कक्ष → सेटिंग्स** as the owner. Changes to these settings are stored in Neon. Visitors receive the published version on navigation, tab focus or reload. No rebuild is needed. Confirm each edit before switching sections. Unsaved previews are local to the form.

| Section | Changes |
| --- | --- |
| केंद्र / Centre | Display name, public phone, address and opening days and hours. The second language falls back to the first for address and hours. |
| सेवाएँ / Services | Edit Hindi and English text, checklists, categories, search aliases, official links and visibility. Add up to 50 more listings and configure custom forms for new or guidance services. Hiding a listing blocks intake and keeps case history. |
| मुखपृष्ठ / Homepage | Choose and order up to six visible shortcuts. |
| बैनर / Banners | Enable up to three visitor-selectable banners. Use approved JPG, PNG or WebP artwork under 8 MB. Check the 3:1 crop. Visitors can use numbered controls. Restore the original for the Kashi artwork. |
| शुल्क / Fees | Set an approved whole-rupee fee and its last valid date. Existing requests retain their original amounts. Guidance entries display fees without collecting them online. |
| सेवा सूचना / Service notices | Publish temporary bilingual notices or pause an intake workflow. |

Banners are public. Never put personal documents in the banner editor. Merchant account settings and staff authentication secrets remain outside the editor.

## Custom applications

1. As owner, open सेटिंग्स → सेवाएँ and add a service or select a guidance listing. Enable online and counter applications. The four built-in flows retain their filing rules.
2. Write Hindi and English labels for 1–24 fields. Choose short text, long text, number, mobile, postal PIN, email, date, past or current date, checkbox or a list of 2–10 options. Mark required fields and arrange their order. A follow-up can be shown and required only for one earlier dropdown choice. Renaming a choice updates linked questions. A missing or ambiguous choice prevents publication until the condition is corrected. New journeys start no earlier than today in India, and return dates cannot precede departure. Enable visit booking if needed.
3. Add 1–10 ordered stages between receipt and completion. Use a public label suitable for tracking. Restrict entry to an owner or require payment where needed. Configure the service amount and validity separately in शुल्क. Outstanding fees block completion.
4. Review both languages and publish. Each application retains the form and workflow in effect at submission. Disabling intake stops new requests. Changes require no deployment.

Unfinished applications clear after ten minutes of inactivity, with a warning after nine minutes. Applicants can also clear the form manually. Collect only essential details. Never request passwords, OTPs, government ID numbers or banking credentials. Answers are stored with the case. Owners and assigned staff can open them on demand. Public tracking and slips omit answers. The portal does not submit to external departments.

## Document review

Use Services → Document uploads for any active application service. Set up to five bilingual labels and mark each required or optional. These are independent of the list of originals to bring. No uploads are enabled initially. Publish only after confirming the centre can collect and process the requested scans in Singapore. Exclude ID cards, Aadhaar and banking information.

Applicants can choose JPG, PNG or unlocked PDF files up to 8 MiB each, eight pages per PDF and ten pages per application. PDFs have a combined limit of 12 MiB per application. PDF.js renders a local preview. The server derives review images from the submitted PDF with PDFium in a time-limited worker. Original PDF bytes and previews use separate encrypted objects and keys. No original can be recovered for older preview-only submissions. The server limits decoded pixels, re-encodes images without metadata and encrypts each with AES-256-GCM using a key derived from TRACKING_SECRET with HKDF. Changing that secret makes retained images unreadable. No public file links are generated. Hosted uploads use a 4 GB application budget within the project's 5 GB free storage. Settings → Services shows active and pending bytes. The cap stops new attachments before the allowance is reached. Old inline records remain accessible until expiry. Local training retains its 90 MiB limit.

The owner assigns cases with uploads. Only the owner and assigned operator can open scans. Preview access, original download requests and decisions are audited. Use Download original PDF for signature checks in a trusted, updated reader on an authorized device. Preserve the file without printing or saving a modified copy. The portal checks digital signatures automatically. It does not scan original PDFs for malware. Treat originals as untrusted. Delete local copies when no longer needed. Portal expiry cannot remove downloaded files. Verify the image or request the original via tracking and verify it in person. Required documents block filing or completion until verified. Access expires after seven days. Expired rows are purged on subsequent configuration, intake, desk or image requests. Closure revokes access immediately. Cleanup of queued objects runs on traffic, including after stage changes. Failed writes are queued for removal after 15 minutes. On an idle server, cleanup resumes with the next requests. Provider backup history may persist. Document names and decisions remain in the case history.

## Automatic PDF signatures

Opening a case runs an audited server-side check on each available original for the owner and assigned operator. The Hindi and English report shows the signer, organisation, certificate issuer, SHA-256 fingerprint, file coverage and check time. Recheck if necessary. This does not mark a document verified, approve an application or establish that the signer was authorised to issue a particular certificate. Compare the signer to the department and use the issuing portal when in doubt. Treat signer details as claims until validated.

The isolated Python process uses pyHanko, a time limit and no network fetching. It checks up to eight embedded approval or certification signatures per PDF at the current time. Only complete-file coverage, matching signatures and a trusted certificate chain with required embedded revocation evidence qualify for a positive result. Multiple signed revisions, incomplete chains, missing or stale evidence, unsupported formats and expired certificates can require manual confirmation. Historical validation at signing time is outside this check. A document timestamp or scanned seal alone is insufficient. Signer details are returned only to the authorised reviewer and are not saved in the audit trail.

The only trust anchors are the two unexpired [CCA India roots](https://cca.gov.in/root_certificate.html) for 2022 and 2022 SPL. To rotate them, verify the new published certificate and its fingerprint independently, replace the pinned PEM and digest together, then test and release. Do not add a certificate supplied by an applicant. Python dependencies are locked with hashes in backend/verify.lock. The prebuild and pretest steps install them into the ignored .local-deps directory. An optional .local-verify virtual environment can supply them locally.

## Operating checklist

- **Before launch** verify the centre's service authorisations, document lists, visit times, approved fees, privacy notice, retention rules and contact details. Test real hosted sign-in, MFA, role restrictions, request and tracking flows, printing, lost-code recovery and complaint handling with fictional data.
- **At the desk** require independent proof that a request belongs to someone before replacing a lost code. Identity alone cannot establish ownership. Keep slips out of shared downloads. Mark a case filed only after checking the department acknowledgement. Give the original to the applicant and record only the last four letters or digits in the portal.
- **Payments** show a pending fee when no current rate exists. No money is due online for these requests. Set approved whole-rupee amounts and expiry dates in **शुल्क / Fees**. Department fees are separate. Confirm cash only when received. For UPI, match the actual merchant credit, amount and unique 12-digit reference before issuing a receipt. A citizen's payment report stays pending. Avoid collecting twice. Issue refunds through the original channel before recording them here.
- **Day close** reconcile net cash and UPI against actual records before closing the IST day. Closing locks payment and refund entries for that day.
- **Recovery** use PostgreSQL pg_dump with a protected credentials file, keep encrypted backups off-site and test restoring to an isolated database. Back up staff credentials and the tracking secret separately.
- **₹0 limits** monitor [Render usage](https://render.com/docs/free) and [Neon usage](https://neon.com/pricing). Free builds or services can pause. Keep a counter fallback. Printing, merchant services and a purchased domain may still cost money. Confirm capacity, support and recovery before relying on the pilot for live operations.
