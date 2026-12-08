-- Cloudflare D1. One row per finished run; the record is the JSON the player saw before sending.
CREATE TABLE IF NOT EXISTS runs (
  session_code TEXT PRIMARY KEY,
  record TEXT NOT NULL
);
