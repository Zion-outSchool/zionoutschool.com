
/* A conversation belongs to one enrollment. WWK remains the owner of all assessment evidence. */
window.createMentoring=({api,h,btn,heading,render,notice,home,staff,checks,loadStudent,openClass})=>{
  const enabled=()=>!!api.canMentor?.();
  const $=id=>document.getElementById('mt-'+id);
  const value=id=>$(id)?.value.trim()||'';
  const action=(a,label,cls='secondary',attrs='')=>btn('mt-'+a,label,cls,attrs);
  const option=(v,label,selected)=>`<option value="${h(v)}" ${selected===v?'selected':''}>${h(label)}</option>`;
  const row=s=>`<div class="mt-actions">${s}</div>`;
  const panel=(s,style='')=>`<section class="mt-panel ${style}">${s}</section>`;
  const tag=s=>`<span class="mt-label">${h(s)}</span>`;
  const field=(id,label,max,rows=2,initial='')=>`<label>${label}<textarea id="mt-${id}" rows="${rows}" dir="auto" maxlength="${max}">${h(initial)}</textarea></label>`;
  const asks={help:'I need help',show:'I want to show you something',interest:'I want to go deeper'};
  const aims={support:'Offer support',encourage:'Recognize growth',extend:'Try a new application',independence:'Give more responsibility',explore:'Pursue a question'};
  const levels=['Needs another example','With a hint','Independent','Transferred after a delay'];
  const fmt=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):'';
  let data,lib,selected,filter='all',group='',changed=false;
  function reset(){data=lib=selected=null;filter='all';group='';changed=false;}
  function dirty(){return !!$('edit')&&changed||!!value('question');}
  function display(body){
    changed=false;
    render('mt-board',`<div class="mt">${body}</div>`);
    for(const event of ['input','change'])$('edit')?.addEventListener(event,()=>{changed=true;});
  }
  function launch(){
    if(!enabled())return '';
    return `<div class="mt mt-launch"><div><strong>Mentoring</strong>
      <p id="mt-count" role="status">Student requests, evidence and follow-ups across your classes</p></div>
      ${row(action('board','Open Mentoring','primary')+action('library','Study library'))}</div>`;
  }
  async function count(){
    const target=$('count');
    if(!target||!enabled()||!staff())return;
    try{
      const {requests,due}=await api.mentor('status');
      if($('count')===target)target.textContent=`${requests} student request${requests===1?'':'s'} · ${due} follow-up${due===1?'':'s'} due`;
    }catch{if($('count')===target)target.textContent='Open Mentoring to check for new requests.';}
  }
  // Today uses the same course identity as the assessment and the class card.
  function lead(lesson){
    if(!enabled())return '';
    const cs=home().classes;
    const c=cs.find(x=>['open','revise'].includes(x.entry))||(!lesson&&(cs.find(x=>x.study&&x.active)||cs.find(x=>x.entry==='decide')));
    if(!c)return '';
    const reading=['open','revise'].includes(c.entry),guide=c.study;
    const title=guide?guide.title:reading?'What do you notice on your own?':'Your teacher is choosing where to begin.';
    const detail=guide?guide.opening:reading?'Try this ungraded reading before the lesson. Bring what you notice and what you wonder.':'Your first step will appear here. You can still explore your other classes.';
    return `<section class="hub-next" aria-labelledby="hub-next-title"><div class="hub-section-label">${guide?'GUIDED STUDY':'WORDS WORTH KEEPING'}</div>
      <div><p class="hub-course-label">${h(c.name)} · ${h(c.term)}</p><h2 id="hub-next-title">${h(title)}</h2><p>${h(detail)}</p></div>
      <div class="hub-next-footer">${btn(reading?'mt-first':'course',reading?c.entry==='revise'?'Return to first reading':'Open first reading':guide?'Open study':'View class','primary',`data-i="${cs.indexOf(c)}"`)}</div></section>`;
  }
  const steps=()=>!enabled()?'':home().classes.map((c,i)=>c.active&&c.coach?.step?
    `<div class="mt mt-message"><div>${tag('From your teacher · '+c.name)}<p>${h(c.coach.step)}</p></div>${btn('course','View class','link',`data-i="${i}"`)}</div>`:'').join('');
  function study(g){
    return panel(`${tag('Guided study')}<h2>${h(g.title)}</h2><p class="mt-quote">${h(g.opening)}</p>
      <p class="mt-copy">${h(g.directions)}</p><strong>Bring to your teacher</strong><p>${h(g.evidence)}</p>
      ${/^https:\/\/classroom\.google\.com\/\S+$/.test(g.link)?`<a href="${h(g.link)}" target="_blank" rel="noopener noreferrer">Open assignment in Google Classroom ↗</a>`:''}`);
  }
  function course(c){
    if(!enabled())return '';
    const i=home().classes.indexOf(c),q=c.coach;
    const intro=c.entry==='decide'?panel('<h2>Before you begin</h2><p>Your teacher is choosing your starting point.</p>'):
      c.entry?panel(`<h2>First reading</h2><p>Try this on your own before the lesson. This reading is ungraded.</p>${row(action('first',c.entry==='revise'?'Return to first reading':'Open first reading','primary',`data-i="${i}"`))}`):'';
    return `<div class="mt">${intro}${c.study?study(c.study):''}${c.active?panel(`
      ${q?.step?`${tag('From your teacher')}<p class="mt-copy">${h(q.step)}</p>`:''}
      <details><summary>${q?.request?'You asked · '+h(asks[q.request]):'Talk with my teacher'}</summary>
        ${q?.request?`<p class="mt-copy">${h(q.question)}</p><p>Your teacher can see this request in Mentoring. You can also talk in person.</p>`:
          `<p>What have you tried? What makes you think you’re ready? What question would you like to follow?</p>
          ${field('question','A question or example for your teacher · Optional',240)}
          <p>Choose a request to share it and any words you wrote here. Your notebook stays private.</p>
          ${row(Object.entries(asks).map(([k,label])=>action('ask',label,'secondary',`data-i="${i}" data-reason="${k}"`)).join(''))}`}</details>`,'mt-soft'):''}</div>`;
  }
  const jobs=p=>data.jobs.filter(j=>j.id===p.id&&j.course===p.course&&j.action!=='Invite first reading');
  const overdue=p=>p.due&&p.due<=data.today;
  const promising=p=>p.skills.find(s=>s.level>=2||s.skill==='Initiative');
  const opportunity=p=>p.request==='interest'||p.request==='show'||!!promising(p);
  function reasons(p){
    const list=[];
    if(p.request)list.push('“'+asks[p.request]+'”');
    if(overdue(p))list.push('Follow up · '+fmt(p.due));
    if(p.entry==='decide')list.push('Choose first step');
    if(p.part)list.push('Review Part '+p.part);
    for(const j of jobs(p))list.push(jobName(j));
    return list;
  }
  const jobName=j=>j.action+' · '+(j.code==='R'?'First reading':j.code);
  function why(p){
    const r=reasons(p),s=promising(p);
    if(r.length)return r[0]+(r.length>1?`  +${r.length-1}`:'');
    if(p.due)return 'Check back · '+fmt(p.due);
    if(s)return s.level==null?s.skill:levels[s.level]+' · '+s.skill;
    if(p.entry)return 'First reading invited';
    return p.guide||'Open conversation';
  }
  function rank(p){
    if(p.request==='help'||jobs(p).some(j=>j.action==='Help'))return 0;
    if(p.request||overdue(p))return 1;
    if(reasons(p).length)return 2;
    return opportunity(p)?3:4;
  }
  async function board(id){
    data=await api.mentor('board');
    if(id&&data.roster.some(p=>p.id===id))return detail(id);
    list();
  }
  function list(){
    const classes=new Map(data.roster.map(p=>[p.course,p.className+' · '+p.term]));
    if(!classes.has(group))group='';
    const people=data.roster.filter(p=>!group||p.course===group);
    const tabs={all:['Everyone',people],now:['Needs a response',people.filter(p=>reasons(p).length)],
      open:['Follow-ups',people.filter(p=>p.due)],grow:['Questions & growth',people.filter(opportunity)]};
    const shown=tabs[filter][1].slice().sort((a,b)=>rank(a)-rank(b)||(a.asked||a.due||'z').localeCompare(b.asked||b.due||'z'));
    display(heading('Teaching · '+fmt(data.today),'Mentoring','Who needs a conversation? Who might be ready to take the lead?')+
      `<div class="mt-toolbar"><label>Class<select id="mt-group">${option('','All my classes',group)+[...classes].map(([id,v])=>option(id,v,group)).join('')}</select></label>
      ${row(action('board','Refresh','link')+action('library','Study library')+btn('teaching','My classes','link'))}</div>
      <div class="mt-filters">${Object.entries(tabs).map(([k,[title,items]])=>action('filter',`${title} <b>${items.length}</b>`,'mt-tab',`data-filter="${k}" aria-pressed="${k===filter}"`)).join('')}</div>
      <p class="mt-hint">${filter==='grow'?'Requests to share or explore, observations of initiative, and independent work. Decide with the student what deserves a closer look.':
        'One entry per class enrollment. Requests for help come first. Only the teacher decides when to change the pace.'}</p>
      <div class="mt-list">${shown.map(p=>action('detail',`<span><strong>${h(p.name)}</strong><small>${h(p.className)} · ${h(p.term)}</small></span>
        <span class="mt-reason">${h(why(p))}</span><span aria-hidden="true">→</span>`,'mt-person',`data-id="${h(p.id)}" data-urgent="${rank(p)===0}"`)).join('')||
        panel(data.roster.length?'There are no entries in this view.':'Use My classes to create a class and add students.')}</div>`);
    $('group').onchange=()=>{group=value('group');list();$('group').focus();};
  }
  function evidence(p){
    const tasks=jobs(p);
    return panel(`${tag('Class evidence')}<h2>What have you seen?</h2>
      ${p.request?`<div class="mt-signal"><strong>“${h(asks[p.request])}”</strong><p class="mt-copy" dir="auto">${h(p.question)}</p><p>Asked ${fmt(p.asked)}</p>
        ${row(action('resolve','We talked in person','link'))}</div>`:''}
      ${p.entry==='decide'?`<div class="mt-signal"><strong>Choose a starting point</strong>
        <p>New lessons wait here. Invite an ungraded reading before modeling, or begin directly if you already know where to start.</p>
        ${row(action('invite','Invite first reading','primary')+action('direct','Start lessons directly'))}</div>`:
        p.entry?'<p>First reading is with the student.</p>':''}
      ${p.guide?`<p>Current study · ${h(p.guide)}</p>`:''}
      ${row((p.part?action('part','Review Part '+p.part):'')+tasks.map((j,i)=>action('task',h(jobName(j)),'secondary',`data-i="${i}"`)).join(''))}
      ${p.skills.map(s=>`<details><summary>${h(s.skill)} · ${h(levels[s.level]||'Ungraded')}</summary>
        <p>${fmt(s.observed)} · ${h(s.sample)} · ${h(s.tool)}</p><p class="mt-copy">${h(s.evidence)}</p>
        <p><strong>Try next${s.due?' · '+fmt(s.due):''}</strong> ${h(s.step)}</p></details>`).join('')||
        '<p>Ask the student to choose something to show you. What did they try on their own? Where did they need help?</p>'}
      ${row((p.wwk?action('record','WWK work & evidence','link'):'')+(p.through?action('pace','Review pace','link'):''))}`);
  }
  function detail(id){
    selected=data.roster.find(p=>p.id===id);
    const p=selected;
    const current=p.step?panel(`${tag('Current follow-up · '+fmt(p.due))}<h2>${h(aims[p.intent])}</h2>
      <strong>Staff observation</strong><p class="mt-copy">${h(p.observed)}</p><strong>Shared with ${h(p.name)}</strong><p class="mt-copy">${h(p.step)}</p>
      ${row(action('close','Close follow-up','link'))}`,'mt-soft'):'';
    const editor=panel(`<div id="mt-edit" class="mt-fields"><h2>${p.step?'Update the next step':'Agree on a next step'}</h2>
      <p>Ask what the student wants to try next and how they will know it worked.</p>
      <label>Purpose<select id="mt-intent">${option('','Choose together')+Object.entries(aims).map(([k,v])=>option(k,v,p.intent)).join('')}</select></label>
      ${field('observed','What did you observe? · Staff only',300,3,p.observed||'')}
      <small>Describe a specific example. Only staff who manage this class can see this note.</small>
      ${field('step','Next step · Visible to '+h(p.name),240,3,p.step||'')}
      <small>Only this message appears in Today and the course.</small>
      <label>Check back · Staff only<input type="date" min="${h(data.today)}" id="mt-due" value="${h(p.due||'')}"></label>
      ${row(action('plan',p.step?'Replace shared step':'Share next step','primary'))}
      <small>${p.request?'Sharing responds to this request. ':''}Grades and lesson access stay as they are.</small></div>`);
    display(action('board','← Mentoring','link')+heading(p.className+' · '+p.term,p.name)+
      `<div class="mt-cols"><div>${current}${evidence(p)}</div>${editor}</div>`);
  }
  async function library(id){
    lib=await api.mentor('library');
    const classes=lib.courses.filter(c=>!c.program);
    display(action('board','← Mentoring','link')+heading('Teaching','Study library','Write one study, then use it in several classes. Each class can have its own Google Classroom link.')+
      `<div class="mt-cols">${panel(`<h2>Use a study</h2><p>Choose a roster-only class. Words Worth Keeping has its own release controls in My classes.</p>
        <div class="mt-fields"><label>Class<select id="mt-class">${option('','Choose a class')+classes.map(c=>option(c.id,c.name+' · '+c.term+(c.title?' · '+c.title:''))).join('')}</select></label>
        <p id="mt-current" role="status"></p><label>Saved study<select id="mt-guide">${option('','Choose a study')+lib.guides.map(g=>option(g.id,g.title,id)).join('')}</select></label>
        <label>Google Classroom assignment · Optional<input type="url" id="mt-url" maxlength="512" placeholder="https://classroom.google.com/"></label>
        ${row(action('attach','Assign to class','primary')+action('remove','Remove current study','link','id="mt-remove" hidden'))}
        <small>One current study per class. Students bring work to you in person or through Classroom.</small>
        <div id="mt-preview"></div></div>`)}
      ${panel(`<div class="mt-fields" id="mt-edit"><h2>Write a study</h2>
        <label>Study title<input id="mt-title" maxlength="100"></label>
        ${field('opening','What will students encounter first?',360)}
        ${field('directions','What should they do? Where can they choose?',3000,5)}
        ${field('evidence','What could they bring to show their thinking?',360)}
        <small>Keep student details out of the library. A saved study is fixed. Give a revision its own title.</small>
        ${row(action('create','Save to library','primary'))}</div>`)}</div>`);
    $('class').onchange=()=>{
      const c=classes.find(c=>c.id===value('class'));
      $('current').textContent=c?.title?'Current study · '+c.title:'';
      $('remove').hidden=!c?.guide;
      $('url').value=c?.link||'';
    };
    $('guide').onchange=()=>{
      const g=lib.guides.find(g=>g.id===value('guide'));
      $('preview').innerHTML=g?study(g):'';
    };
    $('guide').onchange();
  }
  async function act(el){
    if(!enabled())return;
    const a=el.dataset.act.slice(3),i=el.dataset.i;
    if(!staff()){
      const c=home().classes[i];
      if(!c?.active)return;
      if(a==='first')return checks.first(c.id);
      if(a==='ask'){
        const reason=el.dataset.reason,question=value('question');
        if(!confirm('Show “'+asks[reason]+'” to your teacher in '+c.name+'?'+(question?'\n\n'+question:'')))return;
        await api.mentor('ask',{enrollment:c.id,version:c.coach?.version||0,reason,question});
        await loadStudent('course');notice('Your teacher can see your request in Mentoring.',true);
      }
      return;
    }
    if(a==='board')return board();
    if(a==='detail')return detail(el.dataset.id);
    if(a==='filter'){
      filter=el.dataset.filter;list();
      document.querySelector('.mt-tab[aria-pressed="true"]')?.focus();return;
    }
    if(a==='library')return library();
    if(a==='create'){
      const draft=Object.fromEntries(['title','opening','directions','evidence'].map(k=>[k,value(k)]));
      if(Object.values(draft).some(s=>!s))throw Error('Complete all four fields before saving the study.');
      const id=await api.mentor('createGuide',draft);
      changed=false;await library(id);notice('Saved. Choose a class to make this study available.',true);return;
    }
    if(a==='attach'||a==='remove'){
      const target=lib.courses.find(c=>c.id===value('class'));
      const guide=lib.guides.find(g=>g.id===value('guide'));
      if(!target||target.program||(!guide&&a==='attach'))throw Error('Choose a class and a saved study.');
      const label=a==='remove'?'Remove '+target.title:'Share '+guide.title+(target.title?' in place of '+target.title:'');
      if(!confirm(label+(a==='remove'?' from ':' with ')+target.name+' · '+target.term+'?'))return;
      await api.mentor('attach',{course:target.id,version:target.version,guide:a==='remove'?null:guide.id,link:a==='remove'?'':value('url')});
      await library(guide?.id);notice(a==='remove'?'Study removed from this class.':'Study available in '+target.name+'.',true);return;
    }
    const p=selected;
    if(!p)return;
    if(a==='task'||a==='record'||a==='invite')return checks.openFor(p,a==='task'?jobs(p)[i]:a==='invite'?{code:'R'}:null);
    if(a==='part'||a==='pace')return openClass(p,a);
    const identity={enrollment:p.id,version:p.version};
    if(a==='direct'){
      if(!confirm('Let '+p.name+' start lessons in '+p.className+' without a first reading?'))return;
      await api.mentor('direct',identity);
      await board(p.id);notice('Lessons are open at the assigned pace.',true);return;
    }
    if(a==='resolve'){
      if(!confirm('Clear this request and its message after speaking with '+p.name+'? Any follow-up stays in place.'))return;
      await api.mentor('resolve',identity);
      await board(p.id);notice('Request closed.',true);return;
    }
    if(a==='close'){
      if(!confirm('Clear this staff observation, reminder and shared step for '+p.name+'? Any new request stays open.'))return;
      await api.mentor('close',identity);
      await board(p.id);notice('Follow-up closed.',true);return;
    }
    if(a==='plan'){
      const draft={...identity,intent:value('intent'),observed:value('observed'),step:value('step'),due:value('due')};
      if(!draft.intent||!draft.observed||!draft.step||!draft.due||draft.due<data.today)throw Error('Choose a purpose, add evidence and a step, then select today or a later date.');
      if(!confirm('Share only the following step with '+p.name+' in '+p.className+'?'+(p.step?' This replaces the current follow-up.':'')+'\n\n'+draft.step))return;
      await api.mentor('plan',draft);
      changed=false;await board(p.id);notice('Next step shared. Follow-up saved for '+fmt(draft.due)+'.',true);
    }
  }
  return {enabled,launch,count,lead,steps,course,act,dirty,reset};
};
