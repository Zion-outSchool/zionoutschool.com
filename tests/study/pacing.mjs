// No production access. Check the upgrade against the prior schema and existing work.
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Window} from 'happy-dom';
import vm from 'node:vm';
import {db,sql,id,role,deny,call,seed,course,enrollment,program,release,reports} from './setup.mjs';
const read=f=>file(f,'utf8');
const no=f=>deny(f,'42501');
const other=id(25),secondCourse=id(31),otherSection=id(26);
const migration=read('supabase/migrations/20261231224630_wwk_individual_pacing.sql');
const info=async()=>(await call('courses')).find(c=>c.id===course);
const pace=(enrollments,through,paceVersion,extra={})=>call('pace',{enrollments,through,program,course,paceVersion,...extra});
const cfg=async (enrollments,through)=>pace(enrollments,through,(await info()).paceVersion);
const change=async through=>call('release',{program,course,through,paceVersion:(await info()).paceVersion});
const current=async e=>(await call('home')).find(x=>x.id===e);
const draft={step:0,furthest:0,state:'started',models:{},tries:{},fields:{start:'draft'},checks:{},evidence:{},journal:'private entry'};
const save=(e,number,version=0)=>call('save',{enrollment:e,number,version,work:draft});

async function checkDatabase(){
  await db.exec(read('supabase/migrations/20261227201627_zion_investigations_7_to_10.sql'));
  await seed();
  await role(2);await release(8);
  await role(4);await save(enrollment,1);
  await db.exec('reset role');
  await db.exec(migration);
  await db.exec(migration);
  assert.equal(await sql('select count(*)::int v from zion_study.individual_releases'),0);
  await db.exec("update auth.users set email_confirmed_at=now()");
  await sql(`insert into gradebook_courses(id,teacher_id,name,term,weighting,missing_is_zero,categories,scale)
    select $1,$2,name,'Fall',weighting,missing_is_zero,categories,scale from gradebook_courses where id=$3`,[secondCourse,id(6),course]);
  await sql('insert into gradebook_enrollments(id,course_id,student_id,grade_level,credits) values($1,$2,$3,$4,0)',[otherSection,secondCourse,id(14),'8']);
  await role(6);await call('release',{program,course:secondCourse,through:3,paceVersion:0});
  await no(()=>pace([enrollment],12,0));
  await no(()=>reports());
  await role(4);assert.equal((await current(enrollment)).parts[1].journal,draft.journal);
  await no(()=>pace([enrollment],44,0));
  await no(()=>sql('select * from zion_study.individual_releases'));
  await role(3);await no(()=>pace([enrollment],12,0));
  await role(2);await no(()=>pace([enrollment],12,0,{course:id(2)}));
  await no(()=>pace([enrollment],12,0,{program:'unrelated'}));
  await no(()=>pace([enrollment,otherSection],12,0));
  await no(()=>pace([enrollment,enrollment],12,0));
  for(const n of [0,-1,45,2.5,'3',undefined])await deny(()=>pace([enrollment],n,0),'22023');
  await deny(()=>pace([],1,0),'22023');
  assert.equal((await info()).paceVersion,0);
  await pace([enrollment],12,0);
  await deny(()=>pace([other],2,0),'40001');
  await deny(()=>call('reports',{course,paceVersion:0}),'40001');
  await deny(()=>release(8),'40001'); // Older clients cannot silently change a differentiated plan.
  const rows=await reports();
  assert.deepEqual(rows.map(r=>[r.through,r.individualThrough]),[[12,12],[8,null]]);
  assert.doesNotMatch(JSON.stringify(rows),/private entry/);
  await role(4);
  assert.equal((await current(enrollment)).through,12);
  assert.equal((await current(otherSection)).through,3);
  assert.deepEqual((await current(otherSection)).parts,{});
  await no(()=>save(enrollment,2)); // A longer release never skips required steps.
  await no(()=>save(other,1));
  await role(5);
  assert.equal((await current(other)).through,8);
  assert.equal((await call('home')).length,1);
  await role(1);await change(10);
  assert.deepEqual((await reports()).map(r=>r.through),[12,10]);
  // Two turned-in parts let the teacher test holding, reopening and reviewing.
  await db.exec('reset role');
  await sql(`update zion_study.work set body=body||'{"state":"submitted","submittedAt":1}'::jsonb where scope=$1`,[enrollment]);
  await sql(`insert into zion_study.work(scope,part,enrollment,pupil,course,body)
    select scope,2,enrollment,pupil,course,body from zion_study.work where scope=$1 and part=1`,[enrollment]);
  const review=()=>call('review',{course,enrollment,number:2,version:1,state:'revise',feedback:'Give an example.'});
  const recall=()=>call('recall',{enrollment,number:2,version:1,index:1});
  await role(6);assert.equal((await call('courses'))[0].pendingReviews,0);
  await role(2);assert.equal((await info()).pendingReviews,2);
  await cfg([enrollment,other],1);await no(review);
  assert.equal((await info()).pendingReviews,1);
  assert.equal((await reports())[0].parts[2],undefined);
  await role(4);await no(recall);await no(()=>save(enrollment,3));
  assert.deepEqual(Object.keys((await current(enrollment)).parts),['1']);
  await role(2);await cfg([enrollment],12);
  await change(0);assert.deepEqual(await reports(),[]);assert.equal((await info()).pendingReviews,0);
  await no(review);await deny(()=>cfg([enrollment],12),'22023');
  await role(4);assert.equal((await current(enrollment)).through,0);await no(recall);
  assert.deepEqual((await current(enrollment)).parts,{});
  await role(2);await change(8);await review();
  await role(4);assert.equal((await current(enrollment)).parts[2].feedback,'Give an example.');
  await role(2);await cfg([enrollment,other],null);
  assert.equal((await info()).individualCount,0);
  assert.deepEqual((await reports()).map(r=>r.through),[8,8]);
  await db.exec('reset role');
  const check=read('scripts/verify-production.sql').split("('WWK individual pacing',")[1].split("('WWK concise explanations',")[0];
  assert.equal(await sql('select ('+check.trim().slice(0,-2)+') v'),true);
}

