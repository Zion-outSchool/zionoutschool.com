export const STATUS_LABELS={monitoring:'Monitoring conditions',closed:'School closed',delayed:'Delayed start','early-dismissal':'Early dismissal',remote:'Learning at home',open:'School open'};
export const SCHOOL_TIME_ZONE='America/Chicago';
export function centralTime(value){return new Intl.DateTimeFormat('en-US',{timeZone:SCHOOL_TIME_ZONE,dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' Central';}
export function centralInput(value){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:SCHOOL_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
export function centralInstant(value){
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))throw Error('Choose a date and time.');
 const base=Date.parse(value+'Z');const matches=[5,6].map(hours=>new Date(base+hours*3600000).toISOString()).filter(v=>centralInput(v)===value);
 if(matches.length!==1)throw Error('That Central time falls in a daylight-saving clock change. Choose a different time.');return matches[0];
}
export function visibleSchoolState(payload,now=Date.now()){
 const u=payload?.update;
 if(!payload||!['none','expired','current'].includes(payload.state))return 'unavailable';
 if(!u)return payload.state==='none'?'none':'unavailable';
 if(!STATUS_LABELS[u.status]||!Number.isFinite(Date.parse(u.expires_at)))return 'unavailable';
 // Never turn an expired closure into a reopening. The database supplies an independent clock.
 return payload.state==='expired'||Date.parse(u.expires_at)<=now?'expired':'current';
}
