// Uses simulated browser controls and silent media substitutes for repeatable checks.
import { Window } from 'happy-dom';
import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {db as pg,sql,call,seed,role,id,release} from './setup.mjs';
await seed();await role(2);await release(8);
let who=2;
const base='./', path=base+'student/';
const wait=async()=>{for(let i=0;i<300;i++){await new Promise(r=>setTimeout(r,2));if(!d.body.hasAttribute('aria-busy'))return;}throw Error('Timed out')};
const js=['explore','workshop','discovery','sound','labs','assessment','report','program','school','journal','portal'].map(n=>file(path+n+'.js','utf8'));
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
const sample={
 memo:'East waits while west crosses because their keys reverse the meaning of two taps. Agree on one to wait, two to cross. Try both in mixed order. Each side should show matching cards without looking across.',
 engineer:'My lips stay closed. The nose carries air during a hum. For bail the backed up air escapes as my lips part.',
 field:'Count the two sides. Fold through the body and test whether the left and right wing edges match.',
 voice:'The sheep follow the shepherd and recognize his voice. Telephone shares the Greek sound family, phon.',
 twowords:'Both begin with the hum m. Check the dictionary entries and the words around them.',
 fix:'Pause two seconds between messages. One tap, pause, then two taps.',
 test:'Would you like the steering part or the small metal piece?',
 finalsignal:'I heard two knocks and guessed a visitor. If we agreed on a danger code I would wait.'
};
const fill=(id,s=text)=>answer('[data-field="'+id+'"]',s);
await init();
const mine=()=>button('rp-mine');
const report=n=>click('[data-act="rp-teacher"][data-i="'+n+'"]');