async function checkPortal(){
  await role(2);
  const w=new Window({url:'https://example.invalid/student-portal',settings:{
    disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true
  }});
  const d=w.document, query=s=>d.querySelector(s);
  const page=read('student-portal.html');
  d.body.innerHTML=page.split('<body data-learning-page="student">')[1].split('<script')[0];
  d.body.dataset.learningPage='student';
  w.structuredClone=structuredClone;
  let accept=false;
  w.confirm=()=>accept;
  w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:id(2)}}}}),onAuthStateChange(){}},
    rpc:async(name,{op,args})=>{
      assert.equal(name,'zion_study');
      try{return {data:await call(op,args)};}catch(error){return {error};}
    }})};
  const wait=async()=>{
    for(let i=0;i<350;i++){
      await new Promise(r=>setTimeout(r,3));
      if(!d.body.hasAttribute('aria-busy'))return;
    }
    throw Error('Portal took too long');
  };
  for(const mod of ['explore','workshop','discovery','archive','sound','labs','assessment','report','program','school','journal','portal']){
    vm.runInContext(read('student/'+mod+'.js'),w);
  }
  const choose=(field,value)=>{
    field.value=value;field.dispatchEvent(new w.Event('change',{bubbles:true}));
  };
  try {
    await wait();
    assert.ok(query('#which'),query('#main').textContent);
    assert.equal(query('#pacing'),null);
    assert.match(query('.classQueue').textContent,/1 submission/);
    assert.doesNotMatch(query('.classQueue').textContent,/Pupil4|Fall/);
    query('[data-act=pending-class]').click();await wait();
    assert(query('details.review').open);
    choose(query('#which'),'0');await wait();
    assert.equal(query('#pacing'),null);
    choose(query('#which'),'1');await wait();
    assert.equal(query('#program select[name=through]').value,'8');
    assert.equal(query('#pacing button').disabled,true);
    query('#pacePanel').open=true;
    query('#pacing input').click();
    choose(query('#pacing select'),'12');
    assert.match(query('.pacePreview').textContent,/Pupil4/);
    assert.doesNotMatch(query('.pacePreview').textContent,/Pupil5/);
    query('#pacing button').click();await wait();
    assert.equal((await info()).individualCount,0);
    accept=true;query('#pacing button').click();await wait();
    assert.match(query('#notice').textContent,/Updated 1 student/);
    assert.match(query('#pacePanel').textContent,/Individual · Part 12/);
    assert.match(query('#pacePanel').textContent,/Class · Part 8/);
    assert.equal(query('#pacePanel').open,true);
    choose(query('#program select[name=through]'),'10');
    query('#program button').click();await wait();
    assert.deepEqual((await reports()).map(x=>x.through),[12,10]);
    query('#pacing input').click();
    choose(query('#pacing select'),'class');
    query('#pacing button').click();await wait();
    assert.equal((await info()).individualCount,0);
    assert.deepEqual((await reports()).map(x=>x.through),[10,10]);
    await cfg([enrollment],7);
    query('#pacing input').click();choose(query('#pacing select'),'5');
    query('#pacing button').click();await wait();
    assert.match(query('#notice').textContent,/Reload My classes/);
    assert.equal((await reports())[0].through,7);
  }finally{await w.happyDOM.close();}
}

try{
  await checkDatabase();
  await checkPortal();
  console.log('PASS upgrade with existing work, two sections, individual limits, stale edits, revision, privacy, pause, reset and teacher controls.');
}catch(e){console.error(e.stack?.slice(0,850),e.code,e.where?.slice(-390));process.exitCode=1;}
finally{await db.close();}
