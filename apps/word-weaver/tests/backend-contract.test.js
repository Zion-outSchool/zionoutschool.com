import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const sql=readdirSync('supabase/migrations').filter(name=>name.endsWith('.sql')).sort().map(name=>readFileSync(`supabase/migrations/${name}`,'utf8')).join('\n');
const names=new Set([...sql.matchAll(/create function public\.(ww_\w+)\(/g)].map(match=>match[1]));
test('every named frontend RPC exists in the versioned database contract',()=>{
 const sources=readdirSync('src/platform').filter(name=>/\.(tsx?|jsx?)$/.test(name)).map(name=>readFileSync(`src/platform/${name}`,'utf8')).join('\n');
 const calls=[...sources.matchAll(/rpc(?:<[^>]+>)?\(\s*["']([a-z_]+)["']/g)].map(match=>`ww_${match[1]}`);
 for(const name of calls)assert.ok(names.has(name),`Missing SQL contract for ${name}`);
 for(const name of ['ww_home','ww_feed','ww_story','ww_reserve_invite','ww_consume_quota','ww_join_class','ww_prompt_save'])assert.ok(names.has(name),name);
});
test('the public API uses invoker wrappers and private guarded implementations',()=>{
 for(const match of sql.matchAll(/create function public\.(ww_\w+)\([\s\S]*?\$\$;/g))assert.doesNotMatch(match[0],/security definer/i,match[1]);
 assert.match(sql,/revoke all on all functions in schema ww_private from public, anon, authenticated/);
 assert.match(sql,/revoke all on all tables in schema ww_private from public,anon,authenticated/);
});
