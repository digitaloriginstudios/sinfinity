CREATE TABLE account_email_tokens (
 digest char(64) PRIMARY KEY CHECK(digest ~ '^[a-f0-9]{64}$'),
 subject_id uuid NOT NULL REFERENCES account_credentials(subject_id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL,
 used_at timestamptz
);