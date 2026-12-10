BEGIN;
CREATE TABLE staff_mfa (
  subject_id uuid PRIMARY KEY REFERENCES safety_subjects(id) ON DELETE CASCADE,
  last_counter bigint NOT NULL CHECK (last_counter >= 0),
  session_digest char(64) REFERENCES security_sessions(digest) ON DELETE SET NULL,
  verified_until timestamptz NOT NULL
);
COMMIT;
