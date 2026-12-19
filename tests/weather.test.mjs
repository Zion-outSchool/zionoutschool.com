import test from 'node:test';import assert from 'node:assert/strict';
import {loadNws,loadForecast,weatherResponse,AREA_ZONES} from '../netlify/lib/weather.mjs';
import {centralInstant,centralInput,visibleSchoolState} from '../weather-model.mjs';
const now=Date.parse('2026-12-19T12:00:00Z');
const alert={id:'test-alert',status:'Actual',messageType:'Alert',event:'Winter Storm Warning',severity:'Severe',headline:'Fixture warning',expires:'2026-12-20T12:00:00Z',effective:'2026-12-19T10:00:00Z'};
test('NWS uses fixed regional zones and excludes expired, test, cancelled and future-effective alerts',async()=>{
 let requested;const fetcher=async url=>{requested=url.href;return Response.json({features:[alert,{...alert,id:'expired',expires:'2020-01-01'}, {...alert,id:'test',status:'Test'},{...alert,id:'cancel',messageType:'Cancel'},{...alert,id:'future',effective:'2027-01-01'}].map(properties=>({properties}))});};
 const data=await loadNws(fetcher,now);assert.equal(data.alerts.length,1);assert.equal(data.alerts[0].id,'test-alert');assert.ok(AREA_ZONES.every(zone=>requested.includes(zone)));assert.equal(data.fetchedAt,'2026-12-19T12:00:00.000Z');
});
test('NWS failure is unavailable, never an empty all-clear',async()=>{
 const r=await weatherResponse(new Request('https://zionoutschool.com/.netlify/functions/zion-weather'),async()=>new Response('',{status:503}));assert.equal(r.status,503);assert.equal((await r.json()).alerts,null);
});
test('forecast follows only official NWS links and supports an independent forecast outage',async()=>{
 let calls=0;const f=async()=>{calls++;return Response.json(calls===1?{properties:{forecastHourly:'https://api.weather.gov/gridpoints/TSA/1,2/forecast/hourly'}}:{properties:{periods:[{startTime:'2026-12-19T13:00:00Z',endTime:'2026-12-19T14:00:00Z',temperature:31,temperatureUnit:'F',shortForecast:'Snow',probabilityOfPrecipitation:{value:60}}]}});};
 assert.equal((await loadForecast(f,now)).periods[0].precipitationProbability,60);
 await assert.rejects(()=>loadForecast(async()=>Response.json({properties:{forecastHourly:'https://other.example/forecast'}}),now),/Unexpected weather source/);
});
test('Central time conversion works in winter and summer and refuses ambiguous clocks',()=>{
 assert.equal(centralInstant('2026-12-19T06:00'),'2026-12-19T12:00:00.000Z');assert.equal(centralInstant('2026-07-19T06:00'),'2026-07-19T11:00:00.000Z');assert.equal(centralInput('2026-12-19T12:00:00Z'),'2026-12-19T06:00');assert.throws(()=>centralInstant('2026-11-01T01:30'),/clock change/);assert.throws(()=>centralInstant('2026-03-08T02:30'),/clock change/);
});
test('expired closure and missing data never imply open school',()=>{
 const update={status:'closed',expires_at:'2026-12-19T11:00:00Z'};assert.equal(visibleSchoolState({state:'current',update},now),'expired');assert.equal(visibleSchoolState(null,now),'unavailable');assert.equal(visibleSchoolState({state:'none',update:null},now),'none');assert.equal(visibleSchoolState({state:'current',update:{status:'open',expires_at:'bad'}},now),'unavailable');
});

import {weatherEmailGuard} from '../supabase/functions/communication-email/weather.mjs';
test('email guard blocks obsolete weather and defers on verification failure without affecting other mail',async()=>{
 const row={id:'delivery',post_kind:'announcement'};
 assert.equal(await weatherEmailGuard(row,async()=>({data:false})), 'cancelled');
 assert.equal(await weatherEmailGuard(row,async()=>({data:true})),null);
 assert.equal(await weatherEmailGuard(row,async()=>({error:'unavailable'})),'pending');
 assert.equal(await weatherEmailGuard(row,async()=>{throw Error('timeout');}),'pending');
 assert.equal(await weatherEmailGuard({post_kind:'news'},()=>{throw Error('must not run');}),null);
});

test('malformed alert data is not presented as no active alerts',async()=>{
 await assert.rejects(()=>loadNws(async()=>Response.json({features:[{}]}),now),/Malformed/);
});
