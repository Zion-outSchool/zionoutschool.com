// Use the real portal, authenticated RPCs and fictional users on a fresh local database.
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {db,sql,id,role,seed,course,call,enrollment,release,deny,program} from './setup.mjs';
const read=f=>readFileSync(f,'utf8');
const delay=n=>new Promise(resolve=>setTimeout(resolve,n));
const migrations=['20261227201627_zion_investigations_7_to_10','20261231173358_wwk_assessments',
  '20261231224630_wwk_individual_pacing','20261231231123_student_study_plans',
  '20261231232425_wwk_assessment_pacing','20270101001357_portal_class_enrollment'];
let w,d;
const $=s=>d.querySelector(s);
const click=s=>{const b=$(s);assert(b&&!b.disabled,'Missing or disabled '+s);b.click();};
function fill(s,v,type='change'){
  const field=$(s);assert(field,s);field.value=v;
  field.dispatchEvent(new w.Event(type,{bubbles:true}));
}
async function wait(fn){
  for(let i=0;i<400;i++){await delay(6);if(fn())return;}
  throw Error('Timed out '+fn+' '+($('.er-dialog')?.textContent||$('#notice')?.textContent||$('#gradebook-status')?.textContent));
}
async function rpc(name,{op,args}){
  assert(['zion_mentoring','zion_enrollment','zion_wwk','zion_study','zion_word_journal','zion_study_plan'].includes(name),name);
  try{return {data:await sql('select public.'+name+'($1,$2) v',[op,args])};}
  catch(error){return {error};}
}
async function open(n,hash=''){
  if(w)await w.happyDOM.abort();
  await role(n);
  w=new Window({url:'https://example.invalid/student-portal'+hash,settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
  d=w.document;
  const session={user:{id:id(n)}};
  const auth={getSession:async()=>({data:{session}}),onAuthStateChange(){}};
  const html=read('student-portal.html');
  d.body.innerHTML=html.split('<body data-learning-page="student">')[1].split('<script')[0];
  w.confirm=()=>true;
  w.structuredClone=structuredClone;
  w.supabase={createClient:()=>({auth,rpc})};
  for(const [,src] of html.matchAll(/src="\/(student\/[a-z]+\.js)/g))vm.runInContext(read(src),w);
  await wait(()=>!d.body.hasAttribute('aria-busy'));
}

const act=(op,args={})=>sql('select public.zion_mentoring($1,$2) v',[op,args]);
const wwk=(op,args={})=>sql('select public.zion_wwk($1,$2) v',[op,args]);
const enroll=args=>sql("select public.zion_enrollment('save',$1) v",[args]);
const work={step:0,furthest:0,state:'started',models:{},tries:{},fields:{start:'draft'},checks:{},evidence:{},journal:'hidden notebook'};
const bank={edition:'WWK-11-1'};
for(const n of [1,2,3,4,5])for(const f of ['A','B'])bank['Q'+n+f]={items:Array(5).fill('Fictional '+n+f),key:Array(5).fill('Private key')};
const mt=k=>`[data-act="mt-${k}"]`;
const ww=k=>`[data-act="ww-${k}"]`;
const audit=read('scripts/verify-production.sql').split("('Mentoring and first reading',")[1].split("('Student study plans',")[0].trim().slice(0,-2);
const migration=read('supabase/migrations/20270101005142_mentoring_and_first_reading.sql');
try{
  const src=read('supabase_communications.sql');
  await db.exec(src.slice(src.indexOf('create or replace function public.communication_staff_can_access'),
    src.indexOf('drop policy if exists communication_threads_read')));
  await db.exec(read('supabase_classroom_access.sql'));
  for(const m of migrations)await db.exec(read('supabase/migrations/'+m+'.sql'));
  await seed();await db.exec('reset role;update auth.users set email_confirmed_at=now()');
  await role(2);await release(8);
  await role(4);await call('save',{enrollment,number:1,version:0,work});
  await role(2);await wwk('enable',{course,confirm:true});
  await wwk('bank',{course,bank});
  assert.equal(await sql('select ('+audit+') v'),false);
  await db.exec('reset role');await db.exec(migration);await db.exec(migration);
  assert.equal(await sql('select ('+audit+') v'),true);
  assert.equal(await sql('select count(*)::int v from wwk.form_sets'),1);
  await role(4);
  const before=(await call('home'))[0];
  assert.equal(before.entry,null);assert.equal(before.parts[1].state,'started');
  assert((await call('session')).mentoring);
  await deny(()=>act('board'),'42501');await deny(()=>act('library'),'42501');
  await deny(()=>act('status'),'42501');
  await deny(()=>act('plan',{enrollment}),'42501');
  await deny(()=>act('ask',{enrollment:id(25),reason:'help',version:0}),'42501');
  await deny(()=>db.query('select * from mentoring.commitments'),'42501');
  await deny(()=>db.query('select * from wwk.form_sets'),'42501');
  await role(3);await assert.rejects(()=>act('board'));
  await role(4,'anon');await deny(()=>act('board'),'42501');
  await role(6);assert.deepEqual((await act('board')).roster,[]);
  await deny(()=>act('direct',{enrollment:id(25)}),'42501');
  await role(2);
  const fresh=(await enroll({create:{name:'Languages',term:'Winter',teacher:id(2),through:8},students:[id(14),id(15)]})).created;
  await wwk('enable',{course:fresh,confirm:true});
  const initial=await act('board');
  assert.doesNotMatch(JSON.stringify(initial),/Private key|hidden notebook/);
  const [a,b]=initial.roster.filter(c=>c.course===fresh);
  assert.equal(a.entry,'decide');assert.equal(b.entry,'decide');
  const base={course:fresh,id:a.id};
  await assert.rejects(()=>wwk('release',{...base,code:'Q1',form:'A',version:0}),/first reading/);
  await act('reuseForms',{course:fresh,source:course});assert((await wwk('class',{course:fresh})).digital);
  await assert.rejects(()=>act('reuseForms',{course:fresh,source:course}),/existing forms/);
  await role(4);
  assert.equal((await call('home')).find(c=>c.id===a.id).through,0);
  await assert.rejects(()=>call('save',{enrollment:a.id,version:0,number:1,work}),/first reading/);
  await open(2);
  click(mt('board'));await wait(()=>$(mt('detail')));
  const select=p=>click(mt('detail')+`[data-id="${p.id}"]`);
  select(b);await delay(10);click(mt('direct'));await wait(()=>$('#notice')?.textContent.includes('Lessons are open'));
  assert(!(await wwk('inbox')).some(j=>j.id===b.id));
  await deny(()=>act('direct',{enrollment:b.id}),'40001');
  click('#main '+mt('board'));await wait(()=>$(mt('detail')));select(a);await delay(10);
  click(mt('invite'));await wait(()=>$('#ww-invite'));
  fill('#ww-invite','Read this fictional passage.','input');click(ww('release'));
  await wait(()=>$('#notice').textContent.includes('Invitation'));
  await open(4);
  assert.equal($('.hub-next [data-act]').dataset.act,'mt-first');
  click(mt('first'));await wait(()=>$('#ww-a0'));
  fill('#ww-a0','I noticed the sound change.','input');fill('#ww-a1','Does the meaning change?','input');
  click(ww('submit'));await wait(()=>$('#main [data-act=today]'));
  click('#main [data-act=today]');await wait(()=>$('.hub-next'));
  const current=(await call('home')).find(c=>c.id===a.id);
  assert.equal(current.entry,null);assert.equal(current.through,8);
  assert.equal((await wwk('read',base)).work.R.state,'submitted');
  const card=[...d.querySelectorAll('[data-act=course]')].find(el=>el.textContent.includes('Languages'));
  assert(card);card.click();await wait(()=>$(mt('ask')));
  fill('#mt-question','Could I follow a name through two languages?','input');
  click(mt('ask')+'[data-reason=interest]');await wait(()=>$('#notice').textContent.includes('request'));
  await deny(()=>act('ask',{enrollment:a.id,version:0,reason:'help'}),'40001');
  await open(2);
  await wait(()=>$('#mt-count').textContent.includes('1 student request'));
  click(mt('board'));await wait(()=>$(mt('detail')));
  click(mt('filter')+'[data-filter=grow]');await delay(10);select(a);await delay(10);
  assert.match($('.mt-signal').textContent,/follow a name/);
  const today=(await act('board')).today;
  fill('#mt-intent','explore');fill('#mt-observed','Staff note <private>','input');
  fill('#mt-step','Bring a new example from your reading.','input');fill('#mt-due',today);
  w.confirm=()=>false;click(mt('plan'));await delay(15);assert.equal((await act('status')).requests,1);
  w.confirm=()=>true;click(mt('plan'));await wait(()=>$('#notice').textContent.includes('Next step shared'));
  assert.deepEqual(await act('status'),{due:1,requests:0});
  await deny(()=>act('close',{enrollment:a.id,version:1}),'40001');
  await role(6);await deny(()=>act('close',{enrollment:a.id,version:2}),'42501');
  await open(4);
  assert.match($('.mt-message').textContent,/Bring a new example/);
  assert.doesNotMatch(JSON.stringify(await call('home')),/Staff note|private>|explore|Private key|follow a name/);
  await act('ask',{enrollment:a.id,version:2,reason:'help'});
  await role(5);assert.doesNotMatch(JSON.stringify(await call('home')),/Bring a new example/);
  assert.equal((await call('home')).find(c=>c.id===b.id).through,8);
  await role(2);
  await act('close',{enrollment:a.id,version:3});
  const person=(await act('board')).roster.find(p=>p.id===a.id);
  assert.equal(person.request,'help');assert.equal(person.step,null);assert.equal(person.observed,null);
  await act('resolve',{enrollment:a.id,version:person.version});
  assert.equal((await act('status')).requests,0);
  await role(4);await deny(()=>act('resolve',{enrollment:a.id,version:person.version}),'42501');
  await role(2);
  console.log('PASS first reading, response, help, privacy, role checks, stale writes and intentional direct start.');

  // Each quiz release keeps its own prompts. No key or alternate is sent to a student.
  await call('release',{course:fresh,through:16,program,paceVersion:(await call('courses')).find(c=>c.id===fresh).paceVersion});
  await wwk('release',{course:fresh,id:b.id,code:'Q1',form:'A',version:0});
  await role(5);
  const attempt=(await wwk('read',{course:fresh,id:b.id})).work.Q1;
  assert.equal(attempt.items[0],'Fictional 1A');
  assert.doesNotMatch(JSON.stringify(attempt),/Private key|Fictional 1B/);
  await role(2);
  const observation={...base,skill:'Find a headword',seq:0,date:today,sample:'First sample',note:'Used the stem.',step:'Try an index',tool:'Student',level:2,fresh:true};
  await wwk('observe',observation);
  await wwk('observe',{...observation,skill:'Initiative',note:'Unprompted comparison',level:null});
  const evidence=(await act('board')).roster.find(r=>r.id===a.id).skills;
  assert.equal(evidence.length,2);
  assert.equal(evidence.find(s=>s.skill==='Initiative').level,null);
  await role(4);
  assert.doesNotMatch(JSON.stringify(await wwk('read',base)),/Unprompted comparison/);
  await role(2);
  const create=(name,through=0)=>enroll({create:{name,teacher:id(2),term:'Spring',through},students:[id(14)]}).then(r=>r.created);
  const art=await create('Art'),math=await create('Mathematics'),other=await create('More words',8);
  await wwk('enable',{course:other,confirm:true});
  await wwk('bank',{course:other,bank:{...bank,Q1A:{...bank.Q1A,items:Array(5).fill('New fictional prompt')}}});
  assert((await wwk('class',{course:other})).digital);
  await assert.rejects(()=>wwk('bank',{course:other,bank}),/already/);
  await open(2);click(mt('library'));await wait(()=>$('#mt-title'));
  const draft={title:'Study of <scale>',opening:'What stays the same?',directions:'Compare two objects at different scales.',evidence:'Bring one drawing and your question.'};
  for(const [key,content] of Object.entries(draft))fill('#mt-'+key,content,'input');
  click(mt('create'));await wait(()=>$('#mt-guide')?.value);
  const guide=$('#mt-guide').value;
  assert.match($('#mt-preview').textContent,/<scale>/);
  assert(!$('#mt-preview scale'));
  const link='https://classroom.google.com/c/test/a/1/details';
  fill('#mt-class',art);fill('#mt-url',link);
  click(mt('attach'));await wait(()=>$('#notice').textContent.includes('available in Art'));
  await deny(()=>act('attach',{course:art,guide,version:0}),'40001');
  await deny(()=>act('attach',{course,guide,version:0}),'42501');
  await deny(()=>act('attach',{course:math,guide,version:0,link:'https://classroom.google.com.example.invalid/'}),'22023');
  await act('attach',{course:math,guide,version:0,link:''});
  await assert.rejects(()=>call('release',{course:math,through:8,program,paceVersion:0}),/guided study/);
  assert.equal((await call('courses')).find(c=>c.id===art).studyTitle,draft.title);
  assert.equal((await sql("select public.zion_enrollment('list','{}') v")).courses.find(c=>c.id===art).studyTitle,draft.title);
  const catalog=await act('library');
  assert.equal(catalog.guides.length,1);
  assert.equal(catalog.courses.filter(c=>c.guide===guide).length,2);
  assert.doesNotMatch(JSON.stringify(catalog),/Private key|Fictional 1A/);
  await role(6);
  assert.equal((await act('library')).guides.length,0);
  await deny(()=>act('attach',{course:math,guide,version:1}),'42501');
  await role(5);assert.doesNotMatch(JSON.stringify(await call('home')),/Study of/);
  await open(4);
  const courses=await call('home'),artwork=courses.find(c=>c.name==='Art');
  assert.equal(artwork.study.id,guide);
  assert.equal(courses.find(c=>c.name==='Mathematics').study.link,null);
  click(`.card[data-i="${courses.indexOf(artwork)}"]`);
  await wait(()=>$('.mt a'));
  assert.equal($('.mt a').href,link);
  await act('ask',{enrollment:artwork.id,reason:'show',version:0});
  await role(2);assert((await act('board')).roster.some(p=>p.id===artwork.id&&p.request==='show'));
  await act('attach',{course:math,version:1,guide:null});
  await call('release',{course:math,through:8,program,paceVersion:0});
  await role(4);assert.equal((await call('home')).find(c=>c.name==='Art').study.id,guide);
  await db.exec('reset role');
  assert.equal(await sql('select count(*)::int v from wwk.form_sets'),2);
  assert.equal(await sql('select count(*)::int v from gradebook_marks'),0);
  console.log('PASS ungraded initiative, reused private forms, study library, enrollment isolation, per-class links and no grades.');
}catch(e){console.error(e.message,e.code,e.where,e.stack?.split('\n').slice(0,5));process.exitCode=1;}
finally{if(w)await w.happyDOM.abort();await db.close();}