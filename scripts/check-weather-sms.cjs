// All auth and backend calls mocked. Never sends or enrolls a real number.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:'/* mock */',contentType:'text/javascript'}));
 await page.route('**/supabase-portal.js',r=>r.fulfill({contentType:'text/javascript',body:`
 window.calls=[];window.pref=null;window.role=window.fixtureRole||'family';window.conflict=false;
 const portalClient={auth:{onAuthStateChange:cb=>window.authCallback=cb},rpc:async(name,args)=>{
 calls.push({name,args});if(name==='weather_sms_save'){
 if(window.conflict)return {error:{code:'40001'}};
 pref={phone:args.mobile||pref.phone,consented:args.agree,version:(pref?.version||0)+1};
 }return {data:{sending_enabled:false,consent_version:'2026-12-21-v1',consent_text:'Fixture optional SMS/MMS permission. Message frequency varies. Message and data rates may apply.',preference:pref}};}};
 async function getPortalSession(){return {user:{id:'fixture'}};}async function getPortalProfile(){return {active:true,role};}
 `}));
 for(const width of [1440,390,320]){
 await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:4173/weather-text-preferences');await page.getByText('Ready to save your preference.',{exact:true}).waitFor();
 assert.equal(await page.locator('#sms-consent').isChecked(),false);
 await page.locator('#sms-phone').fill('(202) 555-0101');await page.getByRole('button',{name:'Save permission',exact:true}).click();assert.equal(await page.evaluate(()=>calls.filter(x=>x.name==='weather_sms_save').length),0);
 await page.locator('#sms-consent').check();await page.getByRole('button',{name:'Save permission',exact:true}).click();await page.getByText('Permission saved. No texts have been sent.',{exact:false}).waitFor();
 assert.equal(await page.locator('#sms-consent').isChecked(),false);
 await page.locator('#sms-consent').check();await page.locator('#sms-phone').fill('2025550102');assert.equal(await page.locator('#sms-consent').isChecked(),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'/private/tmp/sms-preference-'+width+'.png',fullPage:true});
 await page.getByRole('button',{name:'Withdraw text permission',exact:true}).click();await page.getByText('Text permission withdrawn.',{exact:false}).waitFor();assert.ok(await page.locator('#sms-withdraw').isHidden());
 await page.locator('#sms-consent').check();await page.evaluate(()=>window.conflict=true);await page.getByRole('button',{name:'Save permission',exact:true}).click();await page.getByText('Your preference changed in another tab.',{exact:false}).waitFor();
 await page.evaluate(()=>authCallback('SIGNED_OUT'));assert.ok(await page.locator('#sms-content').isHidden());assert.equal(await page.locator('#sms-phone').inputValue(),'');
 }
 await page.addInitScript(()=>window.fixtureRole='admin');await page.reload();await page.getByText('Sign in through the Family Portal with an active family account',{exact:false}).waitFor();assert.ok(await page.locator('#sms-content').isHidden());
 await page.goto('http://127.0.0.1:4173/weather-text-terms');assert.ok(await page.getByRole('heading',{name:'Weather Text Terms & Privacy'}).isVisible());
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: optional checkbox, fresh number consent, save, withdrawal, conflict, logout, role gate and responsive layout. All data mocked.');
})().catch(e=>{console.error(e);process.exit(1)});
