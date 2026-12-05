/* Browser-level V1.3 regression with a controlled sensor clock and simulated GPS. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const pw=require('playwright'),root=path.resolve(__dirname,'..');let browser,server;
(async()=>{
 server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await pw.chromium.launch({...(process.env.FIELD_OPS_EXECUTABLE?{executablePath:process.env.FIELD_OPS_EXECUTABLE}:{channel:process.env.FIELD_OPS_BROWSER||'msedge'}),headless:true});
 const context=await browser.newContext({viewport:{width:667,height:375},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.__motionNow=null;const realNow=performance.now.bind(performance);Object.defineProperty(performance,'now',{value:()=>window.__motionNow??realNow()});
  const interval=window.setInterval;window.setInterval=(fn,ms,...args)=>{if(ms===500){window.__motionTick=fn;return 0;}return interval(fn,ms,...args)};
  Object.defineProperty(navigator,'geolocation',{value:{watchPosition(fn){window.testFix=fn;return 0;}}});
  for(const name of ['deviceorientation','devicemotion'])window.addEventListener(name,e=>{if(e.isTrusted)e.stopImmediatePropagation()},true);
 });
 const act=name=>page.locator(`[data-action="${name}"]`).first().click();
 const nav=async name=>{await act('toggle-nav');await page.locator(`[data-page="${name}"]`).last().click()};
 await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('#bootScreen').waitFor({state:'detached',timeout:15000});
 console.log('V1.3: boot passed');await nav('DATA');await act('enable-sensors');await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const tick=at=>page.evaluate(at=>{window.__motionNow=at;window.__motionTick()},at);
 const motion=(at,g=1,impact=0)=>page.evaluate(({at,g,impact})=>{window.__motionNow=at;const e=new Event('devicemotion');Object.assign(e,{accelerationIncludingGravity:{x:0,y:0,z:g*9.80665},acceleration:{x:impact*9.80665,y:0,z:0},rotationRate:{alpha:30,beta:10,gamma:20}});window.dispatchEvent(e)},{at,g,impact});
 await motion(0);await tick(0);assert.equal(await page.locator('#motionCurrent').innerText(),'1.00 g');
 await motion(42,4,3);await motion(50);assert.equal(await page.locator('#motionPeak').innerText(),'1.00 g');await tick(499);assert.equal(await page.locator('#motionPeak').innerText(),'4.00 g');
 // The UI's regular timer runs at 500 ms; event handlers themselves never rewrite G values.
 await tick(500);assert.equal(await page.locator('#motionCurrent').innerText(),'1.00 g');assert.equal(await page.locator('#motionMax').innerText(),'4.00 g');assert.match(await page.locator('#motionChart svg').getAttribute('aria-label'),/30 Sekunden/);
 await motion(4900);await tick(5000);assert.equal(await page.locator('#motionPeak').innerText(),'4.00 g');await tick(5500);assert.equal(await page.locator('#motionPeak').innerText(),'1.00 g');
 await page.locator('[data-action="v12-motion-mode"][data-mode="impact"]').click();assert.equal(await page.locator('#motionCurrent').innerText(),'0.00 g');assert.equal(await page.locator('#motionMax').innerText(),'3.00 g');assert.match(await page.locator('#motionSource').innerText(),/ohne Gravitation/);
 await act('v12-motion-freeze');const frozen=await page.locator('#motionAnalysis').innerText();await motion(6000,9,8);await tick(10000);assert.equal(await page.locator('#motionAnalysis').innerText(),frozen);
 await act('v12-motion-reset');assert.equal(await page.locator('#motionMax').innerText(),'—');assert.match(await page.locator('#motionStatus').innerText(),/FROZEN/);await act('v12-motion-freeze');await motion(10500,2,1);await tick(11000);assert.equal(await page.locator('#motionMax').innerText(),'1.00 g');
 await tick(14500);assert.equal(await page.locator('#motionCurrent').innerText(),'—');assert.match(await page.locator('#motionStatus').innerText(),/VERALTET/);
 console.log('V1.3: hold, modes, freeze, reset and stale fallback passed');
 // Peak capture continues while viewing a different page; motion details stay in DATA.
 await nav('TRACKING');assert.equal(await page.locator('#motionAnalysis').count(),0);assert.equal(await page.locator('[data-action^="v12-mic"]').count(),0);assert.doesNotMatch(await page.locator('#stage').innerText(),/PITCH|ROLL|GYRO|ACCEL/);
 await motion(15000,3,2);await tick(15500);await nav('DATA');assert.equal(await page.locator('#motionMax').innerText(),'2.00 g');
 // A valid waypoint works before START, with the assumed speed visibly marked.
 await nav('MAP');await act('add-waypoint');await page.locator('#wpName').fill('V13 TEST');await page.locator('#wpLat').fill('48.01');await page.locator('#wpLon').fill('8');await act('save-waypoint');
 await nav('TRACKING');await page.evaluate(()=>window.testFix({coords:{latitude:48,longitude:8,accuracy:3,altitude:123,altitudeAccuracy:5,speed:0},timestamp:Date.now()}));
 await page.locator('#trackingWaypoint').selectOption({label:'V13 TEST'});assert.match(await page.locator('#trackingEta').innerText(),/^0:13:/);assert.match(await page.locator('#trackingEtaSource').innerText(),/ANNAHME · 5 km\/h/);
 const fix=accuracy=>page.evaluate(accuracy=>window.testFix({coords:{latitude:48,longitude:8,accuracy,altitude:123,altitudeAccuracy:5,speed:2},timestamp:Date.now()}),accuracy);
 await fix(20);assert.match(await page.locator('#trackingGpsQuality').getAttribute('class'),/quality-fair/);assert.match(await page.locator('#trackingEtaSource').innerText(),/GPS-Tempo/);
 await fix(60);assert.match(await page.locator('#trackingGpsQuality').getAttribute('class'),/quality-poor/);assert.equal(await page.locator('#trackingEta').innerText(),'—');await fix(3);
 await page.locator('#trackingCharts summary').click();await page.waitForTimeout(1200);assert.equal(await page.locator('#trackingCharts').getAttribute('open'),'');
 console.log('V1.3: cross-page capture, ETA and GPS quality passed');
 // No horizontal overflow in landscape, portrait, or internally rotated layout.
 for(const viewport of [{width:667,height:375},{width:375,height:667},{width:568,height:320}]){
  await page.setViewportSize(viewport);await nav('DATA');await page.waitForTimeout(100);
  const layout=await page.locator('.data-v13').evaluate(e=>({w:e.clientWidth,scroll:e.scrollWidth}));assert.ok(layout.scroll<=layout.w+1,JSON.stringify({viewport,layout}));
  for(const id of ['motionCurrent','motionPeak','motionMax'])assert.ok(await page.locator('#'+id).isVisible());
 }
 await page.setViewportSize({width:375,height:667});await nav('TOOLS');await act('tool-settings');await act('v12-landscape');await act('close-modal');await nav('DATA');
 assert.ok(await page.locator('body.app-rotated').count());assert.ok(await page.locator('#motionFreeze').isVisible());
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:['500ms event aggregation / short-peak capture','5s hold expiration / MAX retention','G-FORCE vs IMPACT','FREEZE / RESET / RESUME','stale sensor fallback','capture away from DATA / no duplicate TRACKING sensors or microphone','ETA before START / marked 5km/h / GPS speed','GPS quality thresholds','details remain open on refresh','667x375, 375x667, 568x320 and internal rotation'],errors},null,2));await context.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()});
