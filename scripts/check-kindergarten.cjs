// Run a local preview on 127.0.0.1:4173 first. Requires Playwright.
const {chromium}=require('playwright');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {})});
 const context=await browser.newContext(); const page=await context.newPage(); const issues=[];
 page.on('pageerror',e=>issues.push(e.message));
 await page.goto('http://127.0.0.1:4173/kindergarten'); await page.evaluate(()=>document.fonts.ready);
 for(const [name,width,height] of [['desktop',1440,1000],['phone',390,844],['small-phone',320,568]]){
  await page.setViewportSize({width,height}); await page.goto('http://127.0.0.1:4173/kindergarten'); await page.evaluate(()=>document.fonts.ready);
  await page.locator('.zion-resource img').evaluate(img=>{img.loading='eager';}); await page.locator('.zion-resource img').evaluate(img=>img.decode()); await page.screenshot({path:`artifacts/kindergarten/${name}.png`,fullPage:true});
  const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,h1:document.querySelectorAll('h1').length}));
  if(dims.scroll>width||dims.h1!==1)throw Error(JSON.stringify(dims));
  await page.goto('http://127.0.0.1:4173/kindergarten?utm_source=instagram&utm_medium=social#ben-and-bear');
  await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(250);
  const result=await page.evaluate(()=>{const h=document.querySelector('#ben-and-bear-title').getBoundingClientRect(),a=document.querySelector('.zr-primary a').getBoundingClientRect();return {titleTop:h.top,actionTop:a.top,actionBottom:a.bottom,height:innerHeight}});
  if(result.titleTop<68||result.actionBottom>height)throw Error(`Anchor ${name} ${JSON.stringify(result)}`);
  await page.screenshot({path:`artifacts/kindergarten/${name}-book.png`});
  console.log(name,result);
 }
 await page.setViewportSize({width:390,height:844}); await page.goto('http://127.0.0.1:4173/kindergarten');
 await page.locator('.mobile-menu').click(); await page.getByRole('button',{name:'Discover ZION'}).click();
 await page.getByRole('link',{name:'Choosing Kindergarten',exact:true}).click();
 if(await page.locator('#nav-menu').evaluate(el=>el.classList.contains('open')))throw Error('Mobile menu did not close');
 await page.getByRole('link',{name:'Questions to take on a school visit',exact:false}).click();
 if(!page.url().endsWith('#questions'))throw Error('Missing hash');

 // Back must restore the native fragment and scroll.
 await page.goto('http://127.0.0.1:4173/kindergarten');
 await page.getByRole('link',{name:'Read Ben and Bear',exact:false}).click(); await page.goBack();
 if(new URL(page.url()).hash)throw Error('Back failed');
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('http://127.0.0.1:4173/kindergarten#questions');
 await page.pdf({path:'artifacts/kindergarten/visit-questions-letter.pdf',format:'Letter',preferCSSPageSize:true,printBackground:true});
 await page.emulateMedia({media:'print'}); await page.screenshot({path:'artifacts/kindergarten/print-layout.png',fullPage:true}); await page.emulateMedia({media:'screen'});
 const meta=JSON.parse(fs.readFileSync('resources/collection.json')).resources.find(r=>r.id==='ben-and-bear');
 for(const file of meta.files){ const r=await context.request.get('http://127.0.0.1:4173'+file.url); const bytes=await r.body(); if(!r.ok()||!r.headers()['content-type'].includes('application/pdf')||bytes.subarray(0,5).toString()!=='%PDF-')throw Error('PDF invalid '+file.url); console.log('PDF',file.url,bytes.length); }
 // Every same-origin link in the new page resolves; fragments exist in their destination.
 const links=await page.locator('a[href]').evaluateAll(xs=>[...new Set(xs.map(x=>x.href))]);
 for(const href of links){const url=new URL(href);if(url.origin!=='http://127.0.0.1:4173')continue;const r=await context.request.get(href);if(!r.ok())throw Error('Broken '+href);if(url.hash){const content=await r.text();if(!content.includes(`id="${url.hash.slice(1)}"`))throw Error('Missing target '+href);}}

 // Keyboard navigation: skip link, disclosure Escape, and fragment focus.
 await page.goto('http://127.0.0.1:4173/kindergarten');
 await page.keyboard.press('Tab');
 if(await page.locator(':focus').getAttribute('href')!=='#main-content')throw Error('Skip link is not first');
 await page.keyboard.press('Enter');
 await page.getByRole('button',{name:'Discover ZION'}).focus(); await page.keyboard.press('Enter');
 if(await page.getByRole('button',{name:'Discover ZION'}).getAttribute('aria-expanded')!=='true')throw Error('Disclosure keyboard open');
 await page.keyboard.press('Escape');
 if(await page.getByRole('button',{name:'Discover ZION'}).getAttribute('aria-expanded')!=='false')throw Error('Disclosure Escape');
 await page.getByRole('link',{name:'Questions to take on a school visit',exact:false}).click();
 if(await page.locator(':focus').getAttribute('id')!=='questions')throw Error('Fragment focus');
 // A cold direct visit remains usable before and after delayed companion artwork.
 const delayed=await browser.newContext({viewport:{width:320,height:568}});
 let releaseImage; const imageGate=new Promise(resolve=>releaseImage=resolve);
 await delayed.route('**/Ben-and-Bear.jpg',async route=>{await imageGate;await route.continue();});
 const cold=await delayed.newPage();
 await cold.goto('http://127.0.0.1:4173/kindergarten?utm_source=instagram&utm_medium=social#ben-and-bear',{waitUntil:'domcontentloaded'});
 await cold.evaluate(()=>document.fonts.ready);
 await cold.waitForTimeout(250);
 async function assertReaderVisible(){const rect=await cold.locator('.zr-primary a').boundingBox();if(rect.y<68||rect.y+rect.height>568)throw Error('Delayed artwork obscured reader');}
 await assertReaderVisible(); releaseImage(); await cold.locator('.zion-resource img').evaluate(img=>{img.loading='eager';return img.decode();});await assertReaderVisible();await delayed.close();
 await context.close();
 const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:568}});const p=await nojs.newPage();await p.goto('http://127.0.0.1:4173/kindergarten#ben-and-bear');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);const box=await p.locator('.zr-primary a').boundingBox();if(box.y<68||box.y+box.height>568)throw Error('No JS reader anchor');await p.screenshot({path:'artifacts/kindergarten/no-js-book.png'});
 await browser.close(); if(issues.length)throw Error(issues.join('\n')); console.log('PASS: layout, anchors, history, navigation, static resources, links, JS-free book.');
})().catch(e=>{console.error(e);process.exit(1)});
