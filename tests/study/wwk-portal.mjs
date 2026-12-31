// Run the real portal UI against a disposable roster. All prompts here are fictional.
import {Window} from 'happy-dom';
import {readFileSync as file} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {db,sql,role,seed,id,course,enrollment,release,call} from './setup.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let w,d,errors=[],offline=false;
const $=s=>d.querySelector(s), main=()=>$('#main').textContent.replace(/\s+/g,' ').slice(0,170);
const wait=async()=>{for(let i=0;i<500;i++){await delay(3);if(!d.body.hasAttribute('aria-busy'))return;}throw Error('Timeout');};
async function click(a,attrs=''){
 const sel='[data-act="ww-'+a+'"]'+attrs;
 const b=$(sel);assert(b,'Missing '+sel+' '+main()+' '+$('#notice').textContent);b.click();await wait();
 if(!$('#notice').hidden&&!$('#notice').classList.contains('good')&&!offline)throw Error($('#notice').textContent);
}
function fill(k,value){const x=$('#ww-'+k);assert(x,'Missing '+k+' '+main());x.value=value;x.dispatchEvent(new w.Event('input',{bubbles:true}));}
const task=key=>click('task','[data-code="'+key+'"]');
async function init(user,hash=''){
 if(w)await w.happyDOM.abort();
 await role(user);
 w=new Window({url:'https://example.invalid/student-portal'+hash,settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true}});
 d=w.document;const html=file('student-portal.html','utf8');
 d.body.innerHTML=html.split('<body data-learning-page="student">')[1].split('<script')[0];d.body.dataset.learningPage='student';
 w.confirm=()=>true;w.structuredClone=structuredClone;
 w.addEventListener('error',e=>errors.push(e.message));
 w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:id(user)}}}}),onAuthStateChange(){}},
   rpc:async(name,{op,args})=>{
     if(offline)return {error:{message:'offline'}};
     assert(['zion_word_journal','zion_study','zion_wwk'].includes(name));
     try{return {data:await sql('select public.'+name+'($1,$2) v',[op,args])};}catch(error){errors.push(error.message);return {error};}
   }})};
 for(const [,src] of html.matchAll(/src="\/(student\/[a-z]+\.js)/g))vm.runInContext(file(src,'utf8'),w);
 await wait();
}
try{
 for(const f of ['20261227201627_zion_investigations_7_to_10','20261231173358_wwk_assessments',
  '20261231224630_wwk_individual_pacing','20261231231123_student_study_plans','20261231232425_wwk_assessment_pacing'])
  await db.exec(file('supabase/migrations/'+f+'.sql','utf8'));
 await seed();await role(2);await release(44);await init(2,'#assessments');
 await click('demo');await click('trial','[data-i="2"]');assert.match($('#ww-trial').textContent,/Two points/);await click('home');
 await click('class');await click('enable');await click('setup');
 const bank={edition:'WWK-11-1'};
 for(let n=1;n<=5;n++)for(let f of ['A','B'])bank['Q'+n+f]={items:Array(5).fill('fictional '+f+' [[א|ב]]'),key:Array(5).fill('faculty only')};
 await sql('select public.zion_wwk($1,$2) v',['bank',{course,bank}]);
 await click('home');await click('class');await click('learner');await task('Q1');await click('release');
 await init(4);await delay(120);await click('home');await task('Q1');assert.equal(d.querySelectorAll('.ww-tiles bdi').length,10);
 assert(!d.body.textContent.includes('faculty only'));
 fill('a0','First response');await delay(900);assert.match($('#ww-saved').textContent,/Saved/);
 await click('pause');await task('Q1');assert.equal($('#ww-a0').value,'First response');
 offline=true;fill('a1','Kept offline');await click('pause');assert.equal($('#ww-a1').value,'Kept offline');offline=false;
 await click('help');await init(2);await click('home');await click('job');assert(!d.body.textContent.includes('Kept offline'));
 fill('reply','Point instead.');await click('reply');await init(4);await click('home');await task('Q1');assert(d.body.textContent.includes('Point instead.'));
 for(let i=2;i<5;i++)fill('a'+i,'Response '+i);
 await click('submit');await init(2);await click('home');await click('job');
 assert(d.body.textContent.includes('faculty only'));
 for(let i=0;i<5;i++)fill('rate'+i,i===4?'1':'2');
 fill('note','Check the final sound.');await click('review');
 assert.equal(await sql('select count(*)::int v from gradebook_marks'),0);
 await click('post');assert.equal(Number(await sql('select score v from gradebook_marks')),9);
 await click('skill');fill('skill','Greek · read a letter aloud');fill('sample','Sample one');fill('observation','Read independently.');fill('step','Compare a new form.');fill('level','2');fill('tool','Student');$('#ww-fresh').checked=true;await click('observe');
 assert(d.body.textContent.includes('Compare a new form.'));
 await task('E1');await click('release');await init(4);await click('home');await task('E1');
 assert(!$('#ww-a1'));fill('a0','First thought');await click('start');assert(!$('#ww-a0'));assert($('#ww-a1'));await click('pause');await task('E1');
 for(let i=1;i<6;i++)fill('a'+i,'My example '+i);
 await click('submit');await init(2);await click('home');await click('job');fill('note','Check a second clue');await click('return');
 await click('learner');await task('P11');assert(d.body.textContent.includes('Part 48'));await click('release');
 await init(4);await click('home');await task('P11');
 fill('a0','My label');fill('a1','Two language clues');fill('a2','First reader');await click('submit');
 await init(2);await click('home');await click('job');assert(d.body.textContent.includes('Two language clues'));
 fill('rate0','1');fill('rate1','1');fill('note','Your revision fits.');await click('review');await click('post');
 assert.equal(await sql('select count(*)::int v from gradebook_marks'),2);
 assert.deepEqual(errors,[]);
 console.log('PASS. Class, phone-safe tiles, saved draft, offline retry, help, review, post, mastery, first reading, exam revision and U11.');
}catch(e){console.error(e.message,errors,e.stack?.slice(0,570),d?.querySelector('#notice')?.textContent);process.exitCode=1;}
finally{if(w)await w.happyDOM.abort();await db.close()}
