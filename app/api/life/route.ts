import { env } from "cloudflare:workers";

type Activity = { id: string; date: string; type: string; title: string; duration: number; intensity: string; points: number; note: string; createdAt: string };
type Plan = { id: string; date: string; type: string; title: string; done: boolean };
type Reward = { id: string; title: string; cost: number; icon: string };
type Redemption = { id: string; rewardId: string; title: string; cost: number; date: string };
type CatalogItem = { id: string; title: string; icon: string; points: number; color: string };
type Routine = { id: string; day: number; title: string; detail: string };
type LifeState = { activities: Activity[]; plans: Plan[]; rewards: Reward[]; redemptions: Redemption[]; customCatalog: CatalogItem[]; goals: Record<string, number>; dailyGoal: number; routines: Record<string, Routine[]> };

async function ensureSchema() {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS life_state (
      user_id TEXT PRIMARY KEY NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

function userId(request: Request) {
  return request.headers.get("oai-authenticated-user-id") || "local-preview-owner";
}

const text = (value: unknown, fallback = "", max = 120) => typeof value === "string" ? value.slice(0, max) : fallback;
const number = (value: unknown, fallback = 0, max = 100000) => Number.isFinite(value) ? Math.max(0, Math.min(max, Number(value))) : fallback;

function normalize(value: unknown): LifeState | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Partial<LifeState>;
  const activities = Array.isArray(input.activities) ? input.activities.slice(-1000).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Activity>;
    if (!text(row.id) || !text(row.date) || !text(row.type)) return [];
    return [{ id:text(row.id,"",80), date:text(row.date,"",10), type:text(row.type,"",60), title:text(row.title,"未命名活动",60), duration:number(row.duration,0,1440), intensity:text(row.intensity,"normal",20), points:number(row.points,0,1000), note:text(row.note,"",500), createdAt:text(row.createdAt,new Date(0).toISOString(),40) }];
  }) : [];
  const plans = Array.isArray(input.plans) ? input.plans.slice(-500).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Plan>;
    if (!text(row.id) || !text(row.date)) return [];
    return [{ id:text(row.id,"",80), date:text(row.date,"",10), type:text(row.type,"custom",60), title:text(row.title,"生活安排",60), done:Boolean(row.done) }];
  }) : [];
  const rewards = Array.isArray(input.rewards) ? input.rewards.slice(-100).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Reward>;
    if (!text(row.id) || !text(row.title)) return [];
    return [{ id:text(row.id,"",80), title:text(row.title,"",80), cost:number(row.cost,10,100000), icon:text(row.icon,"🎁",8) }];
  }) : [];
  const redemptions = Array.isArray(input.redemptions) ? input.redemptions.slice(-500).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Redemption>;
    if (!text(row.id) || !text(row.title)) return [];
    return [{ id:text(row.id,"",80), rewardId:text(row.rewardId,"",80), title:text(row.title,"",80), cost:number(row.cost,0,100000), date:text(row.date,"",10) }];
  }) : [];
  const customCatalog = Array.isArray(input.customCatalog) ? input.customCatalog.slice(-50).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<CatalogItem>;
    if (!text(row.id) || !text(row.title)) return [];
    return [{ id:text(row.id,"",80), title:text(row.title,"",40), icon:text(row.icon,"新",8), points:number(row.points,5,1000), color:text(row.color,"lime",20) }];
  }) : [];
  const goals = Object.fromEntries(Object.entries(input.goals ?? {}).slice(0,100).map(([key,value]) => [text(key,"",60), number(value,0,20)]));
  const routines = Object.fromEntries(Object.entries(input.routines ?? {}).slice(0,100).map(([key,items]) => [text(key,"",60), Array.isArray(items) ? items.slice(-100).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Partial<Routine>;
    if (!text(row.id) || !text(row.title)) return [];
    return [{ id:text(row.id,"",80), day:number(row.day,0,6), title:text(row.title,"",80), detail:text(row.detail,"",300) }];
  }) : []]));
  return { activities, plans, rewards, redemptions, customCatalog, goals, routines, dailyGoal:number(input.dailyGoal,30,1000) };
}

export async function GET(request: Request) {
  await ensureSchema();
  const row = await env.DB.prepare("SELECT state_json, updated_at FROM life_state WHERE user_id = ?").bind(userId(request)).first<{ state_json:string; updated_at:string }>();
  if (!row) return Response.json({ state:null });
  try { return Response.json({ state:normalize(JSON.parse(row.state_json)), updatedAt:row.updated_at }); }
  catch { return Response.json({ state:null }); }
}

export async function POST(request: Request) {
  const state = normalize(await request.json());
  if (!state) return Response.json({ error:"Invalid life state" }, { status:400 });
  await ensureSchema();
  await env.DB.prepare(`
    INSERT INTO life_state (user_id, state_json, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = CURRENT_TIMESTAMP
  `).bind(userId(request), JSON.stringify(state)).run();
  return Response.json({ saved:true });
}
