import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const website=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=join(website,'apps/word-weaver');
const output=join(website,'student-portal/word-weaver');
const files=(dir,prefix='')=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  if(['node_modules','dist','.git'].includes(entry.name)||entry.name.startsWith('.env'))return [];
  const name=prefix+entry.name;
  return entry.isDirectory()?files(join(dir,entry.name),name+'/'):[name];
}).sort();
execFileSync(process.platform==='win32'?'npm.cmd':'npm',['run','build:portal'],{cwd:source,stdio:'inherit'});
// This directory belongs only to the generated Word Weaver release.
if(existsSync(output))rmSync(output,{recursive:true});
mkdirSync(output,{recursive:true});cpSync(join(source,'dist'),output,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceHash=hash(files(source).map(file=>file+'\0'+hash(readFileSync(join(source,file)))).join('\n'));
const assets=files(output).map(file=>({file,sha256:hash(readFileSync(join(output,file)))}));
writeFileSync(join(output,'release.json'),JSON.stringify({sourceHash,assets},null,2)+'\n');
console.log('Built the portal release and its source/asset verification manifest.');
