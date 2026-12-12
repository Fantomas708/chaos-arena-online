/* NETCODE PRO: bounded timeline interpolation, measured server rewind, quality and motion profiles. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InfinityPro=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),mix=(a,b,t)=>a+(b-a)*t,angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const compatible=(a,b)=>a&&b&&a.floor===b.floor&&a.hp>0&&b.hp>0&&!!a.dropping===!!b.dropping&&Math.hypot(a.x-b.x,a.z-b.z)<3.2;
const pose=a=>({id:a.id,floor:a.floor,x:a.x,z:a.z,height:a.height||0,yaw:a.yaw||0,hp:a.hp,dropping:!!(a.dropping||a.drop),deaths:a.deaths||0});
function blend(a,b,t){if(!compatible(a,b)||a.deaths!==b.deaths)return b;return {...b,x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),height:mix(a.height,b.height,t),yaw:angle(a.yaw,b.yaw,t)};}
function timeline(){
 const frames=[];
 let clock,clockAt,offset=null, lastArrival=null,jitter=0,played=-Infinity;
 let sampledAt,latest,lower,upper,weight,projection;
 const delay=()=>clamp(.115+jitter*2,.115,.20);

 function selectFrames(now){
  sampledAt=now;
  latest=frames.at(-1);
  if(!latest)return;
  // Slew the clock instead of applying the entire jitter-buffer adjustment
  // in a single rendered frame. Re-anchor after a suspended tab.
  const ideal=now/1000+offset-delay();
  const dt=(now-clockAt)/1000;
  if(!(dt>=0&&dt<.25)||Math.abs(ideal-clock)>.3)clock=ideal;
  else clock+=dt+clamp(ideal-clock-dt,-dt*.12,dt*.12);
  clockAt=now;
  const desired=clock;
  const target=Math.max(played,Math.min(latest.time,desired));
  played=target;
  projection=clamp(desired-latest.time,0,.085);
  lower=frames[0];
  upper=lower;
  if(target<=lower.time)return;
  for(let i=1;i<frames.length;i++){
   upper=frames[i];
   if(upper.time>=target)break;
   lower=upper;
  }
  weight=lower===upper?0:clamp((target-lower.time)/(upper.time-lower.time),0,1);
 }

 return {
  push(time,actors,arrival){
   if(!Number.isFinite(time)||!Number.isFinite(arrival))return false;
   const old=frames.at(-1);
   if(old&&time<=old.time)return false;
   if(old&&lastArrival!==null){
    const error=Math.abs((arrival-lastArrival)/1000-(time-old.time));
    jitter=mix(jitter,Math.min(error,.25),.15);
   }
   // Avoid moving the playback clock by a full packet on bursty connections.
   const measured=time-arrival/1000;
   if(offset===null||Math.abs(measured-offset)>.45)offset=measured;
   else offset+=clamp((measured-offset)*.15,-.008,.008);
   lastArrival=arrival;
   frames.push({time,actors:new Map(actors.map(a=>[a.id,pose(a)]))});
   if(frames.length>12)frames.shift();
   sampledAt=undefined;
   return true;
  },
  sample(id,now){
   // The render loop passes the same frame timestamp for every actor.
   if(sampledAt!==now)selectFrames(now);
   if(!latest)return null;
   const b=upper.actors.get(id);
   if(!b)return latest.actors.get(id)||null;
   if(projection>0&&upper===latest&&frames.length>1){
    const previous=frames.at(-2);
    const a=previous.actors.get(id);
    const interval=latest.time-previous.time;
    if(interval<=.25&&compatible(a,b)&&a.deaths===b.deaths&&!b.dropping&&Math.abs(a.height-b.height)<.08){
     const dx=b.x-a.x,dz=b.z-a.z;
     const distance=Math.hypot(dx,dz);
     const scale=distance>.001?Math.min(projection/interval,.80/distance):0;
     if(scale)return {...b,projectedX:dx*scale,projectedZ:dz*scale};
    }
    return b;
   }
   if(lower===upper)return b;
   const a=lower.actors.get(id);
   return a?blend(a,b,weight):b;
  },
  get delay(){return delay();},
  get jitter(){return jitter;},
  reset(){
   frames.length=0;
   clock=clockAt=undefined;offset=lastArrival=null;
   jitter=0;
   played=-Infinity;
   sampledAt=latest=lower=upper=undefined;
  }
 };
}
function rewindSeconds(rtt){return Number.isFinite(rtt)&&rtt>=0?clamp(.115+rtt/2000,.115,.22):0;}
function record(history,time,actors){history.push({time,actors:new Map(Array.from(actors,a=>[a.id,pose(a)]))});while(history.length>12||history.length>1&&time-history[0].time>.5)history.shift();}
function rewindTargets(history,time,delay,targets){if(!delay||!history.length)return targets;const desired=time-clamp(delay,0,.22);let lo=history[0],hi=history.at(-1);for(let i=1;i<history.length;i++){if(history[i].time>=desired){lo=history[i-1];hi=history[i];break;}lo=history[i];}return targets.map(a=>{const p=lo.actors.get(a.id),q=hi.actors.get(a.id),current=pose(a);if(!compatible(p,q)||!compatible(q,current)||p.deaths!==a.deaths||q.deaths!==a.deaths||Math.hypot(p.x-a.x,p.z-a.z)>3.2)return a;const chain=history.filter(f=>f.time>=lo.time).map(f=>f.actors.get(a.id)).concat(current);if(chain.some((v,i)=>!v||i>0&&(!compatible(chain[i-1],v)||chain[i-1].deaths!==v.deaths)))return a;const v=blend(p,q,lo===hi?1:clamp((desired-lo.time)/(hi.time-lo.time),0,1));return {...a,x:v.x,z:v.z,height:v.height};});}
const profiles=Object.freeze({ultra:Object.freeze({cap:.70,scale:.58,min:.45,shadow:0,shadowHz:0,exposure:.72,ambient:.58,sun:.82}),low:Object.freeze({cap:1,scale:.8,min:.55,shadow:0,shadowHz:0,exposure:.72,ambient:.58,sun:.82}),medium:Object.freeze({cap:1.35,scale:1,min:.65,shadow:0,shadowHz:0,exposure:.76,ambient:.56,sun:.90}),high:Object.freeze({cap:1.75,scale:1,min:.8,shadow:1024,shadowHz:8,exposure:.79,ambient:.48,sun:1.02}),cinema:Object.freeze({cap:2,scale:1.15,min:.85,shadow:2048,shadowHz:12,exposure:.81,ambient:.50,sun:1.04})});
function quality(name,touch=false){return Object.hasOwn(profiles,name)?name:touch?'low':'medium';}
function pixelRatio(name,dpr){const p=profiles[quality(name)];return Math.max(p.min,Math.min(p.cap,(Number(dpr)||1)*p.scale));}
function nextRatio(name,dpr,current,fps){const p=profiles[quality(name)],max=pixelRatio(name,dpr);return clamp(current+(fps<35?-.12:fps>56?.08:0),Math.min(p.min,max),max);}
function resolutionController(name,dpr,adaptive=false,frameCap=60){
 const max=pixelRatio(name,dpr),min=profiles[quality(name)].min;
 let ratio=max,slow=0,fast=0,changedAt=-Infinity;
 return {get ratio(){return ratio;},sample(fps,now,eligible=true){
  if(!adaptive||!eligible||!Number.isFinite(fps)){slow=fast=0;return ratio;}
  const critical=fps<frameCap*.52;
  slow=fps<frameCap*.80?slow+1:0;
  fast=fps>=frameCap*.94?fast+1:0;
  if(now-changedAt<(slow?4000:16000))return ratio;
  const next=slow>=2?Math.max(min,ratio-(critical?.16:.08)):fast>=7?Math.min(max,ratio+.05):ratio;
  if(Math.abs(next-ratio)>.001){ratio=+next.toFixed(3);changedAt=now;slow=fast=0;}
  return ratio;
 }};
}
function airHeight(height,vy,age,gravity=22){const t=clamp(age,0,.18);return Math.max(0,height+vy*t-.5*gravity*t*t);}
function animation({time=0,walk=0,move=0,sprint=0,reload=0,kick=0,landing=0,switching=0,lookX=0,lookY=0,air=0}={}){const dip=reload>0?Math.sin(Math.PI*clamp(1-reload/1.25,0,1)):0,run=clamp(sprint,0,1),m=clamp(move,0,1),swap=clamp(switching,0,1),land=clamp(landing,0,1);return {x:.265+Math.sin(walk*.5)*.016*m+lookX*.018,y:-.245+Math.cos(walk)*.015*m+Math.sin(time*2.1)*.003-.17*dip-.075*run-.07*land-.19*swap-.025*air,z:-1.18+kick*.09+.05*run+.055*dip,rx:.09+kick*.13-.32*dip-.17*run-.08*land+lookY*.045,ry:.16+.16*run+.17*dip+lookX*.055,rz:-.025+.26*dip+.14*run+.28*swap};}
return {timeline,rewindSeconds,record,rewindTargets,profiles,quality,pixelRatio,nextRatio,resolutionController,airHeight,animation};});
