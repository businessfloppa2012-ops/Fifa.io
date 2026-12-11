CREATE TABLE IF NOT EXISTS club_rank_wallet (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  points INTEGER NOT NULL DEFAULT 0 CHECK(points>=0)
);
CREATE TABLE IF NOT EXISTS footballer_rank (
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  rank INTEGER NOT NULL CHECK(rank BETWEEN 1 AND 5),
  PRIMARY KEY(user_id,card_id),
  FOREIGN KEY(user_id,card_id) REFERENCES inventory(user_id,card_id) ON DELETE CASCADE
);
