// Presentation regression: real portal renderer, fictional API, no school requests.
import {Window} from 'happy-dom';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

export function attachFixture(w,mode='home') {
  let signed=mode!=='login',activate=mode==='activate',saving=false,failSave=false,flushes=0;
  const lesson={...w.crossing[0],number:1,state:'started',step:0,percent:null};
  const courses=mode==='empty'?[]:[{id:'fictional-course',name:'Language & Ideas',title:'Words Worth Keeping',term:'Spring',outline:[],lessons:[lesson]},
    {id:'fictional-science',name:'Science',title:'',term:'Spring',summary:'Questions, experiments, and evidence.',outline:[],lessons:[]}];
  const data={name:mode==='long-name'?'Alexandria-Marie Example Student':'Alex',classes:courses};
  w.zionLearning={
    session:async()=>signed?{user:{id:'fictional-student'}}:null,
    profile:async()=>({staff:false}),activating:()=>activate,practice:()=>false,issue:()=>'',
    watch(){},refresh:async()=>{},home:()=>data,wordJournal:async()=>[],
    saving:()=>saving,flush:async()=>{flushes++;if(failSave)throw Error('Your latest changes could not be saved. Please try again.');saving=false;},
    journalNeedsFile:()=>false,enter:async()=>{signed=true;},activate:async()=>{activate=false;},leave:async()=>{signed=false;},
    trail:()=>[{checks:{},fields:{},step:0}],
    fixture:{savePending(fail=false){saving=true;failSave=fail;},flushes:()=>flushes},
  };
}
const files=['explore','workshop','discovery','archive','sound','labs','assessment','report','program','journal'];
const read=file=>readFileSync(file,'utf8');
const wait=async w=>{
  for(let n=0;n<200;n++){await new Promise(r=>setTimeout(r,2));if(!w.document.body.hasAttribute('aria-busy'))return;}
  throw Error('Portal stayed busy');
};
async function screen(mode) {
  const w=new Window({url:'https://example.invalid/student-portal',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
  w.structuredClone=structuredClone;w.confirm=()=>true;w.Audio=class {pause(){} play(){return Promise.resolve();}};
  w.document.body.innerHTML='<div id="shell"></div><div id="notice" hidden></div><main id="main"></main><footer id="foot"></footer>';
  for(const name of files)vm.runInContext(read('student/'+name+'.js'),w);
  attachFixture(w,mode);
  vm.runInContext(read('student/portal.js'),w);
  await wait(w);
  return w;
}
async function click(w,selector){w.document.querySelector(selector).click();await wait(w);}

for(const mode of ['login','activate']){
 const w=await screen(mode),d=w.document;
 assert.equal(d.body.dataset.studentSurface,mode);
 assert.equal(d.querySelectorAll('#main h1').length,1);
 assert.ok(!d.querySelector('#main img[src*="cabin"]'));
 assert.match(d.querySelector('#main').textContent,/your.*big idea/s);
 if(mode==='login'){
  assert.ok(d.querySelector('#signIn [name=email][autocomplete=username]'));
  assert.ok(d.querySelector('#signIn [name=password][autocomplete=current-password]'));
  assert.equal(d.querySelector('a[href="/portal-password-reset"]').getAttribute('rel'),'noopener');
  const form=d.querySelector('#signIn');form.elements.email.value='fixture@example.invalid';form.elements.password.value='fictional-only';
  form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(w);
  assert.equal(d.body.dataset.studentSurface,'today');
 }else {
  const form=d.querySelector('#activate');assert.equal(form.elements.password.minLength,8);
  form.elements.password.value='fictional-only';form.elements.confirm.value='fictional-only';
  form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(w);
  assert.equal(d.body.dataset.studentSurface,'today');
 }
 await w.happyDOM.close();
}
const w=await screen('home'),d=w.document;
assert.equal(d.body.dataset.studentSurface,'today');
assert.equal(d.querySelectorAll('.hub-launchers button').length,3);
assert.ok(d.querySelector('.hub-launchers [data-act="word-weaver"]'));
assert.equal(d.querySelector('.hub-next [data-act="open"]').dataset.n,'1');
assert.match(d.querySelector('.hub-next [data-act="open"]').textContent,/Pick up/);
assert.ok(d.querySelector('a[href="https://classroom.google.com/"]'));
assert.ok(d.querySelector('[data-wj="open"]'),'Course journal remains available');
assert.ok(d.querySelector('[data-act="rp-mine"]'),'Existing report remains available');
await click(w,'.hub-launchers [data-act="courses"]');
assert.equal(d.body.dataset.studentSurface,'','Course pages must not inherit the entrance skin');
assert.match(d.querySelector('#main').textContent,/Science/);
await click(w,'[data-act="today"]');
assert.equal(d.body.dataset.studentSurface,'today');
await click(w,'.hub-launchers [data-act="work"]');
assert.equal(d.body.dataset.studentSurface,'');
await click(w,'[data-act="today"]');
w.zionLearning.fixture.savePending(true);
await click(w,'.hub-launchers [data-act="word-weaver"]');
assert.equal(w.zionLearning.fixture.flushes(),1);
assert.equal(w.location.pathname,'/student-portal','Failed save must block Word Weaver navigation');
assert.match(d.querySelector('#notice').textContent,/could not be saved/);
w.zionLearning.fixture.savePending(false);
await click(w,'.hub-launchers [data-act="word-weaver"]');
assert.equal(w.zionLearning.fixture.flushes(),2);
assert.equal(w.location.pathname,'/student-portal/word-weaver/','Successful save must retain the existing Word Weaver destination');
await w.happyDOM.close();
for(const mode of ['empty','long-name']){
 const w=await screen(mode);
 assert.equal(w.document.body.dataset.studentSurface,'today');
 assert.ok(w.document.querySelector('.hub-launchers [data-act="word-weaver"]'));
 assert.equal(w.document.querySelectorAll('#main h1').length,1);
 if(mode==='empty'){
  assert.ok(!w.document.querySelector('.hub-next [data-act="open"]'));
  assert.ok(!w.document.querySelector('.hub-course-extras'));
  assert.match(w.document.querySelector('#main').textContent,/No open portal lessons/);
 }
 await w.happyDOM.close();
}
console.log('PASS student entrance: sign-in, activation, home, empty/long-name accounts, course/style isolation, journal/report links and save-failure navigation guard.');
