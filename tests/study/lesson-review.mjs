// Run from the repository root with node tests/study/lesson-review.mjs.
// Exercise the authored lessons without a login, network access or private records.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const env = vm.createContext({window:{}, structuredClone});
for (const name of ['explore','workshop','discovery','archive']) {
  vm.runInContext(readFileSync('student/'+name+'.js','utf8'),env);
}
const {crossing,studyII,archiveStudy} = env.window;
const modelKeys = new Set();
const visited = new Set();
const restore = data => JSON.parse(JSON.stringify(data));
let moves = 0;
for (const part of crossing) {
  const slots = part.pages.map((page,i)=>i);
  const order = part.readingOrder || slots;
  assert.deepEqual([...order].sort((a,b)=>a-b),[...slots]);
  for (const i of order) {
    const pg = part.pages[i];
    for (const [,id] of (pg.body+pg.after).matchAll(/data-past="([^"]+)"/g)) {
      assert(visited.has(id),'No earlier response for '+id+' on '+pg.title);
    }
    for (const t of pg.tasks) {
      assert(!visited.has(t.id),'Duplicate response '+t.id);
      visited.add(t.id);
    }
    for (const [key,need] of pg.need) {
      const m = studyII.models[key];
      if (!m) continue; // The original sound and tracing controls have their own UI.
      assert(pg.body.includes('data-lab="'+key+'"'),key);
      modelKeys.add(key);
      let saved = {seen:[]};
      for (const move of m.route) {
        const data = restore(saved);
        assert(m.view(data).includes('data-use="'+move+'"'),key+' missing '+move);
        m.use(data,move);
        saved = restore(data);
        assert(m.view(saved).length>0,key);
        moves++;
      }
      assert(need.every(s=>saved.seen.includes(s)),key+' lost a step');
    }
  }
}
assert.equal(visited.size,161);
assert.equal(modelKeys.size,Object.keys(studyII.models).length);
const puzzle = crossing[0].pages[4].body;
assert.match(puzzle.replace(/<details\b[^>]*>[\s\S]*?<\/details>/g,''),/asterisk.*reconstructed/);
assert.match(crossing[17].pages[1].after,/guard you.*\?/);
const boat = studyII.models.boatman;
const partial = {seen:[]};
boat.use(partial,'s0c0'); // Retry after a pause.
const resumed=restore(partial);
for(const move of boat.route) boat.use(resumed,move);
assert.equal(resumed.first[0],0);
assert(resumed.seen.includes('done'));
assert.doesNotMatch(boat.view(resumed),/\b(unsafe|untie)\b/i);
const label = crossing[28].pages[2].tasks[0];
for(const word of ['transcript','transcription']) {
  const response='Interview '+word+' names a written copy. The verb has scrib and the noun has script.';
  assert.equal(archiveStudy.checkWriting(label,response),'');
  assert(new RegExp('\\b'+word+'\\b','i').test(crossing[28].rubric));
}
assert.match(crossing[43].pages[2].body,/data-past="a44p"/);
console.log('PASS',visited.size,'answers,',modelKeys.size,'activities,',moves,'restored steps and the return to the original question.');

