// Uses simulated browser controls and silent media substitutes for repeatable checks.
import { Window } from 'happy-dom';
import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {db as pg,call,seed,role,id,release} from './setup.mjs';
await seed();await role(2);await release(8);
let who=2;
const base='./', path=base+'student/';
const wait=async()=>{for(let i=0;i<300;i++){await new Promise(r=>setTimeout(r,2));if(!d.body.hasAttribute('aria-busy'))return;}throw Error('Timed out')};
const js=['explore','sound','labs','assessment','report','program','school','portal'].map(n=>file(path+n+'.js','utf8'));
let w,d,query,click,button,get,answer,go,dom,log=[];
let offline=false;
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
 assert.equal(name,'zion_study');if(offline)return {error:{message:'offline'}};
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
assert.match(screen(),/My practice/);await practice();
await button('open');fill('start','my draft for the first part');
offline=true;await go('save');assert.match(query('#notice').textContent,/Unsaved/);assert(query('[data-field=start]'));
offline=false;await go('save');await button('open');assert.equal(query('[data-field=start]').value,'my draft for the first part');
await teacher();await report(0);assert(!screen().includes('my draft for the first part'));
await practice();await button('open');await restart();await button('open');
assert.equal(query('[data-field=start]').value,'my draft for the first part');console.log('PASS interrupted save, resume, unchecked draft.');
for(const l of w.crossing){
 let n=l.number;
 for(const [i,page] of l.pages.entries()){
   assert.equal(query('.leaf h1').textContent,page.title);
   await go('check');
   assert(!get(n).checks[i],'missing response should block');
   for(const [name,values] of page.need){
    if(name==='wave'){
     const range=query('[data-range]');range.value=70;for(let k of ['input','change']) range.dispatchEvent(new w.Event(k,{bubbles:true}));
    }else if(name==='build'){
     for(let [k,v] of Object.entries({one:'b',end:'ill',two:'p'})){const s=query('select[data-select='+k+']');s.value=v;s.dispatchEvent(new w.Event('change',{bubbles:true}));}
    }else if(name==='code'){
     await use('wait');await use('test');assert(!get(n).models.code.valid);
     const seq=get(n).models.code.seq;for(let c of seq)await use(c==='1'?'Wait':'Come');
     await use('test');assert(get(n).models.code.valid);
    }else{
     if(name==='greek'||name==='hebrew'){await use('2');assert(get(n).models[name].error);}
     for(let v of values)await use(v);
    }
   }
   for(const t of page.tasks) {
     if(t.choices){
      if(t.answer!==null){await choose(t.id,(t.answer+1)%t.choices.length);await go('check');assert(!query('#retry-'+t.id).hidden,t.id);assert(!get(n).checks[i]);}
      await choose(t.id,t.answer??0);
     } else if(t.id==='proof'||t.id==='makeword'){
       fill(t.id,t.id==='proof'?'I did not use the chosen words in this long sentence that could otherwise pass.':'bilabial');
       await go('check');assert(!query('#retry-'+t.id).hidden);assert(!get(n).checks[i]);
       fill(t.id,t.id==='proof'?'The bill was due today. The pill fell on the floor. I changed /b/ to /p/ and kept the ending ill.':'bilingual');
     } else if(t.id==='finalair'){
       fill(t.id,text);await go('check');assert(!query('#retry-finalair').hidden);
       fill(t.id,'I keep my lips together. The air escapes through the nose as I hum. For b I release the lips and a wave carries the sound.');
     } else if(t.id==='finalidea'){
       fill(t.id,'A single sound changes which word the listener recognizes. An English learner may hear only a difference, without picturing either animal.');
     } else fill(t.id,t.id==='alt'?'A branch tapped the door.':t.id==='line2'?'I crept back inside and slid the bolt.':text);
   }
   await go('check');
   if(query('#teaching').hidden){console.log(query('#notice').textContent,get(n),[...d.querySelectorAll('.rethink')].map(el=>el.textContent));throw Error('Blocked '+page.title);}
   if(n===1&&i===1){
     await mine();
     assert.equal(activeReport().stats.first,0);assert.equal(activeReport().stats.known,1);
     assert.equal(activeReport().stats.fixes.length,1);assert.equal(activeReport().stats.pct,100);
     assert.equal(activeReport().stats.participation,100);
     assert.match(screen(),/Corrected · full credit/);
     await button('rp-back');assert.equal(query('.leaf h1').textContent,page.title);

     await teacher();await report(0);assert.match(screen(),/experiments/);assert(!query('.reviewForm'));await practice();await button('open');
   }
   if(n===3&&i<3){
     const mode=['hearing','voice','mouth'][i],panel='[data-z-panel="'+mode+'"]';
     const seek=(v)=>answer(panel+' input[type=range]',String(v));
     const plate=()=>query(panel+' svg');
     assert(plate().getAttribute('aria-label'));
     if(i<2){
       const labels=i?[/stay apart/,/vibrate/,/vibrate/]:[/bridge/,/stapes/,/basilar membrane/,/nerve fiber/];
       for(const [j,label] of labels.entries()){
         await click(panel+' [data-z-action="stage'+j+'"]');
         w.zionSound.pause();
         assert.equal(query(panel).dataset.focus,String(j));
         assert.match(plate().getAttribute('aria-label'),label);
         seek(Math.round((j+.45)*1000/labels.length));
         assert.equal(query(panel).dataset.focus,String(j));
         assert(!/NaN|undefined/.test(plate().outerHTML));
       }
       await click(panel+' [data-z-action="restart"]');
       assert.equal(query(panel).dataset.focus,'0');
       await click(panel+' .z-play');
       await click(panel+' .z-play');
       assert.equal(query(panel+' .z-play').textContent,'Resume');
     }else{
       assert(query('[data-clip="oo"]'));
       await use('open');seek(455);assert.match(plate().textContent,/Brief burst/);
       seek(1000);assert.match(plate().textContent,/Burst over/);
       await use('oo');seek(600);assert.match(plate().getAttribute('aria-label'),/vowel in boot/);
       assert(!query('#teaching').hidden);
     }
     const right=i===1?0:1;
     await click('[data-z-action="test'+(1-right)+'"]');assert(query('.z-reply.z-no'));
     await click('[data-z-action="test'+right+'"]');assert(query('.z-reply.z-yes'));
     assert(get(n).checks[i]);
   }
   if(n===4&&i===3){
     assert.equal(query('.z-bond').textContent,'bilabialbilateral');
     await use('fold');assert(query('.insect.folded'));
   }
   if(n===4&&i===4){
     assert(query('[data-print-wing] svg'));
     assert.equal(query('.z-proof [lang="es"]').textContent,'Mariposa');
   }
   if(n===3&&i===1){
     assert(query('.task.prediction'));
     assert(query('#teaching').textContent.includes('You started at the lips.'));
   }
   if(n===1&&i===0){await go('edit');fill('start',text+' <img src=x>');await go('check');}
   if(n===1&&i===1)assert(!query('.echo img'));
   if(n===1&&i===2||n===3&&i===2||n===7&&i===1||n===8&&i===1){await restart();await button('open');assert.equal(query('.leaf h1').textContent,page.title);assert(!query('#teaching').hidden);}
   await go('next');
 }
 assert(query('#personal'),'quiet minute '+n+' '+dom());await go('timer');
 answer('#personal','This is my personal journal '+n);
 await go('journal');assert(query('.notebook').textContent.includes('personal journal '+n));await go('return');
 assert.equal(query('#personal').value,'This is my personal journal '+n);
 await go('finish');
 assert.equal(get(n).state,'submitted');assert(!JSON.stringify(get(n).answers).includes('personal journal'));console.log('submitted',n,get(n).answers.length);
 if(n===8){assert(query('.echo').textContent.includes('A branch tapped the door.'));assert(query('.echo').textContent.includes('first')||query('.echo').textContent.includes('experiments'));}
 if(n<8)await go('more');
}
await mine();
const r=activeReport(),st=r.stats;
assert.equal(r.submitted,8);assert.equal(r.checked,39);assert.equal(r.pages,39);
assert.equal(st.known,34);assert.equal(st.first,0);assert.equal(st.fixes.length,34);
assert.equal(st.pct,100);assert.equal(st.total,51);assert.equal(st.labs.length,8);assert.equal(st.writing.length,13);
assert.equal(st.participationUnits,59);assert(st.participation<100);assert(st.concerns.length>0);
assert.equal(r.returns.length,7);assert(!query('.rp-recall'));
assert.equal(r.academic,null);assert(!query('.rp-form'));assert(!screen().includes('personal journal'));
assert(!query('.rp img'));
console.log('OK reports, first checks, practice credit, activities, privacy and separation');
await teacher();
await report(0);assert.equal(d.querySelectorAll('.rp-form').length,8);
assert(!screen().includes('personal journal'));assert(!query('.rp img'));
assert(query('#part-1 [data-rating=memo]'));
const grade=(id,value)=>{const s=query('[data-rating='+id+']');s.value=String(value);s.dispatchEvent(new w.Event('change',{bubbles:true}));};
grade('memo',50);assert.match(query('#part-1 .rp-advice').textContent,/75%/);
await click('#part-1 [data-act=rp-use]');assert.equal(query('#part-1 [name=percent]').value,'75');
grade('memo',100);assert.equal(query('#part-1 [name=percent]').value,'100');
answer('#part-1 [name=percent]','92');grade('memo',50);assert.equal(query('#part-1 [name=percent]').value,'92');
grade('memo',100);await click('#part-1 [data-act=rp-use]');assert.equal(query('#part-1 [name=percent]').value,'100');
await button('rp-back');
assert.equal(d.querySelectorAll('.review').length,8);
let send=async (op,s,pct)=>{
 const f=query('.reviewForm');f.querySelector('[name="feedback"]').value=s;
 if(pct)f.querySelector('[name="percent"]').value=String(pct);
 f.dispatchEvent(new w.SubmitEvent('submit',{bubbles:true,cancelable:true,submitter:f.querySelector('[value="'+op+'"]')}));await wait();
};

