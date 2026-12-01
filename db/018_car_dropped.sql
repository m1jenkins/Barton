BEGIN;
-- car_dropped: the buyer doesn't want this one car (Mason taps the ✕ on its
-- card on the ops page). It is keyed by vin and sticks until a car_restored
-- for the same vin, so a dealer emailing again never brings the car back. It is
-- not 'dropped', which drops a whole dealer. A dropped car's prices stop
-- counting, it sorts last on the ops page, and the buyer's Deal Tracker leaves
-- it out. dealer_name stays empty, so the row doesn't count as dealer contact.
ALTER TABLE deal_events DROP CONSTRAINT IF EXISTS deal_events_kind_valid;
ALTER TABLE deal_events ADD CONSTRAINT deal_events_kind_valid CHECK (kind IN (
  'first_email_sent', 'quote', 'counter', 'agreed', 'dropped', 'note', 'closed', 'reopened',
  'email_received', 'form_submitted', 'needs_mason', 'resolved', 'wants_changed', 'car_dropped', 'car_restored'));
ALTER TABLE deal_events DROP CONSTRAINT IF EXISTS deal_events_car_valid;
ALTER TABLE deal_events ADD CONSTRAINT deal_events_car_valid
  CHECK (kind NOT IN ('car_dropped', 'car_restored') OR vin IS NOT NULL);
COMMIT;
