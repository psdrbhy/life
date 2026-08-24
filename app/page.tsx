"use client";

import { useEffect, useMemo, useState } from "react";

type Task = { id: string; day: string; shortDay: string; title: string; detail: string; points: number; main?: boolean };
type GameState = { completed: Record<string, boolean>; protein: boolean[]; stage: "5-6" | "7+"; meal: string; streak: number; totalWins: number; draw: string };

const STORAGE_KEY = "v-level-fitness-game-v1";
const tasks: Task[] = [
  { id: "mon", day: "周一", shortDay: "MON", title: "推 · 主线", detail: "胸 + 肩中束 + 三头", points: 1, main: true },
  { id: "tue", day: "周二", shortDay: "TUE", title: "Zone 2", detail: "30-40 分钟有氧 + 轻拉伸", points: 0.5 },
  { id: "wed", day: "周三", shortDay: "WED", title: "拉 · 主线", detail: "背阔 + 上背 + 二头 + 后链", points: 1, main: true },
  { id: "thu", day: "周四", shortDay: "THU", title: "Zone 2 + 核心", detail: "有氧 + 前锯肌 / 核心小模块", points: 0.5 },
  { id: "fri", day: "周五", shortDay: "FRI", title: "腿与腹 · 主线", detail: "腿 + 腹 + 少量肩中束", points: 1, main: true },
  { id: "sat", day: "周六", shortDay: "SAT", title: "V 型专项", detail: "肩中束 + 背阔 + 胸", points: 1 },
];
const initialState: GameState = { completed: {}, protein: Array(7).fill(false), stage: "5-6", meal: "火锅", streak: 0, totalWins: 0, draw: "" };
const nonFoodRewards = ["看一部一直想看的电影", "痛快打游戏一晚上", "买一个健身小配件", "安排一次轻松出游", "买一件喜欢的小物", "留出一个完全自由的晚上"];

