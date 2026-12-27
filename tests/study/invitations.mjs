// Run with Node 24. No network calls. Simulate the Supabase boundary and auth transport.
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read = f=>readFileSync(f,'utf8');
const body={student:'00000000-0000-0000-0000-000000000001',email:'test@example.invalid'};
const actor='00000000-0000-0000-0000-000000000002';
const user='00000000-0000-0000-0000-000000000003';
let handler, role='teacher', confirmed=false,invited=0,linked=0,expired=false;
const api={
  auth:{getUser:async token=>({data:{user:token==='unit-test'?{id:actor}:null}}),
    admin:{inviteUserByEmail:async (email,{redirectTo})=>{
      assert.equal(email,body.email);assert.equal(redirectTo,'https://stage.example.invalid/student-portal');
      invited++;return {data:{user:{id:user}}};
    }}},
  from(table){assert.equal(table,'portal_users');return this;},select(){return this;},eq(){return this;},
  maybeSingle:async()=>({data:{active:true,role}}),
  rpc:async (name,args)=>{
    assert.equal(name,'zion_study_invitation');assert.equal(args.actor,actor);assert.equal(args.pupil,body.student);
    if(args.account_id){assert.equal(args.account_id,user);linked++;if(expired)return {error:{code:'42501'}};}
    return {data:{confirmed,linked:false,account:confirmed?user:null}};
  }
};
const source=stripTypeScriptTypes(read('supabase/functions/student-invite/index.ts')).replace(/^import .*$/m,'');
runInNewContext(source,{URL,Response,createClient:()=>api,Deno:{env:{get:k=>k==='PORTAL_SITE_URL'?'https://stage.example.invalid':'test'},serve:fn=>handler=fn}});
const send=async (params=body,token='unit-test',origin='https://stage.example.invalid')=>
  (await handler(new Request('https://stage.example.invalid/',{method:'POST',body:JSON.stringify(params),
    headers:{origin,authorization:'Bearer '+token}}))).status;
assert.equal(await send(),403);
role='admin';
assert.equal(await send(body,'bad'),401);
assert.equal(await send(body,'unit-test','https://unrelated.example.invalid'),403);
assert.equal(await send({...body,email:'bad'}),400);
confirmed=true;
assert.equal(await send(),409);
assert.equal(invited,0);
confirmed=false;
assert.equal(await send(),200);
assert.equal(linked,1);
expired=true;
assert.equal(await send(),409);
assert.equal(invited,2);
assert.equal(linked,2);
console.log('PASS · mock invitation origin, caller, role, address, conflict, link and failure responses');
