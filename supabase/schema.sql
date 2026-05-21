-- ממני אליך — Supabase Schema
-- Run this in the Supabase SQL Editor

-- Table: examples (style corpus uploaded by the teacher)
CREATE TABLE IF NOT EXISTS examples (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  filename TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Table: generations (saved generated texts)
CREATE TABLE IF NOT EXISTS generations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  child_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('בן', 'בת')),
  input_data JSONB NOT NULL DEFAULT '{}',
  generated_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS examples_created_at_idx ON examples (created_at DESC);
CREATE INDEX IF NOT EXISTS generations_created_at_idx ON generations (created_at DESC);
CREATE INDEX IF NOT EXISTS generations_child_name_idx ON generations (child_name);

-- ─── Row Level Security ───────────────────────────────────────────────────────
-- The app uses the service role key (server-side only), which bypasses RLS.
-- Enabling RLS here blocks any direct browser/client access with the anon key.

ALTER TABLE examples ENABLE ROW LEVEL SECURITY;
ALTER TABLE generations ENABLE ROW LEVEL SECURITY;

-- No anon policies — all access goes through the Next.js API routes (service role key).
-- If you ever need to add anon read access, add a policy here.
