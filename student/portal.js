(() => {
  'use strict';
  const api = window.zionLearning;
  const $ = selector => document.querySelector(selector);
  const main = $('#main');
  const html = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const digits = n => String(n).padStart(2,'0');
  let staff = false, signed = false;
  let busy = false, home, place='today', course, lesson, state, dirt=false, clock, token=0;
  let teaching, selected, roster=[], queue=[], audio;
  let reports=[],shown=null,origin='',returnTo=0;
  const status = {new:'Ready',started:'In progress',submitted:'In review',reviewed:'Reviewed',revise:'Revise'};
  const closed = item => ['submitted','reviewed'].includes(item.state);
  const next = c => c.lessons.find(l => !closed(l));
  const priority = c => ['revise','started','new'].indexOf(next(c).state);
  const question = (c,l) => l.question;
  const svg = (path,size=20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const paths={
    book:'<path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14"/>',
    science:'<path d="M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10"/><circle cx="12" cy="18" r=".6"/>',
    feather:'<path d="m3 21 14-14M6 18V12l9-9q7-2 6 5l-5 5h-4l2 2-3 3z"/>',
    shape:'<path d="M12 3 3 20h18zM12 3v17M8 20v-4h4"/>',
    time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check:'<path d="m4 13 5 5L20 6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    sound:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0q3 3 0 6m3-9q6 6 0 12"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4M8 15h2m4 0h2"/>',
    board:'<rect x="2" y="4" width="20" height="15" rx="2"/><path d="M7 22h10M12 19v3M7 14h9M7 9h4"/>'
  };
  const icon=(name,size=20)=>svg(paths[name],size);
  const btn=(a,text,cls='',attrs='')=>`<button type="button" class="${cls}" data-act="${a}" ${attrs}>${text}</button>`;
  const back=(target,name)=>btn(target,'Back to '+html(name),'link back');
  const school = d => '/'+d.replace(/\.html$/,'').replace(/^index$/,'');
  const tools = () => `<div class="tools">
    <a href="https://classroom.google.com/" target="_blank" rel="noopener noreferrer">${icon('board')}Google Classroom</a>
    <a href="${school('calendar.html')}" target="_blank" rel="noopener noreferrer">${icon('calendar')}School calendar</a></div>`;
  const heading = (label,title,sub='')=>`<div class="intro"><div><div class="kicker">${html(label)}</div><h1>${html(title)}</h1>${sub?`<p>${html(sub)}</p>`:''}</div></div>`;
  const tabNote=()=>api.previewFrom?.()?'Parts '+api.previewFrom()+'–44 are a staff preview. Work, personal reflections and practice marks for these parts stay in this tab until you sign out or close it. Class releases stop at Part '+(api.previewFrom()-1)+'.':'';
  const practiceBar=()=>api.practice()?`<div class="sample"><div class="wrap">
    <strong>My practice · ${tabNote()?'Parts '+api.previewFrom()+'–44 save here until you sign out or close this tab.':'Separate from classwork'}</strong>${btn('back-to-teaching','Return to teaching','under')}
  </div></div>`:'';
  const plan=window.createStudyPlan?.({api,html,btn,icon,heading,back,render,notice,home:()=>home,next,priority,
    redraw(){
      if(place==='today')today();
      if(place==='notebook')plan.display();
      // Keep the lesson mounted so text, models and reading position survive.
      const reminder=$('#plan-reminder');
      if(place==='lesson'&&reminder)reminder.innerHTML=plan.reader(course.id,lesson.number);
    }});
  function chrome() {
    const links=staff?[['teaching','My classes'],...(mentoring?.enabled()?[['mt-board','Mentoring']]:[]),['word-weaver','Word Weaver'],...(teaching?.admin?[['access','Student access']]:[])]:[['today','Today'],['courses','My courses'],['work','My work'],['word-weaver','Word Weaver']];
    const active=['lesson','course','map'].includes(place)?'courses':place==='notebook'?'work':place;
    const brand=`<span class="brand" aria-label="ZION outSchool">ZI<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 1 22.4 7v12L12 25 1.6 19V7Z" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>N<em>outSchool</em></span>`;
    $('#shell').innerHTML=practiceBar()+`<header><div class="wrap topbar">
      ${btn('brand',brand,'brandbtn','aria-label="ZION outSchool home"')}
      ${signed && (home||teaching)?`<nav aria-label="Portal">${links.map(([k,v])=>btn(k,v,'tab',k===active?'aria-current="page"':'')).join('')}</nav>`:''}
      <div class="profile">${signed?`${home?`<span class="avatar">${html(home.name?.[0])}</span><strong>${html(home.name)}</strong>`:staff?'<strong>Teaching</strong>':''}${btn('out','Sign out','link')}`:`<a href="${school('index.html')}" target="_blank" rel="noopener noreferrer">School website</a>`}</div>
      </div></header>`;
    $('#foot').innerHTML=`<div class="wrap"><span>Truth. Discovered. Lived. Shared.</span><span>${staff?'<a href="/family-portal">Staff home</a>':'ZION outSchool · Student Portal'}</span></div>`;
  }
  function render(page,body,focus=true) {
    clearInterval(clock); clock=null; token++;labs.stop();
    place=page; dirt=false;
    document.body.dataset.studentSurface=['login','activate','today'].includes(page)?page:'';
    chrome();
    main.innerHTML=body;
    if($("#ww-count"))void checks?.badge();
    if($("#mt-count"))void mentoring?.count();
    if(staff&&main.querySelector('[data-enroll]'))void enrollment?.refresh();
    if(api.issue())notice(api.issue());
    if(focus){main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
  }
  function notice(msg='',good=false,autoHide=false) {
    const el=$('#notice');
    clearTimeout(notice.dismiss);
    if(autoHide)notice.dismiss=setTimeout(()=>notice(),4000);
    el.hidden=!msg; el.className=good?'good':'';
    el.textContent=msg;
    if(msg) el.append(btnNode());
  }
  function btnNode(){
    const x=document.createElement('button');x.textContent='×';x.dataset.act='dismiss';
    x.setAttribute('aria-label','Dismiss notice');return x;
  }
  async function run(fn) {
    if(busy)return;
    busy=true;notice();
    document.body.setAttribute('aria-busy','true');
    try { await fn(); } catch(e) {notice(e.message||'Check your connection and try again.');}
    finally {busy=false;document.body.removeAttribute('aria-busy');}
  }
  // The shared entrance has its own identity; course artwork stays in the reader.
  const studioArt = `<svg class="studio-art" viewBox="0 0 520 330" aria-hidden="true" focusable="false">
    <defs><pattern id="studio-grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="currentColor" stroke-opacity=".13"/></pattern></defs>
    <rect x="1" y="1" width="518" height="328" rx="20" fill="url(#studio-grid)"/>
    <circle cx="157" cy="170" r="100" fill="#bfe3d7"/>
    <path d="M59 170h196M157 72v196M87 100l140 140M87 240l140-140" stroke="#182f47" stroke-width="2" opacity=".3"/>
    <rect x="257" y="57" width="137" height="137" rx="20" fill="#f4cd68" transform="rotate(12 325 125)"/>
    <path d="M298 144l54-44m-44-1 44 1-6 44" fill="none" stroke="#182f47" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M236 273c18-79 125-10 159-88" fill="none" stroke="#f2927b" stroke-width="22" stroke-linecap="round"/>
    <path d="M427 236v48m-24-24h48" stroke="#f4cd68" stroke-width="4" stroke-linecap="round"/>
    <circle cx="432" cy="70" r="7" fill="#bfe3d7"/>
    <circle cx="85" cy="284" r="5" fill="#f2927b"/>
  </svg>`;
  function entranceAside(){
    return `<aside class="studio-intro"><div class="studio-overline">ZION / STUDENT SPACE</div>
      <h2>A place for your<br>next big idea.</h2>
      <p>Follow a question. Make something new.<br>Find your own way forward.</p>
      ${studioArt}<div class="studio-caption"><span>Stay curious.</span><span>Make it yours. ${icon('feather',17)}</span></div></aside>`;
  }
  function login(){
    render('login',`<section class="studio-entry" aria-label="Student portal sign-in">${entranceAside()}
      <div class="studio-signin"><div class="studio-overline">YOUR SPACE TO LEARN & CREATE</div>
      <h1>Good to see you.</h1><p class="signin-lead">Sign in for your courses, writing, and what’s next.</p>
      <form id="signIn" method="post"><label>Email<input name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" required maxlength="254"></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
      <div class="signin-recovery"><a href="/portal-password-reset" target="_blank" rel="noopener">Forgot your password?</a></div>
      <button class="primary">Sign in ${svg('<path d="M4 12h15m-6-6 6 6-6 6"/>',19)}</button></form>
      <div class="signin-new"><strong>First time here?</strong><p>Open your ZION invitation email to set up your password. <a href="/contact">Need a hand?</a></p></div>
      <p class="signin-staff">Teachers: use your ZION staff account.</p>
      <a class="signin-family" href="/family-portal">Looking for the Family Portal? ${svg('<path d="M5 12h14m-6-6 6 6-6 6"/>',15)}</a>
      </div></section>`);
  }
  function activate(){
    render('activate',`<section class="studio-entry" aria-label="Set up your student portal">${entranceAside()}
      <div class="studio-signin"><div class="studio-overline">MAKE YOURSELF AT HOME</div><h1>Your space starts here.</h1>
      <p class="signin-lead">Choose a password with at least eight characters. Keep it to yourself.</p>
      <form id="activate" method="post"><label>New password<input name="password" type="password" minlength="8" autocomplete="new-password" required></label>
      <label>Confirm password<input name="confirm" type="password" minlength="8" autocomplete="new-password" required></label>
      <button class="primary">Set password and open my portal</button></form>
      <p class="signin-staff">Need help getting in? <a href="/contact">Contact ZION</a>.</p></div></section>`);
  }
  function cards(){
    return `<div class="cards">${home.classes.map((c,i)=>{
      const kind=/bio|science|chem|physics/i.test(c.name)?'science':/math|algebra|geometry/i.test(c.name)?'shape':/liter|writing/i.test(c.name)&&!c.title?'feather':'book';
      const info=c.entry?html(c.name)+' · '+(c.entry==='decide'?'Awaiting first step':'First reading'):c.study?html(c.study.title):c.lessons.length?`${api.practice?.()?'':html(c.name)+' · '+html(c.term)+' · '}${c.lessons.filter(closed).length} of ${c.lessons.length} turned in`:html(c.term);
      return btn('course',`<span class="stamp ${kind}">${icon(kind,24)}</span><span><strong>${html(c.title||c.name)}</strong><small>${info}</small></span>`,'card',`data-i="${i}"`);
    }).join('')||'<p>Your courses will appear when the school adds you to a class.</p>'}</div>`;
  }
  function pill(l){return `<span class="pill ${l.state}">${l.percent!=null?html(l.percent)+'% · ':''}${html(status[l.state])}</span>`;}
  const checks=api.checkpoint&&window.wwkAssessments?.({api,h:html,btn,notice,render,classes:()=>teaching?.courses||[],staff:()=>staff,run});

  const mentoring=window.createMentoring?.({api,h:html,btn,heading,render,notice,home:()=>home,staff:()=>staff,checks,loadStudent,
    async openClass(p,action){
      await teachingView(p.course);
      if(selected?.id!==p.course)return notice('Check class access and refresh Mentoring.');
      const i=queue.findIndex(w=>w.enrollment===p.id&&w.number===p.part);
      const detail=action==='part'?main.querySelectorAll('#reviewQueue > details.review')[i]:$('#pacePanel');
      if(!detail)return notice('Refresh Mentoring to check for changes to this class.');
      detail.open=true;detail.querySelector('summary').focus();
    }
  });
  const enrollment=api.enrollment&&window.zionEnrollment?.({
    rpc:(op,args)=>api.enrollment(op,args),
    after:async id=>{
      if(place==='access')return; // Preserve unfinished invitation addresses.
      if(place==='teaching'&&!main.querySelector('[data-unsubmitted]'))await teachingView(id||selected?.id);
    }
  });
  const reportUI=window.learningReports({html,btn,icon,pill});
  function reportEntries(){
    return home.classes.map((c,i)=>c.lessons.length?reportUI.entry(i,c):'').join('');
  }
  function row(c,l) {
    const locked=l.state==='new'&&next(c)!==l&&!(l.number>8&&(api.preview||api.practice?.()));
    return btn('open',`<span class="no">${digits(l.number)}</span><span class="rowtext"><strong>${html(l.title)}</strong><small>${html(question(c,l))}</small>${l.state==='started'?`<small class="resumeHint">Resume at ${html(resumeTitle(c,l))}</small>`:''}
      ${l.feedback?`<span class="feedback">Teacher · ${html(l.feedback)}</span>`:''}</span>
      ${locked?`<span class="pill">${icon('lock',15)} After part ${l.number-1}</span>`:pill(l)}`,'row',`data-i="${home.classes.indexOf(c)}" data-n="${l.number}" ${locked?'disabled':''}`);
  }
  function today(){
    const planner=plan?.today();
    const c=home.classes.filter(next).sort((a,b)=>priority(a)-priority(b))[0];
    const l=c&&next(c);
    const waiting=!l&&home.classes.some(c=>c.lessons.length);
    const reviewed=home.classes.reduce((n,c)=>n+c.lessons.filter(x=>x.state==='reviewed').length,0);
    const action=!l?'View my work':l.state==='started'?'Pick up where I left off':l.state==='revise'?'Work on my revision':'Open lesson';
    const launchers=`<section class="hub-launchers" aria-label="Choose your next move">
        ${btn('courses',`<span class="hub-launch-icon">${icon('book',25)}</span><span class="hub-launch-copy"><strong>My courses</strong><small>Your classes. Your next question.</small></span><span class="hub-arrow" aria-hidden="true">↗</span>`,'hub-launch hub-launch-courses')}
        ${btn('word-weaver',`<span class="hub-launch-icon">${icon('feather',25)}</span><span class="hub-launch-copy"><strong>Word Weaver</strong><small>A space for your stories.</small></span><span class="hub-arrow" aria-hidden="true">↗</span>`,'hub-launch hub-launch-writing')}
        ${btn('work',`<span class="hub-launch-icon">${icon('check',25)}</span><span class="hub-launch-copy"><strong>My work</strong><small>Revisit, reflect, and keep going.</small></span><span class="hub-arrow" aria-hidden="true">↗</span>`,'hub-launch hub-launch-work')}
      </section>`;
    render('today',`<div class="hub-welcome"><div><div class="studio-overline">YOUR STUDENT SPACE</div>
      <h1>Hey, ${html(home.name)}.</h1><p>What will you get into today?</p></div><span class="hub-welcome-mark" aria-hidden="true">${svg('<path d="M12 2v20M2 12h20M5 5l14 14M5 19 14 5"/>',56)}</span></div>
      ${planner?'':launchers}
      ${!planner&&checks&&!api.practice()?checks.launch(false):''}
      <div class="hub-main-grid${planner?' with-plan':''}">${mentoring?.lead(l)||`<section class="hub-next" aria-labelledby="hub-next-title"><div class="hub-section-label">${l?planner?'UP NEXT IN CLASS':'YOUR NEXT STEP':'ROOM TO EXPLORE'}${l?`<span class="hub-state">${html(status[l.state])}</span>`:''}</div>
        <div class="hub-next-content"><span class="hub-next-icon" aria-hidden="true">${icon(l?'book':'feather',36)}</span>
        <div>${l?`<p class="hub-course-label">${html(c.title||c.name)}${c.title&&!api.practice?.()?' · '+html(c.name)+' · '+html(c.term):''} · Part ${l.number}</p>`:''}
        <h2 id="hub-next-title">${l?html(question(c,l)):waiting?'What would you like to show your teacher?':'You have room for something new.'}</h2>
        <p>${l?(l.state==='started'||l.state==='revise'?html(resumeTitle(c,l)):html(l.unit)):waiting?'You’ve turned in all your open parts. Look back at your work and choose one discovery or question to bring to class.':'No open portal lessons right now. You can revisit your work or head to Word Weaver.'}</p></div></div>
        ${planner&&l?.state==='revise'&&l.feedback?`<p class="plan-feedback"><strong>From your teacher</strong> ${html(l.feedback)}</p>`:''}
        <div class="hub-next-footer">${btn(l?'open':'work',action+' '+svg('<path d="M4 12h15m-6-6 6 6-6 6"/>',18),'primary',l?`data-i="${home.classes.indexOf(c)}" data-n="${l.number}"`:'')}
        ${reviewed?btn('work',`${reviewed} reviewed ${reviewed===1?'lesson':'lessons'}`,'hub-reviewed'):''}</div></section>`}
      ${planner||`<aside class="hub-shortcuts" aria-labelledby="hub-shortcuts-title"><div class="studio-overline">GOOD TO HAVE CLOSE</div><h2 id="hub-shortcuts-title">Your everyday links.</h2>
        ${tools()}<p>Looking for an assignment? Check your courses here and Google Classroom.</p></aside>`}</div>
      ${mentoring?.steps()||''}
      ${planner?`${checks&&!api.practice()?checks.launch(false):''}${launchers}<div class="plan-shortcuts">${tools()}</div>`:''}
      <section class="hub-course-shelf" aria-labelledby="hub-courses-title"><div class="hub-section-heading"><h2 id="hub-courses-title">Your courses</h2>${btn('courses','View all courses →','link')}</div>${cards()}</section>
      ${home.classes.some(c=>c.lessons.length)?`<section class="hub-course-extras" aria-label="From your courses"><div class="hub-section-heading"><h2>From your courses</h2></div>${journal.launcher()}${reportEntries()}</section>`:''}`);
  }
  function courses(){
    render('courses',heading('Student portal','My courses','Open a class to find your lessons and course materials.')+cards()+tools());
  }
  function work(){
    const groups=home.classes.map(c=>{
      const rows=c.lessons.filter(l=>l.state!=='new').map(l=>row(c,l)).join('');
      return rows?`<section class="group"><h2>${html(c.title||c.name)}</h2>${rows}</section>`:'';
    }).join('');
    render('work',heading('Student portal','My work','Review answers, read teacher notes and return to anything unfinished.')+
      (plan?.available()?btn('plan-view',icon('feather')+'My notebook','secondary plan-work'):'')+(checks&&!api.practice()?checks.launch(false):'')+reportEntries()+
      (groups||`<div class="panel"><p>Your first response will start a record here.</p>${btn('today','Find today’s lesson','primary')}</div>`));
  }
  function overview(){
    render('course',back('courses','My courses')+heading(course.name+' · '+course.term,course.title||course.name,course.lessons.length?"What is the worth of a word?":course.summary)+
      (mentoring?.course(course)||'')+
      (course.lessons.length?`${journal.launcher()}<details class="arc purpose"><summary>Our purpose</summary><div><p>We study language because words carry meaning, and meaning shapes understanding.</p><p>Through the study of Latin, Greek, and Biblical Hebrew, students investigate the origins, construction, development, and relationships of words. They discover connections between disciplines and acquire tools that allow them to approach unfamiliar ideas, original texts, and complex questions with greater independence.</p><p>Ultimately, we hope students develop a lifelong fascination with language and a desire to understand more deeply.</p></div></details><section class="group"><div class="groupTitle"><h2>Investigations</h2>${course.outline.length?btn('map','Explore the year','link'):''}</div>
        <nav class="wJump" aria-label="Jump to an investigation">${course.lessons.filter(l=>l.number===1||l.number>8&&l.number%4===1).map(l=>`<a href="#investigation-${l.number}">${trail[l.number-1].investigation||1} · ${html(l.unit)}</a>`).join('')}</nav>
        ${course.lessons.map(l=>{
          const info=trail[l.number-1],first=l.number===1||l.number>8&&l.number%4===1;
          return (first?`<header class="wUnit" id="investigation-${l.number}"><div class="over">Investigation ${info.investigation||1}</div><h2>${html(l.unit)}</h2><p>${html(info.big||'When does a sound become a message?')}</p></header>`:'')+row(course,l);
        }).join('')}</section>`:
       (course.entry||course.study)&&mentoring?.enabled()?'':'<section class="panel"><h2>Class materials</h2><p>No portal lessons have been posted for this class. Check Google Classroom for other assignments.</p></section>')+tools());
  }
  function map(){
    render('map',back('course',course.title)+heading('Course plan','Explore the year','Browse the questions ahead. Assigned lessons open from your course page.')+
      course.outline.map((a,i)=>`<details class="arc" ${i?'':'open'}><summary><span class="no">${digits(i+1)}</span>${html(a.name)}</summary>
      <div class="units">${a.units.map(u=>`<article><div class="kicker">Unit ${digits(u.number)}</div><h3>${html(u.title)}</h3>
      <p>${html(u.question)}</p><ol>${u.lessons.map(line=>`<li>${html(line)}</li>`).join('')}</ol></article>`).join('')}</div></details>`).join(''));
  }
  function responses(answers) {
    return `<dl>${answers.map(a=>`<dt>${html(a.label)}</dt><dd>${html(a.text)}</dd>`).join('')}</dl>`;
  }
  const trail=window.crossing, current=()=>trail[lesson.number-1], page=()=>current().pages[state.step];
  // Preserve saved page slots, including the independent response returned for revision.
  const order=l=>l.readingOrder||l.pages.map((_,i)=>i);
  const route=l=>[...order(l),l.pages.length];
  const position=()=>route(current()).indexOf(state.step);
  const availableThrough=(l=current(),w=state)=>closed(w)?l.pages.length:route(l).findIndex(i=>!w.checks[i]||i===l.pages.length);
  function resumeTitle(c,l){
    const part=trail[l.number-1];
    let slot=l.step;
    if(part.readingOrder){
      const path=route(part),limit=availableThrough(part,api.trail(c.id)[l.number-1]);
      if(path.indexOf(slot)>limit)slot=path[limit];
    }
    return part.pages[slot]?.title||'A quiet minute';
  }
  let reviewOnly=new Set();
  const labs=window.crossingLabs({html,save:labChange,notice});
  const journal=window.wordJournal.connect(api,labs.stop);
  const ask=(a,label,cls='link',i='')=>btn('tk-'+a,label,cls,`data-n="${i}"`);
  function enterReader(){
    if(state.state==='new'){
      state.state='started';state.models.wordsEdition={v:1};persist();
    }else if(state.state==='started'&&!state.models.wordsEdition){
      // Preserve checked answers and the location of an earlier unfinished copy.
      state.models.wordsEdition={v:1,older:current().pages.flatMap((p,i)=>state.checks[i]?p.tasks.map(t=>t.id):[])};
      if(!state.checks[state.step])state.updateAt=state.step;
      persist();
    }
    if(state.state==='revise'&&!state.models.wordsEdition){
      state.models.wordsEdition={v:1,older:current().pages.slice(0,-1).flatMap(p=>p.tasks.map(t=>t.id))};
    }
    if(closed(state))state.step=current().pages.length+1;
    else if(current().readingOrder){
      const limit=availableThrough();
      if(position()>limit)state.step=route(current())[limit];
      state.furthest=limit;
    }
    paint();
  }
  function persist(){
    if(!state||!lesson)return false;
    const ok=api.put(course.id,lesson.number,state);
    dirt=!ok;
    if(!ok)notice(api.issue());
    const el=$('#saving');
    if(el){el.textContent=api.status();el.classList.toggle('lost',!!api.issue());}
    return ok;
  }
  function reviewing(){return closed(state)||(state.state==='revise'&&state.step!==current().pages.length-1&&!!state.checks[state.step]);}
  function labChange(){
    if($('[data-pie-wait]')&&$('[data-lab=pieClue] [role=status]')){
      $('[data-pie-wait]').outerHTML=historyHint+sourceLinks(current().refs.filter(wordHistory));
    }
    if(place!=='lesson'||reviewing())return;
    if($('#tryAgain'))$('#tryAgain').hidden=true;
    if(state.checks[state.step]&&page()?.need?.some(([name,items])=>!reviewOnly.has(name)&&
      (['build','code','bench24x2'].includes(name)||!items.every(v=>state.models[name]?.seen?.includes(v))))){
      state.furthest=Math.min(state.furthest,position());
      delete state.checks[state.step];
      main.querySelectorAll('fieldset.task').forEach(el=>el.disabled=false);
      $('#teaching')?.setAttribute('hidden','');
      $('#goNext')?.setAttribute('hidden','');
      $('#checkHere')?.removeAttribute('hidden');
    }
    persist();
  }
  const letterLabel=v=>html(v)
    .replace(/[\u0591-\u05f4]+/gu,'<bdi class="otherLetter" dir="rtl" lang="he">$&</bdi>')
    .replace(/[Α-ωἀ-῾]+/gu,'<bdi class="otherLetter" dir="ltr" lang="el">$&</bdi>');
  function field(t){
    const selected=state.fields[t.id], fixed=reviewing()||!!state.checks[state.step];
    const prediction=t.answer===null||t.id==='w17p0'&&state.models?.wordsEdition?.v===1;
    return `<fieldset class="task${prediction?' prediction':''}" ${fixed?'disabled':''}><legend>${html(window.wordsStudy.wording(t,state))}</legend>
     ${prediction?'<p class="cue">Save your first thought. You’ll compare it with the evidence next. This response is ungraded.</p>':''}
     ${t.choices? window.wordsStudy.choices(t,state).map((v,i)=>`<label class="radio"><input type="radio" name="${t.id}" data-field="${t.id}" value="${i}" ${selected===i?'checked':''}><span>${letterLabel(v)}</span></label>`).join('')
      :`<p class="cue" id="guide-${t.id}">${html(t.help)}</p><textarea rows="${t.id==='makeword'?1:t.words>9?4:3}" maxlength="2600" aria-label="${html(window.wordsStudy.wording(t,state))}" aria-describedby="guide-${t.id}" data-field="${t.id}">${html(selected)}</textarea>`}
      <div role="alert" hidden class="rethink" id="retry-${t.id}"></div></fieldset>`;
  }
  const wordHistory=r=>r.url.startsWith('https://www.etymonline.com/');
  const historyHint='<p class="wwLegend"><b>Before you open Etymonline</b><br>PIE means Proto-Indo-European, an ancestor of English, Greek and Latin. A little star before a form such as <i>*ster-</i> means scholars reconstructed it by comparing clues.</p>';
  const sourceLinks=list=>list.map(({label,url})=>`<a href="${html(url)}" target="_blank" rel="noopener noreferrer">${html(label)}</a>`).join('');
  function booklet(trailEntries){
    const refs=current().refs;
    const wait=lesson.number===1&&!closed(state)&&!state.checks[4]&&!state.models.pieClue?.seen?.includes('done');
    const entries=trailEntries.slice(0,lesson.number);
    return `<details class="fieldguide"><summary>Field notes</summary>
       ${entries.map((v,i)=>v.furthest>=trail[i].pages.length?`<p><b>${html(trail[i].title)}</b> · ${html(trail[i].lens)}</p>`:'').join('')||'<p>Each finished part leaves a clue here.</p>'}
       <p>On the first reading strips an underline marks where to begin. Later you find the beginning yourself. Latin, Greek and English sound guides start on the left. Biblical Hebrew starts on the right. The recordings and sound guides use approximate classroom pronunciations.</p>
       <strong>Sources for this part</strong>${sourceLinks(refs.filter(r=>!wordHistory(r)))}
       ${!refs.some(wordHistory)?'':wait?'<p data-pie-wait>Explore the little star in “What does the silent g remember?” on page 5 to open the word histories here.</p>':historyHint+sourceLinks(refs.filter(wordHistory))}</details>`;
  }
  function side(entries){
    const l=current();
    return `<aside class="walk"><div class="over">Words Worth Keeping</div><h2>${html(l.unit)}</h2>
      <div class="trailnums" aria-label="Parts in this investigation">${trail.map((x,i)=>x.unit!==l.unit?'':`<span class="${i===l.number-1?'now':closed(course.lessons[i]||{})?'done':''}" aria-label="Part ${i+1}">${i+1}</span>`).join('')}</div>
      <h3>${html(l.question)}</h3>
      ${l.number===1?`<button type="button" class="sayquestion listen" data-clip="question">${icon('sound',16)}Hear the question</button>`:''}
      ${journal.launcher()}
      ${plan?.available()?`<div id="plan-reminder">${plan.reader(course.id,lesson.number)}</div>`:''}
      <details class="index" ${window.innerWidth>800?'open':''}><summary>Inside this part</summary>
      ${route(l).map((i,j)=>`<button data-act="tk-jump" data-n="${i}" class="station" ${state.step===i?'aria-current="step"':''} ${j>availableThrough()?'disabled':''}><span>${state.checks[i]||closed(state)?'✓':j+1}</span>${html(l.pages[i]?.title||'A quiet minute')}</button>`).join('')}</details>
      ${booklet(entries)}<label class="rate"><input type="checkbox" data-rate> Slower audio</label>
      ${ask('journal','Book of Remembrance','link booklink')}</aside>`;
  }
  function lessonText(entries){
    const l=current(),s=page(),idx=state.step,ok=!!state.checks[idx],readOnly=closed(state);
    const actionNames={makeword:'Try my new word',start:'Keep my guesses',image:'Keep my picture',memo:'Compare my note',line1:'Read my two endings',proof:'Test my pair',voice:'Compare my reading',fix:'Compare my rule',finalsignal:'Read my explanation',buzz:'Test my prediction'};
    const checkName=actionNames[s.tasks[0].id]||(l.number>28&&s.tasks[0].answer===null?'Keep my first idea':null)||(s.tasks[0].id==='w13p0'?'Check what I remembered':'Check my thinking');
    const any=s.tasks.some(t=>t.choices&&t.answer!==null), all=s.tasks.every(t=>t.choices&&t.answer!==null);
    const pos=position(),missingPrimer=l.number!==1&&l.refs.some(wordHistory)&&!entries[0]?.models?.pieClue?.seen?.includes('done');
    return `<div class="over">${l.investigation?`Investigation ${l.investigation} · `:''}Part ${l.number}　/　Page ${pos+1} of ${l.pages.length}</div>
     <h1>${html(s.title)}</h1>
     ${l.minutes&&idx===0?`<p class="cue">${html(l.hook)} You can pause after any page.</p>`:''}
     <p class="wwTime">Allow about ${l.minutes[idx]} minutes for this page. Save &amp; exit keeps your place.</p>
     ${state.updateAt===idx&&!ok?'<div class="echo"><strong>This page has a new question.</strong><p>Your earlier answers are here. Finish the missing work to continue.</p></div>':''}
     ${idx===0?`<div class="targets"><b class="smallQuestion">${html(l.question)}</b><b>In this part you’ll</b><ul>${l.goals.map(t=>'<li>'+html(t)+'</li>').join('')}</ul></div>`:''}
     ${state.feedback?`<div class="echo"><b>Teacher’s note</b><p>${html(state.feedback)}</p></div>`:''}
     ${readOnly&&s.tasks.some(t=>t.q!==window.wordsStudy.wording(t,state))?'<p class="wNote">This practice page has been revised. Your original question and recorded answer stay together below. New activities here are for review only.</p>':''}
     ${missingPrimer?historyHint:''}
     ${s.body}
     ${journal.offer(s,false)}
     <div id="tryAgain" class="rethink" hidden role="alert"></div>
     ${s.tasks.map(field).join('')}
     <section id="teaching" tabindex="-1" ${ok?'':'hidden'}>
       <div class="over">${s.tasks[0].id==='w13p0'?(s.tasks.every(t=>state.tries[t.id]===t.answer)?'Three for three on your first check!':'All three sounds recovered!'):s.tasks[0].answer===null?'Compare your prediction':all?'You found it!':any?'Look what you found':'Take a closer look'}</div>
       ${ok&&s.tasks[0].id==='buzz'?`<p><strong>You started ${['at the lips','inside the throat','at the tip of the tongue'][state.fields.buzz]}.</strong></p>`:''}
       ${ok&&!readOnly?s.tasks.map(writingNote).join(''):''}
       ${s.tasks.map(t=>`<p>${html(t.why)}</p>`).join('')}${s.after}
       ${ok&&l.breaks.includes(pos+1)?'<p class="wNote"><b>A good place to pause.</b> Continue now or use Save &amp; exit and come back to the next page when you are ready.</p>':''}
       ${ok?journal.offer(s,true):''}
       ${ok&&s.tasks[0].id==='line1'?`<div class="pairedLines"><div class="over">Your two evenings</div>${['line1','line2'].map(k=>`<p>${html(state.fields[k])}</p>`).join('')}</div>`:''}
       ${!readOnly&&(!state.returned||idx===l.pages.length-1)?ask('edit','Revisit my answer'):''}
     </section>
     <div class="travel">
       ${pos?ask('jump','Back','link',route(l)[pos-1]):ask('course','All parts')}
       ${btn('tk-check',checkName,'primary',`id="checkHere" ${ok?'hidden':''}`)}
       ${btn('tk-next',pos===l.pages.length-1?'A quiet minute':'Continue','primary',`id="goNext" ${ok?'':'hidden'}`)}
     </div>`;
  }
  function summaryPage(){
    const l=current(),n=l.number,hasNext=n<course.lessons.length&&!closed(course.lessons[n])&&((n>8&&(api.preview||api.practice?.()))||!next(course)||next(course).number>=n+1);
    return `<div class="over">${n>=8&&n%4===0&&course.lessons.slice(n-(n===8?8:4),n-1).every(closed)?'Investigation complete':'Part '+n+' complete'}</div><h1>${n===8?'You made the crossing.':'A good place to pause.'}</h1>
      <p>${html(l.lens)}</p>
      ${n===8?`<section class="echo"><div class="over">What you thought at the door</div><p>${html(api.trail(course.id)[0].fields.start)}</p>
      ${api.trail(course.id)[0].fields.alt?`<p>${html(api.trail(course.id)[0].fields.alt)}</p>`:''}
      <div class="over">What you can explain now</div><p>${html(state.fields.finalsignal)}</p><p>${html(state.fields.finalair)}</p><p>${html(state.fields.finalidea)}</p></section>`:''}
      ${pill(state)}
      <p>Use Inside this part to revisit any page. ${ask('jump','Return to page one','link',0)}</p>
      <p>${state.feedback?html(state.feedback):'Your answers are in My work. A teacher evaluates your written reasoning.'}</p>
      ${hasNext?`<div class="echo"><div class="over">Up next</div><h2>${html(trail[n].question)}</h2></div>`:n===8?`<p>When you hear someone say an ordinary word today, choose one sound. See whether you can follow it from a mouth to a meaning.</p>`:''}
      <div class="travel">${ask('course','All parts','secondary')}${hasNext?ask('more','Continue exploration','primary'):n===8?ask('journal','Open my book','primary'):btn('today','Return to Today','primary')}</div>
      <details class="fieldguide"><summary>Review my answers</summary>${responses(state.answers)}</details>`;
  }
  function quietPage(){
    const l=current();
    return `<div class="over">Your Book of Remembrance</div><h1>A quiet minute</h1>
     <p>Take a moment to listen, ponder or pray. Use the timer if it helps. You’re welcome to write, or simply sit with the question.</p>
     <blockquote>${html(l.quiet)}</blockquote>
     <div class="quietclock"><span id="tick"></span>${ask('timer','Begin one minute','secondary')}</div>
     <label class="entrylabel">A thought I want to keep <small>· Optional</small>
       <textarea rows="6" id="personal" ${closed(state)?"readonly":""} maxlength="5000" placeholder="Something I noticed, a question, an impression …">${html(state.journal)}</textarea></label>
     <p class="cue">${api.inTab?.(current().number)?'This preview note saves only in this tab until sign-out.':'Your note saves to your school account.'} It stays out of teacher reports and grades.</p>
     <div class="travel">${ask('jump','Back','link',order(l).at(-1))}${closed(state)?ask('finish','Return to my work','primary'):ask('finish','Turn in part '+l.number,'primary')}</div>`;
  }
  function clockwork(){
    if(!$('#tick'))return;
    const b=$('[data-act="tk-timer"]');
    const time=()=>Math.max(0,Math.ceil((state.quiet-Date.now())/1000));
    const update=()=>{
      $('#tick').textContent=state.quiet?(time()?Math.floor(time()/60)+':'+digits(time()%60):'Take all the time you need.'):'1:00';
      b.hidden=!!state.quiet||closed(state);
      if(state.quiet&&!time()){clearInterval(clock);clock=null;}
    };
    clock=setInterval(update,350);update();
  }
  function paint(at=''){
    const l=current(),isEnd=state.step>l.pages.length;
    const entries=api.trail(course.id);
    // Extra practice on a previously checked page must not invalidate a saved answer.
    reviewOnly=new Set(state.checks[state.step]?(page()?.need||[])
      .filter(([k,parts])=>!parts.every(v=>state.models[k]?.seen?.includes(v))).map(([k])=>k):[]);
    render('lesson',`<section class="reader"><div class="readerTop">
      ${ask('course','Words Worth Keeping')}<span id="saving" role="status"></span>
      ${plan?.available()?btn('plan-ask',icon('feather',16)+'Keep a question','link plan-ask'):''}${btn('rp-mine','My report','link',`data-i="${home.classes.indexOf(course)}"`)}${ask('save','Save & exit','secondary')}</div>
      <div class="reading">${side(entries)}<article class="leaf">${isEnd?summaryPage():page()?lessonText(entries):quietPage()}</article></div></section>`,!at);
    $('#saving').textContent=api.status();
    if(api.issue())$('#saving').classList.add('lost');
    main.querySelectorAll('[data-past]').forEach(el=>{
       const prev=entries.find(w=>w.fields?.[el.dataset.past]);
       if(!prev){el.hidden=true;return;}
       el.innerHTML='<div class="over">'+html(el.dataset.caption)+'</div><p>'+html(prev.fields[el.dataset.past])+'</p>';
    });
    labs.init(reviewing()?structuredClone(state.models):state.models);
    journal.mount(home.name);
    if(reviewing() && page()?.need?.some(([k])=>k==='build'||k==='code')){
      main.querySelectorAll('[data-select], [data-lab=code] [data-use]').forEach(el=>el.disabled=true);
    }
    clockwork();
    if(at){
      const target=$(at);target?.focus({preventScroll:true});target?.scrollIntoView({block:at==='#teaching'?'start':'center'});
    }
  }
  function showBook(){
    const pages=api.trail(course.id);
    render('lesson',`<div class="readerTop">${ask('return','Back to exploration')}${ask('copy','Download my notes','secondary')}</div>
     <article class="leaf notebook"><div class="over">${html(home.name)} · Words Worth Keeping</div><h1>Book of Remembrance</h1>
     <p>These thoughts stay separate from classwork. They stay out of teacher reports. ${tabNote()} A download is yours to keep.</p>
     ${pages.map((s,i)=>s.journal?.trim()?`<section><h2>${html(trail[i].title)}</h2><i>${html(trail[i].quiet)}</i><p class="kept">${html(s.journal)}</p></section>`:'').join('')||'<p>Your first reflection can begin at the end of this part.</p>'}
     ${ask('return','Back to exploration','primary')}</article>`);
  }
  function judge(item,val){
    if(item.choices){
      if(val==null)return 'Choose a response first.';
      if(item.answer!==null&&val!==item.answer)return item.tip[val]||'Check the clues and try again.';
      return '';
    }
    if(item.id==='alt'&&val?.trim().toLowerCase()===state.fields.start?.trim().toLowerCase())return 'Keep the two sounds the same. Imagine a different cause or purpose for the second possibility.';
    if(item.id==='line2'&&val?.trim().toLowerCase()===state.fields.line1?.trim().toLowerCase())return 'Try changing the gesture. What would a reader see in this second ending?';
    if(['line1','line2'].includes(item.id)&&/\b(mare|bear)s?\b/i.test(val||''))return 'Leave the name of the animal out. Show its effect with an action or a detail.';
    const words=(val||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
    if(['finalsignal','finalair','finalidea'].includes(item.id)){
      const position=['finalsignal','finalair','finalidea'];
      const normalize=x=>(x||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      if(words.length&&position.slice(0,position.indexOf(item.id)).some(k=>normalize(state.fields[k])===normalize(val)))return 'You used the same response above. '+item.help;
    }
    if(item.id==='makeword'){
      const made=words.join('');
      if(made==='bilingual')return /^bilingual[.!]?$/i.test(val.trim())?'':'You found the three pieces. Join them into one word without spaces or hyphens.';
      if(made==='bilateral')return 'That counts sides. Your sign could use just one side. Which part names a language?';
      if(made==='bilabial')return 'That counts lips. Keep bi- and -al. Find the part that can mean language.';
      return 'Join the part for two, the base for language and the ending for “relating to.” Check each piece in the printer’s box.';
    }
    if(item.id==='proof'&&state.models.build?.valid){
      const {one,two,end}=state.models.build;
      const missing=[one+end,two+end].filter(v=>!words.includes(v));
      if(missing.length)return 'Your reader still needs to see “'+missing.join('” and “')+'”. Use each word as you built it in a sentence of its own.';
    }
    if(!words.length)return 'Give a first observation or say what you need help with.';
    if(/(\S)\1{7}/.test(val))return 'Check for a stuck key or a repeated character.';
    if(item.id==='w10p20')return window.wordsStudy.checkWriting(item,val);
    return '';
  }
  // These reminders invite another look. A teacher decides whether the argument works.
  function writingNote(t){
    if(t.choices||['makeword','proof','w10p20'].includes(t.id))return '';
    const v=state.fields[t.id];
    if(!v?.trim())return '';
    const cue=window.wordsStudy.checkWriting(t,v)||window.archiveStudy?.checkWriting(t,v);
    const brief=(v.match(/[\p{L}\p{N}]+/gu)||[]).length<t.words;
    if(!cue&&!brief)return '';
    return '<p class="wNote"><b>Optional second look.</b> '+html(cue||t.help||'Can a reader follow your idea?')+' If you’ve said what you mean, continue. Your teacher will read your words.</p>';
  }
  function check(){
    const s=page();let first;
    const problem=(where,msg)=>{
      const node=$(where);node.hidden=false;node.textContent=msg;
      if(!first)first=node;
    };
    $('#tryAgain').hidden=true;
    for(const [name,parts,hint] of s.need){
      if(parts.every(x=>state.models[name]?.seen?.includes(x)))continue;
      problem('#tryAgain',hint);
      first.setAttribute('tabindex','-1');first.focus();first.scrollIntoView({block:'center'});return;
    }
    const quiz=s.tasks[0].id==='w13p0';
    if(quiz&&s.tasks.some(t=>state.fields[t.id]==null)){
      problem('#tryAgain','Choose all three sounds before checking. You can correct them after your first try.');
      first.setAttribute('tabindex','-1');first.focus();return;
    }
    for(const t of s.tasks){
      if(state.fields[t.id]!=null)state.fields[t.id]=window.wordsStudy.format(t,state.fields[t.id]);
      const val=state.fields[t.id],msg=judge(t,val);
      const id='#retry-'+t.id;
      $(id).hidden=true;
      if(msg)problem(id,msg);
      window.twoKnocks.record(state,t,val,!msg);
      if(t.choices&&t.answer!==null&&val!=null&&!(t.id in state.tries))state.tries[t.id]=val;
    }
    if(state.state==='revise'&&state.step===current().pages.length-1&&state.returned&&!s.tasks.some(t=>!t.choices&&String(state.fields[t.id]||'').trim().toLowerCase()!==String(JSON.parse(state.returned)[t.id]||'').trim().toLowerCase()))problem('#tryAgain','Use your teacher’s note to change your response before checking it again.');
    if(first){persist();first.setAttribute('tabindex','-1');first.focus();first.scrollIntoView({block:'center'});return;}
    state.checks[state.step]=true;
    if(state.step===state.updateAt)delete state.updateAt;
    state.furthest=availableThrough();
    persist();paint('#teaching');
  }
  function answers(){
    const list=[];
    for(const s of current().pages){
      for(const t of s.tasks){
        const text=state.fields[t.id];
        const was=t.choices&&state.tries[t.id];
        list.push({label:t.answer===null?'Ungraded prediction · '+t.q:window.wordsStudy.wording(t,state),text:t.choices?window.wordsStudy.choices(t,state)[text]+(Number.isInteger(was)&&was!==text?' · corrected after feedback':''):text});
      }
    }
    const {build,code}=state.models;
    if(build)list.unshift({label:'Constructed pair',text:build.one+build.end+' / '+build.two+build.end});
    if(code)list.unshift({label:'Bridge test',text:'One knock means '+code.key+'. '+code.seq.split('').join(' | ')+' — '+code.picks.join(' · ')});
    return list;
  }
  async function trailAction(a,i){
    const l=current(),n=l.number;
    if(a==='journal')return showBook();
    if(a==='return')return paint();
    if(a==='copy'){
      const text=api.trail(course.id).map((s,i)=>s.journal?.trim()?trail[i].title+'\n'+trail[i].quiet+'\n\n'+s.journal:'').filter(Boolean).join('\n\n\n');
      if(!text)return notice('Your book has no entries yet.');
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['Book of Remembrance\n\n'+text],{type:'text/plain;charset=utf-8'}));
      link.download='Book-of-Remembrance.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return;
    }
    if(a==='timer'){
      if(closed(state))return;
      state.quiet=Date.now()+60000;clearInterval(clock);persist();clockwork();return;
    }
    if(a==='save'||a==='course'){
      await api.flush();
      const tabOnly=api.inTab?.(l.number);
      await loadStudent(a==='save'?'today':'course');if(a==='save')notice(tabOnly?'Practice saved in this tab only. Closing the tab or signing out clears it.':'Saved to ZION. Sign in again to continue where you left off.',true);return;
    }
    if(a==='more'){
      home=api.home();course=home.classes.find(c=>c.id===course.id);
      const nextPart=course.lessons.find(x=>x.number===n+1);
      if(!nextPart)return loadStudent('course');
      const w=api.read(course.id,n+1);
      lesson=nextPart;state=w;return enterReader();
    }
    if(a==='jump'||a==='next'){
      const path=route(l),to=a==='next'?path[position()+1]:Number(i);
      if(!path.includes(to)||path.indexOf(to)>availableThrough())return;
      state.step=to;if(!closed(state))persist();paint();return;
    }
    if(closed(state)){if(a==='finish'){state.step=l.pages.length+1;paint();}return;}
    if(a==='check')return check();
    if(a==='edit'){
      if(reviewing())return;
      delete state.checks[state.step];
      const edition=state.models.wordsEdition;
      if(edition?.older)edition.older=edition.older.filter(id=>!page().tasks.some(t=>t.id===id));
      persist();paint('[data-field]');return;
    }
    if(a==='finish'){
      if(l.pages.some((p,j)=>!state.checks[j])||state.step!==l.pages.length)return notice('Return to the unfinished page before turning in.');
      const old=structuredClone(state);
      if(state.returned){
        const prior=JSON.parse(state.returned);
        state.revised=(state.revised||0)+1;
        state.beforeRevision=Object.fromEntries(l.pages.at(-1).tasks.filter(t=>!t.choices).map(t=>[t.id,prior[t.id]]));
      }
      state.answers=answers();state.state='submitted';state.step=l.pages.length+1;delete state.returned;
      state.submittedAt=Date.now();
      const writing=$('#personal');
      if(writing)writing.readOnly=true;
      try{persist();await api.flush();}
      catch(error){
        api.restore(course.id,n,old);state=old;
        if(writing)writing.readOnly=false;
        throw error;
      }
      home=api.home();course=home.classes.find(c=>c.id===course.id);lesson=course.lessons[n-1];paint();return;
    }
  }
  document.addEventListener('input',e=>{
    if(place==='teaching'&&main.contains(e.target)&&e.target.form)e.target.form.dataset.unsubmitted='true';
    if(e.target.name==='percent')delete e.target.dataset.suggested;
    if(place!=='lesson')return;
    const el=e.target;
    if(el.id==='personal'&&!closed(state)){state.journal=el.value;persist();return;}
    if(el.dataset.field&&!reviewing()){
      state.fields[el.dataset.field]=el.type==='radio'?+el.value:el.value;
      if(state.state==='revise'&&$('#tryAgain'))$('#tryAgain').hidden=true;
      $('#retry-'+el.dataset.field).hidden=true;persist();
    }
  });


  async function loadStudent(page='today'){
    await api.refresh();home=api.home();
    await Promise.all([journal.enter(home.name),['today','notebook'].includes(page)?plan?.load():null]);
    if(course)course=home.classes.find(c=>c.id===course.id);
    if(page==='notebook'&&plan?.available())return plan.display();
    if(page==='course'&&course)overview();
    else if(page==='work')work();
    else if(page==='courses')courses();
    else today();
  }
  async function showAccess(){
    roster=await api.staff('roster');
    render('access',heading('Administration','Student access','Use a separate, individual email for each student. Check the roster and address together before sending an invitation.')+
      `<div class="panel">
      ${roster.map((p,i)=>`<div class="person"><div><strong>${html(p.name)}</strong><small>Grade ${html(p.grade)} · ${p.account?p.enabled?p.confirmed?'Active':'Invitation pending':'Paused':'No invitation'}</small>${enrollment?.studentLink(p.id)||''}</div>
        ${p.account?`<span>${html(p.email)}</span><div class="actions">${!p.confirmed&&p.enabled?btn('resend','Resend','secondary',`data-i="${i}"`):''}
        ${btn('toggle',p.enabled?'Pause access':'Restore access','secondary',`data-i="${i}"`)}</div>`:
        `<form method="post" class="invite" data-i="${i}"><label>Student email<input type="email" required name="email" autocomplete="off" maxlength="254" ></label>
        <button class="primary" >Review invitation</button></form>`}</div>`).join('')||'<p>No students on the roster.</p>'}</div>`);
  }
  async function invite(i,email,resend=false){
    const p=roster[i];
    if(!confirm(`Send a student invitation for ${p.name} to ${email}? This grants access to this student’s coursework after verification.`))return;
    const result=await api.invite({student:p.id,email,resend});
    await showAccess();notice(result.message,true);
  }
  const courseSelect=()=>`<label>Class<select id="which">${teaching.courses.map((c,i)=>`<option value="${i}" ${selected===c?'selected':''}>${html(c.name)} · ${html(c.term)}${c.trial||!c.program?'':c.through?' · Part '+c.through:' · Paused'}</option>`).join('')}</select></label>`;
  function programSelect(){
    if(selected.studyTitle&&mentoring?.enabled())return `<div class="mt"><h2>${html(selected.studyTitle)}</h2>
      <p>One guided study is open. To switch to Words Worth Keeping, remove the study from this class first.</p>
      ${btn('mt-library','Open study library','link')}</div>`;
    return `<form id="program"><label>Course materials<select name="program" ${selected.program?'disabled':''}>
       ${teaching.programs.map(p=>`<option value="${html(p.slug)}" ${p.slug===selected.program?'selected':''}>${html(p.title)}</option>`).join('')}</select></label>
       <label>Class release through<select name="through" required></select></label><button class="primary">Update parts</button></form>`;
  }
  function releaseOptions(){
    const form=$('#program');
    const p=teaching.programs.find(p=>p.slug===form.elements.program.value);
    form.elements.through.innerHTML='<option value="0">Hide all parts</option>'+partOptions(p.count,selected.through);
    form.elements.through.value=String(selected.through);
  }


  function waitingClasses(){
    const waiting=teaching.courses.filter(c=>!c.trial&&c.pendingReviews>0);
    if(!waiting.length)return '';
    return `<section class="classQueue" aria-label="Waiting for review"><h2>Waiting for review</h2>
      <div>${waiting.map(c=>btn('pending-class',`<span>${html(c.name)} · ${html(c.term)}</span>
        <strong>${c.pendingReviews} ${c.pendingReviews===1?'submission':'submissions'}</strong>`,
        'classReview',`data-i="${teaching.courses.indexOf(c)}"`)).join('')}</div></section>`;
  }
  function partOptions(count,chosen){
    return Array.from({length:count},(_,i)=>`<option value="${i+1}" ${i+1===chosen?'selected':''}>Part ${i+1} · ${html(trail[i].unit)} · ${html(trail[i].title)}</option>`).join('');
  }
  function pacingLine(r){
    const revision=r.parts.find(p=>p.state==='revise');
    const part=revision||r.parts.find(p=>p.state==='started')||r.parts.find(p=>p.state==='new');
    const wait=r.parts.filter(p=>p.state==='submitted').length;
    const nextPart=part?`${revision?'Revise':part.state==='started'?'Working on':'Next'} · Part ${part.n}`:
      wait?'All open work turned in':'All open work reviewed';
    return nextPart+(wait?` · ${wait} awaiting review`:'');
  }
  function pacingPanel(){
    if(!selected?.program||selected.trial||!Number.isSafeInteger(selected.paceVersion))return '';
    const count=selected.individualCount;
    if(!selected.through)return `<div class="panel pace"><h2>Class paused</h2>
      <p>All parts are hidden. Opening parts for this class will restore ${count} individual ${count===1?'plan':'plans'}. Saved work stays in place.</p></div>`;
    if(!reports.length)return `<div class="panel pace"><h2>No students on this roster yet</h2><p>Choose Add students above to build this roster.</p></div>`;
    const pending=reports.reduce((n,r)=>n+r.parts.filter(p=>p.state==='submitted').length,0);
    const maximum=teaching.programs.find(p=>p.slug===selected.program).count;
    return `<details class="panel pace" id="pacePanel"><summary>
      <span><strong>Individual pacing</strong><small>Class through Part ${selected.through} · ${count} individual ${count===1?'plan':'plans'} · ${pending} awaiting review</small></span>
      </summary>
      <p>Choose one student or a group. A personal limit stays fixed as the class moves on. Select <b>Follow the class</b> to remove it.</p>
      <form id="pacing"><fieldset><legend>Students in ${html(selected.name)} · ${html(selected.term)}</legend>
      ${reports.map((r,i)=>`<label class="paceStudent">
      <input type="checkbox" name="student" value="${i}">
      <span><strong>${html(r.name)}</strong><small>${pacingLine(r)}</small></span>
      <span class="paceLimit ${r.individualThrough!=null?'own':''}">${r.individualThrough!=null?'Individual':'Class'} · Part ${r.through}</span></label>`).join('')}</fieldset>
      <div class="paceActions"><label>Lessons available through
        <select name="limit" required><option value="">Choose a plan</option>
        <option value="class">Follow the class · Part ${selected.through}</option>
        ${partOptions(maximum,0)}</select></label>
      <button class="primary" disabled>Update selected</button></div>
      <p role="status" class="pacePreview">Select students and a plan to preview the change.</p>
      <p>Students still work in order. Changing access preserves their answers, feedback and grades. Only a teacher can assess understanding.</p>
      </form></details>`;
  }
  function pacingChange(f){
    const students=[...f.querySelectorAll('input[name=student]')].filter(box=>box.checked).map(box=>reports[Number(box.value)]);
    const value=f.elements.limit.value;
    const target=value==='class'?null:Number(value),limit=target??selected.through;
    const changed=students.filter(r=>(r.individualThrough??null)!==target);
    let preview=`${students.length} selected. Choose students and a plan.`;
    if(value&&students.length){
      const affected=changed.filter(r=>r.parts.some(p=>p.n>limit&&p.state!=='new'));
      const mode=value==='class'?'Follow the class':'Individual plan';
      const hidden=affected.length?` Later work will be hidden for ${affected.map(r=>r.name).join(', ')} until those parts reopen.`:'';
      preview=changed.length?`${mode} through Part ${limit} for ${changed.map(r=>r.name).join(', ')}.${hidden}`:'Everyone selected already has this plan.';
    }
    return {target,preview,changed,valid:!!value&&!!changed.length};
  }
  function showPacePreview(f){
    const {preview,valid}=pacingChange(f);
    f.querySelector('.pacePreview').textContent=preview;
    f.querySelector('button').disabled=!valid;
  }
  async function savePace(f){
    const {target,preview,changed,valid}=pacingChange(f);
    if(!valid||f!==$('#pacing')||selected.trial||!Number.isSafeInteger(selected.paceVersion))return;
    if(!confirm(`Update Words Worth Keeping in ${selected.name} · ${selected.term}?\n\n${preview}\n\nOther students keep their current plans.`))return;
    await api.staff('pace',{course:selected.id,program:selected.program,paceVersion:selected.paceVersion,
      enrollments:changed.map(r=>r.id),through:target});
    await teachingView(selected.id);
    const panel=$('#pacePanel');
    if(panel){panel.open=true;panel.querySelector('summary').focus();}
    notice(`Updated ${changed.length} ${changed.length===1?'student':'students'}.`,true);
  }
  function queueDecision(w,i){
    const p=reports.find(r=>r.id===w.enrollment)?.parts[w.number-1];
    if(w.state==='reviewed')return `<p>${html(w.feedback)}</p>${p?.participation!=null?'<small>Participation · '+p.participation+'%</small>':''}`;
    return p?reportUI.form(p,`data-i="${i}"`):'<p>This part is currently hidden. Release it to review the submission.</p>';
  }
  function reportPart(form){
    if(form.dataset.part)return shown.parts[+form.dataset.part-1];
    const w=queue[form.dataset.i];
    return reports.find(r=>r.id===w.enrollment).parts[w.number-1];
  }
  function jumpReport(n,answer){
    const el=$('#part-'+n);
    if(!el)return;
    el.open=true;
    const row=answer&&el.querySelector('[data-response="'+answer+'"]');
    if(row){
      const details=row.closest('.rp-answers');
      if(details)details.open=true;
      row.tabIndex=-1;
    }
    (row||el.querySelector('summary')).focus({preventScroll:true});
    (row||el).scrollIntoView({block:'start'});
  }
  function displayReport(r,n=r.current){
    shown=r;
    const backText=staff?'Back to My classes':origin==='lesson'?'Back to exploration':origin==='work'?'Back to My work':'Back to Today';
    render('report',(staff&&selected.trial&&tabNote()?'<p class="wNote">'+tabNote()+'</p>':'')+reportUI.render(r,n,backText));
  }
  async function reportAction(el){
    const {act,i,n}=el.dataset;
    if(act==='rp-use'){const f=el.closest('form');return reportUI.update(f,reportPart(f),true);}
    if(act==='rp-mine'||act==='rp-teacher'){
      origin=place;returnTo=window.scrollY;
      return displayReport(staff?reports[i]:api.report(home.classes[i].id));
    }
    if(act==='rp-back'){
      if(staff)await teachingView(selected.id);
      else if(origin==='lesson')paint();
      else await loadStudent(origin);
      window.scrollTo({top:returnTo,behavior:'instant'});
      return;
    }
    if(act==='rp-top'){main.focus({preventScroll:true});window.scrollTo({top:0});return;}
    if(act==='rp-jump')return jumpReport(n,el.dataset.answer);
    if(act==='rp-print'){
      const fold=[...main.querySelectorAll('.rp-part:not([open]),.rp-answers:not([open])')];
      fold.forEach(x=>x.open=true);
      const close=()=>fold.forEach(x=>x.open=false);
      window.addEventListener('afterprint',close,{once:true});
      try{window.print();}catch(e){close();throw e;}
    }
  }
  async function teachingView(id,access=false) {
    const fresh=await api.staff('courses');
    if(access&&fresh.admin){teaching=fresh;return showAccess();}
    const target=fresh.courses.find(c=>c.id===id)||fresh.courses[0];
    const title=heading('Teaching','My classes','Choose a class to review work or release lessons. Select My practice to try the investigation yourself.');
    if(!target)return render('teaching',title+(enrollment?.toolbar()||'')+'<p>No classes have been assigned yet.</p>');
    const bundle=await api.staff('bundle',{course:target.id});
    teaching=fresh;selected=target;
    ({queue,reports}=bundle);
    queue.sort((a,b)=>Number(closed(a)&&a.state==='reviewed')-Number(b.state==='reviewed'));
    render('teaching',title+(enrollment?.toolbar()||'')+(mentoring?.launch()||'')+(checks?checks.launch(true):'')+waitingClasses()+`<div class="panel manage">${courseSelect()}
      ${selected.trial?`<div class="practice-intro"><h2>Words Worth Keeping</h2><p>Open My courses to try Investigations 2–10 in any order. Your practice is private and stays separate from every class.</p>${tabNote()?'<p class="wNote">'+tabNote()+'</p>':''}
      ${btn('practice','Open as a student','primary')}</div>`:teaching.programs.length?programSelect():'<p>No course materials are available.</p>'}</div>
      ${pacingPanel()}
      ${window.studyII.review()}
      ${reportUI.roster(reports)}
      <section class="group" id="reviewQueue"><h2>Student work</h2><p>Part scores guide instruction here. Use the assessment inbox for selected gradebook work. Private journals stay out of reports.</p>
      ${queue.map((w,i)=>`<details class="review"><summary><strong>${html(w.name)}</strong> ${html(w.title)} ${pill(w)}</summary>
        <p><strong>Evidence to look for</strong> · ${html(w.rubric)}</p>${responses(w.answers)}
        ${queueDecision(w,i)}</details>`).join('')||'<div class="panel">No submissions in this class yet.</div>'}</section>`);
    if($('#program'))releaseOptions();
  }
  async function start(){
    mentoring?.reset();plan?.reset();journal.clear();
    reports=[];shown=null;origin='';
    signed=!!(await api.session());
    staff=false;
    course=null;lesson=null;state=null;home=null;teaching=null;selected=null;roster=[];queue=[];
    if(!signed)return login();
    if(api.activating())return activate();
    render('loading','<p class="load">Opening your portal…</p>');
    try {
      staff=!!(await api.profile()).staff;
      if(staff){
        await teachingView(null,location.hash==='#access');
        if(enrollment&&location.hash==='#enroll'){
          history.replaceState(null,'',location.pathname);
          void enrollment.open();
        }
        if(checks&&location.hash==='#assessments'){
          history.replaceState(null,'',location.pathname);
          try{await checks.home();}catch(e){notice(e.message);}
        }
      }
      else await loadStudent();
    } catch(e){
      render('blocked',heading('School portal','We couldn’t open your account.',e.message)+btn('retry','Try again','secondary')+' '+btn('out','Sign out','primary')+
        '<p><a href="/family-portal">Family and staff sign-in</a> · <a href="/contact">Ask the school</a></p>');
    }
  }
  async function go(btnEl){
    const {act,id,i,n}=btnEl.dataset;
    if(act==='dismiss')return notice();
    if(act.startsWith('tk-'))return trailAction(act.slice(3),n);
    if(act==='out'&&api.hasPreview?.()&&!confirm('Signing out clears this tab’s staff preview work. Sign out?'))return;
    if(act==='out'&&api.journalNeedsFile()&&!confirm('Your Word Journal has changes in this tab. Sign out without downloading them? Choose Cancel to save a file first.'))return;
    if(api.saving()){
      try{await api.flush();}
      catch(e){
        if(act!=='out'||!confirm('Your latest changes are unsaved. Sign out and discard those changes?'))throw e;
        api.discardUnsaved();
      }
    }
    if(checks&&act.startsWith('ww-'))return checks.act(btnEl);
    if(checks&&place==='assess'&&!await checks.leave())return;
    if(mentoring?.dirty()&&!['mt-plan','mt-create','mt-ask'].includes(act)&&!confirm('Leave this page and discard the unsaved draft?'))return;
    if(act.startsWith('mt-'))return mentoring?.act(btnEl);
    if(act==='plan-view'&&plan?.available())return loadStudent('notebook');
    if(act.startsWith('plan-'))return plan?.act(btnEl,place==='lesson'?{enrollment:course.id,number:lesson.number}:undefined);
    if(act==='word-weaver'){location.assign('/student-portal/word-weaver/');return;}
    if(act==='practice'&&staff){
      await api.refresh();staff=false;
      home=api.home();teaching=null;selected=null;roster=[];reports=[];queue=[];shown=null;
      await journal.enter(home.name);return today();
    }
    if(act==='back-to-teaching'&&api.practice()){
      journal.clear();api.teaching();staff=true;return start();
    }
    if(act.startsWith('rp-'))return reportAction(btnEl);
    if(act==='out'){
      mentoring?.reset();plan?.reset();journal.clear();
      home=null;course=null;lesson=null;state=null;roster=[];queue=[];teaching=null;selected=null;signed=false;
      render('leaving','<p class="load">Signing out…</p>');
      try {await api.leave();} catch(e) {render('error',heading('Portal','Sign-out interrupted',e.message)+btn('out','Try signing out again','primary'));return;}
      return start();
    }

    if(act==='retry')return start();
    if(act==='brand'){
      if(!signed)return login();
      if(api.activating())return activate();
      if(place==='blocked')return start();
      return staff?teachingView(selected?.id):loadStudent();
    }
    if(['today','courses','work'].includes(act))return loadStudent(act);
    if(act==='course') {
      if(i!=null)course=home.classes[i];
      await loadStudent('course');
      return;
    }
    if(act==='map')return map();
    if(act==='open') {
      let c=home.classes[i];
      // A notebook link can outlast a release, a term or a roster change.
      if(btnEl.classList.contains('plan-part')){
        const enrollment=c.id;
        await api.refresh();home=api.home();
        c=home.classes.find(item=>item.id===enrollment);
        const part=c?.lessons.find(item=>item.number===Number(n));
        if(!part||(part.state==='new'&&next(c)!==part)){
          if(place==='notebook')plan.display();else today();
          return notice('This lesson is no longer open. Your notebook is still here.');
        }
      }
      const l=c.lessons.find(x=>x.number===Number(n));
      const data=api.read(c.id,l.number);
      course=c;lesson=l;state=data;return enterReader();
    }
    if(act==='pending-class'&&staff){
      const target=teaching.courses[Number(i)];
      if(!target||target.trial)return;
      await teachingView(target.id);
      const first=selected?.id===target.id?queue.findIndex(w=>w.state==='submitted'):-1;
      if(first<0){notice('This class has no work waiting for review.');return;}
      const detail=main.querySelectorAll('#reviewQueue > details.review')[first];
      if(detail){detail.open=true;detail.querySelector('summary').focus();}
      return;
    }
    if(act==='teaching')return teachingView(selected?.id);
    if(act==='access')return showAccess();
    if(act==='resend')return invite(i,roster[i].email,true);
    if(act==='toggle'){
      const p=roster[i];
      if(!confirm(`${p.enabled?'Pause':'Restore'} student access for ${p.name}?`))return;
      await api.staff('access',{student:p.id,account:p.account,enabled:!p.enabled});
      return showAccess();
    }
  }
  async function submit(f,button){
    if(f.classList.contains('rp-recall')){
      const pick=f.querySelector('input:checked');
      if(!pick)return notice('Choose a response first.');
      const n=Number(f.dataset.n);
      displayReport(await api.recall(shown.id,n,Number(pick.value)),n);
      if(course?.id===shown.id&&lesson?.number===n&&closed(state)){
        const saved=api.read(shown.id,n);
        state.recall=saved.recall;state.version=saved.version;
      }
      jumpReport(n);
      return;
    }
    if(f.id==='activate'){
      const {password,confirm}=f.elements;
      if(password.value!==confirm.value)return notice('Enter the same password both times.');
      await api.activate(password.value);f.reset();return start();
    }
    if(f.id==='signIn'){
      const email=f.elements.email.value.trim(),password=f.elements.password.value;
      f.elements.password.value='';
      await api.enter(email,password);return start();
    }

    if(f.id==='pacing')return savePace(f);
    if(f.id==='program'){
      const through=Number(f.elements.through.value),program=f.elements.program.value;
      if(!selected.program&&!through)throw new Error('Choose at least one lesson before assigning a new course.');
      const count=selected.individualCount||0;
      const scope=through?(count?` This sets the class default. ${count===1?'One student keeps an individual limit.':count+' students keep their individual limits.'}`:' This applies to the whole class.'):' All students will pause. Saved work and individual settings will be kept.';
      if(!confirm(`${through?'Assign parts 1–'+through:'Hide all parts'} for ${selected.name} · ${selected.term}?${scope}${!selected.program?' This links the shared materials for the term.':''}`))return;
      await api.staff('release',{course:selected.id,program,through,...(Number.isSafeInteger(selected.paceVersion)?{paceVersion:selected.paceVersion}:{})});
      await teachingView(selected.id);notice('Part availability updated.',true);return;
    }
    if(f.classList.contains('invite'))return invite(f.dataset.i,f.elements.email.value.trim());
    if(f.classList.contains('reviewForm')){
      const p=reportPart(f);
      const w=f.dataset.part?queue.find(w=>w.enrollment===shown.id&&w.number===p.n):queue[f.dataset.i];
      const feedback=f.elements.feedback.value.trim(),result=button?.value;
      if(!w||!['revise','reviewed'].includes(result))throw new Error('Choose Return for revision or Send review.');
      if(result==='revise'&&!feedback)throw new Error('Give a specific revision note first.');
      if(result==='reviewed'&&f.elements.percent.value==='')throw new Error('Enter a score or use the suggested score.');
      const percent=result==='reviewed'?Number(f.elements.percent.value):null;
      const participation=result==='reviewed'&&f.elements.participation.value!==''?Number(f.elements.participation.value):null;
      await api.staff('review',{course:selected.id,enrollment:w.enrollment,number:w.number,version:w.version,
        state:result,percent,feedback,participation,ratings:reportUI.ratings(f)});
      if(f.dataset.part){
        const old=shown.id;
        ({queue,reports}=await api.staff('bundle',{course:selected.id}));
        displayReport(reports.find(r=>r.id===old),p.n);jumpReport(p.n);
      }else await teachingView(selected.id);
      notice(result==='revise'?'Returned for revision.':'Review saved.',true);
    }
  }
  document.addEventListener('click',e=>{
    const rosterAction=e.target.closest('[data-enroll]');
    if(rosterAction&&staff&&enrollment&&!busy){
      void enrollment.open(rosterAction.dataset.enroll,selected?.trial?'':selected?.id,rosterAction.dataset.pupil);
      return;
    }
    const word=e.target.closest('[data-wj]');
    if(word&&!word.disabled){run(()=>journal.action(word));return;}
    const el=e.target.closest('[data-act]');
    if(el&&!el.disabled)run(()=>go(el));
  });
  document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target,e.submitter));});

  document.addEventListener('change',e=>{
    if(e.target.hasAttribute('data-rating')){
      const f=e.target.closest('form');reportUI.update(f,reportPart(f));
    }
    if(e.target.closest('#pacing'))showPacePreview(e.target.closest('#pacing'));
    if(e.target.id==='which'){
      const index=Number(e.target.value);
      e.target.value=String(teaching.courses.indexOf(selected));
      run(()=>teachingView(teaching.courses[index].id));
    }
    if(e.target.name==='program')releaseOptions();
  });
  window.addEventListener('beforeunload',e=>{
    if(mentoring?.dirty()||checks?.dirty()||plan?.pending()||journal.pending()||api.journalNeedsFile()||dirt||api.issue()||api.saving()) {e.preventDefault();e.returnValue=true;}
  });
  api.watch();
  run(async()=>{
    try { await start(); } catch(e) { login(); throw e; }
  });
})();
