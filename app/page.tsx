"use client";

import { useEffect, useMemo, useState } from "react";

type CatalogItem = { id:string; title:string; icon:string; points:number; color:string; subtitle?:string };
type Activity = { id:string; date:string; type:string; title:string; duration:number; intensity:string; points:number; note:string; createdAt:string };
type Plan = { id:string; date:string; type:string; title:string; done:boolean };
type Reward = { id:string; title:string; cost:number; icon:string };
type Redemption = { id:string; rewardId:string; title:string; cost:number; date:string };
type Routine = { id:string; day:number; title:string; detail:string };
type LifeState = { activities:Activity[]; plans:Plan[]; rewards:Reward[]; redemptions:Redemption[]; customCatalog:CatalogItem[]; goals:Record<string,number>; dailyGoal:number; routines:Record<string,Routine[]> };
type Modal = "activity" | "plan" | "reward" | "custom" | "routine" | null;

const STORAGE_KEY = "life-side-state-v1";
const baseCatalog: CatalogItem[] = [
  { id:"fitness", icon:"力", title:"健身", subtitle:"力量与体型", points:10, color:"lime" },
  { id:"swimming", icon:"泳", title:"游泳", subtitle:"耐力与放松", points:12, color:"blue" },
  { id:"basketball", icon:"篮", title:"篮球", subtitle:"对抗与社交", points:10, color:"orange" },
  { id:"singing", icon:"唱", title:"唱歌", subtitle:"表达与快乐", points:8, color:"pink" },
];
const defaultRewards: Reward[] = [
  { id:"movie", title:"看一部想看的电影", cost:40, icon:"🎬" },
  { id:"free-night", title:"完全自由的晚上", cost:60, icon:"🌙" },
  { id:"meal", title:"一顿喜欢的奖励餐", cost:80, icon:"🍲" },
  { id:"gear", title:"买一个喜欢的小物", cost:120, icon:"🎁" },
  { id:"outing", title:"安排一次轻松出游", cost:180, icon:"🏕️" },
];
const fitnessRoutines: Routine[] = [
  { id:"fit-mon", day:0, title:"推：胸 + 肩中束 + 三头", detail:"上斜卧推、平板推胸、侧平举、绳索下压" },
  { id:"fit-tue", day:1, title:"Zone 2 + 轻拉伸", detail:"30-40 分钟，能说完整句子的强度" },
  { id:"fit-wed", day:2, title:"拉：背阔 + 上背 + 二头", detail:"高位下拉、划船、RDL、反向飞鸟" },
  { id:"fit-thu", day:3, title:"Zone 2 + 核心", detail:"有氧后完成 Push-up Plus、死虫、侧桥" },
  { id:"fit-fri", day:4, title:"腿 + 腹 + 少量肩", detail:"深蹲、分腿蹲、腿弯举、卷腹、侧平举" },
  { id:"fit-sat", day:5, title:"V 型专项", detail:"肩中束、背阔、上胸与前锯肌" },
  { id:"fit-sun", day:6, title:"恢复日", detail:"完全休息或轻松散步" },
];
const initialState: LifeState = { activities:[], plans:[], rewards:defaultRewards, redemptions:[], customCatalog:[], goals:{ fitness:2, swimming:1, basketball:1, singing:1 }, dailyGoal:30, routines:{fitness:fitnessRoutines,swimming:[],basketball:[],singing:[]} };

