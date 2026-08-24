import { env } from "cloudflare:workers";

type StoredProgress = {
  completed: Record<string, boolean>;
  protein: boolean[];
  stage: "5-6" | "7+";
  meal: string;
  streak: number;
  totalWins: number;
  draw: string;
  energy: "low" | "normal" | "high";
  logs: Record<string, { weight: string; reps: string; note: string }>;
  rewardHistory: string[];
  weeklyHistory: Array<{ date: string; score: number; success: boolean }>;
};

const taskIds = new Set(["mon", "tue", "wed", "thu", "fri", "sat"]);

async function ensureSchema() {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS game_progress (
      user_id TEXT PRIMARY KEY NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

function currentUserId(request: Request) {
  return request.headers.get("oai-authenticated-user-id") || "local-preview-owner";
}

function normalizeProgress(value: unknown): StoredProgress | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Partial<StoredProgress>;
  const completed = Object.fromEntries(
    Object.entries(input.completed ?? {})
      .filter(([id, done]) => taskIds.has(id) && typeof done === "boolean"),
  );
  const protein = Array.isArray(input.protein)
    ? input.protein.slice(0, 7).map(Boolean)
    : [];
  while (protein.length < 7) protein.push(false);

  return {
    completed,
    protein,
    stage: input.stage === "7+" ? "7+" : "5-6",
    meal: typeof input.meal === "string" ? input.meal.slice(0, 30) : "火锅",
    streak: Number.isFinite(input.streak) ? Math.max(0, Math.floor(input.streak as number)) : 0,
    totalWins: Number.isFinite(input.totalWins) ? Math.max(0, Math.floor(input.totalWins as number)) : 0,
    draw: typeof input.draw === "string" ? input.draw.slice(0, 100) : "",
    energy: input.energy === "low" || input.energy === "high" ? input.energy : "normal",
    logs: Object.fromEntries(
      Object.entries(input.logs ?? {})
        .filter(([id, log]) => taskIds.has(id) && log && typeof log === "object")
        .map(([id, log]) => {
          const item = log as { weight?: unknown; reps?: unknown; note?: unknown };
          return [id, {
            weight: typeof item.weight === "string" ? item.weight.slice(0, 30) : "",
            reps: typeof item.reps === "string" ? item.reps.slice(0, 30) : "",
            note: typeof item.note === "string" ? item.note.slice(0, 300) : "",
          }];
        }),
    ),
    rewardHistory: Array.isArray(input.rewardHistory)
      ? input.rewardHistory.filter((item): item is string => typeof item === "string").slice(-20).map((item) => item.slice(0, 100))
      : [],
    weeklyHistory: Array.isArray(input.weeklyHistory)
      ? input.weeklyHistory.slice(-12).flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const week = item as { date?: unknown; score?: unknown; success?: unknown };
          if (typeof week.date !== "string" || !Number.isFinite(week.score)) return [];
          return [{ date: week.date.slice(0, 20), score: Math.max(0, Math.min(6, Number(week.score))), success: Boolean(week.success) }];
        })
      : [],
  };
}

export async function GET(request: Request) {
  await ensureSchema();
  const row = await env.DB.prepare(
    "SELECT state_json, updated_at FROM game_progress WHERE user_id = ?",
  ).bind(currentUserId(request)).first<{ state_json: string; updated_at: string }>();

  if (!row) return Response.json({ progress: null });

  try {
    return Response.json({ progress: normalizeProgress(JSON.parse(row.state_json)), updatedAt: row.updated_at });
  } catch {
    return Response.json({ progress: null });
  }
}

export async function POST(request: Request) {
  const progress = normalizeProgress(await request.json());
  if (!progress) return Response.json({ error: "Invalid progress data" }, { status: 400 });

  await ensureSchema();
  await env.DB.prepare(`
    INSERT INTO game_progress (user_id, state_json, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(user_id) DO UPDATE SET
      state_json = excluded.state_json,
      updated_at = CURRENT_TIMESTAMP
  `).bind(currentUserId(request), JSON.stringify(progress)).run();

  return Response.json({ saved: true });
}
