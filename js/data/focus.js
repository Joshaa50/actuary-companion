// What the flashcards draw from: only the work done in the CS1 revision project.
//   1. Topics from sessions you've done (STUDIED_CODES; update after each session)
//   2. The next session on the timetable (what you're looking at next)
//   3. Every WeakSpot card, whatever its topic
// This replaces ticking topics on the old Progress tab.
const STUDIED_CODES = ['1.1','1.2.1','1.2.2','1.2.3','2.1.1','2.1.2–2.1.3','2.1.4','2.1.5–2.1.6','2.2','2.3'];
// Timetable items already covered in a chat session (often ahead of schedule).
// They show as done, and "Next session" skips past them. Add T-checkpoints here.
const DONE_CODES = [...STUDIED_CODES,'T1'];

// Timetable code → CS1A syllabus subtopic id (syllabus.js). The CS1B twin
// ('cs1b-' + id) is added automatically, so R cards come along too.
function codeToSubs(code){
  const c=String(code).replace(/\s*\(R\)$/,'');
  const rules=[
    [/^1\.1/,'data-aims'],[/^1\.2\.1/,'data-explore'],[/^1\.2\.2/,'data-corr'],[/^1\.2\.3/,'data-pca'],
    [/^2\.1/,'rv-dist'],[/^2\.2/,'rv-joint'],[/^2\.3/,'rv-condexp'],[/^2\.4/,'rv-gf'],[/^2\.5/,'rv-clt'],[/^2\.6/,'rv-sampling'],
    [/^3\.1/,'inf-est'],[/^3\.2/,'inf-ci'],[/^3\.3/,'inf-test'],
    [/^4\.1\.[1-4]/,'reg-lm'],[/^4\.1\.5/,'reg-diag'],[/^4\.2\.(1|2|3|4|5)(\D|$)/,'reg-glm'],[/^4\.2\./,'reg-glmfit'],
    [/^5\.1\.[1-3]/,'bayes-conj'],[/^5\.1\.[4-5]/,'bayes-ci'],[/^5\.1\.[6-9]/,'bayes-cred'],
  ];
  const r=rules.find(([re])=>re.test(c));
  return r?[r[1],'cs1b-'+r[1]]:[];
}
function isWeakCard(c){return /^WeakSpot/.test(c.topic||'');}

// The next refresh session on the timetable that isn't already studied.
function nextSessionCodes(){
  if(typeof TIMETABLE==='undefined')return [];
  const d=new Date();const t=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  // From the start, not just today: a session that slipped (not yet in
  // STUDIED_CODES) stays "next" until it's done.
  for(const day of TIMETABLE){
    const codes=day.items.filter(it=>it.kind==='r'&&codeToSubs(it.code).length&&!STUDIED_CODES.includes(it.code.replace(/\s*\(R\)$/,''))).map(it=>it.code);
    if(codes.length)return codes;
  }
  return [];
}
const FOCUS_SUBS=new Set([
  ...STUDIED_CODES.flatMap(codeToSubs),
  ...nextSessionCodes().flatMap(codeToSubs),
]);
// WeakSpot cards are always in (see inPool in app.js), but they don't pull the
// rest of their topic in with them.
