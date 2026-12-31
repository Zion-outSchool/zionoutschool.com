// Uses simulated browser controls and silent media substitutes for repeatable checks.
import { Window } from 'happy-dom';
import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {db as pg,sql,call,seed,role,id,release} from './setup.mjs';
await pg.exec(file('supabase/migrations/20261227201627_zion_investigations_7_to_10.sql','utf8'));
await seed();await role(2);await release(8);
let who=2;
const base='./', path=base+'student/';
const wait=async()=>{for(let i=0;i<300;i++){await new Promise(r=>setTimeout(r,2));if(!d.body.hasAttribute('aria-busy'))return;}throw Error('Timed out')};
const js=['explore','workshop','discovery','archive','sound','labs','assessment','report','program','school','journal','portal'].map(n=>file(path+n+'.js','utf8'));
let w,d,query,click,button,get,answer,go,dom,log=[];
let offline=false,wordError=null;
async function init(){
 await role(who);
 const uid=id(who);let signed=true;
 w=new Window({url:'https://example.invalid',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true}});
 d=w.document;d.body.innerHTML=file(base+'student-portal.html','utf8').split('<body data-learning-page="student">')[1].split('<script')[0];d.body.dataset.learningPage='student';
 w.structuredClone=structuredClone;w.confirm=()=>true;
 w.Audio=class {play(){return Promise.resolve()}pause(){}};
 w.AudioContext=class {sampleRate=22050;state='running';currentTime=.1;createBuffer(){return {getChannelData(){return new Float32Array(6040)}}} createBufferSource(){return{start(){},stop(){},connect(){}}}};
 w.addEventListener('error',e=>log.push(e.message));

 w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:signed?{user:{id:uid}}:null}}),onAuthStateChange(){},signOut:async()=>{signed=false;return {}}},rpc:async(name,{op,args})=>{
 if(offline)return {error:{message:'offline'}};
 if(name==='zion_word_journal'&&wordError)return {error:{code:wordError}};
 if(name==='zion_word_journal')return {data:await sql('select public.zion_word_journal($1,$2) v',[op,args])};
 assert.equal(name,'zion_study');
 try{return {data:await call(op,args)}}catch(e){console.error(op,e.code,e.message);return {error:e}}
 }})};
 query=s=>d.querySelector(s);dom=()=>query('#main').textContent.replace(/\s+/g,' ').slice(0,170);
 get=n=>w.zionLearning.read(who===4?id(24):uid,n);
 click=async(s)=>{const b=query(s);assert(b,'Missing '+s+' '+dom()+' '+query('#notice').textContent);assert(!b.disabled,'disabled '+s);assert(!b.closest('[hidden]'),'hidden '+s+' '+dom());b.click();await wait();};
 button=a=>click('[data-act="'+a+'"]');
 go=a=>button('tk-'+a);
 answer=(q,s)=>{const t=query(q);assert(t,'missing '+q);t.value=s;t.dispatchEvent(new w.Event('input',{bubbles:true}));};
 for(const code of js)vm.runInContext(code,w);
 await wait();
}

async function restart(){
 await w.zionLearning.flush();await w.happyDOM.close();await init();if(who===2)await button('practice');
}
const use=x=>click('[data-use="'+x+'"]');
const text='Here are the details from my two experiments. I would know what they want only if we had agreed beforehand.';

const teacher=()=>button('back-to-teaching'),practice=async()=>{if(!query('[data-act=practice]'))await button('teaching');await button('practice')};
const choose=async(id,x)=>click('[data-field="'+id+'"][value="'+x+'"]');
const fill=(id,s=text)=>answer('[data-field="'+id+'"]',s);
await init();
const mine=()=>button('rp-mine');
const report=n=>click('[data-act="rp-teacher"][data-i="'+n+'"]');

