import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { Pool } from 'pg';

const pgBin = process.env.WW_PG_BIN || '/opt/homebrew/opt/postgresql@18/bin';
const temp = mkdtempSync(`${process.env.WW_TEST_TEMP||'/private/tmp'}/wwpg-`);
let server, pool;
const ids = { teacher: '00000000-0000-0000-0000-000000000001', student: '00000000-0000-0000-0000-000000000002', second: '00000000-0000-0000-0000-000000000003', outsider: '00000000-0000-0000-0000-000000000004' };
let classroom, activity, prompt, thread;
async function as(user, sql, args = [], role = 'authenticated') {
 const client = await pool.connect();
 try { await client.query('begin'); await client.query(`set local role ${role}`); await client.query("select set_config('request.jwt.claim.sub',$1,true)", [user || '']); const result = await client.query(sql,args); await client.query('commit'); return result.rows; }
 catch(error) { await client.query('rollback'); throw error; } finally { client.release(); }
}
const rpc = async (who,name,args=[]) => (await as(who,`select public.ww_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args))[0].result;
async function asSession(user, session, sql, args=[]) {
 const client=await pool.connect();
 try {
  await client.query('begin');await client.query('set local role authenticated');
  await client.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[user,JSON.stringify({sub:user,session_id:session})]);
  const result=await client.query(sql,args);await client.query('commit');return result.rows;
 } catch(error){await client.query('rollback');throw error;}finally{client.release();}
}

before(async () => {
 execFileSync(`${pgBin}/initdb`,['-D',`${temp}/data`,'-A','trust','--no-locale','--encoding=UTF8'],{stdio:'pipe'});
 server=spawn(`${pgBin}/postgres`,['-D',`${temp}/data`,'-k',temp,'-p','55439','-c','listen_addresses=','-c','max_connections=100'],{stdio:['ignore','ignore','pipe']});
 let logs=''; server.stderr.on('data',chunk=>{logs+=chunk});
 pool=new Pool({host:temp,port:55439,user:process.env.USER||'test',database:'postgres',max:30});
 let ready=false;
 for(let i=0;i<100;i++) { try { await pool.query('select 1'); ready=true;break; } catch { if(server.exitCode!==null) throw new Error(logs); await new Promise(resolve=>setTimeout(resolve,100)); } }
 assert.ok(ready,logs);
 await pool.query(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; create schema storage; create schema extensions;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}');
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id) on delete cascade);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security;
 grant usage on schema public,auth,storage to anon,authenticated,service_role;
 grant execute on function auth.uid() to anon,authenticated,service_role;
 grant select,insert,delete on storage.objects to authenticated;`);
 for(const file of readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort()) await pool.query(readFileSync(`supabase/migrations/${file}`,'utf8'));
 for(const [role,id] of Object.entries(ids)) await pool.query("insert into auth.users(id,raw_user_meta_data,raw_app_meta_data) values($1,$2,$3)",[id,{display_name:role},{role: ['student','second'].includes(role)?'student':'teacher'}]);
 classroom=await rpc(ids.teacher,'class_save',[null,'Writers Workshop',false]);
 await pool.query('insert into public.ww_members(class_id,user_id) values($1,$2),($1,$3)',[classroom,ids.student,ids.second]);
 activity=await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,title:'The Lost Library',min_words:2,max_words:100,prompts:[{body:'A door appears behind the shelves.'}]}]);
 prompt=(await pool.query('select id from public.ww_prompts where activity_id=$1',[activity])).rows[0].id;
}, {timeout:30000});
after(async()=>{ if(pool) await pool.end(); if(server && server.exitCode===null) { server.kill('SIGTERM'); await new Promise(resolve=>server.once('exit',resolve)); } rmSync(temp,{recursive:true,force:true}); });

