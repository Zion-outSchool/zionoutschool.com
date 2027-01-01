// Optional assessments for Words Worth Keeping. All durable decisions are checked in PostgreSQL.
window.wwkAssessments=({api,h,btn,notice,render,classes,staff,run})=>{
  const $=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const button=(a,label,primary=false,data='')=>btn('ww-'+a,label,primary?'primary':'secondary',data);
  const link=(a,label,data='')=>btn('ww-'+a,label,'link',data);
  const tag=x=>`<span class="ww-tag">${h(x)}</span>`;
  const panel=s=>`<section class="panel ww-box">${s}</section>`;
  const actions=s=>`<div class="ww-actions">${s}</div>`;
  const details=(title,body,open=false)=>`<details class="ww-box panel" ${open?'open':''}><summary>${title}</summary>${body}</details>`;
  const check=(id,label)=>`<label class="ww-check"><input type="checkbox" id="ww-${id}">${label}</label>`;
  const field=(id,label,rows=2,size=1200,value='')=>`<label>${label}<textarea id="ww-${id}" rows="${rows}" maxlength="${size}" dir="auto">${h(value)}</textarea></label>`;
  const opt=(value,label)=>`<option value="${h(value)}">${h(label)}</option>`;
  const select=(id,label,options)=>`<label>${label}<select id="ww-${id}">${options}</select></label>`;
  const val=id=>$('#ww-'+id)?.value.trim()||'';
  const checked=id=>!!$('#ww-'+id)?.checked;
  const name=code=>({R:'A first reading',E1:'Would a louder trumpet help?',E2:'Can a tablet tell us who wrote on it?',C1:'Show me how you found it'})[code]||
    ({P:'Corrected work · Unit ',T:'Participation · Unit ',Q:'Quiz '}[code[0]]||'')+code.slice(1);
  const unit=code=>code==='R'?0:Number(code.slice(1))*({Q:2,E:4,C:8}[code[0]]||1);
  const points=code=>code[0]==='P'?2:10;
  const codes=['R'];
  for(let i=1;i<=11;i++){
    codes.push('P'+i,'T'+i);
    if(i%2===0)codes.push('Q'+i/2);
    if(i===4||i===8)codes.push('E'+i/4);
    if(i===8)codes.push('C1');
  }
  const available=(code,n)=>unit(code)===0||Math.min(4*unit(code)+4,44)<=n;
  const captions={new:'Not assigned',open:'Ready to try',revise:'Try again',live:'Meet with your teacher',submitted:'With your teacher',seen:'Read by your teacher',approved:'Reviewed',posted:'In Gradebook',hold:'Waiting for a fair opportunity'};
  const levels=['Needs another example','With a hint','Independent','Transferred after a delay'];
  const skills=['Hebrew · find the starting edge','Hebrew · distinguish letters and dots','Hebrew · sound a letter aloud','Hebrew · locate a root in a new form','Greek · read a letter aloud','Greek · choose a form in context','Greek · locate a headword','Latin · identify a stem and a variant','Latin · verify a word family','English · use a sound or ending','Meaning · use the surrounding words','Research · reopen an exact source','Reasoning · test a comparison and its limit','Reading · defend or revise with evidence'];
  const rubric={
    P:['A defensible decision','The detail that settles it'],
    E:['Notice a feature, a testable question and a first reading.','Find the actual language and explain its sense in context.','Leave a trail to both sources. Show what each supports.','Test the outside comparison. Where does it help or fail?','Return with a second clue, a consequence and an open question.'],
    C:['Point to the detail. Why does it matter?','Reopen the source. Show the decisive line.','Offer a rival explanation. Which evidence matters?','What would you tell a reader differently now?','Try a changed example. Explain the clue or what is still missing.'],
    T:['What did you see after the learner had a fair opportunity?']
  };
  let course,person,info,record,code,jobs=[],mine=[],chosen=[],pending,teacherEdit=false,timer;
  const rpc=(op,args={})=>api.checkpoint(op,args);
  const params=()=>({course:course.id,id:person.id});
  const version=()=>record.work[code]?.version||0;
  const task=(op,args={})=>rpc(op,{...params(),code,version:version(),...args});
  const current=()=>record.work[code]||{state:'new'};
  const stop=()=>{clearTimeout(timer);timer=null;};
  const row=(act,title,sub,right,attrs='')=>`<button type="button" data-act="ww-${act}" class="ww-row" ${attrs}><span><strong>${h(title)}</strong><small>${h(sub)}</small></span><span>${right} <span aria-hidden="true">›</span></span></button>`;
  const lead=(title,copy='',trail='')=>`<div class="ww-head">${trail}<div class="ww-kicker">Words Worth Keeping</div><h1>${h(title)}</h1>${copy?`<p>${copy}</p>`:''}</div>`;
  const page=body=>{stop();pending=null;teacherEdit=false;render('assess',`<div class="ww">${body}</div>`);};
  const trail=()=>actions(link('home',staff()?'Assessment inbox':'My investigations')+(staff()?link('class',h(course.name)):'')+link('learner',staff()?h(person.name):'My evidence'));
  const launch=teacher=>`<div class="ww-launch" ${teacher?'':'hidden'}><div><strong>${teacher?'Assessment inbox':'Investigations & feedback'}</strong><small id="ww-count" role="status">${teacher?'Review work, plan a return or post a mark.':'See your invitations and what you can do now.'}</small></div>${button('home',teacher?'Open inbox':'View my work')}</div>`;
  async function badge(){
    const el=$('#ww-count');if(!el||document.hidden)return;
    try{
      const data=staff()?await rpc('count'):await rpc('mine');
      if(!staff()&&el===$('#ww-count'))el.closest('.ww-launch').hidden=!data.length;
      const count=staff()?data:data.reduce((n,c)=>n+c.open,0);
      if(el!==$('#ww-count'))return;
      el.textContent=staff()?(count?count+' teacher actions waiting':'Nothing waiting · Class setup and practice available'):(count?count+' ready for you':'See your evidence and next steps');
      el.classList.toggle('ww-alert',!!count);
    }catch{if(el===$('#ww-count'))el.textContent='Updates unavailable. Open to retry.';}
  }
  // Background checks never replace the page the student or teacher is writing on.
  async function refresh(){
    if(document.hidden)return;
    if($('#ww-count'))return badge();
    const el=$('#ww-refresh');if(!el||!staff())return;
    try{const fresh=await rpc('inbox');if(el===$('#ww-refresh'))el.textContent=JSON.stringify(fresh)===JSON.stringify(jobs)?'Up to date':'Work changed. Refresh the list.';}
    catch{el.textContent='Could not check for updates.';}
  }
  window.setInterval(refresh,90000);
  document.addEventListener('visibilitychange',refresh);
  const standards=()=>details('How the pilot works',`<p>Keep one corrected product and one participation decision per unit. Use a fresh quiz after Units 2, 4, 6, 8 and 10. Follow Quizzes 2 and 4 with open-resource investigations. After Investigation 2, talk over another piece of work.</p>
    <p>Keep the entry reading ungraded. A quiz retake follows teaching with a different example. Count the two valid scores once, as their mean. Ordinary access tools are welcome. A learner may point, dictate, sign or write.</p>
    <p>Through Unit 11 the proposed weights are 20% corrected work, 20% quizzes, 35% scripture investigations, 15% conversations and 10% participation. A running grade is provisional. Never grade pace, private reflection, curiosity or faith.</p>`);
  async function home(){
    if(!staff()){
      mine=await rpc('mine');
      if(mine.length===1)return student(0);
      return page(lead('My investigations','Use your usual reading tools. There is no countdown.')+
        panel(mine.map((c,i)=>row('student',c.name,c.term,tag(c.open+' ready'),`data-i="${i}"`)).join('')||'<p>Your teacher has not opened an assessment class yet. Continue with Today.</p>'));
    }
    jobs=await rpc('inbox');
    chosen=classes().filter(c=>!c.trial&&c.through>0);
    const groups=['Help','Review','Invite first reading','Revisit','Meet','Arrange another opportunity','Choose work','Confirm effort','Release','Post','Check gradebook'];
    const sections=groups.map(k=>{
      const list=jobs.map((j,i)=>j.action!==k?'':row('job',j.name,
        (chosen.find(c=>c.id===j.course)?.name||'Class')+' · '+(k==='Revisit'?j.code:name(j.code)),tag(j.since||'Open'),`data-i="${i}"`)).join('');
      return list?panel(`<h2>${k}</h2>${list}`):'';
    }).join('');
    page(lead('Assessment inbox','Choose the next decision. Opening an item leaves it here until you act.')+
      actions(`<strong>${jobs.length} waiting</strong>${link('home','Refresh')}<small role="status" id="ww-refresh">Checked just now</small>`)+
      (sections||panel('<h2>Nothing needs your attention.</h2><p>When a learner asks for help, sends work or reaches the end of a unit, look here. A due skill check appears here too.</p>'))+
      panel('<h2>Classes & setup</h2>'+(chosen.map((c,i)=>row('class',c.name,c.term,tag('Through Part '+c.through),`data-i="${i}"`)).join('')||
        '<p>In My classes, choose a gradebook course and release Words Worth Keeping lessons first. My practice stays separate.</p>')+
        actions(button('demo','Try a fictional review')+btn('teaching','My classes','secondary')))+standards());
  }
  async function classroom(){
    info=await rpc('class',{course:course.id});
    const base=lead(course.name,h(course.term),link('home','← Assessment inbox'));
    if(!info.enabled)return page(base+panel(`<h2>Start with the work</h2><p>Turn on an ungraded first reading, teacher-released assessments and evidence tracking for this class. Students see only invitations you release and their own feedback. Gradebook changes require a separate choice.</p>${api.canMentor?.()?'<p>For each new learner, use Mentoring to invite a first reading or start lessons directly. Existing work stays open.</p>':''}${button('enable','Enable assessments',true)}`)+standards());

    const sources=!info.digital&&api.canMentor?.()?(await api.mentor('library')).courses.filter(c=>c.bank&&c.id!==course.id):[];
    const reuse=sources.length?`<h3>Use an existing set</h3><p>Share the private forms. Each class keeps its own releases, answers and marks.</p>
      ${select('reuse','Class with forms',opt('','Choose a class')+sources.map(c=>opt(c.id,c.name+' · '+c.term)).join(''))}
      ${button('reuse','Use these forms')}<h3>Or import a new set</h3>`:'';
    page(base+panel('<h2>Choose a learner</h2>'+ (info.students.map((p,i)=>row('learner',p.name,p.closed?'Finalized':'Work and mastery',tag(p.closed?'Read only':'Open'),`data-i="${i}"`)).join('')||'<p>Use Add students in My classes to enroll learners.</p>'))+
      (info.digital?panel('<h2>Quiz forms are ready</h2><p>Release one form at a time. Only teachers see the scoring guide.</p>'):
      details('Use printed quizzes or add digital forms',`<p>For paper, give only the released form. Use the assessment guide pp. 20–23 and 15–16 for Quizzes 1–3. Use the companion pp. 5–6 and 9–10 for Quizzes 4–5. Learners can enter responses online or show their work to you.</p>
        ${reuse}<p>For on-screen quizzes choose the private teacher import before your first release. It includes answer keys. Keep the file off student devices. Already released paper forms stay on paper.</p>
        <label>Teacher import<input id="ww-bank" type="file" accept=".json,application/json"></label>${button('bank','Add five pairs of quiz forms') }`,true))+
      panel(`<h2>Teacher Gradebook</h2><p>Corrected practice 20% · Quizzes 20% · Scripture investigations 35% · Conversations 15% · Participation 10%</p>
      ${info.ready?'<p>Connected. Each mark waits for your approval and a separate post. Unresolved marks remain blank.</p>':
        !info.connected&&info.empty?`<p>For an empty, dedicated WWK course, set the weights above and create 30 blank assignments through Unit 11. Turn off automatic zeros. Keep the existing letter scale. This changes the course for every enrolled learner.</p>${button('setup','Review gradebook setup')}`:
        '<p>Automatic posting is paused. Existing assignments, changed settings or incompatible categories require manual reconciliation. You can still review work here and record scores in Gradebook yourself.</p>'}
       <p><a href="/gradebook" target="_blank" rel="noopener">Open Teacher Gradebook ↗</a></p>`)+standards());
  }
  async function student(i){
    const c=mine[i];course={id:c.course,name:c.name,term:c.term};person={id:c.id,name:'My work'};
    await learner();
  }
  const latest=()=>record.log.filter((x,i,a)=>a.findIndex(y=>x.skill===y.skill)===i);
  const summary=(c,w)=>w.conflict?'Check gradebook':w.filed?'Handled separately':captions[w.state]||'';
  const listItem=c=>{
    const w=record.work[c]||{state:'new'};
    return row('task',name(c),[c==='R'?'Ungraded':'Unit '+unit(c),summary(c,w),w.request?'Help requested':''].filter(Boolean).join(' · '),
      w.score!=null?tag(w.score+' / '+points(c)):tag(w.state==='new'?(c[0]==='Q'||c[0]==='E'||c==='P11'?'Invite':'Open'):'View'),`data-code="${c}"`);
  };
  const evidence=()=>panel(`<h2>${staff()?'Mastery over time':'What I can do now'}</h2><p>Look for what carried over to another text. These observations do not add points.</p>
    ${latest().map((o,i)=>row('skill',o.skill,o.step,tag(o.level==null?'Ungraded':levels[o.level]),`data-i="${i}"`)).join('')||'<p>No observations yet. An empty space means we still need an opportunity.</p>'}
    ${staff()&&record.active?actions(button('skill','Record evidence')+link('initiative','Optional observation of initiative')):''}`);
  async function learner(){
    record=await rpc('read',params());
    const pendingCodes=codes.filter(c=>['open','live','revise'].includes(record.work[c]?.state));
    const assigned=codes.filter(c=>record.work[c]&&!pendingCodes.includes(c));
    page(lead(staff()?person.name:'My investigations',h(course.name)+' · '+h(course.term),
      link(staff()?'class':'home',staff()?'← Class':mine.length>1?'← All classes':'Refresh'))+
      (!record.active?panel('This course is finalized. You can still read your work.'):'')+
      (staff()?actions(link('home','All teacher actions')+button('skill','Record a skill')):'')+
      (!staff()&&record.work.R?.state==='submitted'&&record.active?actions(btn('today','Continue to Today','primary')):'')+
      (pendingCodes.length?panel('<h2>Ready now</h2>'+pendingCodes.map(listItem).join('')):'')+
      (staff()?panel('<h2>Choose work or release a task</h2><p>Release when the learner is ready. Sequence the quiz, investigation and conversation in that order. Use the entry reading before modeling.</p>'+
       listItem('R')+Array.from({length:11},(_,i)=>i+1).filter(i=>available('P'+i,record.through)).map(i=>details('Unit '+i+(i===11?' · Fieldbook':''),codes.filter(c=>unit(c)===i).map(listItem).join(''))).join('')):
       panel('<h2>Work & feedback</h2>'+(assigned.map(listItem).join('')||'<p>No returned work yet. Keep going with your lessons.</p>')))+evidence());
  }
  const outside=(url,title)=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${title} ↗</a>`;
  const strip=text=>h(text).replace(/\[\[([^\]]+)\]\]/g,(_,line)=>`<span class="ww-tiles" dir="ltr">${line.split('|').map(s=>`<bdi dir="auto" lang="${/[א-ת]/.test(s)?'he':/[α-ωἀ]/.test(s)?'el':'en'}">${s}</bdi>`).join('')}</span>`);
  const prompts=(c,w)=>{
    if(c==='P11')return ['Bring your Part 48 proposal from the fieldbook. Paste or write the final label, the brief it fits and one limit.','Which two pieces of language help a reader? Explain what each contributes.','What did a first reader expect, or what could someone plausibly guess? Show how that helped you keep or revise your label. Include any help you used.'];
    if(c==='R')return [h(w.invitation)+'<br>Read it once. What do you think is happening?','What caught your attention? Leave a question or a detail you would like to return to.'];
    if(c[0]==='Q')return w.items?.map(strip)||Array.from({length:5},(_,i)=>'Use item '+(i+1)+' on your printed form. Give both parts.');
    if(c==='E1')return [
      `${outside('https://www.churchofjesuschrist.org/study/scriptures/nt/1-cor/14?lang=eng&id=p7-p12#p7','1 Corinthians 14:7–12')}<blockquote>“For if the trumpet give an uncertain sound, who shall prepare himself to the battle?”</blockquote>Imagine you are close enough to hear it. What could still be uncertain? Keep a first idea about what might help. What would you want to check?`,
      `Find <bdi lang="el">ἄδηλον</bdi> (adēlon) and <bdi lang="el">φωνὴν</bdi> (phōnēn) in ${outside('https://biblehub.com/interlinear/1_corinthians/14-8.htm','the Greek and English line for verse 8')}. Each word has an English clue beneath it. What does each clue let you say? Think of two ways a signal could fail.`,
      `Compare two entries in the ${outside('https://www.nps.gov/articles/000/bugle-calls-1840.htm','National Park Service record of bugle calls')}. At this 1840s garrison, Stable Call sent men to care for horses. Mess Call sent them to breakfast. Leave enough detail for a friend to reopen both the Greek line and this record. What did each establish?`,
      'Imagine a new arrival who hears both calls. What would they need to know? Test one explanation of Paul’s words. What can this comparison never tell us about Paul’s listeners?',
      'Return to verses 9–12. Who might benefit if something changes? Would turning up the volume help? Use another phrase to explain what you would tell a classmate now and what remains open.',
      'Which tools or help did you use? You can write “none.”'];
    if(c==='E2')return [
      `A museum is about to print this label.<blockquote>“Moses brought down two tablets. The writing was his.”</blockquote>Read ${outside('https://www.churchofjesuschrist.org/study/scriptures/ot/ex/32?lang=eng&id=p15-p16#p15','Exodus 32:15–16')}. The King James Version calls the tablets “tables.” What would a visitor believe? What would you check? Keep your first reading.`,
      `Choose a way into the Hebrew. ${outside('https://biblehub.com/interlinear/exodus/32-15.htm','Verse 15')} gives <bdi lang="he">כתבים</bdi> (written), ${outside('https://biblehub.com/hebrew/3789.htm','H3789')}. ${outside('https://biblehub.com/interlinear/exodus/32-16.htm','Verse 16')} gives <bdi lang="he">מכתב</bdi> (writing), ${outside('https://biblehub.com/hebrew/4385.htm','H4385')}. Point out three shared letters. What does your word let you say here? Check the surrounding words.`,
      `Choose one comparison. Examine ${outside('https://www.metmuseum.org/art/collection/search/544696','The Met, object 24.2.12')}. Imagine seeing the clay letter before its record. Or write “Meet at noon” on a card and hand it to someone else. Leave a trail to your sources or a test a classmate could repeat. What does each establish?`,
      'What can the comparison help you test? Which claim needs more evidence? Explain where the comparison stops working or why you set it aside.',
      'Reread verses 15–16. Give the printer your caption, or explain why you would wait. Use a second phrase. What difference does it make for a visitor? What is still open?',
      'Which tools or help did you use? You can write “none.”'];
    return [];
  };
  const kindIsItem=c=>['E','Q'].includes(c[0]);
  const titles=['My first reading','The language clue','A trail someone can follow','Test the comparison','Back to the passage','Tools & help'];
  const directions=(c,w)=>{
    if(c==='P11')return 'Use the work you already made in the Unit 11 fieldbook. Send only your label and reasoning. You can show them on paper instead. This counts once as corrected practice.';
    if(c[0]==='E')return 'Open resources · Up to two points each for noticing, reading closely, verifying, testing a connection and returning to the text. A change of mind and a well-supported first idea can both earn full credit. You may pause.';
    if(c==='R')return 'Before we study together · Ungraded. We will keep this reading so you can see what has changed.';
    if(c==='C1')return 'Choose a piece other than your exam. Show your teacher a detail you would once have missed. Bring the source. You will also try a changed example together.';
    if(c[0]==='Q')return `Form ${h(w.form)} · Five small decisions. Each part of an answer is worth one point. Use ${c==='Q1'?'the supplied key and reminders':'the information given here and leave charts closed'}. You can give a tile’s position instead of typing a letter. ${w.items?'':'Ask for your printed sheet first.'} Allow about four to six minutes. Speed earns no points.`;
    return '';
  };
  function outcome(w,c){
    const prior=w.prior;
    return (w.feedback||w.score!=null||w.reply||w.access||w.request||prior)?panel(
      (w.request?'<p>Help requested. Your teacher can see the request.</p>':'')+
      (w.reply?`<p>Teacher reply · ${h(w.reply)}</p>`:'')+
      (w.access?`<p>${h(w.access)}</p>`:'')+
      (prior?details('First attempt · Form '+h(prior.form)+' · '+h(prior.attempt)+'/10',`<p>${h(prior.feedback)}</p>${(prior.responses||[]).map((r,i)=>`<p>${i+1}. ${h(r)} · ${h(prior.ratings[i])}/2</p>`).join('')}`):'')+
      (w.score!=null?`<h2>${h(w.score)} / ${points(c)} · ${h(summary(c,w))}</h2>
        ${prior?`<p>First ${prior.attempt} + fresh attempt ${w.attempt}, divided by two. One quiz mark.</p>`:''}
        <p>${(w.ratings||[]).map((x,i)=>h(rubric[c[0]]?.[i]||'Item '+(i+1))+' '+h(x)+'/'+(c[0]==='P'?1:c[0]==='T'?10:2)).join('<br>')}</p>`:'')+
      (w.feedback?`<p class="ww-response">${h(w.feedback)}</p>`:'')+
      (w.posted!=null&&w.state!=='posted'?`<p>Previously posted · ${w.posted}/${points(c)}</p>`:'')):'';
  }
  function promptCards(w,edit){
    const exam=code[0]==='E',responses=w.responses||[];
    return prompts(code,w).map((q,i)=>{
      if(edit&&exam&&!w.first&&i>0)return '';
      const editable=edit&&!(exam&&i===0&&w.first);
      return panel(`<div class="ww-kicker">${exam?titles[i]:'Part '+(i+1)}${w.ratings&&kindIsItem(code)&&i<5?' · '+w.ratings[i]+'/2':''}</div><div class="ww-invite">${q}</div>
        ${editable?field('a'+i,'My response',exam?4:2,3000,responses[i]):
          responses[i]?`<p dir="auto" class="ww-response">${h(responses[i])}</p>`:''}
        ${staff()&&w.key?.[i]?`<p class="ww-key"><b>Teacher key</b> · ${h(w.key[i])}</p>`:''}
        ${staff()&&record.active&&w.state==='submitted'&&kindIsItem(code)&&i<5?ratings(code[0],i):''}`);
    }).join('');
  }
  const taskTop=w=>lead(name(code),[h(person.name),h(course.name),h(captions[w.state]),w.released&&'Released '+h(w.released)].filter(Boolean).join(' · '),trail());
  function studentTask(){
    const w=current(),edit=record.active&&['open','revise'].includes(w.state),first=code[0]==='E'&&!w.first;
    page(taskTop(w)+outcome(w,code)+
      (directions(code,w)?panel(`<p>${directions(code,w)}</p>${code!=='R'&&w.invitation?`<p>${h(w.invitation)}</p>`:''}
        <p>You may point, speak, sign or use a scribe. Keep prayer and private reflection in your own book. Only the work you send goes to your teacher.</p>`):'')+
      promptCards(w,edit)+
      (edit?`<div class="ww-save"><span role="status" id="ww-saved">Your work saves as you go.</span>
        ${actions(button('pause','Save & pause')+button(first?'start':'submit',first?'Keep this first reading & explore':'Send to my teacher',true))}</div>`:'')+
      (record.active&&(edit||w.state==='live')&&!w.request?actions(link('help','I need help or another way to show this')):'')+
      actions(link('learner','← My evidence')));
    if(edit)pending={dirty:false,saving:null};
  }
  const values=()=>prompts(code,current()).map((_,i)=>$('#ww-a'+i)?.value??current().responses?.[i]??'');
  function flag(text){const el=$('#ww-saved');if(el)el.textContent=text;}
  async function flush(){
    stop();
    const p=pending;
    if(!p)return;
    if(p.saving)await p.saving;
    if(!p.dirty)return;
    p.saving=(async()=>{
      while(p.dirty){
        p.dirty=false;const responses=values();flag('Saving…');
        try{
          let saved;
          try{saved=await task('save',{responses});}
          catch(error){
            if(error.code!=='40001')throw error;
            const live=(await rpc('read',params())).work[code];
            if(!live||live.state!==current().state||live.first!==current().first||JSON.stringify(live.responses)!==JSON.stringify(current().responses))throw error;
            current().version=live.version;
            if(live.reply!==current().reply&&live.reply)notice('Teacher reply · '+live.reply,true);
            saved=await task('save',{responses});
          }
          Object.assign(current(),{version:saved.version,responses});
          flag('Saved to your account');
        }catch(e){
          p.dirty=true;flag('Unsaved. Keep this page open.');throw e;
        }
      }
    })();
    try{await p.saving;}finally{p.saving=null;}
  }
  document.addEventListener('input',e=>{
    if(!e.target.closest('.ww'))return;
    if(staff()){teacherEdit=true;return;}
    if(!pending||!e.target.id.startsWith('ww-a'))return;
    pending.dirty=true;flag('Saving…');stop();
    timer=setTimeout(()=>flush().catch(e=>notice(e.message)),550);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending?.dirty)flush().catch(e=>notice(e.message));});
  const dirty=()=>!!(pending?.dirty||pending?.saving||teacherEdit);
  async function leave(){
    await flush();
    if(teacherEdit&&!confirm('Leave these unsaved teacher notes?'))return false;
    teacherEdit=false;stop();return true;
  }
  function invite(w){
    const quiz=code[0]==='Q',retake=w.state!=='new',paper=w.state==='hold'&&w.replaced;
    if((code!=='P11'&&!['Q','E','R','C'].includes(code[0]))||retake&&(!quiz||(!paper&&(w.prior||w.replaced))||!['approved','posted','hold'].includes(w.state)))return '';
    const alter=w.form==='A'?'B':'A';
    return details(paper?'Provide a fresh equivalent on paper':retake?'After repair · one fresh form':'Invite this learner',
      (quiz?`<p>${info.digital&&!paper?'On-screen form and teacher key available.':'Use the printed form. Keep the other form out of sight.'}
        ${retake?'Use a third example to teach the missed skill. A second valid score counts even if lower.':'Alternate which form comes first. Supervise the attempt.'}</p>`:'')+
      (quiz&&!paper?select('form','Form to release',retake?opt(alter,alter):opt('A','A')+opt('B','B')):'')+
      (code==='C1'?'<p>Choose a different piece from the exam. Give the learner a time and place to meet.</p>':'')+
      field('invite',code==='R'?'A short passage or reference, before teaching':retake?'What did you practice or fix? Shown to the learner.':'Optional instructions or meeting time')+
      actions(button(paper?'replace':'release',code==='C1'?'Invite to a conversation':'Release to this learner',true)),!retake);
  }
  function ratings(kind,only){
    const max=kind==='P'?1:2;
    return (rubric[kind]||[1,2,3,4,5].map(i=>'Item '+i+' · award one per part')).map((label,i)=>only!=null&&i!==only?'':
      select('rate'+i,h(label),opt('','Choose evidence')+(kind==='T'?
        opt('10','10 · Attempt and response to feedback or self-check')+opt('5','5 · Partial after support')+opt('0','0 · Documented refusal after follow-up'):
        Array.from({length:max+1},(_,x)=>opt(String(max-x),String(max-x))).join('')))).join('');
  }
  async function sourceWork(){
    const n=unit(code);
    if(n===11&&code==='T11')return panel('<h2>Unit 11 · Participation</h2><p>Look for a genuine naming attempt and a response to the first reader or solo check. Leave the score pending if you have no evidence.</p>'+link('task','Open the Part 48 product','data-code="P11"'));
    if(n===11)return panel('<h2>Unit 11 · Fieldbook</h2><p>Use the Part 48 label once. For the decision, check that it fits the brief, identifies a classroom proposal and names a limit. For the reason, look for two defensible parts and the first reader’s guess or a solo alternative. Invite the learner to send just those pieces or use their paper copy.</p>');
    const {queue}=await api.staff('bundle',{course:course.id});
    const parts=queue.filter(x=>x.enrollment===person.id&&x.number<=4*n+4&&x.number>(n===1?0:4*n));
    return details('Submitted work in this unit · '+parts.length,parts.map(x=>details('Part '+x.number+' · '+h(x.title),
      x.answers.map(a=>`<p><b>${h(a.label)}</b></p><p class="ww-response">${h(a.text)}</p>`).join('')+
      `<p>${h(x.feedback)}</p>`)).join('')||'<p>No digital submission here yet. Accept equivalent evidence on paper or in conversation. Leave it pending if there was no fair opportunity.</p>');
  }
  function review(w){
    const kind=code[0],oral=['open','revise'].includes(w.state);
    if(!['P','T','C'].includes(kind)&&w.state!=='submitted'&&!oral)return '';
    const copy={
      P:'Choose one product. Name the part and clue in your feedback. A corrected version may earn full credit.',
      T:'Look for an attempt and a response. Leave absence or access barriers pending. Effort cannot be inferred from clicks.',
      Q:'One point per correct part. A hint that supplies the answer calls for a fresh equivalent. Check the printed key if needed.',
      E:'Two for a supported decision, one for partial evidence, zero for no relevant evidence after a fair try. Supplied sources are allowed. Record tool choice separately.',
      C:'Allow five minutes in a visible setting. Use a different piece, then one unseen change. Score the live explanation. Two for a defensible action with a reason, one for partial work, zero for no relevant evidence after an opportunity.',
      R:'Keep the first reading dated and ungraded. Describe one detail worth revisiting.'
    };
    return details(w.score!=null?'Record a corrected decision':oral?'Record work I heard or saw offline':'Teacher review',
      `<p>${copy[kind]}</p>${oral?check('oral','I saw this work in person or on paper. Close the online attempt.') :''}
      ${kind==='C'?'<blockquote>“Show me something you discovered that you would have missed a few weeks ago. Show me how you found it. How do you know? What difference did it make?”</blockquote>':''}
      ${kind==='R'||(w.state==='submitted'&&kindIsItem(code))?'':ratings(kind)}
      ${kind==='T'?check('followed','For a 5 or 0, I heard the learner, offered support and documented the follow-up below.') :''}
      ${field('note',kind==='R'?'Reply to the learner':'Feedback the learner will see · Name the evidence and one next step',3)}
      ${actions(button('review',kind==='R'?'Return my reply':'Save review without posting',true)+
        (w.state==='submitted'&&(['R','E'].includes(kind)||code==='P11')?button('return','Return for revision') :''))}
      ${kind==='C'?'<p>After scoring, leave room for a question nobody assigned. There is no bonus and no expectation of an answer.</p>':''}`,
      w.score==null&&!oral);
  }
  function posting(w){
    if(!['approved','posted'].includes(w.state)||w.state==='posted'&&!w.conflict)return '';
    return panel(`<h2>Gradebook preview</h2><p>${h(person.name)} · ${h(course.name)} · ${h(name(code))} · <b>${w.score}/${points(code)}</b></p>
      <p>${w.conflict?'The official entry changed separately. Review it directly. This page cannot overwrite it.':info.ready?'Only this mark goes to Gradebook. Families may see it and receive normal grade updates.':'Posting needs a connected, compatible gradebook. Review class setup or enter this score manually.'}</p>
      ${actions((info.ready&&!w.conflict&&w.state==='approved'?button('post','Post '+w.score+'/'+points(code)+' to Gradebook',true):'')+
      '<a href="/gradebook" target="_blank" rel="noopener">Open Gradebook ↗</a>'+
      (!w.filed?link('file','Handled manually · clear reminder'):'<small>Handled separately</small>'))}`);
  }
  async function teacherTask(){
    const w=current(),kind=code[0];
    if(!record.active)return page(taskTop(w)+outcome(w,code)+promptCards(w,false));
    const drawn=['P','T'].includes(kind)?await sourceWork():'';
    const seen=w.state!=='new';
    const cards=['submitted','seen','approved','posted'].includes(w.state)?promptCards(w,false):
       (kind==='E'?details('Preview the investigation',promptCards(w,false)):'');
    page(taskTop(w)+outcome(w,code)+
      (w.request?panel(`<h2>Help requested</h2><p>Offer access help. If a clue changes the task, use a fresh example for independent evidence.</p>${field('reply','Reply to the learner')+button('reply','Send reply in the portal')}`):'')+
      posting(w)+drawn+
      (w.state==='submitted'&&kindIsItem(code)?panel('<h2>Read beside the rubric</h2><p>Choose a score beside each response. Leave a decision blank if you still need evidence. Save at the bottom.</p>'):'')+cards+invite(w)+
      (seen&&['open','revise'].includes(w.state)?panel('<p>Waiting for the learner. Unsubmitted drafts stay private.</p>'):'')+
      (kind==='Q'&&['submitted','open','revise'].includes(w.state)?details('Unfair or interrupted attempt',`<p>Use this only if the form cannot be scored fairly. Keep any valid score.</p>${field('access','Explain the access issue without private details')+button('hold','Exclude this attempt')}`):'')+
      review(w)+actions(button('skill','Record a skill')+link('home','Back to inbox')));
  }
  function skillView(skill='',initiative=false){
    const log=record.log.filter(x=>x.skill===skill);
    const history=log.map(o=>panel(`<h2>${h(o.observed)} · ${o.level==null?'Ungraded':levels[o.level]}</h2><p><b>${h(o.sample)}</b> · ${o.tool==='None'?'No tool':h(o.tool)+' chose the tool'}</p>
      <p class="ww-response">${h(o.evidence)}</p><p>Next · ${h(o.step)} ${o.due?tag(o.due):''}</p>`)).join('');
    const opts=[...new Set([...latest().filter(x=>x.level!=null).map(x=>x.skill),...skills])];
    page(lead(skill||'Record a skill',h(person.name),trail())+history+
      (staff()&&record.active?panel(
      (initiative?'<p>Teacher only. Did the learner start something you never assigned? Record only an academic action you observed. Silence tells you nothing. No points, private reflections or required follow-up.</p>':
      '<p>Give one changed example before a reminder. Separate recognizing, saying, finding and explaining. If there was no fair opportunity, leave it open. This record is separate from grades and visible to the learner.</p>')+
      (skill?`<input type="hidden" id="ww-skill" value="${h(skill)}">`:select('skill','One observable skill',opt('','Select or name one')+opts.map(s=>opt(s,s)).join(''))+
        field('custom','Or name another specific skill',1,100))+
      `<label>Date observed<input id="ww-date" type="date" value="${record.today}" max="${record.today}"></label>`+
      field('sample','New word, passage or example',1,180)+field('observation','First move, deciding clue and any help',2,800)+
      select('tool','Who chose the tool?',opt('','Choose')+['Student','Teacher','Together','None'].map(t=>opt(t,t)).join(''))+
      (initiative?'':select('level','What happened?',opt('','Choose a result')+opt('0','0 · Tried and missed the distinction')+opt('1','1 · Needed a decisive clue')+opt('2','2 · Independent, with reasons'))+
        check('fresh','Independent on a fresh sample, with usual access tools.')+check('changed','This was a different context from the first independent success.')+
        '<p>Level 3 requires another independent success in a changed context at least seven days later. Use the next meeting and days 7, 21 and 56 as reminders. After a miss, repair first. A recheck replaces a warm-up.</p>')+
      field('step',initiative?'Opportunity to leave open':'What to try next',1,240)+button('observe','Save observation',true)):''));
  }
  async function openTask(c){
    code=c;
    return staff()?teacherTask():studentTask();
  }
  function demo(){
    page(lead('Try a teacher decision','Fictional learner · Nothing here is saved or sent.',link('home','← Assessment inbox'))+
      panel(`<h2>Would a louder trumpet help?</h2><p>Mira has traced the two Greek words and checked a historical source. You are reading just her comparison.</p>
       <blockquote>“I would have heard both bugle calls perfectly, and still have gone to breakfast when the horses needed me. I didn’t know what either call meant. That makes me less sure volume is the problem. The calls don’t tell me exactly what Paul’s listeners heard.”</blockquote>
       <p>Does Mira use another field to test a reading and set a limit on what the comparison can prove?</p>
       ${actions([0,1,2].map(i=>button('trial',i+' / 2',false,`data-i="${i}"`)).join(''))}<div id="ww-trial" role="status"></div>`)+
       panel('<h2>Would you record mastery?</h2><p>Mira used a source supplied by the teacher. The comparison can earn full credit. Choosing an appropriate source independently is still unobserved. Next week, leave two usable records and see how she chooses.</p>')+
       standards());
  }
  async function act(el){
    const a=el.dataset.act.slice(3),i=el.dataset.i;
    if(['home','class','student','learner','task','skill','initiative','job','demo'].includes(a)){
      if(!await leave())return;
    }else await flush();
    if(a==='home')return home();
    if(a==='demo')return demo();
    if(a==='trial'){
      $('#ww-trial').textContent=(i==='2'?'Two points fit. ':'Look at what she ruled out. ')+
        'She used the bugle calls to test whether volume would solve the problem. She also named what that comparison cannot establish. In a real review, save your feedback first. Posting the complete mark requires a second decision.';
      return;
    }
    if(a==='student')return student(i);
    if(a==='class'){if(i!=null)course=chosen[i];return classroom();}
    if(a==='learner'){if(i!=null)person=info.students[i];return learner();}
    if(a==='job'){
      const j=jobs[i];course=chosen.find(c=>c.id===j.course);
      if(!course)throw Error('Reopen My classes to refresh course access.');
      info=await rpc('class',{course:course.id});person=info.students.find(p=>p.id===j.id);
      if(!person)throw Error('Refresh the inbox to check enrollment.');
      record=await rpc('read',params());
      if(j.action==='Revisit')return skillView(j.code);
      return openTask(j.code);
    }
    if(a==='task')return openTask(el.dataset.code);
    if(a==='skill'){const s=latest()[i]?.skill;return skillView(s,s==='Initiative');}
    if(a==='initiative')return skillView('Initiative',true);
    if(a==='observe'){
      const skill=val('custom')||val('skill'),last=latest().find(o=>o.skill===skill);
      if(skill!=='Initiative'&&!val('level'))throw Error('Choose what you observed, or leave the skill open.');
      if(!val('date')||!val('tool')||!skill||!val('sample')||!val('observation')||!val('step'))throw Error('Complete the evidence and next step.');
      const res=await rpc('observe',{...params(),skill,seq:last?.seq||0,date:val('date'),sample:val('sample'),step:val('step'),note:val('observation'),
        level:skill==='Initiative'?null:Number(val('level')),tool:val('tool'),fresh:checked('fresh'),changed:checked('changed')});
      teacherEdit=false;await learner();notice(res.level==null?'Ungraded observation saved.':levels[res.level]+(res.due?' · Revisit '+res.due:' · Return naturally'),true);return;
    }

    if(a==='reuse'){
      const source=val('reuse');
      if(!source)throw Error('Choose a class with forms.');
      if(!confirm('Use the same private quiz forms for '+course.name+' · '+course.term+'? The set will be fixed for this class.'))return;
      await api.mentor('reuseForms',{course:course.id,source});
      await classroom();notice('Quiz forms connected. No tasks released.',true);return;
    }
    if(['setup','bank','enable'].includes(a)){
      const args={course:course.id,confirm:true};
      if(a==='bank'){
        const f=$('#ww-bank').files[0];
        if(!f||f.size>100000)throw Error('Choose the private WWK teacher JSON file.');
        try{args.bank=JSON.parse(await f.text());}catch{throw Error('Choose the original teacher import file.');}
      }
      const msg={setup:'Set the five pilot weights, turn automatic zeros off and create 30 blank assignments for this empty course? This applies to the entire class.',bank:'Add the private quiz bank to this class? Use the original teacher file. Forms are fixed once imported.',enable:api.canMentor?.()?'Enable assessments? New learners will wait for your first reading decision in Mentoring. Existing work stays open.':'Open assessment tracking? No quiz will be shared or gradebook settings changed.'};
      if(!confirm(course.name+' · '+course.term+'\n'+msg[a]))return;
      await rpc(a,args);teacherEdit=false;await classroom();notice('Class updated.',true);return;
    }
    const w=current();
    if(a==='pause'){await learner();notice('Saved. Come back whenever you are ready.',true);return;}
    if(['start','submit','help'].includes(a)){
      const responses=values();
      if(a==='start'&&!responses[0].trim())throw Error('Write your first idea, even if you are unsure.');
      if(a==='submit'){
        if(responses.some(s=>!s.trim()))throw Error('Finish each part or ask for another way to show your work.');
        if(!confirm('Send this work to your teacher? Your answers will be locked for review.'))return;
      }
      const fields=all('.ww textarea');fields.forEach(x=>x.readOnly=true);
      try{const result=await task(a,{responses});w.version=result.version;pending=null;}
      finally{fields.forEach(x=>x.readOnly=false);}
      if(a==='submit')await learner();
      else{record=await rpc('read',params());studentTask();}
      notice({start:'Your first reading is safe. You can change your mind.',help:'Your request is in the teacher inbox.',submit:'Sent to your teacher.'}[a],true);return;
    }
    const args={note:val('note')};
    if(['release','replace'].includes(a)){
      args.form=val('form')||'A';args.note=val('invite');
      if(!confirm('Invite '+person.name+' to '+name(code)+(code[0]==='Q'?' · '+(a==='replace'?'Paper':args.form):'')+'?'))return;
    }
    if(a==='reply')args.note=val('reply');
    if(a==='hold'){args.note=val('access');if(!confirm('Exclude this sitting as invalid? No points will be deducted.'))return;}
    if(['reply','hold','return','review'].includes(a)&&args.note.length<3)throw Error('Give the learner a specific note.');
    if(a==='review'){
      const ratings=all('.ww select[id^="ww-rate"]').map(x=>x.value);
      if(ratings.some(x=>x===''))throw Error('Make each decision before saving. Leave absent work pending.');
      Object.assign(args,{ratings:ratings.map(Number),oral:checked('oral'),followed:checked('followed')});
      if(['open','revise'].includes(w.state)&&!args.oral)throw Error('Wait for the submission or confirm you saw the work offline.');
    }
    if(['file','post'].includes(a)){
      if(teacherEdit&&!confirm('Leave the unsaved note and use the last saved decision?'))return;
      args.score=w.score;args.confirm=true;
      if(!confirm(a==='file'?'Clear this reminder while leaving the official gradebook unchanged?':
        `Post ${w.score}/${points(code)} for ${person.name} · ${course.name} · ${name(code)}? Families may see the mark and receive normal grade updates.`))return;
    }
    await task(a,args);teacherEdit=false;record=await rpc('read',params());
    await teacherTask();
    notice(({post:'Posted to Teacher Gradebook.',file:'Reminder cleared. Gradebook unchanged.',review:code==='R'?'Reply saved.':'Review saved. No grade posted.',release:'Invitation is ready.',return:'Returned with your guidance.',reply:'Reply saved for the learner.',hold:'Left ungraded.'})[a]||'Saved.',true);
  }

  async function first(id){
    mine=await rpc('mine');
    const c=mine.find(x=>x.id===id);
    if(!c)throw Error('Return to Today to check this class.');
    course={id:c.course,name:c.name,term:c.term};person={id:c.id,name:'My work'};
    record=await rpc('read',params());
    return ['open','revise'].includes(record.work.R?.state)?openTask('R'):learner();
  }
  async function openFor(p,job){
    chosen=classes().filter(c=>!c.trial&&c.through>0);
    course=chosen.find(c=>c.id===p.course);
    if(!course)throw Error('Reopen My classes to refresh course access.');
    info=await rpc('class',{course:course.id});person=info.students.find(x=>x.id===p.id);
    if(!person)throw Error('Refresh Mentoring to check enrollment.');
    if(!job)return learner();
    record=await rpc('read',params());
    if(job.action==='Revisit')return skillView(job.code,job.code==='Initiative');
    return openTask(job.code);
  }
  return {act,home,launch,badge,leave,dirty,first,openFor};
};
