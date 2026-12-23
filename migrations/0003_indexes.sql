-- Covering index for the public receipts queue (GROUP BY verdict and WHERE verdict = ? ORDER BY id DESC LIMIT 60).
-- Eliminates full table scans and cuts D1 rows-read billing.
CREATE INDEX IF NOT EXISTS receipts_verdict_id ON receipts (verdict, id DESC);
