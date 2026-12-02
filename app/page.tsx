"use client";

import { useEffect, useMemo, useState } from "react";

type MemberId = "a" | "b";
type ActivityType = "music" | "fitness";
type View = "today" | "week" | "history";
type SyncState = "loading" | "saving" | "saved" | "offline";
type Member = { id: MemberId; name: string; avatar: string; tone: "violet" | "coral" };
type Activity = { id: string; memberId: MemberId; date: string; type: ActivityType; title: string; duration: number; points: number; note: string; createdAt: string };
type Cheer = { id: string; from: MemberId; to: MemberId; date: string };
type DuoState = { version: 2; members: Member[]; activities: Activity[]; weeklyGoals: Record<MemberId, Record<ActivityType, number>>; cheers: Cheer[] };
type CheckinForm = { memberId: MemberId; type: ActivityType; date: string; duration: number; points: number; note: string };

const STORAGE_KEY = "duo-track-state-v2";
const LEGACY_STORAGE_KEY = "life-side-state-v1";
const days = ["一", "二", "三", "四", "五", "六", "日"];
const activityTypes: Record<ActivityType, { label: string; eyebrow: string; points: number; duration: number }> = {
  music: { label: "音乐", eyebrow: "MUSIC", points: 8, duration: 30 },
  fitness: { label: "健身", eyebrow: "FITNESS", points: 10, duration: 60 },
};
const initialState: DuoState = {
  version: 2,
  members: [{ id: "a", name: "psdrbhy", avatar: "P", tone: "violet" }, { id: "b", name: "Magren", avatar: "M", tone: "coral" }],
  activities: [],
  weeklyGoals: { a: { music: 3, fitness: 3 }, b: { music: 3, fitness: 3 } },
  cheers: [],
};

function iso(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function fromIso(value: string) { const [year, month, day] = value.split("-").map(Number); return new Date(year, month - 1, day); }
function mondayOf(date: Date) { const copy = new Date(date); copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7)); copy.setHours(0, 0, 0, 0); return copy; }
function uid() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
function isMemberId(value: unknown): value is MemberId { return value === "a" || value === "b"; }
function isActivityType(value: unknown): value is ActivityType { return value === "music" || value === "fitness"; }

function mergeState(value: unknown): DuoState {
  if (!value || typeof value !== "object") return initialState;
  const input = value as { members?: Member[]; activities?: Array<Record<string, unknown>>; weeklyGoals?: DuoState["weeklyGoals"]; cheers?: Cheer[] };
  const members = initialState.members.map((fallback) => {
    const found = Array.isArray(input.members) ? input.members.find((item) => item?.id === fallback.id) : null;
    const rawName = typeof found?.name === "string" ? found.name.trim().slice(0, 10) : "";
    const legacy = fallback.id === "a" ? ["我"] : ["搭档", "搭子", "搭"];
    const name = rawName && !legacy.includes(rawName) ? rawName : fallback.name;
    return { ...fallback, ...found, id: fallback.id, name, avatar: name.slice(0, 1) } as Member;
  });
  const migratedActivities: Activity[] = Array.isArray(input.activities) ? input.activities.flatMap((row) => {
    const migratedType = row.type === "singing" ? "music" : row.type;
    if (!isActivityType(migratedType) || typeof row.date !== "string") return [];
    const memberId = isMemberId(row.memberId) ? row.memberId : "a";
    return [{ id: typeof row.id === "string" ? row.id : uid(), memberId, date: row.date.slice(0, 10), type: migratedType, title: activityTypes[migratedType].label, duration: Number.isFinite(row.duration) ? Math.max(0, Number(row.duration)) : activityTypes[migratedType].duration, points: Number.isFinite(row.points) ? Math.max(0, Number(row.points)) : activityTypes[migratedType].points, note: typeof row.note === "string" ? row.note.slice(0, 300) : "", createdAt: typeof row.createdAt === "string" ? row.createdAt : new Date().toISOString() }];
  }) : [];
  const goals = input.weeklyGoals;
  const weeklyGoals = {
    a: { music: Number(goals?.a?.music) || initialState.weeklyGoals.a.music, fitness: Number(goals?.a?.fitness) || initialState.weeklyGoals.a.fitness },
    b: { music: Number(goals?.b?.music) || initialState.weeklyGoals.b.music, fitness: Number(goals?.b?.fitness) || initialState.weeklyGoals.b.fitness },
  };
  const cheers = Array.isArray(input.cheers) ? input.cheers.filter((item): item is Cheer => Boolean(item && isMemberId(item.from) && isMemberId(item.to) && typeof item.id === "string" && typeof item.date === "string")) : [];
  return { version: 2, members, activities: migratedActivities, weeklyGoals, cheers };
}

