// One WWK class, two different teacher-set limits, no live accounts or grade writes.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {db,role,seed,sql,call,id,course,enrollment,release,deny,program} from './setup.mjs';
const read=f=>readFileSync(f,'utf8');
const assess=(op,args={})=>sql('select public.zion_wwk($1,$2) v',[op,args]);
const student={course,id:enrollment}, other={course,id:id(25)};
const quiz={...student,code:'Q1',version:0,form:'A'};
const pace=async through=>{
  const paceVersion=(await call('courses')).find(c=>c.id===course).paceVersion;
  return call('pace',{course,program,paceVersion,through,enrollments:[enrollment]});
};
const change=async through=>{
  const paceVersion=(await call('courses')).find(c=>c.id===course).paceVersion;
  return call('release',{course,program,paceVersion,through});
};
const waiting=async()=> (await assess('inbox')).some(x=>x.id===enrollment&&x.action==='Help'&&x.code==='Q1');
const no=fn=>deny(fn,'42501');
try{
  for(const m of ['20261227201627_zion_investigations_7_to_10.sql','20261231173358_wwk_assessments.sql',
    '20261231224630_wwk_individual_pacing.sql','20261231231123_student_study_plans.sql'])
    await db.exec(read('supabase/migrations/'+m));
  await seed();await db.exec('reset role;update auth.users set email_confirmed_at=now()');
  await role(2);await release(12);await assess('enable',{course,confirm:true});
  await assess('release',quiz);
  await role(4);
  const notebook=await call('studyPlan',{action:'ask',version:0,text:'My private question'});
  await assess('help',{...quiz,version:1});
  await role(2);assert.equal(await waiting(),true);
  await pace(8);
  await db.exec('reset role');
  const bridge=read('supabase/migrations/20261231232425_wwk_assessment_pacing.sql');
  await db.exec(bridge);await db.exec(bridge);
  const check=read('scripts/verify-production.sql').split("('WWK assessment pacing',")[1].split("('Word Weaver verified portal sign-in',")[0];
  assert.equal(await sql('select ('+check.trim().slice(0,-2)+') v'),true);
  await role(2);
  assert.equal(await waiting(),false);
  assert.equal((await assess('read',student)).through,8);
  assert.equal((await assess('read',other)).through,12);
  await no(()=>assess('reply',{...quiz,version:2,note:'Try again'}));
  await role(4);
  assert.equal((await assess('mine'))[0].open,0);
  assert.equal((await assess('read',student)).work.Q1,undefined);
  await no(()=>assess('help',{...quiz,version:2}));
  await role(2);await change(8);await pace(12);
  assert.equal(await waiting(),true);
  assert.doesNotMatch(JSON.stringify(await assess('inbox')),/My private/);
  await no(()=>assess('release',{...quiz,id:other.id}));
  await role(5);
  assert.equal((await assess('mine'))[0].open,0);
  await no(()=>assess('read',student));
  await role(4);
  assert.equal((await assess('mine'))[0].open,1);
  assert.equal((await assess('read',student)).work.Q1.request,'help');
  await role(2);await change(0);
  assert.equal(await assess('count'),0);await no(()=>assess('read',student));
  await role(4);assert.deepEqual(await assess('mine'),[]);
  assert.deepEqual(await call('studyPlan',{action:'read'}),notebook);
  await role(2);await change(8);assert.equal(await waiting(),true);
  await pace(null);assert.equal(await waiting(),false);
  assert.equal(await sql('select count(*)::int v from gradebook_marks'),0);
  console.log('PASS WWK personal limits, preserved help, both inboxes, class pause, reset, private writing and zero grades.');
}finally{await db.close();}
