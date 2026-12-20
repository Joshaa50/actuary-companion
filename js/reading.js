// Tabula — CS1 revision: Read tab (train notes) and Timetable view.
// Loaded before app.js; everything here runs only when called from render(),
// so it can use app.js globals (state, escHtml, renderMd, render, …).

const READ_KEY='tabula_reads_v1';     // {code: 'YYYY-MM-DD' read}
const TT_KEY='tabula_timetable_v1';   // {itemId: 1} ticked sessions (ids match the timetable artifact)
let readDone=(()=>{try{return JSON.parse(localStorage.getItem(READ_KEY)||'{}')||{};}catch(e){return {};}})();
let ttDone=(()=>{try{return JSON.parse(localStorage.getItem(TT_KEY)||'{}')||{};}catch(e){return {};}})();
function saveReadDone(){try{localStorage.setItem(READ_KEY,JSON.stringify(readDone));}catch(e){}}
function saveTtDone(){try{localStorage.setItem(TT_KEY,JSON.stringify(ttDone));}catch(e){}}

const READ_BY_CODE=(()=>{const m={};(typeof READINGS!=='undefined'?READINGS:[]).forEach(r=>m[r.code]=r);return m;})();
const TT_KIND={r:'Refresh',p:'Past paper',m:'Mock',t:'Taper',x:'Exam',f:'Buffer'};
const TT_COLOR={r:'#3D6FD1',p:'#C97B30',m:'#C94040',t:'#6B5DD3',x:'#1B2330',f:'#7B8595'};
const PAPER_LBL={A:'CS1A',B:'CS1B (R)',AB:'A + B'};

