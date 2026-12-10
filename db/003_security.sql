BEGIN;
CREATE TABLE security_sessions (
 digest char(64) PRIMARY KEY CHECK(digest ~ '^[a-f0-9]{64}$'),
 subject_id uuid NOT NULL REFERENCES safety_subjects(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_sessions_subject ON security_sessions(subject_id);
COMMIT;
