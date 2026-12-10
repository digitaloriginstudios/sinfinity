# Moderation operations
Urgent reports concerning minors, coercion or nonconsensual material require immediate restriction and human review. Preserve only necessary evidence under restricted access. Record decisions, reasons, timestamps and reviewer identity. Provide an appeal channel independent of the initial reviewer. Do not expose reporter identity to reported accounts. Require staff MFA and least privilege before enabling any dashboard. Test suspension, revocation, access isolation and audit retention before launch.

## Staff dashboard setup

The dashboard has a report queue at `/admin` and individual report
reviews at `/admin/reports/{report-id}`. It shows report categories and
decisions without reporter identities. A status change records the
previous and new status, reason, reviewer and timestamp in the same
database statement.

Apply `db/006_staff_mfa.sql` after the account migrations in the
intended development database. Enroll each staff account by its existing,
confirmed subject UUID. Set `STAFF_TOTP_SECRETS` in the service's secret
configuration to a JSON object keyed by those UUIDs, with an individual
cryptographically random Base32 secret per staff member. Provision each
secret privately to that person's authenticator with six digits, a
30-second period, and SHA-1. Keep enrollment values out of source and
logs. Enable `ENABLE_STAFF_PREVIEW=1` alongside the HTTPS account service
only after completing the staff accessibility and access checks.

Staff sign in with their existing Sinfinity account, then enter an
authenticator code at `/admin`. Staff verification lasts 15 minutes and
is tied to the signed-in session. Remove a subject from the enrollment
configuration and redeploy to remove staff access. Rotate a compromised
authenticator secret immediately.
