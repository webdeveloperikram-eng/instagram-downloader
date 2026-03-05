-- Run this SQL in your InsForge dashboard to create the downloads table.
-- Go to: https://ba4aah4p.us-east.insforge.app → Database → SQL Editor

CREATE TABLE IF NOT EXISTS downloads (
  id          TEXT PRIMARY KEY,
  video_id    TEXT,
  url         TEXT,
  username    TEXT,
  timestamp   TEXT NOT NULL,
  action      TEXT NOT NULL,
  video_count INTEGER,
  original_url TEXT
);

-- Enable Row Level Security (allow anon reads and inserts)
ALTER TABLE downloads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anon insert" ON downloads
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "Allow anon select" ON downloads
  FOR SELECT TO anon USING (true);
