import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';

// Load DATABASE_URL from .env
const env = readFileSync('.env', 'utf8');
const dbUrl = env.match(/DATABASE_URL=(.+)/)?.[1]?.trim();
if (!dbUrl || dbUrl.includes('REEMPLAZAR')) {
  console.error('❌ DATABASE_URL no configurado en .env'); process.exit(1);
}

const sql = neon(dbUrl);

const schema = [
// ─── AUTH TABLES ────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS auth_users (
  id            TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  name          TEXT,
  email         TEXT UNIQUE NOT NULL,
  "emailVerified" TIMESTAMPTZ,
  image         TEXT
)`,

`CREATE TABLE IF NOT EXISTS auth_accounts (
  id                  TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "userId"            TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  provider            TEXT NOT NULL,
  type                TEXT NOT NULL,
  "providerAccountId" TEXT NOT NULL,
  access_token        TEXT,
  expires_at          BIGINT,
  refresh_token       TEXT,
  id_token            TEXT,
  scope               TEXT,
  session_state       TEXT,
  token_type          TEXT,
  password            TEXT,
  UNIQUE(provider, "providerAccountId")
)`,

`CREATE TABLE IF NOT EXISTS auth_sessions (
  id             TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  "userId"       TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  expires        TIMESTAMPTZ NOT NULL,
  "sessionToken" TEXT UNIQUE NOT NULL
)`,

`CREATE TABLE IF NOT EXISTS auth_verification_token (
  identifier TEXT NOT NULL,
  expires    TIMESTAMPTZ NOT NULL,
  token      TEXT NOT NULL,
  PRIMARY KEY (identifier, token)
)`,

`CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         BIGSERIAL PRIMARY KEY,
  token      TEXT UNIQUE NOT NULL,
  user_id    TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

// ─── APP TABLES ─────────────────────────────────────────────────────────────
`CREATE TABLE IF NOT EXISTS projects (
  id               BIGSERIAL PRIMARY KEY,
  project_id       TEXT UNIQUE NOT NULL,
  name             TEXT NOT NULL,
  color            TEXT NOT NULL DEFAULT 'indigo',
  linear_project_id TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ language 'plpgsql'`,

`CREATE TABLE IF NOT EXISTS sessions (
  id           BIGSERIAL PRIMARY KEY,
  project      TEXT NOT NULL,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  session_time TIME,
  raw_chat     TEXT,
  summary      TEXT,
  decisions    JSONB DEFAULT '[]'::jsonb,
  pending      JSONB DEFAULT '[]'::jsonb,
  artifacts    JSONB DEFAULT '[]'::jsonb,
  errors       JSONB DEFAULT '[]'::jsonb,
  continue_at  TEXT,
  status       TEXT NOT NULL DEFAULT 'processing'
               CHECK (status IN ('processing', 'ready', 'failed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE INDEX IF NOT EXISTS idx_sessions_project    ON sessions(project)`,
`CREATE INDEX IF NOT EXISTS idx_sessions_status     ON sessions(status)`,
`CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC)`,

`DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_sessions_updated_at'
  ) THEN
    CREATE TRIGGER update_sessions_updated_at
      BEFORE UPDATE ON sessions
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$`,

`CREATE TABLE IF NOT EXISTS app_settings (
  id            BIGSERIAL PRIMARY KEY,
  setting_key   TEXT NOT NULL UNIQUE,
  setting_value TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_app_settings_updated_at'
  ) THEN
    CREATE TRIGGER update_app_settings_updated_at
      BEFORE UPDATE ON app_settings
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$`,

`INSERT INTO app_settings (setting_key, setting_value)
VALUES ('webhook_url',''), ('github_repo',''), ('github_owner',''), ('github_token','')
ON CONFLICT (setting_key) DO NOTHING`,
];

console.log(`🔌 Conectando a Neon...`);
let ok = 0, fail = 0;
for (const stmt of schema) {
  const label = stmt.trim().split('\n')[0].slice(0, 60);
  try {
    await sql(stmt);
    console.log(`  ✅ ${label}`);
    ok++;
  } catch (e) {
    console.error(`  ❌ ${label}\n     ${e.message}`);
    fail++;
  }
}
console.log(`\n🏁 Migración: ${ok} OK, ${fail} errores`);
