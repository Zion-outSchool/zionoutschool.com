// Two Knocks · one view for readers, one for teachers. Only projected classwork comes in.
window.learningReports=({html:h,btn,icon,pill})=>{
  const n=(v,one,many=one+'s')=>`${v} ${v===1?one:many}`;
  const pct=x=>x==null?'—':x+'%';
  const num=x=>String(x).padStart(2,'0');
  const collapse=(s,len=165)=>s.length>len?s.slice(0,len).trim()+'…':s;
  const list=items=>items.map(h).join(' · ');
  const touched=p=>p.state!=='new';
  const cue=(s,attn=false)=>`<span class="rp-label${attn?' rp-attn':''}">${h(s)}</span>`;
  const tally=(label,value,detail)=>`<div class="rp-figure"><div>${h(label)}</div><strong>${h(value)}</strong><small>${h(detail)}</small></div>`;
  const group=(title,content,cls='')=>`<section class="rp-block ${cls}"><h2>${title}</h2>${content}</section>`;
  const prompt=(tag,q,extra='')=>`<div class="rp-prompt"><b>${h(tag)}</b><p>${h(q)}</p>${extra}</div>`;
  const short=(name)=>name.split(' ')[0];
  const cap=s=>s[0].toUpperCase()+s.slice(1);
  const chars=value=>`<bdi dir="auto">${h(value)}</bdi>`;
  const open=(report,i)=>`<button class="rp-student" data-act="rp-teacher" data-i="${i}">
    <span class="stamp">${h(report.name[0])}</span><span><strong>${h(report.name)}</strong><small>${report.parts.some(touched)?
      `${report.submitted} of ${report.parts.length} turned in · ${n(report.stats.total,'response')} checked`:'No work started'}</small></span>
    <span class="rp-open">View report</span></button>`;
  const roster=reports=>reports.length?`<section class="group rp-roster"><h2>Learning reports</h2><p>See progress as students check their answers, including parts still in progress.</p>
    <div>${reports.map(open).join('')}</div></section>`:'';
  const entry=(i,course)=>`<div class="rp-entry"><div>${icon('book',24)}<div><strong>Words Worth Keeping · ${h(course.name)}</strong><small>See your progress, corrections and next steps.</small></div></div>
    ${btn('rp-mine','My report','secondary',`data-i="${i}"`)}</div>`;
  const finding={
    observe:'picked out what a recording could prove',keys:'used the different cabin keys to predict who would send help',
    picture:'recognized that a shared picture can have different spoken names',sign:'chose historical records to verify a word family',
    switch:'isolated the sound that changed the scene',isolate:'separated the hum from the name of the letter',
    particle:'tracked the moving disturbance without sending one particle across the bridge',route:'identified the air path that lets a hum continue',
    frame:'recognized what a still picture of closed lips leaves uncertain',outsider:'distinguished a lip and teeth sound from sounds made with both lips',
    bilabial:'worked out what bi- counts in bilabial',voicing:'used vibration to distinguish /f/ and /v/',biology:'interpreted both words in bilateral symmetry',
    makeword:'built bilingual from Latin word parts',tongue:'recognized two related meanings of tongue',biped:'applied bi- to a new base',
    pair:'found a pair of words that differs by a single sound',might:'recognized a one-sound difference despite the spelling',
    ship:'located the vowel contrast in ship and sheep',sail:'recognized that different spellings can sound identical',
    phon:'found the shared letters in three English inventions',meaning:'distinguished a translation from a guide to pronunciation',
    machine:'used Greek word parts to name a sound recorder',find:'recognized a changed form of the Greek word for voice',
    flute:'used the flute passage to choose between two possible meanings',hum:'identified the first sound in a Greek word',
    final:'recognized mem in both its ordinary and final forms',history:'distinguished a shared letter history from a shared meaning',
    ripple:'used the opening sound of mayim as a memory aid',king:'used a counterexample to test a claim about mem',
    firstg:'found the start of a Greek word without the underline',firsth:'found the start of a Hebrew word without the underline',
    boundary:'identified what changed when the pause disappeared',transfer:'chose a mouth experiment to distinguish pin from fin'
  };
  for(const l of window.crossing.slice(8))for(const p of l.pages)for(const t of p.tasks)
    if(t.choices)finding[t.id]='answered “'+t.q+'” correctly';
  function summary(r){
    const {stats:s}=r,who=r.student?'You':short(r.name),last=s.practice.filter(t=>t.first&&t.correct&&!t.corrected).at(-1);
    const other=s.fixes.findLast(t=>t!==last),miss=s.miss.at(-1);
    const lines=[];
    if(last)lines.push(`${who} ${finding[last.id]} on the first check.`);
    if(other)lines.push(`After feedback, ${r.student?'you':who} ${finding[other.id]} and earned full practice credit.`);
    if(miss)lines.push(`The latest check on ${miss.short} still needs another try.`);
    if(!lines.length&&s.practice.length)lines.push(`${s.accurate} of ${s.practice.length} recorded practice answers are correct now. Earlier attempts are unknown where none were saved.`);
    if(!lines.length&&s.total)lines.push(`${who} made a start with ${n(s.total,'response')}. Opening ideas are worth preserving even if the evidence changes them later.`);
    const written=s.writing.filter(t=>!t.reviewed);
    if(written.length)lines.push(`${n(written.length,'explanation')} still ${written.length===1?'needs':'need'} a reader’s judgment.`);
    if(!lines.length)lines.push(r.student?'Check an answer in the investigation to see your first evidence here. You can come back after each page.':'No answers have been checked yet. A report starts with the first check.');
    return lines.join(' ');
  }
  function followUp(r){
    const q=r.follow,part=r.parts.find(x=>x.state==='revise')||r.parts[(q?.part||r.current)-1];
    if(!part||!r.stats.total)return '';
    const note=part.state==='revise'&&part.feedback;
    const ask=note||(q?.support?'Which detail can you name with confidence? What would you need to find out next?':q?.question||q?.prompt||part.focus);
    return prompt(note?'Revision requested':q?.support?'A place to start':r.student?'A question to carry back':'Ask next',ask,
      `<p class="rp-ref">${btn('rp-jump',h('Part '+part.n+' · '+part.title),'link',`data-n="${part.n}" data-answer="${note?'':h(q?.id)}"`)}</p>`);
  }
  function attention(r){
    const cues=[];
    for(const p of r.parts){
      if(p.state==='reviewed')continue;
      for(const t of p.tasks){
        const why=t.support?'A request for help':t.flag?'Verify the attempt':t.alert?'Check the two directions':t.attempted&&t.type==='practice'&&!t.correct?'Needs a correction':null;
        if(why)cues.push({id:t.id,part:p.n,why,title:t.short});
      }
    }
    if(!cues.length)return '';
    return `<div class="rp-reviewlinks"><b>${r.student?'Worth another look':'Read these first'}</b>
      ${cues.map(t=>btn('rp-jump',h('Part '+t.part+' · '+cap(t.title)+' · '+t.why),'link',`data-n="${t.part}" data-answer="${h(t.id)}"`)).join('')}</div>`;
  }
  function grading(r){
    const s=r.stats,unknown=s.practice.length-s.known;
    return `<details class="rp-policy"><summary>How the recommendations work</summary>
      <p><b>Practice</b> uses the latest checked answer. A corrected answer earns full credit. The first check is reported separately. ${unknown?`First attempts are unknown for ${n(unknown,'item')}. `:''}Unanswered work and drafts are outside the calculation.</p>
      <p><b>Academic score</b> for each submitted part is half practice and half the average of the teacher’s writing ratings. A teacher can change the recommendation. The opening guesses, imagined detail, prediction and recall checks are ungraded.</p>
      <p><b>Participation</b> gives one point per attempted response and completed task requiring a decision. Viewing a model’s settings earns no separate credit. Repeated or placeholder explanations are held for a reader to verify. The suggestion covers attempts so far. Asking for help, pace, retries, spelling, listening again and personal reflection never lower it.</p>
      <p><b>Writing</b> is read by a person. Word matches help locate ideas. They can miss a good paraphrase or overlook a contradiction. They never set an academic score.</p>
      <p><b>Approved averages</b> give equal weight to each part with a recorded mark in that category. These part scores stay in the Student Portal. Your teacher chooses specific work for the school gradebook separately.</p></details>`;
  }
  function keyFigures(r){
    const s=r.stats;
    return `<div class="rp-figures">
      ${tally('Practice now',pct(s.pct),s.practice.length?`${s.accurate} of ${s.practice.length} checked · full credit for fixes`:'No scored checks yet')}
      ${tally('First checks',s.known?`${s.first} / ${s.known}`:'—',s.known?'Correct before feedback':'No first answers recorded')}
      ${tally('Participation',pct(s.participation),s.participationUnits?`Suggested · ${s.participationUnits-s.concerns.length} of ${s.participationUnits} attempts`:'No attempts to assess')}
      ${tally('Portal academic average',pct(r.academic),r.reviewed?`${n(r.reviewed,'part')} approved by teacher`:'Awaiting teacher review')}
    </div>`;
  }
  function attitudes(r){
    const s=r.stats,who=r.student?'You':short(r.name),changes=r.parts.reduce((v,p)=>v+p.revised,0);
    const cueCount=s.labs.filter(x=>x.help).length;
    const wide=s.practice.filter(x=>x.allOptions);
    const types=[];
    if(s.fixes.length)types.push(`${n(s.fixes.length,'practice correction')} after feedback`);
    if(s.edited.length)types.push(`${n(s.edited.length,'written response')} revised and checked again`);
    if(changes)types.push(`${n(changes,'resubmission')} after a teacher request`);
    if(cueCount)types.push(`${n(cueCount,'activity','activities')} completed after a cue or retry`);
    if(s.labs.length)types.push(`${n(s.labs.length,'hands-on activity','hands-on activities')} completed`);
    if(!types.length)types.push(s.total?`${n(s.total,'response')} checked so far`:'No work checked yet');
    const issue=s.concerns.length?`<p class="rp-warn">${n(s.concerns.length,'response')} to verify before approving participation. See the highlighted notes under each answer.</p>`:'';
    const options=wide.length>=2?`<p class="rp-warn">Every option was tried on ${n(wide.length,'question')}. Try asking for a reason before giving choices. This pattern by itself doesn’t show why someone retried.</p>`:'';
    return `<div class="rp-reason"><ul>${types.map(m=>`<li>${h(m)}</li>`).join('')}</ul>
      ${issue}${options}
      <p class="small">The first check shows what ${r.student?'you':h(who)} chose before feedback on that question. Help from someone nearby and time spent thinking are unknown. Fast work carries no penalty.</p>
      ${s.participationUnits?`<p class="small">${n(s.total,'response')} + ${n(s.labs.length,'activity','activities')} · ${s.concerns.length} awaiting an effort check.</p>`:''}
      ${r.participationCount?`<p><b>Approved participation · ${pct(r.participation)}</b> across ${n(r.participationCount,'part')}.</p>`:''}</div>`;
  }
  function spotlight(r){
    const s=r.stats,card=s.miss.at(-1)||s.fixes.at(-1)||s.practice.at(-1);
    const start=r.byId.start;
    const t=s.writing.findLast(t=>!t.reviewed&&(t.flag||t.alert||t.missing?.length))||s.writing.at(-1);
    if(!card&&!start&&!t)return '<p class="small">Each checked answer adds evidence here.</p>';
    const a=card?`<div class="rp-example"><b>${h(cap(card.short))}</b>
      ${card.hasFirst&&card.initial!==card.checked?`<small>First check</small><p>${chars(card.initial)}</p>`:''}
      <small>${card.correct?card.corrected?'Corrected after feedback':card.first?'Correct on first check':'Correct now':'Still open'} · Part ${card.part}</small><p>${chars(card.checked)}</p></div>`:'';
    const w=t||start;
    return a+(w?.attempted?`<div class="rp-example"><b>${h(t?t.short:'First thought')}</b><small>In ${r.student?'your':h(short(r.name))+'’s'} words · Part ${w.part}</small><p>“${chars(collapse(w.checked))}”</p>
      ${w.reviewed?'<small>Reviewed by the teacher.</small>':w.flag||w.alert?`<p class="rp-warn">${h(w.flag||w.alert)}</p>`:w.missing?.length?`<small>Look again for ${h(w.missing[0])}.</small>`:''}</div>`:'');
  }
  function languageRecord(r){
    const evidence=r.parts.flatMap(p=>p.language);
    const date=at=>new Date(at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    const quick=['w13p0','w13p1','w13p2'].map(key=>r.byId[key]).filter(t=>t?.hasFirst);
    const quiz=quick.length===3?`<p class="rp-info"><b>Hebrew sound check · Part 13</b>　${quick.filter(t=>t.first).length}/3 on the first check · ${quick.filter(t=>t.correct).length}/3 now. The first result stays separate from corrected practice.</p>`:'';
    const notes=[
      ['Hebrew','Read from the right. Trace a consonant family and find the person attached to a verb.'],
      ['Greek','Read the type. Find the dictionary heading and test a meaning in context.'],
      ['Latin','Trace word histories. Use a change in the form to explain what a word is doing.']
    ];
    // Clocks are based on submissions, not session time or guesses at individual mastery.
    const rows=notes.map(([language,aim])=>{
      const items=evidence.filter(a=>a.language===language);
      const marks=items.filter(a=>a.first!==null),first=marks.filter(a=>a.first);
      const delayed=r.parts.filter(p=>p.recall?.language===language&&p.recall.delayed);
      const last=items.at(-1);
      const label=a=>a.first===null?(a.help?'With a cue':'Completed, first choice unknown'):a.first?'First choice correct':'Corrected after a clue';
      return `<details class="wwTrack"><summary>${language}<span>${marks.length?first.length+' of '+marks.length+' first choices correct':items.length?'Activity recorded':'No activity recorded yet'}</span></summary>
        <p>${aim}</p>${last?'<ol>'+items.map(a=>'<li><b>Part '+a.part+' · '+h(a.action)+'</b>'+(a.task?'<p>'+h(a.task)+'</p><div>'+chars(a.evidence)+'</div>':'')+'<small>'+label(a)+(a.at?' · '+h(date(a.at)):'')+'</small></li>').join('')+'</ol>':''}
        <p>${delayed.length?delayed.filter(p=>p.recall.correct).length+' of '+delayed.length+' delayed answers correct. See the individual responses below.':'No delayed answer recorded in this language yet.'}</p></details>`;
    }).join('');
    const plans=[
      ...(window.archiveStudy?.plans||[]),
      [1,'Latin · family evidence','What makes signal a relative of sign?','Offer signum, signal, sine. Ask for one record and one rejected spelling.','Use the two conserving verbs. Have the learner cite the shared Latin ancestor.','Give a new pair of histories and let the learner choose an entry to follow.'],
      [6,'Greek · headword','Match φωνῆς with its heading from memory.','Choose a heading for φωνὴν. Describe what a flute produces.','Look up φωνὴ from the wilderness. Name the clue in the line.','Pick a new printed form. Defend a dictionary choice and a sense separately.'],
      [10,'Hebrew · letter sounds','Shuffle the three signs, שׁ, ר and מ. Ask for sounds only.','Offer משׁר and ask which sound comes after the first hum.','Read שׁמר and point to the sound that changes if the dot moves.','Ask for the same consonants inside a longer pointed word.'],
      [15,'Greek · positioning and stress','Show λο and ολ without underlining.','Set the final letter in ΛΟΓΟ_ and λόγο_. Ask which carries the stress in lowercase.','Change ΣΕ into lowercase. Ask why the first letter has that shape.','Ask the reader to move between capitals and lowercase for a different word.'],
      [18,'Hebrew and Greek · the person','Cover the person in each line about protection.','Give the two complete excerpts in reverse order. Which piece could an editor lose?','Add the Latin line and ask the reader to justify a three-way match.','Use Isaiah’s reply. Locate its family and the person the speaker offers to send.'],
      [19,'Latin · stem and use','Point to serv inside conservent.','Choose between observe and preserve for a new museum record.','Compare servātor with servāre. Which word can label a person?','Ask for a history that would settle a disputed family.'],
      [26,'Hebrew · family and form','Find lamed in the reply without help.','Show the psalm and Isaiah together. Trace the different second consonants.','Cover the endings. Who is missing in each line?','Ask for a caption a volunteer could speak and a report a historian could support.'],
      [27,'Latin · changed base','Split transmit from memory.','Compare mission and missed. Which relative has a record?','Ask for the two shapes of the base and a claim the window measurement supports.','Choose an unfamiliar sending word. Verify its history before relying on its letters.']
    ];
    const checks=r.student?'':plans.map(([part,skill,...qs])=>{
      const p=r.parts[part-1];
      if(!p?.turned)return '';
      return `<details class="wwPlan"><summary>${h(skill)} · Part ${part}</summary>${qs.map((q,i)=>'<p><b>'+(!i?'Next meeting':'Day '+[0,7,21,56][i])+'</b>　'+h(q)+'</p>').join('')}</details>`;
    }).join('');
    return group('Language record',`<p>First choices come from completed language activities, with the lesson in view. A separate delayed question opens after 24 hours. These indicators carry no extra academic points.</p>
      ${quiz}<div class="wwTracks">${rows}</div>
      ${checks?'<details class="wwPlans"><summary>Teacher follow-up · next meeting, 7, 21 and 56 days</summary><p>Count from the first independent success on a fresh example with permitted tools. Record the date, first response, evidence and any help in the skill record. Replace a warm-up with one due check before showing a key. Confirm transfer when the learner succeeds independently in a changed setting at least seven days later. After a hint, try a fresh example another day. Listen separately for pronunciation.</p>'+checks+'</details>':''}`,'wwReport');
  }
  function recovery(r){
    const active=r.parts.filter(p=>p.recall),show=active.filter(p=>p.recall.done),ready=active.filter(p=>!p.recall.done&&!p.recall.wait);
    const delayed=show.filter(p=>p.recall.delayed),correct=delayed.filter(p=>p.recall.correct).length;
    const text=delayed.length?`${correct} of ${n(delayed.length,'delayed check')} correct. Each records the first answer to a fresh question.`:
      'There is no delayed recall evidence yet. A new question becomes available 24 hours after each part is turned in.';
    return `<div class="rp-memory"><p>${text}</p>${show.map(p=>`<p><b>Part ${p.n} · ${p.recall.correct?'Recalled':'Revisit'}</b> · ${p.recall.delayed?n(p.recall.days,'day')+' later':'Interval unknown'}</p>`).join('')}
      ${ready.length?`<p>${n(ready.length,'fresh question')} available. ${r.student?'Open a part below to try one.':'Students can try these in My report.'}</p>`:''}
      ${ready.some(p=>!p.recall.timed)?'<p class="small">Earlier submissions without a date can be revisited now. Their elapsed time stays unknown.</p>':''}
      <p class="small">These optional checks carry no points. Reusing an idea within the investigation is reported separately.</p></div>`;
  }
  function returns(r){
    const label=t=>t.language?(t.first===null?t.help?'Completed after a cue':'Completed · first choice unknown':t.first?'Right on first choice':'Repaired with feedback'):t.correct?t.first?'Right on first check':t.corrected?'Corrected':'Correct now':'Revisit';
    const transfer=r.returns.map(({title,reason,start,end})=>`<div class="rp-connection"><div><b>${h(title)}</b><p>${h(reason)}</p></div>
       <div class="rp-evolution"><div><small>Part ${start.part}</small>${label(start)}</div><div><small>Part ${end.part}</small>${label(end)}</div></div></div>`).join('');
    const early=r.byId.start,late=r.byId.finalsignal;
    return (early?.attempted&&late?.attempted?`<div class="rp-compare"><div><b>At the cabin</b><p>${chars(early.checked)}</p></div>
      <div><b>At the return</b><p>${chars(late.checked)}</p></div></div>`:'')+
      (transfer||'<p class="small">When an idea returns in a new setting, the earlier and later answers will appear side by side.</p>');
  }

  function evidence(t,r){
    const practice=t.type==='practice',writing=t.type==='writing';
    const state=t.draft&&!t.attempted?'Draft only':!practice?t.type==='opening'?'Ungraded':t.rated!=null?`Teacher · ${t.rated}%`:t.reviewed?'Reviewed':t.revision?'Revised':t.edited?'Edited and rechecked':'Read for meaning'
      :!t.correct?'Try again':t.corrected?'Corrected · full credit':t.first?'First check correct':'Correct · first check unknown';
    return `<div class="rp-response" data-response="${h(t.id)}">
      <div class="rp-row"><strong>${h(writing?t.short:practice?cap(t.short):'Opening thought')}</strong>${cue(state,practice&&!t.correct&&t.attempted||!!t.flag||!!t.alert)}</div>
      <p class="rp-question">${h(t.q)}</p>
      ${t.revision?`<details><summary>Before the teacher’s request</summary><p>${chars(t.revision)}</p></details>`:''}
      ${t.hasFirst&&t.initial!==t.checked?`<div class="rp-was"><small>First check</small>${chars(t.initial)}</div>`:''}
      ${t.attempted?`<p class="rp-quote">${chars(t.checked)}</p>`:''}
      ${t.draft?`<div class="rp-draft"><small>Unchecked draft · just for you</small>${chars(t.value)}</div>`:''}
      ${t.support?`<p class="rp-warn">${r.student?'Try naming one detail you are sure of.':'Offer a starting clue and ask the student to name one detail.'} Asking for help earns participation credit.</p>`:''}
      ${t.flag?`<p class="rp-warn">${h(t.flag)}</p>`:''}
      ${t.alert?`<p class="rp-warn">${h(t.alert)}</p>`:''}
      ${practice&&t.prompt&&t.attempted&&(t.corrected||!t.correct)?`<small>${r.student?'Clue':'Follow-up'} · ${h(t.prompt)}</small>`:''}
      ${writing&&t.attempted?`${t.found?.length?`<p class="rp-cues"><b>Wording to look at</b> · ${list(t.found)}</p>`:''}
      ${t.missing?.length?`<p class="rp-cues"><b>Check for another way of saying it</b> · ${list(t.missing)}</p>`:''}
      <p class="rp-read">${h(t.question)}</p>`:''}
    </div>`;
  }
  function recall(r,p){
    const q=p.recall;if(!q)return '';
    if(q.done)return `<div class="rp-probe"><h3>${q.delayed?'Delayed recall':'Fresh question'} · ${q.correct?'Correct':'Revisit'}</h3>
      <small>${q.delayed?n(q.days,'day')+' after turn-in':'Interval unknown'} · Ungraded</small><p>${h(q.q)}</p><p><b>First answer</b> · ${chars(q.answer)}</p><p>${h(q.why)}</p></div>`;
    if(q.wait)return `<p class="rp-info">Fresh question available ${h(new Date(Date.now()+q.wait).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))} on this device.</p>`;
    if(!r.student)return '<p class="rp-info">A new question is ready in the student’s report.</p>';
    return `<form class="rp-probe rp-recall" data-n="${p.n}"><h3>What do you remember?</h3>
      <small>Try without looking back. One response, ungraded. ${q.timed?'':'No earlier date was saved, so the interval will stay unknown.'}</small>
      <fieldset><legend>${h(q.q)}</legend>${q.options.map((item,i)=>`<label class="option"><input required type="radio" name="answer" value="${i}">${chars(item)}</label>`).join('')}</fieldset>
      <button type="submit" class="secondary">Check my recall</button></form>`;
  }
  function rating(t){
    return `<label>${h(t.short)}<select name="rate-${h(t.id)}" data-rating="${h(t.id)}">
      <option value="">Choose after reading</option><option value="100">100 · Explained with evidence</option>
      <option value="50">50 · Partly explained</option><option value="0">0 · Understanding not shown yet</option>
    </select></label>`;
  }
  function form(p,attrs){
    const s=p.stats;
    return `<form class="reviewForm rp-form" method="post" ${attrs}>
      <h3>Teacher decision</h3><p class="small">These lesson scores stay in the learning report. Use the assessment inbox to post a selected course mark.</p>
      <p><b>Practice · ${pct(s.pct)}</b> (${s.accurate} of ${s.practice.length} checked). Corrected work counts in full.</p>
      <div class="rp-rates">${s.writing.map(rating).join('')}</div>
      <div class="rp-calc" aria-live="polite"><b class="rp-advice">Academic recommendation pending</b>
       <span>Half practice and half the average writing rating. Rate each explanation for a suggestion, or enter your own score.</span>
       <button type="button" class="link" data-act="rp-use" hidden>Use suggested score</button></div>
      <p><b>Suggested participation · ${pct(s.participation)}</b> · ${s.participationUnits-s.concerns.length} of ${s.participationUnits} attempts. ${s.concerns.length?'Check the highlighted responses. Change this score if the work shows a genuine attempt.':'Adjust if the evidence warrants it.'}</p>
      <div class="rp-marks"><label>Score (%)<input name="percent" type="number" min="0" max="100" step="1" required></label>
      <label>Participation (%)<input name="participation" type="number" min="0" max="100" step="1" value="${s.participation??''}"></label></div>
      <label>Teacher feedback<textarea rows="3" maxlength="2000" name="feedback">${h(p.feedback)}</textarea></label>
      <div class="actions"><button class="secondary" value="revise" formnovalidate>Return for revision</button><button class="primary" value="reviewed">Send review</button></div>
      <p class="small">Only Send review approves these marks. Returning work with a specific note reopens the writing task. A revision can earn full credit.</p>
    </form>`;
  }
  function decision(r,p){
    if(p.state==='reviewed')return `<p class="rp-info"><b>Approved</b> · Academic ${pct(p.percent)}${p.participation!=null?' · Participation '+pct(p.participation):''}</p>`;
    if(p.state==='revise')return '<p class="rp-warn">The writing task is open for revision.</p>';
    if(!p.turned)return '<p class="rp-info">The teacher can assign a grade after turn-in.</p>';
    if(r.student)return '<p class="rp-info">Turned in. Your teacher will evaluate the written work.</p>';
    return form(p,`data-part="${p.n}"`);
  }
  function section(r,p,focus){
    const s=p.stats,writing=p.tasks.filter(t=>t.type==='writing'),other=p.tasks.filter(t=>t.type!=='writing');
    const active=touched(p);
    const open=focus===p.n&&active;
    return `<details class="rp-part" id="part-${p.n}" ${open?'open':''}>
      <summary><span class="no">${num(p.n)}</span>
       <span><strong>${h(p.title)}</strong><small>${active?`${p.done} of ${p.pages} pages checked${s.practice.length?' · Practice '+s.pct+'%':''}${s.fixes.length?' · '+n(s.fixes.length,'correction'):''}`:h(p.question)}</small></span>
       ${p.recall&&!p.recall.done&&!p.recall.wait?cue('Recall ready'):''}${pill(p)}</summary>
      <div class="rp-inside">
        ${!active?'<p>No work recorded. This part is outside every score.</p>':`
        <p class="rp-inquiry">${h(p.question)}</p>${recall(r,p)}
        ${p.feedback?prompt('Teacher feedback',p.feedback):''}
        ${p.turned&&s.total<p.expected?'<p class="rp-warn">An earlier version had different prompts. This report uses only the answers on file.</p>':''}
        ${!r.student&&p.rubric?prompt('Evidence to look for',p.rubric):''}
        ${!p.turned&&!p.tasks.length?'<p>There are no checked responses for this part yet.</p>':''}
        ${p.activities.length?`<ul class="rp-labs">${p.activities.map(a=>`<li>${h(a.text)}${a.observation?' · exploration only':a.help?' · completed after a cue':''}</li>`).join('')}</ul>`:''}
        ${writing.length?`<h3>Application in writing</h3><small>Wording clues can miss paraphrases and contradictions. Read the response to assess its meaning.</small>${writing.map(t=>evidence(t,r)).join('')}`:''}
        ${other.length?`<details class="rp-answers" ${!writing.length?'open':''}><summary>${n(other.length,'other response')} · Practice and opening ideas</summary>
           ${other.map(t=>evidence(t,r)).join('')}</details>`:''}
        ${decision(r,p)}`}
      </div></details>`;
  }
  function render(r,focus,backText){
    const id=r.student?'My report':h(r.name);
    const active=r.parts.filter(touched);
    return `<section class="rp" aria-label="Learning report">
      <div class="rp-actions">${btn('rp-back',backText,'link back')}
        ${btn('rp-print','Print / Save PDF','secondary')}</div>
      <div class="rp-title"><div>
        <div class="kicker">Words Worth Keeping</div><h1>${id}</h1>
        <p>${r.student?h(r.name)+' · ':''}${h(r.subject)} · ${r.submitted} of ${r.parts.length} parts turned in</p>
       </div><div class="rp-ticks" aria-label="${r.checked} of ${r.pages} pages checked"><span>${r.checked} of ${r.pages} pages checked</span>
       <div>${r.parts.map(p=>`<i title="${h(p.title)}" style="--done:${Math.round(100*p.done/p.pages)}%"></i>`).join('')}</div></div></div>
      <div class="rp-overview">
       <div><h2>What the work shows</h2><p>${h(summary(r))}</p></div>
       ${followUp(r)}
      </div>
      ${keyFigures(r)}
      <div class="rp-hint"><span>${r.student?'Only checked responses and completed activities go into the teacher report.':'Checked work appears here before turn-in.'} Journal entries stay out.</span>
       ${active.length?btn('rp-jump',r.student?'See my answers':'Review by part','link',`data-n="${focus}"`):''}</div>
      ${grading(r)}
      ${languageRecord(r)}
      ${attention(r)}
      ${!active.length?'':`<div class="rp-grid">${group('A closer look',spotlight(r))}${group('Effort and revision',attitudes(r))}</div>
      ${group('Connections across parts',returns(r),'rp-relations')}
      ${group('What lasted?',recovery(r),'rp-retention')}
      <div class="rp-sections"><h2>Evidence by part</h2><p class="small">${r.student?'Open any part to revisit your answers.':'Read the responses and approve marks on submitted parts.'}</p>
       ${r.parts.map(p=>section(r,p,focus)).join('')}</div>`}
      <div class="rp-end">${btn('rp-back',backText,'secondary')}${btn('rp-top','Back to top','link')}</div>
    </section>`;
  }
  function ratings(form){
    return Object.fromEntries(Array.from(form.querySelectorAll('[data-rating]')).filter(el=>el.value!=='').map(el=>[el.dataset.rating,Number(el.value)]));
  }
  function update(form,p,use=false){
    const mark=window.twoKnocks.suggested(p.stats,ratings(form));
    form.querySelector('.rp-advice').textContent=mark==null?'Academic recommendation pending':`Suggested academic score · ${mark}%`;
    form.querySelector('[data-act="rp-use"]').hidden=mark==null;
    const input=form.elements.percent;
    if(use||input.dataset.suggested==='yes'){
      input.value=mark==null?'':String(mark);
      input.dataset.suggested='yes';
    }
  }
  return {render,roster,entry,form,ratings,update};
};
