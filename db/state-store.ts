export type StateTable = "life_state" | "game_progress";

type StoredRow = { state_json: string; updated_at: string };

async function neonClient() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  const { neon } = await import("@neondatabase/serverless");
  return neon(databaseUrl);
}

async function ensurePostgresTable(table: StateTable) {
  const sql = await neonClient();
  if (!sql) return null;
  await sql.query(`
    CREATE TABLE IF NOT EXISTS ${table} (
      user_id TEXT PRIMARY KEY NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  return sql;
}

export async function readState(table: StateTable, userId: string): Promise<StoredRow | null> {
  const sql = await ensurePostgresTable(table);
  if (sql) {
    const rows = await sql.query(
      `SELECT state_json, updated_at::text AS updated_at FROM ${table} WHERE user_id = $1`,
      [userId],
    ) as StoredRow[];
    return rows[0] ?? null;
  }
  return null;
}

export async function writeState(table: StateTable, userId: string, stateJson: string) {
  const sql = await ensurePostgresTable(table);
  if (sql) {
    await sql.query(`
      INSERT INTO ${table} (user_id, state_json, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT(user_id) DO UPDATE SET
        state_json = EXCLUDED.state_json,
        updated_at = NOW()
    `, [userId, stateJson]);
    return;
  }

  throw new Error("DATABASE_URL is not configured");
}

export function personalUserId(request: Request) {
  return request.headers.get("oai-authenticated-user-id")
    || request.headers.get("x-life-user-id")
    || process.env.LIFE_OWNER_ID
    || "personal-owner";
}