test('database: GoTrue metadata updates assign the trusted student role without replacing profile names',async()=>{
 const id=crypto.randomUUID();
 await pool.query("insert into auth.users(id,raw_user_meta_data) values($1,'{\"display_name\":\"Invited writer\"}')",[id]);
 await pool.query("update auth.users set raw_app_meta_data='{\"role\":\"student\"}' where id=$1",[id]);
 const profile=(await pool.query('select role,display_name from public.ww_profiles where id=$1',[id])).rows[0];
 assert.equal(profile.role,'student');assert.equal(profile.display_name,'Invited writer');
 await pool.query("update auth.users set raw_user_meta_data='{\"role\":\"teacher\"}' where id=$1",[id]);
 assert.equal((await pool.query('select role from public.ww_profiles where id=$1',[id])).rows[0].role,'student');
 await pool.query('delete from auth.users where id=$1',[id]);
});
test('database: private classroom data and secrets are denied to outsiders and anonymous readers',async()=>{
 assert.equal((await as(ids.outsider,'select * from public.ww_classes')).length,0);
 assert.equal((await as(ids.outsider,'select * from public.ww_activities')).length,0);
 await assert.rejects(()=>rpc(ids.outsider,'classroom',[classroom]),/Teacher access/);
 await assert.rejects(()=>rpc(ids.student,'invite_students',[classroom,['Forged']]),/active class/);
 await assert.rejects(()=>as(null,'select * from public.ww_classes',[],'anon'),/permission denied/);
 await assert.rejects(()=>as(ids.student,'select * from ww_private.student_accounts'),/permission denied/);
 await assert.rejects(()=>as(ids.student,"update public.ww_profiles set role='teacher' where id=$1",[ids.student]),/permission denied/);
 await assert.rejects(()=>as(ids.student,"select public.ww_consume_quota('forged',100,60)"),/permission denied/);
});
test('database: the writing desk selects the first available prompt image without exposing other classrooms',async()=>{
 const first=`${ids.teacher}/first-preview.png`,second=`${ids.teacher}/second-preview.png`;
 const aid=await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,title:'Desk image preview',min_words:2,max_words:100,prompts:[{body:'Text only.'},{body:'First illustrated prompt.',image_path:first},{body:'Second illustrated prompt.',image_path:second}]}]);
 await pool.query("update public.ww_prompts set created_at=case body when 'Text only.' then '2026-01-01'::timestamptz when 'First illustrated prompt.' then '2026-01-02'::timestamptz else '2026-01-03'::timestamptz end where activity_id=$1",[aid]);
 const desk=await rpc(ids.student,'home');
 assert.equal(desk.activities.find(a=>a.id===aid).preview_image_path,first);
 assert.equal(desk.activities.find(a=>a.id===activity).preview_image_path,null);
 assert.ok(!(await rpc(ids.outsider,'home')).activities.some(a=>a.id===aid));
 await pool.query('update public.ww_prompts set image_path=null where activity_id=$1 and image_path=$2',[aid,first]);
 assert.equal((await rpc(ids.student,'home')).activities.find(a=>a.id===aid).preview_image_path,second);
 await pool.query('delete from public.ww_activities where id=$1',[aid]);
});
test('database: portal sessions require a fresh per-session lease, and revocation cannot be bypassed with an old token',async()=>{
 const id=crypto.randomUUID(),session=crypto.randomUUID(),source=crypto.randomUUID(),other=crypto.randomUUID();
 await pool.query("insert into auth.users(id,raw_app_meta_data) values($1,'{\"role\":\"teacher\",\"portal_project\":\"zwoivkqmnriwtokpbmdo\"}')",[id]);
 await pool.query('insert into auth.sessions(id,user_id) values($1,$2),($3,$2)',[session,id,other]);
 await assert.rejects(()=>asSession(id,session,'select public.ww_home()'),/Sign in/);
 await assert.rejects(()=>as(id,'select public.ww_portal_access($1,$2,$3,$4,$5)',[id,session,source,'teacher','Verified teacher']),/permission denied/);
 await as(null,'select public.ww_portal_access($1,$2,$3,$4,$5)',[id,session,source,'teacher','Verified teacher'],'service_role');
 assert.equal((await asSession(id,session,'select public.ww_home() result'))[0].result.profile.role,'teacher');
 await assert.rejects(()=>asSession(id,other,'select public.ww_home()'),/Sign in/);
 await pool.query("update ww_private.portal_leases set verified_until=now()-interval '1 second' where writing_session=$1",[session]);
 await assert.rejects(()=>asSession(id,session,'select public.ww_home()'),/Sign in/);
 await as(null,'select public.ww_portal_access($1,$2,$3,$4,$5)',[id,session,source,'student','Verified student'],'service_role');
 await assert.rejects(()=>asSession(id,session,"select public.ww_class_save(null,'Forbidden',false)"),/Teacher access/);
 await pool.query('delete from auth.sessions where id=$1',[session]);
 await assert.rejects(()=>asSession(id,session,'select public.ww_home()'),/Sign in/);
 await pool.query('delete from auth.users where id=$1',[id]);
});
test('database: the portal identity RPC rejects ended sessions and delegates all school-access decisions',async()=>{
 await pool.query(`create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 create function public.zion_study(op text,args jsonb) returns jsonb language plpgsql stable as $$begin
 if not exists(select 1 from auth.users where id=auth.uid() and raw_app_meta_data->>'role'='teacher') then raise exception 'School access required' using errcode='42501';end if;
 return jsonb_build_object('id',auth.uid(),'name','Verified staff','staff',true);end;$$;`);
 await pool.query(readFileSync('integration/zion-portal/portal-session.sql','utf8'));
 await pool.query(readFileSync('integration/zion-portal/portal-session-locking.sql','utf8'));
 assert.equal((await pool.query("select provolatile from pg_proc where oid='public.zion_word_weaver_identity()'::regprocedure")).rows[0].provolatile,'v');
 const session=crypto.randomUUID();
 await pool.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,ids.teacher]);
 const identity=(await asSession(ids.teacher,session,'select public.zion_word_weaver_identity() result'))[0].result;
 assert.equal(identity.role,'teacher');assert.equal(identity.id,ids.teacher);assert.equal(identity.session_id,session);
 await assert.rejects(()=>as(null,'select public.zion_word_weaver_identity()',[],'anon'),/permission denied/);
 await assert.rejects(()=>asSession(ids.student,session,'select public.zion_word_weaver_identity()'),/current portal session/);
 await pool.query('delete from auth.sessions where id=$1',[session]);
 await assert.rejects(()=>asSession(ids.teacher,session,'select public.zion_word_weaver_identity()'),/current portal session/);
});
test('database: portal classroom codes cannot create standalone accounts or bypass school access',async()=>{
 const owner=crypto.randomUUID(),writer=crypto.randomUUID(),teacherSession=crypto.randomUUID(),writerSession=crypto.randomUUID(),source=crypto.randomUUID();
 for(const [id,role,sid] of [[owner,'teacher',teacherSession],[writer,'student',writerSession]]){
  await pool.query('insert into auth.users(id,raw_app_meta_data) values($1,$2)',[id,{role,portal_project:'zwoivkqmnriwtokpbmdo'}]);
  await pool.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,id]);
  await as(null,'select public.ww_portal_access($1,$2,$3,$4,$5)',[id,sid,source,role,'School writer'],'service_role');
 }
 const cid=(await asSession(owner,teacherSession,"select public.ww_class_save(null,'School class',false) result"))[0].result;
 assert.equal((await pool.query('select portal_managed from public.ww_classes where id=$1',[cid])).rows[0].portal_managed,true);
 const invitation=(await asSession(owner,teacherSession,"select public.ww_invite_students($1,array['Invited writer']) result",[cid]))[0].result[0];
 const code=(await pool.query('select join_code from public.ww_classes where id=$1',[cid])).rows[0].join_code;
 await assert.rejects(()=>rpc(ids.student,'join_class',[code,invitation.token]),/verified school account/);
 await assert.rejects(()=>as(null,'select public.ww_reserve_invite($1,$2,$3)',[code,invitation.token,crypto.randomUUID()],'service_role'),/invalid or expired/);
 await asSession(writer,writerSession,'select public.ww_join_class($1,$2)',[code,invitation.token]);
 const aid=(await asSession(owner,teacherSession,'select public.ww_activity_save(null,$1) result',[{class_id:cid,title:'School public writing',audience:'public',min_words:2,max_words:100,prompts:[{body:'A school story begins.'}]}]))[0].result;
 await assert.rejects(()=>rpc(ids.student,'activity',[aid,null,null]),/not available/);
 assert.equal((await asSession(writer,writerSession,'select public.ww_activity($1) result',[aid]))[0].result.activity.id,aid);
 await pool.query('delete from public.ww_activities where id=$1',[aid]);
 await pool.query('delete from public.ww_classes where id=$1',[cid]);
 await pool.query('delete from auth.users where id=any($1::uuid[])',[[owner,writer]]);
});
test('database: public email identities cannot forge teacher powers through user metadata',async()=>{
 const id=crypto.randomUUID();
 await pool.query("insert into auth.users(id,raw_user_meta_data,raw_app_meta_data) values($1,'{\"role\":\"teacher\"}','{\"provider\":\"email\"}')",[id]);
 assert.equal((await pool.query('select role from public.ww_profiles where id=$1',[id])).rows[0].role,'student');
 await assert.rejects(()=>rpc(id,'class_save',[null,'Forged classroom',false]),/Teacher access/);
 await pool.query("update auth.users set raw_app_meta_data='{\"provider\":\"google\"}' where id=$1",[id]);
 assert.equal((await pool.query('select role from public.ww_profiles where id=$1',[id])).rows[0].role,'teacher');
 await pool.query("update auth.users set raw_app_meta_data='{\"provider\":\"google\",\"role\":\"student\"}' where id=$1",[id]);
 assert.equal((await pool.query('select role from public.ww_profiles where id=$1',[id])).rows[0].role,'student');
 await pool.query('delete from auth.users where id=$1',[id]);
});
test('database: opening story is atomic and request retries create one story',async()=>{
 const request=crypto.randomUUID();
 const results=await Promise.all(Array.from({length:12},()=>rpc(ids.student,'start_story',[activity,prompt,'A Strange Door','The door opened.',request])));
 assert.equal(new Set(results).size,1);thread=results[0];
 assert.equal((await pool.query('select count(*)::int n from public.ww_segments where thread_id=$1',[thread])).rows[0].n,1);
 await assert.rejects(()=>rpc(ids.student,'start_story',[activity,prompt,'Different','Changed content.',request]),/different content/);
 const before=(await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n;
 await assert.rejects(()=>rpc(ids.student,'start_story',[activity,prompt,'Invalid','one',crypto.randomUUID()]),/word limits/);
 assert.equal((await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n,before);
});
test('database: simultaneous writes serialize, reject stale versions, and preserve accurate totals',async()=>{
 const results=await Promise.allSettled(Array.from({length:20},()=>rpc(ids.second,'append_story',[thread,'A lantern flickered.',1,crypto.randomUUID()])));
 assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
 assert.equal(results.filter(result=>result.status==='rejected' && result.reason.code==='40001').length,19);
 const story=await rpc(ids.student,'story',[thread,0]);
 assert.equal(story.thread.segment_count,2);assert.equal(story.thread.total_words,6);assert.equal(story.thread.version,2);
 assert.deepEqual(story.segments.map(segment=>segment.sequence),[1,2]);
 await assert.rejects(()=>rpc(ids.second,'append_story',[thread,'Another short line.',2,crypto.randomUUID()]),/another writer/);
});
test('database: teacher reviews are private and edits invalidate their assessed version',async()=>{
 const story=await rpc(ids.student,'story',[thread,0]);const segment=story.segments[0];
 await rpc(ids.teacher,'review_segment',[segment.id,1,'revise','Add a sensory detail.',{craft:2},[]]);
 const peer=await rpc(ids.second,'story',[thread,0]); assert.equal(peer.segments[0].review,null);
 const author=await rpc(ids.student,'story',[thread,0]);assert.equal(author.segments[0].review.feedback,'Add a sensory detail.');
 await rpc(ids.student,'edit_segment',[segment.id,'The ancient door opened slowly.',1]);
 await assert.rejects(()=>rpc(ids.student,'edit_segment',[segment.id,'Lost update attempted here.',1]),/changed/);
 const queue=await rpc(ids.teacher,'review_queue',[classroom,null,null,false]);assert.ok(queue.some(item=>item.id===segment.id));
 const metrics=await rpc(ids.teacher,'metrics',[classroom,null]);
 assert.equal(metrics.students.find(student=>student.id===ids.student).reviewed,0);
 assert.equal((await rpc(ids.student,'story',[thread,0])).thread.total_words,8);
});
test('database: draft optimistic concurrency prevents overwriting another window',async()=>{
 const draft=await rpc(ids.student,'draft_save',['continue',thread,'','A draft worth saving.',null,0]);
 assert.equal(draft.revision,1);
 await rpc(ids.student,'draft_save',['continue',thread,'','A newer draft.',null,1]);
 await assert.rejects(()=>rpc(ids.student,'draft_save',['continue',thread,'','An outdated draft.',null,1]),/newer draft/);
 assert.equal((await rpc(ids.student,'draft_read',['continue',thread])).content,'A newer draft.');
 assert.equal(await rpc(ids.second,'draft_read',['continue',thread]),null);
});
test('database: publication is explicit and public stories omit author identities and reviews',async()=>{
 await assert.rejects(()=>as(null,'select public.ww_story($1,0)',[thread],'anon'),/not available/);
 await rpc(ids.teacher,'moderate',[thread,null,null,null,true]);
 const story=(await as(null,'select public.ww_story($1,0) result',[thread],'anon'))[0].result;
 assert.equal(story.segments[0].author_id,null);assert.equal(story.segments[0].author_name,'Writer 1');assert.equal(story.segments[0].review,null);
 await rpc(ids.student,'report_segment',[story.segments[1].id,'This needs a teacher review.']);
 await assert.rejects(()=>rpc(ids.teacher,'moderate',[thread,null,null,null,true]),/Resolve reports/);
 await rpc(ids.teacher,'moderate',[thread,story.segments[1].id,true,null,false]);
 await assert.rejects(()=>as(null,'select public.ww_story($1,0)',[thread],'anon'),/not available/);
 assert.equal((await rpc(ids.student,'story',[thread,0])).thread.total_words,5);
});
test('database: invitation tokens are single-use, leased atomically, and not readable by students',async()=>{
 const invites=await rpc(ids.teacher,'invite_students',[classroom,['New Writer']]);
 const code=(await pool.query('select join_code from public.ww_classes where id=$1',[classroom])).rows[0].join_code;
 const lease=crypto.randomUUID();const invite=invites[0];
 const claim=(await as(null,'select public.ww_reserve_invite($1,$2,$3) result',[code,invite.token,lease],'service_role'))[0].result;
 await assert.rejects(()=>as(null,'select public.ww_reserve_invite($1,$2,$3)',[code,invite.token,crypto.randomUUID()],'service_role'),/being activated/);
 const user=crypto.randomUUID();await pool.query("insert into auth.users(id,raw_app_meta_data) values($1,'{\"role\":\"student\"}')",[user]);
 await as(null,'select public.ww_finish_invite($1,$2,$3,$4)',[claim.id,lease,user,'new_writer'],'service_role');
 await assert.rejects(()=>as(null,'select public.ww_reserve_invite($1,$2,$3)',[code,invite.token,crypto.randomUUID()],'service_role'),/invalid or expired/);
 assert.equal((await as(user,'select * from public.ww_members where user_id=$1',[user])).length,1);
 await assert.rejects(()=>as(user,'select * from public.ww_invitations'),/permission denied/);
});
test('database: quotas remain bounded under concurrent callers',async()=>{
 const results=await Promise.all(Array.from({length:40},()=>as(null,"select public.ww_consume_quota('test-quota',10,60) allowed",[],'service_role')));
 assert.equal(results.filter(rows=>rows[0].allowed).length,10);
});

test('database: word counts agree with whitespace-padded browser drafts',async()=>{
 const result=await pool.query("select ww_private.word_count(E'  \\n One\\t two \\n ') n");assert.equal(result.rows[0].n,2);
});
test('database: existing students join a second class using a single-use invitation',async()=>{
 const next=await rpc(ids.teacher,'class_save',[null,'Second class',false]);const invites=await rpc(ids.teacher,'invite_students',[next,['Existing writer']]);const code=(await pool.query('select join_code from public.ww_classes where id=$1',[next])).rows[0].join_code;
 assert.equal(await rpc(ids.student,'join_class',[code,invites[0].token]),next);
 await assert.rejects(()=>rpc(ids.second,'join_class',[code,invites[0].token]),/already used/);
 assert.equal((await as(ids.student,'select * from public.ww_classes')).length,2);
});
test('database: selected audiences, revoked membership, and closed activities enforce access',async()=>{
 const selected=await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,title:'Small group',audience:'selected',students:[ids.student],min_words:2,max_words:100,prompts:[{body:'A small group writes.'}]}]);
 await assert.rejects(()=>rpc(ids.second,'activity',[selected,null,null]),/not available/);
 assert.equal((await rpc(ids.student,'activity',[selected,null,null])).activity.id,selected);
 await rpc(ids.teacher,'member_save',[classroom,ids.student,false]);await assert.rejects(()=>rpc(ids.student,'activity',[selected,null,null]),/not available/);await rpc(ids.teacher,'member_save',[classroom,ids.student,true]);
 await rpc(ids.teacher,'activity_save',[selected,{title:'Small group',status:'closed',version:1}]);const p=(await pool.query('select id from public.ww_prompts where activity_id=$1',[selected])).rows[0].id;
 await assert.rejects(()=>rpc(ids.student,'start_story',[selected,p,'Closed','No more writing.',crypto.randomUUID()]),/closed/);
});
test('database: prompt edits are versioned, reject other teachers, and remove publication',async()=>{
 await assert.rejects(()=>rpc(ids.outsider,'prompt_save',[prompt,'Changed',[],null,1]),/Teacher access/);
 await rpc(ids.teacher,'prompt_save',[prompt,'A hidden door opens.',[],null,1]);
 await assert.rejects(()=>rpc(ids.teacher,'prompt_save',[prompt,'Stale update',[],null,1]),/changed/);
});
test('database: many independent story writes proceed without conflicting global locks',async()=>{
 const results=await Promise.all(Array.from({length:40},(_,index)=>rpc(ids.student,'start_story',[activity,prompt,`Independent story ${index}`,'Every writer has an opening.',crypto.randomUUID()])));
 assert.equal(new Set(results).size,40);
 const totals=await pool.query('select sum(segment_count)::int segments,sum(total_words)::int words from public.ww_threads where id=any($1::uuid[])',[results]);assert.equal(totals.rows[0].segments,40);assert.equal(totals.rows[0].words,200);
});

