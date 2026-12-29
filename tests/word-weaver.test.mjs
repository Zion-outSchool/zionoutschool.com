import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const text=p=>readFileSync(p,'utf8');
const root='student-portal/word-weaver/';
const files=(dir,prefix='')=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
 if(['node_modules','dist','.git'].includes(entry.name)||entry.name.startsWith('.env'))return [];
 const name=prefix+entry.name;return entry.isDirectory()?files(join(dir,entry.name),name+'/'):[name];
}).sort();
const hash=value=>createHash('sha256').update(value).digest('hex');
test('Word Weaver release matches its source and every generated asset',()=>{
 const manifest=JSON.parse(text(root+'release.json')),source='apps/word-weaver';
 assert.equal(manifest.sourceHash,hash(files(source).map(file=>file+'\0'+hash(readFileSync(join(source,file)))).join('\n')),'Rebuild Word Weaver after changing its source.');
 for(const asset of manifest.assets)assert.equal(hash(readFileSync(root+asset.file)),asset.sha256,asset.file);
 const html=text(root+'index.html');
 assert.match(html,/\/student-portal\/word-weaver\/assets\//);
 for(const asset of manifest.assets.filter(x=>x.file.endsWith('.js'))){
  const code=text(root+asset.file);
  assert.ok(!/sb_secret_[A-Za-z0-9_-]{15,}|SUPABASE_SERVICE_ROLE_KEY|visual-fixture|Morgan Reed/.test(code),asset.file+' contains a server credential or visual fixture.');
 }
});
test('portal opens Word Weaver after its existing draft-flush guard',()=>{
 const portal=text('student/portal.js');
 assert.match(portal,/\['word-weaver','Word Weaver'\]/);
 assert.ok(portal.indexOf("if(act==='word-weaver')")>portal.indexOf('await api.flush()'));
 assert.match(portal,/location.assign\('\/student-portal\/word-weaver\/'\)/);
 assert.match(text('_redirects'),/\/student-portal\/word-weaver\/\* \/student-portal\/word-weaver\/index.html 200/);
 assert.ok(!/\/student-portal\/word-weaver \/student-portal\/word-weaver\/ 301/.test(text('_redirects')),'Netlify normalizes trailing slashes when matching redirect rules.');
 const rules=text('_redirects');
 const assetRule=rules.indexOf('/word-weaver-asset-not-found.txt 404');
 assert.ok(assetRule>=0&&assetRule<rules.indexOf('/student-portal/word-weaver/*'),'Missing assets must not receive a cacheable SPA document.');
 assert.match(text('_headers'),/https:\/\/zwoivkqmnriwtokpbmdo.supabase.co/);
});
