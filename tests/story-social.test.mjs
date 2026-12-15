import test from 'node:test';
import assert from 'node:assert/strict';
import {shareLink,copyLink,storyLink} from '../story-social.mjs';
test('individual links resolve to the correct website reader with an encoded ID',()=>{
 assert.equal(storyLink('https://zionoutschool.com','42'), 'https://zionoutschool.com/?story=42#stories-heading');
 assert.equal(storyLink('https://zionoutschool.com','42',true), 'https://zionoutschool.com/tonight-at-the-table?conversation=42');
 assert.match(storyLink('https://zionoutschool.com','a&b'),/story=a%26b/);
});
test('native sharing receives only the selected public link; cancellation does not copy',async()=>{
 let sent,copied=false; const data={title:'One question',url:'https://zionoutschool.com/?story=42'};
 assert.equal(await shareLink(data,{share:async value=>sent=value}), 'shared');assert.deepEqual(sent,data);
 assert.equal(await shareLink(data,{share:async()=>{throw Object.assign(Error(),{name:'AbortError'});},clipboard:{writeText:async()=>copied=true}}),'cancelled');
 assert.equal(copied,false);
});
test('unavailable native sharing falls back to copying; denied clipboard offers manual selection',async()=>{
 let copied;
 assert.equal(await shareLink({url:'https://zionoutschool.com/'},{clipboard:{writeText:async value=>copied=value}}),'copied');
 assert.equal(copied,'https://zionoutschool.com/');
 assert.equal(await shareLink({url:copied},{share:async()=>{throw Error();}}),'manual');
 assert.equal(await copyLink(copied,{}),'manual');
});
