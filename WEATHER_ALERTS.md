# Weather Alerts & Updates — implementation and release guide

Release branch: `feature/weather-alerts`. The school has authorized production activation of website and email. No school notice, email or text is sent as part of deployment. The email audience is all active family portal accounts. The owner has supplied a paid Twilio account and Messaging Service; SMS stays disabled pending port completion, messaging approval, secure credentials and family opt-ins.

## Public experience

`/weather-alerts` appears under For Families in the current public navigation. The first prominent panel shows ZION's own school decision: monitoring, closed, delayed start, early dismissal, learning at home, or open/reopening. An administrator supplies the headline, public message, school date, expiration and optional next-update time. Times are displayed in America/Chicago regardless of the visitor's location.

A missing, expired or unavailable notice never implies that school is open. Published notices have permanent `#update-<uuid>` links and are retained as clearly labeled history. Drafts and author/recipient metadata are never public. School decisions and NWS weather remain independent: an NWS outage does not hide a school decision, and an empty weather feed never changes the school's status.

The NWS integration supplies active alerts for Benton and Washington counties (county and forecast zones) and eight hours of forecast data for a Lowell-area reference point. It does not claim to measure conditions on every family's route. It uses fixed official API URLs, an identifying User-Agent, bounded requests, a short public cache and explicit source/check times. Failed/malformed/old data is unavailable, not an all-clear. NWS radar, the Lowell-area forecast and NWS Tulsa outlooks are linked directly. The area list is centralized in `netlify/lib/weather.mjs` for later expansion.