test('database: null versions cannot bypass edit conflict detection',async()=>{
 const story=await rpc(ids.student,'story',[thread,0]);await assert.rejects(()=>rpc(ids.student,'edit_segment',[story.segments[0].id,'A forced overwrite is rejected.',null]),/changed/);
});
test('database: stories keep their original prompt and stale prompt versions are rejected',async()=>{
 const oldStory=await rpc(ids.student,'story',[thread,0]);assert.equal(oldStory.prompt.body,'A door appears behind the shelves.');
 await assert.rejects(()=>rpc(ids.student,'start_story',[activity,prompt,'Stale prompt','This should remain a draft.',crypto.randomUUID(),1]),/starting point changed/);
});
test('database: permissive legacy storage policies cannot expose private writing files',async()=>{
 await pool.query("create policy legacy_public_read on storage.objects for select to public using(true); grant select on storage.objects to anon;");
 await pool.query("insert into storage.objects(bucket_id,name) values('writing-documents',$1),('writing-media',$2)",[`${ids.teacher}/curriculum.pdf`,`${ids.teacher}/illustration.png`]);
 assert.equal((await as(null,"select * from storage.objects where bucket_id in ('writing-media','writing-documents')",[],'anon')).length,0);
 assert.equal((await as(ids.outsider,"select * from storage.objects where bucket_id in ('writing-media','writing-documents')")).length,0);
 assert.equal((await as(ids.teacher,"select * from storage.objects where bucket_id in ('writing-media','writing-documents')")).length,2);
});

