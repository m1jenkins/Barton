BEGIN;

-- Group chats with a buyer (docs/adr/0007). A group that holds exactly one open
-- deal's buyer, and began no earlier than a week before the intake, is synced
-- with that deal's Buyer Texts. from_buyer stays true only for the number or
-- email on the intake, so two more columns say where a text came from and who
-- else spoke:
--   group_name  who is in the group besides the buyer and Mason
--               ("Sam · North Toyota"); NULL for the one-to-one thread
--   sender      who sent it, when it was neither the buyer nor Mason; NULL
--               otherwise. Family or a dealer: never read as the buyer's words.
-- Apply before the code that reads these deploys: the ops deal page selects both.
ALTER TABLE buyer_texts ADD COLUMN IF NOT EXISTS group_name varchar(200);
ALTER TABLE buyer_texts ADD COLUMN IF NOT EXISTS sender varchar(200);
ALTER TABLE buyer_texts DROP CONSTRAINT IF EXISTS buyer_texts_sender_valid;
ALTER TABLE buyer_texts ADD CONSTRAINT buyer_texts_sender_valid
  CHECK (sender IS NULL OR (group_name IS NOT NULL AND NOT from_buyer));

COMMIT;
