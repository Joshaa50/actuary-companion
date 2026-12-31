// Tabula — Actuarial Study App
// Main application logic
// Monday (local 00:00) of the week `offset` weeks from this one. Single source
// of truth for all week math — planner storage keys, date labels, weekly stats.
function mondayOf(offset=0){
  const d=new Date();
  d.setHours(0,0,0,0);
  d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);
  return d;
}
// Index of today within a Mon–Sun week (0=Mon … 6=Sun).
function todayIndex(){return (new Date().getDay()+6)%7;}

function shuffle(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}

// Brand palette — single source of truth for the colours used in the inline
// styles throughout the render functions (previously ~70 scattered hex literals).
// Kept in sync with the module/syllabus colours (modules.js) and the CSS theme
// tokens (styles.css). Change a brand colour here and it updates everywhere it's
// referenced as PALETTE.*.
const PALETTE = {
  blue:'#3D6FD1',          // primary · CM1 · mastery line
  teal:'#2E9C8E',          // good · CS1 · positive
  purple:'#6B5DD3',        // CB1
  red:'#C94040',           // again · danger · weak areas
  amber:'#C97B30',         // hard · readiness line · warnings
  gold:'#E2922E',          // study streak flame
  slate:'#616B7A',         // neutral · the "All" filter
  gray:'#7B8595',          // plain "Review" chip
  mute:'#D0D5DE',          // separators · empty rings
  ink:'#1B2330',           // always-dark surfaces (toast) — not theme-aware by design
  redSoft:'#FEE2DC',       // overdue "Review now" button background
  amberLine:'#F0C080',     // review-round banner border
  darkStatusBar:'#12161C', // dark-mode browser theme-color
};
// Circumference of the progress rings (2·π·r, r=26) — shared by every ring SVG.
const RING_CIRC=163.4;

// State
let state = {
  view:'home',
  module:'ALL',
  fcIndex:0, fcFlipped:false, fcDeck:[], fcPool:[], fcWeakQueue:[], fcReviewRound:false, fcTotalReviewed:0, fcSeen:{}, fcSessionSize:null, fcUndo:null,
  fcStarted:false, fcBrowse:false, fcBrowseFilter:'all', fcSearch:'', fcCounts:{due:0,fresh:0,later:0}, cbOpen:null,
  planEdit:false, planData:null, examDate:'2027-04-13', dailyGoal:45,
  addingTo:null, addMod:'CM1', addType:'Flashcards', chipDone:{},
  confirmModal:null,
  expandedTopics:{},
  expandedCourses:{CM1:true, CS1:true, CB1:true},
  planWeekOffset:0,
  drillSub: null,
  readOpen: null, ttShowAll: false,
  theme:'auto',
};

// ---- Theme / dark mode (client-side only) ----
function loadTheme(){try{return localStorage.getItem('tabula_theme_v1')||'auto';}catch(e){return 'auto';}}
function themeIsDark(t){return t==='dark'||(t==='auto'&&window.matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches);}
function applyTheme(t){
  const root=document.documentElement;
  if(t==='auto')root.removeAttribute('data-theme'); else root.setAttribute('data-theme',t);
  const meta=document.querySelector('meta[name=theme-color]');
  if(meta)meta.setAttribute('content',themeIsDark(t)?PALETTE.darkStatusBar:PALETTE.blue);
}
window.cycleTheme=function(){
  const order=['auto','light','dark'];
  state.theme=order[(order.indexOf(state.theme)+1)%3];
  try{localStorage.setItem('tabula_theme_v1',state.theme);}catch(e){}
  applyTheme(state.theme);
  render();
  showToast('Theme: '+state.theme);
};
function themeIcon(t){return t==='dark'?'🌙':t==='light'?'☀️':'🌗';}

// Pool (checked subtopic ids)
// Only syllabus papers / cards for the exams you're sitting (see ACTIVE_EXAMS)
const SYLLABUS_ACTIVE=SYLLABUS.filter(c=>examActive(c.code));
// The deck follows the project (see focus.js): studied topics, the next session, weak spots.
function inPool(c){return !c.skip&&examActive(c.module)&&(isWeakCard(c)||FOCUS_SUBS.has(c.sub));}
// Deck filters on the Flashcards screen (state.module holds the chosen id).
const DECKS=[
  {id:'ALL',label:'My topics',sub:'Sessions so far, the next one, and weak spots',color:'#2E9C8E'},
  {id:'WEAK',label:'Weak spots',sub:'Only things you got wrong in sessions',color:'#C94040'},
];
function deckMatch(c,f){return f==='ALL'||!f?true:f==='WEAK'?isWeakCard(c):examOf(c.module)===f;}
function deckLabel(f){const d=DECKS.find(x=>x.id===f);return d?d.label:f;}
function loadPool(){
  try{
    const s=localStorage.getItem('tabula_pool_v1');
    if(s)return JSON.parse(s);
  }catch(e){}
  // Default: nothing checked — a fresh user ticks the sections they've covered
  return {};
}
let pool=loadPool();
function savePool(){try{localStorage.setItem('tabula_pool_v1',JSON.stringify(pool));}catch(e){}}

// Mastery: {subId: {seen:N, good:N}} — updated when flashcards are rated
function loadMastery(){
  try{const s=localStorage.getItem('tabula_mastery_v1');if(s)return JSON.parse(s);}catch(e){}
  return {};
}
let mastery=loadMastery();
function saveMastery(){try{localStorage.setItem('tabula_mastery_v1',JSON.stringify(mastery));}catch(e){}}

// --- Per-card scheduling identity ----------------------------------------
// Spaced-repetition state (interval/easeFactor/nextReview/seen/good) is keyed
// per INDIVIDUAL card, not per subtopic, so rating one card only reschedules
// that card. Subtopic-level figures (mastery %, coverage, weak/overdue areas)
// are aggregated back up from the constituent cards via subStats().
const CARDS_BY_SUB=(()=>{const m={};for(const c of CARDS){(m[c.sub]||(m[c.sub]=[])).push(c);}return m;})();
// Subtopic id → {num, name, topic, exam} lookup, so a card can show exactly which
// syllabus subtopic it came from (card.sub is just the id, e.g. 'int-force').
const SUB_BY_ID=(()=>{
  const m={};
  (typeof SYLLABUS!=='undefined'?SYLLABUS:[]).forEach(course=>{
    const exam=examOf(course.code);
    course.topics.forEach(topic=>{
      topic.subs.forEach(s=>{ m[s.id]={num:s.num,name:s.name,topic:topic.name,exam}; });
    });
  });
  return m;
})();
function cardKey(c){
  if(c._key)return c._key;                     // memoised — cardKey runs on every card in hot filter/sort paths (buildDecks, browser, counts)
  const s=c.module+'|'+c.sub+'|'+c.q;         // content hash → stable across reordering
  let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;
  return c._key='k'+(h>>>0).toString(36);
}
function subStats(subId){
  let seen=0,good=0,last='';
  for(const c of (CARDS_BY_SUB[subId]||[])){
    const m=mastery[cardKey(c)];
    if(!m)continue;
    seen+=m.seen||0;good+=m.good||0;
    if(m.lastSeen&&(!last||new Date(m.lastSeen)>new Date(last)))last=m.lastSeen;
  }
  return {seen,good,lastSeen:last};
}
// One-time cleanup: drop legacy per-subtopic mastery keys from before the
// per-card model (they no longer match any card, so they'd just skew totals).
(function(){
  const valid=new Set();for(const c of CARDS)valid.add(cardKey(c));
  let changed=false;
  Object.keys(mastery).forEach(k=>{if(!valid.has(k)){delete mastery[k];changed=true;}});
  if(changed)saveMastery();
})();

function recordCardRating(key, rating){
  if(!mastery[key])mastery[key]={seen:0,good:0,lastSeen:'',interval:1,easeFactor:2.5,nextReview:''};
  const m=mastery[key];
  // Ensure SM-2 fields exist for records created before this update
  if(!m.interval)m.interval=1;
  if(!m.easeFactor)m.easeFactor=2.5;
  m.seen++;
  if(rating==='good'||rating==='easy'||rating==='Good'||rating==='Easy')m.good++;
  m.lastSeen=new Date().toDateString();
  // SM-2 interval update
  const r=rating.toLowerCase();
  m.lastRating=r; // remembered so the card browser can show what you last labelled it
  // Interval first (using the current ease, so it matches the button preview),
  // then nudge the ease factor for future reviews.
  m.interval=nextInterval(m.interval,m.easeFactor,r);
  if(r==='again')      m.easeFactor=Math.max(1.3,m.easeFactor-0.2);
  else if(r==='hard')  m.easeFactor=Math.max(1.3,m.easeFactor-0.15);
  else if(r==='easy')  m.easeFactor=Math.min(2.5,m.easeFactor+0.1);
  const nxt=new Date();nxt.setDate(nxt.getDate()+m.interval);
  m.nextReview=nxt.toDateString();
  saveMastery();
  // Track streak and today's card count
  const today=new Date().toDateString();
  if(studyStats.todayDate!==today){
    const yest=new Date();yest.setDate(yest.getDate()-1);
    if(studyStats.lastStudyDate===yest.toDateString()) studyStats.streak++;
    else if(studyStats.lastStudyDate!==today) studyStats.streak=1;
    studyStats.todayCards=0;
    studyStats.todayDate=today;
  }
  studyStats.todayCards++;
  studyStats.lastStudyDate=today;
  // QW-9: goal reached toast (once per day)
  if(studyStats.todayCards===state.dailyGoal&&studyStats.goalToastDate!==today){
    studyStats.goalToastDate=today;
    showToast('Goal reached! 🎉');
  }
  // Per-day weekly tracking for activity chart
  const wk=mondayOf().toDateString();
  if(studyStats.weekStart!==wk){studyStats.weekStart=wk;studyStats.weekCards=[0,0,0,0,0,0,0];}
  const di=todayIndex();
  studyStats.weekCards[di]=(studyStats.weekCards[di]||0)+1;
  saveStudyStats();
  recordDailySnapshot();
  checkMilestones();
}

// Study statistics (streak, daily card count, written questions answered)
function loadStudyStats(){
  try{const s=localStorage.getItem('tabula_stats_v1');if(s){const d=JSON.parse(s);if(!d.weekCards)d.weekCards=[0,0,0,0,0,0,0];if(!d.weekStart)d.weekStart='';if(!d.goalToastDate)d.goalToastDate='';return d;}}catch(e){}
  return {streak:0,lastStudyDate:'',todayCards:0,todayDate:'',writtenAnswered:0,weekCards:[0,0,0,0,0,0,0],weekStart:'',goalToastDate:''};
}
function saveStudyStats(){try{localStorage.setItem('tabula_stats_v1',JSON.stringify(studyStats));}catch(e){}}
let studyStats=loadStudyStats();

// The streak / today's-cards / weekly-bar counters only ever rolled over inside
// recordCardRating, so opening the app after a gap showed stale figures (a
// three-day-old "19 cards today", a streak that a gap should have broken) until
// the next rating self-corrected them. Reconcile on load so what you see on
// launch is already true. We deliberately DON'T touch lastStudyDate / todayDate
// here — recordCardRating still relies on `todayDate !== today` to fire its own
// rollover for the first card of a new day.
function reconcileStudyDay(){
  if(!studyStats)return;
  const today=new Date().toDateString();
  let changed=false;
  // Streak is broken once the last study day is older than yesterday.
  if(studyStats.lastStudyDate&&studyStats.lastStudyDate!==today){
    const yest=new Date();yest.setDate(yest.getDate()-1);
    if(studyStats.lastStudyDate!==yest.toDateString()&&studyStats.streak!==0){studyStats.streak=0;changed=true;}
  }
  // Today's counter belongs to today only.
  if(studyStats.todayDate!==today&&studyStats.todayCards!==0){studyStats.todayCards=0;changed=true;}
  // Weekly activity bars belong to the current Mon–Sun week only.
  const wk=mondayOf().toDateString();
  if(studyStats.weekStart!==wk&&(studyStats.weekCards||[]).some(n=>n)){studyStats.weekCards=[0,0,0,0,0,0,0];studyStats.weekStart=wk;changed=true;}
  if(changed)saveStudyStats();
}

// ============================================================
// ENHANCEMENTS (all client-side — no backend, single device)
// ============================================================

// --- Long-term trend history: one snapshot per calendar day ---
// A single bad snapshot (corrupt date, out-of-range %) would otherwise sit in
// the trend chart forever with no way for the user to clear it. Validate every
// entry on load and, if any were dropped, persist the repaired list immediately.
function isValidHistoryEntry(h){
  if(!h||typeof h!=='object')return false;
  const d=new Date(h.date+'T00:00:00'); if(isNaN(d))return false;
  const y=d.getFullYear(); if(y<2020||y>2100)return false;
  const pct=v=>typeof v==='number'&&isFinite(v)&&v>=0&&v<=100;
  return pct(h.mastery)&&pct(h.readiness);
}
function loadHistory(){
  try{
    const s=localStorage.getItem('tabula_history_v1');
    if(s){
      const arr=JSON.parse(s);
      if(Array.isArray(arr)){
        const clean=arr.filter(isValidHistoryEntry);
        if(clean.length!==arr.length){try{localStorage.setItem('tabula_history_v1',JSON.stringify(clean.slice(-180)));}catch(e){}}
        return clean;
      }
    }
  }catch(e){}
  return [];
}
let studyHistory=loadHistory();
function saveHistory(){try{localStorage.setItem('tabula_history_v1',JSON.stringify(studyHistory.slice(-180)));}catch(e){}}
function recordDailySnapshot(){
  const today=new Date().toISOString().slice(0,10);
  const snap={date:today,mastery:computeOverallMastery(),reviewed:totalCardsSeen(),cards:studyStats.todayCards||0,readiness:examReadiness()};
  const last=studyHistory[studyHistory.length-1];
  if(last&&last.date===today)studyHistory[studyHistory.length-1]=snap;
  else studyHistory.push(snap);
  saveHistory();
}

// --- Milestones / badges ---
const MILESTONES=[
  {id:'first-card',name:'First card',icon:'🎯',hint:'Review your first flashcard',test:()=>totalCardsSeen()>=1},
  {id:'cards-50',name:'50 cards',icon:'🃏',hint:'Review 50 cards in total',test:()=>totalCardsSeen()>=50},
  {id:'cards-250',name:'250 cards',icon:'📚',hint:'Review 250 cards in total',test:()=>totalCardsSeen()>=250},
  {id:'cards-1000',name:'1,000 cards',icon:'🏆',hint:'Review 1,000 cards in total',test:()=>totalCardsSeen()>=1000},
  {id:'streak-3',name:'3-day streak',icon:'🔥',hint:'Study 3 days in a row',test:()=>studyStats.streak>=3},
  {id:'streak-7',name:'7-day streak',icon:'⚡',hint:'Study 7 days in a row',test:()=>studyStats.streak>=7},
  {id:'streak-30',name:'30-day streak',icon:'🌟',hint:'Study 30 days in a row',test:()=>studyStats.streak>=30},
  {id:'cards-500',name:'500 cards',icon:'📖',hint:'Review 500 cards in total',test:()=>totalCardsSeen()>=500},
  {id:'goal-hit',name:'Daily goal',icon:'✅',hint:'Hit your daily card goal',test:()=>state.dailyGoal>0&&(studyStats.todayCards||0)>=state.dailyGoal},
  {id:'mastery-50',name:'Halfway there',icon:'📈',hint:'Reach 50% overall mastery',test:()=>computeOverallMastery()>=50},
  {id:'mastery-80',name:'Exam ready',icon:'🎓',hint:'Reach 80% overall mastery',test:()=>computeOverallMastery()>=80},
  {id:'module-80',name:'Module master',icon:'💎',hint:'Reach 80% mastery in any one exam',test:()=>MODULES.some(m=>moduleCardMastery(m.id)>=80)},
];
function loadBadges(){try{const s=localStorage.getItem('tabula_badges_v1');if(s)return JSON.parse(s);}catch(e){}return {};}
let badges=loadBadges();
function saveBadges(){try{localStorage.setItem('tabula_badges_v1',JSON.stringify(badges));}catch(e){}}
function checkMilestones(){
  MILESTONES.forEach(ms=>{
    if(!badges[ms.id]&&ms.test()){badges[ms.id]=new Date().toISOString();saveBadges();showToast(ms.icon+' '+ms.name+' unlocked!');}
  });
}

// --- Exam readiness & pacing ---
function poolCoveragePct(){
  const pooled=CARDS.filter(c=>inPool(c));
  if(!pooled.length)return 0;
  const seen=pooled.filter(c=>{const m=mastery[cardKey(c)];return m&&m.seen>0;}).length;
  return Math.round(seen/pooled.length*100);
}
function examReadiness(){
  const cov=poolCoveragePct();
  const mast=computeOverallMastery();
  return Math.max(0,Math.min(100,Math.round(cov*0.4+mast*0.6)));
}
function unseenPoolCount(){
  return CARDS.filter(c=>inPool(c)).filter(c=>{const m=mastery[cardKey(c)];return !m||m.seen<1;}).length;
}
function cardsPerDayNeeded(){
  const days=daysToExamSigned();
  if(days<=0)return 0; // exam today or past → no meaningful per-day pace
  return Math.ceil(unseenPoolCount()/days);
}
function daysSinceStudy(){
  if(!studyStats.lastStudyDate)return 999;
  const last=new Date(studyStats.lastStudyDate);const now=new Date();now.setHours(0,0,0,0);last.setHours(0,0,0,0);
  return Math.round((now-last)/86400000);
}

