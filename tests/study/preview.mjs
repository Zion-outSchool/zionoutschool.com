// Signed-in practice against the previous installed database. No external accounts.
import {Window} from 'happy-dom';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {db,role,call,seed,release,id} from './setup.mjs';
const files=['explore','workshop','discovery','archive','assessment','program','school'];
async function school(i,store,fail=false){
 const w=new Window({url:'https://example.invalid'});
 w.structuredClone=structuredClone;
 await role(i);
 if(store)w.sessionStorage.setItem('zion-practice-release-v1',store);
 w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:id(i)}}}}),onAuthStateChange(){},signOut:async()=>({})},rpc:async(name,{op,args})=>{
   assert.equal(name,'zion_study');
   if(fail&&op==='save')return {error:{message:'offline'}};
   if((op==='review'||op==='save')&&args.number>28)throw Error('Attempted to send local work');
   return {data:await call(op,args)};
 }})};
 for(const name of files)vm.runInContext(readFileSync('student/'+name+'.js','utf8'),w);
 const a=w.zionLearning;
 assert(await a.session());await a.profile();
 return {w,a,tab:()=>w.sessionStorage.getItem('zion-practice-release-v1')};
}
try{
 await seed();await role(2);await release(28);
 const one=await school(2);
 const staff=await one.a.staff('courses');
 assert.equal(staff.programs[0].count,28);
 await one.a.refresh();
 assert.equal(one.a.previewFrom(),29);
 const lesson=one.w.crossing[43],work=one.a.read(id(2),44);
 work.state='started';work.journal='Private reflection';work.fields.a44p='Draft question';
 one.a.put(id(2),44,work);await one.a.flush();
 assert.match(one.a.status(),/tab/);
 const tab=one.tab();await one.w.happyDOM.close();
 const {w,a,tab:copy}=await school(2,tab);
 await a.staff('courses');
 const report=async()=>a.staff('bundle',{course:id(2)});
 assert.doesNotMatch(JSON.stringify(await report()),/Private reflection|Draft question/);
 await a.refresh();const saved=a.read(id(2),44);
 assert.equal(saved.journal,'Private reflection');assert.equal(saved.fields.a44p,'Draft question');
 for(const [i,p] of lesson.pages.entries()){
  saved.checks[i]=true;
  for(const t of p.tasks){
   const v=t.choices?t.answer:t.why;
   saved.fields[t.id]=v;saved.evidence[t.id]={last:v,accepted:true};
  }
  for(const [key] of p.need){
   const model=w.studyII.models[key],m=saved.models[key]={seen:[]};
   for(const x of model.route)model.use(m,x);
  }
 }
 saved.state='submitted';saved.submittedAt=Date.now();
 a.put(id(2),44,saved);await a.flush();a.teaching();
 const bundle=await report();assert.equal(bundle.queue.length,1);
 assert.doesNotMatch(JSON.stringify(bundle),/Private reflection|Draft question/);
 assert.equal(bundle.reports[0].parts[43].language.length,4);
 const args={course:id(2),enrollment:id(2),number:44,version:2,state:'reviewed',percent:100,feedback:'Checked',participation:100,ratings:{a44write:100}};
 await a.staff('review',args);
 assert.equal((await report()).queue[0].percent,100);
 assert.deepEqual((await call('home'))[0].parts,{});
 assert.equal((await call('courses'))[0].through,28);
 await a.leave();assert.equal(copy(),null);await w.happyDOM.close();
 const other=await school(6,tab);await other.a.refresh();
 assert.equal(other.a.read(id(6),44).state,'new');assert.equal(other.tab(),null);
 await other.w.happyDOM.close();
 const student=await school(4);await student.a.refresh();
 assert.equal(student.a.previewFrom(),0);
 assert.equal(student.a.home().classes[0].lessons.length,28);
 assert.throws(()=>student.a.read(id(24),29));await student.w.happyDOM.close();
 const off=await school(2,null,true);await off.a.refresh();
 const prior=off.a.read(id(2),12);prior.state='started';off.a.put(id(2),12,prior);
 await assert.rejects(off.a.flush(),/Unsaved/);assert.equal(off.tab(),null);
 off.a.discardUnsaved();await off.w.happyDOM.close();
 console.log('PASS staff preview, draft privacy, tab resume, practice report and marks, release cap, account separation, sign-out, save errors.');
}finally{await db.close()}
