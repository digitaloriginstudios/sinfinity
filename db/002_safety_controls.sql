BEGIN;
CREATE TABLE safety_blocks (
 blocker_id uuid NOT NULL REFERENCES safety_subjects(id) ON DELETE CASCADE,
 blocked_id uuid NOT NULL REFERENCES safety_subjects(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(blocker_id,blocked_id), CHECK(blocker_id<>blocked_id)
);
CREATE TABLE consent_withdrawals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subject_id uuid NOT NULL REFERENCES safety_subjects(id),
 scope_reference text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
CREATE TABLE privacy_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subject_id uuid NOT NULL REFERENCES safety_subjects(id),
 kind text NOT NULL CHECK(kind IN ('export','deletion')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewing','completed','rejected')),
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