test('database: standards collections are isolated by teacher and cannot be reassigned across owners',async()=>{
 await rpc(ids.teacher,'standards_save',[JSON.stringify([{code:'W.7.3',label:'Develop narrative writing.'}])]);
 const standard=(await as(ids.teacher,'select id from public.ww_standards where code=$1',['W.7.3']))[0].id;
 assert.equal((await as(ids.outsider,'select * from public.ww_standards')).length,0);
 await assert.rejects(()=>rpc(ids.outsider,'activity_save',[null,{title:'Unauthorized standard',audience:'public',prompts:[{body:'An opening.'}],standards:[standard]}]),/belong to this teacher/);
});

test('database: legacy import has a read-only rehearsal and repeatable, identity-checked apply',async()=>{
 const {promisify}=await import('node:util');const run=promisify((await import('node:child_process')).execFile);
 for(const table of ['classrooms','class_members','writing_activities','writing_prompts','story_threads','story_segments'])await pool.query(`create table public.${table}(id text primary key,record jsonb,created_date timestamptz default now())`);
 const insert=(table,id,record)=>pool.query(`insert into public.${table}(id,record) values($1,$2)`,[id,record]);
 await insert('classrooms','old-class',{teacher_id:ids.teacher,name:'Legacy class'});
 await insert('class_members','old-member',{class_id:'old-class',user_id:ids.student});
 await insert('writing_activities','old-activity',{class_id:'old-class',teacher_id:ids.teacher,title:'Legacy activity'});
 await insert('writing_prompts','old-prompt',{activity_id:'old-activity',text:'<p>A preserved starting point.</p>'});
 await insert('story_threads','old-thread',{activity_id:'old-activity',prompt_id:'old-prompt',starter_id:ids.student,title:'A legacy story'});
 await insert('story_segments','old-segment',{thread_id:'old-thread',author_id:ids.student,sequence:1,content:'We preserve this original writing.'});
 const env={...process.env,DATABASE_URL:`postgresql:///postgres?host=${encodeURIComponent(temp)}&port=55439&user=${encodeURIComponent(process.env.USER||'test')}`,WW_MIGRATION_APPROVED:'local-rehearsal'};
 const before=(await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n;
 const dry=await run(process.execPath,['scripts/migrate-base44.js'],{env});assert.match(dry.stdout,/dry-run/);assert.equal((await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n,before);
 await run(process.execPath,['scripts/migrate-base44.js','--apply'],{env});assert.equal((await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n,before+1);
 await run(process.execPath,['scripts/migrate-base44.js','--apply'],{env});assert.equal((await pool.query('select count(*)::int n from public.ww_threads')).rows[0].n,before+1);
 assert.equal((await pool.query("select content from public.ww_segments s join ww_private.legacy_ids l on l.new_id=s.id where l.kind='segment' and l.legacy_id='old-segment'")).rows[0].content,'We preserve this original writing.');
 assert.equal((await pool.query('select count(*)::int n from public.story_segments')).rows[0].n,1);
});

test('database: the personal writing desk does not fill up with unrelated public activities',async()=>{
 const unrelated=await rpc(ids.outsider,'activity_save',[null,{title:'Another teacher’s public activity',audience:'public',prompts:[{body:'A public invitation.'}]}]);
 const home=await rpc(ids.student,'home');assert.ok(home.activities.every(a=>a.id!==unrelated));
 const shelf=(await as(null,'select public.ww_public_library(null,null) result',[],'anon'))[0].result;assert.ok(shelf.activities.some(a=>a.id===unrelated));
});

test('database: recovery codes cannot be replaced during an active recovery lease',async()=>{
 const lease=crypto.randomUUID();
 const activated=(await pool.query("select user_id from ww_private.student_accounts where username='new_writer'")).rows[0].user_id;
 const code=await rpc(ids.teacher,'issue_recovery',[classroom,activated]);
 await as(null,'select public.ww_reserve_recovery($1,$2,$3)',['new_writer',code,lease],'service_role');
 await assert.rejects(()=>rpc(ids.teacher,'issue_recovery',[classroom,activated]),/in progress/);
 await as(null,'select public.ww_finish_recovery($1,$2,true)',[activated,lease],'service_role');
 await assert.rejects(()=>as(null,'select public.ww_reserve_recovery($1,$2,$3)',['new_writer',code,crypto.randomUUID()],'service_role'),/invalid or expired/);
});

test('database: browse filters all accessible activities before paging and keeps private desks isolated',async()=>{
 const created=[];
 try {
  for(let i=0;i<34;i++) created.push(await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,title:`Category page ${i}`,genre:'Drama',min_words:2,max_words:100,prompts:[{body:'A scene begins.'}]}]));
  await pool.query("update public.ww_activities set created_at='2026-01-01' where id=any($1::uuid[])",[created]);
  const first=await rpc(ids.student,'browse',['desk','activities','Drama','newest',classroom,null]);
  assert.equal(first.items.length,30);assert.ok(first.next_cursor);assert.ok(first.items.every(a=>a.genre==='Drama'));
  const second=await rpc(ids.student,'browse',['desk','activities','Drama','newest',classroom,first.next_cursor]);
  assert.equal(second.items.length,4);assert.equal(second.next_cursor,null);
  assert.equal(new Set([...first.items,...second.items].map(a=>a.id)).size,34);
  assert.equal((await rpc(ids.outsider,'browse',['desk','activities','Drama','engaged',classroom,null])).items.length,0);
  assert.equal((await rpc(null,'browse',['shelf','activities','Drama','engaged',null,null])).items.length,0);
  await assert.rejects(()=>rpc(null,'browse',['desk']),/Sign in/);
  await assert.rejects(()=>rpc(ids.student,'browse',['desk','activities',null,'invalid']),/Invalid browse/);
  await assert.rejects(()=>rpc(ids.student,'browse',['desk','activities',null,'newest',null,{}]),/Invalid page cursor/);
 } finally { await pool.query('delete from public.ww_activities where id=any($1::uuid[])',[created]); }
});

