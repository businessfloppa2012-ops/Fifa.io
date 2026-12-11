CREATE TABLE IF NOT EXISTS club_kickoff (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  vouchers INTEGER NOT NULL DEFAULT 0 CHECK(vouchers>=0),
  packs INTEGER NOT NULL DEFAULT 0 CHECK(packs>=0),
  drafts INTEGER NOT NULL DEFAULT 0 CHECK(drafts>=0),
  changed_xi INTEGER NOT NULL DEFAULT 0 CHECK(changed_xi IN (0,1)),
  without_epic INTEGER NOT NULL DEFAULT 0 CHECK(without_epic BETWEEN 0 AND 4),
  without_legendary INTEGER NOT NULL DEFAULT 0 CHECK(without_legendary BETWEEN 0 AND 19)
);