// renderMd turns each newline into <br>, which leaves big gaps after bullet and
// numbered-list rows (they're already block elements). Tidy those up.
function rdMd(t){
  return renderMd(t,false)
    .replace(/<\/div>(<br>){2,}/g,'</div><div class="rd-gap"></div>')
    .replace(/<\/div><br>/g,'</div>');
}
function isoDay(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function todayIso(){return isoDay(new Date());}
function prettyDay(iso,withDow=true){
  const [y,m,d]=iso.split('-').map(Number);const dt=new Date(y,m-1,d);
  return dt.toLocaleDateString('en-GB',withDow?{weekday:'short',day:'numeric',month:'short'}:{day:'numeric',month:'short'});
}
// The reading for a timetable code ("1.2.3", or "1.2.3 (R)"), if one exists.
function readingFor(code){return READ_BY_CODE[code]||READ_BY_CODE[String(code).replace(/\s*\(R\)$/,'')]||null;}

// Next day (today or later) that has sessions, plus today's own row if it exists.
function ttToday(){return (typeof TIMETABLE!=='undefined'?TIMETABLE:[]).find(d=>d.date===todayIso())||null;}
function ttNextDay(){const t=todayIso();return (typeof TIMETABLE!=='undefined'?TIMETABLE:[]).find(d=>d.date>=t&&d.items.length)||null;}

// Upcoming sessions with a reading, de-duplicated by code, soonest first.
function upcomingReadings(limit=6){
  const t=todayIso(),seen=new Set(),out=[];
  for(const d of TIMETABLE){
    if(d.date<t)continue;
    for(const it of d.items){
      const r=readingFor(it.code);
      if(r&&!seen.has(r.code)){seen.add(r.code);out.push({r,date:d.date});}
    }
    if(out.length>=limit)break;
  }
  return out;
}
// Next sessions (refresh only) that don't have notes yet — shown as "coming soon".
function upcomingWithoutNotes(limit=4){
  const t=todayIso(),seen=new Set(),out=[];
  for(const d of TIMETABLE){
    if(d.date<t)continue;
    for(const it of d.items){
      if(it.kind!=='r'||/^T\d/.test(it.code)||readingFor(it.code)||seen.has(it.code))continue;
      seen.add(it.code);out.push({it,date:d.date});
    }
    if(out.length>=limit)break;
  }
  return out;
}

// ---------- Home card: today's session ----------
function renderTodaySession(){
  if(typeof TIMETABLE==='undefined')return '';
  const today=ttToday();
  const day=(today&&today.items.length)?today:ttNextDay();
  if(!day&&!(today&&today.note))return '';
  const isToday=day&&day.date===todayIso();
  const offNote=today&&!today.items.length?today.note:'';
  const items=day?day.items:[];
  return `<div class="card mb-16 tt-today">
    <div class="tt-today-head">
      <div><div class="tt-eyebrow">${isToday?'Today\'s session':'Next session'}</div>
      <div class="tt-today-date">${day?prettyDay(day.date):''}</div></div>
      <button class="btn btn-ghost btn-sm" onclick="go('timetable')">Timetable →</button>
    </div>
    ${offNote?`<div class="tt-note">${escHtml(offNote)}. Enjoy the break.</div>`:''}
    ${day&&day.note?`<div class="tt-note">${escHtml(day.note)}</div>`:''}
    ${items.map(it=>ttItemRow(it,true)).join('')}
  </div>`;
}

function ttItemRow(it,compact){
  const r=readingFor(it.code);
  const done=!!ttDone[it.id];
  const showCode=it.code&&!/^(FC|FLEX|EXAM|REDO)$/.test(it.code);
  return `<div class="tt-item${done?' done':''}">
    ${it.kind==='x'?'<span class="tt-check-gap"></span>':`<input type="checkbox" class="tt-check" id="tt-${it.id}" ${done?'checked':''} onchange="toggleTt('${it.id}',this.checked)" aria-label="Mark ${escHtml(it.title)} done">`}
    <label for="tt-${it.id}" class="tt-item-body">
      <span class="tt-tag" style="background:${TT_COLOR[it.kind]}">${TT_KIND[it.kind]}</span>${showCode?`<span class="tt-code">${escHtml(it.code)}</span>`:''}
      <span class="tt-title">${escHtml(it.title)}</span>
      <span class="tt-meta">${PAPER_LBL[it.paper]||''}${it.h?' · '+it.h+' h':''}</span>
    </label>
    ${r?`<button class="btn btn-sm ${readDone[r.code]?'btn-ghost':'btn-primary'} tt-read" onclick="openReading('${r.code}')">${readDone[r.code]?'✓ Read':'Read'}</button>`:''}
  </div>`;
}

window.toggleTt=function(id,on){
  if(on)ttDone[id]=1;else delete ttDone[id];
  saveTtDone();renderKeepScroll();
};

// ---------- Timetable view ----------
function renderTimetable(){
  const t=todayIso();
  const counted=[];TIMETABLE.forEach(d=>d.items.forEach(it=>{if(it.kind!=='x')counted.push(it);}));
  const nDone=counted.filter(it=>ttDone[it.id]).length;
  // Group by Monday-start week; show from this week on, with past weeks folded away.
  const weeks=[];
  TIMETABLE.forEach(d=>{
    const [y,m,dd]=d.date.split('-').map(Number);const dt=new Date(y,m-1,dd);
    const mon=new Date(dt);mon.setDate(dt.getDate()-((dt.getDay()+6)%7));const k=isoDay(mon);
    let w=weeks.find(x=>x.k===k);if(!w){w={k,days:[]};weeks.push(w);}w.days.push(d);
  });
  const thisMon=isoDay(mondayOf(0));
  const past=weeks.filter(w=>w.k<thisMon), current=weeks.filter(w=>w.k>=thisMon);
  const show=state.ttShowAll?weeks:current;
  const missed=past.reduce((n,w)=>n+w.days.reduce((a,d)=>a+d.items.filter(it=>it.kind!=='x'&&!ttDone[it.id]).length,0),0);
  return `<div class="rd-wrap">
    <div class="card mb-16">
      <div class="tt-stats">
        <div><b>${daysTo(CS1_EXAMS.A)}</b><span>days to CS1A</span></div>
        <div><b>${nDone}/${counted.length}</b><span>sessions ticked</span></div>
      </div>
      <div class="bar-track"><i style="width:${counted.length?(nDone/counted.length*100).toFixed(1):0}%"></i></div>
      <div class="text-xs text-secondary" style="margin-top:8px">Same plan as your CS1 revision timetable. Ticks here are saved in this app.</div>
    </div>
    ${past.length?`<button class="btn btn-ghost btn-sm mb-16" onclick="state.ttShowAll=!state.ttShowAll;renderKeepScroll()">${state.ttShowAll?'Hide past weeks':'Show past weeks'}${missed?` (${missed} unticked)`:''}</button>`:''}
    ${show.map(w=>`<section class="tt-week">
      <div class="tt-week-head">Week of ${prettyDay(w.k,false)}</div>
      ${w.days.map(d=>`<div class="tt-day${d.date===t?' today':''}${!d.items.length?' off':''}">
        <div class="tt-day-date">${prettyDay(d.date)}${d.date===t?' <span class="tt-today-pill">Today</span>':''}</div>
        ${d.note?`<div class="tt-note">${escHtml(d.note)}</div>`:''}
        ${d.items.map(it=>ttItemRow(it)).join('')}
      </div>`).join('')}
    </section>`).join('')}
  </div>`;
}
function daysTo(iso){const [y,m,d]=iso.split('-').map(Number);const a=new Date(y,m-1,d),b=new Date();b.setHours(0,0,0,0);return Math.max(0,Math.round((a-b)/864e5));}

// ---------- Read view ----------
function renderRead(){
  if(state.readOpen&&READ_BY_CODE[state.readOpen])return renderReading(READ_BY_CODE[state.readOpen]);
  const up=upcomingReadings();
  const upCodes=new Set(up.map(x=>x.r.code));
  const earlier=READINGS.filter(r=>!upCodes.has(r.code));
  const soon=upcomingWithoutNotes();
  const row=(r,date)=>`<button class="rd-row${readDone[r.code]?' done':''}" onclick="openReading('${r.code}')">
      <span class="rd-row-code">${escHtml(r.code)}</span>
      <span class="rd-row-main"><span class="rd-row-title">${escHtml(r.title)}</span>
      <span class="rd-row-meta">${date?prettyDay(date)+' · ':''}${r.mins} min read · ${escHtml(r.paper)}</span></span>
      <span class="rd-row-state">${readDone[r.code]?'✓':'→'}</span>
    </button>`;
  return `<div class="rd-wrap">
    <p class="rd-lead">Short notes for your next sessions. Each one takes a few minutes and ends with three quick questions.</p>
    <h2 class="rd-h">Up next</h2>
    ${up.length?up.map(x=>row(x.r,x.date)).join(''):'<div class="text-secondary">No notes for the coming sessions yet.</div>'}
    ${soon.length?`<h2 class="rd-h">Notes coming soon</h2>
      ${soon.map(x=>`<div class="rd-row soon"><span class="rd-row-code">${escHtml(x.it.code)}</span><span class="rd-row-main"><span class="rd-row-title">${escHtml(x.it.title)}</span><span class="rd-row-meta">${prettyDay(x.date)}</span></span></div>`).join('')}`:''}
    ${earlier.length?`<h2 class="rd-h">Earlier sessions</h2>${earlier.map(r=>row(r)).join('')}`:''}
  </div>`;
}

function renderReading(r){
  return `<article class="rd-wrap rd-article">
    <button class="btn btn-ghost btn-sm mb-16" onclick="closeReading()">← All notes</button>
    <div class="rd-eyebrow">${escHtml(r.code)} · ${escHtml(r.paper)} · ${r.mins} min</div>
    <h1 class="rd-title">${escHtml(r.title)}</h1>
    <p class="rd-intro">${escHtml(r.intro)}</p>
    ${r.sections.map(s=>`<section class="rd-sec${s.another?' rd-another':''}">${s.another?'<div class="rd-another-tag">Explained another way</div>':''}<h2>${escHtml(s.h)}</h2><div class="rd-body">${rdMd(s.body)}</div></section>`).join('')}
    <div class="rd-trap"><b>⚠️ Trap</b><div>${rdMd(r.trap)}</div></div>
    <section class="rd-sec"><h2>Check yourself</h2>
      ${r.check.map((c,i)=>`<details class="rd-q"><summary><span class="rd-qn">${i+1}</span><span>${rdMd(c.q)}</span></summary><div class="rd-a">${rdMd(c.a)}</div></details>`).join('')}
    </section>
    <div class="rd-actions">
      <button class="btn ${readDone[r.code]?'btn-ghost':'btn-primary'}" onclick="toggleRead('${r.code}')">${readDone[r.code]?'✓ Marked as read':'Mark as read'}</button>
      ${r.sub&&typeof CARDS_BY_SUB!=='undefined'&&CARDS_BY_SUB[r.sub]?`<button class="btn btn-ghost" onclick="practiseReading('${r.sub}')">Practise these cards</button>`:''}
    </div>
  </article>`;
}

window.openReading=function(code){
  state.view='read';state.readOpen=code;render();
  const m=document.querySelector('.main');if(m)m.scrollTop=0;
};
window.closeReading=function(){state.readOpen=null;render();};
window.toggleRead=function(code){
  if(readDone[code])delete readDone[code];else readDone[code]=todayIso();
  saveReadDone();renderKeepScroll();
};
// Drill the flashcards for a reading's subtopic, adding it to the pool first so
// the cards are available even if the section wasn't ticked on the Progress tab.
window.practiseReading=function(sub){
  if(!pool[sub]){pool[sub]=true;savePool();}
  drillSubTopic(sub);
};
