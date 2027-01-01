// Disposable PostgreSQL and fictional people only.
import {db,sql,id,role,call,seed,course,release} from './setup.mjs';
import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const query=(op,args={})=>sql('select public.zion_enrollment($1,$2) v',[op,args]);
const list=()=>query('list'),save=args=>query('save',args);
const read=f=>readFileSync(f,'utf8');
const migration=f=>'supabase/migrations/'+f+'.sql';
const pacing=migration('20261231224630_wwk_individual_pacing');
const create={name:'Words Worth Keeping',term:'Spring',teacher:id(6),through:8};
const single=(c,t,students)=>({courses:[c],owners:{[c]:id(t)},students});
const missing=()=>db.query('select * from portal_rosters.requests');
const newName='Example Learner',pupil=id(14);
try {
  const comm=read('supabase_communications.sql');
  await db.exec(comm.slice(comm.indexOf('create or replace function public.communication_staff_can_access'),
    comm.indexOf('drop policy if exists communication_threads_read')));
  await db.exec(read('supabase_classroom_access.sql'));
  for(const name of ['20261227201627_zion_investigations_7_to_10','20261231173358_wwk_assessments'])
    await db.exec(read(migration(name)));
  if(existsSync(pacing)) await db.exec(read(pacing));
  for(let i=0;i<2;i++)await db.exec(read(migration('20270101001357_portal_class_enrollment')));
  const audit=read('scripts/verify-production.sql').split('values')[1].split("('WWK assessment")[0].trim().slice(0,-1);
  assert.equal(await sql('select live v from (values '+audit+') as checks(name,live)'),true);
  await seed();
  for(const person of [3,4,5]){await role(person); await assert.rejects(list,/login|teacher|access/);}
  await role(1,'anon');await assert.rejects(list,/permission/);
  await role(6);assert.equal((await list()).students.length,0);
  await assert.rejects(missing,/permission/);
  await assert.rejects(()=>sql('select portal_rosters.overview($1,true) v',[id(6)]),/permission/);
  await assert.rejects(()=>save({create,students:[pupil]}),/Request/);
  assert.equal((await list()).courses.length,0);
  await assert.rejects(()=>save(single(course,2,[pupil])),/teaching/);
  await assert.rejects(()=>save({create:{...create,teacher:id(2)}}),/teacher/);
  await assert.rejects(()=>save({create:{...create,through:45}}),/lessons/);
  const result=await save({create,requests:[newName,newName]});
  const c=result.created;
  assert.equal(result.queued,1);
  assert.equal(await query("count"),1);
  assert.equal((await save({...single(c,6,[]),requests:[newName]})).queued,0);
  await assert.rejects(()=>save({create}),/already exists/);
  const req=(await list()).requests[0].id;
  await role(2);assert.equal((await list()).requests.length,0);
  assert.equal(await query('count'),0);
  await assert.rejects(()=>query('dismiss',{request:req}),/unavailable/);
  await assert.rejects(()=>save({...single(c,6,[pupil]),approve:req}),/administrators/);
  await role(1);const initial=await list();
  assert.equal(initial.requests.length,1);assert.deepEqual(initial.students.map(p=>p.login),['active','pending']);
  assert(!JSON.stringify(initial).includes('@example.invalid'));
  await assert.rejects(()=>save({...single(course,2,[pupil]),approve:req}),/Request changed/);
  await assert.rejects(()=>save(single(c,2,[pupil])),/teacher changed/);
  assert.equal((await save({...single(c,6,[pupil]),approve:req})).added,1);
  await assert.rejects(()=>save({...single(c,6,[pupil]),approve:req}),/Request changed/);
  await role(4);
  assert.equal((await call('home')).find(k=>k.name===create.name).through,8);
  console.log('Role boundaries, privacy, requests, approval and student lesson access passed.');
  await role(6);assert.equal((await list()).students.length,1);
  const next=await save({create:{...create,name:'Studio',through:0},students:[pupil]});
  const b=next.course;
  assert.equal(next.added,1);
  assert.equal((await save(single(b,6,[pupil]))).added,0);
  await assert.rejects(()=>save(single(b,6,[id(15)])),/Request/);
  await assert.rejects(()=>db.query("insert into gradebook_enrollments(course_id,student_id,grade_level,credits) values($1,$2,'7',0)",[b,id(15)]),/security|permission/);
  await role(1);
  const multiple={courses:[b,c],owners:{[b]:id(6),[c]:id(6)},students:[id(15)]};
  assert.equal((await save(multiple)).added,2);
  assert.equal((await save(multiple)).added,0);
  await role(2);await release(8);
  const extra={create:{...create,name:'Poetry',teacher:id(2),through:0},students:[pupil,id(15),pupil]};
  const added=await save(extra);
  assert.equal(added.added,2);
  await role(1);
  await assert.rejects(()=>save({create:{...create,name:'Abort'},students:[pupil,id(99)]}),/grade/);
  assert(!(await list()).courses.some(k=>k.name==='Abort'));
  const original=(await list()).courses.find(k=>k.id===course);
  if(existsSync(pacing)){
    await call('pace',{course,program:'words-worth-keeping-2027',paceVersion:1,enrollments:[id(24)],through:4});
    await save(single(course,2,[pupil]));
    assert.equal((await list()).courses.find(k=>k.id===course).roster.find(p=>p.student===pupil).through,4);
  } else assert.equal(original.roster[0].through,8);
  await db.exec(`reset role; update gradebook_enrollments set credits=0.5,requirement_key='english_i',grade_level='9' where id='${id(24)}';
    insert into gradebook_final_courses(enrollment_id,course_id,student_id,course_name,term,grade_level,credits,final_grade,calculated_percent)
      values ('${id(25)}','${course}','${id(15)}','Literature','Spring','7',0,'A',96);`);
  await role(1);
  await assert.rejects(()=>save(single(course,2,[pupil])),/finalized/);
  assert.equal((await list()).courses.find(k=>k.id===course).closed,true);
  assert.equal(await sql('select credits::text v from gradebook_enrollments where id=$1',[id(24)]),'0.50');
  await db.exec("reset role; update portal_users set active=false where id='"+id(6)+"'");
  await role(6);await assert.rejects(list,/access/);
  console.log('Existing rosters, simultaneous classes, defaults, atomic failures and grade protection passed. Individual pacing:',existsSync(pacing));
} catch(e){console.error(e.message,e.where,e.stack?.split('\n').slice(0,4));process.exitCode=1;}
finally{await db.close();}
