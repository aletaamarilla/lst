// Optional browser regression checks. Start npm run dev; supply an existing
// Playwright module and Chromium via LST_PLAYWRIGHT_MODULE / LST_CHROMIUM_PATH.
// WhatsApp is fulfilled locally. Synthetic CMS content exists only in intercepted test routes.
import {createRequire} from 'node:module';
import {TRIP_BUNDLE, tripBundle} from './trip-styles.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.LST_PLAYWRIGHT_MODULE||'playwright');
const root=process.env.LST_REPO||process.cwd();
const {departureMessage,tripMessage}=await import(path.join(root,'scripts/trip-model.mjs'));
const {adaptTrip}=await import(path.join(root,'scripts/sanity-trips.mjs'));
const {renderTrip}=await import(path.join(root,'scripts/render-trips.mjs'));
// Synthetic CMS documents exercise UI boundaries only, intercepted locally.
// They are never read by buildSite or included in the public catalogue.
const photo=i=>({url:`https://cdn.sanity.io/images/q5bj2rn2/production/qa-photo-${i}.svg`,alt:`Foto de prueba ${i}`,caption:'Solo QA'});
const documents=['qa-single','qa-multiple','qa-pending'].map((slug,i)=>({
 _id:slug,_type:'trip',slug:{current:slug},name:`Destino QA ${i+1}`,
 state:i===2?'upcoming':'confirmed',levels:[1,2,3,4],availability:'enquiry',
 hero:photo(1),gallery:[photo(1),photo(2)],
 departures:i===2?[]:Array.from({length:i+1},(_,j)=>({_key:`date-${j}`,start:j?'2027-01-15':'2027-01-01',end:j?'2027-01-17':'2027-01-03',duration:'2 noches',price:300+j})),
}));
const trips=documents.map(adaptTrip);
const intercept=async context=>{
 for(const trip of trips)await context.route(`**/viajes/${trip.slug}/`,r=>r.fulfill({contentType:'text/html',body:renderTrip(trip,trips)}));
 await context.route('https://cdn.sanity.io/**',r=>r.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#1b1b1b"/></svg>`}));
};
const output=process.env.LST_QA_OUTPUT||path.join(os.tmpdir(),'lst-dialog-verification');
const baseURL=process.env.LST_PREVIEW_URL||'http://127.0.0.1:4175';
fs.mkdirSync(output,{recursive:true});
const selectedWidth=Number(process.env.LST_QA_WIDTH||0);
const matchesWidth=([width])=>!selectedWidth||width===selectedWidth;
const hashes=Object.fromEntries(['dist/trip.css','dist/trip.js','scripts/check-dialogs.mjs'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
const report={selectedWidth,hashes,checks:[],issues:[],whatsapp:[],errors:[],touch:[],dimensions:[]};
const check=(name,pass,detail)=>{report.checks.push({name,pass,detail});if(!pass)report.issues.push({name,detail});};
const fixtureTrip=structuredClone(trips.find(t=>t.slug==='qa-multiple'));
fixtureTrip.departures=Array.from({length:16},(_,i)=>{const start=new Date(Date.UTC(2027,0,1+i*7)),end=new Date(+start+2*86400000);return {...fixtureTrip.departures[0],id:`qa-only-${i+1}`,start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10),date:`Prueba ${i+1}: ${start.toISOString().slice(0,10)} – ${end.toISOString().slice(0,10)}`,price:300+i};});
const fixtureHTML=renderTrip(fixtureTrip,trips);
const browser=await chromium.launch({executablePath:process.env.LST_CHROMIUM_PATH,args:['--no-sandbox']});
const usable=locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {ok:r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1&&(hit===e||e.contains(hit)),rect:r.toJSON()};});
async function swipe(page,locator,left=true){
 const box=await locator.boundingBox(),cdp=await page.context().newCDPSession(page);
 const x=box.x+box.width*(left?.85:.15),y=Math.max(1,Math.min(page.viewportSize().height-1,box.y+box.height/2));
 const end=box.x+box.width*(left?.15:.85);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let step=1;step<=12;step++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(end-x)*step/12,y}]});await page.waitForTimeout(16);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(450);await cdp.detach();
}
async function settledPhoto(page,n){await page.waitForFunction(n=>{const s=document.querySelector('.photo-strip');return document.querySelector('.photo-counter').textContent.startsWith(`${n+1} /`)&&Math.abs(s.scrollLeft-n*s.clientWidth)<2;},n,{timeout:4000});}
async function dates(page,context,tag,long=false){
 const width=page.viewportSize().width;
 const trigger=page.locator(width>=1000?'.booking-card-cta':'.dock-cta');
 await page.locator('.trip-team').scrollIntoViewIfNeeded();await trigger.scrollIntoViewIfNeeded();await page.waitForTimeout(50);
 const reading=await page.evaluate(()=>scrollY);await trigger.click();await page.waitForTimeout(80);
 const d=page.locator('.departure-dialog'),close=page.locator('.departure-close'),links=page.locator('.departure-enquiry');
 check(tag+' dates initial focus',await close.evaluate(e=>document.activeElement===e));
 check(tag+' dates single modal',await page.locator('.departure-dialog[open]').count()===1);
 check(tag+' dock hidden during dates',await page.locator('.trip-dock').evaluate(e=>getComputedStyle(e).visibility==='hidden'));
 const states=[];for(let i=0;i<8;i++){states.push(await d.evaluate(e=>({className:e.className,heading:e.querySelector('.departure-dialog-heading').getBoundingClientRect().height})));await page.waitForTimeout(25);}
 check(tag+' date layout stable',new Set(states.map(s=>JSON.stringify(s))).size===1,states);
 const count=await links.count();check(tag+' expected departures',count===(long?16:2),count);
 const rect=await d.boundingBox();check(tag+' sheet or centered',width<640?Math.abs(rect.y+rect.height-page.viewportSize().height)<2:Math.abs(rect.y-(page.viewportSize().height-rect.height)/2)<2,rect);
 await page.keyboard.press('Shift+Tab');check(tag+' reverse Tab reaches last date',await links.last().evaluate(e=>document.activeElement===e));
 check(tag+' last date keyboard visible',(await usable(links.last())).ok,await usable(links.last()));
 check(tag+' close visible after dates scroll',(await usable(close)).ok,await usable(close));
 await page.keyboard.press('Tab');check(tag+' dates Tab wraps to close',await close.evaluate(e=>document.activeElement===e));
 for(let i=0;i<count;i++){
  // Each date also has its «Programa y condiciones» toggles, so Tab may stop there first; it must never skip to a later date.
  let reached=false,skipped=false;
  for(let step=0;step<5&&!reached&&!skipped;step++){await page.keyboard.press('Tab');reached=await links.nth(i).evaluate(e=>document.activeElement===e);skipped=!reached&&await links.evaluateAll((all,i)=>all.slice(i+1).includes(document.activeElement),i);}
  check(tag+` date ${i+1} keyboard order`,reached&&!skipped,{reached,skipped});
  check(tag+` date ${i+1} keyboard visible`,(await usable(links.nth(i))).ok,await usable(links.nth(i)));
 }
 const selected=long?[0,7,15]:[0,1];
 for(const i of selected){
  await links.nth(i).scrollIntoViewIfNeeded();
  const popupPromise=context.waitForEvent('page');await links.nth(i).click();const popup=await popupPromise;await popup.waitForLoadState();
  const actual=new URL(popup.url());const dep=(long?fixtureTrip:trips.find(t=>t.slug==='qa-multiple')).departures[i];
  check(tag+` departure ${i+1} WhatsApp context`,actual.origin==='https://wa.me'&&actual.pathname==='/34648189257'&&actual.searchParams.get('text')===departureMessage(long?fixtureTrip:trips.find(t=>t.slug==='qa-multiple'),dep),actual.searchParams.get('text'));
  check(tag+' popup intercepted',await popup.locator('body').innerText()==='Local interception. No message sent.');await popup.close();
 }
 if(long)await page.screenshot({path:path.join(output,tag.replaceAll(' ','-')+'-last-date.png')});
 await close.click();await page.waitForTimeout(60);
 check(tag+' dates click close restores focus and reading',await trigger.evaluate(e=>document.activeElement===e)&&Math.abs(await page.evaluate(()=>scrollY)-reading)<2,{reading,after:await page.evaluate(()=>scrollY)});
 // Exercise the in-content trigger and native Escape separately.
 const content=page.locator('.reserve-main');await content.scrollIntoViewIfNeeded();const pos=await page.evaluate(()=>scrollY);await content.click();await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('.departure-dialog').open&&document.body.style.position!=='fixed');
 check(tag+' dates Escape restores content opener',await content.evaluate(e=>document.activeElement===e)&&Math.abs(await page.evaluate(()=>scrollY)-pos)<2,{before:pos,after:await page.evaluate(()=>scrollY),focus:await page.evaluate(()=>document.activeElement.className)});
}
try{
 const sizes=[[320,740],[390,844],[768,1024],[1440,900],[320,320],[390,360],[768,360],[1440,480]];
 const selectedSizes=sizes.filter(matchesWidth);
 for(const [width,height] of (process.env.LST_QA_QUICK?selectedSizes.slice(0,1):selectedSizes)){
  for(const motion of ['reduce','no-preference']){
   for(const slug of ['qa-single','qa-multiple','qa-pending']){
    const tag=`${slug} ${width}x${height} ${motion}`;
    const context=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:true,reducedMotion:motion});
    await context.route('https://**/*',async r=>{const url=new URL(r.request().url());if(url.hostname==='wa.me'){report.whatsapp.push({tag,url:url.href});await r.fulfill({contentType:'text/plain',body:'Local interception. No message sent.'});}else await r.abort();});
    if(process.env.LST_DIALOG_BASELINE){await context.route(`**/${TRIP_BUNDLE}`,async r=>r.fulfill({contentType:'text/css; charset=utf-8',body:await tripBundle(path.join(process.env.LST_DIALOG_BASELINE,'dist'))}));await context.route('**/trip.js',r=>r.fulfill({path:path.join(process.env.LST_DIALOG_BASELINE,'dist','trip.js')}));}
    await intercept(context);
    const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>report.errors.push({tag,message:e.message}));
    try{
     await page.goto(`${baseURL}/viajes/${slug}/`);await page.evaluate(()=>document.fonts.ready);
     check(tag+' no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     const opener=page.locator('[data-photo="0"]');await opener.scrollIntoViewIfNeeded();await page.waitForTimeout(70);
     const reading=await page.evaluate(()=>scrollY);const normal=await opener.locator('img.trip-cover-image').boundingBox();await opener.click();await page.waitForTimeout(60);
     const close=page.locator('.photo-close'),prev=page.locator('[data-photo-prev]'),next=page.locator('[data-photo-next]'),count=await page.locator('.photo-slide').count();
     check(tag+' photo initial focus',await close.evaluate(e=>document.activeElement===e));
     check(tag+' photo beginning',await prev.isDisabled()&&await page.locator('.photo-counter').innerText()===`1 / ${count}`);
     check(tag+' photo close visible',(await usable(close)).ok,await usable(close));
     check(tag+' photo next visible',(await usable(next)).ok,await usable(next));
     check(tag+' photo previous visible',(await usable(prev)).ok,await usable(prev));
     check(tag+' dock hidden during photos',await page.locator('.trip-dock').evaluate(e=>getComputedStyle(e).visibility==='hidden'));
     await page.keyboard.press('Shift+Tab');check(tag+' photo reverse Tab wraps',await next.evaluate(e=>document.activeElement===e));await page.keyboard.press('Tab');check(tag+' photo Tab wraps',await close.evaluate(e=>document.activeElement===e));
     await next.click();await settledPhoto(page,1);await prev.click();await settledPhoto(page,0);
     await page.keyboard.press('ArrowLeft');await settledPhoto(page,0);await page.keyboard.press('End');await settledPhoto(page,count-1);
     check(tag+' photo end',await next.isDisabled()&&!await prev.isDisabled());await page.keyboard.press('ArrowRight');await settledPhoto(page,count-1);
     await page.keyboard.press('Home');await settledPhoto(page,0);await page.keyboard.press('ArrowRight');await settledPhoto(page,1);
     if(motion==='reduce')check(tag+' reduced motion immediate scroll',await page.locator('.photo-strip').evaluate(e=>Math.abs(e.scrollLeft-e.clientWidth)<2));
     const image=page.locator('.photo-slide img').nth(1);await image.evaluate(e=>e.decode());
     const dims=await image.evaluate(e=>{const r=e.getBoundingClientRect(),scale=Math.min(r.width/e.naturalWidth,r.height/e.naturalHeight);return {natural:[e.naturalWidth,e.naturalHeight],painted:[e.naturalWidth*scale,e.naturalHeight*scale],fit:getComputedStyle(e).objectFit,box:r.toJSON()};});
     report.dimensions.push({tag,normal,expanded:dims});check(tag+' photo contains entire image',dims.fit==='contain'&&dims.box.height>0&&dims.box.top>=0&&dims.box.bottom<=height);
     if(slug==='qa-multiple'&&height>=740&&width<=390)check(tag+' portrait inspection fills width',dims.painted[0]>=width-2,dims);
     await page.keyboard.press('Home');await settledPhoto(page,0);
     if(width<1000&&motion==='no-preference'){
      await page.evaluate(()=>{window.qaTouches=[];document.querySelector('.photo-strip').addEventListener('touchstart',e=>qaTouches.push(e.isTrusted),{passive:true});});
      await swipe(page,page.locator('.photo-slide img').first());await settledPhoto(page,1);
      await swipe(page,page.locator('.photo-slide img').nth(1),false);await settledPhoto(page,0);
      const trusted=await page.evaluate(()=>qaTouches);report.touch.push({tag,trusted});check(tag+' native trusted horizontal swipe',trusted.length===2&&trusted.every(Boolean));
      // Native browser history gestures are documented separately in the QA report.
      await page.keyboard.press('ArrowLeft');await settledPhoto(page,0);
     }
     const beforeLock=await page.evaluate(()=>document.body.style.top);await page.mouse.wheel(0,400);await page.waitForTimeout(70);check(tag+' body stays locked',await page.evaluate(()=>document.body.style.position==='fixed'&&scrollY===0)&&await page.evaluate(()=>document.body.style.top)===beforeLock);
     await page.keyboard.press('Escape');await page.waitForTimeout(80);
     check(tag+' photo Escape restores focus and reading',await opener.evaluate(e=>document.activeElement===e)&&Math.abs(await page.evaluate(()=>scrollY)-reading)<2,{reading,after:await page.evaluate(()=>scrollY)});
     // Open a specific thumbnail, resize while selected, close with its button.
     const second=page.locator('[data-photo="1"]');await second.scrollIntoViewIfNeeded();const pos=await page.evaluate(()=>scrollY);await second.click();await settledPhoto(page,1);
     await page.setViewportSize({width:width+10,height});await settledPhoto(page,1);await page.setViewportSize({width,height});await settledPhoto(page,1);
     await close.click();await page.waitForTimeout(80);check(tag+' photo click close restores second opener',await second.evaluate(e=>document.activeElement===e)&&Math.abs(await page.evaluate(()=>scrollY)-pos)<2);
     await page.locator('[data-open-gallery]').click();await settledPhoto(page,0);await close.click();await page.waitForTimeout(70);check(tag+' cover photo focus restored',await page.locator('[data-open-gallery]').evaluate(e=>document.activeElement===e));
     // The title block climbs over the cover: outside its letters the photos under it still open the gallery.
     if(width>=700)check(tag+' photos under the title can be pressed',await page.locator('.cover-carousel-slide').last().evaluate(e=>{const y=scrollY,box=e.getBoundingClientRect();scrollTo({top:y+box.bottom-50-innerHeight/2,behavior:'instant'});const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.right-24,r.bottom-50);scrollTo({top:y,behavior:'instant'});return Boolean(hit&&(e.contains(hit)||hit.closest('[data-open-gallery]')));}));
     // From 700 px up the cover is a mosaic: every photo is in view and there is nothing to swipe.
     if(width<700&&motion==='no-preference'){
      await page.locator('[data-photo="0"]').scrollIntoViewIfNeeded();
      await swipe(page,page.locator('.cover-carousel-track'));
      check(tag+' page gallery native horizontal swipe',await page.locator('.cover-carousel-track').evaluate(e=>e.scrollLeft>10)&&await page.locator('.photo-dialog').evaluate(e=>!e.open));
     }
     if(slug==='qa-multiple')await dates(page,context,tag);
     else{
      check(tag+' single or pending date has no selector',await page.locator('.departure-dialog').count()===0&&await page.locator('[data-open-dates]').count()===0);
      const link=page.locator(width>=1000?'.trip-header-cta':'.dock-cta'),expected=tripMessage(trips.find(t=>t.slug===slug));
      check(tag+' direct consultation context',new URL(await link.getAttribute('href')).searchParams.get('text')===expected);
     }
    }catch(e){console.error(tag,e.stack);report.issues.push({name:tag+' execution',detail:e.message});await page.screenshot({path:path.join(output,tag.replaceAll(' ','-')+'-failure.png')}).catch(()=>{});}
    await context.close();
   }
  }
 }
 // Enlarged text must leave a usable photo; sample layout stability as well
 // as page errors because a ResizeObserver feedback loop need not throw.
 for(const [width,height] of [[320,320],[390,360],[390,400],[390,420],[390,440]].filter(matchesWidth)){
  const tag=`large-photo ${width}x${height}`,context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  await context.route('https://**/*',r=>r.abort());await intercept(context);const page=await context.newPage();
  await page.goto(`${baseURL}/viajes/qa-multiple/`);await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>{const all=[...document.querySelectorAll('body,body *')],sizes=all.map(e=>parseFloat(getComputedStyle(e).fontSize));all.forEach((e,i)=>e.style.fontSize=`${sizes[i]*2}px`);});
  const opener=page.locator('[data-photo="1"]');await opener.scrollIntoViewIfNeeded();const reading=await page.evaluate(()=>scrollY);await opener.click();await page.waitForTimeout(100);
  const states=[];
  for(let i=0;i<10;i++){states.push(await page.evaluate(()=>({className:document.querySelector('.photo-dialog').className,imageHeight:document.querySelector('.photo-slide img').getBoundingClientRect().height,closeTop:document.querySelector('.photo-close').getBoundingClientRect().top})));await page.waitForTimeout(25);}
  check(tag+' layout stable',new Set(states.map(s=>JSON.stringify(s))).size===1,states);
  check(tag+' image remains usable',states.every(s=>s.imageHeight>=120),states[0]);
  const previous=page.locator('[data-photo-prev]');await previous.scrollIntoViewIfNeeded();check(tag+' controls reachable',(await usable(previous)).ok,await usable(previous));
  check(tag+' close reachable after scrolling',(await usable(page.locator('.photo-close'))).ok,await usable(page.locator('.photo-close')));
  await previous.click();await settledPhoto(page,0);await page.keyboard.press('ArrowRight');await settledPhoto(page,1);
  await page.screenshot({path:path.join(output,tag.replaceAll(' ','-')+'.png')});
  await page.locator('.photo-close').click();await page.waitForTimeout(60);check(tag+' close restores focus and reading',await opener.evaluate(e=>document.activeElement===e)&&Math.abs(await page.evaluate(()=>scrollY)-reading)<2);
  await context.close();
 }
 for(const [width,height,zoom] of [[320,740,1],[390,844,1],[768,1024,1],[1440,900,1],[320,320,1],[390,360,1],[390,480,2],[320,740,2],[320,320,2],[390,360,2],[390,420,2]].filter(matchesWidth)){
  const tag=`long-dates ${width}x${height} text${zoom*100}`,context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  await context.route('https://**/*',async r=>{report.whatsapp.push({tag,url:r.request().url()});await r.fulfill({contentType:'text/plain',body:'Local interception. No message sent.'});});
  if(process.env.LST_DIALOG_BASELINE){await context.route(`**/${TRIP_BUNDLE}`,async r=>r.fulfill({contentType:'text/css; charset=utf-8',body:await tripBundle(path.join(process.env.LST_DIALOG_BASELINE,'dist'))}));await context.route('**/trip.js',r=>r.fulfill({path:path.join(process.env.LST_DIALOG_BASELINE,'dist','trip.js')}));}
  await intercept(context);
  await context.route('**/viajes/qa-multiple/',r=>r.fulfill({contentType:'text/html',body:fixtureHTML}));
  const page=await context.newPage();page.setDefaultTimeout(5000);
  try{await page.goto(`${baseURL}/viajes/qa-multiple/`);await page.evaluate(()=>document.fonts.ready);
   if(zoom===2)await page.evaluate(()=>{const all=[...document.querySelectorAll('body,body *')],sizes=all.map(e=>parseFloat(getComputedStyle(e).fontSize));all.forEach((e,i)=>e.style.fontSize=`${sizes[i]*2}px`);});
   await dates(page,context,tag,true);
  }catch(e){console.error(tag,e.stack);report.issues.push({name:tag+' execution',detail:e.message});await page.screenshot({path:path.join(output,tag.replaceAll(' ','-')+'-failure.png')}).catch(()=>{});}
  await context.close();
 }
 check('no uncaught page errors',report.errors.length===0,report.errors);
}finally{await browser.close();fs.writeFileSync(path.join(output,'verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks.length,issues:report.issues,whatsapp:report.whatsapp.length,touch:report.touch.length},null,2));if(report.issues.length)process.exitCode=1;}
