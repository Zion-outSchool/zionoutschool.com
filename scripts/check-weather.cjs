// Browser tests use synthetic school/weather data and intercept all Supabase calls.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{
 const {centralInput}=await import('../weather-model.mjs');
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 const context=await browser.newContext();const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const future=new Date(Date.now()+2*86400000).toISOString();const record={id:'93000000-0000-0000-0000-000000000001',title:'Test notice — school closed',status:'closed',body:'Synthetic browser fixture only. School closed for this test.',affected_date:centralInput(new Date()).slice(0,10),expires_at:future,published_at:new Date().toISOString()};
 let payload={state:'current',update:record,history:[record]},schoolFailure=false,nwsFailure=false;
 await context.route('https://zwoivkqmnriwtokpbmdo.supabase.co/**',route=>route.fulfill({status:schoolFailure?503:200,json:schoolFailure?{error:'fixture failure'}:payload}));
 await context.route('**/.netlify/functions/zion-weather*',route=>{const forecast=route.request().url().includes('forecast');return route.fulfill({status:nwsFailure?503:200,json:forecast?{fetchedAt:new Date().toISOString(),periods:[{startTime:new Date().toISOString(),temperature:32,temperatureUnit:'F',windSpeed:'10 mph',shortForecast:'Fixture snow'}]}:{fetchedAt:new Date().toISOString(),alerts:[]}});});
 for(const [name,width,height]of [['desktop',1440,1000],['phone',390,844],['small-phone',320,568]]){
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:4173/weather-alerts');await page.locator('#school-status[data-state="current"]').waitFor();
  assert.ok(await page.getByRole('heading',{name:'School closed',exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const y=await page.locator('#school-status').boundingBox();assert.ok(y.y<height-100);
  await page.screenshot({path:`artifacts/weather/${name}.png`,fullPage:true});
 }
 await page.locator('.mobile-menu').click();await page.getByRole('button',{name:'For Families'}).click();assert.ok(await page.getByRole('link',{name:'Weather Alerts & Updates',exact:true}).isVisible());await page.keyboard.press('Escape');
 nwsFailure=true;await page.locator('#weather-refresh').click();await page.getByText('NWS alerts could not be checked.',{exact:false}).waitFor();assert.equal(await page.locator('#school-status').getAttribute('data-state'),'current');
 schoolFailure=true;await page.locator('#weather-refresh').click();await page.locator('#school-status[data-state="unavailable"]').waitFor();
 schoolFailure=false;nwsFailure=false;payload={state:'expired',update:{...record,expires_at:new Date(Date.now()-1000).toISOString()},history:[]};await page.locator('#weather-refresh').click();await page.locator('#school-status[data-state="expired"]').waitFor();assert.equal(await page.getByRole('heading',{name:'School open',exact:true}).count(),0);
 payload={state:'none',update:null,history:[]};await page.locator('#weather-refresh').click();await page.locator('#school-status[data-state="none"]').waitFor();
 const admin=await context.newPage();await admin.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:'/* intercepted test dependency */',contentType:'text/javascript'}));
 await admin.route('**/supabase-portal.js',route=>route.fulfill({contentType:'text/javascript',body:`
 window.calls=[];window.records=[];window.testRole=window.mockRole||'admin';window.fakeCurrent=null;
 const portalClient={auth:{onAuthStateChange:()=>{}},rpc:async(name,args)=>{
 calls.push({name,args});
 if(name==='weather_public_status')return {data:{update:fakeCurrent}};
 if(name==='weather_sms_coverage')return {data:{permission_saved:1,families:3,not_opted_in:2,sending_enabled:false,send_ready:0}};
 if(name==='weather_audience')return {data:{families:3,email_ready:2,missing_email:1,missing_accounts:[{name:'Fixture Family C'}]}};
 if(name==='weather_save_draft'){const row={id:args.request_id,version:1,status:args.school_status,title:args.post_title,body:args.post_body,affected_date:args.school_date,expires_at:args.expires,next_update_at:args.next_update,updated_at:new Date().toISOString()};records=records.filter(r=>r.id!==row.id);records.push(row);return {data:row};}
 if(name==='weather_publish'){if(window.testConflict)return {error:{code:'40001',message:'Fixture concurrent update'}};const row=records.find(r=>r.id===args.target_update);row.published_at=new Date().toISOString();row.email_post_id=args.email_families?row.id:null;fakeCurrent=row;return {data:{id:row.id,queued:args.email_families?2:0}};}
 if(name==='weather_delivery_status')return {data:{counts:{pending:1,failed:1},issues:[{name:'Fixture failed recipient',state:'failed'}]}};return {data:0};
 },from:table=>{const chain={select:()=>chain,order:()=>chain,eq:()=>chain,limit:()=>chain,then:resolve=>resolve({data:table==='weather_updates'?records:[]})};return chain;}};
 async function getPortalSession(){return {user:{id:'fixture-admin'}};}async function getPortalProfile(){return {active:true,role:testRole};}async function getPortalView(p){return {role:p.role,preview:false};}
 `}));
 const dialogs=[];admin.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
 await admin.setViewportSize({width:1200,height:1000});await admin.goto('http://127.0.0.1:4173/weather-admin');await admin.getByText('Fixture Family C',{exact:true}).waitFor();await admin.getByText('1 of 3 active family accounts have saved permission;', {exact:false}).waitFor();
 await admin.locator('[name="status"]').selectOption('closed');await admin.locator('[name="title"]').fill('Fixture closure');await admin.locator('[name="body"]').fill('Fixture only: <img src=x onerror=alert(1)>');await admin.locator('[name="expires"]').fill(centralInput(future));
 await admin.getByRole('button',{name:'Preview message',exact:true}).click();assert.equal(await admin.locator('#weather-preview img').count(),0);assert.match(await admin.locator('#weather-preview').innerText(),/<img/);
 await admin.getByRole('button',{name:'Save draft',exact:true}).click();await admin.getByText('Draft saved.',{exact:false}).waitFor();assert.equal(await admin.evaluate(()=>calls.filter(c=>c.name==='weather_publish').length),0);
 await admin.screenshot({path:'artifacts/weather/admin-desktop.png',fullPage:true});
 await admin.locator('[name="email"]').check();await admin.getByRole('button',{name:'Review & publish',exact:true}).click();await admin.getByText('Published. Emails queued: 2.',{exact:false}).waitFor();assert.ok(dialogs.some(x=>x.includes('2 confirmed email addresses')));
 assert.equal(await admin.evaluate(()=>calls.filter(c=>c.name==='weather_publish').length),1);await admin.getByText('Fixture failed recipient — failed',{exact:true}).waitFor();
 await admin.getByRole('button',{name:'New notice',exact:true}).click();await admin.locator('[name="title"]').fill('Fixture conflict');await admin.locator('[name="body"]').fill('Do not lose this text');await admin.locator('[name="expires"]').fill(centralInput(future));await admin.evaluate(()=>window.testConflict=true);await admin.getByRole('button',{name:'Review & publish',exact:true}).click();await admin.getByText('Another administrator changed the draft',{exact:false}).waitFor();assert.equal(await admin.locator('[name="body"]').inputValue(),'Do not lose this text');
 await admin.setViewportSize({width:390,height:844});await admin.screenshot({path:'artifacts/weather/admin-phone.png',fullPage:true});assert.ok(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await admin.addInitScript(()=>{window.mockRole='family';});await admin.reload();await admin.getByText('An active administrator account outside preview mode is required.',{exact:false}).waitFor();assert.ok(await admin.locator('#weather-admin-content').isHidden());
 await browser.close();assert.deepEqual(errors,[]);console.log('PASS: public status, responsive navigation, independent outages, expiry, safe preview, drafts, confirmed email review and concurrency recovery. All data and sending mocked.');
})().catch(e=>{console.error(e);process.exit(1)});
