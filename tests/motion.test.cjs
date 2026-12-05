const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../motion-core.js'),C=require('../tracking-core.js');
const event=(g=1,impact=0)=>({accelerationIncludingGravity:{x:0,y:0,z:g*M.G},acceleration:{x:impact*M.G,y:0,z:0}});
test('rest is 1 g G-FORCE and 0 g IMPACT; invalid channels stay unavailable',()=>{
 const m=M.create();m.ingest(event(),0);assert.deepEqual(m.tick(0).current,{g:1,impact:0});
 m.ingest({accelerationIncludingGravity:{x:0,y:null,z:1},acceleration:null},1);
 assert.deepEqual(m.snapshot(1).current,{g:null,impact:null});assert.equal(M.magnitude({x:NaN,y:0,z:0}),null);
});
test('short event peak survives 500 ms display buckets and lower following samples',()=>{
 const m=M.create();m.ingest(event(),0);m.tick(0);m.ingest(event(4,3),42);m.ingest(event(),50);
 assert.equal(m.tick(499).history.length,1);const v=m.tick(500);
 assert.equal(v.current.g,1);assert.equal(v.history[1].g,4);assert.equal(v.history[1].impact,3);assert.equal(v.peak.g,4);assert.equal(v.max.g,4);
});
test('5 second peak hold expires at its own timestamp, MAX survives until reset',()=>{
 const m=M.create();m.ingest(event(4,3),100);m.tick(100);m.ingest(event(1,0),4000);
 assert.equal(m.snapshot(5099).peak.g,4);assert.equal(m.snapshot(5100).peak.g,1);
 assert.equal(m.snapshot(5100).max.g,4);assert.equal(m.snapshot(9000).peak.g,null);
 assert.equal(m.reset(9000).max.g,null);assert.equal(m.snapshot(9000).history.length,0);
});
test('history spans 30 seconds in real time; missing intervals are gaps',()=>{
 const m=M.create();for(let at=0;at<=40000;at+=500){m.ingest(event(1,0),at);m.tick(at);}
 const v=m.snapshot(40000);assert.equal(v.history.length,60);assert.equal(v.history[0].at,10500);
 assert.equal(m.tick(40500).history.at(-1).g,null);
 assert.equal(m.snapshot(43000).current.g,null);
 m.ingest(event(10,9),44000);const resumed=m.tick(50000);
 assert.ok(resumed.history.some(p=>p.g===null));assert.equal(resumed.history.at(-1).g,null);assert.equal(resumed.max.g,10);
});
test('FREEZE locks readings, peak, max and chart; RESUME waits for new real samples',()=>{
 const m=M.create();m.ingest(event(2,1),100);const frozen=m.toggleFreeze(500);
 m.ingest(event(8,7),1000);assert.deepEqual(m.tick(10000),frozen);assert.equal(frozen.frozen,true);
 const resumed=m.toggleFreeze(11000);assert.equal(resumed.frozen,false);assert.equal(resumed.current.g,null);assert.equal(resumed.max.g,2);
 m.ingest(event(3,2),11100);assert.equal(m.tick(11500).max.g,3);
});
test('RESET also works frozen, clears both channels without resuming capture',()=>{
 const m=M.create();m.ingest(event(3,2),0);m.toggleFreeze(500);const v=m.reset(600);
 assert.equal(v.frozen,true);assert.equal(v.peak.g,null);assert.equal(v.max.impact,null);assert.deepEqual(v.history,[]);
 m.ingest(event(9,8),700);assert.equal(m.tick(1000).max.g,null);
});
test('visibility gaps clear current/hold, retain session MAX and break the chart',()=>{
 const m=M.create();m.ingest(event(3,2),0);m.tick(0);m.gap(500);const v=m.tick(1000);
 assert.equal(v.current.g,null);assert.equal(v.peak.g,null);assert.equal(v.max.g,3);assert.equal(v.history.at(-1).g,null);
});
test('ETA uses active-tour average, live GPS or a marked 5 km/h assumption without a tour',()=>{
 const g={lat:48,lon:8,timestamp:1000,accuracy:3,speed:null},wp={lat:48.01,lon:8};
 let eta=C.waypointETA(g,wp,null,1000);assert.equal(eta.source,'assumed');assert.ok(Math.abs(eta.seconds-800.6)<1);
 eta=C.waypointETA({...g,speed:2},wp,null,1000);assert.equal(eta.source,'gps');assert.equal(eta.speed,2);
 const tour={status:'running',distance:300,moving:100};eta=C.waypointETA(g,wp,tour,1000);assert.equal(eta.source,'tour');assert.equal(eta.speed,3);
 assert.equal(C.waypointETA(g,wp,{...tour,status:'stopped'},1000).source,'assumed');
 assert.equal(C.waypointETA(g,g,null,1000).seconds,0);
 for(const fix of [null,{...g,accuracy:60},{...g,timestamp:-20000},{...g,lat:NaN},{...g,timestamp:100000}])assert.equal(C.waypointETA(fix,wp,tour,1000),null);
 assert.equal(C.waypointETA(g,null,tour,1000),null);
});
test('GPS accuracy has explicit good/fair/poor/missing states at thresholds',()=>{
 const g={lat:48,lon:8,timestamp:1000,accuracy:3};
 for(const [accuracy,level] of [[10,'good'],[11,'fair'],[25,'fair'],[26,'poor'],[51,'poor'],[-1,'missing']])assert.equal(C.gpsQuality({...g,accuracy},1000).level,level);
 assert.equal(C.gpsQuality(g,16000).level,'missing');assert.equal(C.gpsQuality(null,1000).level,'missing');
});
