import { personalUserId, readState, writeState } from "@/db/state-store";

export const runtime = "nodejs";
type MemberId = "a" | "b";
type ActivityType = "music" | "fitness";
type Member = { id: MemberId; name: string; avatar: string; tone: "violet" | "coral" };
type Activity = { id: string; memberId: MemberId; date: string; type: ActivityType; title: string; duration: number; points: number; note: string; createdAt: string };
type Cheer = { id: string; from: MemberId; to: MemberId; date: string };
type DuoState = { version: 2; members: Member[]; activities: Activity[]; weeklyGoals: Record<MemberId, Record<ActivityType, number>>; cheers: Cheer[] };

const defaults: DuoState = { version: 2, members: [{ id: "a", name: "psdrbhy", avatar: "P", tone: "violet" }, { id: "b", name: "Magren", avatar: "M", tone: "coral" }], activities: [], weeklyGoals: { a: { music: 3, fitness: 3 }, b: { music: 3, fitness: 3 } }, cheers: [] };
const text = (value: unknown, fallback = "", max = 120) => typeof value === "string" ? value.slice(0, max) : fallback;
const number = (value: unknown, fallback = 0, max = 100000) => Number.isFinite(value) ? Math.max(0, Math.min(max, Number(value))) : fallback;
const isMemberId = (value: unknown): value is MemberId => value === "a" || value === "b";
const isActivityType = (value: unknown): value is ActivityType => value === "music" || value === "fitness";

function normalize(value: unknown): DuoState | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Partial<DuoState> & { activities?: unknown[] };
  const members = defaults.members.map((fallback) => {
    const item = Array.isArray(input.members) ? input.members.find((row) => row?.id === fallback.id) : null;
    const rawName = text(item?.name, "", 10).trim();
    const legacy = fallback.id === "a" ? ["我"] : ["搭档", "搭子", "搭"];
    const name = rawName && !legacy.includes(rawName) ? rawName : fallback.name;
    return { ...fallback, name, avatar: name.slice(0, 1) };
  });
  const activities = Array.isArray(input.activities) ? input.activities.slice(-2000).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const migratedType = row.type === "singing" ? "music" : row.type;
    if (!text(row.id) || !text(row.date) || !isActivityType(migratedType)) return [];
    return [{ id: text(row.id, "", 80), memberId: isMemberId(row.memberId) ? row.memberId : "a", date: text(row.date, "", 10), type: migratedType, title: migratedType === "music" ? "音乐" : "健身", duration: number(row.duration, 0, 1440), points: number(row.points, migratedType === "music" ? 8 : 10, 1000), note: text(row.note, "", 300), createdAt: text(row.createdAt, new Date(0).toISOString(), 40) }];
  }) : [];
  const goals = input.weeklyGoals;
  const weeklyGoals = { a: { music: number(goals?.a?.music, 3, 14) || 1, fitness: number(goals?.a?.fitness, 3, 14) || 1 }, b: { music: number(goals?.b?.music, 3, 14) || 1, fitness: number(goals?.b?.fitness, 3, 14) || 1 } };
  const cheers = Array.isArray(input.cheers) ? input.cheers.slice(-1000).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    if (!text(row.id) || !text(row.date) || !isMemberId(row.from) || !isMemberId(row.to)) return [];
    return [{ id: text(row.id, "", 80), from: row.from, to: row.to, date: text(row.date, "", 10) }];
  }) : [];
  return { version: 2, members, activities, weeklyGoals, cheers };
}

export async function GET(request: Request) {
  const row = await readState("life_state", personalUserId(request));
  if (!row) return Response.json({ state: null });
  try { return Response.json({ state: normalize(JSON.parse(row.state_json)), updatedAt: row.updated_at }); }
  catch { return Response.json({ state: null }); }
}

export async function POST(request: Request) {
  const state = normalize(await request.json());
  if (!state) return Response.json({ error: "Invalid duo state" }, { status: 400 });
  const saved = await writeState("life_state", personalUserId(request), JSON.stringify(state));
  return Response.json({ saved, storage: saved ? "postgres" : "browser" });
}