const activeReport=()=>w.zionLearning.report(who===4?id(24):id(who));
const screen=()=>query('#main').textContent;
assert.match(screen(),/My practice/);assert(query('nav [data-act=word-weaver]'));await practice();
assert(query('nav [data-act=word-weaver]'));
await button('open');fill('start','my draft for the first part');
offline=true;await go('save');assert.match(query('#notice').textContent,/Unsaved/);assert(query('[data-field=start]'));
offline=false;await go('save');await button('open');assert.equal(query('[data-field=start]').value,'my draft for the first part');
await teacher();await report(0);assert(!screen().includes('my draft for the first part'));
await practice();await button('open');await restart();await button('open');
assert.equal(query('[data-field=start]').value,'my draft for the first part');console.log('PASS interrupted save, resume, unchecked draft.');
for(const l of w.crossing.slice(0,8)){
 let n=l.number;
 const order=l.readingOrder||l.pages.map((_,i)=>i);
 if(n===2)assert.deepEqual(Array.from(order),[0,1,3,2]);
 for(const i of order){
   const page=l.pages[i];
   assert.equal(query('.leaf h1').textContent,page.title);
   assert.equal(query('.walk .station[aria-current]').dataset.n,String(i));
   assert(query('.leaf>.over').textContent.includes('Page '+(order.indexOf(i)+1)+' of'));
   if(n===1&&i<=4){
     assert(query('[data-pie-wait]')&&!query('a[href*="etymonline.com"]'));
   }
   if(n===1&&i===4){
     for(const key of ['etymology','pie','asterisk']){
       const inline='.wj-inline[data-wj-key='+key+']';
       await click(inline);
       assert.equal(query('.wj-chip[data-wj-key='+key+']').dataset.kept,'true');
     }
     await restart();await button('open');await click('.walk [data-wj=open]');
     assert(query('[data-term=etymology]'));assert(query('[data-term=pie]'));assert(query('[data-term=asterisk]'));
     await click('[data-wj=close]');
     await click('[data-lab=pieClue] [data-use=s0c0]');
     assert(query('[data-lab=pieClue] .rethink')&&!query('a[href*="etymonline.com"]'));
   }
   if(n===2&&i===3){
     assert(query('[data-act=tk-jump][data-n="2"]').disabled);
     assert(query('[data-field=line1]'));
     await restart();await button('open');assert.equal(query('.leaf h1').textContent,page.title);
   }
   if(n===2&&i===2){
     assert(query('.wwCompare [data-clip=mare]')&&query('.wwCompare [data-clip=bear]'));
     assert(query('.wwCompare .wj-inline[data-wj-key=m]')&&query('.wwCompare .wj-inline[data-wj-key=b]'));
     assert(query('[data-lab=humPrint] [data-clip=mu]'));
     await click('.travel [data-act=tk-jump]');
     assert(query('[data-field=line1]').closest('fieldset').disabled);
     await go('next');assert.equal(query('.leaf h1').textContent,page.title);
   }
   if(n===3&&i===1){
     assert(!query('.leaf [data-lab=boneLabel]'));
     assert(query('.leaf [data-field=buzz]'));
     assert(!query('.leaf>details')&&query('#teaching').hidden);
   }
   if(n===3&&i===3){
     const card='[data-lab=boneLabel]';
     assert.equal(query(card+' #question-boneLabel').textContent,'Which Latin word means “stirrup”?');
     assert.equal(d.querySelectorAll(card+' figure svg[aria-label]').length,2);
     assert.deepEqual([...d.querySelectorAll(card+' .wKeys button')].map(b=>b.textContent),['malleus','stapes','incus']);
     assert.equal(query(card+' .wKeys').getAttribute('aria-labelledby'),'question-boneLabel');
     await click(card+' [data-use=s0c0]');
     assert.match(query(card+' [role=alert]').textContent,/Malleus means “hammer/);
     await restart();await button('open');
     assert.match(query(card+' [role=alert]').textContent,/hammer/);
     await click(card+' [data-use=s0c2]');
     assert.match(query(card+' [role=alert]').textContent,/Incus means “anvil/);
     assert(!get(3).models.boneLabel.seen.includes('done'));
   }
   await go('check');
   assert(!get(n).checks[i],'missing response should block');
   for(const [name,values] of page.need){
    if(w.studyII.models[name]){
     for(const x of w.studyII.models[name].route){
       await click('[data-lab="'+name+'"] [data-use="'+x+'"]');
       if(name==='pieClue'&&x==='s0c1')assert(!query('a[href*="etymonline.com"]'));
       if(name==='sharedKey'&&x==='ask1'){await restart();await button('open');assert(get(n).models.sharedKey.sent);}
     }
     if(name==='boneLabel'){
       assert.equal(query('[data-lab=boneLabel] .wwFound strong').textContent,'stapes');
       assert.match(query('[data-lab=boneLabel] .wwFound').textContent,/Latin word for “stirrup/);
       assert(!query('[data-lab=boneLabel] [role=alert]'));
       const row=w.wordsStudy.confirmed(l,get(3)).find(r=>r.id==='boneLabel:0');
       assert.equal(row.evidence,'malleus → stapes');
       assert.equal(row.first,false);
     }
     if(name==='pieClue'){
       assert(query('.leaf a[href$="/word/sign"]')&&query('.fieldguide a[href$="/word/signal"]'));
       assert(!query('[data-pie-wait]'));
       await restart();await button('open');
       assert(query('.fieldguide a[href$="/word/asterisk"]')&&query('.leaf a[href$="/word/sine"]'));
     }
    }else if(name==='wave'){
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
       fill(t.id,sample.finalsignal);await go('check');assert(!query('#retry-finalair').hidden);
       fill(t.id,'I keep my lips together. The air escapes through the nose as I hum. For b I release the lips and a wave carries the sound.');
     } else if(t.id==='finalidea'){
       fill(t.id,'A single sound changes which word the listener recognizes. An English learner may hear only a difference, without picturing either animal.');
     } else if(sample[t.id])fill(t.id,sample[t.id]);else fill(t.id,t.id==='alt'?'A branch tapped the door.':t.id==='line2'?'I crept back inside and slid the bolt.':text);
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
   if(n===1&&i===1){
     const side='.walk [data-wj=open]',drawer='#word-journal',kept='.wj-chip[data-wj-key=observation]';
     assert(query(side));assert(query('.wj-inline[data-wj-key=observation]'));
     await click(side);assert(query(drawer).textContent.includes('A word worth keeping'));await click('[data-wj=close]');
     await click(kept);assert.equal(query(kept).dataset.kept,'true');
     await click(kept);answer('#wj-note','A personal word <img src=x> מַיִם');
     await click('[data-wj=note]');await click('[data-wj=back]');
     assert.equal(d.querySelectorAll('.wj-item').length,1);assert(!query('.wj-item img'));assert.match(query('.wj-item').textContent,/personal word/);
     await click('[data-wj=study]');assert(query('.wj-item details:not([open])'));await click('[data-wj=study]');
     let sheet;
     w.print=()=>{sheet=query('#wj-print').textContent;w.dispatchEvent(new w.Event('afterprint'));};
     await click('[data-wj=quiz]');assert(!sheet.includes('notice directly'));assert.match(sheet,/observation/);
     await click('[data-wj=print]');assert(sheet.includes('notice directly'));assert(!sheet.includes('personal word'));
     await click('[data-wj=close]');assert(!query(drawer));assert(!query('#teaching').hidden);
   }
   if(n===4&&i===1){
     await click('.wj-chip[data-wj-key=bi]');
     await click('.walk [data-wj=open]');assert.equal(d.querySelectorAll('.wj-item').length,5);
     answer('#wj-search','bi-');assert.equal(d.querySelectorAll('.wj-item').length,1);answer('#wj-search','');
     await click('[data-wj=close]');
   }
   if(n===4&&i===5){
     assert(query('.task textarea[data-field=field]').getAttribute('aria-label').includes('bilateral symmetry'));
     assert(query('.insect.no-spots'));assert(!query('.insect .wing-dots'));
     await use('fold');assert(query('.insect.folded.no-spots'));
     await use('spots');assert(query('.insect.folded:not(.no-spots)'));assert(query('.insect .wing-dots'));
     await use('spots');assert(!query('.insect .wing-dots'));
   }
   if(n===4&&i===4||n===6&&i===1||n===7&&i===0){
     const term=({4:'polysemy',6:'phone',7:'mem'})[n];
     await click('.wj-chip[data-wj-key='+term+']');
     await click('.walk [data-wj=open]');
     assert(query('[data-term='+term+']'));assert(!query('.wj-item img'));
     if(n===7){
       const box=query('#wj-section');box.value='letters';box.dispatchEvent(new w.Event('change',{bubbles:true}));
       assert.equal(d.querySelectorAll('.wj-item').length,1);
       assert(query('.wj-item [lang=he][dir=rtl]'));
       box.value='';box.dispatchEvent(new w.Event('change',{bubbles:true}));
       assert(query('.wj-item [lang=el][dir=ltr]'));
       await click('[data-term=mem]');await click('[data-wj=remove]');assert(!query('[data-term=mem]'));
     }
     await click('[data-wj=close]');
   }
   if(n===3&&i<3){
     if(i===0){
       const pair='#teaching .wwStirrups';
       assert.equal(d.querySelectorAll(pair+' figure svg[aria-label]').length,2);
       assert.match(query(pair+' summary').textContent,/Turn the bone upright/);
       assert(query(pair+'.wwTurnable .wwEarBone'));
       assert.equal(query(pair+' details').open,false);
       await click(pair+' summary');assert(query(pair+' details').open);
       await click(pair+' summary');assert(!query(pair+' details').open);
       for(const name of ['malleus','incus','stapes'])assert(query('#teaching .wj-inline[data-wj-key='+name+']'));
       assert(!query('.leaf [data-lab=boneLabel]'));
     }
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
       // Advance a synthetic clock so this tests what the learner can read at each stop.
       const oldRaf=w.requestAnimationFrame,oldCancel=w.cancelAnimationFrame;
       let tick;
       w.requestAnimationFrame=fn=>(tick=fn,77);
       w.cancelAnimationFrame=()=>{tick=null;};
       const frame=ms=>{const fn=tick;tick=null;assert(fn,'expected a frame at '+ms);fn(ms);};
       const caption=()=>query(panel+' .z-explain').textContent;
       try{
         await click(panel+' [data-z-action=restart]');await click(panel+' .z-play');
         const first=caption();
         frame(0);frame(13000);assert(tick);frame(17000);
         assert(!tick);assert.equal(caption(),first);
         assert.equal(query(panel+' .z-play').textContent,'Replay stage');
         await click(panel+' [data-z-action=advance]');frame(0);frame(17000);
         assert(!tick);assert.equal(query(panel).dataset.focus,'1');assert.notEqual(caption(),first);
         await click(panel+' [data-z-action=all]');frame(0);frame(15500);
         assert.equal(caption(),first);frame(16100);assert.equal(query(panel).dataset.focus,'1');
         frame(65000);assert(!tick);assert.equal(query(panel).dataset.focus,String(labels.length-1));
       }finally{
         w.zionSound.pause();w.requestAnimationFrame=oldRaf;w.cancelAnimationFrame=oldCancel;
       }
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
assert.equal(r.submitted,8);assert.equal(r.checked,39);assert.equal(r.pages,99);
assert.equal(st.known,34);assert.equal(st.first,0);assert.equal(st.fixes.length,34);
assert.equal(st.pct,100);assert.equal(st.total,51);assert.equal(st.labs.length,17);assert.equal(st.writing.length,13);
assert.equal(st.participationUnits,68);assert(st.participation<100);assert(st.concerns.length>0);
assert(st.labs.find(a=>a.id==='pieClue').help);
assert(st.labs.find(a=>a.id==='sharedKey').text.includes('Pine'));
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
fill('memo',sample.memo+' The two ends have opposite keys.');await go('check');await go('next');await restart();await button('open');assert(query('#personal'));await go('finish');

await teacher();await send('reviewed','Excellent revision.',100);await practice();assert.equal(get(1).percent,100);
await teacher();await send('revise','Give the reader a more vivid gesture.');await practice();assert.equal(get(2).state,'revise');
await button('open');assert(query('[data-field=line1]'));
fill('line1','reached up and pulled a rope from the peg.');await go('check');await go('next');
assert(query('[data-field=isolate]'));await go('next');assert(query('#personal'));await go('finish');
assert.equal(get(2).state,'submitted');console.log('PASS returned writing opens at the latch and reaches the quiet minute.');
await button('work');
assert(query('.reviewed').textContent.includes('100%'));console.log('OK teacher, revision, 100%, private notes');assert.deepEqual(log,[]);
await click('[data-act="open"][data-n="8"]');await click('[data-act="tk-jump"][data-n="1"]');assert(query('[data-lab=code] [data-use=wait]').disabled);assert(!query('#goNext').hidden);
await go('course');assert(query('details.purpose').textContent.includes('lifelong fascination'));

await button('out');assert(query('#signIn'));await w.happyDOM.close();
who=4;await init();assert(!query('[data-act=practice]'));assert(!query('[data-act=access]'));assert(query('[data-act=open]'));
assert(query('nav [data-act=word-weaver]'));
await button('open');fill('start','This is my own first response');fill('alt','Someone was asking me for help');await go('check');await go('save');
await w.happyDOM.close();who=2;await init();query('#which').value='1';query('#which').dispatchEvent(new w.Event('change',{bubbles:true}));await wait();await report(0);assert.match(screen(),/own first response/);
assert(!screen().includes('Excellent revision.'));await w.happyDOM.close();
console.log('PASS real class vs practice separation, teacher view of in-progress work, sign out.');
// An uninstalled journal procedure is different from a connection or permission problem.
const journalBtn='[data-wj=open]';
const journalClose=()=>click('[data-wj=close]');
const loadFile=async value=>{
  const picker=query('#wj-file');
  const selected=new w.File([value],'Words-Worth-Keeping.json',{type:'application/json'});
  Object.defineProperty(picker,'files',{configurable:true,value:[selected]});
  picker.dispatchEvent(new w.Event('change',{bubbles:true}));
  for(let i=0;i<500&&!query('.wj-status')?.textContent.match(/^(Added|Choose|No new)/);i++)await new Promise(r=>setTimeout(r,3));
};
who=4;wordError='PGRST202';await init();
assert(query('.wj-tab'));await click(journalBtn);
assert.match(query('.wj-foot').textContent,/tab only/i);
const noteHere='Paired words · φωνή · מַיִם';
const row={term:'bi',note:noteHere};
const fileBody=rows=>JSON.stringify({format:'zion-word-journal-v1',entries:rows});
await loadFile(fileBody([{term:'phone',note:'good'}, {term:'unknown',note:'wrong'}]));
assert.match(query('.wj-status').textContent,/Choose/);assert.equal((await w.zionLearning.wordJournal('list')).length,0);
await loadFile(fileBody([row]));assert.match(query('.wj-status').textContent,/Added 1/);
assert.equal(query('.wj-mine').textContent,noteHere);
await click('[data-term=bi]');answer('#wj-note','My two lips');await click('[data-wj=note]');
await click('[data-wj=back]');assert(w.zionLearning.journalNeedsFile());
let fileOut;
const make=w.URL.createObjectURL,releaseUrl=w.URL.revokeObjectURL,clickLink=w.HTMLAnchorElement.prototype.click;
w.URL.createObjectURL=blob=>{fileOut=blob;return 'blob:test';};
w.URL.revokeObjectURL=()=>{};
w.HTMLAnchorElement.prototype.click=function(){assert(this.download==='Words-Worth-Keeping.json');};
await click('[data-wj=download]');
w.URL.createObjectURL=make;w.URL.revokeObjectURL=releaseUrl;w.HTMLAnchorElement.prototype.click=clickLink;
const downloaded=JSON.parse(await fileOut.text());
assert.equal(downloaded.entries[0].note,'My two lips');assert(!('owner' in downloaded));
assert(!w.zionLearning.journalNeedsFile());
await journalClose();await button('open');assert.equal(query('.walk [data-wj-size]').textContent,'1');
await click(journalBtn);await loadFile(fileBody([row,{term:'phone',note:'Voice.'}]));
assert.match(query('.wj-status').textContent,/Added 1/);
assert.match(query('.wj-results').textContent,/My two lips/);
assert.equal(w.localStorage.length,0);
await journalClose();w.confirm=()=>false;await button('out');assert(query('.wj-launch'));
w.confirm=()=>true;await button('out');assert(query('#signIn'));assert(!w.sessionStorage.getItem('zion-journal-tab-v1'));
await w.happyDOM.close();
wordError='42501';await init();assert(!query('.wj-tab'));await click(journalBtn);
assert.match(query('.wj-status').textContent,/access/);assert(!query('#wj-file'));await journalClose();
await button('open');assert(query('.leaf'));await w.happyDOM.close();
wordError=null;await init();await click(journalBtn);
assert(!query('.wj-item'));await loadFile(JSON.stringify(downloaded));
assert.match(query('.wj-status').textContent,/Added 1/);assert.equal(query('.wj-mine').textContent,'My two lips');
await loadFile(fileBody([row]));assert.match(query('.wj-status').textContent,/No new/);
assert.equal(query('.wj-mine').textContent,'My two lips');await journalClose();
offline=true;await click(journalBtn);assert(!query('.wj-tab'));assert(query('.wj-status.error'));
offline=false;await click('[data-wj=retry]');assert.equal(query('.wj-mine').textContent,'My two lips');
await journalClose();await button('out');assert.deepEqual(log,[]);await w.happyDOM.close();
console.log('PASS file and account modes, Unicode, safe import, preserved notes, retry and sign-out cleanup.');
await pg.close();
