CREATE TABLE IF NOT EXISTS footballer_development (
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
  boosts TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY(user_id,card_id),
  FOREIGN KEY(user_id,card_id) REFERENCES inventory(user_id,card_id) ON DELETE CASCADE
);
