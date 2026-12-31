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
  // Notes use no LaTeX (the article has class mathjax_ignore), so show \$ as a
  // plain $ and turn `code` into monospace R code.
  return renderMd(t,false).replace(/\\\$/g,'$').replace(/«([^»]+)»/g,'<code class="rd-code">$1</code>')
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
function ttCovered(it){return typeof DONE_CODES!=='undefined'&&DONE_CODES.includes((it.code||'').replace(/\s*\(R\)$/,''));}
function ttIsDone(it){return !!ttDone[it.id]||ttCovered(it);}
// Next day that still has real work: skips days whose sessions were already
// covered early in a chat session (only flashcard/buffer items left).
function ttNextDay(){
  const T=typeof TIMETABLE!=='undefined'?TIMETABLE:[];const t=todayIso();
  const open=d=>d.items.some(it=>it.kind!=='x'&&it.kind!=='f'&&!ttIsDone(it));
  // A refresh session that slipped (in the past, not done) comes first, as catch-up.
  return T.find(d=>d.date<t&&d.items.some(it=>it.kind==='r'&&codeToSubs(it.code).length&&!ttIsDone(it)))||T.find(d=>d.date>=t&&open(d))||null;
}

// Upcoming sessions with a reading, de-duplicated by code, soonest first.
function upcomingReadings(limit=6){
  const t=todayIso(),seen=new Set(),out=[];
  for(const d of TIMETABLE){
    const past=d.date<t; // past days only contribute sessions that slipped
    for(const it of d.items){
      if(ttCovered(it)||(past&&ttIsDone(it)))continue; // done: listed under Earlier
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
      <div><div class="tt-eyebrow">${isToday?'Today\'s session':day&&day.date<todayIso()?'Catch up':'Next session'}</div>
      <div class="tt-today-date">${day?prettyDay(day.date):''}</div></div>
      <button class="btn btn-ghost btn-sm" onclick="go('timetable')">Timetable →</button>
    </div>
    ${offNote?`<div class="tt-note">Today: ${escHtml(offNote)}. Enjoy the break.</div>`:''}
    ${day&&day.note?`<div class="tt-note">${escHtml(day.note)}</div>`:''}
    ${items.map(it=>ttItemRow(it,true)).join('')}
  </div>`;
}

function ttItemRow(it,compact){
  const r=readingFor(it.code);
  const done=ttIsDone(it);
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
  const nDone=counted.filter(it=>ttIsDone(it)).length;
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
  const missed=past.reduce((n,w)=>n+w.days.reduce((a,d)=>a+d.items.filter(it=>it.kind!=='x'&&!ttIsDone(it)).length,0),0);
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
    <p class="rd-lead">Short notes, one idea per page with a picture. Each ends with three quick questions.</p>
    <button class="btn btn-primary rd-big rd-mixed" onclick="startMixed()">🔀 Mixed check: 6 questions across your topics</button>
    <div class="rd-hint" style="margin:-4px 0 14px">Mixing topics makes you pick the right method, like in the exam.</div>
    <h2 class="rd-h">Up next</h2>
    ${up.length?up.map(x=>row(x.r,x.date)).join(''):'<div class="text-secondary">No notes for the coming sessions yet.</div>'}
    ${soon.length?`<h2 class="rd-h">Notes coming soon</h2>
      ${soon.map(x=>`<div class="rd-row soon"><span class="rd-row-code">${escHtml(x.it.code)}</span><span class="rd-row-main"><span class="rd-row-title">${escHtml(x.it.title)}</span><span class="rd-row-meta">${prettyDay(x.date)}</span></span></div>`).join('')}`:''}
    ${earlier.length?`<h2 class="rd-h">Earlier sessions</h2>${earlier.map(r=>row(r)).join('')}`:''}
  </div>`;
}

// ---------- One note, one idea per page ----------
// Pages: each section, then a "Trap + test yourself" page (one question at a
// time), then a finish page. state.readPage is the page index; worked-example
// steps reveal one at a time (state.readStep); questions use state.readQ.
const PREF_KEY='tabula_readprefs_v1';
let readPrefs=(()=>{try{return Object.assign({size:'m',bg:'auto',spacing:'normal'},JSON.parse(localStorage.getItem(PREF_KEY)||'{}'));}catch(e){return {size:'m',bg:'auto',spacing:'normal'};}})();
function saveReadPrefs(){try{localStorage.setItem(PREF_KEY,JSON.stringify(readPrefs));}catch(e){}}
function readingPages(r){return [...r.sections.map(s=>({kind:'sec',s})),{kind:'test'},{kind:'end'}];}

function renderReading(r){
  const pages=readingPages(r);
  const pi=Math.min(state.readPage||0,pages.length-1);
  const pg=pages[pi];
  const cls=`rd-size-${readPrefs.size} rd-bg-${readPrefs.bg} rd-sp-${readPrefs.spacing}`;
  let body='';
  if(pg.kind==='sec'){
    const s=pg.s;
    if(s.steps){
      const shown=Math.min(state.readStep||1,s.steps.length);
      body=`<section class="rd-page rd-worked">
        <div class="rd-kind">Worked example</div><h2>${escHtml(s.h.replace(/^Worked example:\s*([a-z])?/,(m,c)=>c?c.toUpperCase():''))}</h2>
        ${s.fig?FIG.render(s.fig):''}
        <ol class="rd-steps">${s.steps.slice(0,shown).map((st,i)=>`<li class="${i===shown-1?'rd-step-new':''}"><span class="rd-step-n">${i+1}</span><div>${rdMd(st)}</div></li>`).join('')}</ol>
        ${shown<s.steps.length?`<button class="btn btn-primary rd-big" onclick="readStep(1)">Show step ${shown+1} of ${s.steps.length}</button><div class="rd-hint">Try the next step in your head first.</div>`:''}
      </section>`;
    }else{
      body=`<section class="rd-page${s.another?' rd-another':''}">
        ${s.another?'<div class="rd-another-tag">Explained another way</div>':''}
        <h2>${escHtml(s.h)}</h2>
        ${s.fig?FIG.render(s.fig):''}
        <div class="rd-body">${rdMd(s.body)}</div>
      </section>`;
    }
  }else if(pg.kind==='test'){
    const qi=Math.min(state.readQ||0,r.check.length);
    const c=r.check[qi];
    body=`<section class="rd-page">
      <div class="rd-trap"><b>⚠️ Trap</b><div>${rdMd(r.trap)}</div></div>
      <div class="rd-kind">Test yourself · ${Math.min(qi+1,r.check.length)} of ${r.check.length}</div>
      ${c?`<div class="rd-tq">${rdMd(c.q)}</div>
        ${state.readReveal?`<div class="rd-a">${rdMd(c.a)}</div>
          <div class="rd-selfmark"><button class="btn btn-ghost rd-big" onclick="readMark(false)">Not yet</button><button class="btn btn-primary rd-big" onclick="readMark(true)">Got it</button></div>`
        :`<div class="rd-hint">Answer in your head (or out loud), then check.</div><button class="btn btn-primary rd-big" onclick="state.readReveal=true;render()">Show answer</button>`}`
      :`<div class="rd-done-q">✓ All ${r.check.length} done. ${state.readGot||0} got first time. These questions are now in your flashcards too.</div>`}
    </section>`;
  }else{
    body=`<section class="rd-page rd-end">
      <div style="font-size:40px">🎉</div><h2>Note finished</h2>
      <p class="rd-intro">Mark it as read, then lock it in with a few cards.</p>
      <div class="rd-actions">
        <button class="btn ${readDone[r.code]?'btn-ghost':'btn-primary'} rd-big" onclick="toggleRead('${r.code}')">${readDone[r.code]?'✓ Marked as read':'Mark as read'}</button>
        ${r.sub&&CARDS_BY_SUB[r.sub]?`<button class="btn btn-ghost rd-big" onclick="practiseReading('${r.sub}')">Practise these cards</button>`:''}
      </div>
    </section>`;
  }
  return `<article class="rd-wrap rd-article mathjax_ignore ${cls}">
    <div class="rd-top">
      <button class="btn btn-ghost btn-sm" onclick="closeReading()">← Notes</button>
      <div class="rd-top-right">
        ${'speechSynthesis' in window&&pg.kind!=='end'?`<button class="btn btn-ghost btn-sm" onclick="readAloud()" aria-label="Read this page aloud">🔊 Listen</button>`:''}
        <button class="btn btn-ghost btn-sm" onclick="state.readPrefsOpen=!state.readPrefsOpen;render()" aria-label="Reading settings" aria-expanded="${!!state.readPrefsOpen}">Aa</button>
      </div>
    </div>
    ${state.readPrefsOpen?renderReadPrefs():''}
    <div class="rd-eyebrow">${escHtml(r.code)} · ${escHtml(r.title)}</div>
    <div class="rd-dots" role="tablist" aria-label="Pages">${pages.map((p,i)=>`<button class="rd-dot${i===pi?' on':''}${i<pi?' past':''}" onclick="readGo(${i})" aria-label="Page ${i+1} of ${pages.length}"${i===pi?' aria-current="step"':''}></button>`).join('')}</div>
    ${pi===0?`<p class="rd-intro">${escHtml(r.intro)}</p>`:''}
    ${body}
    <div class="rd-nav">
      <button class="btn btn-ghost rd-big" onclick="readGo(${pi-1})" ${pi===0?'disabled':''}>← Back</button>
      ${pi<pages.length-1?`<button class="btn btn-primary rd-big" onclick="readGo(${pi+1})">Next →</button>`:`<button class="btn btn-ghost rd-big" onclick="closeReading()">All notes</button>`}
    </div>
  </article>`;
}

function renderReadPrefs(){
  const opt=(key,val,label)=>`<button class="rd-opt${readPrefs[key]===val?' on':''}" onclick="setReadPref('${key}','${val}')" aria-pressed="${readPrefs[key]===val}">${label}</button>`;
  return `<div class="rd-prefs">
    <div><span>Text size</span>${opt('size','s','A')}${opt('size','m','<b>A</b>')}${opt('size','l','<b style="font-size:1.25em">A</b>')}</div>
    <div><span>Background</span>${opt('bg','auto','Normal')}${opt('bg','cream','Cream')}</div>
    <div><span>Spacing</span>${opt('spacing','normal','Normal')}${opt('spacing','wide','Wide')}</div>
  </div>`;
}
window.setReadPref=function(k,v){readPrefs[k]=v;saveReadPrefs();applyReadPrefsGlobal();render();};

window.readGo=function(i){
  const r=READ_BY_CODE[state.readOpen];if(!r)return;
  const n=readingPages(r).length;
  state.readPage=Math.max(0,Math.min(n-1,i));state.readStep=1;state.readReveal=false;
  if(readingPages(r)[state.readPage].kind==='test'&&state.readQ>=r.check.length){state.readQ=0;state.readGot=0;}
  stopSpeech();render();
  const m=document.querySelector('.main');if(m)m.scrollTop=0;
};
// Swipe left/right between pages (one-handed on the train).
(function(){let x0=null,y0=null;
  document.addEventListener('touchstart',e=>{if(!state.readOpen||!e.target.closest('.rd-article'))return;x0=e.touches[0].clientX;y0=e.touches[0].clientY;},{passive:true});
  document.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)readGo((state.readPage||0)+(dx<0?1:-1));},{passive:true});
})();
// Apply the text-size / background choice app-wide (flashcards too).
function applyReadPrefsGlobal(){const r=document.documentElement;r.dataset.tsize=readPrefs.size;r.dataset.tbg=readPrefs.bg;}
applyReadPrefsGlobal();
window.readStep=function(d){state.readStep=(state.readStep||1)+d;render();};
window.readMark=function(got){state.readGot=(state.readGot||0)+(got?1:0);state.readQ=(state.readQ||0)+1;state.readReveal=false;render();};