function Icon({ name }: { name: "music" | "fitness" | "check" | "calendar" | "list" | "spark" | "settings" | "plus" }) {
  const paths: Record<typeof name, React.ReactNode> = {
    music: <><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></>,
    fitness: <><path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/></>,
    check: <path d="m5 12 4 4L19 6"/>, calendar: <><path d="M6 2v4M18 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z"/><path d="M7 13h3M14 13h3M7 17h3"/></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></>,
    spark: <><path d="m12 3 1.25 3.75L17 8l-3.75 1.25L12 13l-1.25-3.75L7 8l3.75-1.25L12 3Z"/><path d="m5 14 .75 2.25L8 17l-2.25.75L5 20l-.75-2.25L2 17l2.25-.75L5 14Z"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.6v-.1A1.7 1.7 0 0 0 8 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 3.6 15a1.7 1.7 0 0 0-1.5-1H2v-4h.1A1.7 1.7 0 0 0 3.6 8a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8 3.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V2h4v.1A1.7 1.7 0 0 0 15 3.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 8a1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 2Z"/></>, plus: <path d="M12 5v14M5 12h14"/>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function Home() {
  const today = iso(new Date());
  const [state, setState] = useState<DuoState>(initialState);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>("loading");
  const [view, setView] = useState<View>("today");
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekOffset, setWeekOffset] = useState(0);
  const [modal, setModal] = useState<"checkin" | "settings" | null>(null);
  const [toast, setToast] = useState("");
  const [historyMember, setHistoryMember] = useState<"all" | MemberId>("all");
  const [historyType, setHistoryType] = useState<"all" | ActivityType>("all");
  const [settingsDraft, setSettingsDraft] = useState(initialState);
  const [form, setForm] = useState<CheckinForm>({ memberId: "a", type: "music", date: today, duration: 30, points: 8, note: "" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let local = initialState;
      try { const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY); if (saved) local = mergeState(JSON.parse(saved)); if (!cancelled) setState(local); } catch { /* defaults */ }
      try {
        const response = await fetch("/api/life", { cache: "no-store" }); if (!response.ok) throw new Error("load failed");
        const data = await response.json() as { state: unknown }; if (cancelled) return;
        if (data.state) { setState(mergeState(data.state)); setSync("saved"); }
        else { const savedResponse = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(local) }); const result = await savedResponse.json() as { saved: boolean }; setSync(result.saved ? "saved" : "offline"); }
      } catch { if (!cancelled) setSync("offline"); } finally { if (!cancelled) setReady(true); }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); queueMicrotask(() => setSync("saving"));
    const timer = window.setTimeout(async () => { try { const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(state) }); if (!response.ok) throw new Error("save failed"); const result = await response.json() as { saved: boolean }; setSync(result.saved ? "saved" : "offline"); } catch { setSync("offline"); } }, 600);
    return () => window.clearTimeout(timer);
  }, [state, ready]);

  const weekStart = useMemo(() => { const date = mondayOf(new Date()); date.setDate(date.getDate() + weekOffset * 7); return date; }, [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return date; }), [weekStart]);
  const weekIds = useMemo(() => new Set(weekDays.map(iso)), [weekDays]);
  const thisWeek = state.activities.filter((item) => weekIds.has(item.date));
  const todayActivities = state.activities.filter((item) => item.date === today);
  const selectedActivities = state.activities.filter((item) => item.date === selectedDate);
  const totalPoints = state.activities.reduce((sum, item) => sum + item.points, 0);
  const sharedDays = weekDays.filter((date) => state.members.every((person) => state.activities.some((item) => item.date === iso(date) && item.memberId === person.id))).length;
  const duoStreak = (() => { let count = 0; const cursor = new Date(); const bothDid = (date: Date) => state.members.every((person) => state.activities.some((item) => item.date === iso(date) && item.memberId === person.id)); if (!bothDid(cursor)) cursor.setDate(cursor.getDate() - 1); while (bothDid(cursor)) { count += 1; cursor.setDate(cursor.getDate() - 1); } return count; })();
  const history = state.activities.filter((item) => historyMember === "all" || item.memberId === historyMember).filter((item) => historyType === "all" || item.type === historyType).sort((a, b) => `${b.date}${b.createdAt}`.localeCompare(`${a.date}${a.createdAt}`));
  const person = (id: MemberId) => state.members.find((item) => item.id === id) ?? initialState.members[id === "a" ? 0 : 1];
  function showToast(message: string) { setToast(message); window.setTimeout(() => setToast(""), 2600); }
  function openCheckin(memberId: MemberId, type: ActivityType, date = today) { setForm({ memberId, type, date, duration: activityTypes[type].duration, points: activityTypes[type].points, note: "" }); setModal("checkin"); }
  function addCheckin() { const item: Activity = { id: uid(), memberId: form.memberId, type: form.type, date: form.date, title: activityTypes[form.type].label, duration: Math.max(0, Number(form.duration) || 0), points: Math.max(0, Number(form.points) || activityTypes[form.type].points), note: form.note.trim(), createdAt: new Date().toISOString() }; setState((current) => ({ ...current, activities: [...current.activities, item] })); setModal(null); showToast(`${person(form.memberId).name}完成${activityTypes[form.type].label}打卡，+${item.points} 分`); }
  function quickToggle(memberId: MemberId, type: ActivityType, date = today) { const existing = [...state.activities].reverse().find((item) => item.memberId === memberId && item.type === type && item.date === date); if (existing) { setState((current) => ({ ...current, activities: current.activities.filter((item) => item.id !== existing.id) })); showToast(`已撤销${person(memberId).name}的${activityTypes[type].label}打卡`); return; } const config = activityTypes[type]; const item: Activity = { id: uid(), memberId, type, date, title: config.label, duration: config.duration, points: config.points, note: "快速打卡", createdAt: new Date().toISOString() }; setState((current) => ({ ...current, activities: [...current.activities, item] })); showToast(`${person(memberId).name}完成${config.label}打卡，+${config.points} 分`); }
  function removeCheckin(id: string) { setState((current) => ({ ...current, activities: current.activities.filter((item) => item.id !== id) })); showToast("打卡已撤销，积分同步更新"); }
  function cheer(target: MemberId) { const from: MemberId = target === "a" ? "b" : "a"; if (state.cheers.some((item) => item.from === from && item.to === target && item.date === today)) { showToast("今天已经击过掌啦"); return; } setState((current) => ({ ...current, cheers: [...current.cheers, { id: uid(), from, to: target, date: today }] })); showToast(`已为${person(target).name}送出一个击掌`); }
  function openSettings() { setSettingsDraft(structuredClone(state)); setModal("settings"); }
  function saveSettings() { const members = settingsDraft.members.map((item, index) => { const name = item.name.trim().slice(0, 10) || initialState.members[index].name; return { ...item, name, avatar: name.slice(0, 1) }; }); setState((current) => ({ ...current, members, weeklyGoals: settingsDraft.weeklyGoals })); setModal(null); showToast("双人档案与目标已更新"); }
  function navigate(next: View) { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); }

  return <main className="duo-app">
    <header className="topbar"><button type="button" className="wordmark" onClick={() => navigate("today")}><span className="mark"><i/><i/></span><span><b>DUO / TRACK</b><small>两个人，一起把喜欢的事坚持下去</small></span></button><nav aria-label="主导航"><button type="button" className={view === "today" ? "active" : ""} onClick={() => navigate("today")}>今天</button><button type="button" className={view === "week" ? "active" : ""} onClick={() => navigate("week")}>本周</button><button type="button" className={view === "history" ? "active" : ""} onClick={() => navigate("history")}>动态</button></nav><div className="top-actions"><span className={`sync-state ${sync}`}><i/>{sync === "saved" ? "已同步" : sync === "saving" ? "保存中" : sync === "offline" ? "本机保存" : "读取中"}</span><strong>{totalPoints}<small> PTS</small></strong><button type="button" className="icon-button" aria-label="设置双人档案" onClick={openSettings}><Icon name="settings"/></button></div></header>

    {view === "today" && <><section className="duo-hero"><div><span className="eyebrow"><Icon name="spark"/> TURN IT UP. SHOW UP.</span><h1>别问累不累，<br/><em>问就是你不行。</em></h1><p>音乐开嗓，训练开练。少一点借口，多一次完成——两个人互相点燃，把今天拿下。</p></div><aside><div className="avatar-stack">{state.members.map((item) => <span key={item.id} className={item.tone}>{item.avatar}</span>)}</div><div><small>本周共同完成</small><strong>{thisWeek.length}<em> 次</em></strong></div><div className="hero-rule"/><p><b>{sharedDays}</b> 天并肩完成 · 连续 <b>{duoStreak}</b> 天</p></aside></section>
      <section className="today-board"><div className="section-heading"><div><span>TODAY · {fromIso(today).toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" })}</span><h2>今天打卡</h2></div><p>{todayActivities.length >= 4 ? "今天四格已全部点亮，很棒。" : `已点亮 ${todayActivities.filter((item, index, rows) => rows.findIndex((row) => row.memberId === item.memberId && row.type === item.type) === index).length} / 4 格`}</p></div><div className="member-grid">{state.members.map((member) => { const personWeek = thisWeek.filter((item) => item.memberId === member.id); const goal = state.weeklyGoals[member.id].music + state.weeklyGoals[member.id].fitness; const completedKinds = (["music", "fitness"] as ActivityType[]).filter((type) => todayActivities.some((item) => item.memberId === member.id && item.type === type)); return <article className={`member-card ${member.tone}`} key={member.id}><header><div className="member-id"><span>{member.avatar}</span><div><small>{member.id === "a" ? "PERSON 01" : "PERSON 02"}</small><h3>{member.name}</h3></div></div><div className="week-score"><strong>{personWeek.length}</strong><span>/ {goal} 本周</span></div></header><div className="member-progress"><i style={{ width: `${Math.min(100, personWeek.length / Math.max(1, goal) * 100)}%` }}/></div><div className="checkin-pair">{(["music", "fitness"] as ActivityType[]).map((type) => { const done = completedKinds.includes(type); const config = activityTypes[type]; return <div className={`checkin-tile ${type} ${done ? "done" : ""}`} key={type}><span className="activity-symbol"><Icon name={type}/></span><div><small>{config.eyebrow}</small><b>{config.label}</b><p>{done ? "今天已完成" : `默认 ${config.duration} 分钟`}</p></div><button type="button" className="checkin-action" onClick={() => done ? quickToggle(member.id, type) : openCheckin(member.id, type)} aria-label={`${done ? "撤销" : "填写"}${member.name}的${config.label}打卡`}>{done ? <><Icon name="check"/><span>撤销</span></> : <><span>填写打卡</span><Icon name="plus"/></>}</button></div>; })}</div><footer><button type="button" onClick={() => openCheckin(member.id, completedKinds.includes("music") ? "fitness" : "music")}>详细记录</button><button type="button" onClick={() => cheer(member.id)}>✦ 给{member.name}一个击掌</button></footer></article>; })}</div></section>
      <section className="week-glance"><div className="section-heading compact"><div><span>THIS WEEK</span><h2>两个人的节奏</h2></div><button type="button" className="text-action" onClick={() => navigate("week")}>查看完整周历</button></div><div className="glance-grid">{weekDays.map((date, index) => { const dateId = iso(date); return <button type="button" key={dateId} className={dateId === today ? "today" : ""} onClick={() => { setSelectedDate(dateId); navigate("week"); }}><span>周{days[index]}</span><b>{date.getDate()}</b><div>{state.members.map((member) => <i key={member.id} className={`${member.tone} ${state.activities.some((item) => item.memberId === member.id && item.date === dateId) ? "filled" : ""}`}/>)}</div></button>; })}</div></section></>}

    {view === "week" && <section className="week-page"><div className="page-title"><div><span>WEEKLY BOARD</span><h1>本周打卡板</h1><p>横向看每天，纵向看两个人。点击未完成项目填写详情，已完成项目可撤销。</p></div><div className="week-switcher"><button type="button" onClick={() => setWeekOffset((value) => value - 1)}>上一周</button><strong>{weekStart.toLocaleDateString("zh-CN", { month: "long", day: "numeric" })} — {weekDays[6].toLocaleDateString("zh-CN", { month: "long", day: "numeric" })}</strong><button type="button" onClick={() => setWeekOffset((value) => value + 1)}>下一周</button></div></div><div className="weekly-matrix"><div className="matrix-corner"><span>成员 / 日期</span></div>{weekDays.map((date, index) => <button type="button" key={iso(date)} className={`matrix-day ${iso(date) === today ? "today" : ""}`} onClick={() => setSelectedDate(iso(date))}><span>周{days[index]}</span><b>{date.getDate()}</b></button>)}{state.members.map((member) => <div className="matrix-row" key={member.id}><div className="matrix-person"><span className={member.tone}>{member.avatar}</span><div><b>{member.name}</b><small>{thisWeek.filter((item) => item.memberId === member.id).length} 次完成</small></div></div>{weekDays.map((date) => { const dateId = iso(date); return <div className={`matrix-cell ${dateId === selectedDate ? "selected" : ""}`} key={dateId}>{(["music", "fitness"] as ActivityType[]).map((type) => { const done = state.activities.some((item) => item.memberId === member.id && item.date === dateId && item.type === type); return <button type="button" key={type} className={`${type} ${done ? "done" : ""}`} onClick={() => done ? quickToggle(member.id, type, dateId) : openCheckin(member.id, type, dateId)} title={`${member.name} · ${activityTypes[type].label}${done ? "（点击撤销）" : "（填写详情）"}`}><Icon name={done ? "check" : type}/></button>; })}</div>; })}</div>)}</div><div className="selected-day-panel"><header><div><span>SELECTED DAY</span><h2>{fromIso(selectedDate).toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" })}</h2></div><button type="button" onClick={() => openCheckin("a", "music", selectedDate)}><Icon name="plus"/>补充详细记录</button></header><div className="selected-day-list">{selectedActivities.length === 0 ? <p className="empty-state">这一天还没有记录，点亮上方圆点开始。</p> : selectedActivities.map((item) => <article key={item.id}><span className={`feed-icon ${item.type}`}><Icon name={item.type}/></span><div><b>{person(item.memberId).name} · {activityTypes[item.type].label}</b><small>{item.duration} 分钟{item.note ? ` · ${item.note}` : ""}</small></div><strong>+{item.points}</strong><button type="button" aria-label="撤销记录" onClick={() => removeCheckin(item.id)}>撤销</button></article>)}</div></div></section>}

    {view === "history" && <section className="history-page"><div className="page-title"><div><span>DUO ACTIVITY</span><h1>我们的动态</h1><p>所有投入都留在这里，能看见，也随时能够撤销。</p></div><button type="button" className="primary-action" onClick={() => openCheckin("a", "music")}><Icon name="plus"/>新增记录</button></div><div className="stats-strip">{state.members.map((member) => { const rows = state.activities.filter((item) => item.memberId === member.id); return <article key={member.id}><span className={member.tone}>{member.avatar}</span><div><small>{member.name}累计完成</small><strong>{rows.length}<em> 次</em></strong></div><p>{rows.reduce((sum, item) => sum + item.duration, 0)} 分钟</p></article>; })}<article className="together-stat"><span>✦</span><div><small>共同活跃日</small><strong>{new Set(state.activities.map((item) => item.date).filter((date) => state.members.every((member) => state.activities.some((item) => item.date === date && item.memberId === member.id)))).size}<em> 天</em></strong></div><p>{state.cheers.length} 次击掌</p></article></div><div className="history-layout"><aside><div><span>成员</span>{(["all", "a", "b"] as const).map((id) => <button type="button" key={id} className={historyMember === id ? "active" : ""} onClick={() => setHistoryMember(id)}>{id === "all" ? "全部成员" : person(id).name}</button>)}</div><div><span>类型</span>{(["all", "music", "fitness"] as const).map((type) => <button type="button" key={type} className={historyType === type ? "active" : ""} onClick={() => setHistoryType(type)}>{type === "all" ? "全部类型" : activityTypes[type].label}</button>)}</div></aside><div className="activity-feed">{history.length === 0 ? <p className="empty-state">筛选范围内还没有打卡记录。</p> : history.map((item) => <article key={item.id}><time><b>{fromIso(item.date).getDate()}</b><span>{fromIso(item.date).toLocaleDateString("zh-CN", { month: "short" })}</span></time><span className={`feed-icon ${item.type}`}><Icon name={item.type}/></span><div className="feed-copy"><small>{person(item.memberId).name} · {activityTypes[item.type].eyebrow}</small><b>{activityTypes[item.type].label}打卡</b><p>{item.duration} 分钟{item.note && item.note !== "快速打卡" ? ` · ${item.note}` : ""}</p></div><strong className="feed-points">+{item.points} PTS</strong><button type="button" className="remove-link" onClick={() => removeCheckin(item.id)}>撤销</button></article>)}</div></div></section>}

    <nav className="mobile-nav" aria-label="移动端导航"><button type="button" className={view === "today" ? "active" : ""} onClick={() => navigate("today")}><Icon name="check"/><span>今天</span></button><button type="button" className={view === "week" ? "active" : ""} onClick={() => navigate("week")}><Icon name="calendar"/><span>本周</span></button><button type="button" className={view === "history" ? "active" : ""} onClick={() => navigate("history")}><Icon name="list"/><span>动态</span></button><button type="button" onClick={openSettings}><Icon name="settings"/><span>设置</span></button></nav>
    {toast && <div className="toast" role="status"><span><Icon name="check"/></span>{toast}<button type="button" aria-label="关闭提示" onClick={() => setToast("")}>×</button></div>}
    {modal && <div className="modal-layer" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setModal(null); }}><section className={`modal-card ${modal}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><span>{modal === "checkin" ? "NEW CHECK-IN" : "DUO SETTINGS"}</span><h2 id="modal-title">{modal === "checkin" ? "记录一次投入" : "设置两个人的档案"}</h2></div><button type="button" aria-label="关闭" onClick={() => setModal(null)}>×</button></header>{modal === "checkin" && <><div className="segmented people-segment">{state.members.map((member) => <button type="button" key={member.id} className={form.memberId === member.id ? `active ${member.tone}` : ""} onClick={() => setForm({ ...form, memberId: member.id })}><span>{member.avatar}</span>{member.name}</button>)}</div><div className="activity-select">{(["music", "fitness"] as ActivityType[]).map((type) => <button type="button" key={type} className={form.type === type ? `active ${type}` : ""} onClick={() => setForm({ ...form, type, duration: activityTypes[type].duration, points: activityTypes[type].points })}><Icon name={type}/><span><small>{activityTypes[type].eyebrow}</small><b>{activityTypes[type].label}</b></span></button>)}</div><div className="form-grid"><label>日期<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })}/></label><label>时长（分钟）<input type="number" min="0" value={form.duration} onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })}/></label><label>本次积分<input type="number" min="0" value={form.points} onChange={(event) => setForm({ ...form, points: Number(event.target.value) })}/></label></div><label>一句记录<textarea rows={3} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="练了什么、唱了什么，或今天的感受"/></label><button type="button" className="submit-button" onClick={addCheckin}>完成打卡 · +{form.points} 分</button></>}{modal === "settings" && <><p className="modal-intro">名字和每周目标都可以随时调整，已有记录会继续保留。</p><div className="settings-members">{settingsDraft.members.map((member) => <article key={member.id} className={member.tone}><div className="settings-name"><span>{member.name.slice(0, 1) || "·"}</span><label>{member.id === "a" ? "成员 01" : "成员 02"}<input value={member.name} maxLength={10} onChange={(event) => setSettingsDraft((current) => ({ ...current, members: current.members.map((item) => item.id === member.id ? { ...item, name: event.target.value } : item) }))}/></label></div><div className="goal-fields"><label><Icon name="music"/>音乐 / 周<input type="number" min="1" max="14" value={settingsDraft.weeklyGoals[member.id].music} onChange={(event) => setSettingsDraft((current) => ({ ...current, weeklyGoals: { ...current.weeklyGoals, [member.id]: { ...current.weeklyGoals[member.id], music: Math.max(1, Number(event.target.value) || 1) } } }))}/></label><label><Icon name="fitness"/>健身 / 周<input type="number" min="1" max="14" value={settingsDraft.weeklyGoals[member.id].fitness} onChange={(event) => setSettingsDraft((current) => ({ ...current, weeklyGoals: { ...current.weeklyGoals, [member.id]: { ...current.weeklyGoals[member.id], fitness: Math.max(1, Number(event.target.value) || 1) } } }))}/></label></div></article>)}</div><button type="button" className="submit-button" onClick={saveSettings}>保存双人设置</button></>}</section></div>}
  </main>;
}
