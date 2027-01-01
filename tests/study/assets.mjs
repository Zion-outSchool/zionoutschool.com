import { readFileSync, readdirSync, statSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read=path=>readFileSync(path,'utf8');
const ui=read('student-portal.html');
const scripts=[...ui.matchAll(/<script src="\/([^"?]+)/g)].map(m=>m[1]);
assert.deepEqual(scripts,['explore','workshop','discovery','archive','sound','labs','assessment','report','program','supabase-2.121.0','school','journal','plan','checkpoints','enrollment','mentor','portal'].map(name=>'student/'+name+'.js'));
const env=vm.createContext({window:{},structuredClone,localStorage:{getItem:()=>null}});
for(const src of scripts.slice(0,9))vm.runInContext(read(src),env);
vm.runInContext(read('student/journal.js'),env);
const {crossing:parts,learningProgram:course}=env.window;
assert.equal(course.slug,'words-worth-keeping-2027');
const {dictionary,locations}=env.window.wordJournal;
for(const entry of dictionary.values()){
  assert(locations.get(entry.id)?.length,entry.id);
  if(entry.clip)assert(statSync('student/voice/'+entry.clip+'.mp3').size>300);
}
for(const key of locations.keys())assert(dictionary.has(key),key);
console.log('OK',dictionary.size,'journal entries and lesson references');
const sequence=parts.flatMap(part=>part.pages);
const questions=sequence.flatMap(page=>page.tasks);
assert.equal(parts.length,44);
assert.equal(sequence.length,147);
assert.equal(questions.length,161);
assert.equal(new Set(questions.map(t=>t.id)).size,questions.length);
for(const p of parts){
  assert(p.quiet&&p.rubric&&p.lens&&p.goals.length);
  assert(p.refs.length&&p.refs.every(r=>new URL(r.url).protocol==='https:'));
  assert(p.pages.at(-1).tasks.some(t=>!t.choices),'A revision needs an independent written task');
}
for(const t of questions){
  assert(t.q&&t.why&&!t.why.includes('<'));
  if(!t.choices){assert(t.help&&t.words>0);continue;}
  if(t.answer===null)continue;
  assert(t.choices[t.answer]);
  assert.equal(t.tip.length,t.choices.length);
  assert(t.tip.every((s,i)=>i===t.answer?!s:!!s));
}
const activities=Object.values(env.window.studyII.models).map(model=>{
 const state={seen:[]};let out=model.view(state);
 for(const action of model.route){model.use(state,action);out+=model.view(state);}
 assert(state.seen.includes('done'),model.title);return out;
});
const html=activities.join('')+sequence.map(p=>p.body+p.after).join('')+read('student/portal.js');
const names=new Set([...html.matchAll(/data-clip="([a-z]+)"/g)].map(m=>m[1]+'.mp3'));
assert.deepEqual([...names].sort(),readdirSync('student/voice').sort());
for(const f of names)assert(statSync('student/voice/'+f).size>300);
for(const m of html.matchAll(/src="\/(student\/[^"]+\.webp)"/g))assert(statSync(''+m[1]).size>1000);
for(const path of ['student/reader.css','student/portal.css']){
  for(const m of read(path).matchAll(/url\(['"]?(type\/[^'")]+)['"]?\)/g))assert(statSync('student/'+m[1]).size>0);
}
console.log('OK',parts.length,'parts,',sequence.length,'pages,',questions.length,'responses,',names.size,'recordings, field notes, images and font references');
