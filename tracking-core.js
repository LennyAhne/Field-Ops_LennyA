/* FIELD OPS V1.3: deterministic, dependency-free outdoor calculations. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.FieldTracking=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const finite=Number.isFinite,rad=Math.PI/180;
const degrees=v=>finite(v)?((v%360)+360)%360:null;
// Device heading is referenced to the natural portrait top. Display rotation
// adds the screen orientation compensation and our optional clockwise CSS turn.
function displayHeading(heading,screenAngle=0,appAngle=0){return finite(heading)?degrees(heading+screenAngle+appAngle):null;}
function relativeWind(from,heading){return finite(from)&&finite(heading)?degrees(from-heading):null;}
function windSide(relative){return finite(relative)?['VORN','VORN RECHTS','RECHTS','HINTEN RECHTS','HINTEN','HINTEN LINKS','LINKS','VORN LINKS'][Math.round(degrees(relative)/45)%8]:'—';}
function distance(a,b){const x=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(Math.max(0,1-x)));}
function bearing(a,b){const d=(b.lon-a.lon)*rad;return (Math.atan2(Math.sin(d)*Math.cos(b.lat*rad),Math.cos(a.lat*rad)*Math.sin(b.lat*rad)-Math.sin(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos(d))/rad+360)%360;}
function gpsQuality(g,now=Date.now()){
 if(!g||!finite(g.lat)||Math.abs(g.lat)>90||!finite(g.lon)||Math.abs(g.lon)>180||!finite(g.timestamp)||now-g.timestamp>=15000||g.timestamp-now>5000||!finite(g.accuracy)||g.accuracy<0)return {level:'missing',label:'NO FRESH FIX'};
 return {level:g.accuracy<=10?'good':g.accuracy<=25?'fair':'poor',label:`±${Math.round(g.accuracy)} m · ${g.accuracy<=10?'GUT':g.accuracy<=25?'MITTEL':'UNGENAU'}`};
}
function waypointETA(g,wp,tour,now=Date.now()){
 if(gpsQuality(g,now).level==='missing'||g.accuracy>50||!wp||!finite(wp.lat)||Math.abs(wp.lat)>90||!finite(wp.lon)||Math.abs(wp.lon)>180)return null;
 const average=tour?.status==='running'&&tour.moving>0?tour.distance/tour.moving:null;
 const speed=finite(average)&&average>=.5&&average<=60?average:finite(g.speed)&&g.speed>=.5&&g.speed<=60?g.speed:5/3.6;
 const source=speed===average?'tour':speed===g.speed?'gps':'assumed';
 return {seconds:distance(g,wp)/speed,speed,source};
}
function createTour(at=Date.now(),stride=.75){return {version:2,id:String(at),name:'TOUR '+new Date(at).toLocaleString('de-DE'),startedAt:at,endedAt:null,status:'running',stride,autoPause:true,points:[],distance:0,moving:0,rest:0,unknown:0,maxSpeed:null,ascent:0,descent:0,high:null,low:null,altAnchor:null,segment:0,last:null,currentSpeed:null,verticalSpeed:null,slope:null,activity:'UNAVAILABLE',rejected:0,peakG:null};}
function gap(t){t.last=null;t.altAnchor=null;t.currentSpeed=null;t.verticalSpeed=null;t.slope=null;t.activity='UNAVAILABLE';t.segment++;}
function pause(t){if(t.status==='running'){t.status='paused';gap(t);}}
function resume(t){if(t.status==='paused'){t.status='running';gap(t);}}
function addFix(t,g){
 if(t.status!=='running')return false;
 if(!g||!finite(g.lat)||!finite(g.lon)||Math.abs(g.lat)>90||Math.abs(g.lon)>180||!finite(g.timestamp)||!finite(g.accuracy)||g.accuracy<0||g.accuracy>50){t.rejected++;gap(t);return false;}
 const p={lat:g.lat,lon:g.lon,at:g.timestamp,accuracy:g.accuracy,alt:finite(g.alt)&&finite(g.altAccuracy)&&g.altAccuracy<=30?g.alt:null,speed:null,segment:t.segment};
 let prev=t.last,dt=prev?(p.at-prev.at)/1000:0;
 if(prev&&dt<=0)return false;
 if(prev&&dt>30){t.unknown+=dt;gap(t);p.segment=t.segment;prev=null;dt=0;}
 let d=prev?distance(prev,p):0;
 if(prev&&d/dt>60){t.rejected++;gap(t);return false;}
 // Reject stationary drift; use the last accepted route anchor to accumulate slow travel.
 const anchor=t.points[t.points.length-1];
 const displacement=anchor&&anchor.segment===p.segment?distance(anchor,p):0;
 const threshold=Math.max(3,Math.min(15,((anchor?.accuracy||p.accuracy)+p.accuracy)/2));
 p.speed=finite(g.speed)&&g.speed>=0&&g.speed<=60?g.speed:prev?d/dt:null;
 const moving=p.speed!==null&&p.speed>=.5;
 t.currentSpeed=p.speed;t.activity=p.speed===null?'UNAVAILABLE':p.speed<.5?'STILL (EST.)':p.speed<2.2?'WALKING (EST.)':p.speed<6?'RUNNING (EST.)':'FAST / UNKNOWN';
 if(prev){if(moving)t.moving+=dt;else if(p.speed!==null)t.rest+=dt;else t.unknown+=dt;}
 if(p.speed!==null)t.maxSpeed=t.maxSpeed===null?p.speed:Math.max(t.maxSpeed,p.speed);
 const accepted=!anchor||anchor.segment!==p.segment||displacement>=threshold&&(!t.autoPause||moving);
 if(accepted){
  if(anchor&&anchor.segment===p.segment)t.distance+=displacement;
  t.points.push(p);
  if(p.alt!==null){
   t.high=t.high===null?p.alt:Math.max(t.high,p.alt);t.low=t.low===null?p.alt:Math.min(t.low,p.alt);
   if(t.altAnchor!==null){const dh=p.alt-t.altAnchor;if(Math.abs(dh)>=3){if(dh>0)t.ascent+=dh;else t.descent-=dh;t.altAnchor=p.alt;}}
   else t.altAnchor=p.alt;
  }
 }
 const validAlt=prev&&p.alt!==null&&prev.alt!==null;
 t.verticalSpeed=validAlt?(p.alt-prev.alt)/dt:null;
 t.slope=validAlt&&d>=5?100*(p.alt-prev.alt)/d:null;
 t.last=p;return true;
}
function summary(t){const active=t.moving+t.rest;return {...t,averageSpeed:t.moving>0?t.distance/t.moving:null,overallSpeed:active>0?t.distance/active:null,steps:Math.round(t.distance/t.stride),elapsed:Math.max(0,((t.endedAt||Date.now())-t.startedAt)/1000)};}
function beaufort(v){if(!finite(v)||v<0)return null;return [0.3,1.6,3.4,5.5,8,10.8,13.9,17.2,20.8,24.5,28.5,32.7].filter(x=>v>=x).length;}
function weatherURL(g){const u=new URL('https://api.open-meteo.com/v1/forecast');u.search=new URLSearchParams({latitude:g.lat.toFixed(3),longitude:g.lon.toFixed(3),current:'temperature_2m,relative_humidity_2m,precipitation,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m',hourly:'temperature_2m,relative_humidity_2m,precipitation,surface_pressure,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m',wind_speed_unit:'ms',timeformat:'unixtime',timezone:'auto',forecast_days:'2'}).toString();return u.href;}
// Approximate sunrise/sunset (USNO solar algorithm); null at polar day/night.
function sunTimes(g,date=new Date()){
 function event(rise){const day=new Date(date.getFullYear(),date.getMonth(),date.getDate());const n=Math.round((Date.UTC(day.getFullYear(),day.getMonth(),day.getDate())-Date.UTC(day.getFullYear(),0,0))/86400000),lh=g.lon/15,t=n+((rise?6:18)-lh)/24,M=.9856*t-3.289;let L=(M+1.916*Math.sin(M*rad)+.020*Math.sin(2*M*rad)+282.634+360)%360;let RA=(Math.atan(.91764*Math.tan(L*rad))/rad+360)%360;RA+=(Math.floor(L/90)*90-Math.floor(RA/90)*90);RA/=15;const sinDec=.39782*Math.sin(L*rad),cosDec=Math.cos(Math.asin(sinDec)),cosH=(Math.cos(90.833*rad)-sinDec*Math.sin(g.lat*rad))/(cosDec*Math.cos(g.lat*rad));if(cosH>1||cosH< -1)return null;let H=(rise?360-Math.acos(cosH)/rad:Math.acos(cosH)/rad)/15;const utc=((H+RA-.06571*t-6.622-lh)%24+24)%24;let result=new Date(Date.UTC(day.getFullYear(),day.getMonth(),day.getDate())+utc*3600000); // Resolve UTC date to the requested local civil date.
 const localDay=new Date(result.getFullYear(),result.getMonth(),result.getDate());result=new Date(+result+(+day- +localDay));return result;}
 return {rise:event(true),set:event(false)};
}
const xml=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
function gpx(t){let last=null;const lines=[];for(const p of t.points){if(p.segment!==last){if(last!==null)lines.push('</trkseg>');lines.push('<trkseg>');last=p.segment;}lines.push(`<trkpt lat="${p.lat}" lon="${p.lon}">${finite(p.alt)?`<ele>${p.alt}</ele>`:''}<time>${new Date(p.at).toISOString()}</time></trkpt>`);}if(last!==null)lines.push('</trkseg>');return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="FIELD OPS V1.3" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(t.name)}</name>${lines.join('')}</trk></gpx>`;}
function csv(t){return 'time,latitude,longitude,altitude_m,speed_m_s,accuracy_m,segment\r\n'+t.points.map(p=>[new Date(p.at).toISOString(),p.lat,p.lon,p.alt??'',p.speed??'',p.accuracy,p.segment].join(',')).join('\r\n');}
return {distance,bearing,createTour,gap,pause,resume,addFix,summary,beaufort,weatherURL,sunTimes,gpx,csv,degrees,displayHeading,relativeWind,windSide,gpsQuality,waypointETA};
});
