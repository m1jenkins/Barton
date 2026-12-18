BEGIN;

-- Dealer suggestions (docs/adr/0008): a phone number that looks like a dealer on
-- an open deal but isn't filed under it, waiting for Mason's yes or no on the ops
-- page. They come from two places (source):
--   patch        Mason's calls and texts in Patch, matched to a deal by the
--                /patch-dealers skill
--   contact_tag  a Contacts card whose "SMR:" tag is one letter off a buyer's
--                name, sent by scripts/imessage-sync.mjs
-- Approving one adds the number to the deal's dealer_text_contacts, which the Mac
-- sync already reads; nothing is filed before that. One row per number and deal,
-- kept once answered so a later run can't ask again. reason is one line of why,
-- never what was said on the call. The daily cron deletes a deal's rows 30 days
-- after its latest close.
CREATE TABLE IF NOT EXISTS dealer_suggestions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  onboarding_id uuid NOT NULL REFERENCES deals(onboarding_id) ON DELETE CASCADE,
  phone_key varchar(254) NOT NULL,
  dealer_name varchar(200),
  contact_name varchar(200),
  reason varchar(200) NOT NULL,
  source varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CONSTRAINT dealer_suggestions_unique UNIQUE (onboarding_id, phone_key),
  CONSTRAINT dealer_suggestions_key_valid CHECK (phone_key ~ '^[0-9]{10}$' OR (phone_key LIKE '%@%' AND phone_key = lower(phone_key))),
  CONSTRAINT dealer_suggestions_source_valid CHECK (source IN ('patch', 'contact_tag')),
  CONSTRAINT dealer_suggestions_status_valid CHECK (status IN ('pending', 'approved', 'dismissed')),
  CONSTRAINT dealer_suggestions_decided_valid CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE INDEX IF NOT EXISTS dealer_suggestions_pending_idx ON dealer_suggestions (created_at) WHERE status = 'pending';

COMMIT;
