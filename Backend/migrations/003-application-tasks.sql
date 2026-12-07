CREATE TABLE gradbridge.application_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES gradbridge.users(id),
  program_id uuid NOT NULL REFERENCES gradbridge.programs(id),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON gradbridge.application_tasks (student_id, program_id);
