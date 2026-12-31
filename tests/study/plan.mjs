// Fictional identities only. Run from the website root with the study test dependencies.
import {Window} from 'happy-dom';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {db,sql,id,role,deny,call,seed,release,reports,enrollment} from './setup.mjs';
const read=path=>readFileSync(path,'utf8');
const migration=read('supabase/migrations/20261231231123_student_study_plans.sql');
const plan=(action,args={})=>call('studyPlan',{action,...args});
const no=fn=>deny(fn,'42501');
const invalid=fn=>deny(fn,'22023');
const blank={version:0,questions:[],recent:[],focus:null};
const step={goal:'Explain a signal.',step:'Try two sounds.',when:'break'};
const subject='How does a knock become a signal?';

async function checkDatabase(){
  // Mismatched installations must remain unchanged.
  await assert.rejects(db.exec(migration),/individual pacing release/);
  await db.exec('rollback');
  assert.equal(await sql("select to_regclass('zion_study.study_plans') v"),null);
  for(const m of ['20261227201627_zion_investigations_7_to_10.sql','20261231173358_wwk_assessments.sql','20261231224630_wwk_individual_pacing.sql'])
    await db.exec(read('supabase/migrations/'+m));
  await seed();await role(2);await release(8);
  await role(4);assert.equal((await call('session')).studyPlan,undefined);
  const prior=await call('home');
  await db.exec('reset role');await db.exec(migration);await db.exec(migration);
  await db.exec(read('supabase/migrations/20261231232425_wwk_assessment_pacing.sql'));
  const audit=read('scripts/verify-production.sql').split("('Student study plans',")[1].split("('Private word journal',")[0];
  assert.equal(await sql('select ('+audit.trim().slice(0,-2)+') v'),true);
  await role(4,'anon');await no(()=>plan('read'));
  for(const actor of [1,2,3,5,6]){
    await role(actor);
    await no(()=>plan('read',{pupil:id(14)}));
    await no(()=>plan('set',{pupil:id(14),version:0,...step}));
    if([1,2,6].includes(actor))assert.equal((await call('session')).studyPlan,false);
  }
  await role(4);
  assert.equal((await call('session')).studyPlan,true);
  assert.deepEqual(await call('home'),prior);
  await no(()=>sql('select * from zion_study.study_plans'));
  await no(()=>sql('select zion_study.study_plan($1,$2)',[id(15),{action:'read'}]));
  assert.deepEqual(await plan('read'),blank);
  for(const args of [{enrollment:id(25),number:1},{enrollment,number:2},{enrollment,number:9},{enrollment,number:0},{number:1},{enrollment}]){
    await no(()=>plan('ask',{version:0,text:subject,...args}));
    await no(()=>plan('set',{version:0,...step,...args}));
  }
  for(const text of [null,false,3,' \n ','x'.repeat(241),{}])await invalid(()=>plan('ask',{version:0,text}));
  for(const key of ['goal','step','when'])await invalid(()=>plan('set',{version:0,...step,[key]:''}));
  await invalid(()=>plan('reflect',{version:0,decision:'met',note:''}));
  await db.exec('reset role');
  assert.equal(await sql('select count(*)::int v from zion_study.study_plans'),0);
  await sql('update auth.users set email_confirmed_at=now() where id=$1',[id(5)]);
  await role(4);
  const added=await plan('ask',{version:0,enrollment,number:1,text:subject,pupil:id(15),ignore:'discard'});
  const question=added.questions[0].id;
  assert.deepEqual(added.questions[0].source,{enrollment,number:1});
  assert.equal(added.questions[0].ignore,undefined);
  await deny(()=>plan('remove',{version:0,question}),'40001');
  await role(5);
  assert.deepEqual(await plan('read',{pupil:id(14)}),blank);
  await invalid(()=>plan('edit',{version:0,question,text:'Other'}));
  await invalid(()=>plan('set',{version:0,question,...step}));
  await role(4);
  const placed=await plan('set',{version:1,...step,question});
  assert.equal(placed.focus.question,question);
  await invalid(()=>plan('remove',{version:2,question}));
  const updated=await plan('edit',{version:2,question,text:'δοκιμή · אוֹר',enrollment:id(25),number:8});
  assert.deepEqual(updated.questions[0].source,added.questions[0].source);
  await invalid(()=>plan('reflect',{version:3,decision:'change',note:'Try again',step:'  '}));
  const newStep='Ask a friend to listen.';
  const changed=await plan('reflect',{version:3,decision:'change',note:'Different guesses.',step:newStep});
  assert.equal(changed.focus.step,newStep);
  assert.equal(changed.recent[0].step,step.step);
  for(let i=0;i<6;i++)await plan('reflect',{version:i+4,decision:'continue',note:'Pass '+i});
  const finished=await plan('reflect',{version:10,decision:'met',note:'I can explain.'});
  assert.equal(finished.focus,null);
  assert.equal(finished.recent.length,5);
  assert.equal(finished.recent.at(-1).note,'Pass 2');
  assert.deepEqual(await call('home'),prior); // No grade, submission, release or automatic mastery change.
  await role(2);
  for(const payload of [await call('courses'),await reports(),await call('home')])
    assert.doesNotMatch(JSON.stringify(payload),/δοκιμή|Different guesses|I can explain|Explain a signal/);
  await release(0);
  await role(4);
  await no(()=>plan('set',{version:11,...step,enrollment,number:1}));
  assert.deepEqual(await plan('read'),finished);
  const removed=await plan('remove',{version:11,question});
  assert.equal(removed.questions.length,0);
  const cleared=await plan('clearRecent',{version:12});
  assert.deepEqual(cleared,{...blank,version:13});
  await role(1);await call('access',{student:id(14),account:id(4),enabled:false});
  await role(4);await no(()=>plan('read'));
  await role(1);await call('access',{student:id(14),account:id(4),enabled:true});
  await role(2);await release(8);
  await role(5);
  for(let i=0;i<20;i++)await plan('ask',{version:i,text:'字'.repeat(240)});
  await invalid(()=>plan('ask',{version:20,text:'Over the limit'}));
  assert.equal((await plan('read')).questions.length,20);
  await db.exec('reset role');
  assert.equal(await sql('select count(*)::int v from zion_study.study_plans'),2);
  await db.exec(migration);await role(4);
  assert.deepEqual(await plan('read'),cleared);
}

