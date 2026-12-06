-- Latest derived snapshot; the API always recomputes against current records.
CREATE TABLE gradbridge.readiness_results (
  student_id uuid NOT NULL REFERENCES gradbridge.student_profiles(student_id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES gradbridge.programs(id) ON DELETE CASCADE,
  result jsonb NOT NULL,
  evaluated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, program_id)
);
