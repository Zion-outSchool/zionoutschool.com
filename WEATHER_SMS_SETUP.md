# Weather text preparation

The Family Portal links to `/weather-text-preferences`. Active family accounts can grant optional weather SMS/MMS permission for one US mobile number, replace it with fresh consent, or withdraw it. `/weather-text-terms` is public and includes the disclosure. `/weather-admin` shows aggregate coverage without exposing phone lists.

Apply `supabase_weather_sms_optin.sql` once before publishing these controls. RPCs derive account identity from the authenticated session; callers cannot select a different family. Direct browser table access is revoked and RLS enabled. Server-generated consent events retain exact wording, version, source, number, action and timestamp. Replacing a number records replacement of the former number; withdrawal preserves evidence. Optimistic versions and an account row lock prevent stale or concurrent overwrites. No administrator consent override exists.

**Sending is disabled by construction.** These functions do not contact Twilio, create message jobs, or modify email. Permission is not proof of phone ownership or delivery readiness; `verified_at` remains null and coverage reports zero send-ready numbers. This release deliberately contains no sender or provider credentials.

Before activating messaging in a separate release:

- Confirm the port, SMS/MMS sender capability, Messaging Service membership, and required messaging registration approval.
- Configure scoped credentials through protected server secrets, never browser code or chat.
- Establish number verification and a clearly disclosed activation/confirmation flow. Collect permission again if the program or terms materially change.
- Implement authenticated Twilio webhooks using the supported SDK signature validator; configure and test STOP/HELP responses. Suppress a stopped number across all accounts sharing it and honor provider-level opt-outs. Do not let a portal edit silently bypass a provider STOP.
- Deduplicate by canonical phone number; recheck active account, consent, verification, current school notice, provider suppression and service activation immediately before sending. Cancel pending sends after withdrawal or number replacement. Avoid retries of uncertain deliveries.
- Add delivery callbacks, admin recipient review, idempotent queues, explicit SMS/MMS send confirmation and approved test-recipient checks before enabling a sender. Parent permission alone must never enable sending.

Tests: run `tests/weather-sms.test.sql` against a disposable database with the portal fixture and migration, `scripts/check-weather-sms.cjs` against the local preview (all backend calls mocked), and existing weather regressions. The production audit checks the migration and anonymous/browser grant boundaries. Never create real consent or send real family messages during release verification.
