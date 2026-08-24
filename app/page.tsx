"use client";

import { useEffect, useMemo, useState } from "react";

type Task = { id: string; day: string; shortDay: string; title: string; detail: string; points: number; main?: boolean; icon: string };
type TrainingLog = { weight: string; reps: string; note: string };
type WeekRecord = { date: string; score: number; success: boolean };
type GameState = {
  completed: Record<string, boolean>;
  protein: boolean[];
  stage: "5-6" | "7+";
  meal: string;
  streak: number;
  totalWins: number;
  draw: string;
  energy: "low" | "normal" | "high";
  logs: Record<string, TrainingLog>;
  rewardHistory: string[];
  weeklyHistory: WeekRecord[];
};

const STORAGE_KEY = "v-level-fitness-game-v1";
const tasks: Task[] = [
  { id: "mon", day: "周一", shortDay: "MON", title: "推 · 主线", detail: "胸 + 肩中束 + 三头", points: 1, main: true, icon: "↗" },
  { id: "tue", day: "周二", shortDay: "TUE", title: "Zone 2", detail: "30-40 分钟有氧 + 轻拉伸", points: 0.5, icon: "◌" },
  { id: "wed", day: "周三", shortDay: "WED", title: "拉 · 主线", detail: "背阔 + 上背 + 二头 + 后链", points: 1, main: true, icon: "⇥" },
  { id: "thu", day: "周四", shortDay: "THU", title: "Zone 2 + 核心", detail: "有氧 + 前锯肌 / 核心小模块", points: 0.5, icon: "◎" },
  { id: "fri", day: "周五", shortDay: "FRI", title: "腿与腹 · 主线", detail: "腿 + 腹 + 少量肩中束", points: 1, main: true, icon: "⇅" },
  { id: "sat", day: "周六", shortDay: "SAT", title: "V 型专项", detail: "肩中束 + 背阔 + 胸", points: 1, icon: "V" },
];
const initialState: GameState = {
  completed: {}, protein: Array(7).fill(false), stage: "5-6", meal: "火锅", streak: 0, totalWins: 0, draw: "",
  energy: "normal", logs: {}, rewardHistory: [], weeklyHistory: [],
};
const nonFoodRewards = ["看一部一直想看的电影", "痛快打游戏一晚上", "买一个健身小配件", "安排一次轻松出游", "买一件喜欢的小物", "留出一个完全自由的晚上"];

function mergeState(value: Partial<GameState>): GameState {
  return {
    ...initialState,
    ...value,
    completed: value.completed ?? {},
    protein: value.protein?.length === 7 ? value.protein : initialState.protein,
    logs: value.logs ?? {},
    rewardHistory: value.rewardHistory ?? [],
    weeklyHistory: value.weeklyHistory ?? [],
  };
}

