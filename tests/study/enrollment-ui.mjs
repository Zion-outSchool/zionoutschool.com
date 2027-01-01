// Use the real portal, authenticated RPCs and fictional users on a fresh local database.
import {readFileSync,existsSync} from 'node:fs';
import {Window} from 'happy-dom';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {db,sql,id,role,seed,course,call} from './setup.mjs';
const read=f=>readFileSync(f,'utf8');
const delay=n=>new Promise(resolve=>setTimeout(resolve,n));
const migrations=['20261227201627_zion_investigations_7_to_10','20261231173358_wwk_assessments',
  '20261231224630_wwk_individual_pacing','20261231231123_student_study_plans',
  '20261231232425_wwk_assessment_pacing','20270101001357_portal_class_enrollment'];
let w,d;
const $=s=>d.querySelector(s);
const action=k=>`[data-roster-action="${k}"]`;
const launch=k=>`[data-enroll="${k}"]`;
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
  assert(['zion_enrollment','zion_wwk','zion_study','zion_word_journal','zion_study_plan'].includes(name),name);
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
  w.structuredClone=structuredClone;
  w.supabase={createClient:()=>({auth,rpc})};
  for(const [,src] of html.matchAll(/src="\/(student\/[a-z]+\.js)/g))vm.runInContext(read(src),w);
  await wait(()=>!d.body.hasAttribute('aria-busy'));
}
async function confirm(heading){
  await wait(()=>$(action('save')));
  click(action('save'));
  await wait(()=>$('#er-heading')?.textContent===heading);
  click(action('close'));await delay(12);
}
try{
  const src=read('supabase_communications.sql');
  await db.exec(src.slice(src.indexOf('create or replace function public.communication_staff_can_access'),
    src.indexOf('drop policy if exists communication_threads_read')));
  await db.exec(read('supabase_classroom_access.sql'));
  for(const m of migrations){
    const f='supabase/migrations/'+m+'.sql';
    if(existsSync(f))await db.exec(read(f));
  }
  await seed();
  await open(6);
  click(launch('new'));await wait(()=>$('#er-program'));
  fill('#er-program','words');fill('#er-term','Spring 2027');
  assert.equal($('#er-name').value,'Words Worth Keeping');
  fill('#er-names','Pupil4 Test','input');
  click(action('review'));click(action('back'));assert.equal($('#er-names').value,'Pupil4 Test');
  click(action('review'));await confirm('Class created');
  await open(1);
  await wait(()=>$(launch('requests')).textContent.includes('(1)'));
  click(launch('requests'));await wait(()=>$('[data-request] select'));
  assert.equal($('[data-request] select').value,'');
  fill('[data-request] select',id(14));click(action('match'));await confirm('Request approved');
  await open(4);
  assert(!$(launch('class')));assert.equal((await call('home')).find(c=>c.name==='Words Worth Keeping').through,8);
  await open(2,'#enroll');
  await wait(()=>$('#er-course'));assert.equal($('#er-course').value,'');
  fill('#er-course',course);
  assert.equal(d.querySelectorAll('#er-options input:disabled').length,2);
  click(action('new'));fill('#er-name','Latin');fill('#er-term','Spring');
  fill('#er-find','Pupil4','input');click(action('all'));
  assert.equal($('#er-count').textContent,'1 selected');
  click(action('review'));await confirm('Class created');
  await open(1,'#access');
  await wait(()=>$('[data-memberships="'+id(14)+'"]')?.textContent.includes('Latin'));
  click('[data-pupil="'+id(15)+'"]');await wait(()=>$('#er-options'));
  for(const box of d.querySelectorAll('#er-options input:not(:disabled)'))box.click();
  assert.equal($('#er-count').textContent,'2 selected');
  click(action('review'));click(action('save'));await wait(()=>$('#er-heading')?.textContent==='Roster updated');
  assert.match($('.er-dialog').textContent,/Invitation pending/);
  assert.equal(await sql('select count(*)::int v from gradebook_enrollments where student_id=$1',[id(15)]),3);
  assert.equal(await sql('select count(*)::int v from gradebook_marks'),0);
  console.log('Portal UI passed. Create → request → explicit match → student access, group filter, back, duplicates, multiple classes and pending invitation.');
}catch(e){console.error(e.message,e.stack?.split('\n').slice(0,5));process.exitCode=1;}
finally{if(w)await w.happyDOM.abort();await db.close();}