// --- Data durability: backup age + persistent storage ---
function loadLastBackup(){try{return +localStorage.getItem('tabula_lastbackup_v1')||0;}catch(e){return 0;}}
function markBackup(){try{localStorage.setItem('tabula_lastbackup_v1',String(Date.now()));}catch(e){}}
function daysSinceBackup(){const t=loadLastBackup();return t?Math.floor((Date.now()-t)/86400000):999;}

// --- Calendar reminders (.ics) — the reliable no-backend way to get an
//     iPhone notification: the OS Calendar/Reminders app does the alerting ---
function icsEsc(s){return String(s).replace(/([\\,;])/g,'\\$1').replace(/\n/g,'\\n');}
window.addStudyReminder=function(){
  // Confirm first — clicking otherwise triggers an unexpected file download.
  showConfirm('This downloads a calendar file (.ics) with a daily 6 pm study reminder'+(state.examDate?' and your exam date':'')+'. Open the downloaded file to add these to your calendar app.',
    downloadStudyReminder,
    {title:'Add study reminder?', okLabel:'Download'});
};
function downloadStudyReminder(){
  const pad=n=>String(n).padStart(2,'0');
  const now=new Date();
  const dtstamp=now.getUTCFullYear()+pad(now.getUTCMonth()+1)+pad(now.getUTCDate())+'T'+pad(now.getUTCHours())+pad(now.getUTCMinutes())+pad(now.getUTCSeconds())+'Z';
  const start=now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate());
  let ics='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tabula//Study//EN\r\nCALSCALE:GREGORIAN\r\n';
  ics+='BEGIN:VEVENT\r\nUID:tabula-daily-'+start+'@tabula\r\nDTSTAMP:'+dtstamp+'\r\nDTSTART:'+start+'T180000\r\nDURATION:PT30M\r\nRRULE:FREQ=DAILY\r\nSUMMARY:'+icsEsc('📚 Tabula study session')+'\r\nDESCRIPTION:'+icsEsc('Daily actuarial revision — flashcards')+'\r\nBEGIN:VALARM\r\nTRIGGER:PT0S\r\nACTION:DISPLAY\r\nDESCRIPTION:'+icsEsc('Time to study')+'\r\nEND:VALARM\r\nEND:VEVENT\r\n';
  if(state.examDate){
    const ex=state.examDate.replace(/-/g,'');
    ics+='BEGIN:VEVENT\r\nUID:tabula-exam@tabula\r\nDTSTAMP:'+dtstamp+'\r\nDTSTART;VALUE=DATE:'+ex+'\r\nSUMMARY:'+icsEsc('🎓 IFoA exam day')+'\r\nBEGIN:VALARM\r\nTRIGGER:-P7D\r\nACTION:DISPLAY\r\nDESCRIPTION:'+icsEsc('Exam in one week')+'\r\nEND:VALARM\r\nEND:VEVENT\r\n';
  }
  ics+='END:VCALENDAR\r\n';
  const blob=new Blob([ics],{type:'text/calendar'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='tabula-study-reminders.ics';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  showToast('Reminder downloaded — open it to add to your calendar');
};

function showToast(msg){
  const t=document.createElement('div');
  t.textContent=msg;
  t.style.cssText=`position:fixed;bottom:32px;left:50%;transform:translateX(-50%);background:${PALETTE.ink};color:#fff;padding:12px 24px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 16px rgba(0,0,0,.25);opacity:1;transition:opacity .4s`;
  document.body.appendChild(t);
  setTimeout(()=>{t.style.opacity='0';setTimeout(()=>t.remove(),400);},2500);
}


// Compute overall mastery across all subtopics (unseen subtopics count as 0%)
function computeOverallMastery(){
  const allSubs=[];
  SYLLABUS_ACTIVE.forEach(c=>c.topics.forEach(t=>t.subs.forEach(s=>allSubs.push(s.id))));
  if(!allSubs.length) return 0;
  return Math.round(allSubs.reduce((a,id)=>a+subMastery(id),0)/allSubs.length);
}

// True once the student has actually studied something. Gates the "overdue"
// and "weak area" panels so a brand-new user isn't told they're already behind
// on day one — progress is still tracked from the very first card/question.
function totalCardsSeen(){return Object.values(mastery).reduce((a,m)=>a+(m.seen||0),0);}
function hasStudied(){return totalCardsSeen()>0 || (studyStats.writtenAnswered||0)>0;}

// Compute mastery for a module from card rating history (unseen subtopics count as 0%)
function moduleCardMastery(modId){
  const subs=[...new Set(CARDS.filter(c=>examOf(c.module)===modId).map(c=>c.sub))];
  if(!subs.length) return 0;
  return Math.round(subs.reduce((a,id)=>a+subMastery(id),0)/subs.length);
}

// Count cards available for a module (in pool)
function moduleCardsDue(modId){
  return CARDS.filter(c=>examOf(c.module)===modId&&inPool(c)).length;
}

function loadChipDone(){
  try{
    const s=localStorage.getItem('tabula_chipdone_v1');
    if(s){
      const all=JSON.parse(s), wk=weekKey(0), out={};
      // Chip-done is a "today" concept, so keep only the current week's ticks. This
      // scopes the checkboxes to the real calendar week and prunes older (and legacy
      // un-prefixed) keys, so storage can't grow without bound week after week.
      Object.keys(all).forEach(k=>{if(k.indexOf(wk+'-')===0)out[k]=all[k];});
      return out;
    }
  }catch(e){}
  return {};
}
function saveChipDone(){try{localStorage.setItem('tabula_chipdone_v1',JSON.stringify(state.chipDone));}catch(e){}}
// Today's-plan checkboxes are scoped to the current calendar week (its Monday
// date), so a chip ticked this Tuesday doesn't reappear as done on next Tuesday's
// chip (the old key was weekday-index only, which bled across weeks).
function chipDoneKey(dayIndex,chipIndex){return weekKey(0)+'-'+dayIndex+'-'+chipIndex;}

function loadExamDate(){
  try{
    const s=localStorage.getItem('tabula_examdate_v1');
    if(s){
      const o=JSON.parse(s);
      // Repair a date corrupted by an earlier build (or a stray edit) so the
      // countdown can't get stuck on garbage the user has no way to clear.
      if(o&&!sanitizeExamDate(o.examDate))o.examDate=CS1_EXAMS.A;
      // The old default (Sept 2026) has passed: move to the CS1A sitting.
      if(o&&o.examDate<'2027-01-01')o.examDate=CS1_EXAMS.A;
      return o;
    }
  }catch(e){}
  return {examDate:CS1_EXAMS.A,dailyGoal:45,sessionSize:null};
}
function saveExamDate(){try{localStorage.setItem('tabula_examdate_v1',JSON.stringify({examDate:state.examDate,dailyGoal:state.dailyGoal,sessionSize:state.fcSessionSize}));}catch(e){}}

// Init
(function init(){
  const ed=loadExamDate();
  state.examDate=ed.examDate;
  state.dailyGoal=ed.dailyGoal;
  state.fcSessionSize=(typeof ed.sessionSize==='number'&&ed.sessionSize>0)?ed.sessionSize:null;
  state.theme=loadTheme();applyTheme(state.theme);
  if(window.matchMedia)matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(state.theme==='auto'){applyTheme('auto');render();}});
  // Ask the browser to keep our localStorage from being evicted (no prompt on
  // most mobile browsers) — the closest thing to durability without a server.
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}
  state.planData=loadPlanForWeek(0);
  state.chipDone=loadChipDone();
  reconcileStudyDay();
})();

// Signed days from today (local midnight) to the exam — negative once it's past.
function daysToExamSigned(){
  const today=new Date();today.setHours(0,0,0,0);
  const ex=new Date(state.examDate+'T00:00:00');
  if(isNaN(ex))return 0;
  return Math.round((ex-today)/86400000);
}
// Non-negative countdown used across the UI (0 on/after exam day).
function daysToExam(){return Math.max(0,daysToExamSigned());}
// True once the exam date is in the past — used to flag a stale/mistyped date
// instead of showing a "0 days" countdown and an absurd catch-up goal.
function examLapsed(){return daysToExamSigned()<0;}

// How many cards to review before the weak-card review round. Defaults to the
// daily goal ("same number as the daily target") but can be set independently
// on the flashcards screen.
function fcSessionCap(){
  const n=(typeof state.fcSessionSize==='number'&&state.fcSessionSize>0)?state.fcSessionSize:state.dailyGoal;
  return Math.max(1,n||20);
}

function cardIsDue(c){
  const m=mastery[cardKey(c)];
  if(!m||!m.nextReview)return true;
  const t=new Date();t.setHours(0,0,0,0);
  return new Date(m.nextReview)<=t;
}

// The single source of truth for SM-2 interval progression, shared by the live
// scheduler (recordCardRating) and the button previews so the number you see is
// exactly the number you get. A card still "learning" (interval ≤ 1) uses fixed
// graduating steps so all four choices are visibly distinct — otherwise rounding
// collapses Again/Hard and Good/Easy to the same day on brand-new cards. Once a
// card is established the usual multiplicative spacing takes over, kept strictly
// increasing (Again < Hard < Good < Easy).
function nextInterval(prevIv, ef, rating){
  const iv=prevIv||1, e=ef||2.5;
  if(rating==='again')return 1;
  if(iv<=1) return rating==='hard'?2:rating==='good'?3:5; // learning steps (easy→5)
  if(rating==='hard') return Math.max(iv+1, Math.round(iv*1.2));
  if(rating==='good') return Math.max(iv+2, Math.round(iv*e));
  return Math.max(iv+3, Math.round(iv*e*1.35)); // easy
}
// Days a rating would schedule for this card right now, without mutating anything.
function previewInterval(c,rating){
  const m=mastery[cardKey(c)];
  return nextInterval(m&&m.interval, m&&m.easeFactor, rating);
}
// Human "3d" / "2wk" / "4mo" from a day count.
function fmtInterval(d){
  if(d<1)return '<1d';
  if(d<7)return d+'d';
  if(d<28)return Math.round(d/7)+'wk';
  if(d<365)return Math.round(d/30)+'mo';
  return (d/365).toFixed(d<730?1:0)+'y';
}
// When the card is next scheduled, as a short label ("new", "due", "in 5d").
function nextReviewLabel(c){
  const m=mastery[cardKey(c)];
  if(!m||!(m.seen>0))return 'new';
  if(cardIsDue(c))return 'due';
  const t=new Date();t.setHours(0,0,0,0);
  const d=Math.round((new Date(m.nextReview)-t)/86400000);
  return 'in '+fmtInterval(d);
}
// Coarse status bucket for the card browser. "solid" = rated well and scheduled
// out (the ones the user means by "labelled easy … won't be asked" for a while).
function cardStatus(c){
  const m=mastery[cardKey(c)];
  if(!m||!(m.seen>0))return 'new';
  if(cardIsDue(c))return 'due';
  return (m.lastRating==='again'||m.lastRating==='hard')?'learning':'solid';
}

// Cards in the study pool that are due for review today (drives the nav badges).
function poolDueCount(){return CARDS.filter(c=>inPool(c)&&cardIsDue(c)).length;}

// How many brand-new cards one session may introduce. Review-first: reviews that
// are actually due always take priority, and new material is rationed so a big
// unstudied pool can't bury the cards you've already started. Scales gently with
// session size but never lets new cards fill the whole session on their own.
function newCardCap(){
  return Math.max(5,Math.ceil(fcSessionCap()*0.6));
}

function buildDecks(){
  // Weak-spot warm-up: 5 weak cards, mixed topics, weakest/most overdue first.
  if(state.warmup){
    state.warmup=false;
    const weak=CARDS.filter(c=>isWeakCard(c)&&inPool(c));
    const score=c=>{const m=mastery[cardKey(c)];if(!m||!m.seen)return 0.5;return (m.good||0)/m.seen-(cardIsDue(c)?0.5:0);};
    const ranked=shuffle(weak).sort((x,y)=>score(x)-score(y));
    const deck=[],used={};
    for(const c of ranked){if(deck.length>=5)break;if((used[c.sub]||0)<2){deck.push(c);used[c.sub]=(used[c.sub]||0)+1;}}
    for(const c of ranked){if(deck.length>=5)break;if(!deck.includes(c))deck.push(c);}
    state.fcCounts={due:deck.length,fresh:0,later:0};state.fcPool=deck;state.fcDeck=deck;
    return;
  }
  // Mixed check: interleave check and weak-spot questions round-robin across studied topics.
  if(state.mixed){
    state.mixed=false;
    const bySub={};
    for(const c of shuffle(CARDS.filter(c=>inPool(c)&&(/^Check:/.test(c.topic||'')||isWeakCard(c))))){
      const k=c.sub.replace(/^cs1b-/,'');(bySub[k]||(bySub[k]=[])).push(c);
    }
    const lists=Object.values(bySub).map(l=>l.sort((a,b)=>(cardIsDue(b)-cardIsDue(a))));
    const deck=[];
    for(let i=0;deck.length<6&&lists.some(l=>l.length);i++){const l=lists[i%lists.length];if(l.length)deck.push(l.shift());}
    state.fcCounts={due:deck.length,fresh:0,later:0};state.fcPool=deck;state.fcDeck=deck;
    return;
  }
  let cards=CARDS;
  if(state.drillSub){cards=cards.filter(c=>c.sub===state.drillSub);state.drillSub=null;}
  else if(state.module!=='ALL') cards=cards.filter(c=>deckMatch(c,state.module));
  cards=cards.filter(c=>inPool(c));
  cards=shuffle(cards);
  // Split the eligible cards three ways.
  //   due   — already studied and scheduled for today or earlier (the review backlog)
  //   fresh — never seen
  //   later — studied, but not due until a future day (respect their spacing; don't show early)
  const todaySM=new Date();todaySM.setHours(0,0,0,0);
  const due=[],fresh=[],later=[];
  for(const c of cards){
    const m=mastery[cardKey(c)];
    if(!m||!(m.seen>0)) fresh.push(c);
    else if(!m.nextReview||new Date(m.nextReview)<=todaySM) due.push(c);
    else later.push(c);
  }
  // Review-first: clear the due backlog before any new material. Within due, lead
  // with the most-overdue, then your weakest subtopics. New cards start in your
  // weakest areas too. "later" cards are kept only for counters/browsing.
  due.sort((a,b)=>{
    const an=new Date(mastery[cardKey(a)].nextReview||0), bn=new Date(mastery[cardKey(b)].nextReview||0);
    if(+an!==+bn)return an-bn;
    return subMastery(a.sub)-subMastery(b.sub);
  });
  fresh.sort((a,b)=>(isWeakCard(b)-isWeakCard(a))||(subMastery(a.sub)-subMastery(b.sub)));
  later.sort((a,b)=>new Date(mastery[cardKey(a)].nextReview||0)-new Date(mastery[cardKey(b)].nextReview||0));
  state.fcCounts={due:due.length,fresh:fresh.length,later:later.length};
  state.fcPool=[...due,...fresh,...later]; // ordered full list — drives counters and the browser
  // Active deck: due reviews first, then top up with a rationed slice of new cards.
  const cap=fcSessionCap();
  const deck=due.slice(0,cap);
  if(deck.length<cap) deck.push(...fresh.slice(0,Math.min(newCardCap(),cap-deck.length)));
  state.fcDeck=deck;
}

function filteredCards(){
  if(!state.fcDeck||state.fcDeck.length===0) buildDecks();
  return state.fcDeck;
}


