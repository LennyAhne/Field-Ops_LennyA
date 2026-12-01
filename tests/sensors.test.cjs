/* Regression: sensor readouts must update independently of GPS and slow timers. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
let pw;try{pw=require('playwright')}catch{pw=require(path.resolve(path.dirname(process.execPath),'../node_modules/playwright'))}
const root=path.resolve(__dirname,'..');let browser,server;
(async()=>{
 server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await pw.chromium.launch({channel:process.env.FIELD_OPS_BROWSER||'msedge',headless:true});const context=await browser.newContext({viewport:{width:667,height:375}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{Object.defineProperty(navigator,'geolocation',{value:{watchPosition(fn){window.testFix=fn;return 0;}}}); // Disable the old 700ms fallback: only actual events can satisfy this test.
 for(const name of ['deviceorientation','devicemotion'])window.addEventListener(name,e=>{if(e.isTrusted)e.stopImmediatePropagation()},true); // Isolate scripted fixtures from this desktop's absent physical sensors.
 const interval=window.setInterval;window.setInterval=(fn,ms,...args)=>ms===700?0:interval(fn,ms,...args);
 });
 await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('#bootScreen').waitFor({state:'detached',timeout:15000});
 await page.locator('[data-action="toggle-nav"]').click();await page.locator('[data-page="DATA"]').last().click();await page.locator('[data-action="enable-sensors"]').last().click();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))); // Let permission promises attach the listeners.
 const readings=await page.evaluate(async()=>{
  const stage=document.getElementById('stage');let replacements=0;const observer=new MutationObserver(records=>{replacements+=records.length});observer.observe(stage,{childList:true});
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const samples=[];
  for(const heading of [10,95,359,0,180]){const e=new Event('deviceorientation');Object.assign(e,{webkitCompassHeading:heading,alpha:0,beta:12,gamma:-5});window.dispatchEvent(e);await frame();samples.push({heading:document.getElementById('dataHeading')?.textContent,direction:document.getElementById('dataHeadingDirection')?.textContent});}
  const m=new Event('devicemotion');Object.assign(m,{acceleration:{x:9.80665,y:0,z:0},accelerationIncludingGravity:{x:9.80665,y:0,z:9.80665},rotationRate:{alpha:0,beta:0,gamma:0}});window.dispatchEvent(m);await frame();const acceleration=document.getElementById('sensorAccel').textContent;
  const retained=document.getElementById('dataHeading');window.testFix({coords:{latitude:48,longitude:8,accuracy:3,altitude:123,altitudeAccuracy:5,speed:2},timestamp:Date.now()});await frame();
  const result={samples,acceleration,replacements,sameNode:retained===document.getElementById('dataHeading'),speed:document.getElementById('dataSpeed')?.textContent,altitude:document.getElementById('dataAltitude')?.textContent,pitch:document.getElementById('sensorPitch').textContent,roll:document.getElementById('sensorRoll').textContent};observer.disconnect();return result;
 });
 assert.deepEqual(readings.samples.map(x=>x.heading),['10°','95°','359°','0°','180°']);assert.deepEqual(readings.samples.map(x=>x.direction),['N','O','N','N','S']);assert.equal(readings.acceleration,'1.00g');assert.equal(readings.replacements,0);assert.equal(readings.sameNode,true);assert.equal(readings.speed,'7.2');assert.equal(readings.altitude,'123m');assert.equal(readings.pitch,'12.0°');assert.equal(readings.roll,'-5.0°');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:['heading and direction update within two animation frames without GPS','north wrap 359° to 0°','acceleration updates without 700ms fallback','GPS updates readings without replacing DATA nodes','pitch and roll remain live'],readings,errors},null,2));await context.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close();});
