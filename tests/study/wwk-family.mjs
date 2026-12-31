// No delivery service. Trigger behavior and family visibility in a disposable database only.
import {db,role,sql,id,course,enrollment,seed,release} from './setup.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const task=(op,args={})=>sql('select public.zion_wwk($1,$2) v',[op,{course,id:enrollment,...args}]);
const family=()=>sql('select coalesce(jsonb_agg(to_jsonb(a)),\'[]\') v from gradebook_family_assignments($1,0) a',[enrollment]);
const alerts=async n=>{await db.exec('reset role');assert.equal(await sql('select count(*)::int v from gradebook_alert_events'),n);await role(2);};
try{
 for(const f of ['supabase_family_grade_updates.sql','supabase/migrations/20261227201627_zion_investigations_7_to_10.sql','supabase/migrations/20261231173358_wwk_assessments.sql',
   'supabase/migrations/20261231224630_wwk_individual_pacing.sql','supabase/migrations/20261231231123_student_study_plans.sql',
   'supabase/migrations/20261231232425_wwk_assessment_pacing.sql'])
   await db.exec(readFileSync(f,'utf8'));
 await seed();await role(3);
 await sql("select gradebook_family_set_alert_preference('daily') v");
 await role(2);await release(44);await task('enable',{confirm:true});await task('setup',{confirm:true});
 await alerts(0);
 const work=[['P1',[1,1],2],['Q1',[2,2,2,1,1],8],['E1',[2,2,2,2,1],9],['C1',[2,2,2,1,1],8],['T1',[10],10]];
 for(const [code,ratings] of work){
   const oral=['Q1','E1'].includes(code);
   if(oral)await task('release',{code,form:'A',version:0});
   await task('review',{code,version:oral?1:0,ratings,oral,note:'A learner-only feedback sentence.'});
 }
 await role(3);assert.deepEqual(await family(),[]);await alerts(0);
 for(const [code,,score] of work)
   await task('post',{code,version:['Q1','E1'].includes(code)?2:1,score,confirm:true});
 await alerts(1);
 assert.equal(await sql('select percent v from gradebook_calculate($1)',[enrollment]),'89.50');
 assert.equal(await sql('select unresolved::int v from gradebook_calculate($1)',[enrollment]),25);
 await role(3);
 const rows=await family();assert.equal(rows.length,5);assert(!JSON.stringify(rows).includes('learner-only'));
 assert.equal(await sql('select percent v from gradebook_family_courses($1)',[id(14)]),'89.50');
 await role(2);assert.deepEqual(await family(),[]);
 console.log('PASS. No family rows or alerts before posting. Five marks, 25 unresolved, weighted 89.50, no assessment notes, one coalesced test alert.');
}catch(e){console.error(e.message,e.code,e.where,e.detail,e.position);process.exitCode=1}
finally{await db.close();}