// ========================
// RENDER
// ========================
// render() rebuilds app.innerHTML, so the .main scroll container is recreated and
// scroll jumps to the top. For in-place edits (ticking a subtopic, expanding a
// row) capture the scroll offset and restore it after the rebuild.
function renderKeepScroll(){
  const y=document.querySelector('.main')?.scrollTop||0;
  render();
  const nm=document.querySelector('.main');
  if(nm)nm.scrollTop=y;
}
function render(){
  const app=document.getElementById('app');
  if(!app)return;
  try{
    app.innerHTML=`
    ${renderSidebar()}
    <div class="main">
      ${renderTopbar()}
      <main class="page-content" id="main-content" role="main" tabindex="-1">
        ${renderView()}
      </main>
    </div>
    ${renderMobileNav()}
    ${state.addingTo!==null?renderAddModal():''}
    ${state.confirmModal?renderConfirmModal():''}
  `;
  }catch(err){
    // Never white-screen: show a recoverable fallback instead of a blank app
    console.error('Render failed:',err);
    app.innerHTML=`<div style="max-width:420px;margin:60px auto;padding:24px;text-align:center;font-family:'Lexend',sans-serif">
      <div style="font-size:34px;margin-bottom:12px">😵‍💫</div>
      <div style="font-size:17px;font-weight:700;margin-bottom:8px">Something went wrong on this screen</div>
      <div style="font-size:14px;color:var(--t2);line-height:1.6;margin-bottom:20px">Your progress is saved. Try going back to the dashboard or reloading.</div>
      <button class="btn btn-primary" onclick="try{state.view='home';render()}catch(e){location.reload()}">Back to dashboard</button>
    </div>`;
    return;
  }
  // Typeset any LaTeX in newly rendered content. render() replaces #app's
  // innerHTML every call, so the math nodes from the previous render are already
  // detached. typesetClear() drops them from MathJax's internal list first —
  // without it that list grows unbounded across a long session and each typeset
  // has to walk every stale entry, which can stall the main thread after heavy
  // use. Scope typesetting to #app so we only process what's actually on screen.
  if(window.MathJax&&MathJax.typesetPromise){
    try{ if(MathJax.typesetClear) MathJax.typesetClear(); }catch(e){}
    MathJax.typesetPromise([app]).catch(()=>{});
  }
  // Set indeterminate state on topic checkboxes (partial selection)
  if(state.view==='progress'){
    SYLLABUS_ACTIVE.forEach(course=>course.topics.forEach(topic=>{
      const el=document.getElementById('tc-'+topic.id);
      if(el){
        const pooled=topic.subs.filter(s=>pool[s.id]).length;
        el.indeterminate=(pooled>0&&pooled<topic.subs.length);
      }
    }));
  }
}


const NAV_VIEWS=[
  {id:'home',label:'Dashboard',icon:`<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="6" height="6" rx="1.6" fill="currentColor"/><rect x="11" y="3" width="6" height="6" rx="1.6" fill="currentColor" opacity=".4"/><rect x="3" y="11" width="6" height="6" rx="1.6" fill="currentColor" opacity=".4"/><rect x="11" y="11" width="6" height="6" rx="1.6" fill="currentColor"/></svg>`},
  {id:'timetable',label:'Timetable',icon:`<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="4.5" width="14" height="12.5" rx="2.4" stroke="currentColor" stroke-width="1.7"/><path d="M3 8h14M7 3v3M13 3v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="m7.5 12 1.8 1.8 3.4-3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`},
  {id:'flashcards',label:'Flashcards',icon:`<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="5" y="5.5" width="12" height="9" rx="2.2" stroke="currentColor" stroke-width="1.7"/><path d="M3.4 8v6a2 2 0 0 0 2 2h7.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".45"/></svg>`},
  {id:'read',label:'Read',icon:`<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M10 5.5C8.4 4.4 6.2 4 3.5 4v11.5c2.7 0 4.9.4 6.5 1.5 1.6-1.1 3.8-1.5 6.5-1.5V4c-2.7 0-4.9.4-6.5 1.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 5.5V17" stroke="currentColor" stroke-width="1.7"/></svg>`},
  // Progress tab removed (Dec 2026): the deck now follows the project, so there's nothing to tick.
];

function renderMobileNav(){
  const badge=poolDueCount();
  return `<nav class="mobile-nav" aria-label="Main navigation">
    ${NAV_VIEWS.map(v=>{const lbl=v.id==='home'?'Home':v.id==='flashcards'?'Cards':v.label;return `<div class="mobile-nav-item${state.view===v.id?' active':''}" role="button" tabindex="0" aria-label="${lbl}${v.id==='flashcards'&&badge>0?', '+badge+' due':''}"${state.view===v.id?' aria-current="page"':''} onclick="go('${v.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();go('${v.id}')}">
      <div style="position:relative;display:flex;align-items:center;justify-content:center">
        ${v.icon}
        ${v.id==='flashcards'&&badge>0?`<span class="mobile-nav-badge" aria-hidden="true">${badge}</span>`:''}
      </div>
      <span>${lbl}</span>
    </div>`;}).join('')}
  </nav>`;
}

function renderSidebar(){
  const views=NAV_VIEWS;
  const d=daysToExam();
  const _fcDueBadge=poolDueCount(); // SM-2 due cards, shown as a sidebar badge
  return `<div class="sidebar">
    <div class="sidebar-logo">
      <div class="logo-mark"><svg width="18" height="18" viewBox="0 0 20 20"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5" opacity=".6"/><rect x="3" y="11" width="6" height="6" rx="1.5" opacity=".6"/><rect x="11" y="11" width="6" height="6" rx="1.5" opacity=".3"/></svg></div>
      <div><div class="sidebar-logo-text">Tabula</div><div class="sidebar-logo-sub">IFoA Study Companion</div></div>
    </div>
    <div class="sidebar-section">Study</div>
    ${views.map(v=>`<div class="nav-item${state.view===v.id?' active':''}" role="button" tabindex="0"${state.view===v.id?' aria-current="page"':''} aria-label="${v.label}${v.id==='flashcards'&&_fcDueBadge>0?', '+_fcDueBadge+' due':''}" onclick="go('${v.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();go('${v.id}')}" style="display:flex;align-items:center">
      <span class="nav-icon" aria-hidden="true">${v.icon}</span>${v.label}${v.id==='flashcards'&&_fcDueBadge>0?`<span aria-hidden="true" style="margin-left:auto;background:${PALETTE.red};color:#fff;font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:10px;min-width:18px;text-align:center;line-height:1.5">${_fcDueBadge}</span>`:''}
    </div>`).join('')}
    <div class="sidebar-bottom">
      <div class="exam-card mb-12">
        <div class="exam-card-label">Exam countdown</div>
        <div class="exam-card-days">${examLapsed()?'<span style="font-size:15px">Date passed</span>':d===0?'<span style="font-size:15px">Exam today</span>':d+' <span style="font-size:14px;font-weight:500;color:var(--t2)">days</span>'}</div>
        <div class="exam-card-sub">${formatExamDate(state.examDate)}</div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-ghost btn-sm" onclick="exportData()" style="flex:1;padding:7px 6px;font-size:11.5px;gap:4px" title="Download a backup of all your progress">⬇ Backup</button>
        <button class="btn btn-ghost btn-sm" onclick="triggerImport()" style="flex:1;padding:7px 6px;font-size:11.5px;gap:4px" title="Restore progress from a backup file">⬆ Restore</button>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="addStudyReminder()" style="width:100%;margin-top:6px;padding:7px 6px;font-size:11.5px;gap:4px" title="Download a calendar file with a daily study reminder + your exam date">🔔 Add study reminder</button>
    </div>
  </div>`;
}

function formatExamDate(d){
  if(!d)return '';
  const dt=new Date(d+'T00:00:00');
  if(isNaN(dt))return '';
  return dt.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
}

function renderTopbar(){
  const titles={home:'Dashboard',planner:'Weekly Planner',flashcards:'Flashcards',progress:'Topics & Progress',read:'Read',timetable:'CS1 Timetable'};
  const subs={home:'Good luck today — keep going!',planner:'Plan your study week',flashcards:'Spaced repetition review',progress:'Choose the topics you\'re studying · ticked sections feed your flashcards',read:'Short notes for your next sessions',timetable:'Your CS1 revision plan, day by day'};
  return `<div class="topbar">
    <div>
      <div class="topbar-title">${titles[state.view]||''}</div>
      <div class="topbar-sub">${subs[state.view]||''}</div>
    </div>
    <div class="topbar-right${state.view==='flashcards'?' topbar-right-fc':''}" style="gap:12px">
      <button class="btn btn-sm btn-ghost" onclick="cycleTheme()" title="Theme: ${state.theme} (tap to change)" aria-label="Change theme, currently ${state.theme}">${themeIcon(state.theme)}</button>
      ${state.view==='flashcards'&&state.fcStarted&&!state.fcBrowse?renderModulePills():''}
    </div>
  </div>`;
}

function renderModulePills(){
  const pills=DECKS.map(d=>d.id);
  return `<div role="group" aria-label="Filter flashcards" style="display:flex;gap:6px;flex-wrap:wrap">
    ${pills.map(p=>{
      const dk=DECKS.find(d=>d.id===p);
      const color=dk.color;
      const label=dk.label;
      const active=state.module===p;
      return `<div class="pill${active?' pill-active':''}" role="button" tabindex="0" aria-pressed="${active}" aria-label="Show ${label}" style="color:${color};background:${active?color+'18':'transparent'}" onclick="setModule('${p}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setModule('${p}')}">${label}</div>`;
    }).join('')}
  </div>`;
}

function renderView(){
  switch(state.view){
    case 'home': return renderHome();
    case 'planner': return renderPlanner();
    case 'flashcards': return renderFlashcards();
    case 'progress': return renderProgress();
    case 'read': return renderRead();
    case 'timetable': return renderTimetable();
    default: return renderHome();
  }
}

// ========================
// HOME
// ========================
// First-run getting-started panel. Shown until the student logs their first
// activity, then it's replaced by the real progress/overdue widgets.
function renderWelcome(){
  return `
  <div class="card mb-16" style="border:1px solid var(--border);background:var(--tint-blue)">
    <div style="font-size:18px;font-weight:700;margin-bottom:4px">👋 Welcome to Tabula</div>
    <div style="font-size:13.5px;color:var(--t2);line-height:1.6;margin-bottom:16px">
      Your actuarial study companion. Nothing's overdue and nothing's weak yet — this
      is a clean slate. Start a session and your streak, mastery and weak areas will
      build automatically from here.
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px">
      <button class="btn btn-primary" onclick="go('flashcards')">Start flashcards</button>
      <button class="btn btn-ghost" onclick="go('read')">Read the notes</button>
    </div>
    <div style="font-size:12px;color:var(--t3);margin-top:14px">${CARDS.filter(c=>examActive(c.module)).length} CS1 flashcards ready · ${daysToExam()} days to your exam</div>
  </div>`;
}

// Exam-readiness card: blends coverage + mastery, and tells you the cards/day
// pace needed to see every topic before the exam.
function renderReadiness(){
  const r=examReadiness();
  const cov=poolCoveragePct();
  const mast=computeOverallMastery();
  const need=cardsPerDayNeeded();
  const goal=state.dailyGoal||0;
  const daysLeft=daysToExamSigned();
  const lapsed=daysLeft<0;
  const col=r>=70?PALETTE.teal:r>=40?PALETTE.amber:PALETTE.red;
  const circ=RING_CIRC;const fill=Math.round(r/100*circ*10)/10;
  return `
  <div class="card mb-16">
    <div class="flex items-center justify-between mb-12">
      <div style="font-size:14px;font-weight:600">Exam readiness</div>
      <div class="text-xs text-secondary">${lapsed?'Exam date passed':daysLeft===0?'Exam is today':daysLeft+' days left'}</div>
    </div>
    <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
      <svg width="76" height="76" viewBox="0 0 60 60" style="flex-shrink:0">
        <circle cx="30" cy="30" r="26" fill="none" style="stroke:var(--s2)" stroke-width="6"/>
        <circle cx="30" cy="30" r="26" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${fill} ${circ-fill}" transform="rotate(-90 30 30)"/>
        <text x="30" y="34" text-anchor="middle" font-size="14" font-weight="700" style="fill:var(--t1)">${r}%</text>
      </svg>
      <div style="flex:1;min-width:180px">
        <div style="display:flex;gap:18px;margin-bottom:8px;align-items:flex-start">
          <div><div class="text-xs text-secondary">Coverage</div><div style="font-size:15px;font-weight:700">${cov}%</div></div>
          <div><div class="text-xs text-secondary">Mastery</div><div style="font-size:15px;font-weight:700">${mast}%</div></div>
          <details class="readiness-help"><summary aria-label="What do coverage and mastery mean?">What's this?</summary>
            <div class="readiness-help-body">
              <p><b>Coverage</b> — of the cards in your study pool, the share you've seen at least once. It's how much of your material you've <i>started</i>.</p>
              <p><b>Mastery</b> — of the cards you've reviewed, how often you actually knew them (rated Good or Easy). It's your <i>recall accuracy</i>.</p>
              <p><b>Readiness</b> blends the two (40% coverage + 60% mastery) — have you seen it, and do you know it.</p>
            </div>
          </details>
        </div>
        <div class="readiness-gap">You've <b>seen ${cov}%</b> of your cards and <b>recalled ${mast}%</b> of those — readiness blends the two, so it isn't the share of the syllabus you already know.</div>
        ${lapsed
          ?`<div style="font-size:12.5px;color:${PALETTE.red};font-weight:600">⚠ Your exam date has passed — update it so your pacing makes sense again.</div>
            <button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="go('planner')">Update exam date</button>`
          :daysLeft===0
          ?`<div style="font-size:12.5px;color:var(--t2)">Exam day — good luck! 🍀</div>`
          :`<div style="font-size:12.5px;color:var(--t2)">
              ${need>0?`~<strong style="color:var(--t1)">${need}</strong> new cards/day to see every topic before your exam.`:`You've seen every topic in your pool 🎉`}
            </div>
            ${need>goal&&need>0?`<button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="adjustGoalTo(${need})">Set daily goal to ${need}</button>`:need>0?`<div style="font-size:11.5px;color:${PALETTE.teal};font-weight:600;margin-top:6px">✓ Goal of ${goal}/day keeps you on pace</div>`:''}`
        }
      </div>
    </div>
    <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px">
      <button class="btn btn-ghost btn-sm" onclick="addStudyReminder()" title="Downloads a calendar file with a daily study reminder + your exam date">🔔 Add daily reminder to calendar</button>
    </div>
  </div>`;
}

// Gentle nudges: come-back-after-a-break, and back-up-your-data.
function renderNudges(){
  let out='';
  const dsince=daysSinceStudy();
  if(dsince>=2&&dsince<999){
    out+=`<div class="card mb-16" style="border:1px solid var(--border);background:var(--tint-amber);display:flex;align-items:center;gap:12px">
      <span style="font-size:22px">👋</span>
      <div style="flex:1"><div style="font-size:13.5px;font-weight:600">Welcome back — it's been ${dsince} days</div><div style="font-size:12px;color:var(--t2)">A quick session keeps your memory and your streak alive.</div></div>
      <button class="btn btn-primary btn-sm" onclick="startFC()">Study now</button>
    </div>`;
  }
  if(daysSinceBackup()>=14){
    out+=`<div class="card mb-16" style="display:flex;align-items:center;gap:12px">
      <span style="font-size:20px">💾</span>
      <div style="flex:1"><div style="font-size:13.5px;font-weight:600">Back up your progress</div><div style="font-size:12px;color:var(--t2)">Your data lives only on this device — save a backup so a cleared cache can't wipe it.</div></div>
      <button class="btn btn-ghost btn-sm" onclick="exportData()">Backup now</button>
    </div>`;
  }
  return out;
}

// Mastery/readiness trend from the daily snapshots.
function renderTrends(){
  const h=studyHistory.slice(-30);
  if(h.length<2)return `<div class="card mb-16"><div style="font-size:14px;font-weight:600;margin-bottom:6px">Progress over time</div><div class="text-sm text-secondary">Study on more than one day and your mastery trend will chart here.</div></div>`;
  const W=560,H=120,padX=8,padY=10;
  const xs=i=>padX+i*((W-2*padX)/(h.length-1));
  const ys=v=>padY+(1-(v||0)/100)*(H-2*padY);
  const line=key=>h.map((s,i)=>`${i?'L':'M'}${xs(i).toFixed(1)},${ys(s[key]).toFixed(1)}`).join(' ');
  const last=h[h.length-1], first=h[0];
  const delta=(last.mastery||0)-(first.mastery||0);
  const fmtD=d=>{const x=new Date(d+'T00:00:00');return isNaN(x)?'':x.toLocaleDateString('en-GB',{day:'numeric',month:'short'});};
  // Horizontal gridlines at 0/50/100% — SVG needs style="stroke:var(...)"; the
  // stroke="" presentation attribute doesn't accept CSS variables.
  const grid=[0,50,100].map(v=>`<line x1="${padX}" y1="${ys(v).toFixed(1)}" x2="${W-padX}" y2="${ys(v).toFixed(1)}" style="stroke:var(--border)" stroke-width="1"${v===50?' stroke-dasharray="4 4"':''}/>`).join('');
  return `
  <div class="card mb-16">
    <div class="flex items-center justify-between mb-12">
      <div style="font-size:14px;font-weight:600">Progress over time</div>
      <div class="text-xs" style="color:${delta>=0?PALETTE.teal:PALETTE.red};font-weight:600">${delta>=0?'▲':'▼'} ${Math.abs(delta)}% mastery · ${h.length} days</div>
    </div>
    <div style="display:flex;gap:8px">
      <div style="display:flex;flex-direction:column;justify-content:space-between;height:120px;font-size:10px;color:var(--t3);text-align:right;flex-shrink:0;padding:7px 0">
        <span>100%</span><span>50%</span><span>0%</span>
      </div>
      <div style="flex:1;min-width:0">
        <svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" style="display:block;height:120px">
          ${grid}
          <path d="${line('readiness')}" fill="none" style="stroke:${PALETTE.amber}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/>
          <path d="${line('mastery')}" fill="none" style="stroke:${PALETTE.blue}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--t3);margin-top:3px">
          <span>${fmtD(first.date)}</span>${h.length>3?`<span>${fmtD(h[Math.floor((h.length-1)/2)].date)}</span>`:''}<span>${fmtD(last.date)}</span>
        </div>
      </div>
    </div>
    <div style="display:flex;gap:16px;margin-top:10px;font-size:11.5px;color:var(--t2);flex-wrap:wrap">
      <span><span style="display:inline-block;width:12px;height:3px;background:${PALETTE.blue};vertical-align:middle;border-radius:2px"></span> Mastery <b style="color:var(--t1)">${last.mastery||0}%</b></span>
      <span><span style="display:inline-block;width:12px;height:3px;background:${PALETTE.amber};vertical-align:middle;border-radius:2px"></span> Readiness <b style="color:var(--t1)">${last.readiness||0}%</b></span>
    </div>
  </div>`;
}

