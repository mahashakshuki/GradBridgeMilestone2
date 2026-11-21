CREATE SCHEMA IF NOT EXISTS gradbridge;

CREATE TABLE gradbridge.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('student', 'school')),
  school_name text,
  CHECK ((role = 'school') = (school_name IS NOT NULL))
);

CREATE TABLE gradbridge.sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES gradbridge.users(id),
  expires_at timestamptz NOT NULL
);

CREATE TABLE gradbridge.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES gradbridge.users(id),
  details jsonb NOT NULL,
  archived_at timestamptz
);
CREATE INDEX ON gradbridge.programs (school_id);

CREATE TABLE gradbridge.student_profiles (
  student_id uuid PRIMARY KEY REFERENCES gradbridge.users(id),
  details jsonb NOT NULL
);

CREATE TABLE gradbridge.saved_programs (
  student_id uuid NOT NULL REFERENCES gradbridge.users(id),
  program_id uuid NOT NULL REFERENCES gradbridge.programs(id),
  note text NOT NULL DEFAULT '',
  date_saved timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, program_id)
);

CREATE TABLE gradbridge.inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES gradbridge.users(id),
  program_id uuid NOT NULL REFERENCES gradbridge.programs(id),
  details jsonb NOT NULL,
  reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX ON gradbridge.inquiries (student_id);
CREATE INDEX ON gradbridge.inquiries (program_id);
