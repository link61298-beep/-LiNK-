
ALTER TABLE users ADD COLUMN created_at TEXT DEFAULT (datetime('now')) ;
ALTER TABLE users ADD COLUMN is_banned  INTEGER DEFAULT 0 ;