// Local achievements — motivation without any social layer.
function renderMilestones(){
  const earned=MILESTONES.filter(m=>badges[m.id]).length;
  return `
  <div class="card mb-16">
    <div class="flex items-center justify-between mb-12">
      <div style="font-size:14px;font-weight:600">Milestones</div>
      <div class="text-xs text-secondary">${earned} / ${MILESTONES.length} unlocked</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px">
      ${MILESTONES.map(m=>{const got=!!badges[m.id];const tip=got?'Unlocked · '+m.hint:'Locked · '+m.hint;return `
        <div title="${escHtml(tip)}" aria-label="${escHtml(m.name+(got?', unlocked':', locked — '+m.hint))}" style="text-align:center;padding:10px 6px;border:1px solid var(--border);border-radius:10px;opacity:${got?1:0.45};background:${got?'var(--tint-teal)':'transparent'};cursor:help">
          <div style="font-size:22px;filter:${got?'none':'grayscale(1)'}">${m.icon}</div>
          <div style="font-size:11px;font-weight:600;margin-top:3px;color:var(--t1)">${m.name}</div>
          <div style="font-size:9.5px;color:var(--t2);margin-top:2px;line-height:1.3">${escHtml(m.hint)}</div>
        </div>`;}).join('')}
    </div>
  </div>`;
}

function renderHome(){
  const firstRun=!hasStudied();
  const todayDi=todayIndex();
  const wc=studyStats.weekCards||[0,0,0,0,0,0,0];
  const maxCards=Math.max(...wc,1);
  const weekTotal=wc.reduce((a,b)=>a+(b||0),0);
  const barData=[
    {d:'M',cards:wc[0],today:todayDi===0},{d:'T',cards:wc[1],today:todayDi===1},{d:'W',cards:wc[2],today:todayDi===2},
    {d:'T',cards:wc[3],today:todayDi===3},{d:'F',cards:wc[4],today:todayDi===4},{d:'S',cards:wc[5],today:todayDi===5},{d:'S',cards:wc[6],today:todayDi===6}
  ];
  const dueCount=CARDS.filter(c=>inPool(c)).length;
  const overallMastPct=computeOverallMastery();
  const totalReviewed=totalCardsSeen();

  return `
  ${renderTodaySession()}
  ${renderTopicMap()}
  ${firstRun ? renderWelcome() : renderNudges()+renderOverdueAlerts()}
  <div class="hs-strip mb-16">
    <div><b>${examLapsed()?'—':daysToExamSigned()===0?'Today':daysToExam()}</b><span>days to CS1A</span></div>
    <div><b>🔥 ${studyStats.streak}</b><span>day streak</span></div>
    <div><b>${studyStats.todayCards}/${state.dailyGoal}</b><span>cards today</span></div>
  </div>
  ${firstRun ? '' : renderDangerZone()}

  <div class="mb-24">
    <div class="card">
      <div class="flex items-center justify-between mb-16">
        <div style="font-size:14px;font-weight:600">Study activity</div>
        <div class="text-sm text-secondary">This week</div>
      </div>
      <div class="bar-chart-wrap"${weekTotal===0?' style="position:relative"':''}>
        ${weekTotal===0?`<div class="bar-empty">No study yet this week — finish a session and your daily activity shows up here.</div>`:''}
        ${barData.map(b=>{
          // Empty week: flat, muted baseline under the caption (so it reads as an
          // empty chart, not a broken one) instead of near-invisible 3px stubs.
          const h=weekTotal===0?4:(b.cards?Math.max(4,Math.round((b.cards/maxCards)*130)):3);
          const cls=b.today?'bar-fill today-bar':(b.cards>0?'bar-fill':'bar-fill light-bar');
          return `<div class="bar-col">
            <div class="${cls}" style="height:${h}px;width:100%;opacity:${weekTotal===0?0.3:(b.cards>0||b.today?1:0.25)}"></div>
            <div class="bar-label">${b.d}</div>
          </div>`;
        }).join('')}
      </div>
      <div style="display:flex;align-items:center;gap:6px;margin-top:12px">
        <div class="text-xs text-secondary">Daily goal:</div>
        <div style="flex:1;height:5px;background:var(--s2);border-radius:3px;overflow:hidden"><div style="height:100%;width:${state.dailyGoal>0?Math.min(100,Math.round(studyStats.todayCards/state.dailyGoal*100)):0}%;background:${PALETTE.blue};border-radius:3px"></div></div>
        <div class="text-xs text-secondary">${studyStats.todayCards} / ${state.dailyGoal} cards</div>
      </div>
    </div>

  </div>
  ${MODULES.length>1?renderModuleMastery():''}`;
}

function renderModuleMastery(){
  return `<div class="card mt-16">
      <div class="flex items-center justify-between mb-16">
        <div style="font-size:14px;font-weight:600">Module mastery</div>
      </div>
      ${MODULES.map(m=>{
        const circ=RING_CIRC;
        const mast=moduleCardMastery(m.id);
        const due=moduleCardsDue(m.id);
        const fill=due>0?Math.round(mast/100*circ*10)/10:0;
        const ringColor=due>0?m.color:PALETTE.mute;
        const nameColor=due>0?'var(--t1)':'var(--t2)';   // theme-aware (was a hard-coded dark neutral → invisible in dark mode)
        const aria=`${m.name} — ${due>0?mast+'% mastery, '+due+' cards in pool':'not in pool'}`;
        return `<div class="flex items-center gap-12 mb-12" style="cursor:pointer" role="button" tabindex="0" aria-label="${escHtml(aria)}" onclick="go('progress')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();go('progress')}">
          <svg width="46" height="46" viewBox="0 0 60 60" style="flex-shrink:0">
            <circle cx="30" cy="30" r="26" class="ring-bg"/>
            <circle cx="30" cy="30" r="26" class="ring-fill progress-ring" stroke="${ringColor}" stroke-dasharray="${fill} ${circ-fill}"/>
            <text x="30" y="35.5" text-anchor="middle" font-size="17" font-weight="700" style="fill:${due>0?'var(--t1)':'var(--t3)'}">${due>0?mast+'%':'—'}</text>
          </svg>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:600;color:${nameColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.name}</div>
            <div style="font-size:11.5px;color:var(--t2)">${due>0?mast+'% mastery · '+due+' in pool':'not in pool'}</div>
          </div>
          ${due>0?`<span class="due-badge" style="flex-shrink:0">${due}</span>`:''}
        </div>`;
      }).join('')}
    </div>
`;
}

// ---------- Topic map: one tile per session, coloured by how well you know it ----------
const MAP_TITLES={'1.1':'Purpose of data analysis','1.2.1':'EDA in R','1.2.2':'Correlation','1.2.3':'PCA','2.1.1':'Discrete distributions','2.1.2–2.1.3':'Continuous distributions','2.1.4':'Poisson process','2.1.5–2.1.6':'Simulation','2.2':'Joint distributions','2.3':'Conditional expectation','2.4':'Generating functions','2.5':'Central limit theorem','2.6':'Sampling distributions'};
function topicTile(code,isNext){
  const subs=codeToSubs(code);
  const cards=CARDS.filter(c=>subs.includes(c.sub)&&inPool(c));
  let seen=0,good=0;cards.forEach(c=>{const m=mastery[cardKey(c)];if(m){seen+=m.seen||0;good+=m.good||0;}});
  const pct=seen?Math.round(good/seen*100):null;
  const weak=cards.filter(c=>isWeakCard(c)).length;
  const r=READINGS.find(x=>x.code===code);
  const tt=TIMETABLE.flatMap(d=>d.items).find(i=>i.code===code);
  const title=MAP_TITLES[code]||(r&&r.title)||(tt&&tt.title)||code;
  const lvl=isNext?'next':pct===null?'new':pct>=80?'strong':pct>=60?'ok':'weak';
  const label={next:'Up next',new:'Not tried yet',strong:'Strong',ok:'Getting there',weak:'Needs work'}[lvl];
  const sub=subs[0];
  return `<div class="tm-tile tm-${lvl}">
    <div class="tm-code">${escHtml(code)}</div>
    <div class="tm-title">${escHtml(title)}</div>
    <div class="tm-meter" aria-hidden="true"><div style="width:${pct===null?0:pct}%"></div></div>
    <div class="tm-meta">${label}${pct!==null?' · '+pct+'%':''}${weak?` · <span class="tm-wk">${weak} weak</span>`:''}</div>
    <div class="tm-btns">
      ${r?`<button class="tm-btn" onclick="openReading('${r.code}')" aria-label="Read ${escHtml(title)}">📖 Read</button>`:''}
      ${cards.length?`<button class="tm-btn" onclick="drillSubTopic('${sub}')" aria-label="Practise ${escHtml(title)}">🃏 Cards</button>`:''}
    </div>
  </div>`;
}
function renderTopicMap(){
  const next=(typeof nextSessionCodes==='function'?nextSessionCodes():[]).filter(c=>codeToSubs(c).length);
  const weakDue=CARDS.filter(c=>isWeakCard(c)&&inPool(c)).length;
  return `<div class="card mb-16">
    <div class="flex items-center justify-between mb-12">
      <div style="font-size:16px;font-weight:600">Your topic map</div>
      <div class="tm-key"><i class="k-weak"></i>Needs work <i class="k-ok"></i>OK <i class="k-strong"></i>Strong</div>
    </div>
    <div class="tm-grid">${STUDIED_CODES.map(c=>topicTile(c,false)).join('')}${next.map(c=>topicTile(c,true)).join('')}</div>
    ${weakDue?`<button class="btn btn-primary tm-warm" onclick="startWarmup()">⚡ 5-card weak-spot warm-up</button>`:''}
  </div>`;
}
window.startMixed=function(){state.mixed=true;startFC();};
window.startWarmup=function(){state.warmup=true;state.view='flashcards';state.fcDeck=null;startFC();};

function statCard(value,label,sub){
  return `<div class="stat-card">
    <div class="stat-label">${label}</div>
    <div class="stat-value">${value}</div>
    <div class="stat-sub">${sub}</div>
  </div>`;
}

// ========================
// PLANNER
// ========================
function renderPlanner(){
  const offset = state.planWeekOffset || 0;
  const plan = loadPlanForWeek(offset);
  state.planData = plan;
  const todayIdx = todayIndex();
  const isCurrentWeek = offset === 0;

  // Week label
  const monday = mondayOf(offset);
  const sunday = new Date(monday); sunday.setDate(monday.getDate()+6);
  const weekLabel = monday.toLocaleDateString('en-GB',{day:'numeric',month:'short'}) + ' – ' + sunday.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  // Which day of the shown week (if any) is exam day, so we can flag it.
  const examD = state.examDate ? new Date(state.examDate+'T00:00:00') : null;
  let examDi = -1;
  if (examD && !isNaN(examD)) {
    for (let i=0;i<7;i++){ const d=new Date(monday); d.setDate(monday.getDate()+i); if (d.toDateString()===examD.toDateString()){ examDi=i; break; } }
  }

  return `
  <div class="flex items-center justify-between mb-16" style="flex-wrap:wrap;gap:12px">
    <div class="flex items-center gap-12">
      <div>
        <label class="form-label">Exam date</label>
        <input type="date" value="${state.examDate}" min="${new Date().getFullYear()-1}-01-01" max="${new Date().getFullYear()+15}-12-31" onchange="setExamDate(this.value)" style="font-family:inherit;font-size:13px;border:1px solid var(--border);border-radius:8px;padding:6px 10px;color:var(--t1);background:var(--s1);outline:none">
      </div>
      <div>
        <label class="form-label">Daily goal (cards)</label>
        <div class="flex items-center gap-8">
          <button class="btn btn-ghost btn-sm" onclick="adjustGoal(-5)" aria-label="Decrease daily goal by 5">−</button>
          <span style="font-size:14px;font-weight:600;min-width:36px;text-align:center" aria-live="polite">${state.dailyGoal}</span>
          <button class="btn btn-ghost btn-sm" onclick="adjustGoal(5)" aria-label="Increase daily goal by 5">+</button>
        </div>
      </div>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-ghost btn-sm" onclick="autoSuggestPlan()" title="Fill empty days with sessions based on your weakest modules">✨ Suggest</button>
      <button class="btn ${state.planEdit?'btn-primary':'btn-ghost'}" onclick="togglePlanEdit()">
        ${state.planEdit?'Done editing':'Edit plan'}
      </button>
    </div>
  </div>

  <div class="flex items-center justify-between mb-16">
    <button class="week-nav-btn" onclick="shiftWeek(-1)" title="Previous week" aria-label="Previous week">←</button>
    <div style="text-align:center">
      <div style="font-size:14px;font-weight:700">${weekLabel}</div>
      ${!isCurrentWeek?`<button class="btn btn-ghost btn-sm" style="margin-top:4px;font-size:11.5px" onclick="shiftWeek(${-offset})">↩ Back to this week</button>`:`<div class="text-xs text-secondary" style="margin-top:2px">Current week</div>`}
    </div>
    <button class="week-nav-btn" onclick="shiftWeek(1)" title="Next week" aria-label="Next week">→</button>
  </div>

  <div class="planner-grid">
    ${plan.map((day,di)=>`
      <div class="plan-day${(di===todayIdx&&isCurrentWeek)?' today':''}${di===examDi?' exam-day':''}">
        <div>
          <div class="plan-day-head">${day.day}</div>
          <div class="plan-day-date">${day.date}</div>
          ${day.monthYear?`<div style="font-size:10px;color:var(--t3)">${day.monthYear}</div>`:''}
        </div>
        ${di===examDi?`<div class="plan-exam-badge" title="${formatExamDate(state.examDate)}">🎓 Exam day</div>`:''}
        ${day.chips.map((chip,ci)=>{
          // Outside edit mode every chip is a live shortcut into a session, so they
          // all get a pointer + keyboard handler (previously the module-less
          // "Review" chip looked identical but silently did nothing on click).
          const clickable=!state.planEdit;
          const act=chip.modId?`startFromChip('${chip.modId}','${chip.type||''}')`:`startFromChip('','')`;
          const tip=chip.modId?`Start ${chip.modId} flashcards`:'Start a review session (all exams, due cards first)';
          return `
          <div class="plan-chip" style="background:${chip.color}${clickable?';cursor:pointer':''}"${clickable?` role="button" tabindex="0" title="${escHtml(tip)}" onclick="${act}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${act}}"`:''}>
            <span class="plan-chip-label" title="${escHtml(chip.label)}">${chip.label}</span>
            ${state.planEdit?`<span onclick="removeChip(${di},${ci})" style="cursor:pointer;opacity:.8;font-size:14px;flex-shrink:0">×</span>`:''}
          </div>`;
        }).join('')}
        ${isCurrentWeek&&!state.planEdit&&di===todayIdx?`
          <div style="margin-top:4px;font-size:11px;color:${PALETTE.teal};font-weight:600">← today</div>
        `:''}
        ${state.planEdit
          ? `<button class="plan-add-btn" onclick="openAddModal(${di})">+ Add</button>`
          : (day.chips.length===0?`<button class="plan-add-btn" onclick="openAddModal(${di})" title="Add a study task to ${day.day}">+ Add task</button>`:'')}
      </div>
    `).join('')}
  </div>`;
}

window.shiftWeek = function(delta) {
  state.planWeekOffset = (state.planWeekOffset || 0) + delta;
  render();
};

function renderAddModal(){
  const di=state.addingTo;
  return `<div class="modal-overlay" onclick="closeAddModal()">
    <div class="modal-box" onclick="event.stopPropagation()">
      <div class="modal-title">Add study task</div>
      <div class="mb-12">
        <label class="form-label">Module</label>
        <select onchange="state.addMod=this.value">
          ${MODULES.map(m=>`<option value="${m.id}"${state.addMod===m.id?' selected':''}>${m.name}</option>`).join('')}
        </select>
      </div>
      <div class="mb-20">
        <label class="form-label">Type</label>
        <select onchange="state.addType=this.value">
          <option${state.addType==='Flashcards'?' selected':''}>Flashcards</option>
          <option${state.addType==='Review'?' selected':''}>Review</option>
        </select>
      </div>
      <div class="flex gap-8">
        <button class="btn btn-ghost" style="flex:1" onclick="closeAddModal()">Cancel</button>
        <button class="btn btn-primary" style="flex:1" onclick="confirmAdd(${di})">Add</button>
      </div>
    </div>
  </div>`;
}

