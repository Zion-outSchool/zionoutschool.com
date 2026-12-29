// Explicit, fictional-account check. Never display or commit the private key file.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(process.env.WW_PREVIEW_ACCEPTANCE!=='ucsvrupzbzxevevxyrje'||!process.env.WW_PREVIEW_KEYS_FILE||!process.env.WW_PREVIEW_TEST_IMAGE)
 throw new Error('Opt in with WW_PREVIEW_ACCEPTANCE, a private WW_PREVIEW_KEYS_FILE and WW_PREVIEW_TEST_IMAGE.');
const keys=JSON.parse(readFileSync(process.env.WW_PREVIEW_KEYS_FILE,'utf8'));
const key=name=>keys.find(item=>item.name===name).api_key;
const url='https://ucsvrupzbzxevevxyrje.supabase.co',options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(url,key('service_role'),options),users=[];
let classroom,activity,path;
const run=`preview_${Date.now()}`;
const check=(reply,label)=>{if(reply.error)throw new Error(label+': '+reply.error.message);return reply.data;};
async function person(role){
 const email=`${run}_${users.length}@acceptance.wordweaver.invalid`,password=crypto.randomUUID()+'Aa9!';
 const user=check(await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{role},user_metadata:{display_name:'Temporary image preview test'}}),'create test account').user;
 users.push(user.id);
 const client=createClient(url,key('anon'),options);
 check(await client.auth.signInWithPassword({email,password}),'test sign in');return {client,id:user.id};
}
try{
 const teacher=await person('teacher'),student=await person('student'),outsider=await person('teacher');
 classroom=check(await teacher.client.rpc('ww_class_save',{p_id:null,p_name:run,p_archived:false}),'test classroom');
 const detail=check(await teacher.client.rpc('ww_classroom',{p_class:classroom}),'class details');
 const invites=check(await teacher.client.rpc('ww_invite_students',{p_class:classroom,p_names:['Temporary image reader']}),'test invitation');
 check(await student.client.rpc('ww_join_class',{p_code:detail.classroom.join_code,p_token:invites[0].token}),'enroll test student');
 path=`${teacher.id}/${crypto.randomUUID()}.webp`;
 const bytes=readFileSync(process.env.WW_PREVIEW_TEST_IMAGE);
 check(await teacher.client.storage.from('writing-media').upload(path,bytes,{contentType:'image/webp'}),'private preview upload');
 activity=check(await teacher.client.rpc('ww_activity_save',{p_id:null,p_data:{class_id:classroom,title:run,min_words:2,max_words:100,prompts:[{body:'A text-only starting point.'},{body:'Look at the uploaded picture.',image_path:path}]}}),'illustrated activity');
 const home=check(await student.client.rpc('ww_home'),'student desk');
 assert.equal(home.activities.find(item=>item.id===activity).preview_image_path,path);
 const signed=check(await student.client.storage.from('writing-media').createSignedUrls([path],3600),'student preview signing');
 assert.ok(signed[0].signedUrl&&!signed[0].error);
 const image=await fetch(signed[0].signedUrl,{signal:AbortSignal.timeout(15000)});
 assert.equal(image.status,200);assert.equal((await image.arrayBuffer()).byteLength,bytes.byteLength);
 const unrelated=check(await outsider.client.rpc('ww_home'),'outsider desk');
 assert.ok(!unrelated.activities.some(item=>item.id===activity));
 const denied=await outsider.client.storage.from('writing-media').createSignedUrls([path],3600);
 assert.ok(denied.error||denied.data?.[0]?.error);
 console.log('PASS live student desk preview, authorized image retrieval, and outsider privacy');
}finally{
 writeFileSync('/private/tmp/ww-preview-test-manifest.json',JSON.stringify({users,classroom,activity,path}),{mode:0o600});
 if(path)check(await admin.storage.from('writing-media').remove([path]),'cleanup preview');
 if(activity)check(await admin.from('ww_activities').delete().eq('id',activity),'cleanup activity');
 if(classroom)check(await admin.from('ww_classes').delete().eq('id',classroom),'cleanup classroom');
 for(const id of users.reverse())check(await admin.auth.admin.deleteUser(id),'cleanup account');
 console.log('Removed temporary image, classroom and test accounts');
}