// ---------- Read aloud (built into the phone, works offline) ----------
function speakable(html){
  const d=document.createElement('div');d.innerHTML=html;
  d.querySelectorAll('svg,.fig-wrap,button').forEach(e=>e.remove());
  const sup={'⁰':'0','¹':'1','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9'};
  return d.textContent.replace(/⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g,(m,x)=>' to the minus '+[...x].map(c=>sup[c]||'2').join('')).replace(/([⁰¹³⁴⁵⁶⁷⁸⁹])/g,(m,x)=>' to the power '+sup[x]).replace(/\^/g,' to the ').replace(/÷/g,' divided by ').replace(/×/g,' times ').replace(/√/g,' root ').replace(/−/g,' minus ')
    .replace(/≈/g,' about ').replace(/²/g,' squared ').replace(/H₀/g,'H nought').replace(/H₁/g,'H one').replace(/ρ/g,'rho')
    .replace(/Σ/g,'sum of ').replace(/•/g,'. ').replace(/→/g,', so ').replace(/\s+/g,' ').trim();
}
function stopSpeech(){try{if(window.speechSynthesis)speechSynthesis.cancel();}catch(e){}}
window.readAloud=function(){
  if(!window.speechSynthesis)return;
  if(speechSynthesis.speaking){stopSpeech();return;}
  const page=document.querySelector('.rd-page');if(!page)return;
  const u=new SpeechSynthesisUtterance(speakable(page.innerHTML));
  u.rate=0.92;u.lang='en-GB';
  const v=speechSynthesis.getVoices().find(x=>/en-GB/i.test(x.lang));if(v)u.voice=v;
  speechSynthesis.speak(u);
};

window.openReading=function(code){
  state.view='read';state.readOpen=code;state.readPage=0;state.readStep=1;state.readQ=0;state.readGot=0;state.readReveal=false;
  render();
  const m=document.querySelector('.main');if(m)m.scrollTop=0;
};
window.closeReading=function(){stopSpeech();state.readOpen=null;render();};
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
