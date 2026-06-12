-- ============================================================
-- Autonomous AI Memory System — Supabase Schema
-- ============================================================
-- Companion resource for:
-- Angarita MA, Acosta LM, Pérez JM.
-- "From Cognitive Fragmentation to Continuous Reasoning"
-- Frontiers in Radiology. 2026.
-- ============================================================
-- Instructions:
-- 1. Create a new project at https://supabase.com
-- 2. Go to SQL Editor
-- 3. Paste and run this entire script
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLE: sessions
-- Stores all AI chat sessions per project
-- ============================================================
CREATE TABLE sessions (
    id              BIGSERIAL PRIMARY KEY,
    project         TEXT NOT NULL CHECK (project IN ('project-1', 'project-2', 'project-3')),
    session_date    DATE NOT NULL DEFAULT CURRENT_DATE,
    session_time    TIME,
    raw_chat        TEXT,
    summary         TEXT,
    decisions       JSONB DEFAULT '[]'::jsonb,
    pending         JSONB DEFAULT '[]'::jsonb,
    artifacts       JSONB DEFAULT '[]'::jsonb,
    errors          JSONB DEFAULT '[]'::jsonb,
    continue_at     TEXT,
    status          TEXT NOT NULL DEFAULT 'processing'
                    CHECK (status IN ('processing', 'ready', 'failed')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast project queries
CREATE INDEX idx_sessions_project ON sessions(project);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_created_at ON sessions(created_at DESC);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_sessions_updated_at
    BEFORE UPDATE ON sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- TABLE: app_settings
-- Stores application configuration (webhook URL, etc.)
-- ============================================================
CREATE TABLE app_settings (
    id              BIGSERIAL PRIMARY KEY,
    setting_key     TEXT NOT NULL UNIQUE,
    setting_value   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_app_settings_updated_at
    BEFORE UPDATE ON app_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert default settings
INSERT INTO app_settings (setting_key, setting_value) VALUES
    ('webhook_url', ''),
    ('github_repo', ''),
    ('github_owner', '');

-- ============================================================
-- ROW LEVEL SECURITY (optional but recommended)
-- ============================================================
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Allow all operations for authenticated users
-- Adjust these policies based on your auth setup
CREATE POLICY "Allow all for authenticated users" ON sessions
    FOR ALL USING (true);

CREATE POLICY "Allow all for authenticated users" ON app_settings
    FOR ALL USING (true);

-- ============================================================
-- SAMPLE DATA (optional — remove for production)
-- ============================================================
-- INSERT INTO sessions (project, session_date, raw_chat, summary, status)
-- VALUES (
--     'project-1',
--     CURRENT_DATE,
--     'Sample chat content here...',
--     'Sample session summary',
--     'ready'
-- );

-- ============================================================
-- CUSTOMIZATION NOTES
-- ============================================================
-- 1. Replace 'project-1', 'project-2', 'project-3' in the CHECK
--    constraint with your actual project names (lowercase, no spaces)
--    Example: CHECK (project IN ('angaritarad', 'clicrad', 'saludchat'))
--
-- 2. The webhook_url in app_settings should point to your n8n
--    instance: https://your-n8n-domain.com/webhook/your-webhook-id
--
-- 3. For production, implement proper RLS policies based on your
--    authentication provider (Supabase Auth, NextAuth, etc.)
-- ============================================================