// A themed, non-blocking replacement for window.confirm(). The native dialog
// halts the whole page (and can't be dismissed by automated tooling), which is
// what made "Clear all" appear to freeze — the work behind it is only a few ms.
function renderConfirmModal(){
  const c=state.confirmModal;
  return `<div class="modal-overlay" onclick="closeConfirm()">
    <div class="modal-box" onclick="event.stopPropagation()" role="alertdialog" aria-modal="true" aria-label="${escHtml(c.title||'Confirm')}">
      <div class="modal-title">${escHtml(c.title||'Are you sure?')}</div>
      <div style="font-size:13.5px;color:var(--t2);line-height:1.6;margin-bottom:20px">${escHtml(c.msg||'')}</div>
      <div class="flex gap-8">
        <button class="btn btn-ghost" style="flex:1" onclick="closeConfirm()">${escHtml(c.cancelLabel||'Cancel')}</button>
        <button class="btn ${c.danger?'btn-danger':'btn-primary'}" style="flex:1" onclick="confirmOk()">${escHtml(c.okLabel||'Confirm')}</button>
      </div>
    </div>
  </div>`;
}
// showConfirm(msg, onOk, opts?) — opts: {title, okLabel, cancelLabel, danger}
window.showConfirm=function(msg,onOk,opts){ state.confirmModal={msg,onOk,...(opts||{})}; render(); const b=document.querySelector('.modal-box button.btn-primary,.modal-box button.btn-danger'); if(b)b.focus(); };
window.closeConfirm=function(){ state.confirmModal=null; render(); };
window.confirmOk=function(){ const cb=state.confirmModal&&state.confirmModal.onOk; state.confirmModal=null; render(); if(typeof cb==='function')cb(); };

// ========================
// FLASHCARDS
// ========================
function renderFlashcards(){
  if(state.fcBrowse) return renderCardBrowser();
  if(!state.fcStarted) return renderFCStart();

  const cards=filteredCards();
  // Deck empty while a session is "running" means one of two things: the current
  // exam/pool has no cards at all, or every due + new card is done and only
  // future-scheduled cards remain (all caught up for today).
  if(cards.length===0){
    const eligible=CARDS.filter(c=>inPool(c)&&deckMatch(c,state.module));
    if(eligible.length===0){
      return `<div class="card" style="text-align:center;padding:60px 40px">
        <div style="font-size:32px;margin-bottom:12px">🃏</div>
        <div style="font-size:16px;font-weight:600;margin-bottom:8px">No cards in this selection</div>
        <div class="text-sm text-secondary mb-16">Try the other deck, or check back after your next session.</div>
        <div class="flex gap-8" style="justify-content:center;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="exitFC()">Change deck</button>
        </div>
      </div>`;
    }
    return renderCaughtUp();
  }

  const idx=Math.min(state.fcIndex,cards.length-1);
  if(state.fcIndex>=cards.length) return renderFCComplete(cards.length);

  const card=cards[idx];
  const sub=SUB_BY_ID[card.sub];
  const circ=RING_CIRC;
  const prog=Math.round((idx/cards.length)*circ*10)/10;
  const _fcLeft=Math.max(0,cards.length-idx); // remaining in this session — ticks every card
  const cts=state.fcCounts||{due:0,fresh:0,later:0};

  return `
  ${state.fcReviewRound?`<div style="background:var(--tint-amber);border:1px solid ${PALETTE.amberLine};border-radius:10px;padding:10px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px">
    <span style="font-size:16px">🔁</span>
    <div>
      <div style="font-size:13px;font-weight:600;color:${PALETTE.amber}">Review round — cards you found difficult</div>
      <div style="font-size:12px;color:var(--t2)">${cards.length} card${cards.length!==1?'s':''} to retry</div>
    </div>
  </div>`:`<div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;padding:8px 14px;background:var(--s2);border-radius:8px;margin-bottom:14px;font-size:12.5px;color:var(--t2)">
    <span><strong style="color:${PALETTE.blue}">${_fcLeft}</strong> left this session</span>
    <span style="color:${PALETTE.mute}">·</span>
    <span title="Cards you've studied before that are due for review"><strong style="color:var(--t1)">${cts.due}</strong> reviews due</span>
    <span style="color:${PALETTE.mute}">·</span>
    <span title="Cards you haven't seen yet"><strong style="color:var(--t1)">${cts.fresh}</strong> new</span>
    ${state.module!=='ALL'?`<span style="color:${PALETTE.mute}">·</span><span style="font-size:11px;opacity:.8">${deckLabel(state.module)} only</span>`:''}
    <span style="margin-left:auto;display:flex;align-items:center;gap:6px" title="Cards per session before the review round — changing keeps your place">
      <span style="font-size:11px;opacity:.85">Session</span>
      <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(-5)" aria-label="Fewer cards per session"${fcSessionCap()<=1?' disabled title="Minimum 1 card per session"':''}>−</button>
      <strong style="min-width:22px;text-align:center;color:var(--t1)" aria-live="polite">${fcSessionCap()}</strong>
      <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(5)" aria-label="More cards per session">+</button>
    </span>
  </div>`}
  <div class="flex items-center justify-between mb-20">
    <div class="text-sm text-secondary">${idx+1} of ${cards.length} cards</div>
    <div class="flex items-center gap-8">
      <svg width="32" height="32" viewBox="0 0 60 60" style="transform:rotate(-90deg)">
        <circle cx="30" cy="30" r="26" fill="none" style="stroke:var(--s2)" stroke-width="4"/>
        <circle cx="30" cy="30" r="26" fill="none" stroke="${state.fcReviewRound?PALETTE.amber:PALETTE.blue}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${prog} ${circ-prog}"/>
      </svg>
      ${state.fcUndo?`<button class="btn btn-ghost btn-sm" onclick="undoRating()" title="Undo your last rating">↩ Undo</button>`:''}
      <button class="btn btn-ghost btn-sm" onclick="resetFC()">Restart</button>
      <button class="btn btn-ghost btn-sm" onclick="exitFC()" title="Back to session setup">Exit</button>
    </div>
  </div>

  <div class="fc-card mb-20" style="border-top:4px solid ${card.color}" role="button" tabindex="0" aria-label="Flashcard — activate to ${state.fcFlipped?'hide':'reveal'} answer" onclick="flipCard()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();flipCard()}">
    <div style="margin-bottom:14px">
      <span class="badge" style="background:${card.color}18;color:${card.color}">${examOf(card.module)} · ${card.topic}</span>
      ${sub?`<div class="fc-subtopic"><span style="font-weight:700;color:var(--t1)">${sub.num}</span> ${escHtml(sub.name)}</div>`:''}
    </div>
    ${!state.fcFlipped
      ?`<div class="fc-q">${renderMd(card.q,!card.ai,'lines')}</div><div class="fc-flip-hint">Tap to see the answer</div>`
      :`<span style="font-size:13px;font-weight:600;color:var(--t2);display:block;margin-bottom:12px">Answer</span>
        <div style="width:48px;height:3px;border-radius:2px;background:${card.color}55;margin:0 0 14px"></div>
        <div class="fc-a">${renderMd(card.a,!card.ai,'bullets')}</div>${card.fig&&typeof FIG!=='undefined'?FIG.render(card.fig):''}`
    }
  </div>

  ${state.fcFlipped?`
  <div class="rating-row">
    <button class="rating-btn rating-again" onclick="rateCard('again')" title="You forgot it — the card resets, and it also comes back once more this session"><span class="rk">Again</span><span class="ri">${fmtInterval(previewInterval(card,'again'))}</span></button>
    <button class="rating-btn rating-hard" onclick="rateCard('hard')" title="A real struggle — scheduled sooner, and it also comes back once more this session"><span class="rk">Hard</span><span class="ri">${fmtInterval(previewInterval(card,'hard'))}</span></button>
    <button class="rating-btn rating-good" onclick="rateCard('good')" title="You recalled it with some effort — normal spacing, done for this session"><span class="rk">Good</span><span class="ri">${fmtInterval(previewInterval(card,'good'))}</span></button>
    <button class="rating-btn rating-easy" onclick="rateCard('easy')" title="It was effortless — waits the longest, done for this session"><span class="rk">Easy</span><span class="ri">${fmtInterval(previewInterval(card,'easy'))}</span></button>
  </div>
  <div class="rating-legend">The times show when each card is next <b>scheduled</b>. Cards you rate <b>Again</b> or <b>Hard</b> also come back once more before this session ends — <b>Easy</b> pushes it furthest out.</div>
  <div class="kb-hint"><span class="kb-key">1</span> Again &nbsp; <span class="kb-key">2</span> Hard &nbsp; <span class="kb-key">3</span> Good &nbsp; <span class="kb-key">4</span> Easy</div>
  <div class="swipe-hint">Swipe card&nbsp; → <b>Good</b> &nbsp;·&nbsp; ← <b>Again</b></div>`:`
  <div style="text-align:center" class="text-sm text-secondary">Rate yourself after flipping</div>
  <div class="kb-hint"><span class="kb-key">Space</span> or <span class="kb-key">→</span> to flip</div>
  <div class="swipe-hint">Tap or swipe the card to flip</div>`}`;
}

// Shown when a session's deck empties because everything due/new is done and only
// future-scheduled cards remain — the healthy end-state of review-first pacing.
function renderCaughtUp(){
  const later=(state.fcCounts&&state.fcCounts.later)||0;
  return `<div class="card" style="text-align:center;padding:56px 40px;max-width:500px;margin:0 auto">
    <div style="font-size:40px;margin-bottom:16px">🎯</div>
    <div style="font-size:20px;font-weight:700;margin-bottom:8px">All caught up${state.module!=='ALL'?' in '+deckLabel(state.module):''}</div>
    <div class="text-sm text-secondary mb-8">No cards are due right now and you've seen all the new ones in this selection.</div>
    ${later>0?`<div class="text-sm mb-24" style="color:${PALETTE.teal};font-weight:600">${later} card${later!==1?'s':''} scheduled for later — spaced repetition is doing its job.</div>`:'<div class="mb-16"></div>'}
    <div class="flex gap-12" style="justify-content:center;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="openCardBrowser()">Browse all cards</button>
      <button class="btn btn-ghost" onclick="exitFC()">Study a different exam</button>
    </div>
  </div>`;
}