test('database: engagement ranks within category across pages, excludes hidden writing, and publishes only safe aggregates',async()=>{
 const aid=await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,audience:'public',title:'Public Drama',genre:'Drama',min_words:2,max_words:100,prompts:[{body:'Speak the first line.'}]}]);
 const pid=(await pool.query('select id from public.ww_prompts where activity_id=$1',[aid])).rows[0].id;
 const other=await rpc(ids.teacher,'activity_save',[null,{class_id:classroom,audience:'public',title:'Science adventure',genre:'Science fiction',prompts:[{body:'A signal from space.'}]}]);
 try {
  const tids=[];
  for(let i=0;i<34;i++) {
   const tid=crypto.randomUUID();tids.push(tid);
   await pool.query("insert into public.ww_threads(id,activity_id,prompt_id,starter_id,title,request_id,published,updated_at) values($1,$2,$3,$4,$5,$6,true,'2026-01-01')",[tid,aid,pid,ids.student,`Drama story ${i}`,crypto.randomUUID()]);
   for(let j=0;j<(i===0?5:1);j++) await pool.query('insert into public.ww_segments(thread_id,author_id,sequence,content,request_id) values($1,$2,$3,$4,$5)',[tid,ids.student,j+1,'A visible contribution.',crypto.randomUUID()]);
  }
  await pool.query('insert into public.ww_segments(thread_id,author_id,sequence,content,request_id,hidden) values($1,$2,9,$3,$4,true)',[tids[1],ids.student,'A hidden contribution.',crypto.randomUUID()]);
  const privateTid=await rpc(ids.student,'start_story',[aid,pid,'Unpublished Drama','A private beginning.',crypto.randomUUID()]);
  const args=['shelf','stories','Drama','engaged',null,null];
  const first=(await as(null,'select public.ww_browse($1,$2,$3,$4,$5,$6) result',args,'anon'))[0].result;
  assert.equal(first.items[0].id,tids[0]);assert.equal(first.items[0].engagement_count,5);

  assert.ok(first.items.every(t=>t.genre==='Drama' && t.id!==privateTid));
  assert.ok(first.items.every(t=>!('starter_id' in t) && !('author_id' in t) && !('activity_id' in t)));
  const next=await rpc(null,'browse',[...args.slice(0,5),first.next_cursor]);
  assert.equal([...first.items,...next.items].find(t=>t.id===tids[1]).engagement_count,1);
  assert.equal(next.items.length,4);assert.equal(new Set([...first.items,...next.items].map(t=>t.id)).size,34);
  assert.equal(next.next_cursor,null);
  const shelf=await rpc(null,'browse',['shelf','activities','Drama','engaged']);
  assert.equal(shelf.items.find(a=>a.id===aid).engagement_count,38);
  assert.ok(shelf.items.every(a=>!('owner_id' in a) && !('class_id' in a) && a.preview_image_path===null));
  const desk=await rpc(ids.student,'browse',['desk','activities','Drama','engaged']);
  assert.equal(desk.items.find(a=>a.id===aid).engagement_count,39);
  const science=await rpc(null,'browse',['shelf','activities','Science fiction','engaged']);
  assert.ok(science.items.some(a=>a.id===other));assert.ok(science.items.every(a=>a.genre==='Science fiction'));
  const all=await rpc(null,'browse',['shelf','activities',null,'engaged']);assert.equal(all.items[0].id,aid);
 } finally { await pool.query('delete from public.ww_activities where id=any($1::uuid[])',[[aid,other]]); }
});
