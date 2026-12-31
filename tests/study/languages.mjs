import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const read=createRequire(import.meta.url);
globalThis.window=globalThis;
for(const name of ['explore','workshop','discovery','assessment'])read('../../student/'+name+'.js');
const {crossing,wordsStudy:course,studyII,twoKnocks}=window;
const at=n=>crossing[n-1], edition=()=>({wordsEdition:{v:1}});
const present=()=>({state:'started',models:edition(),checks:{},fields:{},tries:{},evidence:{}});
const saved=crossing.map(present);
const step=(id,state,move)=>{
 const model=studyII.models[id];
 assert(model.view(state).includes('data-use="'+move+'"'),id+' missing '+move);
 model.use(state,move);
 return JSON.parse(JSON.stringify(state));
};
let count=0;
for(const [id,{n,i,steps}] of Object.entries(course.keys)){
 const page=at(n).pages[i], model=studyII.models[id];
 assert.equal(page.body.split('data-lab="'+id+'"').length,2,id);
 assert(page.need.some(([k,targets])=>k===id&&targets.includes('done')),id);
 let data={seen:[]};
 for(const move of model.route){
   assert(!data.seen.includes('done'));
   data=step(id,data,move);
 }
 assert(data.seen.includes('done'));assert(Number.isFinite(Date.parse(data.finished)));
 assert.equal(data.first.length,steps.length,id);
 saved[n-1].models[id]=data;
 count+=steps.length;
}
assert.equal(count,61);
assert.equal(Object.keys(course.keys).length,38);
for(const key of ['pine','cedar']){
 const ask=key==='pine'?1:2,reply=3-ask;
 let d=step('sharedKey',{seen:[]},key);
 d=step('sharedKey',d,'ask'+reply);
 assert(d.miss&&!d.sent);
 d=step('sharedKey',d,'ask'+ask);
 assert.match(studyII.models.sharedKey.view(d),/Hears “all well”/);
 d=step('sharedKey',d,'teach');
 assert.equal(studyII.models.sharedKey.view(d).match(/Sends help/g).length,3);
 d=step('sharedKey',d,'reply'+ask);
 assert(d.miss&&!d.seen.length);
 d=step('sharedKey',d,'reply'+reply);
 assert(d.retried&&d.seen.includes('done'));
}
for(const l of crossing){
 const order=l.readingOrder||l.pages.map((_,i)=>i);
 assert.deepEqual([...order].sort((a,b)=>a-b),l.pages.map((_,i)=>i));
 const stops=[0,...l.breaks,l.pages.length];
 for(let i=1;i<stops.length;i++){
   const block=order.slice(stops[i-1],stops[i]).map(i=>l.minutes[i]);
   const total=block.reduce((a,b)=>a+b,0)+(i===stops.length-1?1:0);
   assert(total>0&&total<=15,'Check estimated pause intervals in part '+l.number);
 }
 const w=saved[l.number-1];
 for(const [id,targets] of l.pages.flatMap(p=>p.need)){
   if(!course.keys[id])w.models[id]={seen:targets};
 }
 assert.equal(l.minutes.length,l.pages.length);
 assert(l.minutes.every(t=>Number.isFinite(t)&&t>0));
}
const decisions=crossing.flatMap(l=>course.confirmed(l,saved[l.number-1]));
assert.equal(decisions.filter(row=>row.first!==null).length,49);
assert(decisions.every(row=>row.first!==false));
for(let unit=1;unit<=6;unit++){
 const types=new Set(decisions.filter(x=>at(x.part).investigation===unit).map(x=>x.language));
 assert.deepEqual([...types].sort(),['Greek','Hebrew','Latin'],'Missing evidence in investigation '+unit);
}
// A first miss survives a reload and a repair. An incomplete activity cannot claim a success.
for(const [id,moves,expected] of [
 ['sourceSlip',['src1','form1','form0'],[false]],
 ['recipient',['s0c0','s0c1','s1c2','s2c0'],[false,true,true]],
 ['babel',['ink2','press','ink1','press','ink0','press','ink1','press'],[false,true]],
 ['casting',['cast0','cast4','cast0','cast5','cast2'],[false,true,false]]
]){
 const l=at(course.keys[id].n),w=present();
 w.models[id]={seen:[]};
 for(const move of moves){
   assert.deepEqual(course.confirmed(l,w),[]);
   w.models[id]=step(id,w.models[id],move);
 }
 const result=course.confirmed(l,w);
 assert.deepEqual(result.map(r=>r.first),expected);
 assert(result.every(r=>r.task&&r.evidence&&r.at));
 assert(result[0].evidence.includes(' → '));
 if(id==='sourceSlip')assert(result[0].action.includes('John 2:23'));
}
const strip=course.probe(9,present());
assert.equal(strip.options[strip.key],'resh');
assert.match(strip.why,/left across the gap/);
const hum=course.probe(14,present());
assert.match(hum.q,/inside a word/);assert.equal(hum.options[hum.key],'מ and ם');
const reverse=course.probe(25,present());
assert.equal(reverse.options[reverse.key],'Unclip the strap.');
const final=n=>at(n).pages.at(-1).tasks.at(-1);
const key=final(10);
assert(!course.checkWriting(key,'Mem m, shin sh, resh r.'));
assert(!course.checkWriting(key,'Mem makes /m/, shin makes /sh/, resh makes /r/.'));
assert(course.checkWriting(key,'Mem sh, shin m, resh r.'));
assert(course.checkWriting(key,'Resh r, shin sh, mem m.'));
assert(course.format(key,'Mem m, shin sh, resh r.').startsWith('Sound key'));
const legacy={...present(),state:'reviewed',models:{}};
const title=at(12).pages[0].tasks[0];
assert.equal(course.choices(title,legacy)[0],'The repeated beta');
assert.equal(course.choices(title,present())[0],'The two matching letters');
assert(course.wording(final(28),legacy).includes('Fir'));
assert(!course.wording(final(28),present()).includes('Fir'));
assert.equal(course.wording(final(18),{...present(),models:{wordsEdition:{v:1,older:['w18p20']}}}),course.wording(final(18),legacy));
// Check the submitted data, including an old edition that still needs its original recall key.
const report=(n,submission,student=true)=>twoKnocks.make(i=>i===n?submission:present(),{name:'Example',through:n},student).parts.at(-1);
const now=Date.now(), yesterday=now-86400010;
for(const l of crossing){
 const n=l.number,submitted={...present(),state:'submitted',submittedAt:now};
 const expected=course.probe(n,submitted)||twoKnocks.probes[n];
 assert(!course.probe(n,legacy));
 const waiting=report(n,submitted);
 assert(waiting.recall.wait>0&&!waiting.recall.q);
 submitted.submittedAt=yesterday;
 const ready=report(n,submitted).recall;
 assert.equal(ready.q,expected.q);
 assert.equal(ready.options.length,3);
 assert(!report(n,submitted,false).recall.q);
 submitted.recall={at:now,anchor:yesterday,index:expected.key};
 const result=report(n,submitted).recall;
 assert(result.correct&&result.delayed&&result.days===1);
 const prior=report(n,{...legacy,submittedAt:yesterday,recall:{at:now,anchor:yesterday,index:twoKnocks.probes[n].key}}).recall;
 assert(prior.correct&&prior.delayed&&prior.q===twoKnocks.probes[n].q);
}
console.log('PASS 6 investigations, 38 choice activities, 61 decisions, both cabin keys, repairs, saved prompts and 28 delayed checks in both editions.');
