-- Supermarket offers and coupons picked for the household. An external job
-- (Lidl Plus, daily) replaces the whole snapshot, so it is one JSON row per
-- household and supermarket; `items` is validated by DealsInput on write.
CREATE TABLE deals (
  household_id INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  supermarket TEXT NOT NULL,
  items TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (household_id, supermarket)
);
