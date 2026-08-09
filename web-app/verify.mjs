import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';
const sql = neon(readFileSync('.env','utf8').match(/DATABASE_URL=(.+)/)?.[1]?.trim());
const tables = ['app_settings','auth_users','auth_accounts','projects','sessions','password_reset_tokens'];
for (const t of tables) {
  const [{ count }] = await sql(`SELECT COUNT(*)::int AS count FROM ${t}`);
  console.log(`  ${t.padEnd(28)} ${count} rows`);
}
