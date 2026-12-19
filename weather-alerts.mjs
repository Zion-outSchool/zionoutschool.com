import {STATUS_LABELS,centralTime,visibleSchoolState} from './weather-model.mjs';
import {WEATHER_SUPABASE_URL,WEATHER_PUBLIC_KEY} from './weather-config.mjs';
const el=id=>document.getElementById(id);
function text(parent,tag,value){const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;}
let lastSchool='',lastNws='',loading=false;
function schoolCard(payload){
 const state=visibleSchoolState(payload);const box=el('school-status');box.dataset.state=state;box.replaceChildren();
 text(box,'p','ZION school decision').className='weather-label';
 if(state==='none'){text(box,'h2','No current school weather decision is posted.');text(box,'p','Check this page for an official ZION announcement. The absence of a notice does not confirm that school is open.');return;}
 if(state==='unavailable'){text(box,'h2','The latest school status could not be confirmed.');text(box,'p','Please try again or contact ZION. A weather-feed outage does not tell us whether school is open or closed.');return;}
 const u=payload.update;box.dataset.schoolStatus=u.status;
 text(box,'h2',state==='expired'?'This school update has expired.':STATUS_LABELS[u.status]);
 if(state==='expired')text(box,'p','A new school decision is needed. This is not a reopening announcement.');
 text(box,'h3',u.title);text(box,'p','School date: '+u.affected_date);text(box,'p',u.body).className='weather-body';
 text(box,'p','Posted '+centralTime(u.published_at)+' · Valid until '+centralTime(u.expires_at)).className='weather-meta';
 if(u.next_update_at)text(box,'p',(Date.parse(u.next_update_at)<=Date.now()?'Next update was expected: ':'Next update expected: ')+centralTime(u.next_update_at)+(Date.parse(u.next_update_at)<=Date.now()?'. Awaiting a newer school message.':'')).className='weather-meta';
 text(box,'a','Link to this notice').href='/weather-alerts#update-'+u.id;
}
function history(payload){
 const root=el('weather-history');root.replaceChildren();let notices=payload.history??[];
 if(payload.requested_update&&!notices.some(n=>n.id===payload.requested_update.id))notices=[payload.requested_update,...notices];
 for(const u of notices){const article=text(root,'article','');article.id='update-'+u.id;article.tabIndex=-1;text(article,'p','Published notice · '+centralTime(u.published_at)).className='weather-meta';text(article,'h3',u.title);text(article,'p',u.body).className='weather-body';text(article,'p','School date: '+u.affected_date+' · This historical notice does not replace the current school decision above.').className='weather-meta';}
}
async function loadSchool(){
 try{const match=location.hash.match(/^#update-([0-9a-f-]{36})$/i);const response=await fetch(WEATHER_SUPABASE_URL+'/rest/v1/rpc/weather_public_status',{method:'POST',headers:{apikey:WEATHER_PUBLIC_KEY,'Content-Type':'application/json'},body:JSON.stringify({target_update:match?.[1]??null}),cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();const payload=await response.json();const encoded=JSON.stringify({...payload,server_time:undefined,overdue:payload.update?.next_update_at?Date.parse(payload.update.next_update_at)<=Date.now():false});const state=visibleSchoolState(payload);if(encoded!==lastSchool||el('school-status').dataset.state!==state){schoolCard(payload);history(payload);lastSchool=encoded;}el('school-checked').textContent='School status checked '+centralTime(new Date());}
 catch{lastSchool='';schoolCard(null);el('school-checked').textContent='School status is temporarily unavailable.';}
}
async function loadNws(){
 const root=el('nws-alerts');try{const response=await fetch('/.netlify/functions/zion-weather',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error();const payload=await response.json();const fetched=Date.parse(payload.fetchedAt);if(!Array.isArray(payload.alerts)||!Number.isFinite(fetched)||Date.now()-fetched>5*60000)throw Error();
 const current=payload.alerts.filter(a=>Date.parse(a.expires)>Date.now());const encoded=JSON.stringify(current);if(lastNws!==encoded){root.replaceChildren();if(!current.length)text(root,'p','NWS reports no active alerts for the selected Benton and Washington county zones as of the check below.');for(const a of current){const article=text(root,'article','');text(article,'h3',a.event);text(article,'p',a.headline);text(article,'p',a.area).className='weather-meta';text(article,'p','Expires '+centralTime(a.expires)).className='weather-meta';const details=text(article,'details','');text(details,'summary','Read NWS details and instructions');text(details,'p',a.description).className='weather-body';if(a.instruction)text(details,'p',a.instruction).className='weather-body';}lastNws=encoded;}
 el('nws-checked').textContent='National Weather Service · Checked '+centralTime(payload.fetchedAt);
 }catch{lastNws='';root.replaceChildren();text(root,'p','NWS alerts could not be checked. Do not interpret this as an all-clear. Use the official NWS links below.');el('nws-checked').textContent='Weather data temporarily unavailable.';}
}
async function loadForecast(){
 const root=el('nws-forecast');try{const response=await fetch('/.netlify/functions/zion-weather?view=forecast',{cache:'no-store',signal:AbortSignal.timeout(16000)});if(!response.ok)throw Error();const data=await response.json();if(!Array.isArray(data.periods)||!Number.isFinite(Date.parse(data.fetchedAt))||Date.now()-Date.parse(data.fetchedAt)>5*60000)throw Error();root.replaceChildren();const list=text(root,'ul','');for(const p of data.periods){text(list,'li',centralTime(p.startTime)+' · '+p.temperature+'°'+p.temperatureUnit+' · '+p.shortForecast+' · Wind '+p.windSpeed+(p.precipitationProbability==null?'':' · Precipitation chance '+p.precipitationProbability+'%'));}text(root,'p','Lowell-area NWS forecast · Checked '+centralTime(data.fetchedAt)).className='weather-meta';}catch{root.textContent='The Lowell-area forecast is temporarily unavailable. Use the official forecast link below.';}
}
async function refresh(){if(loading)return;loading=true;el('weather-refresh').disabled=true;await Promise.allSettled([loadSchool(),loadNws(),loadForecast()]);loading=false;el('weather-refresh').disabled=false;}
el('weather-refresh').addEventListener('click',refresh);window.addEventListener('hashchange',loadSchool);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});setInterval(()=>{if(!document.hidden)refresh();},60000);refresh();
