const NWS_ORIGIN='https://api.weather.gov';
export const AREA_ZONES=['ARC007','ARC143','ARZ001','ARZ010'];
const headers={'User-Agent':'ZION-outSchool-weather (https://zionoutschool.com/weather-alerts; hello@zionoutschool.com)','Accept':'application/geo+json'};
const bounded=(value,size=12000)=>typeof value==='string'?value.slice(0,size):'';
async function read(url,fetcher){
 const parsed=new URL(url);if(parsed.origin!==NWS_ORIGIN)throw Error('Unexpected weather source');
 const response=await fetcher(parsed,{headers,signal:AbortSignal.timeout(7000)});
 if(!response.ok)throw Error('Weather source unavailable');return response.json();
}
export async function loadNws(fetcher=fetch,now=Date.now()){
 const data=await read(NWS_ORIGIN+'/alerts/active?zone='+AREA_ZONES.join(','),fetcher);
 if(!Array.isArray(data.features))throw Error('Invalid weather alert response');
 if(data.features.some(f=>!f.properties||typeof f.properties.status!=='string'||typeof f.properties.expires!=='string'||!Number.isFinite(Date.parse(f.properties.expires))))throw Error('Malformed weather alert');
 const alerts=data.features.map(feature=>({...feature.properties,id:feature.properties.id||feature.id})).filter(p=>p&&p.status==='Actual'&&p.messageType!=='Cancel'&&Date.parse(p.expires)>now&&(!p.effective||Date.parse(p.effective)<=now)&&(!p.ends||Date.parse(p.ends)>now)).map(p=>({id:bounded(p.id,500),event:bounded(p.event,180),headline:bounded(p.headline,600),severity:bounded(p.severity,40),area:bounded(p.areaDesc,800),description:bounded(p.description),instruction:bounded(p.instruction),sent:p.sent,effective:p.effective,onset:p.onset,expires:p.expires,ends:p.ends}));
 const byId=new Map(alerts.map(a=>[a.id,a]));
 return {source:'National Weather Service',coverage:'Benton and Washington counties, Arkansas',fetchedAt:new Date(now).toISOString(),alerts:[...byId.values()].sort((a,b)=>({Extreme:0,Severe:1,Moderate:2,Minor:3}[a.severity]??4)-({Extreme:0,Severe:1,Moderate:2,Minor:3}[b.severity]??4))};
}
export async function loadForecast(fetcher=fetch,now=Date.now()){
 // Lowell-area reference point, not a claim about conditions on any family's route.
 const point=await read(NWS_ORIGIN+'/points/36.2554,-94.1308',fetcher);
 if(!point.properties?.forecastHourly)throw Error('No Lowell-area forecast');
 const data=await read(point.properties.forecastHourly,fetcher);
 if(!Array.isArray(data.properties?.periods))throw Error('Invalid forecast');
 return {source:'National Weather Service',location:'Lowell area',fetchedAt:new Date(now).toISOString(),periods:data.properties.periods.filter(p=>Date.parse(p.endTime)>now).slice(0,8).map(p=>({startTime:p.startTime,endTime:p.endTime,temperature:p.temperature,temperatureUnit:bounded(p.temperatureUnit,4),windSpeed:bounded(p.windSpeed,50),shortForecast:bounded(p.shortForecast,250),precipitationProbability:p.probabilityOfPrecipitation?.value??null}))};
}
export async function weatherResponse(request,fetcher=fetch){
 if(request.method!=='GET')return Response.json({error:'Method not allowed'},{status:405,headers:{Allow:'GET'}});
 try{return Response.json(await (new URL(request.url).searchParams.get('view')==='forecast'?loadForecast(fetcher):loadNws(fetcher)),{headers:{'Cache-Control':'public, max-age=30, s-maxage=60'}});}
 catch{return Response.json({error:'National Weather Service alerts are temporarily unavailable.',fetchedAt:null,alerts:null},{status:503,headers:{'Cache-Control':'no-store'}});}
}
