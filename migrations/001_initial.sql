CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, password TEXT,
  coins INTEGER NOT NULL DEFAULT 5000 CHECK(coins>=0), xp INTEGER NOT NULL DEFAULT 0 CHECK(xp>=0),
  rating INTEGER NOT NULL DEFAULT 1000 CHECK(rating>=100), best INTEGER NOT NULL DEFAULT 1000,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS player_definitions (id TEXT PRIMARY KEY, definition TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES player_definitions(id), quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity>0),
  PRIMARY KEY(user_id, card_id)
);
CREATE TABLE IF NOT EXISTS squads (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, label TEXT NOT NULL,
  formation TEXT NOT NULL, tactic TEXT NOT NULL, lineup TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS currency_transactions (
  user_id TEXT NOT NULL REFERENCES users(id), request TEXT NOT NULL, action TEXT NOT NULL,
  delta INTEGER NOT NULL, result TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(user_id,request)
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, mode TEXT NOT NULL, score0 INTEGER NOT NULL, score1 INTEGER NOT NULL, events TEXT NOT NULL,
  stats TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS match_users (
  match_id TEXT NOT NULL REFERENCES matches(id), user_id TEXT NOT NULL REFERENCES users(id), side INTEGER NOT NULL CHECK(side IN(0,1)),
  coins INTEGER NOT NULL, xp INTEGER NOT NULL, rating_delta INTEGER NOT NULL,
  PRIMARY KEY(match_id,user_id)
);
CREATE INDEX IF NOT EXISTS match_users_history ON match_users(user_id,match_id);
CREATE TABLE IF NOT EXISTS achievements (
  user_id TEXT NOT NULL REFERENCES users(id), objective_id TEXT NOT NULL, claimed INTEGER NOT NULL,
  PRIMARY KEY(user_id,objective_id)
);