export default function Home() {
  const [state, setState] = useState<GameState>(initialState);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const [syncStatus, setSyncStatus] = useState<"loading" | "saving" | "saved" | "offline">("loading");

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      let localState = initialState;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<GameState>;
          localState = { ...initialState, ...parsed, completed: parsed.completed ?? {}, protein: parsed.protein?.length === 7 ? parsed.protein : initialState.protein };
          if (!cancelled) setState(localState);
        }
      } catch { /* Continue with a clean local cache. */ }

      try {
        const response = await fetch("/api/progress", { cache: "no-store" });
        if (!response.ok) throw new Error("Load failed");
        const data = await response.json() as { progress: GameState | null };
        if (cancelled) return;
        if (data.progress) {
          setState(data.progress);
        } else {
          await fetch("/api/progress", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(localState),
          });
        }
        setSyncStatus("saved");
      } catch {
        if (!cancelled) setSyncStatus("offline");
      } finally {
        if (!cancelled) setReady(true);
      }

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
        const response = await fetch("/api/progress", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(state),
        });
        if (!response.ok) throw new Error("Save failed");
        setSyncStatus("saved");
      } catch {
        setSyncStatus("offline");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state, ready]);

  const game = useMemo(() => {
    const taskScore = tasks.reduce((sum, task) => sum + (state.completed[task.id] ? task.points : 0), 0);
    const proteinDays = state.protein.filter(Boolean).length;
    const score = taskScore + (proteinDays >= 5 ? 1 : 0);
    const mainCount = tasks.filter((task) => task.main && state.completed[task.id]).length;
    const mainWin = mainCount === 3;
    return { score, proteinDays, mainCount, mainWin, mealUnlocked: mainWin || score >= 4, extraUnlocked: score >= 5 };
  }, [state]);

  const update = (next: Partial<GameState>) => setState((current) => ({ ...current, ...next }));
  const toggleTask = (id: string) => {
    setState((current) => ({ ...current, completed: { ...current.completed, [id]: !current.completed[id] } }));
    setToast("");
  };
  const toggleProtein = (index: number) => {
    setState((current) => { const protein = [...current.protein]; protein[index] = !protein[index]; return { ...current, protein }; });
    setToast("");
  };
  const drawReward = () => {
    const available = nonFoodRewards.filter((item) => item !== state.draw);
    update({ draw: available[Math.floor(Math.random() * available.length)] });
  };
  const settleWeek = () => {
    const nextStreak = game.mealUnlocked ? state.streak + 1 : 0;
    setState((current) => ({ ...current, completed: {}, protein: Array(7).fill(false), streak: nextStreak, totalWins: game.mealUnlocked ? state.totalWins + 1 : state.totalWins, draw: "" }));
    setToast(game.mealUnlocked ? `本周结算成功！连续通关 ${nextStreak} 周，新一周已开启。` : "本周记录已结算。连胜归零，但做过的每一次训练都算数。");
  };
  const resetWeek = () => {
    setState((current) => ({ ...current, completed: {}, protein: Array(7).fill(false), draw: "" }));
    setToast("本周记录已清空，长期战绩保留。");
  };

  const scoreLabel = Number.isInteger(game.score) ? game.score.toFixed(0) : game.score.toFixed(1);
  const progress = Math.min(100, (game.score / 6) * 100);
  const rewardTitle = game.extraUnlocked ? `${state.meal} + 隐藏奖励` : game.mealUnlocked ? `${state.meal}已解锁` : "奖励尚未解锁";

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="V Level 首页"><span className="brand-mark">V</span><span><b>V / LEVEL</b><small>体型养成游戏</small></span></a>
        <nav aria-label="页面导航"><a href="#missions">本周任务</a><a href="#rewards">奖励</a><a href="#milestones">里程碑</a></nav>
        <div className="top-actions">
          <span className={`sync-status ${syncStatus}`}><i />{syncStatus === "saved" ? "云端已保存" : syncStatus === "saving" ? "正在保存" : syncStatus === "offline" ? "离线缓存" : "正在读取"}</span>
          <div className="top-streak"><span>🔥</span><b>{state.streak}</b> 周连胜</div>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span>WEEK 05+</span> V-SHAPE QUEST</div>
          <h1>不是硬撑半年。<br /><em>只赢下这一周。</em></h1>
          <p>训练、饮食和奖励变成一场可以长期玩的游戏。完成主线，拿到奖励；积累连胜，升级你的体型。</p>
          <div className="hero-controls">
            <label>当前阶段<select value={state.stage} onChange={(event) => update({ stage: event.target.value as GameState["stage"] })}><option value="5-6">第 5-6 周 · 适应期</option><option value="7+">第 7 周起 · 完整训练量</option></select></label>
            <div className="rule-chip">主线 3 次 = 本周成功</div>
          </div>
        </div>
        <div className="score-orbit" aria-label={`本周积分 ${scoreLabel} 分，共 6 分`}>
          <div className="score-ring" style={{ "--progress": `${progress * 3.6}deg` } as React.CSSProperties}><div className="score-center"><span>本周积分</span><strong>{scoreLabel}</strong><small>/ 6 PTS</small></div></div>
          <div className="orbit-note note-a"><b>{game.mainCount}/3</b><span>主线</span></div>
          <div className="orbit-note note-b"><b>{game.proteinDays}/7</b><span>蛋白</span></div>
        </div>
      </section>

      <section className="game-grid">
        <div className="mission-panel" id="missions">
          <div className="section-heading"><div><span>01 / WEEKLY MISSIONS</span><h2>本周任务</h2></div><p>漏一次也别弃局，继续往前推。</p></div>
          <div className="task-list">
            {tasks.map((task) => {
              const done = Boolean(state.completed[task.id]);
              const detail = task.id === "sat" && state.stage === "5-6" ? "适应期：每个动作少 1 组，或去掉最后一个辅助动作" : task.detail;
              return <button className={`task-row ${done ? "done" : ""}`} key={task.id} type="button" aria-pressed={done} onClick={() => toggleTask(task.id)}>
                <span className="day-box"><small>{task.shortDay}</small><b>{task.day}</b></span>
                <span className="task-copy"><strong>{task.title}</strong><small>{detail}</small></span>
                <span className="task-point">+{task.points}</span><span className="task-check" aria-hidden="true">{done ? "✓" : ""}</span>
              </button>;
            })}
          </div>
          <div className="protein-block">
            <div className="protein-title"><div><span>蛋白质连击</span><small>135-145 g / 天</small></div><b>{game.proteinDays >= 5 ? "+1 分已获得" : `${game.proteinDays} / 5 天`}</b></div>
            <div className="protein-days">{["一", "二", "三", "四", "五", "六", "日"].map((day, index) => <button key={day} type="button" aria-label={`周${day}蛋白质达标`} aria-pressed={state.protein[index]} className={state.protein[index] ? "active" : ""} onClick={() => toggleProtein(index)}><span>{state.protein[index] ? "✓" : index + 1}</span><small>周{day}</small></button>)}</div>
          </div>
        </div>

        <aside className="reward-panel" id="rewards">
          <div className="section-heading light"><div><span>02 / REWARD VAULT</span><h2>奖励金库</h2></div></div>
          <div className="level-track">
            <div className={game.mainWin ? "unlocked" : ""}><span>01</span><p><b>主线胜利</b><small>周一、三、五完成</small></p><i>{game.mainWin ? "✓" : "○"}</i></div>
            <div className={game.mealUnlocked ? "unlocked" : ""}><span>02</span><p><b>计划内奖励餐</b><small>主线胜利或达到 4 分</small></p><i>{game.mealUnlocked ? "✓" : "○"}</i></div>
            <div className={game.extraUnlocked ? "unlocked" : ""}><span>03</span><p><b>隐藏奖励</b><small>达到 5 分</small></p><i>{game.extraUnlocked ? "✓" : "○"}</i></div>
          </div>
          <div className={`reward-ticket ${game.mealUnlocked ? "unlocked" : ""}`}>
            <span>THIS WEEK&apos;S REWARD</span><h3>{rewardTitle}</h3>
            <label>奖励餐选择<select value={state.meal} onChange={(event) => update({ meal: event.target.value })}>{["火锅", "烤肉", "汉堡", "披萨", "麻辣烫", "日料", "炸鸡"].map((meal) => <option key={meal}>{meal}</option>)}</select></label>
            <button type="button" disabled={!game.extraUnlocked} onClick={drawReward}>{game.extraUnlocked ? "抽取隐藏奖励" : "5 分解锁隐藏奖励"}</button>
            {state.draw && <p className="draw-result">🎁 {state.draw}</p>}
          </div>
          <details><summary>奖励餐的 4 条游戏规则</summary><ol><li><b>一顿，不是一天。</b>别从早餐一路奖励到宵夜。</li><li><b>满足，不是撑。</b>正常吃喜欢的分量。</li><li><b>蛋白照样吃。</b>肉 + 主食 + 喜欢的东西。</li><li><b>第二天正常吃。</b>不靠断食“赎罪”。</li></ol><p>奖励餐后的单日体重波动很常见。继续看 7 天平均体重和腰围。</p></details>
        </aside>
      </section>

      <section className="milestones" id="milestones">
        <div className="section-heading"><div><span>03 / LONG GAME</span><h2>长期关卡</h2></div><p>现在只看下一关，不看遥远的终点。</p></div>
        <div className="milestone-grid">{[
          { weeks: 4, title: "建立节奏", text: "买一件小东西：健身服、耳机配件或小装备。" },
          { weeks: 8, title: "看见变化", text: "同光线拍对比照；力量涨且腰围稳，安排一次大一点的奖励。" },
          { weeks: 12, title: "正式通关", text: "庆祝连续执行三个月，给自己一个认真挑选的奖励。" },
        ].map((milestone) => { const unlocked = state.streak >= milestone.weeks; return <article className={unlocked ? "unlocked" : ""} key={milestone.weeks}><div className="milestone-number"><strong>{milestone.weeks}</strong><span>WEEKS</span></div><div><span>{unlocked ? "UNLOCKED" : "LOCKED"}</span><h3>{milestone.title}</h3><p>{milestone.text}</p></div></article>; })}</div>
      </section>

      <section className="settle-bar"><div><span>本周状态</span><h2>{game.extraUnlocked ? "黄金周 · 双奖励已拿下" : game.mealUnlocked ? "本周成功 · 奖励餐已解锁" : `还差 ${Math.max(0, 4 - game.score)} 分解锁奖励餐`}</h2><p>完成三次主线训练，同样视为本周成功。</p></div><div className="settle-actions"><button type="button" className="text-button" onClick={resetWeek}>清空本周</button><button type="button" className="primary-button" onClick={settleWeek}>结算本周 <span>→</span></button></div></section>
      {toast && <div className="toast" role="status">{toast}<button type="button" onClick={() => setToast("")} aria-label="关闭提示">×</button></div>}
      <footer><a className="brand compact" href="#top"><span className="brand-mark">V</span><span><b>V / LEVEL</b></span></a><p>长期坚持 &gt; 动作稳定 &gt; 渐进超负荷 &gt; 饮食与睡眠。</p><span>积分与连胜已同步到数据库</span></footer>
    </main>
  );
}