const activeReport=()=>w.zionLearning.report(who===4?id(24):id(who));
const screen=()=>query('#main').textContent;
assert.equal(d.querySelectorAll('.wReview details').length,44);
assert.equal(d.querySelectorAll('.wwPaths li').length,24);
for(const k of d.querySelectorAll('.wReview ol'))assert.equal(k.querySelectorAll('li').length,16);
await practice();await button('course');
assert.equal(d.querySelectorAll('.wUnit').length,10);
for(const l of w.crossing.slice(8)){
 const n=l.number;
 const openPart=()=>click('[data-act="open"][data-n="'+n+'"]');
 await openPart();
 assert.equal(l.pages.length,3);
 assert.equal(w.twoKnocks.probes[n].options.length,3);
 for(const [i,p] of l.pages.entries()){
   assert.equal(query('.leaf h1').textContent,p.title);
   await go('check');assert(!get(n).checks[i]);
   for(const [key] of p.need){
     const route=w.studyII.models[key].route;
     const prefix='[data-lab="'+key+'"] ';
     assert(query(prefix+'.wKeys'));
     if(route[0][0]==='t'){
       const bad=[...d.querySelectorAll(prefix+'[data-use]')].find(el=>el.dataset.use!==route[0]);await click(prefix+'[data-use="'+bad.dataset.use+'"]');assert(query(prefix+'.rethink'));
     }
     for(const x of route)await click(prefix+'[data-use="'+x+'"]');
     assert(get(n).models[key].seen.includes('done'));
   }
   if(n===13&&i===0){
     await choose('w13p0',0);await go('check');assert.equal(get(n).tries.w13p0,undefined);
     for(const t of p.tasks)await choose(t.id,(t.answer+1)%t.choices.length);
   }
   for(const t of p.tasks){
     if(t.choices){
       if(t.answer!==null){
         await choose(t.id,(t.answer+1)%3);await go('check');assert(!query('#retry-'+t.id).hidden);assert(!get(n).checks[i]);
       }
       await choose(t.id,t.answer??0);
     }else{
       fill(t.id,'   ');await go('check');assert(!get(n).checks[i]);
       if(t.id==='w10p20'){
         fill(t.id,'Mem sh, shin m, resh r.');await go('check');assert(!get(n).checks[i]);
       }
       if(t.id==='w18p20'){
         fill(t.id,'My cousin went swimming before school.');await go('check');
         assert(get(n).checks[i]);assert(query('#teaching').textContent.includes('Optional second look'));
         await go('edit');
       }
       fill(t.id,t.id==='w10p20'?'Mem m, shin sh, resh r.':
         t.id==='w18p20'?'Shin mem resh. Guard. Hebrew attaches you. Greek separates it.':t.why);
     }
   }
   await go('check');
   assert(get(n).checks[i],dom()+' '+[...d.querySelectorAll('.rethink')].map(x=>x.textContent));
   assert(!query('#teaching').hidden);
   if(n%4===1&&i===1){await restart();await button('course');await openPart();assert.equal(query('.leaf h1').textContent,p.title);assert(!query('#teaching').hidden);}
   await go('next');
 }
 assert(query('#personal'));answer('#personal','Privacy test '+n);await go('finish');assert.equal(get(n).state,'submitted');await go('course');
 console.log('Submitted',n,l.title);
}
await w.zionLearning.flush();
const result=activeReport();
assert.equal(result.byId.w18p20.checked,'Shin mem resh. Guard. Hebrew attaches you. Greek separates it.');
assert.equal(result.byId.w18p20.rated,null);
assert.equal(result.submitted,36);assert.equal(result.checked,108);
assert.equal(result.stats.pct,100);assert.equal(result.stats.labs.length,64);
const recent=result.parts.slice(28);
assert.equal(recent.flatMap(p=>p.language).length,28);
assert.equal(recent.flatMap(p=>p.tasks.filter(t=>t.type==='opening'&&t.attempted)).length,16);
assert.equal(recent.flatMap(p=>p.tasks.filter(t=>t.type==='practice'&&t.corrected)).length,16);
assert(recent.every(p=>p.recall?.wait&&p.recall.language&&p.focus));
assert(result.returns.some(x=>x.title==='Hearing and guarding'));
assert(result.stats.labs.some(l=>l.text.includes('First file · Mara')));
assert(result.stats.labs.every(l=>l.text));assert(result.returns.length>=10);
assert(result.returns.some(x=>x.title==='Root families'&&x.start.id==='bench18x1'&&x.end.id==='bench26x1'));
for(const title of ['The dictionary heading','Who is guarded?','Attached pronouns','A sending family','A Latin agent','The Greek person','The volunteer'])assert(result.returns.some(x=>x.title===title),title);
assert(result.stats.writing.length===36);assert.equal(result.stats.miss.length,0);
await teacher();await report(0);assert(!screen().includes('Privacy test'));assert(!screen().includes('undefined'));
assert.equal(d.querySelectorAll('.wwTrack').length,3);assert(screen().includes('Language record'));assert(screen().includes('Hebrew sound check'));
assert.equal(d.querySelectorAll('.rp-form').length,36);assert(query('[data-rating=w28p20]'));
assert.deepEqual(log,[]);console.log('All 36 workshop parts checked with draft restart, error recovery, teacher marks and privacy.');
await w.happyDOM.close();await pg.close();
