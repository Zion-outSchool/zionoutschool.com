// Shared by the Student Portal and Gradebook. The server decides who and what is available.
window.zionEnrollment=({rpc,after,canOpen=()=>true})=>{
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button=(key,text,accent=false)=>`<button type="button" data-roster-action="${esc(key)}" class="${accent?'er-primary':'er-light'}">${esc(text)}</button>`;
  const option=(v,text,sel=false)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(text)}</option>`;
  const login={active:'Sign-in active',pending:'Invitation pending',none:'No invitation',paused:'Sign-in paused'};
  const title=c=>[c.name,c.term,c.teacherName].filter(Boolean).join(' · ');
  const availability=(c,n=c.through)=>n?'Words Worth Keeping through Part '+n:c.linked?'Words Worth Keeping paused':c.studyTitle?'Guided study · '+c.studyTitle:'Roster only · no portal lessons open';
  const member=(c,id)=>c.roster.find(r=>r.student===id);
  const valid=p=>/^(K|[1-9]|1[0-2])$/.test(p.grade);
  const grade=p=>valid(p)?'Grade '+p.grade:'Check grade';
  const details=p=>grade(p)+' · '+login[p.login];
  const modal=document.createElement('dialog');
  modal.className='er-dialog';
  modal.setAttribute('aria-labelledby','er-heading');
  const el=s=>modal.querySelector(s);
  let data,mode,courseId,personId,chosen,shown,plan,returnAction,busy=false,origin;
  const findClass=id=>data.courses.find(c=>c.id===id);
  const person=id=>data.students.find(p=>p.id===id);
  const label=p=>p.name+(data.students.some(q=>q.id!==p.id&&q.name===p.name&&q.grade===p.grade)?' · ID …'+p.id.slice(-6):'');
  async function call(op,args={}){
    const result=await rpc(op,args);
    if(result.error){
      const e=result.error;
      if(['22023','23505','40001','42501'].includes(e.code)&&!/^permission denied/.test(e.message))throw Error(e.message);
      throw Error('Could not check the roster. Reopen it to verify any changes before trying again.');
    }
    return result.data;
  }
  function frame(heading,body,foot=''){
    modal.innerHTML=`<div class="er-head"><div><small>ZION outSchool · Enrollment</small>
      <h2 id="er-heading" tabindex="-1">${esc(heading)}</h2></div>${button('close','Close')}</div>
      <div class="er-body">${body}</div><div class="er-foot"><p class="er-error" role="alert" hidden></p>${foot}</div>`;
    if(modal.open)el('h2').focus();
  }
  function error(message){
    const p=el('.er-error');
    if(!p)return;
    p.hidden=false;p.textContent=message;
  }
  function toolbar(){
    return `<div class="er-launch"><button type="button" data-enroll="class">Add students</button>
      <button type="button" data-enroll="new">New class</button>
      <button type="button" data-enroll="requests">Enrollment requests</button></div>`;
  }
  function studentLink(id){
    return `<small data-memberships="${esc(id)}"></small><button type="button" class="er-assign" data-enroll="student" data-pupil="${esc(id)}">Assign courses</button>`;
  }
  function badge(n){
    for(const b of document.querySelectorAll('[data-enroll="requests"]')){
      b.textContent='Enrollment requests'+(n?' ('+n+')':'');
      b.classList.toggle('er-pending',n>0);
    }
  }
  function paint(view){
    badge(view.requests.length);
    for(const s of document.querySelectorAll('[data-memberships]')){
      const list=view.courses.filter(c=>member(c,s.dataset.memberships));
      s.textContent=list.map(c=>c.name+' · '+c.term).join(' / ')||'No classes assigned';
    }
  }
  async function refresh(){
    try{
      if(document.querySelector('[data-memberships]'))paint(await call('list'));
      else badge(await call('count'));
    }catch{
      // Keep sign-in and grade entry available during a temporary enrollment outage.
      for(const b of document.querySelectorAll('[data-enroll="requests"]'))b.textContent='Check enrollment requests';
    }
  }
  async function open(which='class',course='',student=''){
    if(busy||modal.open||!canOpen())return;
    origin=which;
    if(!modal.isConnected)document.body.append(modal);
    frame('Opening enrollment…','');
    modal.showModal();
    try{
      const view=await call('list');
      if(!modal.open)return;
      data=view;paint(data);
      courseId=findClass(course)?.id||'';
      personId=student;
      if(student&&!person(student))throw Error('Refresh Student access to check this student.');
      if(which==='requests')requests();else edit(which==='class'&&!data.courses.length?'new':which);
    }catch(e){frame('Enrollment unavailable',`<p>${esc(e.message)}</p>`);}
  }
  modal.addEventListener('close',()=>{modal.replaceChildren();data=null;chosen=null;plan=null;returnAction=null;});
  modal.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  function edit(which){
    mode=which;
    const byPerson=mode==='student',creating=mode==='new';
    chosen=new Set(creating&&personId?[personId]:[]);
    const options=data.courses.map(c=>option(c.id,title(c)+(c.closed?' · Closed':''),courseId===c.id)).join('');
    const form=`<label>Course materials<select id="er-program">
      ${option('','Roster only')+option('words','Words Worth Keeping')}</select></label>
      <label hidden id="er-limit">Open lessons through<select id="er-through">
      ${Array.from({length:44},(_,i)=>option(i+1,'Part '+(i+1)+(i===7?' · End of Investigation 1':''),i===7)).join('')}</select></label>
      <div class="er-grid"><label>Class name<input id="er-name" maxlength="120" autocomplete="off" required></label>
      <label>Term<input id="er-term" maxlength="60" autocomplete="off" placeholder="e.g. Spring 2027" required></label></div>
      <label ${data.admin?'':'hidden'}>Teacher<select id="er-owner">${data.teachers.map(t=>option(t.id,t.name,t.id===data.actor)).join('')}</select></label>`;
    const pick=`<div class="er-line"><label>Class<select id="er-course">${option('','Choose a class')+options}</select></label>
      ${button('new','New class')}</div>`;
    const who=byPerson?`<p class="er-highlight"><strong>${esc(label(person(personId)))}</strong> · ${esc(details(person(personId)))}</p>${button('new','New class')}`:'';
    frame(creating?'New class':byPerson?'Assign courses':'Add students',
      (creating?form:byPerson?who:pick)+`<p id="er-guide"></p>
      <div id="er-picker">
        <div class="er-line"><label>Find ${byPerson?'a class':'a student'}<input type="search" id="er-find" autocomplete="off" placeholder="${byPerson?'Name, term or teacher':'Name'}"></label>
        ${byPerson?'':`<label>Grade<select id="er-grade">${option('','All grades')+['K',...Array.from({length:12},(_,i)=>''+(i+1))].filter(g=>data.students.some(p=>g===p.grade)).map(g=>option(g,g)).join('')}</select></label>`}</div>
        <div class="er-row">${byPerson?'':button('all','Select shown')}${button('none','Clear selection')}<small id="er-count" role="status"></small></div>
        <div id="er-options" aria-label="${byPerson?'Classes':'Students'}" role="group"></div>
        ${data.admin?'':`<details id="er-outside" ${data.students.length?'':'open'}><summary>Need a student who isn’t listed?</summary>
          <label>Request administrator approval<textarea id="er-names" rows="2" maxlength="2000" placeholder="One full name per line"></textarea></label>
          <small>Only students you already teach appear above. Administrators match new names to school records before anyone joins.</small></details>`}
      </div>`,
      `<div class="er-row">${button('close','Cancel')}${button('review','Review',true)}</div>`);
    if(creating){
      el('#er-through').value='8';
      el('#er-owner').value=data.actor;
    }else if(!byPerson)el('#er-course').value=courseId;
    update();
    if(!creating&&!byPerson&&!courseId)el('#er-course').focus();
  }
  function update(){
    const byPerson=mode==='student',c=mode==='class'?findClass(courseId):null;
    const choose=mode!=='class'||(c&&!c.closed);
    el('#er-picker').hidden=!choose;
    el('[data-roster-action="review"]').disabled=!choose;
    el('#er-guide').textContent=byPerson?(valid(person(personId))?'Select one or more classes. Existing enrollments stay in place.':'Update this student’s grade in their school record first.'):
      mode==='new'?'Choose students now or save an empty class. Adjust grading rules in Gradebook.':
      c?c.closed?'Check the teacher or finalized grades with an administrator.':availability(c)+' · '+c.roster.length+' enrolled':
      data.courses.length?'Choose a class above, or create one.':'Start with New class.';
    if(!choose)return;
    const term=el('#er-find').value.trim().toLowerCase(),g=el('#er-grade')?.value;
    const rows=(byPerson?data.courses:data.students).filter(x=>(!g||g===x.grade)&&(byPerson?title(x):x.name).toLowerCase().includes(term));
    shown=[];
    el('#er-options').innerHTML=rows.map(x=>{
      const existing=byPerson?member(x,personId):c&&member(c,x.id);
      const locked=existing||(byPerson?x.closed||!valid(person(personId)):!valid(x));
      if(!locked)shown.push(x.id);
      const info=byPerson?availability(x,existing?.through):details(x);
      return `<label class="er-choice ${locked?'er-fixed':''}">
        <input type="checkbox" data-item="${esc(x.id)}" ${existing||chosen.has(x.id)?'checked':''} ${locked?'disabled':''}>
        <span><strong>${esc(byPerson?title(x):label(x))}</strong><small>${esc(info)}</small></span>
        ${existing?'<small>Enrolled</small>':byPerson&&x.closed?'<small>Closed</small>':''}</label>`;
    }).join('')||`<p>${rows.length===0&&term?'No matches. Try a different search.':byPerson?'No classes yet. Choose New class.':data.admin?'No students to show.':'Request a new student below.'}</p>`;
    if(!byPerson)el('[data-roster-action="all"]').disabled=!shown.length;
    count();
  }
  function count(){
    el('#er-count').textContent=chosen.size+' selected';
    el('[data-roster-action="none"]').disabled=!chosen.size;
    el('[data-roster-action="review"]').disabled=!chosen.size&&mode!=='new'&&!el('#er-names')?.value.trim();
  }
  function requests(){
    mode='requests';
    frame('Enrollment requests',data.requests.map(q=>{
      const c=findClass(q.course);
      const match=data.admin&&q.current&&!c.closed;
      return `<section data-request="${esc(q.id)}"><strong>${esc(q.label)}</strong>
        <p>${esc(title(c))}${q.current?'':' · Teacher changed'}</p>
        ${match?`<label>Match to a school record<select>${option('','Choose a student')+data.students.filter(valid).map(p=>option(p.id,label(p)+' · '+details(p)+(member(c,p.id)?' · Enrolled':''))).join('')}</select></label>`:
        data.admin?'<p>Check the teacher and any finalized grades before enrolling.</p>':'<small>Waiting for an administrator</small>'}
        <div class="er-row">${button('dismiss',data.admin?'Decline':'Withdraw')+ (match?button('match','Review match',true):'')}</div></section>`;
    }).join('')||'<p>No enrollment requests are waiting.</p>');
    for(const field of modal.querySelectorAll('[data-request] select'))field.value='';
  }
  function review(request,choice,dismiss=false){
    const args={};
    if(dismiss){
      args.request=request.id;
    }else if(request){
      if(!choice)return error('Choose the matching student before approving.');
      args.approve=request.id;args.courses=[request.course];args.students=[choice];
    }else{
      if(mode==='new'){
        for(const id of ['#er-name','#er-term']){
          const field=el(id);
          field.value=field.value.trim();
          if(!field.reportValidity())return;
        }
        args.create={name:el('#er-name').value,term:el('#er-term').value,teacher:el('#er-owner').value,
          through:el('#er-program').value?Number(el('#er-through').value):0};
      }else args.courses=mode==='student'?[...chosen]:[courseId];
      args.students=mode==='student'?[personId]:[...chosen];
      const names=[...new Set((el('#er-names')?.value||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
      if(names.length)args.requests=names;
    }
    if(args.courses)args.owners=Object.fromEntries(args.courses.map(id=>[id,findClass(id).teacher]));
    const classes=args.create?[{...args.create,teacherName:data.teachers.find(t=>t.id===args.create.teacher).name}]:
      (args.courses||[request.course]).map(findClass);
    const students=(args.students||[]).map(person);
    const action=dismiss?(data.admin?'Decline request':'Withdraw request'):request?'Approve match':
      args.create?'Create class':args.students.length?'Add students':'Request approval';
    plan={args,op:dismiss?'dismiss':'save',students,classes};
    returnAction=[...modal.childNodes];
    frame('Review enrollment',
      `${request?`<p>Requested by ${esc(request.by)} for <strong>${esc(request.label)}</strong></p>`:''}
      ${classes.map(c=>`<p class="er-highlight"><strong>${esc(title(c))}</strong><small>${esc(availability(c))}</small></p>`).join('')}
      ${students.length?`<h3>${request?'Selected record':'Students to add'}</h3><ul>${students.map(p=>`<li>${esc(label(p))} · ${esc(details(p))}</li>`).join('')}</ul>
        <p>The assigned teacher will have access to these students’ school records. Students can open released lessons once signed in.</p>`:''}
      ${args.requests?`<h3>For administrator approval</h3><ul>${args.requests.map(s=>`<li>${esc(s)}</li>`).join('')}</ul><p>These students will wait for approval.</p>`:''}
      ${dismiss?'<p>This removes the request and leaves the roster unchanged.</p>':
        '<p>Existing enrollments stay in place. No invitations, grades or transcript credits will be added.</p>'}`,
      `<div class="er-row">${button('back','Back')+button('save',action,true)}</div>`);
  }
  async function save(){
    if(busy)return;
    const {op,args,classes,students}=plan;
    busy=true;
    modal.setAttribute('aria-busy','true');
    const action=el('[data-roster-action="save"]');
    action.textContent='Saving…';
    const controls=[...modal.querySelectorAll('button')];
    controls.forEach(b=>b.disabled=true);
    try{
      const result=await call(op,args);
      let warning='';
      try{
        data=await call('list');
        await after(origin==='student'||origin==='requests'?null:result.course);
        paint(data);
      }catch{warning='<p>Saved. Reload the page to see the latest roster.</p>';}
      const needs=students.map(p=>person(p.id)||p).filter(p=>p.login!=='active');
      const summary=op==='dismiss'?'Request removed':result.created?'Class created':args.approve?'Request approved':
        result.added?'Roster updated':result.queued?'Request saved':'Already on file';
      const info=classes.map(c=>findClass(c.id||result.created)||c);
      frame(summary,
        `${warning}${op==='dismiss'?'':`<p>${result.added} new enrollment${result.added===1?'':'s'}${args.requests?' · '+result.queued+' new request'+(result.queued===1?'':'s')+' waiting for approval':''}.</p>
          ${info.map(c=>`<p class="er-highlight"><strong>${esc(title(c))}</strong><small>${esc(availability(c))}</small></p>`).join('')}
          ${needs.length?`<h3>Sign-in needs attention</h3><ul>${needs.map(p=>`<li>${esc(label(p))} · ${esc(login[p.login])}</li>`).join('')}</ul>
            <p>${data.admin?'Review these accounts in Student access.':'An administrator can check invitations and sign-in access.'}</p>`:''}
          ${info.some(c=>!c.through)?'<p>To open Words Worth Keeping, select the class in My classes and release lessons.</p>':''}`}`,
        `<div class="er-row">${origin==='requests'&&data.requests.length?button('requests','Next request'):''}${button('close','Done',true)}</div>`);
      returnAction=null;
    }catch(e){
      action.textContent='Try again';controls.forEach(b=>b.disabled=false);
      error(e.message||'Check the roster before trying again.');
    }finally{busy=false;modal.removeAttribute('aria-busy');}
  }
  modal.addEventListener('input',e=>{
    if(e.target.id==='er-find')update();
    if(e.target.id==='er-names')count();
  });
  modal.addEventListener('change',e=>{
    const field=e.target;
    if(field.id==='er-course'){
      courseId=field.value;chosen.clear();
      if(el('#er-names'))el('#er-names').value='';
      el('#er-find').value='';el('#er-grade').value='';update();
    }
    if(field.id==='er-program'){
      el('#er-limit').hidden=!field.value;
      const name=el('#er-name');
      if(field.value&&!name.value)name.value='Words Worth Keeping';
      if(!field.value&&name.value==='Words Worth Keeping')name.value='';
    }
    if(field.id==='er-grade')update();
    if(field.dataset.item){
      if(field.checked)chosen.add(field.dataset.item);else chosen.delete(field.dataset.item);
      count();
    }
  });
  modal.addEventListener('click',e=>{
    const b=e.target.closest('[data-roster-action]');
    if(!b||busy)return;
    const key=b.dataset.rosterAction;
    if(key==='close')return modal.close();
    if(key==='back'){
      modal.replaceChildren(...returnAction);el('h2').focus();return;
    }
    if(key==='requests')return requests();
    if(key==='new')return edit('new');
    if(key==='all'){shown.forEach(id=>chosen.add(id));return update();}
    if(key==='none'){chosen.clear();return update();}
    if(key==='review')return review();
    if(key==='save')return void save();
    const section=b.closest('[data-request]');
    if(section)review(data.requests.find(q=>q.id===section.dataset.request),section.querySelector('select')?.value,key==='dismiss');
  });
  return {open,toolbar,studentLink,refresh};
};
