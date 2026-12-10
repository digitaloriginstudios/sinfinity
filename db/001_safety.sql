BEGIN;
CREATE TABLE safety_subjects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 suspended_at timestamptz
);
CREATE TABLE age_assurance (
 subject_id uuid PRIMARY KEY REFERENCES safety_subjects(id) ON DELETE CASCADE,
 provider_reference text UNIQUE NOT NULL,
 status text NOT NULL CHECK (status IN ('pending','verified','rejected','revoked')),
 adult boolean NOT NULL DEFAULT false,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz
);
CREATE TABLE privacy_preferences (
 subject_id uuid PRIMARY KEY REFERENCES safety_subjects(id) ON DELETE CASCADE,
 discoverable boolean NOT NULL DEFAULT false,
 allow_contact boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE moderation_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reporter_id uuid REFERENCES safety_subjects(id) ON DELETE SET NULL,
 subject_id uuid REFERENCES safety_subjects(id) ON DELETE SET NULL,
 category text NOT NULL CHECK(category IN ('underage','nonconsensual','coercion','harassment','privacy','other')),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','dismissed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX moderation_queue ON moderation_reports(status,created_at);
CREATE TABLE moderation_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 report_id uuid NOT NULL REFERENCES moderation_reports(id),
 actor_id uuid NOT NULL REFERENCES safety_subjects(id),
 action text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
