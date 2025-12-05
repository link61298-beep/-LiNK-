ALTER TABLE reports ADD COLUMN verified_at TEXT;
ALTER TABLE reports ADD COLUMN verified_by INTEGER;
ALTER TABLE reports ADD COLUMN verified_pair_id INTEGER;

CREATE INDEX IF NOT EXISTS idx_reports_verified_at ON reports(verified_at);