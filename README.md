# sinfinity
sinfinity

## Restricted account preview

`npm start` serves the static preview by default. To enable the test account
flow, install dependencies and set `ENABLE_ACCOUNT_PREVIEW=1` in a private
environment. Provide a development `DATABASE_URL` with migrations
`db/001_safety.sql` through `db/005_email_verification.sql` applied, the
preview's HTTPS `APP_URL`, `RESEND_API_KEY`, a verified `EMAIL_FROM`,
and a comma-separated `PREVIEW_TEST_EMAILS` allowlist. Keep these values in
the environment's secret configuration. Use test inboxes and test reports.

A verified test account can submit a report category. The preview keeps
moderation queue reads and uploads closed. Failed email delivery can be
retried with the same registration details after the one-minute cooldown.
