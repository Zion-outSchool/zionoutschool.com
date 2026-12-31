// Confirm badge behavior without a real portal session or delivery channel.
import {Window} from 'happy-dom';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync('student/teacher-alert.js','utf8');
const tick=()=>new Promise(r=>setTimeout(r,25));
for(const file of ['gradebook.html','family-portal.html']){
 const w=new Window({url:'https://example.invalid',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true}});
 const d=w.document;
 const html=readFileSync(file,'utf8');
 assert(html.includes('student/teacher-alert.js'));
 const staff=file==='family-portal.html';
 d.body.innerHTML=(staff?'<div data-portal-preview hidden></div><li data-portal-gradebook hidden>':'<div id="gradebook" hidden>')+
    html.match(/<a data-wwk-inbox.*?<\/a>/s)[0]+(staff?'</li>':'</div>');
 let count=2,calls=0;
 w.portalClient={rpc:async(name,args)=>{
   assert.equal(name,'zion_wwk');assert.equal(args.op,'count');calls++;return {data:count};
 }};
 const host=d.querySelector('[data-portal-gradebook],#gradebook'),text=()=>d.querySelector('[data-wwk-status]').textContent;
 // Let the simulated page finish its initial load before attaching the visibility observer.
 await tick();vm.runInContext(src,w);await tick();assert.equal(calls,0);
 host.hidden=false;await tick();assert(text().includes('2 teacher actions'));
 count=0;d.dispatchEvent(new w.Event('visibilitychange'));await tick();assert(text().includes('Nothing waiting'));
 if(staff){
   d.querySelector('[data-portal-preview]').hidden=false;await tick();
   assert.equal(d.querySelector('[data-wwk-inbox]').hidden,true);
   assert(!text().includes('waiting'));
 }
 host.hidden=true;await tick();assert.equal(text(),'Assessment inbox');
 await w.happyDOM.abort();
}
console.log('PASS. Staff home and gradebook counts, refresh, hidden sign-in and family preview.');
