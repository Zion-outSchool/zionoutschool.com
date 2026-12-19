// Local-only review server: school data and email queues are synthetic and in memory.
// No production credentials, database writes, email sends, or SMS calls occur here.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';
import {weatherResponse} from '../netlify/lib/weather.mjs';import {centralInput} from '../weather-model.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));const port=4184;
const initial={id:'94000000-0000-0000-0000-000000000001',version:1,status:'closed',title:'Example closure — preview only',body:'Example only. This local preview does not report a ZION school decision.',affected_date:centralInput(new Date()).slice(0,10),expires_at:new Date(Date.now()+2*86400000).toISOString(),next_update_at:null,published_at:new Date().toISOString(),updated_at:new Date().toISOString(),email_post_id:null};
let records=[initial],current=initial;const audits=[];const queued=new Map();
const counts={families:3,email_ready:2,missing_email:1,missing_accounts:[{name:'Example family needing email confirmation'}]};
function rpc(name,a){switch(name){
 case 'weather_public_status':return {state:!current?'none':Date.parse(current.expires_at)<=Date.now()?'expired':'current',update:current,history:records.filter(r=>r.published_at),requested_update:records.find(r=>r.id===a.target_update&&r.published_at)??null};
 case 'weather_audience':return counts;
 case 'weather_save_draft':{let r=records.find(x=>x.id===a.request_id);if(r?.published_at)throw Error('Published notices cannot be edited.');if(r&&r.version!==a.expected_version)throw Error('Draft changed; reload records.');r={id:a.request_id,version:(r?.version??0)+1,status:a.school_status,title:a.post_title,body:a.post_body,affected_date:a.school_date,expires_at:a.expires,next_update_at:a.next_update,published_at:null,updated_at:new Date().toISOString()};records=[r,...records.filter(x=>x.id!==r.id)];audits.push({update_id:r.id,action:'demo-draft-saved',created_at:new Date().toISOString()});return r;}
 case 'weather_publish':{const r=records.find(x=>x.id===a.target_update);if(!r||r.version!==a.expected_version||(current?.id??null)!==a.expected_current)throw Error('Draft or current notice changed. Reload records.');r.published_at=new Date().toISOString();r.email_post_id=a.email_families?r.id:null;current=r;if(a.email_families)queued.set(r.id,2);audits.push({update_id:r.id,action:'demo-published',created_at:r.published_at});return {id:r.id,queued:a.email_families?2:0};}
 case 'weather_delivery_status':return queued.has(a.target_update)?{pending:queued.get(a.target_update)}:{};
 case 'weather_email_current':{const r=records.find(x=>x.id===a.target_update);r.email_post_id=r.id;queued.set(r.id,2);return 2;}
 case 'weather_retry_failed':return 0;
 case 'weather_archive':{const r=records.find(x=>x.id===a.target_update);if(r)r.archived_at=new Date().toISOString();if(current?.id===a.target_update)current=null;queued.delete(a.target_update);return null;}
 default:throw Error('Unknown local review action');
}}
const stub=`const portalClient={auth:{onAuthStateChange:()=>{}},rpc:async(name,args={})=>{const r=await fetch('/__review/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)});return r.ok?{data:await r.json()}:{error:await r.json()};},from:table=>{let filter=null;const chain={select:()=>chain,order:()=>chain,limit:()=>chain,eq:(key,value)=>{filter={key,value};return chain;},then:async resolve=>{const r=await fetch('/__review/table/'+table);let data=await r.json();if(filter)data=data.filter(x=>x[filter.key]===filter.value);resolve({data});}};return chain;}};async function getPortalSession(){return {user:{id:'local-demo'}};}async function getPortalProfile(){return {active:true,role:'admin'};}async function getPortalView(){return {role:'admin',preview:false};}`;
const banner='<div style="background:#0d1f33;color:#F9F6F0;padding:14px 20px;font:700 14px/1.5 system-ui">LOCAL REVIEW DEMO — Example school notices and recipient counts. No email or texts are sent. <a style="color:#e8d5a3" href="/weather-alerts">Public page</a> · <a style="color:#e8d5a3" href="/weather-admin">Admin controls</a></div>';
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf','.ico':'image/x-icon'};
createServer(async(req,res)=>{const url=new URL(req.url,'http://127.0.0.1:'+port);const send=(code,type,body)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);};try{
 if(url.pathname.startsWith('/__review/rpc/')){let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)throw Error('Request too large');}return send(200,'application/json',JSON.stringify(rpc(url.pathname.split('/').pop(),JSON.parse(body||'{}'))));}
 if(url.pathname.startsWith('/__review/table/'))return send(200,'application/json',JSON.stringify(url.pathname.endsWith('weather_updates')?records:audits));
 if(url.pathname==='/.netlify/functions/zion-weather'){const r=await weatherResponse(new Request(url));return send(r.status,'application/json',Buffer.from(await r.arrayBuffer()));}
 if(url.pathname==='/weather-config.mjs')return send(200,'text/javascript',`export const WEATHER_SUPABASE_URL='http://127.0.0.1:${port}/__review';export const WEATHER_PUBLIC_KEY='local-demo-only';`);
 if(url.pathname.startsWith('/__review/rest/v1/rpc/')){let body='';for await(const chunk of req)body+=chunk;return send(200,'application/json',JSON.stringify(rpc(url.pathname.split('/').pop(),JSON.parse(body||'{}'))));}
 if(url.pathname==='/supabase-portal.js')return send(200,'text/javascript',stub);
 const pathname=url.pathname==='/'?'/weather-alerts':url.pathname;
 if(pathname.split('/').some(p=>p.startsWith('.'))||/^\/(supabase|tests|scripts|netlify)\//.test(pathname))return send(404,'text/plain','Not found');
 const file=resolve(root,'.'+pathname+(extname(pathname)?'':'.html'));if(!file.startsWith(root)||!types[extname(file)])return send(404,'text/plain','Not found');let bytes=await readFile(file);
 if(file.endsWith('.html')){let html=bytes.toString().replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"><\/script>/g,'');const decorated=html.includes('homepage weather-page')?banner.replace('style="','style="margin-top:68px;')+'<style>.weather-page main{padding-top:0!important}</style>':banner;html=html.replace('<main',decorated+'<main');bytes=Buffer.from(html);}
 return send(200,types[extname(file)],bytes);
 }catch(e){return send(400,'application/json',JSON.stringify({message:e.message}));}}).listen(port,'127.0.0.1',()=>console.log(`Local review: http://127.0.0.1:${port}/weather-alerts and /weather-admin. All school data is synthetic.`));
