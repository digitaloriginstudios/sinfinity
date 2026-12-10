BEGIN;
CREATE TABLE account_credentials (
 subject_id uuid PRIMARY KEY REFERENCES safety_subjects(id) ON DELETE CASCADE,
 email text UNIQUE NOT NULL CHECK(email=lower(email) AND length(email)<=254),
 password_hash text NOT NULL,
 email_verified_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE creator_profiles (
 subject_id uuid PRIMARY KEY REFERENCES safety_subjects(id) ON DELETE CASCADE,
 username text UNIQUE NOT NULL CHECK(username ~ '^[a-z0-9_]{3,30}$'),
 display_name text NOT NULL CHECK(length(display_name) BETWEEN 1 AND 80),
 bio text NOT NULL DEFAULT '' CHECK(length(bio)<=500),
 avatar_key text,
 published_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
