// Node 22+. Run against an idle, authorized server. One unlisted room.
'use strict';
const assert=require('node:assert/strict');
const Net=require('../_render/net.js');
const Pro=require('../_render/pro.js');
const size=Number(process.argv[2]),duration=Number(process.argv[3]);
assert([5,8].includes(size)&&[60,600].includes(duration));
const base=process.argv[4]||'ws://127.0.0.1:8787';
const peers=[],gaps=[],done=new Set(),round2=new Set();
let started=false,first,bytes=0,states=0,rematch=false;
function report(){
 gaps.sort((a,b)=>a-b);
 console.log({size,duration,completed:done.size,round2:round2.size,states,
  elapsed:(performance.now()-first)/1000,bytesPerPlayerSecond:bytes/(size*2*duration),
  p95:gaps[Math.floor(.95*gaps.length)],over250:gaps.filter(x=>x>250).length});
}
function join(i,code){
 const ws=new WebSocket(base+'/ws');
 ws.binaryType='arraybuffer';
 const decode=Net.streamDecoder(),timeline=Pro.timeline();
 const send=(type,data={})=>ws.send(JSON.stringify({type,...data}));
 peers.push(send);
 let last,timer,id;
 ws.onerror=e=>{throw Error(e.message)};
 ws.onclose=e=>{throw Error('Disconnected '+i+' code '+e.code)};
 ws.onmessage=e=>{
  const raw=typeof e.data==='string'?e.data:require('node:zlib').inflateSync(Buffer.from(e.data)).toString();
  const m=Net.unpack(decode(JSON.parse(raw)));
  assert(m);
  if(m.type==='error')throw Error(m.message);
  if(m.type==='hello'){
   assert.equal(m.version,'4.0.0');
   send('netOptions',{actorFormat:1,stateFormat:2,statePatch:1,boltDelta:1,snapshotDeflate:1,netcode:1,eventStream:1,recovery:1});
   send(i?'join':'create',{name:'QA'+i,size,duration,fill:false,public:false,code,requireReady:true,projectiles:true});
  }
  if(m.type==='session'){
   id=m.id;
   if(!i)for(let j=1;j<size*2;j++)join(j,m.code);
   send('ready',{ready:true});
  }
  if(m.type==='lobby'&&!i&&m.phase==='lobby'&&m.players.length===size*2){
   if(rematch&&!started){started=true;for(const ready of peers)ready('ready',{ready:true});}
   if(m.players.every(p=>p.ready)&&(!started||rematch)){
    started=true;send('start',{ready:true});
   }
  }
  if(m.type==='start'){
   if(rematch){
    round2.add(i);
    if(round2.size===2*size){report();process.exit(0)}
    return;
   }
   if(!i)console.log('Playing',new Date());
   let n=i;
   timer=setInterval(()=>{
    send('input',{move:1,strafe:Math.sin(n/20),yaw:n*.025,pitch:0,sprint:n%40<20});
    if(n%6===0)send('shoot');
    if(n++%30===0)send('jump');
   },100);
  }
  if(m.type==='state'&&!rematch){
   const t=performance.now();first??=t;
   if(last)gaps.push(t-last);
   last=t;states++;bytes+=typeof e.data==='string'?Buffer.byteLength(raw):e.data.byteLength;
   assert.equal(m.actors.filter(a=>!a.bot).length,2*size);
   timeline.push(m.time,m.actors,t);
   assert(Number.isFinite(timeline.sample(id,t).x));
   if(i===0&&m.time%60===0)console.log(m.time);
   if(m.finished){
    assert.equal(m.time,duration);
    clearInterval(timer);done.add(i);
    if(done.size===2*size){rematch=true;started=false;peers[0]('rematch');}
   }
  }
 };
}
join(0);
setTimeout(()=>{report();process.exit(1)},(duration+90)*1000);