async function checkPortal(){
  const w=new Window({url:'https://example.invalid/student-portal',settings:{
    disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true}});
  const d=w.document, el=s=>d.querySelector(s);
  const page=read('student-portal.html');
  d.body.innerHTML=page.split('<body data-learning-page="student">')[1].split('<script')[0];
  d.body.dataset.learningPage='student';
  w.structuredClone=structuredClone;
  w.confirm=()=>true;
  let signed=true,offline=false;
  w.supabase={createClient:()=>({auth:{
    getSession:async()=>({data:{session:signed?{user:{id:id(4)}}:null}}),onAuthStateChange(){},
    signOut:async()=>{signed=false;return {};}
  },rpc:async(name,{op,args})=>{
    if(name==='zion_word_journal')return {data:await sql('select public.zion_word_journal($1,$2) v',[op,args])};
    if(name==='zion_wwk')return {data:await sql('select public.zion_wwk($1,$2) v',[op,args])};
    assert.equal(name,'zion_study');
    if(offline&&op==='studyPlan')return {error:{message:'offline'}};
    try{return {data:await call(op,args)};}catch(error){return {error};}
  }})};
  const wait=async()=>{
    for(let i=0;i<500;i++){
      await new Promise(r=>setTimeout(r,3));
      if(!d.body.hasAttribute('aria-busy')&&!el('#plan-form button[disabled]'))return;
    }
    throw Error('Portal stayed busy.');
  };
  const click=async s=>{
    const target=el(s);assert.ok(target,s+' missing. '+el('#notice').textContent);
    target.click();await wait();
  };
  const type=(s,value)=>{
    const target=el(s);assert.ok(target,s+' missing');
    target.value=value;
    target.dispatchEvent(new w.Event(target.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  const submit=async(fails=false)=>{
    await click('#plan-form [type=submit]');
    if(fails)assert.ok(el('#plan-form [role=alert]:not([hidden])'));
    else assert.ok(!el('#plan-form'),el('#plan-form [role=alert]')?.textContent);
  };
  const start=async()=>{
    await click('[data-act=plan-build]');
    type('[name=goal]',step.goal);type('[name=step]',step.step);
  };
  const reopen=async()=>click('nav [data-act=today]');
  try{
    for(const [,path] of page.matchAll(/<script src="\/([^"?]+)/g))if(!path.includes('supabase-'))vm.runInContext(read(path),w);
    await wait();
    assert.ok(el('.plan-today'));
    await click('.hub-next [data-act=open]');
    const field='textarea[data-field]';
    type(field,'My own class answer');
    const original=el(field);
    await click('[data-act=plan-ask]');
    const prompt='Could a sign <img src=x> mean two different things?';
    type('[name=text]',prompt);
    offline=true;await submit(true);
    assert.equal(el('[name=text]').value,prompt);
    offline=false;await submit();
    assert.equal(el(field),original);assert.equal(original.value,'My own class answer');
    await reopen();assert.equal(el('.plan-seed p').textContent,prompt);assert.ok(!el('.plan-seed img'));
    await click('.plan-seed button');
    assert.match(el('select[name=target]').value,/^question\//);
    type('[name=goal]',step.goal);type('[name=step]',step.step);await submit();
    await reopen();assert.equal(el('.plan-focus h2').textContent,step.goal);
    await click('[data-act=plan-look]');
    type('[name=decision]','change');type('[name=step]','Play the sound for a friend.');
    type('[name=note]','We heard different things.');await submit();
    await click('[data-act=plan-view]');
    assert.match(el('.plan-recent').textContent,/We heard different things/);
    assert.match(el('.plan-focus').textContent,/Play the sound/);
    await click('[data-act=plan-council]');
    assert.equal(el('#council-question').textContent,prompt);
    assert.doesNotMatch(el('.plan-council').textContent,/Play the sound|We heard different things|My own class answer/);
    assert.ok(!el('.plan-council img'));await click('.plan-council button');
    await click('.plan-question .plan-part');assert.equal(el(field).value,'My own class answer');
    assert.match(el('.plan-reminder').textContent,/Play the sound/);
    await click('.plan-reminder [data-act=plan-look]');
    type('[name=decision]','change');type('[name=step]','Listen with fresh ears.');await submit();
    assert.match(el('.plan-reminder').textContent,/Listen with fresh ears/);
    assert.equal(el(field).value,'My own class answer');
    await reopen();
    // A stale form must never overwrite another tab's plan.
    await start();const current=await plan('read');await plan('ask',{version:current.version,text:'A second question'});
    await submit(true);assert.match(el('#plan-form [role=alert]').textContent,/notebook has changed/);
    assert.equal(el('[name=goal]').value,step.goal);
    await click('[data-cancel]');await reopen();
    await role(2);await release(0);await role(4);
    await click('.plan-part');assert.match(el('#notice').textContent,/no longer open/);
    assert.ok(!el('.plan-part'));assert.match(el('.plan-focus').textContent,/unavailable/);
    await click('[data-act=plan-view]');assert.equal(d.querySelectorAll('.plan-question').length,2);
    assert.equal(el('.plan-question .plan-part'),null);
    await click('[data-act=plan-look]');type('[name=decision]','pause');await submit();
    await click('[data-act=plan-remove]');await submit();assert.equal(d.querySelectorAll('.plan-question').length,1);
    await start();assert.equal(el('select[name=target]').value,'own');await submit();
    await role(2);await release(8);await role(4);
    offline=true;await reopen();
    assert.ok(el('.hub-next [data-act=open]'));assert.match(el('.plan-today').textContent,/couldn’t open/);
    offline=false;await reopen();assert.equal(el('.plan-focus h2').textContent,step.goal);
    // A teacher's request stays visible beside a student's separate goal.
    await db.exec('reset role');
    await sql("update zion_study.work set body=body||jsonb_build_object('state','revise','feedback','Show another example.') where scope=$1 and part=1",[enrollment]);
    await role(4);await reopen();
    assert.match(el('.plan-feedback').textContent,/Show another example/);
    assert.match(el('.hub-next [data-act=open]').textContent,/revision/);
    assert.equal(el('.plan-today h2').textContent,step.goal);
    await click('[data-act=work]');await click('[data-act=plan-view]');
    assert.ok(el('.plan-question .plan-part'));
    await click('[data-act=out]');assert.equal(el('.plan-grid'),null);
    assert.doesNotMatch(d.body.textContent,/My own class answer|We heard different things|Could a sign/);
    for(const store of [w.sessionStorage,w.localStorage])
      for(let i=0;i<store.length;i++)assert.doesNotMatch(store.getItem(store.key(i)),/We heard different things|Could a sign/);
  }finally{await w.happyDOM.close();}
}
try{
  await checkDatabase();
  await checkPortal();
  console.log('PASS private plans, versions, enrollment, limits, review independence, questions, retry and continued lessons.');
}finally{await db.close();}