function iso(date:Date){ return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function fromIso(value:string){ const [y,m,d]=value.split("-").map(Number); return new Date(y,m-1,d); }
function mondayOf(date:Date){ const copy=new Date(date); const day=(copy.getDay()+6)%7; copy.setDate(copy.getDate()-day); copy.setHours(0,0,0,0); return copy; }
function uid(){ return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`; }
function mergeState(value:Partial<LifeState>):LifeState { return { ...initialState, ...value, activities:value.activities??[], plans:value.plans??[], rewards:value.rewards?.length?value.rewards:defaultRewards, redemptions:value.redemptions??[], customCatalog:value.customCatalog??[], goals:{...initialState.goals,...(value.goals??{})}, routines:{...initialState.routines,...(value.routines??{})} }; }

export default function Home(){
  const today=iso(new Date());
  const [state,setState]=useState<LifeState>(initialState);
  const [ready,setReady]=useState(false);
  const [sync,setSync]=useState<"loading"|"saving"|"saved"|"offline">("loading");
  const [selectedDate,setSelectedDate]=useState(today);
  const [filter,setFilter]=useState("all");
  const [modal,setModal]=useState<Modal>(null);
  const [toast,setToast]=useState("");
  const [activityForm,setActivityForm]=useState({type:"fitness",date:today,duration:60,intensity:"normal",points:10,note:""});
  const [planForm,setPlanForm]=useState({type:"fitness",date:today});
  const [rewardForm,setRewardForm]=useState({title:"",cost:60,icon:"🎁"});
  const [customForm,setCustomForm]=useState({title:"",points:8,icon:"新",color:"lime"});
  const [routineForm,setRoutineForm]=useState({day:0,title:"",detail:""});
  const [routineError,setRoutineError]=useState("");
  const [hubType,setHubType]=useState<string|null>(null);
  const [calendarMonth,setCalendarMonth]=useState(()=>{const date=new Date();return new Date(date.getFullYear(),date.getMonth(),1)});

  useEffect(()=>{ let cancelled=false; (async()=>{
    let local=initialState;
    try{ const saved=localStorage.getItem(STORAGE_KEY); if(saved){ local=mergeState(JSON.parse(saved)); if(!cancelled)setState(local); } }catch{ local=initialState; }
    try{ const response=await fetch("/api/life",{cache:"no-store"}); if(!response.ok)throw new Error(); const data=await response.json() as {state:LifeState|null}; if(cancelled)return; if(data.state){setState(mergeState(data.state));setSync("saved");}else{const savedResponse=await fetch("/api/life",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(local)});const result=await savedResponse.json() as {saved:boolean};setSync(result.saved?"saved":"offline");} }catch{ if(!cancelled)setSync("offline"); } finally{ if(!cancelled)setReady(true); }
  })(); return()=>{cancelled=true}; },[]);

  useEffect(()=>{ if(!ready)return; localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); queueMicrotask(()=>setSync("saving")); const timer=window.setTimeout(async()=>{ try{ const response=await fetch("/api/life",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(state)}); if(!response.ok)throw new Error(); const result=await response.json() as {saved:boolean}; setSync(result.saved?"saved":"offline"); }catch{setSync("offline");} },650); return()=>window.clearTimeout(timer); },[state,ready]);

  const catalog=useMemo(()=>[...baseCatalog,...state.customCatalog],[state.customCatalog]);
  const map=useMemo(()=>Object.fromEntries(catalog.map(item=>[item.id,item])),[catalog]);
  const weekStart=mondayOf(fromIso(selectedDate));
  const weekDays=Array.from({length:7},(_,index)=>{const date=new Date(weekStart);date.setDate(date.getDate()+index);return date;});
  const weekIds=new Set(weekDays.map(iso));
  const monthStart=mondayOf(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1));
  const monthCells=Array.from({length:42},(_,index)=>{const date=new Date(monthStart);date.setDate(date.getDate()+index);return date;});
  const activitiesByDate=useMemo(()=>{const grouped:Record<string,Activity[]>={};for(const item of state.activities)(grouped[item.date]??=[]).push(item);return grouped;},[state.activities]);
  const plansByDate=useMemo(()=>{const grouped:Record<string,Plan[]>={};for(const item of state.plans)(grouped[item.date]??=[]).push(item);return grouped;},[state.plans]);
  const earned=state.activities.reduce((sum,item)=>sum+item.points,0);
  const spent=state.redemptions.reduce((sum,item)=>sum+item.cost,0);
  const balance=earned-spent;
  const selectedActivities=state.activities.filter(item=>item.date===selectedDate&&(filter==="all"||item.type===filter)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const weekActivities=state.activities.filter(item=>weekIds.has(item.date));
  const weekPoints=weekActivities.reduce((sum,item)=>sum+item.points,0);
  const weekMinutes=weekActivities.reduce((sum,item)=>sum+item.duration,0);
  const activeDays=new Set(weekActivities.map(item=>item.date)).size;
  const dayPoints=state.activities.filter(item=>item.date===today).reduce((sum,item)=>sum+item.points,0);
  const uniqueDates=new Set(state.activities.map(item=>item.date));
  let streak=0; const cursor=new Date(); if(!uniqueDates.has(iso(cursor)))cursor.setDate(cursor.getDate()-1); while(uniqueDates.has(iso(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}
  const level=Math.floor(earned/200)+1; const levelXp=earned%200;
  const typeTotals=catalog.map(item=>({item,count:weekActivities.filter(activity=>activity.type===item.id).length,points:weekActivities.filter(activity=>activity.type===item.id).reduce((sum,activity)=>sum+activity.points,0)}));
  const maxTypePoints=Math.max(1,...typeTotals.map(item=>item.points));
  const hubItem=hubType?map[hubType]:null;
  const hubWeekStart=mondayOf(new Date());
  const hubWeekDays=Array.from({length:7},(_,index)=>{const date=new Date(hubWeekStart);date.setDate(date.getDate()+index);return date;});
  const hubActivities=hubType?state.activities.filter(item=>item.type===hubType):[];

  function showToast(message:string){setToast(message);window.setTimeout(()=>setToast(""),2600);}
  function openActivity(type="fitness",date=selectedDate){const item=map[type]??catalog[0];setActivityForm({type:item.id,date,duration:60,intensity:"normal",points:item.points,note:""});setModal("activity");}
  function addActivity(){const item=map[activityForm.type]??catalog[0];const activity:Activity={id:uid(),date:activityForm.date,type:item.id,title:item.title,duration:Number(activityForm.duration)||0,intensity:activityForm.intensity,points:Number(activityForm.points)||item.points,note:activityForm.note.trim(),createdAt:new Date().toISOString()};setState(current=>({...current,activities:[...current.activities,activity],plans:current.plans.map(plan=>plan.date===activity.date&&plan.type===activity.type&&!plan.done?{...plan,done:true}:plan)}));setModal(null);showToast(`${item.title}已记录，+${activity.points} 分`);}
  function removeActivity(id:string){setState(current=>({...current,activities:current.activities.filter(item=>item.id!==id)}));showToast("记录已删除，积分同步更新");}
  function addPlan(){const item=map[planForm.type]??catalog[0];setState(current=>({...current,plans:[...current.plans,{id:uid(),date:planForm.date,type:item.id,title:item.title,done:false}]}));setModal(null);showToast(`${item.title}已排进计划`);}
  function completePlan(plan:Plan){if(plan.done)return;const item=map[plan.type]??catalog[0];const activity:Activity={id:uid(),date:plan.date,type:plan.type,title:plan.title,duration:0,intensity:"normal",points:item.points,note:"从计划完成",createdAt:new Date().toISOString()};setState(current=>({...current,plans:current.plans.map(row=>row.id===plan.id?{...row,done:true}:row),activities:[...current.activities,activity]}));showToast(`计划完成，+${item.points} 分`);}
  function addReward(){if(!rewardForm.title.trim())return;setState(current=>({...current,rewards:[...current.rewards,{id:uid(),title:rewardForm.title.trim(),cost:Number(rewardForm.cost)||10,icon:rewardForm.icon||"🎁"}]}));setRewardForm({title:"",cost:60,icon:"🎁"});setModal(null);showToast("自定义奖励已加入商店");}
  function redeem(reward:Reward){if(balance<reward.cost){showToast(`还差 ${reward.cost-balance} 分`);return;}setState(current=>({...current,redemptions:[...current.redemptions,{id:uid(),rewardId:reward.id,title:reward.title,cost:reward.cost,date:today}]}));showToast(`兑换成功：${reward.title}`);}
  function addCustom(){if(!customForm.title.trim())return;const item={id:`custom-${uid()}`,title:customForm.title.trim(),icon:customForm.icon||"新",points:Number(customForm.points)||5,color:customForm.color};setState(current=>({...current,customCatalog:[...current.customCatalog,item],goals:{...current.goals,[item.id]:1},routines:{...current.routines,[item.id]:[]}}));setCustomForm({title:"",points:8,icon:"新",color:"lime"});setModal(null);showToast("新的生活项目已创建");}
  function changeGoal(id:string,delta:number){setState(current=>({...current,goals:{...current.goals,[id]:Math.max(0,Math.min(7,(current.goals[id]??0)+delta))}}));}
  function openRoutine(day=0){setRoutineForm({day,title:"",detail:""});setRoutineError("");setModal("routine");}
  function addRoutine(){if(!hubType){setRoutineError("请先选择一个生活项目");return;}if(!routineForm.title.trim()){setRoutineError("请输入计划名称，例如：自由泳技术练习");return;}const row:Routine={id:uid(),day:routineForm.day,title:routineForm.title.trim(),detail:routineForm.detail.trim()};setState(current=>({...current,routines:{...current.routines,[hubType]:[...(current.routines[hubType]??[]),row]}}));setRoutineError("");setModal(null);showToast("每周计划已补充");}
  function removeRoutine(id:string){if(!hubType)return;setState(current=>({...current,routines:{...current.routines,[hubType]:(current.routines[hubType]??[]).filter(item=>item.id!==id)}}));showToast("计划项已移除");}
  function finishRoutine(routine:Routine){if(!hubType)return;const item=map[hubType]??catalog[0];const monday=mondayOf(new Date());const date=new Date(monday);date.setDate(date.getDate()+routine.day);const activity:Activity={id:uid(),date:iso(date),type:hubType,title:item.title,duration:0,intensity:"normal",points:item.points,note:routine.title,createdAt:new Date().toISOString()};setState(current=>({...current,activities:[...current.activities,activity]}));showToast(`${routine.title} 已完成，+${item.points} 分`);}

  return <main className="life-shell">
    {hubType&&hubItem&&<section className="project-hub"><header><button type="button" onClick={()=>setHubType(null)}>← 返回生活总览</button><div className="hub-brand"><span className={hubItem.color}>{hubItem.icon}</span><div><small>MY LIFE PROJECT</small><b>{hubItem.title}</b></div></div><button type="button" className="hub-log" onClick={()=>openActivity(hubType,today)}>＋ 记录一次</button></header><div className="hub-hero"><div><span>{hubItem.subtitle??"我的生活项目"}</span><h1>我的{hubItem.title}</h1><p>一周怎么安排、今天完成了什么、长期积累了多少，都放在同一个地方。</p></div><aside><article><span>累计次数</span><strong>{hubActivities.length}</strong></article><article><span>累计时长</span><strong>{Math.round(hubActivities.reduce((sum,item)=>sum+item.duration,0)/60*10)/10}<small> h</small></strong></article><article><span>累计积分</span><strong>{hubActivities.reduce((sum,item)=>sum+item.points,0)}</strong></article></aside></div><div className="hub-content"><section><div className="hub-section-head"><div><span>WEEKLY ROUTINE</span><h2>周一到周日计划</h2></div><button type="button" onClick={()=>openRoutine(0)}>＋ 补充安排</button></div><div className="routine-week">{hubWeekDays.map((date,index)=>{const routines=(state.routines[hubType]??[]).filter(item=>item.day===index);const dateId=iso(date);const completed=state.activities.filter(item=>item.type===hubType&&item.date===dateId);return <article key={dateId} className={dateId===today?"today":""}><header><div><span>周{["一","二","三","四","五","六","日"][index]}</span><b>{date.getDate()}</b></div><small>{completed.length?`已记录 ${completed.length} 次`:"未记录"}</small></header><div className="routine-items">{routines.length===0?<p>这一天还没有安排。</p>:routines.map(routine=><div key={routine.id}><b>{routine.title}</b><p>{routine.detail||"暂无补充说明"}</p><footer><button type="button" onClick={()=>finishRoutine(routine)}>完成并得分</button><button type="button" onClick={()=>removeRoutine(routine.id)}>移除</button></footer></div>)}</div><button type="button" className="day-add" onClick={()=>openRoutine(index)}>＋ 补充周{["一","二","三","四","五","六","日"][index]}安排</button></article>})}</div></section><aside><div className="hub-section-head"><div><span>RECENT LOGS</span><h2>最近记录</h2></div></div><div className="hub-history">{hubActivities.length===0?<p className="empty">还没有记录，完成第一次就会出现在这里。</p>:hubActivities.slice(-8).reverse().map(item=><article key={item.id}><time>{fromIso(item.date).toLocaleDateString("zh-CN",{month:"numeric",day:"numeric"})}</time><div><b>{item.note||item.title}</b><small>{item.duration?`${item.duration} 分钟 · `:""}+{item.points} 分</small></div></article>)}</div></aside></div></section>}
    <header><a className="life-brand" href="#top"><b>LIFE / SIDE</b><span>工作之外的生活系统</span></a><nav><a href="#today">今天</a><a href="#planner">规划</a><a href="#insights">统计</a><a href="#rewards">奖励</a></nav><div className="header-right"><span className={`db-state ${sync}`}><i/>{sync==="saved"?"数据库已保存":sync==="saving"?"正在保存":sync==="offline"?"离线缓存":"正在读取"}</span><div className="level-pill">LV.{String(level).padStart(2,"0")} · {balance} PTS</div></div></header>

    <section className="life-hero" id="top"><div><span className="kicker">AFTER WORK, LIFE STARTS.</span><h1>工作之外，<br/><em>也要认真生活。</em></h1><p>记录健身、游泳、篮球、唱歌和每一个让生活变丰富的瞬间。做了就得分，攒分奖励自己。</p><div className="hero-actions"><button type="button" onClick={()=>openActivity()}>＋ 记录今天</button><a href="#planner">规划这一周 →</a></div></div><aside><span>可用积分</span><strong>{balance}</strong><small>累计获得 {earned} · 已兑换 {spent}</small><div><i style={{width:`${levelXp/2}%`}}/></div><p>距离 LV.{String(level+1).padStart(2,"0")} 还差 {200-levelXp} XP</p></aside></section>

    <section className="pulse-row"><article><span>本周积分</span><strong>{weekPoints}</strong><small>PTS</small></article><article><span>活跃天数</span><strong>{activeDays}</strong><small>/ 7 DAYS</small></article><article><span>生活时长</span><strong>{Math.round(weekMinutes/60*10)/10}</strong><small>HOURS</small></article><article><span>连续记录</span><strong>{streak}</strong><small>DAYS</small></article></section>

    <section className="today-section" id="today"><div className="section-head"><div><span>01 / LIFE PROJECTS</span><h2>我的生活项目</h2><p>每个项目都有独立的周计划和记录。</p></div><button type="button" onClick={()=>setModal("custom")}>＋ 新建生活项目</button></div><div className="activity-grid">{catalog.map(item=><article key={item.id} className={item.color}><span className="activity-icon">{item.icon}</span><small>{item.subtitle??"我的生活项目"}</small><h3>{item.title}</h3><b>本周 {weekActivities.filter(activity=>activity.type===item.id).length} 次 · 基础 +{item.points} PTS</b><div><button type="button" onClick={()=>openActivity(item.id,today)}>快速记录</button><button type="button" onClick={()=>setHubType(item.id)}>进入项目 →</button></div></article>)}</div>
      <div className="daily-score"><div><span>今日生活值</span><strong>{dayPoints} / {state.dailyGoal}</strong></div><div className="score-track"><i style={{width:`${Math.min(100,dayPoints/state.dailyGoal*100)}%`}}/></div><label>每日目标 <input type="number" min="1" max="1000" value={state.dailyGoal} onChange={event=>setState(current=>({...current,dailyGoal:Math.max(1,Number(event.target.value)||1)}))}/> 分</label></div>
    </section>

    <section className="planner-section" id="planner"><div className="section-head light"><div><span>02 / LIFE CALENDAR</span><h2>把生活排进日历。</h2><p>月视图看节奏，日视图看细节。</p></div><button type="button" onClick={()=>{setPlanForm({type:"fitness",date:selectedDate});setModal("plan")}}>＋ 安排活动</button></div><div className="calendar-shell"><div className="calendar-toolbar"><button type="button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1))}>←</button><div><span>{calendarMonth.getFullYear()}</span><strong>{calendarMonth.toLocaleDateString("zh-CN",{month:"long"})}</strong></div><button type="button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1))}>→</button></div><div className="calendar-weekdays">{["周一","周二","周三","周四","周五","周六","周日"].map(day=><span key={day}>{day}</span>)}</div><div className="month-grid">{monthCells.map(date=>{const dateId=iso(date);const plans=plansByDate[dateId]??[];const acts=activitiesByDate[dateId]??[];const entries=[...acts.map(item=>({id:item.id,type:item.type,title:item.note||item.title,done:true})),...plans.filter(item=>!item.done).map(item=>({id:item.id,type:item.type,title:item.title,done:false}))];const points=acts.reduce((sum,item)=>sum+item.points,0);return <button type="button" key={dateId} className={`${selectedDate===dateId?"selected":""} ${dateId===today?"today":""} ${date.getMonth()!==calendarMonth.getMonth()?"outside":""}`} onClick={()=>setSelectedDate(dateId)}><span>{date.getDate()}</span>{points>0&&<b>{points} pts</b>}<div className="calendar-entry-list">{entries.slice(0,3).map(entry=><span key={entry.id} className={`calendar-entry ${entry.done?"done":"pending"} ${map[entry.type]?.color??"lime"}`} title={`${entry.done?"已完成":"待完成"}：${entry.title}`}><i/><em>{entry.title}</em></span>)}{entries.length>3&&<small>还有 {entries.length-3} 项</small>}</div></button>})}</div></div>
      <div className="planner-detail"><div className="selected-day"><span>{selectedDate===today?"今天":selectedDate}</span><h3>{fromIso(selectedDate).toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"long"})}</h3><div className="filters"><button type="button" className={filter==="all"?"active":""} onClick={()=>setFilter("all")}>全部</button>{catalog.map(item=><button type="button" className={filter===item.id?"active":""} onClick={()=>setFilter(item.id)} key={item.id}>{item.title}</button>)}</div></div><div className="day-content"><div className="plan-list"><h4>计划</h4>{state.plans.filter(item=>item.date===selectedDate).length===0?<p className="empty">还没有安排，给这一天留一个期待。</p>:state.plans.filter(item=>item.date===selectedDate).map(plan=><article key={plan.id} className={plan.done?"done":""}><span>{map[plan.type]?.icon??"·"}</span><div><b>{plan.title}</b><small>{plan.done?"已完成":"等待完成"}</small></div><button type="button" disabled={plan.done} onClick={()=>completePlan(plan)}>{plan.done?"✓":"完成"}</button></article>)}</div><div className="timeline"><h4>记录</h4>{selectedActivities.length===0?<p className="empty">这一天还没有记录。</p>:selectedActivities.map(activity=><article key={activity.id}><span className={map[activity.type]?.color??"lime"}>{map[activity.type]?.icon??"·"}</span><div><b>{activity.title}</b><small>{activity.duration?`${activity.duration} 分钟 · `:""}+{activity.points} 分{activity.note?` · ${activity.note}`:""}</small></div><button type="button" onClick={()=>removeActivity(activity.id)} aria-label="删除记录">×</button></article>)}</div></div></div>
    </section>

    <section className="goals-section"><div className="section-head"><div><span>03 / WEEKLY QUESTS</span><h2>本周生活配方</h2></div><p>目标不是塞满日程，而是让重要的事真的发生。</p></div><div className="goal-grid">{catalog.map(item=>{const count=weekActivities.filter(activity=>activity.type===item.id).length;const target=state.goals[item.id]??0;return <article key={item.id}><div className={`goal-icon ${item.color}`}>{item.icon}</div><div><span>{item.title}</span><strong>{count} / {target}</strong><div><i style={{width:`${target?Math.min(100,count/target*100):100}%`}}/></div></div><div className="goal-stepper"><button type="button" onClick={()=>changeGoal(item.id,-1)}>−</button><b>{target}</b><button type="button" onClick={()=>changeGoal(item.id,1)}>＋</button></div></article>})}</div></section>

    <section className="insights-section" id="insights"><div className="section-head light"><div><span>04 / LIFE INSIGHTS</span><h2>你把时间花在了哪里？</h2></div><p>只看真实记录，不制造虚假的完美。</p></div><div className="insight-grid"><div className="category-chart"><h3>本周生活分布</h3>{typeTotals.map(row=><div key={row.item.id}><span>{row.item.title}<small>{row.count} 次</small></span><div><i className={row.item.color} style={{width:`${row.points/maxTypePoints*100}%`}}/></div><b>{row.points}</b></div>)}</div><div className="heat-card"><h3>最近 14 天</h3><div className="heat-grid">{Array.from({length:14},(_,index)=>{const date=new Date();date.setDate(date.getDate()-(13-index));const id=iso(date);const score=state.activities.filter(item=>item.date===id).reduce((sum,item)=>sum+item.points,0);return <div key={id}><i data-level={score===0?0:score<10?1:score<20?2:3}/><small>{index%3===0?`${date.getMonth()+1}/${date.getDate()}`:""}</small></div>})}</div><div className="heat-summary"><strong>{uniqueDates.size}</strong><span>累计记录天数</span><strong>{state.activities.length}</strong><span>累计生活事件</span></div></div></div></section>

    <section className="rewards-section" id="rewards"><div className="section-head"><div><span>05 / REWARD SHOP</span><h2>积分不是数字，<br/>是认真生活的回礼。</h2></div><button type="button" onClick={()=>setModal("reward")}>＋ 自定义奖励</button></div><div className="reward-layout"><div className="reward-shop">{state.rewards.map(reward=><article key={reward.id} className={balance>=reward.cost?"ready":""}><span>{reward.icon}</span><h3>{reward.title}</h3><div><b>{reward.cost} PTS</b><button type="button" onClick={()=>redeem(reward)}>{balance>=reward.cost?"兑换":"积分不足"}</button></div></article>)}</div><aside><span>兑换记录</span><strong>{balance}</strong><small>当前可用积分</small><div>{state.redemptions.slice(-5).reverse().map(item=><p key={item.id}><span>{item.title}</span><b>−{item.cost}</b></p>)}{state.redemptions.length===0&&<p className="empty">还没有兑换，先去生活。</p>}</div></aside></div></section>

    <footer><a className="life-brand" href="#top"><b>LIFE / SIDE</b><span>工作之外的生活系统</span></a><p>生活不是工作剩下的边角料。</p><span>所有记录已同步到数据库</span></footer>
    {toast&&<div className="toast" role="status">{toast}<button type="button" onClick={()=>setToast("")}>×</button></div>}
    {modal&&<div className="modal-layer"><section className="life-modal" role="dialog" aria-modal="true"><button className="modal-close" type="button" onClick={()=>setModal(null)}>×</button>
      {modal==="activity"&&<><span>LOG AN ACTIVITY</span><h2>记录一段生活</h2><div className="form-grid"><label>项目<select value={activityForm.type} onChange={event=>{const item=map[event.target.value];setActivityForm({...activityForm,type:event.target.value,points:item?.points??8})}}>{catalog.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label>日期<input type="date" value={activityForm.date} onChange={event=>setActivityForm({...activityForm,date:event.target.value})}/></label><label>时长（分钟）<input type="number" min="0" value={activityForm.duration} onChange={event=>setActivityForm({...activityForm,duration:Number(event.target.value)})}/></label><label>强度<select value={activityForm.intensity} onChange={event=>setActivityForm({...activityForm,intensity:event.target.value})}><option value="light">轻松</option><option value="normal">正常</option><option value="hard">投入</option></select></label><label>本次积分<input type="number" min="0" value={activityForm.points} onChange={event=>setActivityForm({...activityForm,points:Number(event.target.value)})}/></label></div><label>一句记录<textarea rows={3} value={activityForm.note} onChange={event=>setActivityForm({...activityForm,note:event.target.value})} placeholder="今天感觉怎么样？"/></label><button className="submit-button" type="button" onClick={addActivity}>完成记录 · +{activityForm.points} 分</button></>}
      {modal==="plan"&&<><span>PLAN YOUR LIFE</span><h2>安排一件期待的事</h2><label>项目<select value={planForm.type} onChange={event=>setPlanForm({...planForm,type:event.target.value})}>{catalog.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label>日期<input type="date" value={planForm.date} onChange={event=>setPlanForm({...planForm,date:event.target.value})}/></label><button className="submit-button" type="button" onClick={addPlan}>放进日历</button></>}
      {modal==="reward"&&<><span>MAKE A REWARD</span><h2>给自己一个盼头</h2><div className="form-grid"><label>奖励名称<input value={rewardForm.title} onChange={event=>setRewardForm({...rewardForm,title:event.target.value})} placeholder="例如：买一件喜欢的衣服"/></label><label>图标<input value={rewardForm.icon} onChange={event=>setRewardForm({...rewardForm,icon:event.target.value})}/></label><label>所需积分<input type="number" min="1" value={rewardForm.cost} onChange={event=>setRewardForm({...rewardForm,cost:Number(event.target.value)})}/></label></div><button className="submit-button" type="button" onClick={addReward}>加入奖励商店</button></>}
      {modal==="custom"&&<><span>CREATE A SIDE QUEST</span><h2>添加新的生活项目</h2><div className="form-grid"><label>项目名称<input value={customForm.title} onChange={event=>setCustomForm({...customForm,title:event.target.value})} placeholder="例如：摄影、阅读、跳舞"/></label><label>图标文字<input value={customForm.icon} maxLength={2} onChange={event=>setCustomForm({...customForm,icon:event.target.value})}/></label><label>基础积分<input type="number" min="1" value={customForm.points} onChange={event=>setCustomForm({...customForm,points:Number(event.target.value)})}/></label><label>颜色<select value={customForm.color} onChange={event=>setCustomForm({...customForm,color:event.target.value})}><option value="lime">荧光绿</option><option value="blue">清亮蓝</option><option value="orange">活力橙</option><option value="pink">快乐粉</option></select></label></div><button className="submit-button" type="button" onClick={addCustom}>创建生活项目</button></>}
      {modal==="routine"&&<><span>EDIT WEEKLY ROUTINE</span><h2>补充每周安排</h2><div className="form-grid"><label>星期<select value={routineForm.day} onChange={event=>setRoutineForm({...routineForm,day:Number(event.target.value)})}>{["周一","周二","周三","周四","周五","周六","周日"].map((day,index)=><option key={day} value={index}>{day}</option>)}</select></label><label>计划名称<input aria-invalid={Boolean(routineError)} value={routineForm.title} onChange={event=>{setRoutineForm({...routineForm,title:event.target.value});if(routineError)setRoutineError("");}} placeholder="例如：自由泳技术练习"/></label></div><label>补充说明<textarea rows={4} value={routineForm.detail} onChange={event=>setRoutineForm({...routineForm,detail:event.target.value})} placeholder="动作、时长、地点或注意事项"/></label>{routineError&&<p className="form-error" role="alert">{routineError}</p>}<button className="submit-button" type="button" onClick={addRoutine}>加入周计划</button></>}
    </section></div>}
  </main>;
}
