// Optional student notebook. Keep one account snapshot in memory, never in browser storage.
window.createStudyPlan=options=>{
  'use strict';
  const {api,html,btn,icon,heading,back,render,notice,home,next,priority,redraw}=options;
  let book=null, dialog=null, changed=false, sending=false;
  const times={start:'At the start of study',break:'At my next break',later:'Later in the day'};
  const choices={met:'I reached my goal',continue:'I need more time',change:'I’ll try another approach',pause:'I’m setting this aside'};
  const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const available=()=>api.canPlan?.()===true;
  const findQuestion=id=>book.questions.find(q=>q.id===id);
  const message='Your notebook couldn’t open. You can still use your lessons.';
  const privateLine='Your plan and questions stay out of teacher reports and grades.';
  const link=(act,text,id='',cls='link')=>btn('plan-'+act,text,cls,id?`data-q="${html(id)}"`:'');
  const lines=s=>`<span class="plan-text" dir="auto">${html(s)}</span>`;
  const menu=(values,pick)=>Object.entries(values).map(([k,v])=>
    `<option value="${html(k)}" ${k===pick?'selected':''}>${html(v)}</option>`).join('');
  async function load(){
    book=null;
    if(!available())return;
    try{book=await api.studyPlan('read');}catch{/* A missing notebook must never hide schoolwork. */}
  }
  function close(){
    dialog?.close();
    dialog?.remove();
    dialog=null;changed=false;
  }
  function reset(){book=null;close();}
  // Check current enrollment and lesson order before rendering any link.
  function locate(source){
    if(!source)return;
    const i=home().classes.findIndex(c=>c.id===source.enrollment),c=home().classes[i];
    const l=c?.lessons.find(item=>item.number===source.number);
    if(l&&(l.state!=='new'||next(c)===l))return {c,l,i};
  }
  const partLabel=(c,l)=>`${c.name} · ${c.term} · Part ${l.number}`;
  function lessonLink(source){
    if(!source)return '';
    const ref=locate(source);
    if(!ref)return '<p class="plan-muted">That lesson is currently unavailable.</p>';
    const {c,l,i}=ref;
    return btn('open',`${icon('book',16)}<span>${html(partLabel(c,l))} →</span>`,'link plan-part',
      `data-i="${i}" data-n="${l.number}" aria-label="Open ${html(partLabel(c,l))} · ${html(l.title)}"`);
  }
  function focusCard(compact=false){
    const f=book.focus,q=f&&findQuestion(f.question);
    return `<div class="plan-focus">
      <div class="plan-row"><span class="plan-label">${icon('feather',18)} My study plan</span>${f?link('build','Edit plan'):''}</div>
      ${f?`<h2>${lines(f.goal)}</h2>
        ${q?`<p class="plan-from">${lines(q.text)}</p>`:''}
        <p class="plan-when">${times[f.when]} · Set ${date(f.date)}</p><p>${lines(f.step)}</p>
        ${lessonLink(q?.source||f.source)}`:
        `<h2>${book.recent.length?'What’s worth trying next?':'What would you like to understand?'}</h2>
        <p>Choose one goal for your lesson or follow a question of your own.</p>`}
      <div class="plan-actions">${f?link('look','Look back','','secondary'):link('build','Make a plan','','secondary')}
      ${compact?link('view','My notebook →'):''}</div>
      ${compact&&!f&&book.questions.length?`<div class="plan-seed"><span>From my notebook</span><p>${lines(book.questions[0].text)}</p>${link('build','Explore this question',book.questions[0].id)}</div>`:''}
    </div>`;
  }
  function today(){
    if(!available())return '';
    return `<aside class="plan-today" aria-label="My study plan">${book?focusCard(true):
      `<h2>My notebook</h2><p>${message}</p>${link('view','Try again')}`}</aside>`;
  }

  function reader(enrollment,number){
    const f=book?.focus;
    if(!available()||!f)return '';
    const source=f.source||findQuestion(f.question)?.source;
    if(source?.enrollment!==enrollment||source.number!==number)return '';
    return `<details class="plan-reminder"><summary>My plan for this lesson</summary>
      <strong>${lines(f.goal)}</strong><p>${lines(f.step)}</p>${link('look','Look back')}</details>`;
  }
  function council(q){
    // Share the screen in person. No other entries or personal notes in this view.
    dialog=document.createElement('dialog');
    dialog.className='plan-council';
    dialog.setAttribute('aria-labelledby','council-question');
    dialog.innerHTML=`<div><span class="plan-label">${icon('feather',18)} A question for my council</span>
      <h2 id="council-question">${lines(q.text)}</h2>
      <p>What have I tried so far? Where could I use another perspective?</p>
      <button type="button" class="secondary">Back to my notebook</button></div>`;
    dialog.querySelector('button').addEventListener('click',close);
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    document.body.append(dialog);dialog.showModal();
  }
  function questionCard(q){
    const active=book.focus?.question===q.id;
    return `<article class="plan-question"><div class="plan-row"><span class="plan-muted">${date(q.date)}</span>${active?'<strong>In my plan</strong>':''}</div>
      <h3>${lines(q.text)}</h3>${lessonLink(q.source)}
      <div class="plan-actions">${link('council','Bring to council',q.id)}${!book.focus?link('build','Make a plan',q.id):''}${link('edit','Edit',q.id)}
      ${active?'':link('remove','Remove',q.id,'link plan-remove')}</div></article>`;
  }
  function recent(){
    if(!book.recent.length)return '';
    return `<section class="plan-recent"><div class="plan-row"><h2>Looking back</h2>${link('clear','Clear history')}</div>
      <p class="plan-muted">Your last five check-ins stay here. What helped you make progress?</p>
      ${book.recent.map(item=>`<article><span class="plan-muted">${date(item.date)} · ${choices[item.decision]}</span>
        <h3>${lines(item.goal)}</h3><p>My step · ${lines(item.step)}</p>
        ${item.note?`<p class="plan-from">${lines(item.note)}</p>`:''}</article>`).join('')}</section>`;
  }
  function display(){
    render('notebook',back('today','Today')+heading('My study','My notebook',privateLine)+
      (book?`<div class="plan-grid"><div>${focusCard()}${recent()}</div>
        <section class="plan-questions"><div class="plan-row"><h2>Questions worth keeping</h2></div>
        <p class="plan-muted">${book.questions.length} of 20 saved</p>
        ${book.questions.length?'<p class="plan-muted">Bring to council shows just one question on this screen. Nothing is sent.</p>':''}
        <div class="plan-actions">${book.questions.length<20?link('ask','Keep a question','','secondary'):'<p>Make room by removing a question after saving a copy.</p>'}
        ${book.questions.length?link('download','Download questions'):''}</div>
        ${book.questions.map(questionCard).join('')||'<p class="plan-empty">Something catch your attention? Jot it down here, or choose “Keep a question” inside a lesson. Come back to it when you’re ready.</p>'}</section></div>`:
      `<p>${message}</p>${link('view','Try again')}`));
  }
  function download(){
    const content=book.questions.map(q=>{
      const ref=locate(q.source);
      return `${date(q.date)}${ref?' · '+partLabel(ref.c,ref.l):''}\n${q.text}`;
    }).join('\n\n');
    const a=document.createElement('a');
    a.download='My-questions.txt';
    a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function cancel(){
    if(!sending&&(!changed||confirm('Discard your unsaved changes?')))close();
  }

  function show(op,title,body,save,extra={}){
    dialog=document.createElement('dialog');
    dialog.className='plan-sheet';
    dialog.setAttribute('aria-labelledby','plan-title');
    dialog.innerHTML=`<form id="plan-form" autocomplete="off">
      <span class="plan-label">${icon('feather',18)} My notebook</span>
      <h2 id="plan-title">${title}</h2>${body}
      <p class="plan-muted">${privateLine}</p><p role="alert" hidden></p>
      <div class="plan-actions"><button type="submit" class="primary">${save}</button>
      <button type="button" class="link" data-cancel>Cancel</button></div></form>`;
    dialog.querySelector('[data-cancel]').addEventListener('click',cancel);
    dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
    dialog.addEventListener('input',()=>{changed=true;});
    dialog.addEventListener('change',e=>{
      changed=true;
      if(e.target.name==='decision'){
        const input=dialog.querySelector('[name=step]');
        input.disabled=input.closest('label').hidden=e.target.value!=='change';
      }
    });
    // Course controls and sign-in never handle notebook submissions.
    const version=book.version;
    dialog.addEventListener('submit',e=>{
      e.preventDefault();e.stopPropagation();
      if(!sending)saveForm(e.target,op,version,extra);
    });
    document.body.append(dialog);
    for(const select of dialog.querySelectorAll('select')){
      const selected=select.querySelector('option[selected]');
      if(selected)select.value=selected.value;
    }
    dialog.showModal();
  }
  function build(id){
    const f=book.focus;
    const targets={own:'A goal of my own'};
    let selected='own';
    const add=(c,l)=>{
      const key=`part/${c.id}/${l.number}`;
      targets[key]=`${partLabel(c,l)} · ${l.title}`;
      return key;
    };
    const courses=home().classes.filter(next).sort((a,b)=>priority(a)-priority(b));
    const parts=courses.map(c=>add(c,next(c)));
    for(const q of book.questions)targets['question/'+q.id]=q.text;
    const ref=locate(f?.source);
    if(id||f?.question)selected='question/'+(id||f.question);
    else if(ref)selected=add(ref.c,ref.l);
    else if(!f&&parts.length)selected=parts[0];
    show('set',f?'Edit my plan':'Make a plan',`
      <label>What will I work on?<select name="target">${menu(targets,selected)}</select></label>
      ${f?.source&&!ref?'<p class="plan-muted">Your original lesson is unavailable. Choose another focus or save this as a goal of your own.</p>':''}
      <label>What do I want to be able to do?<textarea name="goal" required autofocus maxlength="180" rows="2" dir="auto">${html(f?.goal)}</textarea></label>
      <label>What’s one thing I can try?<textarea name="step" required maxlength="180" rows="2" dir="auto">${html(f?.step)}</textarea></label>
      <label>When will I start?<select name="when">${menu(times,f?.when||'start')}</select></label>`,
      'Save my plan');
  }
  function look(){
    const f=book.focus;
    show('reflect','How did it go?',`<div class="plan-summary"><strong>${lines(f.goal)}</strong><p>My step · ${lines(f.step)}</p></div>
      <label>What could I show my teacher now? What’s still unclear? <span class="plan-muted">(optional)</span>
      <textarea name="note" maxlength="240" rows="3" dir="auto"></textarea></label>
      <label>What next?<select name="decision" required>${menu({'':'Choose one',...choices},'')}</select></label>
      <label hidden>What will I try instead?<textarea name="step" disabled required maxlength="180" rows="2" dir="auto"></textarea></label>
      <p class="plan-muted">Reaching your goal or setting it aside makes room for a new plan. Your five latest check-ins stay in your notebook.</p>`,
      'Save check-in');
  }
  async function act(el,source){
    if(!available())return;
    const {act,q:id}=el.dataset;
    if(!book||source&&act==='plan-ask')await load();
    if(!book)throw Error(message);
    if(act==='plan-build')return build(id);
    if(act==='plan-look'){
      if(!book.focus)throw Error('Your plan has changed. Open Today for your latest plan.');
      return look();
    }
    if(act==='plan-download')return download();
    if(act==='plan-clear')return show('clearRecent','Clear recent check-ins?',
      '<p>This removes your recent check-ins. Your current plan and saved questions will stay.</p>','Clear check-ins');
    const q=findQuestion(id);
    if(act==='plan-council'&&q)return council(q);
    if(act==='plan-remove'&&q)return show('remove','Remove this question?',
      `<p>${lines(q.text)}</p><p>This removes it from your notebook.</p>`,'Remove question',{question:id});
    if(act==='plan-ask'||(act==='plan-edit'&&q)){
      if(!q&&book.questions.length>=20)throw Error('Your notebook has 20 questions. Open My notebook from Today to download a copy and make room.');
      const ref=locate(q?.source||source);
      show(q?'edit':'ask',q?'Edit my question':'Keep a question',`
        ${ref?`<p class="plan-muted">${html(partLabel(ref.c,ref.l))} · ${html(ref.l.title)}</p>`:''}
        <label>What do you want to come back to? <span class="plan-muted">(up to 240 characters)</span><textarea required autofocus maxlength="240" rows="4" name="text" dir="auto">${html(q?.text)}</textarea></label>`,
        'Save question',q?{question:q.id}:source);
    }
  }
  async function saveForm(form,op,version,extra){
    const args={...extra,version};
    for(const input of form.querySelectorAll('textarea,select')){
      if(input.disabled)continue;
      if(input.name==='target'){
        const [type,id,n]=input.value.split('/');
        if(type==='part'){args.enrollment=id;args.number=Number(n);}
        if(type==='question')args.question=id;
      }else args[input.name]=input.value.trim();
    }
    const alert=form.querySelector('[role=alert]');
    alert.hidden=true;sending=true;
    const controls=Array.from(form.querySelectorAll('button,select,textarea')).filter(x=>!x.disabled);
    controls.forEach(x=>x.disabled=true);
    try{
      book=await api.studyPlan(op,args);
    }catch(error){
      alert.hidden=false;alert.textContent=error.message;
      controls.forEach(x=>x.disabled=false);
      alert.scrollIntoView?.({block:'nearest'});
      return;
    }finally{sending=false;}
    close();
    redraw();
    notice(({set:'Plan saved.',reflect:'Check-in saved.',ask:'Question saved in My notebook.',edit:'Question updated.',
      remove:'Question removed.',clearRecent:'Check-ins cleared.'})[op],true,true);
  }
  return {available,load,reset,today,display,reader,act,pending:()=>changed||sending};
};
