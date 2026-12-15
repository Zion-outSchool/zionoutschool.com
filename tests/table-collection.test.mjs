import test from 'node:test';
import assert from 'node:assert/strict';
import {conversations,question,createDeck,searchConversations} from '../table-collection.mjs';
const post = (id,date,caption='Context, not the question.',alt='What could you teach a grown-up?') => ({id,date,caption,topics:['table'],slides:[{id,alt}]});
test('collection deduplicates, sorts, and excludes unrelated stories; empty collection is safe',()=>{
 const a=post('1','2026-12-14'),b=post('2','2026-12-15');
 assert.deepEqual(conversations([a,b,a,{...a,id:'3',topics:['learning']}]).map(p=>p.id),['2','1']);
 assert.deepEqual(conversations([]),[]);
});
test('question uses explicit caption intent or image alternative text, never an arbitrary first line',()=>{
 assert.equal(question(post('1','', 'A lovely evening.','')), '');
 assert.equal(question(post('1','')), 'What could you teach a grown-up?');
 assert.equal(question(post('1','','Tonight at the Table\nQuestion: What matters most?')), 'What matters most?');
});
test('random deck explores collection without immediate repeats, then resets; single is safe',()=>{
 const deck=createDeck(['a','b','c'],[],()=>0); let id='a'; const seen=[id];
 for(let i=0;i<2;i++){id=deck.next(id);seen.push(id);}
 assert.equal(new Set(seen).size,3); assert.notEqual(deck.next(id),id);
 const resumed=createDeck(['a','b','c'],['a','b'],()=>0);assert.equal(resumed.next('b'),'c');
 assert.equal(createDeck(['a']).next('a'),'a');
});
test('archive searches caption and accessible question, supports chronological browsing without changing source',()=>{
 const posts=[post('2','2026-12-15','A little gratitude.','How can we help?'),post('1','2026-12-14','Imagine.','What could a tree say?')];
 assert.equal(searchConversations(posts,'TREE')[0].id,'1');
 assert.equal(searchConversations(posts,'gratitude')[0].id,'2');
 assert.deepEqual(searchConversations(posts,'',true).map(p=>p.id),['1','2']);
 assert.equal(posts[0].id,'2');assert.deepEqual(searchConversations(posts,'no match'),[]);
});

test('series heading followed by a question is accessible without duplicate question entry',()=>{
 assert.equal(question(post('1','','Tonight at the Table\n\nWhat could you teach us?\n\nEveryone gets a turn.','')), 'What could you teach us?');
 assert.equal(question(post('1','','Tonight at the Table\n\nSome context.\n\nWhat could you teach us?','')), '');
});