Sources: [NWS API documentation](https://www.weather.gov/documentation/services-web-api), [NWS alert documentation](https://www.weather.gov/documentation/services-web-alerts), [NWS Tulsa](https://www.weather.gov/tsa/). The API's published documentation describes it as free open data. Read-only integration tests against the real API retrieved regional alerts and hourly forecast data successfully.

## Administrator workflow

`/weather-admin` uses the existing Family Portal sign-in and role helpers. An active admin outside preview mode is required; the database independently enforces authorization. There is also an admin-only link in the Family Portal.

1. Write the school decision, date, public instructions, expiration and optional next-update time. Include actual start/dismissal times and affected activities in the message when relevant.
2. Preview the message or save a private draft. Saving never publishes or queues email.
3. Review recipient counts. The audience is all active family portal accounts, with confirmed addresses eligible for email. Names of active accounts needing email confirmation are shown with a link to portal account management.
4. Choose website only, or website plus email. The final confirmation states the audience. Publishing and email enqueue happen in one database transaction.
5. A published website-only notice can be emailed later using the same immutable text and notice ID.
6. Refresh delivery status. Failed, uncertain and cancelled recipients are listed privately so admins can follow up. Pending, sending, accepted, failed, uncertain and cancelled reflect the existing mail queue. Accepted means accepted by the provider, not proven delivered to an inbox. Retry targets only failed messages; accepted/uncertain messages are not automatically resent.
7. Publish corrections/reopenings as new notices. Published text cannot be silently rewritten. Draft updates and publication guard against concurrent edits. Duplicate requests do not generate duplicate family email rows. An audit history records the actor, action, timestamp and snapshot.
8. Archive a notice when appropriate. This clears it from the current panel without asserting reopening. Superseded/archived pending emails are cancelled. The worker checks notice validity immediately before provider handoff; expired or obsolete weather messages are cancelled. Messages already handed to a provider cannot be recalled.

The email audience uses confirmed accounts, not an enrollment-only filter or registration emergency-contact numbers. The public notice and recipient queue are separate from NWS data. External forecasts never automatically publish school decisions or broadcast to families.

## SMS assessment

A paid Twilio account and Messaging Service have been identified. The sending number is being ported. SMS sending and family opt-in collection are not activated in this release, and the admin page has no working Send SMS control. Port completion, messaging approval, secure credentials, consent collection and recipient testing are still required.

A provider such as Twilio supports this workflow, but U.S. local-number application messaging requires sender/campaign registration. A toll-free sender has its own verification path. Before enabling texts, implement and verify:

- A paid school-owned provider account and approved sender; pricing depends on the provider, sender, volume and message segments.
- Explicit school-alert opt-in and evidence (phone, purpose, timestamp and consent wording/version); a registration phone number alone is not an SMS opt-in.
- Family self-service for opt-in/out and phone changes; support multiple opted-in guardians and deduplicate shared numbers.
- Provider STOP/HELP handling and local suppression. Authenticate inbound callbacks with the provider's established SDK, and process duplicate callbacks safely.
- Per-recipient delivery states including sent, delivered, failed and opted out. Queued/sent must not be labeled delivered. Expose coverage gaps to admins.
- A short text preview with the school name, date, key action and permanent notice link; show segment count, estimated cost and selected audience before sending.
- Test-recipient mode, rate limits, safe retries and audit records. A general-news subscription and urgent school-weather subscription should be distinct.

Sources: [Twilio A2P 10DLC](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc), [messaging webhooks](https://www.twilio.com/docs/usage/webhooks/messaging-webhooks), [incoming webhook validation](https://www.twilio.com/docs/messaging/guides/webhook-request). No provider account was created and no paid service was purchased.

## Validation completed

- 28 Node tests pass across weather, shared resources, existing Life at Zion and portal authentication.
- Disposable PostgreSQL tests verify audience filtering, anonymous/family/teacher restrictions, private drafts, immutable publication, idempotent saves/queues, stale-current protection, email-after-publication, failed-only retries, expiry, archival and preserved public history. They use the real existing communication-publish function with synthetic recipients and never call a provider.
- Headless-browser checks at desktop, 390px and 320px verify navigation, the prominent decision panel, independent data outages, expiry, plain-text preview escaping, saved drafts, email confirmation and text preservation after a concurrent edit. All school data and sending are mocked.
- Real NWS requests verified both fixed regional alerts and Lowell-area hourly forecast discovery.
- Automated tests send no email or SMS. Production admin verification uses a rolled-back transaction with email disabled; no synthetic school notice is retained. The release audit checks the installed backend and the matching email worker.

## Local review

```sh
node scripts/preview-weather.mjs
```

Open `http://127.0.0.1:4184/weather-alerts` or `/weather-admin`. This local-only server adds an unmistakable demo banner, uses synthetic in-memory school notices and recipient counts, and never sends messages. The NWS weather requests are real read-only requests. Demo records disappear when the server restarts. The demo server is a presentation aid, not an authorization or database test.

For repeatable tests: `node --test tests/weather.test.mjs tests/resources.test.mjs tests/life-at-zion.test.mjs tests/portal-auth.test.mjs`. The browser script `scripts/check-weather.cjs` expects the ordinary static preview on port 4173 and Playwright; set CHROME_PATH if necessary. SQL fixtures must only run in a disposable database.

## Production release sequence

This feature adds backend capabilities; publishing HTML alone does not activate admin posting or email.

1. Rebase the approved feature onto current main, preserving other local/deployed work. Review the weather message workflow and regional coverage.
2. Verify the existing production family-email worker, provider configuration and invocation schedule. It is reused, not replaced with a second delivery provider. Confirm that queue processing is frequent enough for closure notices and monitor worker failures.
3. Apply the tested additive `supabase_weather_updates.sql` migration. It creates protected notice/audit tables and narrowly scoped functions. The migration sends no mail.
4. Deploy the matching `communication-email` worker, including its new `weather.mjs` guard. Deploy the migration first: the guard deliberately defers announcement delivery if it cannot verify a notice's validity. Compare deployed worker source before replacing it so unrelated mail capabilities are preserved.
5. Deploy the Netlify weather function, public/admin pages, styles, scripts and navigation changes.
6. Verify anonymous access exposes only published notices and no audience/audit data; verify non-admin writes are denied. Exercise publishing in a disposable/staging environment, then verify production read-only paths. Any live test email needs an explicitly chosen test recipient; never send a synthetic closure to all families.
7. Check the existing production-file verification workflow and confirm the NWS endpoint, Central times, fresh/unavailable states and public notice links.

Production SMS activation is a separate provider/consent project. Website/email can launch independently. Scheduling notices for later automatic publication, push notifications and automatic closure decisions are not part of this implementation.

## Review refinements

The public decision panel and admin status messages now use the established navy, cream and restrained gold palette. Explicit status headings, dates and expiration text identify the decision without relying on red/yellow/green backgrounds. A Twilio account has now been identified by the owner; sender number, account upgrade/registration status, secure server credentials and family consent still need confirmation before SMS can be connected. Account identifiers and credentials are not stored in the public source.

## Email scheduler timeout correction

Production verification found the existing scheduler used `http.curlopt_timeout_msec`, which the installed HTTP extension did not recognize; requests still timed out after five seconds. `supabase_communication_delivery_timeout.sql` preserves the job's intended 140-second limit using its supported `http_set_curlopt('CURLOPT_TIMEOUT_MS', '140000')` function. It changes only that setting, preserving the worker URL, vault lookups, schedule and response-status check. The patch is guarded against unexpected command changes and is idempotent. Apply it before claiming the minute email worker is ready; verify a successful scheduled run afterward.