await send('revise','Give a reason for each action.');await practice();assert.equal(get(1).state,'revise');
await button('open');await go('check');assert(!query('#tryAgain').hidden);
fill('memo',text+' Here are my corrections.');await go('check');await go('next');await restart();await button('open');assert(query('#personal'));await go('finish');

await teacher();await send('reviewed','Excellent revision.',100);await practice();assert.equal(get(1).percent,100);await button('work');
assert(query('.reviewed').textContent.includes('100%'));console.log('OK teacher, revision, 100%, private notes');assert.deepEqual(log,[]);
await click('[data-act="open"][data-n="8"]');await click('[data-act="tk-jump"][data-n="1"]');assert(query('[data-lab=code] [data-use=wait]').disabled);assert(!query('#goNext').hidden);
await go('course');assert(query('details.purpose').textContent.includes('lifelong fascination'));

await button('out');assert(query('#signIn'));await w.happyDOM.close();
who=4;await init();assert(!query('[data-act=practice]'));assert(!query('[data-act=access]'));assert(query('[data-act=open]'));
await button('open');fill('start','This is my own first response');fill('alt','Someone was asking me for help');await go('check');await go('save');
await w.happyDOM.close();who=2;await init();query('#which').value='1';query('#which').dispatchEvent(new w.Event('change',{bubbles:true}));await wait();await report(0);assert.match(screen(),/own first response/);
assert(!screen().includes('Excellent revision.'));await w.happyDOM.close();
console.log('PASS real class vs practice separation, teacher view of in-progress work, sign out.');
await pg.close();
