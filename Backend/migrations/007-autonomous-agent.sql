-- Opt-in, profile-only applications inside GradBridge; never external submissions.
CREATE TABLE gradbridge.agent_programs (
  program_id uuid PRIMARY KEY REFERENCES gradbridge.programs(id),
  enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE gradbridge.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES gradbridge.users(id),
  provider text NOT NULL CHECK (provider IN ('gemini','ollama')),
  consent jsonb NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','partial','failed','interrupted')),
  events jsonb NOT NULL DEFAULT '[]'::jsonb,
  email_status text NOT NULL DEFAULT 'not_sent',
  email_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE UNIQUE INDEX agent_one_active ON gradbridge.agent_runs(student_id) WHERE status = 'running';
CREATE INDEX agent_runs_student ON gradbridge.agent_runs(student_id, created_at DESC);
CREATE TABLE gradbridge.agent_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES gradbridge.agent_runs(id),
  student_id uuid NOT NULL REFERENCES gradbridge.users(id),
  program_id uuid NOT NULL REFERENCES gradbridge.programs(id),
  profile_snapshot jsonb NOT NULL,
  program_title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, program_id)
);
CREATE INDEX agent_applications_program ON gradbridge.agent_applications(program_id);