function renderFCComplete(total){
  const dueLeft=(state.fcPool||[]).filter(cardIsDue).length;
  const cap=fcSessionCap();
  const nextBatch=Math.min(cap,dueLeft);
  // Distinct cards vs. total ratings: a card rated Again/Hard comes back in the
  // review round, so counting ratings can read as "6 cards" on a 5-card deck.
  const reviews=state.fcTotalReviewed;
  const unique=Object.keys(state.fcSeen||{}).length||reviews;
  const retried=Math.max(0,reviews-unique);
  return `<div class="card" style="text-align:center;padding:56px 40px;max-width:500px;margin:0 auto">
    <div style="font-size:40px;margin-bottom:16px">${dueLeft>0?'✅':'🎉'}</div>
    <div style="font-size:20px;font-weight:700;margin-bottom:8px">Session complete!</div>
    <div class="text-sm text-secondary mb-8">You reviewed <b style="color:var(--t1)">${unique}</b> card${unique!==1?'s':''} this session${retried>0?` — ${reviews} reviews in total, as ${retried} came back for a retry`:''}. Great work!</div>
    <div class="text-sm mb-24" style="color:${dueLeft>0?PALETTE.amber:PALETTE.teal};font-weight:600">
      ${dueLeft>0?`${dueLeft} card${dueLeft!==1?'s':''} still due in your pool`:`You're all caught up for today 🎯`}
    </div>
    <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-bottom:20px" title="Cards per session">
      <span style="font-size:12px;color:var(--t2)">Cards per session</span>
      <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(-5)" aria-label="Fewer cards per session"${fcSessionCap()<=1?' disabled title="Minimum 1 card per session"':''}>−</button>
      <strong style="min-width:22px;text-align:center" aria-live="polite">${cap}</strong>
      <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(5)" aria-label="More cards per session">+</button>
    </div>
    <div class="flex gap-12" style="justify-content:center;flex-wrap:wrap">
      ${dueLeft>0?`<button class="btn btn-primary" onclick="resetFC()">Continue — next ${nextBatch}</button>`:`<button class="btn btn-primary" onclick="exitFC('home')">Back to dashboard</button>`}
      <button class="btn btn-ghost" onclick="openCardBrowser()">Browse cards</button>
      <button class="btn btn-ghost" onclick="exitFC()">Setup</button>
    </div>
  </div>`;
}

// ========================
// FLASHCARDS — START SCREEN
// ========================
// Per-exam due / new / total counts for the pooled cards, so the picker can show
// what's waiting before you commit to a session.
function examCardStats(examId){
  const cs=CARDS.filter(c=>inPool(c)&&deckMatch(c,examId));
  let due=0,fresh=0;
  for(const c of cs){
    const m=mastery[cardKey(c)];
    if(!m||!(m.seen>0))fresh++;
    else if(cardIsDue(c))due++;
  }
  return {total:cs.length,due,fresh};
}

// The flashcards landing page: choose an exam, see what's waiting, set session
// size, then start. Also the doorway to the card browser. Shown whenever no
// session is running, so switching tabs and coming back lands here (never mid-deck).
function renderFCStart(){
  const pills=DECKS.map(d=>d.id);
  const cur=examCardStats(state.module);
  const startable=cur.due+cur.fresh>0;
  return `
  <div class="fc-start">
    <div class="card mb-16">
      <div style="font-size:15px;font-weight:700;margin-bottom:4px">What do you want to study?</div>
      <div class="text-sm text-secondary mb-16">Cards come from our sessions, the next topic on your timetable, and your weak spots. Due reviews come first.</div>
      <div class="fc-exam-grid">
        ${pills.map(p=>{
          const dk=DECKS.find(d=>d.id===p);
          const color=dk.color;
          const label=dk.label;
          const st=examCardStats(p);
          const active=state.module===p;
          return `<button class="fc-exam${active?' fc-exam-active':''}" style="--ec:${color}" aria-pressed="${active}" onclick="setModule('${p}')">
            <div class="fc-exam-name">${label}</div>
            <div class="fc-exam-sub">${dk.sub}</div>
            <div class="fc-exam-counts">
              <span class="fc-chip-due" title="Reviews due">${st.due} due</span>
              <span class="fc-chip-new" title="New cards">${st.fresh} new</span>
            </div>
          </button>`;
        }).join('')}
      </div>
    </div>

    <div class="card mb-16">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <div style="font-size:14px;font-weight:600">${deckLabel(state.module)} · this session</div>
          <div class="text-sm text-secondary">${cur.due} review${cur.due!==1?'s':''} due · ${cur.fresh} new card${cur.fresh!==1?'s':''} available</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px" title="How many cards before the difficult-card review round">
          <span style="font-size:12px;color:var(--t2)">Cards / session</span>
          <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(-5)" aria-label="Fewer cards"${fcSessionCap()<=1?' disabled':''}>−</button>
          <strong style="min-width:22px;text-align:center" aria-live="polite">${fcSessionCap()}</strong>
          <button class="btn btn-ghost btn-sm" style="padding:2px 8px" onclick="adjustSessionSize(5)" aria-label="More cards">+</button>
        </div>
      </div>
      ${cur.fresh>0?`<div class="text-xs text-secondary" style="margin-top:8px">Sessions lead with your due reviews, then top up with at most <b>${newCardCap()}</b> new card${newCardCap()!==1?'s':''} (~60% of the session size) — so a big backlog of new material can't bury cards you've already started. That's why a session can be shorter than the number above.</div>`:''}
      <div class="flex gap-12" style="margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-primary" style="flex:1;min-width:150px"${startable?'':' disabled title="Nothing due or new — you\'re caught up"'} onclick="startFC()">${startable?'Start session':'All caught up'}</button>
        <button class="btn btn-ghost" onclick="openCardBrowser()">Browse cards →</button>
      </div>
      ${!startable&&cur.total>0?`<div class="text-sm mb-8" style="color:${PALETTE.teal};font-weight:600;margin-top:12px;text-align:center">🎯 Nothing due right now — great time to browse or tick new topics.</div>`:''}
      ${cur.total===0?`<div class="text-sm text-secondary" style="margin-top:12px;text-align:center">No cards here yet. They'll appear after your next session.</div>`:''}
    </div>

    <div class="card">
      <div style="font-size:13px;font-weight:600;margin-bottom:10px">How rating works</div>
      <div class="fc-rate-legend">
        <div><span class="lg-dot" style="background:${PALETTE.red}"></span><b>Again</b> — forgot it. Resets; comes back tomorrow.</div>
        <div><span class="lg-dot" style="background:${PALETTE.amber}"></span><b>Hard</b> — a struggle. Comes back soon.</div>
        <div><span class="lg-dot" style="background:${PALETTE.teal}"></span><b>Good</b> — recalled it. Normal spacing.</div>
        <div><span class="lg-dot" style="background:${PALETTE.blue}"></span><b>Easy</b> — effortless. Waits the longest.</div>
      </div>
      <div class="text-sm text-secondary" style="margin-top:10px">Each session shows the exact number of days next to every button, so you always know what your choice does.</div>
    </div>
  </div>`;
}

// ========================
// FLASHCARDS — CARD BROWSER
// ========================
// Lets the student SEE every card's state — new, due, still being learned
// (last rated Again/Hard), or solid & scheduled out (last rated Good/Easy, "won't
// be asked for a while"). Filterable, respects the current exam + study pool.
function renderCardBrowser(){
  const cards=CARDS.filter(c=>inPool(c)&&deckMatch(c,state.module));
  const buckets={new:[],due:[],learning:[],solid:[]};
  cards.forEach(c=>buckets[cardStatus(c)].push(c));
  const meta={
    all:{label:'All',color:PALETTE.slate,n:cards.length},
    due:{label:'Due now',color:PALETTE.red,n:buckets.due.length},
    learning:{label:'Still learning',color:PALETTE.amber,n:buckets.learning.length},
    solid:{label:'Solid — waiting',color:PALETTE.teal,n:buckets.solid.length},
    new:{label:'New',color:PALETTE.blue,n:buckets.new.length},
  };
  const filter=state.fcBrowseFilter||'all';
  let list=filter==='all'?cards:buckets[filter]||[];
  // Order within the view: due → learning → new → solid, then by subtopic.
  const rank={due:0,learning:1,new:2,solid:3};
  list=list.slice().sort((a,b)=>{
    const r=rank[cardStatus(a)]-rank[cardStatus(b)];
    if(r!==0)return r;
    return (a.sub<b.sub?-1:a.sub>b.sub?1:0);
  });
  // Free-text search across the question, answer, subtopic and exam so you can
  // jump straight to a topic/keyword before a mock instead of scrolling the list.
  const q=(state.fcSearch||'').trim().toLowerCase();
  if(q){
    list=list.filter(c=>{
      const sub=SUB_BY_ID[c.sub];
      const hay=((c.q||'')+' '+(c.a||'')+' '+(sub?sub.num+' '+sub.name+' '+sub.topic:'')+' '+(c.topic||'')+' '+examOf(c.module)).toLowerCase();
      return hay.includes(q);
    });
  }
  const statusChip=c=>{
    const s=cardStatus(c);
    const m=mastery[cardKey(c)];
    const col=s==='new'?PALETTE.blue:s==='due'?PALETTE.red:s==='learning'?PALETTE.amber:PALETTE.teal;
    const lastTxt=m&&m.lastRating?m.lastRating.charAt(0).toUpperCase()+m.lastRating.slice(1):'';
    const when=nextReviewLabel(c);
    // "Good · due" is technically right (rated Good, but still on a short learning
    // step so it's due again) yet reads as a contradiction — spell it out on hover.
    const tip=s==='new'?'Not studied yet — a new card'
      :s==='due'?(lastTxt?`Last rated ${lastTxt}, and due again now for a quick retest (still on a short learning step)`:'Due for review now')
      :(lastTxt?`Last rated ${lastTxt} · next review ${when}`:`Next review ${when}`);
    return `<span class="cb-status" style="color:${col};background:${col}14" title="${escHtml(tip)}">${lastTxt?lastTxt+' · ':''}${when}</span>`;
  };
  const rows=list.slice(0,400).map(c=>{
    const sub=SUB_BY_ID[c.sub];
    const key=cardKey(c);
    const open=state.cbOpen===key;
    return `<div class="cb-row${open?' cb-row-open':''}" role="button" tabindex="0" aria-expanded="${open}" aria-label="Preview card" onclick="cbToggle('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();cbToggle('${key}')}">
      <span class="cb-dot" style="background:${c.color}"></span>
      <div class="cb-main">
        <div class="cb-q">${escHtml((c.q||'').replace(/\$[^$]*\$/g,'…').slice(0,120))}${(c.q||'').length>120?'…':''}</div>
        <div class="cb-sub">${examOf(c.module)}${sub?' · '+sub.num+' '+escHtml(sub.name):' · '+escHtml(c.topic||'')}</div>
      </div>
      ${statusChip(c)}
      <span class="cb-caret" aria-hidden="true">▶</span>
    </div>${open?`<div class="cb-preview">
      <div class="cb-preview-label">Question</div>
      <div class="cb-preview-q">${renderMd(c.q,!c.ai,'lines')}</div>
      <div class="cb-preview-divider" style="background:${c.color}55"></div>
      <div class="cb-preview-label">Answer</div>
      <div class="fc-a">${renderMd(c.a,!c.ai,'bullets')}</div>
      <div class="cb-preview-actions"><button class="btn btn-primary btn-sm" onclick="event.stopPropagation();drillSubTopic('${c.sub}')">Study this topic →</button></div>
    </div>`:''}`;
  }).join('');
  return `
  <div class="flex items-center justify-between mb-16" style="gap:10px;flex-wrap:wrap">
    <button class="btn btn-ghost btn-sm" onclick="closeCardBrowser()">← Back</button>
    <div class="text-sm text-secondary">${deckLabel(state.module)} · ${cards.length} card${cards.length!==1?'s':''} in your pool</div>
  </div>
  <div class="cb-search-wrap">
    <span class="cb-search-icon" aria-hidden="true">⌕</span>
    <input id="cb-search" class="cb-search" type="search" placeholder="Search cards — keyword, topic or formula…" value="${escHtml(state.fcSearch||'')}" oninput="setCardSearch(this.value)" aria-label="Search cards">
    ${q?`<button class="cb-search-clear" onclick="setCardSearch('')" aria-label="Clear search" title="Clear search">×</button>`:''}
  </div>
  ${q?`<div class="cb-search-count text-sm text-secondary">${list.length} match${list.length!==1?'es':''} for “${escHtml(state.fcSearch.trim())}”${filter!=='all'?' in '+meta[filter].label:''}</div>`:''}
  <div class="cb-filters">
    ${['all','due','learning','solid','new'].map(k=>`
      <button class="cb-filter${filter===k?' cb-filter-active':''}" style="--fc:${meta[k].color}" onclick="setBrowseFilter('${k}')">${meta[k].label} <span class="cb-count">${meta[k].n}</span></button>
    `).join('')}
  </div>
  <div class="cb-legend text-sm text-secondary">
    <b>Solid — waiting</b> are cards you rated Good/Easy; spaced repetition is deliberately holding them back until the date shown, so they won't be asked before then.
  </div>
  ${list.length===0?`<div class="card" style="text-align:center;padding:40px">${q?`No cards match “${escHtml(state.fcSearch.trim())}”. <button class="btn btn-ghost btn-sm" style="margin-left:8px" onclick="setCardSearch('')">Clear search</button>`:'No cards in this category.'}</div>`:`<div class="cb-list">${rows}</div>${list.length>400?`<div class="text-sm text-secondary" style="text-align:center;margin-top:12px">Showing first 400 of ${list.length}. Search to narrow down.</div>`:''}`}`;
}

// ========================
// PROGRESS
// ========================
function topicPoolPct(topic){
  if(!topic.subs.length) return 0;
  return Math.round(topic.subs.filter(s=>pool[s.id]).length/topic.subs.length*100);
}
function coursePoolPct(course){
  const allSubs=course.topics.flatMap(t=>t.subs);
  if(!allSubs.length) return 0;
  return Math.round(allSubs.filter(s=>pool[s.id]).length/allSubs.length*100);
}

// Fold the syllabus papers (CS1A, CS1B, …) into their whole exam (CS1) so the
// Progress page shows one card per exam. Each group keeps its constituent
// `papers` (for a paper sub-heading) plus a flattened `topics` list so the
// existing coverage/mastery helpers work unchanged.
function examGroups(){
  const order=[], byId={};
  SYLLABUS_ACTIVE.forEach(course=>{
    const code=examOf(course.code);
    if(!byId[code]){
      const mod=MODULES.find(m=>m.id===code);
      byId[code]={code, name:(mod&&mod.name)||course.name, color:(mod&&mod.color)||course.color, papers:[], topics:[]};
      order.push(code);
    }
    byId[code].papers.push(course);
    byId[code].topics.push(...course.topics);
  });
  return order.map(code=>byId[code]);
}

function renderProgress(){
  const allSubs=[];
  SYLLABUS_ACTIVE.forEach(c=>c.topics.forEach(t=>t.subs.forEach(s=>allSubs.push(s.id))));
  const checked=allSubs.filter(id=>pool[id]).length;

  return `
  <div class="flex items-center justify-between mb-20">
    <div class="text-sm text-secondary">${checked} / ${allSubs.length} subtopics covered in notes · Flashcards draw only from ticked sections</div>
    <div class="flex gap-8">
      <button class="btn btn-ghost btn-sm" onclick="poolAll(true)">Tick all</button>
      <button class="btn btn-ghost btn-sm" style="color:${PALETTE.red}" onclick="poolAll(false)">Clear all</button>
    </div>
  </div>

  ${renderTrends()}
  ${renderMilestones()}

  ${examGroups().map(course=>{
    const open=state.expandedCourses[course.code]!==false;
    const subCount=course.topics.reduce((a,t)=>a+t.subs.length,0);
    return `
    <div class="card mb-16">
      <div class="flex items-center gap-12 mb-4" style="cursor:pointer;user-select:none" onclick="toggleCourse('${course.code}')">
        <div style="width:4px;height:36px;border-radius:2px;background:${course.color};flex-shrink:0"></div>
        <div style="flex:1">
          <div style="font-size:16px;font-weight:700">${course.code} — ${course.name}</div>
          <div class="text-sm text-secondary">${course.topics.length} topics · ${subCount} subtopics</div>
        </div>
        <div style="text-align:right;margin-right:8px">
          <div style="font-size:20px;font-weight:700;color:${course.color}">${coursePoolPct(course)}%</div>
          <div class="text-xs text-secondary">covered</div>
        </div>
        <span style="color:var(--t2);font-size:14px;transition:transform .2s;display:inline-block;transform:rotate(${open?90:0}deg)">▶</span>
      </div>

      ${open?`
      <div style="margin-top:12px">
        ${course.papers.map((paper,pi)=>`
        ${course.papers.length>1?`<div style="font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--t2);margin:${pi?18:2}px 0 8px;padding-bottom:6px;border-bottom:1px solid var(--border)">${paper.code} · ${paper.name}</div>`:''}
        ${paper.topics.map(topic=>{
          const pct=topicPoolPct(topic);
          const pooled=topic.subs.filter(s=>pool[s.id]).length;
          return `
          <div>
            <div class="topic-row${state.expandedTopics[topic.id]?' expanded':''}" onclick="toggleTopic('${topic.id}')">
              <span class="expand-caret" style="color:var(--t2);font-size:12px">▶</span>
              <input type="checkbox" ${pct===100?'checked':''} onclick="event.stopPropagation();toggleTopic_pool('${topic.id}',this.checked)" style="flex-shrink:0;width:16px;height:16px;cursor:pointer" id="tc-${topic.id}">
              <div style="flex:1">
                <div style="font-size:13.5px;font-weight:600">${topic.name} <span style="color:var(--t2);font-weight:400">[${topic.w}%]</span></div>
                <div style="font-size:11.5px;color:var(--t2);margin-top:2px">${pooled}/${topic.subs.length} subtopics covered</div>
              </div>
              <div class="mastery-bar" style="max-width:100px">
                <div class="mastery-fill" style="width:${pct}%;background:${course.color}"></div>
              </div>
              <div style="font-size:13px;font-weight:600;color:${course.color};min-width:36px;text-align:right">${pct}%</div>
            </div>
            ${state.expandedTopics[topic.id]?topic.subs.map(sub=>{
              const covered=!!pool[sub.id];
              return `
              <div class="sub-row">
                <input type="checkbox" ${covered?'checked':''} onchange="togglePool('${sub.id}',this.checked)">
                <div style="flex:1">
                  <div style="font-size:12px;color:var(--t2);font-weight:600;margin-bottom:1px">${sub.num}</div>
                  <div style="font-size:13px">${sub.name}</div>
                </div>
                <span style="font-size:11px;color:${covered?PALETTE.teal:'var(--t2)'};flex-shrink:0;font-weight:600">${covered?'✓ covered':'not yet'}</span>
              </div>`;
            }).join(''):''}
          </div>`;
        }).join('')}`).join('')}
      </div>`:''}
    </div>`;
  }).join('')}`;
}

function subMastery(id){
  const s=subStats(id);
  return s.seen<1?0:Math.round(s.good/s.seen*100);
}

// ========================
// ACTIONS
// ========================
window.go=function(view){
  state.view=view;
  if(view==='read')state.readOpen=null;
  // Flashcards: don't reset here. Landing on the tab resumes an in-progress
  // session (the whole point of the fix); the start screen shows only when no
  // session is running. Explicit "study now" actions call startFC() instead.
  render();
};

// Begin (or restart) a flashcard session for the current exam filter. This is the
// single entry point for actually studying — the Start button, planner chips,
// weak-area drills, the dashboard shortcut and "Continue" all route through it.
window.startFC=function(){
  state.view='flashcards';
  state.fcStarted=true; state.fcBrowse=false;
  state.fcIndex=0; state.fcFlipped=false; state.fcWeakQueue=[]; state.fcReviewRound=false;
  state.fcTotalReviewed=0; state.fcSeen={}; state.fcUndo=null;
  buildDecks();
  render();
};

// Leave the current session and return to the start screen (or another view).
window.exitFC=function(dest){
  state.fcStarted=false; state.fcBrowse=false;
  state.view=dest||'flashcards';
  render();
};

window.openCardBrowser=function(){ state.fcBrowse=true; state.cbOpen=null; state.fcSearch=''; render(); };
window.closeCardBrowser=function(){ state.fcBrowse=false; state.cbOpen=null; state.fcSearch=''; render(); };
window.setBrowseFilter=function(f){ state.fcBrowseFilter=f; state.cbOpen=null; render(); };
// Expand/collapse a card's answer preview inline in the browser (accordion).
window.cbToggle=function(key){ state.cbOpen=state.cbOpen===key?null:key; renderKeepScroll(); };
// Live card-browser search. render() rebuilds #app, so restore focus + caret to
// the search box afterwards or typing a second character would lose focus.
let _cbSearchTimer=null;
window.setCardSearch=function(v){
  state.fcSearch=v;
  state.cbOpen=null;
  // Debounce the full re-render — it filters the whole card set (~1000), rebuilds
  // up to 400 rows and re-runs MathJax, which is too heavy to do on every
  // keystroke on mobile. The <input> updates natively meanwhile; we capture the
  // caret from the live field and restore it after the deferred render.
  if(_cbSearchTimer)clearTimeout(_cbSearchTimer);
  _cbSearchTimer=setTimeout(()=>{
    _cbSearchTimer=null;
    const live=document.getElementById('cb-search');
    const caret=live?live.selectionStart:null;
    render();
    const el=document.getElementById('cb-search');
    if(el){ el.focus(); try{const n=(caret==null?el.value.length:caret);el.setSelectionRange(n,n);}catch(e){} }
  },130);
};

window.setModule=function(mod){
  state.module=mod;
  // On the start screen / browser this just refilters the counts. Mid-session it
  // restarts the deck in the newly chosen exam.
  if(state.fcStarted&&!state.fcBrowse){
    state.fcIndex=0;state.fcFlipped=false;state.fcWeakQueue=[];state.fcReviewRound=false;state.fcTotalReviewed=0;state.fcSeen={};
    buildDecks();
  }
  render();
};

// Announce dynamic changes to screen readers via the polite live region
function announce(msg){
  const el=document.getElementById('a11y-live');
  if(el){el.textContent='';setTimeout(()=>{el.textContent=msg;},30);}
}

window.flipCard=function(){
  if(state.fcIndex>=filteredCards().length)return;
  state.fcFlipped=!state.fcFlipped;
  render();
  announce(state.fcFlipped?'Answer revealed':'Question shown');
};

window.rateCard=function(rating){
  const cards=filteredCards();
  if(state.fcIndex>=cards.length)return;
  const card=cards[state.fcIndex];
  // Snapshot everything a rating touches so it can be undone (fat-finger fix).
  if(card){
    const key=cardKey(card);
    state.fcUndo={
      key,
      m:mastery[key]?JSON.stringify(mastery[key]):null,
      stats:JSON.stringify(studyStats),
      // recordCardRating can also unlock a badge and push a daily-history snapshot,
      // so snapshot those too or an undo would leave them stuck (badge sticky,
      // history over-counted).
      badges:JSON.stringify(badges),
      history:JSON.stringify(studyHistory),
      deck:state.fcDeck.slice(),weak:state.fcWeakQueue.slice(),pool:(state.fcPool||[]).slice(),
      seen:JSON.stringify(state.fcSeen||{}),
      index:state.fcIndex,review:state.fcReviewRound,total:state.fcTotalReviewed
    };
    recordCardRating(key, rating);
    if(rating==='again'||rating==='hard') state.fcWeakQueue.push(card);
    // Distinct cards touched this session (so the completion screen can separate
    // "cards reviewed" from total ratings when a difficult card came back).
    if(!state.fcSeen)state.fcSeen={};
    state.fcSeen[key]=true;
    state.fcTotalReviewed++;
  }
  state.fcIndex++;
  state.fcFlipped=false;
  if(state.fcIndex>=state.fcDeck.length && state.fcWeakQueue.length>0){
    state.fcReviewRound=true;
    state.fcDeck=[...state.fcWeakQueue];
    state.fcWeakQueue=[];
    state.fcIndex=0;
  }
  render();
  const remaining=Math.max(0,(state.fcDeck?state.fcDeck.length:0)-state.fcIndex);
  announce(`Rated ${rating}. ${remaining} card${remaining===1?'':'s'} left.`);
};

window.resetFC=function(){
  state.fcStarted=true;state.fcBrowse=false;
  state.fcIndex=0;state.fcFlipped=false;state.fcWeakQueue=[];state.fcReviewRound=false;state.fcTotalReviewed=0;state.fcSeen={};state.fcUndo=null;buildDecks();
  render();
};

// Undo the most recent flashcard rating and put the card back in front of you.
window.undoRating=function(){
  const u=state.fcUndo;if(!u)return;
  if(u.m===null)delete mastery[u.key];else mastery[u.key]=JSON.parse(u.m);
  saveMastery();
  studyStats=JSON.parse(u.stats);saveStudyStats();
  if(u.badges!==undefined){try{badges=JSON.parse(u.badges);saveBadges();}catch(e){}}
  if(u.history!==undefined){try{studyHistory=JSON.parse(u.history);saveHistory();}catch(e){}}
  state.fcDeck=u.deck;state.fcWeakQueue=u.weak;state.fcPool=u.pool;
  state.fcIndex=u.index;state.fcReviewRound=u.review;state.fcTotalReviewed=u.total;
  if(u.seen!==undefined){try{state.fcSeen=JSON.parse(u.seen);}catch(e){}}
  state.fcFlipped=true;state.fcUndo=null;
  render();showToast('Undid last rating');
};

window.toggleTopic=function(id){
  state.expandedTopics[id]=!state.expandedTopics[id];
  renderKeepScroll();
};

window.toggleCourse=function(code){
  state.expandedCourses[code]=state.expandedCourses[code]===false?true:false;
  render();
};

function invalidateDecks(){state.fcDeck=[];state.fcPool=[];}

window.toggleTopic_pool=function(topicId, val){
  const topic=SYLLABUS.flatMap(c=>c.topics).find(t=>t.id===topicId);
  if(!topic) return;
  topic.subs.forEach(s=>{ pool[s.id]=val; });
  savePool();
  invalidateDecks();
  renderKeepScroll();
};

window.togglePool=function(id,val){
  pool[id]=val;
  savePool();
  invalidateDecks();
  renderKeepScroll();
};

function applyPoolAll(val){
  // Prune stale keys not in current syllabus before writing
  const validIds=new Set();
  SYLLABUS.forEach(c=>c.topics.forEach(t=>t.subs.forEach(s=>validIds.add(s.id))));
  Object.keys(pool).forEach(k=>{if(!validIds.has(k)) delete pool[k];});
  SYLLABUS_ACTIVE.forEach(c=>c.topics.forEach(t=>t.subs.forEach(s=>{pool[s.id]=val;})));
  savePool();
  invalidateDecks();
  render();
}
window.poolAll=function(val){
  if(!val){
    showConfirm('This removes every subtopic from your study pool, so no cards will be scheduled until you tick topics again.',
      ()=>applyPoolAll(false),
      {title:'Clear all subtopics?', okLabel:'Clear all', danger:true});
    return;
  }
  applyPoolAll(true);
};

window.togglePlanEdit=function(){
  state.planEdit=!state.planEdit;
  render();
};

window.openAddModal=function(dayIndex){
  state.addingTo=dayIndex;
  render();
};

window.closeAddModal=function(){
  state.addingTo=null;
  render();
};

window.confirmAdd=function(dayIndex){
  const plan=state.planData;
  if(!plan||dayIndex===null)return;
  const mod=MODULES.find(m=>m.id===state.addMod);
  const color=mod?mod.color:PALETTE.slate;
  const typeMap={'Flashcards':'flashcards','Review':null};
  plan[dayIndex].chips.push({
    label:`${state.addMod} · ${state.addType}`,
    color,
    modId:state.addMod,
    type:typeMap[state.addType]||null,
  });
  savePlanForWeek(plan, state.planWeekOffset||0);
  state.addingTo=null;
  render();
};

window.removeChip=function(dayIndex,chipIndex){
  const plan=state.planData;
  if(!plan)return;
  plan[dayIndex].chips.splice(chipIndex,1);
  savePlanForWeek(plan, state.planWeekOffset||0);
  render();
};

// A <input type="date"> commits intermediate values while you type the year, so
// a half-typed "2" briefly becomes year 0002. Reject anything that isn't a real
// date inside a sane window, otherwise the countdown shows "0 days" and a
// garbled date. Returns the normalised YYYY-MM-DD string, or null if invalid.
function sanitizeExamDate(val){
  if(!val||typeof val!=='string')return null;
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
  if(!m)return null;
  const d=new Date(val+'T00:00:00');
  if(isNaN(d))return null;
  const y=+m[1], nowY=new Date().getFullYear();
  if(y<nowY-1||y>nowY+15)return null;
  return val;
}
window.setExamDate=function(val){
  const ok=sanitizeExamDate(val);
  if(!ok){ showToast('Enter a valid exam date'); render(); return; }
  state.examDate=ok;
  saveExamDate();
  render();
};

window.adjustGoal=function(delta){
  state.dailyGoal=Math.max(5,state.dailyGoal+delta);
  saveExamDate();
  render();
};

window.adjustGoalTo=function(n){
  state.dailyGoal=Math.max(5,Math.round(n));
  saveExamDate();
  render();
  showToast('Daily goal set to '+state.dailyGoal);
};

// Cards per flashcard session (before the weak-card review round). Defaults to
// the daily goal; once the user sets it, it sticks. Minimum 5.
window.adjustSessionSize=function(delta){
  const cur=fcSessionCap();
  // Fine 1-card steps at the low end so very short (1–2 card) sessions are possible;
  // coarse 5-card steps higher up. Floor of 1.
  const step=((delta<0&&cur<=5)||(delta>0&&cur<5))?1:5;
  state.fcSessionSize=Math.max(1,cur+Math.sign(delta)*step);
  saveExamDate();
  // Re-slice the active deck to the new cap *in place* so the student keeps their
  // position instead of being bounced back to "card 1 of N". Skipped during the
  // weak-card review round (its deck isn't a pool slice) and on the completion
  // screen — there a plain re-render just refreshes the "Continue — next N" count.
  const midSession=state.view==='flashcards'&&!state.fcReviewRound&&state.fcDeck&&state.fcIndex<state.fcDeck.length;
  if(midSession&&state.fcPool&&state.fcPool.length){
    state.fcDeck=state.fcPool.slice(0,fcSessionCap());
  }
  render();
};

window.toggleChip=function(dayIndex,chipIndex,val){
  state.chipDone[chipDoneKey(dayIndex,chipIndex)]=val;
  saveChipDone();
  render();
};

window.startFromChip=function(modId,type){
  // A plain "Review" chip carries no module — start an all-exams session, which
  // review-first pacing leads with your due cards (exactly what "review" means).
  state.module = 'ALL';
  startFC();
};

function escHtml(s){
  if(!s)return '';
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Break inline "(1) … (2) …" and "(i) … (ii) …" enumerations onto separate lines.
// Runs on RAW text using sentinel chars (\x01 = line break, \x02…\x03 = marker span)
// so markers survive the math-segment split; sentinels become HTML after escaping.
// Only fires when the first two markers both appear after a sentence boundary, so
// notation like i^(p) and references like "shown in part (i)" are left alone.
function markEnums(text){
  const numSig=/(^|[.:;\]!?]\s+)\(1\)\s/.test(text)&&/[.:;\]!?]\s+\(2\)\s/.test(text);
  if(numSig){
    text=text.replace(/(^|[.:;\]!?]\s+)\((\d{1,2})\)\s+/g,(m,pre,n)=>
      pre.replace(/\s+$/,'')+(pre?' ':'')+(pre||n!=='1'?'\x01':'')+'\x02('+n+')\x03 ');
  }
  const romSig=/(^|[.:;\]!?]\s+)\(i\)\s/.test(text)&&/[.:;\]!?]\s+\(ii\)\s/.test(text);
  if(romSig){
    text=text.replace(/(^|[.:;\]!?]\s+)\(([ivx]{1,4})\)\s+/g,(m,pre,n)=>
      pre.replace(/\s+$/,'')+(pre?' ':'')+(pre||n!=='i'?'\x01':'')+'\x02('+n+')\x03 ');
  }
  return text;
}

// Break paragraphs into one sentence per chunk (\x04 = bullet item, \x01 = plain
// line break). Runs on RAW text after markEnums so enum items keep their own
// markers; abbreviations and decimals are protected; next sentence must start
// with a capital/digit/maths symbol so lowercase continuations stay joined.
function chunkSentences(text,mode){
  const mark=mode==='bullets'?'\x04':'\x01';
  return text.replace(/([.!?])(\s+)(?=[A-Z0-9£("Α-Ωα-ω₀-₉ₓⁿ¹²³∫Σ√])/g,(m,p,sp,off,str)=>{
    const before=str.slice(Math.max(0,off-7),off+1);
    if(/(e\.g\.|i\.e\.|etc\.|vs\.|cf\.|approx\.)$/i.test(before))return m;
    return p+' '+mark+' ';
  });
}

// ── Plain-text formula → LaTeX ──
// Static content writes maths as unicode text ("δ = ln(1 + i)", "A_x = Σ v^{k+1} k|qₓ").
// texifyMath detects maths-like token runs and converts them to \( … \) LaTeX for
// MathJax. Strict rules keep prose and R code untouched: a run must be made of
// maths tokens only (single letters, digits, operators, greek, known functions,
// 2-4 letter acronyms) AND contain a trigger (relational op, ^ _ ∫ √ Σ, or
// unicode sub/superscripts). "Duration of assets = duration of liabilities" and
// "lm(y ~ x1 * x2)" fail these tests and stay as text.
const TEX_FUNCS={ln:'\\ln',log:'\\log',exp:'\\exp',max:'\\max',min:'\\min',lim:'\\lim',Var:'\\operatorname{Var}',Cov:'\\operatorname{Cov}',Corr:'\\operatorname{Corr}',SD:'\\operatorname{SD}',MSE:'\\operatorname{MSE}',SE:'\\operatorname{SE}'};
const TEX_DIFFS=new Set(['dt','dx','ds','dv','dr','dn','du','di']);
// Common stats abbreviations that are words, not code. Whitelisting them as
// text-inside-math keeps notation like χ²(α, df) or an mgf/pdf reference as one
// coherent expression, instead of the tokenizer splitting at "df" and dumping a
// dangling ")" as literal text. They still only render as math when a real math
// trigger sits alongside them (see _texValid), so a bare "df" or R code like
// qt(0.975, df) is left untouched.
const TEX_WORDS=new Set(['df','pdf','cdf','mgf','iid','se','sd']);
const TEX_SUPS={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','ⁿ':'n','⁺':'+','⁻':'-','ᵀ':'T','ᵏ':'k'};
const TEX_SUBS={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','ₓ':'x','ₜ':'t','ₙ':'n','₊':'+','₋':'-'};
const TEX_GREEK={'α':'\\alpha ','β':'\\beta ','γ':'\\gamma ','δ':'\\delta ','ε':'\\varepsilon ','ζ':'\\zeta ','η':'\\eta ','θ':'\\theta ','κ':'\\kappa ','λ':'\\lambda ','μ':'\\mu ','ν':'\\nu ','ξ':'\\xi ','π':'\\pi ','ρ':'\\rho ','σ':'\\sigma ','τ':'\\tau ','υ':'\\upsilon ','φ':'\\phi ','χ':'\\chi ','ψ':'\\psi ','ω':'\\omega ','Γ':'\\Gamma ','Δ':'\\Delta ','Θ':'\\Theta ','Λ':'\\Lambda ','Φ':'\\Phi ','Ψ':'\\Psi ','Ω':'\\Omega ','Σ':'\\sum ','Π':'\\prod '};
const TEX_SYMS={'−':'-','–':'-','±':'\\pm ','·':'\\cdot ','×':'\\times ','≈':'\\approx ','≤':'\\le ','≥':'\\ge ','≠':'\\ne ','∝':'\\propto ','→':'\\to ','⇒':'\\Rightarrow ','∞':'\\infty ','∫':'\\int ','√':'\\surd ','∂':'\\partial ','∈':'\\in ','½':'\\tfrac{1}{2}','£':'\\pounds ','%':'\\%','&':'\\&','<':'\\lt ','>':'\\gt ','ä':'\\ddot{a}','′':"'"};
const TEX_CHAR_RE=/^[A-Za-z0-9̂̄̅αβγδεζηθκλμνξπρστυφχψωΓΔΘΛΦΨΩΣΠ₀-₉ₓₜₙ₊₋⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻ᵀᵏä=+\-*/^_(){}\[\]|.,:'′!<>≈≤≥≠∝→⇒∞∫√∂∈±½£%·×−–&]+$/;
const TEX_TRIG=/[=≈≤≥≠∝<>±→]|[\^_]|[∫√Σ]|[₀-₉ₓₜₙ₊₋]|[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻ᵀᵏ]|[̂̄̅]/;
function _texToken(tok){
  if(!TEX_CHAR_RE.test(tok))return false;
  if(/^[(\[]?(e\.g\.?|i\.e\.?|etc\.?|vs\.?|cf\.?)[,;:.)\]]*$/i.test(tok))return false;
  const runs=tok.match(/[A-Za-z]{2,}/g)||[];
  return runs.every(w=>TEX_FUNCS[w]!==undefined||TEX_DIFFS.has(w)||TEX_WORDS.has(w.toLowerCase())||/^[A-Z]{2,4}$/.test(w));
}
function _texValid(s){
  if(s.replace(/[\s().,;:'!]/g,'').length<2)return false;
  if(!TEX_TRIG.test(s))return false;
  // unbalanced braces make fatal TeX (unlike parens, which render fine)
  if((s.match(/{/g)||[]).length!==(s.match(/}/g)||[]).length)return false;
  const rm=s.match(/[=≈≤≥≠∝<>]/);
  if(rm){
    const i=s.indexOf(rm[0]);
    const operand=/[A-Za-z0-9αβγδεζηθκλμνξπρστυφχψω]|[₀-₉ₓₜₙ]|[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]/;
    if(!operand.test(s.slice(0,i))||!operand.test(s.slice(i+1)))return false;
  }else{
    if(!/[A-Za-zαβγδεζηθκλμνξπρστυφχψω]/.test(s))return false;
  }
  return true;
}
function _toTex(s){
  let t=s;
  // words first: functions, differentials, acronyms → \text{}; combining marks
  // before greek so \hat/\bar wrap the converted symbol
  t=t.replace(/[A-Za-z]{2,}/g,w=>TEX_FUNCS[w]||(TEX_DIFFS.has(w)?'\\,'+w:'\\text{'+w+'}'));
  // brace primed identifiers (q' → {q'}) so a following ^ isn't a double exponent
  t=t.replace(/([A-Za-z])[′']/g,"{$1'}");
  t=t.replace(/(.)̂/g,(m,c)=>'\\hat{'+(TEX_GREEK[c]?TEX_GREEK[c].trim():c)+'}');
  t=t.replace(/(.)[̄̅]/g,(m,c)=>'\\bar{'+(TEX_GREEK[c]?TEX_GREEK[c].trim():c)+'}');
  t=t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻ᵀᵏ]+/g,(m,off)=>{
    const v=m.split('').map(c=>TEX_SUPS[c]).join('');
    const prev=off>0?t[off-1]:'';
    return ((!prev||/[\s(=+*/·×,−-]/.test(prev))?'{}':'')+'^{'+v+'}';
  });
  t=t.replace(/[₀-₉ₓₜₙ₊₋]+/g,(m,off)=>{
    const v=m.split('').map(c=>TEX_SUBS[c]).join('');
    const prev=off>0?t[off-1]:'';
    return ((!prev||/[\s(=+*/·×,−-]/.test(prev))?'{}':'')+'_{'+v+'}';
  });
  t=t.replace(/\^\(([^()]{1,10})\)/g,'^{($1)}');
  t=t.replace(/_\(([^()]{1,10})\)/g,'_{($1)}');
  t=t.replace(/[αβγδεζηθκλμνξπρστυφχψωΓΔΘΛΦΨΩΣΠ]/g,c=>TEX_GREEK[c]);
  t=t.replace(/[−–±·×≈≤≥≠∝→⇒∞∫√∂∈½£%&<>ä′]/g,c=>TEX_SYMS[c]);
  return t;
}
function texifyMath(text){
  try{
    const parts=text.split(/(\s+)/);
    let out='',run='';
    const flush=()=>{
      if(!run)return;
      const m=run.match(/^([\s\S]*?)([\s.,;:]*)$/);
      const core=m[1],tail=m[2];
      if(_texValid(core)) out+='\\('+_toTex(core)+'\\)'+tail;
      else out+=run;
      run='';
    };
    for(const p of parts){
      if(/^\s+$/.test(p)){ if(run)run+=p; else out+=p; continue; }
      if(p&&_texToken(p)){ run+=p; }
      else { flush(); out+=p; }
    }
    flush();
    return out;
  }catch(e){ return text; }
}

// plain=true: escape + enumeration/formula formatting only, no markdown emphasis.
// Static exam content uses bare * ^ _ as notation (e.g. "D* = D/(1+i)") which
// markdown rules would corrupt — only AI-generated content gets full markdown.
// chunk ('bullets'|'lines') breaks plain content into one sentence per line;
// AI content structures itself with markdown so chunk is ignored when !plain.
function renderMd(text,plain,chunk){
  if(!text)return '';
  // Shield escaped \$ (e.g. R list-access model$coef) so paired $ are never
  // mis-read as MathJax inline-math delimiters; restored to a literal $ at the end
  text=text.replace(/\\\$/g,'\x05');
  text=markEnums(text);
  if(plain){
    if(chunk)text=chunkSentences(text,chunk);
    text=texifyMath(text);
  }
  // Split into math and non-math segments so math is never HTML-escaped
  const mathRe=/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g;
  const segments=[];
  let last=0,m;
  while((m=mathRe.exec(text))!==null){
    if(m.index>last)segments.push({t:'text',v:text.slice(last,m.index)});
    segments.push({t:'math',v:m[0]});
    last=m.index+m[0].length;
  }
  if(last<text.length)segments.push({t:'text',v:text.slice(last)});

  let html=segments.map(seg=>{
    if(seg.t==='math')return seg.v; // pass raw LaTeX to MathJax
    let h=escHtml(seg.v);
    if(!plain){
      h=h.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
      h=h.replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
      h=h.replace(/^###\s+(.+)$/gm,'<div style="font-weight:600;margin:10px 0 4px">$1</div>');
      h=h.replace(/^##\s+(.+)$/gm,'<div style="font-weight:700;margin:12px 0 4px">$1</div>');
    }
    h=h.replace(/^[-•]\s+(.+)$/gm,'<div style="display:flex;gap:6px;margin:3px 0"><span style="color:'+PALETTE.blue+';flex-shrink:0">•</span><span>$1</span></div>');
    h=h.replace(/^(\d+)\.\s+(.+)$/gm,'<div style="display:flex;gap:6px;margin:3px 0"><span style="color:'+PALETTE.blue+';font-weight:600;flex-shrink:0">$1.</span><span>$2</span></div>');
    h=h.replace(/\n\n+/g,'<br><br>');
    h=h.replace(/\n/g,'<br>');
    return h;
  }).join('');
  // Sentinels are resolved after joining so enum markers, line breaks and
  // bullet items can wrap around \( … \) math segments without fragmenting
  html=html.replace(/\x01/g,'<br>').replace(/\x02/g,'<span style="font-weight:600;color:'+PALETTE.blue+'">').replace(/\x03/g,'</span>');
  if(html.includes('\x04')){
    html='<div class="rd-li">'+html.replace(/\x04/g,'</div><div class="rd-li">')+'</div>';
  }
  // emit \$ so MathJax's processEscapes renders a literal $ instead of a delimiter
  html=html.replace(/\x05/g,'\\$');
  return html;
}

// ========================
// EXPORT / IMPORT
// ========================
window.exportData = function() {
  const payload = {
    mastery, pool,
    planData: state.planData,
    studyStats,
    examDate: state.examDate,
    dailyGoal: state.dailyGoal,
    sessionSize: state.fcSessionSize,
    chipDone: state.chipDone,
    history: studyHistory,
    badges,
    reads: readDone,
    timetable: ttDone,
    exportedAt: new Date().toISOString(),
    version: 3,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tabula-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  markBackup();
  render();
};

window.triggerImport = function() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json';
  inp.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.mastery) { mastery = data.mastery; saveMastery(); }
        if (data.pool) { pool = data.pool; savePool(); }
        if (data.planData) { state.planData = data.planData; savePlanForWeek(state.planData, 0); }
        if (data.studyStats) { studyStats = data.studyStats; saveStudyStats(); }
        if (data.examDate) { state.examDate = data.examDate; saveExamDate(); }
        if (typeof data.dailyGoal === 'number') { state.dailyGoal = data.dailyGoal; saveExamDate(); }
        if (typeof data.sessionSize === 'number') { state.fcSessionSize = data.sessionSize; saveExamDate(); }
        if (data.chipDone) { state.chipDone = data.chipDone; saveChipDone(); }
        if (Array.isArray(data.history)) { studyHistory = data.history; saveHistory(); }
        if (data.badges) { badges = data.badges; saveBadges(); }
        if (data.reads) { readDone = data.reads; saveReadDone(); }
        if (data.timetable) { ttDone = data.timetable; saveTtDone(); }
        render();
        showToast('Backup restored successfully');
      } catch(err) {
        showToast('Import failed — invalid backup file');
      }
    };
    reader.readAsText(file);
  };
  inp.click();
};

// ========================
// DANGER ZONE + OVERDUE ALERTS
// ========================
function renderDangerZone() {
  // Weak areas are judged only from topics the student has actually attempted.
  // Unseen topics aren't "weak" — they're just not started yet — so they never
  // appear here. Only genuinely low-scoring studied topics get flagged, which
  // keeps day one clean while still surfacing real gaps as they build up.
  const WEAK_PCT = 60; // studied topics scoring below this are flagged
  const rows = [];
  SYLLABUS_ACTIVE.forEach(course => {
    course.topics.forEach(topic => {
      topic.subs.forEach(sub => {
        if (!pool[sub.id]) return;
        const st = subStats(sub.id);
        if (st.seen < 1) return;                 // only judge what's been studied
        const pct = Math.round(st.good / st.seen * 100);
        if (pct >= WEAK_PCT) return;             // strong enough → not a weak area
        rows.push({id: sub.id, name: sub.name, num: sub.num, course: examOf(course.code), color: course.color, pct, seen: st.seen});
      });
    });
  });
  if (rows.length === 0) return '';
  rows.sort((a,b) => a.pct - b.pct);
  const weakest = rows.slice(0, 5);
  return `
  <div class="card mb-16">
    <div class="flex items-center justify-between mb-12">
      <div style="font-size:14px;font-weight:600;color:${PALETTE.red}">⚠ Weak areas — focus here${weakest.length>1?' ('+weakest.length+')':''}</div>

    </div>
    ${weakest.map(s => `
      <div class="danger-row" onclick="drillSubTopic('${s.id}')" style="cursor:pointer" title="Drill this topic">
        <span class="badge" style="background:${s.color}18;color:${s.color};font-size:10px;flex-shrink:0;white-space:nowrap">${s.course} ${s.num}</span>
        <div style="flex:1;font-size:12.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${escHtml(s.name)}</div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span style="font-size:13px;font-weight:700;color:${s.pct < 40 ? PALETTE.red : PALETTE.amber}">${s.pct}%</span>
          <span style="font-size:11px;color:var(--t2)">▶</span>
        </div>
      </div>`).join('')}
  </div>`;
}

// Drill a single sub-topic: store target sub so buildDecks() can filter
window.drillSubTopic = function(subId) {
  let modId = 'ALL';
  for (const course of SYLLABUS) {
    for (const topic of course.topics) {
      if (topic.subs.some(s => s.id === subId)) {
        modId = examOf(course.code);
        break;
      }
    }
    if (modId !== 'ALL') break;
  }
  const matchingCards = CARDS.filter(c=>c.sub===subId&&inPool(c));
  if(matchingCards.length===0){
    showToast(`No flashcards for this topic yet`);
    return;
  }
  state.module = 'ALL';
  state.drillSub = subId; // buildDecks reads this to filter
  startFC();               // starts a session; buildDecks() picks up drillSub
  showToast(`Drilling: ${subId.replace(/-/g,' ')} (${state.fcDeck.length} card${state.fcDeck.length!==1?'s':''})`);
};

// Auto-fill the current week's plan based on weakest modules
window.autoSuggestPlan = function() {
  // Rank modules by mastery (ascending — lowest first)
  const modMastery = MODULES.map(m => ({
    modId: m.id, name: m.name, color: m.color,
    pct: moduleCardMastery(m.id)
  })).sort((a,b) => a.pct - b.pct);

  const plan = loadPlanForWeek(state.planWeekOffset || 0);
  // Assign flashcard sessions: rotate through weakest 3 modules, skip Sunday
  const priorities = modMastery.slice(0, 3);
  let qi = 0, filled = 0;
  plan.forEach((day, i) => {
    if (i === 6) return; // leave Sunday free
    if (day.chips && day.chips.length > 0) return; // don't overwrite existing chips
    const mod = priorities[qi % priorities.length];
    qi++;
    filled++;
    day.chips = [{
      label: `${mod.modId} · Flashcards`,
      color: mod.color,
      modId: mod.modId,
      type: 'flashcards'
    }];
  });
  savePlanForWeek(plan, state.planWeekOffset || 0);
  state.planData = plan;
  render();
  // Honest feedback: the suggester only fills EMPTY weekdays, so when the week is
  // already planned nothing changes — say so instead of claiming a fill happened.
  showToast(filled>0
    ? `Filled ${filled} empty day${filled!==1?'s':''} with your weakest modules`
    : 'Every weekday already has a plan — clear a day first to get a suggestion');
};

function renderOverdueAlerts() {
  // Only surface topics the student has actually studied and then let go stale.
  // Never-seen topics are NOT "overdue" — flagging the whole syllabus on day one
  // is what made the app feel like you were already behind. New material is
  // simply waiting in the normal flashcard queue instead.
  const now = Date.now();
  const overdue = [];
  SYLLABUS_ACTIVE.forEach(course => {
    course.topics.forEach(topic => {
      topic.subs.forEach(sub => {
        if (!pool[sub.id]) return;
        const st = subStats(sub.id);
        if (!st.lastSeen) return; // never studied → not overdue
        const days = Math.floor((now - new Date(st.lastSeen).getTime()) / 86400000);
        if (days >= 14) overdue.push({name: sub.name, course: examOf(course.code), color: course.color, days, id: sub.id});
      });
    });
  });
  overdue.sort((a,b) => b.days - a.days);
  const top = overdue.slice(0, 3);
  if (top.length === 0) return '';
  return `
  <div class="overdue-alert mb-16">
    <div style="font-size:13px;font-weight:600;color:${PALETTE.red};margin-bottom:8px">📣 Topics overdue for review</div>
    ${top.map(t => `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px">
        <span class="badge" style="background:${t.color}18;color:${t.color};font-size:10px;flex-shrink:0">${t.course}</span>
        <span style="font-size:12.5px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(t.name)}</span>
        <span style="font-size:11.5px;color:${PALETTE.red};flex-shrink:0;font-weight:600">${t.days}d ago</span>
      </div>`).join('')}
    <button class="btn btn-sm" style="background:${PALETTE.redSoft};color:${PALETTE.red};border:none;margin-top:8px" onclick="startFC()">Review now →</button>
  </div>`;
}

// ========================
// PLANNER WEEK NAVIGATION
// ========================
function weekKey(offset) {
  return mondayOf(offset).toISOString().slice(0,10);
}

function loadPlanForWeek(offset) {
  const key = 'tabula_plan_v2_' + weekKey(offset);
  const monday = mondayOf(offset);
  try {
    const s = localStorage.getItem(key);
    if (s) {
      const plan = JSON.parse(s);
      // Always refresh date numbers to match the actual week
      plan.forEach((day, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        day.date = String(d.getDate());
        day.monthYear = d.toLocaleDateString('en-GB',{month:'short',year:'2-digit'});
      });
      return plan;
    }
  } catch(e) {}
  // Build default plan for this week
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const defaultChips = [
    [{label:'CB1 · Flashcards',color:PALETTE.purple,modId:'CB1',type:'flashcards'}],
    [{label:'CM1 · Flashcards',color:PALETTE.blue,modId:'CM1',type:'flashcards'},{label:'CS1 · Flashcards',color:PALETTE.teal,modId:'CS1',type:'flashcards'}],
    [{label:'CS1 · Flashcards',color:PALETTE.teal,modId:'CS1',type:'flashcards'}],
    [{label:'CM1 · Flashcards',color:PALETTE.blue,modId:'CM1',type:'flashcards'}],
    [{label:'CM1 · Flashcards',color:PALETTE.blue,modId:'CM1',type:'flashcards'},{label:'CB1 · Flashcards',color:PALETTE.purple,modId:'CB1',type:'flashcards'}],
    [{label:'Review',color:PALETTE.gray,modId:null,type:null}],
    [],
  ];
  return days.map((day, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {day, date: String(d.getDate()), monthYear: d.toLocaleDateString('en-GB',{month:'short',year:'2-digit'}), chips: (offset === 0 ? defaultChips[i] : [])};
  });
}

function savePlanForWeek(plan, offset) {
  const key = 'tabula_plan_v2_' + weekKey(offset);
  try { localStorage.setItem(key, JSON.stringify(plan)); } catch(e) {}
}

// ========================
// KEYBOARD SHORTCUTS
// ========================
document.addEventListener('keydown', function(e) {
  // Modals first: Escape closes, Enter confirms — so no keyboard trap.
  if (state.confirmModal) {
    if (e.key === 'Escape') { e.preventDefault(); closeConfirm(); }
    else if (e.key === 'Enter') { e.preventDefault(); confirmOk(); }
    return;
  }
  if (state.addingTo !== null) {
    if (e.key === 'Escape') { e.preventDefault(); closeAddModal(); }
    return;
  }
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // QW-4: S to start studying from Dashboard
  if (state.view === 'home' && (e.key === 's' || e.key === 'S')) {
    e.preventDefault(); startFC(); return;
  }
  // Card shortcuts only apply while actually studying — not on the start screen or browser.
  if (state.view === 'flashcards' && state.fcStarted && !state.fcBrowse) {
    const cards = filteredCards();
    if (state.fcIndex >= cards.length) return;
    if ((e.key === ' ' || e.key === 'ArrowRight') && !state.fcFlipped) {
      e.preventDefault(); flipCard(); return;
    }
    if (state.fcFlipped) {
      if (e.key === '1') { e.preventDefault(); rateCard('again'); }
      if (e.key === '2') { e.preventDefault(); rateCard('hard'); }
      if (e.key === '3') { e.preventDefault(); rateCard('good'); }
      if (e.key === '4') { e.preventDefault(); rateCard('easy'); }
    }
  }
});

// Touch swipe gestures on flashcards (event-delegated so they survive re-renders).
// The card follows the finger and, once flipped, tints green (Good) / red (Again)
// past the commit threshold. Unflipped → any swipe flips.
(function setupCardGestures(){
  const THRESH=55;
  let start=null, el=null, dragging=false;
  const reset=animate=>{
    if(el){
      if(animate)el.style.transition='transform .2s ease';
      el.style.transform='';
      const b=el.querySelector('.swipe-badge'); if(b)b.remove();
      const cur=el; setTimeout(()=>{if(cur)cur.style.transition='';},210);
    }
    start=null; el=null; dragging=false;
  };
  document.addEventListener('touchstart',e=>{
    const card=e.target.closest?e.target.closest('.fc-card'):null;
    if(!card){start=null;el=null;return;}
    const t=e.touches[0]; start={x:t.clientX,y:t.clientY}; el=card; dragging=false;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!start||!el||state.view!=='flashcards')return;
    const t=e.touches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
    if(!dragging && (Math.abs(dx)<8 || Math.abs(dx)<Math.abs(dy)))return; // allow vertical scroll
    dragging=true;
    el.style.transition='';
    el.style.transform=`translateX(${dx}px) rotate(${dx*0.03}deg)`;
    if(state.fcFlipped){
      let badge=el.querySelector('.swipe-badge');
      if(Math.abs(dx)>THRESH){
        const good=dx>0;
        if(!badge){badge=document.createElement('div');badge.className='swipe-badge';el.appendChild(badge);}
        badge.textContent=good?'✓ GOOD':'↻ AGAIN';
        badge.style.cssText=`position:absolute;top:14px;${good?'right':'left'}:14px;background:${good?PALETTE.teal:PALETTE.red};color:#fff;font-weight:700;font-size:13px;padding:5px 12px;border-radius:8px;font-family:'Lexend',sans-serif;letter-spacing:.03em`;
      }else if(badge){badge.remove();}
    }
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(!start){reset(false);return;}
    const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
    const horizontal=Math.abs(dx)>=THRESH && Math.abs(dx)>=Math.abs(dy)*1.3;
    const wasFlipped=state.fcFlipped, view=state.view;
    reset(!horizontal); // snap back only when not committing
    if(!horizontal||view!=='flashcards')return;
    if(!wasFlipped) flipCard(); else rateCard(dx>0?'good':'again');
  },{passive:true});
})();

render();
