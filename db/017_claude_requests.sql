BEGIN;
-- Claude requests (docs/implementation-operations.md, "Tell Claude"): what Mason
-- types in the Tell Claude box on a deal's ops page. The page saves the row,
-- then starts Mason's cloud scheduled task through its API trigger with only the
-- row's id. The run reads the request through /api/claude-request with its own
-- narrow token and answers it there, which also adds its changes to deal_events.
--   started_at, session_url  when the task's /fire endpoint answered, and the
--                            run it started (a claude.ai/code session)
--   start_error              why the task didn't start, shown with Try again
--   answered_at, done        when the run answered and whether it did what was
--                            asked; answer is what it tells Mason
CREATE TABLE IF NOT EXISTS claude_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  onboarding_id uuid NOT NULL REFERENCES deals(onboarding_id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  session_url varchar(300),
  start_error varchar(300),
  answered_at timestamptz,
  done boolean,
  answer text,
  CONSTRAINT claude_requests_body_valid CHECK (length(body) BETWEEN 1 AND 1000),
  CONSTRAINT claude_requests_answer_valid CHECK (
    (answered_at IS NULL) = (answer IS NULL) AND (answered_at IS NULL) = (done IS NULL)
    AND (answer IS NULL OR length(answer) BETWEEN 1 AND 1000))
);
CREATE INDEX IF NOT EXISTS claude_requests_deal_idx ON claude_requests (onboarding_id, created_at DESC);

-- wants_changed: a line of what the buyer wants, changed since their intake.
-- itemized maps intake keys (colors, budget, max_mileage, ...) to the new answer
-- in words, or to null for "back to what the intake said". The ops page lays
-- the latest value per key over the intake answers; the intake row itself is
-- never edited.
ALTER TABLE deal_events DROP CONSTRAINT IF EXISTS deal_events_kind_valid;
ALTER TABLE deal_events ADD CONSTRAINT deal_events_kind_valid CHECK (kind IN (
  'first_email_sent', 'quote', 'counter', 'agreed', 'dropped', 'note', 'closed', 'reopened',
  'email_received', 'form_submitted', 'needs_mason', 'resolved', 'wants_changed'));
ALTER TABLE deal_events DROP CONSTRAINT IF EXISTS deal_events_wants_valid;
ALTER TABLE deal_events ADD CONSTRAINT deal_events_wants_valid
  CHECK (kind <> 'wants_changed' OR itemized IS NOT NULL);
COMMIT;
