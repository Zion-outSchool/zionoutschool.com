// Explicit live test using fictional records only; no invitation emails are sent.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(process.env.WW_PORTAL_ACCEPTANCE!=='zionoutschool.com'||!process.env.WW_PORTAL_KEYS_DIR)
 throw new Error('Explicit WW_PORTAL_ACCEPTANCE and private WW_PORTAL_KEYS_DIR are required.');
const refs={school:'zwoivkqmnriwtokpbmdo',writing:'ucsvrupzbzxevevxyrje'};
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const keys=Object.fromEntries(Object.keys(refs).map(name=>[name,JSON.parse(readFileSync(`${process.env.WW_PORTAL_KEYS_DIR}/${name}.json`,'utf8'))]));
const key=(name,kind)=>keys[name].find(x=>x.name===kind).api_key;
const client=(name,admin=false)=>createClient(`https://${refs[name]}.supabase.co`,key(name,admin?'service_role':'anon'),opts);
const schoolAdmin=client('school',true),writingAdmin=client('writing',true);
const users=[],classes=[];let pupil;
const run=`wwportal_${Date.now()}`;
const check=(r,label)=>{if(r.error)throw new Error(label+': '+r.error.message);return r.data;};
async function person(kind){
 const email=`${run}_${kind}@acceptance.wordweaver.invalid`,password=crypto.randomUUID()+'Aa9!';
 const user=check(await schoolAdmin.auth.admin.createUser({email,password,email_confirm:kind!=='student'}),'fictional account').user;
 users.push(user.id);
 if(kind!=='student')check(await schoolAdmin.from('portal_users').insert({id:user.id,display_name:'Temporary Word Weaver acceptance',role:kind==='teacher'?'admin':'family',active:true}),'fictional portal role');
 const app=client('school');
 if(kind==='student')return {id:user.id,email,app,password};
 const signed=check(await app.auth.signInWithPassword({email,password}),'school sign in');
 return {id:user.id,email,app,token:signed.session.access_token};
}
async function exchange(source,writingToken){
 const r=await fetch(`https://${refs.writing}.supabase.co/functions/v1/portal-auth`,{
  method:'POST',headers:{apikey:key('writing','anon'),'Content-Type':'application/json',Origin:'https://zionoutschool.com'},
  body:JSON.stringify({portalToken:source, ...(writingToken?{writingToken}:{})}),signal:AbortSignal.timeout(45000),
 });
 return {status:r.status,data:await r.json(),origin:r.headers.get('access-control-allow-origin')};
}
async function writingSession(reply){
 assert.equal(reply.status,200,reply.data.error);assert.equal(reply.origin,'https://zionoutschool.com');
 const app=client('writing');const signed=check(await app.auth.setSession(reply.data.session),'writing sign in');
 return {app,token:signed.session.access_token,id:signed.user.id};
}
try{
 const staff=await person('teacher'),student=await person('student'),family=await person('family');
 pupil=check(await schoolAdmin.from('students').insert({first_name:'Temporary Word Weaver',last_name:run,grade_level:'7'}).select('id').single(),'fictional pupil').id;
 check(await schoolAdmin.rpc('zion_study_invitation',{actor:staff.id,pupil,address:student.email,account_id:student.id}),'link existing fictional student');
 check(await schoolAdmin.auth.admin.updateUserById(student.id,{email_confirm:true}),'confirm fictional student');
 student.token=check(await student.app.auth.signInWithPassword({email:student.email,password:student.password}),'student school sign in').session.access_token;
 check(await staff.app.rpc('zion_word_weaver_identity'),'verified school RPC');
 const teacher=await writingSession(await exchange(staff.token));
 const writer=await writingSession(await exchange(student.token));
 assert.equal(teacher.id,staff.id);assert.equal(writer.id,student.id);
 const teacherHome=check(await teacher.app.rpc('ww_home'),'teacher writing home');
 const studentHome=check(await writer.app.rpc('ww_home'),'student writing home');
 assert.equal(teacherHome.profile.role,'teacher');assert.equal(studentHome.profile.role,'student');
 console.log('PASS real portal teacher/student login, identity preservation and role mapping');
 const familyDenied=await exchange(family.token);assert.equal(familyDenied.status,403);
 const crossProject=await exchange(teacher.token);assert.equal(crossProject.status,401);
 console.log('PASS family-account denial and wrong-project token denial');
 const renewed=await exchange(student.token,writer.token);assert.equal(renewed.status,200);assert.equal(renewed.data.session,null);
 const cid=check(await teacher.app.rpc('ww_class_save',{p_id:null,p_name:run,p_archived:false}),'writing classroom');classes.push(cid);
 const invites=check(await teacher.app.rpc('ww_invite_students',{p_class:cid,p_names:['Temporary portal writer']}),'writing invitation');
 const detail=check(await teacher.app.rpc('ww_classroom',{p_class:cid}),'writing classroom detail');
 assert.equal(detail.classroom.portal_managed,true);
 const standalone=await fetch(`https://${refs.writing}.supabase.co/functions/v1/student-auth`,{
  method:'POST',headers:{apikey:key('writing','anon'),'Content-Type':'application/json',Origin:'https://zionoutschool.com'},
  body:JSON.stringify({action:'activate',username:run,password:crypto.randomUUID()+'Aa9!',classCode:detail.classroom.join_code,invitation:invites[0].token}),
 });
 assert.equal(standalone.status,400,'School invitations must not create standalone accounts.');
 check(await writer.app.rpc('ww_join_class',{p_code:detail.classroom.join_code,p_token:invites[0].token}),'join with school identity');
 assert.equal(check(await writer.app.rpc('ww_home'),'joined writing home').classes.length,1);
 console.log('PASS lease renewal, school-only classroom enrollment and standalone-login bypass denial');
 // Pause the fictional school student through the same administrator operation as the portal UI.
 check(await staff.app.rpc('zion_study',{op:'access',args:{student:pupil,account:student.id,enabled:false}}),'pause test access');
 const paused=await exchange(student.token,writer.token);assert.equal(paused.status,403);
 assert.ok((await writer.app.rpc('ww_home')).error);
 console.log('PASS paused school access revokes the writing lease');
 check(await staff.app.rpc('zion_study',{op:'access',args:{student:pupil,account:student.id,enabled:true}}),'restore test access');
 assert.equal((await exchange(student.token,writer.token)).status,200);
 check(await student.app.auth.signOut({scope:'local'}),'school logout');
 assert.ok([401,403].includes((await exchange(student.token,writer.token)).status));
 console.log('PASS restored school access and ended-session denial');
}finally{
 writeFileSync('/private/tmp/ww-portal-test-manifest.json',JSON.stringify({run,users,classes,pupil}),{mode:0o600});
 for(const id of classes)check(await writingAdmin.from('ww_classes').delete().eq('id',id),'cleanup classroom');
 for(const id of users){
  const target=await writingAdmin.auth.admin.getUserById(id);
  if(target.data.user?.app_metadata.portal_project===refs.school)check(await writingAdmin.auth.admin.deleteUser(id),'cleanup writing account');
 }
 if(pupil)check(await schoolAdmin.from('students').delete().eq('id',pupil),'cleanup pupil');
 for(const id of [...users].reverse())check(await schoolAdmin.auth.admin.deleteUser(id),'cleanup school account');
 console.log('Removed all fictional portal and writing records');
}