export default function Home() {
  const [state, setState] = useState<GameState>(initialState);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const [syncStatus, setSyncStatus] = useState<"loading" | "saving" | "saved" | "offline">("loading");
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [logDraft, setLogDraft] = useState<TrainingLog>({ weight: "", reps: "", note: "" });
  const [celebrate, setCelebrate] = useState(0);
  const [activePanel, setActivePanel] = useState<"quest" | "history">("quest");

  useEffect(() => {
    let cancelled = false;
    async function loadProgress() {
      let localState = initialState;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          localState = mergeState(JSON.parse(saved) as Partial<GameState>);
          if (!cancelled) setState(localState);
        }
      } catch { /* Continue with a clean local cache. */ }
      try {
        const response = await fetch("/api/progress", { cache: "no-store" });
        if (!response.ok) throw new Error("Load failed");
        const data = await response.json() as { progress: GameState | null };
        if (cancelled) return;
        if (data.progress) setState(mergeState(data.progress));
        else await fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(localState) });
        setSyncStatus("saved");
      } catch { if (!cancelled) setSyncStatus("offline"); }
      finally { if (!cancelled) setReady(true); }
    }
    void loadProgress();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setSyncStatus("saving");
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(state) });
        if (!response.ok) throw new Error("Save failed");
        setSyncStatus("saved");
      } catch { setSyncStatus("offline"); }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [state, ready]);

  const game = useMemo(() => {
    const taskScore = tasks.reduce((sum, task) => sum + (state.completed[task.id] ? task.points : 0), 0);
    const proteinDays = state.protein.filter(Boolean).length;
    const score = taskScore + (proteinDays >= 5 ? 1 : 0);
    const mainCount = tasks.filter((task) => task.main && state.completed[task.id]).length;
    const completedCount = tasks.filter((task) => state.completed[task.id]).length;
    const mainWin = mainCount === 3;
    const lifetimeXp = state.totalWins * 600 + Math.round(score * 100);
    const level = Math.floor(lifetimeXp / 500) + 1;
    const levelXp = lifetimeXp % 500;
    const completion = Math.round(((completedCount + Math.min(proteinDays, 5) / 5) / 7) * 100);
    return { score, proteinDays, mainCount, completedCount, mainWin, mealUnlocked: mainWin || score >= 4, extraUnlocked: score >= 5, lifetimeXp, level, levelXp, completion };
  }, [state]);

  const update = (next: Partial<GameState>) => setState((current) => ({ ...current, ...next }));
  const toggleTask = (id: string) => {
    const becomingDone = !state.completed[id];
    setState((current) => ({ ...current, completed: { ...current.completed, [id]: !current.completed[id] } }));
    if (becomingDone) {
      setCelebrate((value) => value + 1);
      setToast(`任务完成，获得 +${tasks.find((task) => task.id === id)?.points ?? 0} 分`);
      window.setTimeout(() => setCelebrate(0), 900);
    } else setToast("已撤销本次打卡");
  };
  const toggleProtein = (index: number) => {
    setState((current) => { const protein = [...current.protein]; protein[index] = !protein[index]; return { ...current, protein }; });
  };
  const openLog = (task: Task) => { setActiveTask(task); setLogDraft(state.logs[task.id] ?? { weight: "", reps: "", note: "" }); };
  const saveLog = () => {
    if (!activeTask) return;
    setState((current) => ({ ...current, logs: { ...current.logs, [activeTask.id]: logDraft } }));
    setActiveTask(null);
    setToast("训练记录已保存到数据库");
  };
  const pickReward = (slot: number) => {
    if (!game.extraUnlocked) return;
    const available = nonFoodRewards.filter((item) => item !== state.draw);
    const reward = available[(slot * 2 + state.totalWins + Math.round(game.score)) % available.length];
    update({ draw: reward, rewardHistory: [...state.rewardHistory, reward].slice(-20) });
    setCelebrate((value) => value + 1);
    setToast("隐藏奖励已收入奖励库");
    window.setTimeout(() => setCelebrate(0), 900);
  };
  const settleWeek = () => {
    const success = game.mealUnlocked;
    const nextStreak = success ? state.streak + 1 : 0;
    const record = { date: new Date().toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }), score: game.score, success };
    setState((current) => ({ ...current, completed: {}, protein: Array(7).fill(false), streak: nextStreak, totalWins: success ? current.totalWins + 1 : current.totalWins, draw: "", weeklyHistory: [...current.weeklyHistory, record].slice(-12) }));
    setToast(success ? `本周通关！连续胜利 ${nextStreak} 周，获得 600 XP。` : "本周已结算。连胜归零，但经验不会消失。");
  };
  const resetWeek = () => { setState((current) => ({ ...current, completed: {}, protein: Array(7).fill(false), draw: "" })); setToast("本周记录已清空，长期战绩保留。"); };

  const scoreLabel = Number.isInteger(game.score) ? game.score.toFixed(0) : game.score.toFixed(1);
  const progress = Math.min(100, (game.score / 6) * 100);
  const energyCopy = state.energy === "low" ? "恢复优先：动作稳定，RIR 2-3" : state.energy === "high" ? "火力充足：最后一组可接近力竭" : "标准推进：大部分正式组保留 1-2 次余力";
  const achievements = [
    { icon: "⚡", name: "启动引擎", desc: "完成任意任务", on: game.completedCount > 0 },
    { icon: "V", name: "主线征服者", desc: "完成三次主线", on: game.mainWin },
    { icon: "P", name: "蛋白猎手", desc: "一周达标五天", on: game.proteinDays >= 5 },
    { icon: "4", name: "奖励解锁", desc: "单周达到四分", on: game.mealUnlocked },
    { icon: "★", name: "黄金周", desc: "单周达到五分", on: game.extraUnlocked },
    { icon: "∞", name: "连胜引擎", desc: "连续通关四周", on: state.streak >= 4 },
  ];
  const chartWeeks = [...state.weeklyHistory, { date: "本周", score: game.score, success: game.mealUnlocked }].slice(-8);

  return (
    <main className="site-shell">
      {celebrate > 0 && <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={`${celebrate}-${index}`} style={{ "--i": index } as React.CSSProperties} />)}</div>}
      <header className="topbar">
        <a className="brand" href="#top" aria-label="V Level 首页"><span className="brand-mark">V</span><span><b>V / LEVEL</b><small>体型养成游戏</small></span></a>
        <nav aria-label="页面导航"><a href="#command">指挥舱</a><a href="#missions">任务</a><a href="#rewards">奖励</a><a href="#season">赛季</a></nav>
        <div className="top-actions"><span className={`sync-status ${syncStatus}`}><i />{syncStatus === "saved" ? "数据库已保存" : syncStatus === "saving" ? "正在保存" : syncStatus === "offline" ? "离线缓存" : "正在读取"}</span><div className="top-streak"><span>🔥</span><b>{state.streak}</b> 周连胜</div></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span>SEASON 01</span> V-SHAPE QUEST</div>
          <h1>不是硬撑半年。<br /><em>只赢下这一周。</em></h1>
          <p>每一次训练都是任务，每一次坚持都在升级。完成主线、收集成就、开启奖励，把体型改变变成一场长期游戏。</p>
          <div className="hero-controls"><label>当前阶段<select value={state.stage} onChange={(event) => update({ stage: event.target.value as GameState["stage"] })}><option value="5-6">第 5-6 周 · 适应期</option><option value="7+">第 7 周起 · 完整训练量</option></select></label><div className="energy-picker" aria-label="今日状态">{(["low", "normal", "high"] as const).map((energy) => <button key={energy} type="button" className={state.energy === energy ? "active" : ""} onClick={() => update({ energy })}>{energy === "low" ? "恢复" : energy === "normal" ? "标准" : "火力"}</button>)}</div></div>
          <div className="energy-copy"><span>今日策略</span>{energyCopy}</div>
        </div>
        <div className="score-orbit" aria-label={`本周积分 ${scoreLabel} 分，共 6 分`}><div className="score-ring" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}><div className="score-center"><span>LEVEL {game.level}</span><strong>{scoreLabel}</strong><small>/ 6 PTS</small></div></div><div className="orbit-note note-a"><b>{game.mainCount}/3</b><span>主线</span></div><div className="orbit-note note-b"><b>{game.proteinDays}/7</b><span>蛋白</span></div></div>
      </section>

      <section className="command-deck" id="command">
        <article className="level-card"><div><span>PLAYER LEVEL</span><strong>LV.{game.level}</strong></div><div className="xp-line"><span><b>{game.levelXp}</b> / 500 XP</span><div><i style={{ width: `${game.levelXp / 5}%` }} /></div></div></article>
        <article><span>本周完成度</span><strong>{game.completion}%</strong><small>{game.completedCount} 个训练任务已完成</small></article>
        <article><span>累计通关</span><strong>{state.totalWins}</strong><small>成功结算的训练周</small></article>
        <article><span>成就收集</span><strong>{achievements.filter((item) => item.on).length}/6</strong><small>继续完成任务解锁</small></article>
      </section>

      <section className="game-grid">
        <div className="mission-panel" id="missions">
          <div className="section-heading"><div><span>01 / WEEKLY MISSIONS</span><h2>任务作战室</h2></div><div className="view-switch"><button type="button" className={activePanel === "quest" ? "active" : ""} onClick={() => setActivePanel("quest")}>任务</button><button type="button" className={activePanel === "history" ? "active" : ""} onClick={() => setActivePanel("history")}>战报</button></div></div>
          {activePanel === "quest" ? <>
            <div className="task-list">{tasks.map((task) => {
              const done = Boolean(state.completed[task.id]);
              const detail = task.id === "sat" && state.stage === "5-6" ? "适应期：每个动作少 1 组，或去掉最后一个辅助动作" : task.detail;
              const hasLog = Boolean(state.logs[task.id]?.weight || state.logs[task.id]?.reps || state.logs[task.id]?.note);
              return <div className={`task-row ${done ? "done" : ""}`} key={task.id}><button className="task-main" type="button" aria-pressed={done} onClick={() => toggleTask(task.id)}><span className="task-icon">{task.icon}</span><span className="day-box"><small>{task.shortDay}</small><b>{task.day}</b></span><span className="task-copy"><strong>{task.title}</strong><small>{detail}</small></span><span className="task-point">+{task.points}</span><span className="task-check" aria-hidden="true">{done ? "✓" : ""}</span></button><button className={`log-button ${hasLog ? "has-log" : ""}`} type="button" onClick={() => openLog(task)}>{hasLog ? "已记录" : "训练记录"}</button></div>;
            })}</div>
            <div className="protein-block"><div className="protein-title"><div><span>蛋白质连击</span><small>135-145 g / 天 · 达标 5 天获得 1 分</small></div><b>{game.proteinDays >= 5 ? "+1 分已获得" : `${game.proteinDays} / 5 天`}</b></div><div className="protein-days">{["一", "二", "三", "四", "五", "六", "日"].map((day, index) => <button key={day} type="button" aria-label={`周${day}蛋白质达标`} aria-pressed={state.protein[index]} className={state.protein[index] ? "active" : ""} onClick={() => toggleProtein(index)}><span>{state.protein[index] ? "✓" : index + 1}</span><small>周{day}</small></button>)}</div></div>
          </> : <div className="battle-report"><div className="history-chart">{chartWeeks.map((week, index) => <div className="history-bar" key={`${week.date}-${index}`}><div><i className={week.success ? "success" : ""} style={{ height: `${Math.max(8, week.score / 6 * 100)}%` }}><b>{week.score}</b></i></div><span>{week.date}</span></div>)}</div><div className="report-copy"><span>最近 {chartWeeks.length} 周</span><strong>{state.weeklyHistory.filter((week) => week.success).length} 次通关</strong><p>结算每一周后，积分和通关结果会自动进入战报。</p></div></div>}
        </div>

        <aside className="reward-panel" id="rewards">
          <div className="section-heading light"><div><span>02 / REWARD LAB</span><h2>奖励实验室</h2></div></div>
          <div className="level-track"><div className={game.mainWin ? "unlocked" : ""}><span>01</span><p><b>主线胜利</b><small>周一、三、五完成</small></p><i>{game.mainWin ? "✓" : "○"}</i></div><div className={game.mealUnlocked ? "unlocked" : ""}><span>02</span><p><b>计划内奖励餐</b><small>主线胜利或达到 4 分</small></p><i>{game.mealUnlocked ? "✓" : "○"}</i></div><div className={game.extraUnlocked ? "unlocked" : ""}><span>03</span><p><b>神秘奖励三选一</b><small>达到 5 分</small></p><i>{game.extraUnlocked ? "✓" : "○"}</i></div></div>
          <div className={`reward-ticket ${game.mealUnlocked ? "unlocked" : ""}`}><span>THIS WEEK&apos;S REWARD</span><h3>{game.mealUnlocked ? `${state.meal} 已解锁` : "奖励尚未解锁"}</h3><label>奖励餐选择<select value={state.meal} onChange={(event) => update({ meal: event.target.value })}>{["火锅", "烤肉", "汉堡", "披萨", "麻辣烫", "日料", "炸鸡"].map((meal) => <option key={meal}>{meal}</option>)}</select></label></div>
          <div className={`mystery-deck ${game.extraUnlocked ? "ready" : ""}`}><div className="deck-head"><span>隐藏奖励</span><small>{game.extraUnlocked ? "挑一张牌" : "5 分后开启"}</small></div><div className="mystery-cards">{[0, 1, 2].map((slot) => <button type="button" key={slot} disabled={!game.extraUnlocked} onClick={() => pickReward(slot)}><span>?</span><small>0{slot + 1}</small></button>)}</div>{state.draw && <div className="draw-result"><span>本周抽到</span><strong>🎁 {state.draw}</strong></div>}</div>
          <details><summary>奖励餐的 4 条游戏规则</summary><ol><li><b>一顿，不是一天。</b>别从早餐一路奖励到宵夜。</li><li><b>满足，不是撑。</b>正常吃喜欢的分量。</li><li><b>蛋白照样吃。</b>肉 + 主食 + 喜欢的东西。</li><li><b>第二天正常吃。</b>不靠断食“赎罪”。</li></ol></details>
        </aside>
      </section>

      <section className="achievement-section"><div className="section-heading"><div><span>03 / ACHIEVEMENTS</span><h2>成就陈列柜</h2></div><p>不是只看体重，每一次行动都值得留下证据。</p></div><div className="achievement-grid">{achievements.map((item) => <article className={item.on ? "unlocked" : ""} key={item.name}><div>{item.icon}</div><span>{item.on ? "UNLOCKED" : "LOCKED"}</span><h3>{item.name}</h3><p>{item.desc}</p></article>)}</div></section>

      <section className="season-map" id="season"><div className="section-heading light"><div><span>04 / 12-WEEK CAMPAIGN</span><h2>十二周赛季地图</h2></div><p>累计通关周数会永久推进赛季进度。</p></div><div className="season-track">{Array.from({ length: 12 }, (_, index) => { const week = index + 1; const unlocked = state.totalWins >= week; const checkpoint = week % 4 === 0; return <div className={`${unlocked ? "unlocked" : ""} ${checkpoint ? "checkpoint" : ""}`} key={week}><span>{unlocked ? "✓" : week}</span><small>{checkpoint ? `关卡 ${week / 4}` : `W${week}`}</small></div>; })}</div><div className="season-caption"><span>赛季进度</span><strong>{Math.min(12, state.totalWins)} / 12 周</strong><div><i style={{ width: `${Math.min(100, state.totalWins / 12 * 100)}%` }} /></div></div></section>

      <section className="settle-bar"><div><span>READY TO CLOSE THE WEEK?</span><h2>{game.extraUnlocked ? "黄金周 · 双奖励已拿下" : game.mealUnlocked ? "本周成功 · 奖励餐已解锁" : `还差 ${Math.max(0, 4 - game.score)} 分解锁奖励餐`}</h2><p>结算后进入战报、获得经验，并开启下一周。</p></div><div className="settle-actions"><button type="button" className="text-button" onClick={resetWeek}>清空本周</button><button type="button" className="primary-button" onClick={settleWeek}>结算本周 <span>→</span></button></div></section>
      {toast && <div className="toast" role="status">{toast}<button type="button" onClick={() => setToast("")} aria-label="关闭提示">×</button></div>}
      {activeTask && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveTask(null); }}><section className="log-modal" role="dialog" aria-modal="true" aria-labelledby="log-title"><button className="modal-close" type="button" onClick={() => setActiveTask(null)} aria-label="关闭">×</button><span>{activeTask.day} · {activeTask.shortDay}</span><h2 id="log-title">{activeTask.title}</h2><p>{activeTask.detail}</p><div className="log-grid"><label>重量 / 难度<input value={logDraft.weight} onChange={(event) => setLogDraft({ ...logDraft, weight: event.target.value })} placeholder="例如：20kg / RIR 2" /></label><label>组数 × 次数<input value={logDraft.reps} onChange={(event) => setLogDraft({ ...logDraft, reps: event.target.value })} placeholder="例如：4 × 10" /></label></div><label>训练复盘<textarea value={logDraft.note} onChange={(event) => setLogDraft({ ...logDraft, note: event.target.value })} placeholder="今天哪里进步了？动作感觉如何？" rows={4} /></label><button className="save-log" type="button" onClick={saveLog}>保存战斗记录</button></section></div>}
      <footer><a className="brand compact" href="#top"><span className="brand-mark">V</span><span><b>V / LEVEL</b></span></a><p>长期坚持 &gt; 动作稳定 &gt; 渐进超负荷 &gt; 饮食与睡眠。</p><span>积分、战报与训练记录已同步到数据库</span></footer>
    </main>
  );
}
