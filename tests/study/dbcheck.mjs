
import {db,sql,id,role,deny,call,invite,course,enrollment,program,release,reports,seed} from './setup.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../../student/explore.js');createRequire(import.meta.url)('../../student/workshop.js');
const no=fn=>deny(fn,'42501');
async function test(){
 const snapshot=await sql("select jsonb_agg(zion_study.pages(i) order by i) v from generate_series(1,28) i");
 await db.exec(readFileSync('supabase/migrations/20261227201627_zion_investigations_7_to_10.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261231224630_wwk_individual_pacing.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261231231123_student_study_plans.sql','utf8'));
 assert.deepEqual(await sql("select jsonb_agg(zion_study.pages(i) order by i) v from generate_series(1,28) i"),snapshot);
 for(const mod of ['discovery','archive'])createRequire(import.meta.url)('../../student/'+mod+'.js');
 for(const l of crossing.slice(28)){
  const spec=await sql("select zion_study.pages($1) v",[l.number]);
  assert.deepEqual(spec,l.pages.map(p=>({need:p.need.map(([k,a])=>[k,a]),tasks:p.tasks.map(t=>t.choices?[t.id,t.answer,t.choices.length]:[t.id,t.words])})));
 }
 await role(1,'anon');await no(()=>call('home'));
 await role(1);await no(()=>sql('select * from zion_study.logins'));await no(()=>invite(4));
 await role(1,'service_role');await deny(()=>invite(3),'22023');await deny(()=>invite(4),'22023');
 await seed();
 await role(5);await no(()=>call('home'));
 await role(3);await no(()=>call('home'));await no(reports);
 await role(6);await no(reports);await no(()=>release(8));
 await role(2);assert.equal((await call('courses')).length,1);await no(()=>call('roster'));
 await role(1);assert.equal((await call('roster')).length,2);
 const pause=enabled=>call('access',{account:id(4),student:id(14),enabled});
 await pause(false);await role(4);await no(()=>call('home'));await role(1);await pause(true);
 await role(4);await no(()=>release(5));await no(reports);await no(()=>call('courses'));
 assert.equal((await call('home'))[0].through,0);
 const work={step:0,furthest:0,state:'started',models:{},tries:{},fields:{start:'my unchecked draft'},checks:{},evidence:{},journal:'my private notes',percent:100,ratings:{a:1}};
 const save=(number=1,version=0,extra={})=>call('save',{enrollment,number,version,work,...extra});
 await no(save);await role(1);await release(28);await role(4);await no(()=>save(9));await no(()=>save(29));
 await role(2);await release(44);await role(4);await no(()=>save(45));await no(()=>save(29));
 await no(()=>save(2));await no(()=>save(1,0,{enrollment:id(25)}));
 assert.equal((await save()).version,1);await deny(save,'40001');
 const mywork=(await call('home'))[0].parts[1];assert.equal(mywork.journal,work.journal);assert.equal(mywork.percent,undefined);
 await role(2);assert.doesNotMatch(JSON.stringify(await reports()),/private notes|unchecked draft/);
 work.state='submitted';await role(4);await deny(()=>save(1,1),'22023');
 const review=(version,state='reviewed',more={})=>call('review',{course,enrollment,number:1,version,state,percent:98,ratings:{memo:100},participation:94,feedback:'Try explaining why you chose this action.',...more});
 for(const l of crossing){
   const n=l.number;console.log('Part',n);
   work.fields={};work.evidence={};work.checks={};work.models={};
   l.pages.forEach((p,i)=>{
     work.checks[i]=true;
     for(const [model,seen] of p.need)work.models[model]={seen};
     for(const t of p.tasks){
       const v=t.choices?t.answer??0:t.id==='makeword'?'bilingual':'This is a full response using the observations of a change to make a prediction and it goes with '+t.id;
       work.fields[t.id]=v;work.evidence[t.id]={last:v,accepted:true};
     }
   });
   if(n===18){
     for(const v of ['','   ','!!!','aaaaaaaa','x'.repeat(2601)]){
       work.fields.w18p20=work.evidence.w18p20.last=v;
       await deny(()=>save(n),'22023');
     }
     work.fields.w18p20=work.evidence.w18p20.last='Shin mem resh. Guard. Hebrew attaches you. Greek separates it.';
   }
   if(n===5)Object.assign(work.models.build,{one:'p',two:'b',end:'in'});
   if(n===8)Object.assign(work.models.code,{key:'come',seq:'212',picks:['Wait','Come','Wait']});
   assert.equal((await save(n,n===1?1:0)).state,'submitted');
   if(n===1){
    await no(()=>save(1,2));await no(()=>review(2));await no(()=>call('recall',{number:n,version:2,enrollment,index:1}));
    await role(6);await no(()=>review(2));await role(2);
    const rs=await reports();assert.equal(rs[0].parts[1].fields.start,work.fields.start);assert.doesNotMatch(JSON.stringify(rs),/private notes/);
    await deny(()=>review(2,'reviewed',{percent:109}),'22023');
    await review(2,'revise');await role(4);await deny(()=>save(1,3),'22023');
    work.evidence.memo.last=work.fields.memo+=' with this new detail.';await save(1,3);
    await role(2);await deny(()=>review(2),'40001');await review(4);
    await role(4);let res=(await call('home'))[0].parts[1];assert.equal(res.percent,98);assert.equal(res.participation,94);assert.equal(res.revised,1);
   }
 }
 await db.exec("reset role; update zion_study.work set body=jsonb_set(body,'{submittedAt}','1') where part=1");
 await role(4);await call('recall',{number:1,version:5,enrollment,index:2});await no(()=>call('recall',{number:1,version:6,enrollment,index:1}));
 await role(2);await release(1);await role(4);assert.equal(Object.keys((await call('home'))[0].parts).length,1);
 await role(1);work.state='started';await save(1,0,{enrollment:id(1)});assert.equal((await call('home'))[0].parts[1].journal,work.journal);
 await role(2);assert.deepEqual((await call('home'))[0].parts,{});await no(()=>call('reports',{course:id(1)}));await no(()=>save(1,0,{enrollment:id(1)}));
 console.log("PASS. Access, roster, invitations, unverified, paused, other teacher, drafts, notebooks, release limits, all 44 submissions, revision, stale writes, ratings, delayed recall, staff practice.");
}
try { await test() } catch(e){console.error(e.code,e.message,e.where,e.stack.split('\n').slice(-5));process.exitCode=1}finally{await db.close()}

