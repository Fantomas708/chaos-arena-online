'use strict';
const assert=require('node:assert/strict');
const pro=require(process.argv[2] || '../_render/pro.js');
function trajectory(delays){
 const playback=pro.timeline(), errors=[];
 let n=0,prev;
 for(let i=0;i<3600;i++){
  const now=i*1000/60;
  while(now>=n*100+delays[n%delays.length]){
   playback.push(n/10,[{id:'p',floor:0,hp:5,x:n*.5,z:0}],n*100+delays[n%delays.length]);n++;
  }
  const p=playback.sample('p',now);
  if(!p)continue;
  const x=p.x+(p.projectedX||0);
  if(i>60)errors.push(Math.abs((x-prev)-5/60));
  prev=x;
 }
 errors.sort((a,b)=>a-b);
 return {p95:errors[Math.floor(errors.length*.95)],peak:errors.at(-1),stalls:errors.filter(e=>e>.08).length};
}
const steady=trajectory([50]),jitter=trajectory([35,105,82,67,98,40]),bursts=trajectory([0,70,20,100,15,80]);
console.log({steady,jitter,bursts});
if(process.argv[2])process.exit();
assert(steady.peak<1e-6);
assert(jitter.p95<.04 && bursts.p95<.04);
const tl=pro.timeline();
const actor={id:1,hp:8,x:0,z:0,floor:0};
tl.push(0,[actor],0);tl.push(.1,[{...actor,x:.5}],100);
assert(!tl.push(.09,[actor],105));
assert(tl.sample(1,500).projectedX<=.8);
tl.push(.2,[{...actor,x:1,floor:1}],510);
assert.equal(tl.sample(1,900).projectedX,undefined);
tl.reset();assert.equal(tl.sample(1,950),null);
for(const [name,cap] of [['low',30],['medium',60]]){
 const auto=pro.resolutionController(name,1,true,cap);
 const max=auto.ratio;
 assert.equal(auto.sample(cap*.5,2000),max);
 assert(auto.sample(cap*.5,4000)<max);
 for(let t=6000;t<=30000;t+=2000)auto.sample(15,t);
 assert.equal(auto.ratio,pro.profiles[name].min);
 for(let t=32000;t<=180000;t+=2000)auto.sample(cap,t);
 assert.equal(auto.ratio,max);
}
for(const name of Object.keys(pro.profiles)){
 const fixed=pro.resolutionController(name,1,false);
 const init=fixed.ratio;
 for(let i=1;i<=12;i++)assert.equal(fixed.sample(12,2000*i),init);
}
