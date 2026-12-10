# sinfinity
sinfinity

## Account preview

`npm start` serves the static preview by default. To enable registration
and sign-in, install dependencies and set `ENABLE_ACCOUNT_PREVIEW=1`.
Provide a development `DATABASE_URL` with migrations
`db/001_safety.sql` through `db/005_email_verification.sql` applied
and the preview's HTTPS `APP_URL`. Keep database credentials in the
environment's secret configuration.

New accounts can sign in immediately with a password. Previously issued
email-verification links remain valid until they expire. The test report
queue accepts submissions only from accounts with a verified email.
