import {db,sql,seed,role,deny,call,release,course,reports} from './setup.mjs';
import assert from 'node:assert/strict';
const word=(op,args={})=>sql('select public.zion_word_journal($1,$2) v',[op,args]);
const term='bi',note='What does the two count? <em>מַיִם</em> φωνή';
try {
  await seed();
  await role(2);await release(8);
  await role(1,'anon');await deny(()=>word('list'),'42501');
  for(const n of [3,5]){await role(n);await deny(()=>word('keep',{term}),'42501');}
  await role(4);
  await deny(()=>sql('select * from zion_study.word_journal'),'42501');
  await deny(()=>word('keep',{term:'<script>'}),'22023');
  const a=await word('keep',{term});
  assert(!('author' in a));assert.equal(a.note,'');
  await deny(()=>word('edit',{...a,note:'a'.repeat(601)}),'22023');
  const b=await word('edit',{...a,note});
  assert.equal((await word('keep',{term})).note,note);
  assert.equal((await word('list')).length,1);
  await deny(()=>word('edit',{...a,note:'stale'}),'40001');
  await deny(()=>word('remove',a),'40001');
  await role(2);
  assert.deepEqual(await word('list',b),[]);
  assert(!JSON.stringify(await reports()).includes(note));
  await deny(()=>word('remove',b),'40001');
  assert.equal((await word('keep',{term})).note,'');
  await role(1);
  assert.deepEqual(await word('list'),[]);
  const {id}=await import('./setup.mjs');
  const access=enabled=>call('access',{account:id(4),student:id(14),enabled});
  await access(false);await role(4);await deny(()=>word('list'),'42501');
  await role(1);await access(true);
  await role(4);
  assert.equal((await word('list'))[0].note,note);
  await word('remove',b);assert.deepEqual(await word('list'),[]);
  await role(2);assert.equal((await word('list')).length,1);
  console.log('PASS private journal, Unicode, identity, duplicates, denied access, stale writes and deletion.');
} finally {await db.close();}
