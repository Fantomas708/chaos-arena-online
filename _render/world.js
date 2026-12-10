/* Shared, deterministic Infinity map model. No DOM, no Node dependency. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./campus-map.js'):root.NativeCampusMap);if(typeof module==='object'&&module.exports)module.exports=api;else root.InfinityWorld=api;})(globalThis,function(nativeMap){'use strict';
const MAX_HP=8,MAX_MANA=100,VERSION=1,HEIGHT=6, RADIUS=.42, CELL=1.5, BOLT_SPEED=30, JUMP_GRAVITY=22, JUMP_FIRST=5.2, JUMP_SECOND=5.8, THEMES=['academy','quantum','space','garden'];
const COLORS={academy:0x314d6c,quantum:0x51376c,space:0x394552,garden:0x36594d};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const plain=(s,max=48)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\x00-\x1f<>]/.test(s);
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
function rng(seed){let x=hash(seed)||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
function normalize(input={}){if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Map: object required');if(input.preset==='campus'){if(input.version!==undefined&&input.version!==VERSION)throw Error('Map: unsupported version');if(!nativeMap)throw Error('Native campus unavailable');return {version:VERSION,preset:'campus',seed:'NOVA-CAMPUS',floors:3,rooms:4,theme:'academy',names:{},covers:null};}const p={version:VERSION,seed:input.seed??'2027',floors:input.floors??3,rooms:input.rooms??6,theme:input.theme??'academy',names:input.names??{},covers:input.covers??null};
 if(input.version!==undefined&&input.version!==VERSION)throw Error('Map: unsupported version');if(!plain(p.seed,48)||!int(p.floors,1,5)||!int(p.rooms,2,10)||p.rooms%2||!THEMES.includes(p.theme))throw Error('Map: seed / floors / rooms / theme invalid');
 if(!p.names||typeof p.names!=='object'||Array.isArray(p.names))throw Error('Map: names invalid');const names={};for(const [k,v] of Object.entries(p.names)){if(!/^\d+:\d+$/.test(k)||!plain(v))throw Error('Map: room name invalid');const [f,r]=k.split(':').map(Number);if(!int(f,0,p.floors-1)||!int(r,0,p.rooms-1))throw Error('Map: room index invalid');names[k]=v.trim();}p.names=names;
 if(p.covers!==null){if(!Array.isArray(p.covers)||p.covers.length>100)throw Error('Map: up to 100 cover objects');p.covers=p.covers.map(c=>{if(!c||!int(c.floor,0,p.floors-1)||![c.x,c.z,c.w,c.d,c.h].every(Number.isFinite)||!['crate','desk','column'].includes(c.kind)||c.w<.8||c.w>4||c.d<.8||c.d>4||c.h<.8||c.h>3.5)throw Error('Map: cover invalid');return {floor:c.floor,x:Math.round(c.x*10)/10,z:Math.round(c.z*10)/10,w:c.w,d:c.d,h:c.h,kind:c.kind};});}return p;
}
function generate(raw={}){const project=normalize(raw);if(project.preset==='campus')return {...JSON.parse(JSON.stringify(nativeMap)),project};const random=rng(project.seed),half=project.rooms/2,roomW=14,roomD=13,hall=6,margin=5,width=half*roomW+margin*2,depth=hall+roomD*2,bounds={minX:-width/2,maxX:width/2,minZ:-depth/2-24,maxZ:depth/2};const floors=[],defaultCovers=[];
 for(let f=0;f<project.floors;f++){const walls=[],rooms=[],pillars=[],portals=[],spawns={BLUE:[],RED:[]};const add=(x,z,w,d)=>walls.push({x,z,w,d,h:3.5,kind:'wall'});const L=bounds.minX,R=bounds.maxX,Z=bounds.maxZ;
 if(f===0){const cut=5;add(-(width+cut)/4,-Z,(width-cut)/2,.35);add((width+cut)/4,-Z,(width-cut)/2,.35);add(0,-Z-24,width,.35);add(L,-Z-12,.35,24);add(R,-Z-12,.35,24);}else{const cut=5;add(-(width+cut)/4,-Z,(width-cut)/2,.35);add((width+cut)/4,-Z,(width-cut)/2,.35);add(-2.5,-Z-2,.25,4);walls.at(-1).h=1.1;add(2.5,-Z-2,.25,4);walls.at(-1).h=1.1;add(0,-Z-4,5,.25);walls.at(-1).h=1.1;}add(0,Z,width,.35);add(L,0,.35,depth);add(R,0,.35,depth);
 for(let side=0;side<2;side++){const sign=side?1:-1;for(let c=0;c<half;c++){const i=side*half+c,x=L+margin+roomW*(c+.5),z=sign*(hall/2+roomD/2),door=4.2;
 if(c===0)add(x-roomW/2,z,.35,roomD);add(x+roomW/2,z,.35,roomD);
 add(x-(roomW+door)/4,sign*hall/2,(roomW-door)/2,.35);add(x+(roomW+door)/4,sign*hall/2,(roomW-door)/2,.35);
 rooms.push({id:i,x,z,w:roomW,d:roomD,name:project.names[`${f}:${i}`]||`${['PHÒNG CHUYÊN TIN','PHÒNG CHUYÊN TOÁN','PHÒNG VẬT LÝ','THƯ VIỆN','PHÒNG HÓA HỌC','PHÒNG STEM','PHÒNG SINH HỌC','PHÒNG NGHIÊN CỨU','PHÒNG OXYZ','PHÒNG ĐA NĂNG'][i]} ${f+1}.${i+1}`});
 pillars.push({id:`${f}:${i}`,floor:f,x,z:z+sign*2});
 if(random()<.85){defaultCovers.push({floor:f,x:x+(random()<.5?-1:1)*4,z:z-sign*1,w:2,d:2,h:1.8,kind:'desk'});} }}
 if(f>0)portals.push({id:`down:${f}`,x:L+2.5,z:0,to:f-1,tx:R-2.5,tz:0});if(f<project.floors-1)portals.push({id:`up:${f}`,x:R-2.5,z:0,to:f+1,tx:L+2.5,tz:0});
 for(let k=0;k<8;k++){const z=(k%4-1.5)*1.7,offset=k<4?2:4;spawns.BLUE.push({x:L+offset,z});spawns.RED.push({x:R-offset,z});}
 // Ground-floor office shares the perimeter aisle; two wall ends form a 3m doorway.
 const office=f===0?{x:L+2.5,z:11,w:4.65,d:9,home:{x:L+2.5,z:9.5},cell:{x:L+2.5,z:14},entry:{x:L+2.5,z:5.5}}:null;
 if(office){add(L+.5,6.5,1,.35);add(L+4.5,6.5,1,.35);}
 const sports=f===0?[{id:'football',x:-width/4,z:-Z-12,w:width/2-2,d:20},{id:'basketball',x:width/4,z:-Z-12,w:width/2-2,d:20}]:[];const balcony=f>0?{x:0,z:-Z-2,w:5,d:4}:null;const panel=f===(project.floors>1?1:0)?{x:0,z:-Z-2.4}:null;floors.push({id:f,walls,rooms,pillars,portals,spawns,covers:[],office,sports,balcony,panel}); }
 const covers=project.covers===null?defaultCovers:project.covers;
 for(const c of covers){const floor=floors[c.floor];const room=floor.rooms.find(r=>Math.abs(c.x-r.x)+c.w/2<=r.w/2-1&&Math.abs(c.z-r.z)+c.d/2<=r.d/2-1);if(!room)throw Error('Map: cover must fit inside a classroom');if(floor.pillars.some(p=>overlap(c,{x:p.x,z:p.z,w:3,d:3},.15))||floor.covers.some(o=>overlap(c,o,.65)))throw Error('Map: cover overlaps a pillar or another object');floor.covers.push({...c});}
 const map={version:VERSION,project,bounds,width,depth:depth+24,buildingDepth:depth,height:HEIGHT,theme:project.theme,color:COLORS[project.theme],floors};return map;
}
function overlap(a,b,pad=0){return Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad;}
function walkableArea(map,f,x,z,r=RADIUS){if(!map.floors[f])return false;if(!map.native||f===0)return true;const h=map.buildingWidth/2,d=map.buildingDepth/2;return Math.abs(x)+r<=h+.3&&Math.abs(z)+r<=d+.3||map.floors[f].balconies.some(b=>Math.abs(x-b.x)+r<=b.w/2+.3&&Math.abs(z-b.z)+r<=b.d/2+.3)||map.floors[f].balconies.some(b=>{const ax=Math.abs(x-b.x)+r<=b.w/2+.3,az=Math.abs(z-b.z)+r<=b.d/2+.3;return (Math.abs(x)<=h&&ax&&Math.abs(z-b.z)<=b.d/2+1)||(Math.abs(z)<=d&&az&&Math.abs(x-b.x)<=b.w/2+1);});}
// Immutable per-match map geometry; studio edits regenerate the map. Rebuild
// if a wall/cover list is replaced or resized. Keep large-radius callers on
// the original exact scan. Broadphase changes candidates, never collision rules.
const collisionCells=new WeakMap(),CELL_SIZE=6,INDEX_MARGIN=1,NO_COLLIDERS=[];
function collisionIndex(level){
 const {walls,covers}=level;
 let index=collisionCells.get(level);
 if(index?.walls===walls&&index.covers===covers&&index.wc===walls.length&&index.cc===covers.length)return index;
 const cells=new Map(),all=[...walls,...covers];
 for(const o of all){
  const x0=Math.floor((o.x-o.w/2-INDEX_MARGIN)/CELL_SIZE),x1=Math.floor((o.x+o.w/2+INDEX_MARGIN)/CELL_SIZE);
  const z0=Math.floor((o.z-o.d/2-INDEX_MARGIN)/CELL_SIZE),z1=Math.floor((o.z+o.d/2+INDEX_MARGIN)/CELL_SIZE);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const key=x+','+z;
   let cell=cells.get(key);
   if(!cell)cells.set(key,cell=[]);
   cell.push(o);
  }
 }
 index={walls,covers,wc:walls.length,cc:covers.length,cells,all};
 collisionCells.set(level,index);
 return index;
}
function collisionCandidates(level,x,z,r){
 if(r>INDEX_MARGIN||r<0||!Number.isFinite(r))return null;
 return collisionIndex(level).cells.get(Math.floor(x/CELL_SIZE)+','+Math.floor(z/CELL_SIZE))||NO_COLLIDERS;
}
function rayCandidates(level,minX,maxX,minZ,maxZ){
 const index=collisionIndex(level);
 const x=Math.floor(minX/CELL_SIZE),z=Math.floor(minZ/CELL_SIZE);
 if(x===Math.floor(maxX/CELL_SIZE)&&z===Math.floor(maxZ/CELL_SIZE)){
  return index.cells.get(x+','+z)||NO_COLLIDERS;
 }
 return index.all;
}
function blocked(map,f,x,z,r=RADIUS){const b=map.bounds;if(!Number.isFinite(x)||!Number.isFinite(z)||!map.floors[f]||!walkableArea(map,f,x,z,r)||!map.native&&f>0&&z-r<-(map.buildingDepth||map.depth)/2&&(!map.floors[f].balcony||Math.abs(x)>2.5-r||z-r<-(map.buildingDepth||map.depth)/2-4)||x-r<b.minX||x+r>b.maxX||z-r<b.minZ||z+r>b.maxZ)return true;const level=map.floors[f],candidates=collisionCandidates(level,x,z,r);if(candidates){for(const o of candidates)if(Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r)return true;}else for(const list of [level.walls,level.covers])for(const o of list)if(Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r)return true;return false;}
function move(map,a,dx,dz){if(dx===0&&dz===0)return a;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22));for(let i=0;i<steps;i++){const x=a.x+dx/steps,z=a.z+dz/steps;if(!blocked(map,a.floor,x,a.z))a.x=x;if(!blocked(map,a.floor,a.x,z))a.z=z;}return a;}
function segmentBox(x,z,dx,dz,o){
 const ax=o.x-o.w/2,bx=o.x+o.w/2,az=o.z-o.d/2,bz=o.z+o.d/2;
 let lo=0,hi=1;
 if(Math.abs(dx)<1e-9){if(x<ax||x>bx)return null;}
 else{
  const a=(ax-x)/dx,b=(bx-x)/dx;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
 }
 if(Math.abs(dz)<1e-9){if(z<az||z>bz)return null;}
 else{
  const a=(az-z)/dz,b=(bz-z)/dz;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
 }
 return lo<=hi?lo:null;
}
function wallDistance(map,f,x,z,dx,dz,max){let result=max;const ex=x+dx*max,ez=z+dz*max,minX=Math.min(x,ex),maxX=Math.max(x,ex),minZ=Math.min(z,ez),maxZ=Math.max(z,ez);for(const o of rayCandidates(map.floors[f],minX,maxX,minZ,maxZ)){if(o.x+o.w/2<minX||o.x-o.w/2>maxX||o.z+o.d/2<minZ||o.z-o.d/2>maxZ)continue;const t=segmentBox(x,z,dx*max,dz*max,o);if(t!==null)result=Math.min(result,t*max);}return result;}
function sight(map,a,b){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);return a.floor===b.floor&&(d<.01||wallDistance(map,a.floor,a.x,a.z,dx/d,dz/d,d)>=d-.01);}
const DUST_RULES=Object.freeze({flour:Object.freeze({duration:2.8,radius:5.5}),eraser:Object.freeze({duration:2.6,radius:4.5})});
function dustAt(map,a,zones,time){let best=null,score=0;for(const c of zones||[]){if(c.floor!==a.floor||c.until<=time||Math.abs((a.height||0)+1.55-c.y)>3.2)continue;const d=Math.hypot(a.x-c.x,a.z-c.z);if(d>=c.radius||!sight(map,a,c))continue;const n=1-d/c.radius;if(n>score){score=n;best=c;}}return best?{zone:best,strength:score}:null;}
function dustBlocks(map,a,b,zones,time){if(a.floor!==b.floor)return false;const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;if(len2<9)return false;for(const c of zones||[]){if(c.floor!==a.floor||c.until<=time)continue;const t=clamp(((c.x-a.x)*dx+(c.z-a.z)*dz)/len2,0,1),p={floor:a.floor,x:a.x+dx*t,z:a.z+dz*t};if(Math.hypot(p.x-c.x,p.z-c.z)<c.radius*.72&&sight(map,p,c))return true;}return false;}
function nearest(map,a,list,range){return list.map(p=>({p,d:Math.hypot(p.x-a.x,p.z-a.z)})).filter(v=>v.d<=range&&sight(map,a,{...v.p,floor:a.floor})).sort((a,b)=>a.d-b.d)[0]?.p||null;}
function grid(map,f){const cell=map.native?.75:CELL,b=map.bounds,nx=Math.ceil(map.width/cell),nz=Math.ceil(map.depth/cell),n=nx*nz;const pts=Array.from({length:n},(_,i)=>({x:b.minX+(i%nx+.5)*cell,z:b.minZ+(Math.floor(i/nx)+.5)*cell}));const point=i=>pts[i],valid=new Uint8Array(n);for(let i=0;i<n;i++){const p=point(i);valid[i]=!blocked(map,f,p.x,p.z,.52);}
 const vis=(a,b)=>sight(map,{...a,floor:f},{...b,floor:f});
 const near=(x,z)=>{const gx=Math.floor((x-b.minX)/cell),gz=Math.floor((z-b.minZ)/cell);let best=-1,d=Infinity;const search=i=>{if(!valid[i])return;const p=point(i),v=(p.x-x)**2+(p.z-z)**2;if(v<d&&vis({x,z},p)){d=v;best=i;}};for(let j=Math.max(0,gz-2);j<=Math.min(nz-1,gz+2);j++)for(let i=Math.max(0,gx-2);i<=Math.min(nx-1,gx+2);i++)search(j*nx+i);if(best>=0)return best;for(let i=0;i<n;i++)search(i);return best;};
 const adjacency=Array.from({length:n},(_,i)=>{if(!valid[i])return [];const x=i%nx,z=Math.floor(i/nx);return [x>0?i-1:-1,x<nx-1?i+1:-1,z>0?i-nx:-1,z<nz-1?i+nx:-1].filter(j=>j>=0&&valid[j]&&vis(point(i),point(j)));});
 return {n,point,valid,near,neighbors:i=>adjacency[i]};}
const routeCache=new WeakMap();
function route(g,a,b){const s=g.near(a.x,a.z),t=g.near(b.x,b.z);if(s<0||t<0)return null;if(g.n>10000){let cache=routeCache.get(g);if(!cache){cache=new Map();routeCache.set(g,cache);}let next=cache.get(t);if(!next){next=new Int32Array(g.n).fill(-2);const queue=[t];next[t]=-1;for(let i=0;i<queue.length;i++){const u=queue[i];for(const v of g.neighbors(u))if(next[v]===-2){next[v]=u;queue.push(v);}}if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(t,next);}else{cache.delete(t);cache.set(t,next);}if(next[s]===-2)return null;const path=[];for(let k=s;k!==-1;k=next[k])path.push(g.point(k));return path;}const prev=new Int32Array(g.n).fill(-2),queue=[s];prev[s]=-1;for(let i=0;i<queue.length;i++){const u=queue[i];if(u===t){const path=[];for(let k=t;k!==-1;k=prev[k])path.push(g.point(k));return path.reverse();}for(const v of g.neighbors(u))if(prev[v]===-2){prev[v]=u;queue.push(v);}}return null;}
function validate(raw){const map=generate(raw);const grids=map.floors.map(f=>grid(map,f.id));for(const f of map.floors){const g=grids[f.id],start=f.spawns.BLUE[2],s=g.near(start.x,start.z),seen=new Set([s]),queue=[s];if(s<0)throw Error('Map: spawn blocked');for(let i=0;i<queue.length;i++)for(const v of g.neighbors(queue[i]))if(!seen.has(v)){seen.add(v);queue.push(v);}for(const p of [...f.spawns.BLUE,...f.spawns.RED,...f.pillars,...f.portals,...(f.sports||[]),...(f.panel?[f.panel]:[]),...(f.balconies||[f.balcony].filter(Boolean)),...(f.office?[f.office.home,f.office.cell,f.office.entry]:[])]){if(blocked(map,f.id,p.x,p.z)||!seen.has(g.near(p.x,p.z)))throw Error(`Map: unreachable point on floor ${f.id+1} (${p.id||p.name||''} ${p.x},${p.z})`);}}return {map,grids};}
// UI-only location labels derived from authoritative coordinates (no map changes).
function heading(yaw){return ['BẮC','ĐÔNG BẮC','ĐÔNG','ĐÔNG NAM','NAM','TÂY NAM','TÂY','TÂY BẮC'][((Math.round((yaw||0)/(Math.PI/4))%8)+8)%8];}
function nearestPoint(map,a,list,range){return nearest(map,a,list,range);}
function describe(map,a){const f=map.floors[a.floor],inside=(r)=>r&&Math.abs(a.x-r.x)<=r.w/2&&Math.abs(a.z-r.z)<=r.d/2;const r=f.rooms.find(inside);const sport=(f.sports||[]).find(inside);let name;if(inside(f.office))name='PHÒNG GIÁM THỊ';else if(inside(f.balcony)||(f.balconies||[]).some(inside))name='BAN CÔNG';else if(sport)name=sport.id==='football'?'SÂN BÓNG ĐÁ':sport.id==='pickleball'?'PICKLEBALL':'SÂN BÓNG RỔ';else if(r)name=r.name;else if(a.z<-map.buildingDepth/2||map.native&&a.z>map.buildingDepth/2)name='SÂN HỌC VIỆN';else if(Math.abs(a.x)>(map.buildingWidth||map.width)/2-(map.native?0:5))name=a.x<0?'LỐI HÔNG TÂY':'LỐI HÔNG ĐÔNG';else name='HÀNH LANG '+(a.x< -(map.buildingWidth||map.width)/6?'TÂY':a.x>(map.buildingWidth||map.width)/6?'ĐÔNG':'TRUNG TÂM');const pts=[...f.portals.map(p=>({...p,label:p.to>a.floor?'Cổng lên T'+(p.to+1):'Cổng xuống T'+(p.to+1)})),...f.pillars.map(p=>({...p,label:'Trụ Toán'})),...(f.office?[{...f.office.home,label:'Giám thị'}]:[]),...(f.panel?[{...f.panel,label:'Lõi NOVA'}]:[])];const nearest=pts.map(p=>({...p,dist:Math.hypot(a.x-p.x,a.z-p.z)})).sort((x,y)=>x.dist-y.dist)[0];const panel=f.panel&&nearestPoint(map,a,[f.panel],2.3),office=f.office&&nearestPoint(map,a,[f.office.home],2.5),portal=nearestPoint(map,a,f.portals,2.3),pillar=nearestPoint(map,a,f.pillars,2.4);return {name,room:r?.id??null,action:panel?'reactor':office?'guard':portal?`portal:${portal.to+1}`:pillar?'quiz':'',detail:nearest?nearest.label+' · '+Math.round(nearest.dist)+'m '+heading(Math.atan2(nearest.x-a.x,a.z-nearest.z)):'Khuôn viên'};}
// Fictional Plasma uses the same camera ray on server and client. Coordinates
// are floor-relative in this API; no positions or damage are accepted from clients.
function aimVector(yaw,pitch=0){const p=clamp(Number.isFinite(pitch)?pitch:0,-1.45,1.45),c=Math.cos(p);return {x:Math.sin(yaw)*c,y:Math.sin(p),z:-Math.cos(yaw)*c};}
function rayBox3(o,d,box,max){let lo=0,hi=max;for(const [p,v,min,end] of [[o.x,d.x,box.x-box.w/2,box.x+box.w/2],[o.y,d.y,box.bottom??0,box.h],[o.z,d.z,box.z-box.d/2,box.z+box.d/2]]){if(Math.abs(v)<1e-9){if(p<min||p>end)return null;continue;}let a=(min-p)/v,b=(end-p)/v;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return null;}return lo;}
function rayActor(o,d,a,r,h,max,minDistance=.1){const x=o.x-a.x,z=o.z-a.z,A=d.x*d.x+d.z*d.z,B=2*(x*d.x+z*d.z),C=x*x+z*z-r*r;let lo=minDistance,hi=max;if(A<1e-9){if(C>0)return null;}else{const discr=B*B-4*A*C;if(discr<0)return null;const q=Math.sqrt(discr);lo=Math.max(lo,(-B-q)/(2*A));hi=Math.min(hi,(-B+q)/(2*A));}const y=a.height||0;if(Math.abs(d.y)<1e-9){if(o.y<y||o.y>y+h)return null;}else{let b=(y-o.y)/d.y,c=(y+h-o.y)/d.y;if(b>c)[b,c]=[c,b];lo=Math.max(lo,b);hi=Math.min(hi,c);}return lo<=hi?lo:null;}
function plasmaTrace(map,a,targets=[],boss=null,max=40,origin=null){const o=origin||{x:a.x,y:1.55+(a.height||0),z:a.z},d=aimVector(a.yaw,a.pitch);let distance=max,hit=null,kind='range';const level=map.floors[a.floor];if(d.y<-.0001){const t=-o.y/d.y;if(t>=0&&t<distance){distance=t;kind='surface';}}if(d.y>.0001){const t=(map.height-o.y)/d.y;if(t>=0&&t<distance){distance=t;kind='surface';}}const ex=o.x+d.x*distance,ez=o.z+d.z*distance,minX=Math.min(o.x,ex),maxX=Math.max(o.x,ex),minZ=Math.min(o.z,ez),maxZ=Math.max(o.z,ez);for(const b of rayCandidates(level,minX,maxX,minZ,maxZ)){if(b.x+b.w/2<minX||b.x-b.w/2>maxX||b.z+b.d/2<minZ||b.z-b.d/2>maxZ)continue;const t=rayBox3(o,d,b,distance);if(t!==null&&t<distance){distance=t;kind='surface';}}for(const b of targets){if(b.floor!==a.floor)continue;const t=rayActor(o,d,b,.72,2.15,distance,origin?0:.1);if(t!==null&&t<distance){distance=t;hit=b;kind='actor';}}if(boss&&a.floor===0){const t=rayActor(o,d,boss,1.15,3.8,distance,origin?0:.1);if(t!==null&&t<distance){distance=t;hit=boss;kind='baron';}}return {origin:o,end:{x:o.x+d.x*distance,y:o.y+d.y*distance,z:o.z+d.z*distance},hit,kind,distance};}
// The ordinary jump arc is independent of the assisted climb to a landing.
function jumpLanding(map,a) {
 if(a.floor!==0||!map.floors[1])return null;
 const x=a.x,z=a.z;
 if(map.floors[0].portals.some(p=>p.to===1&&Math.hypot(x-p.x,z-p.z)<=4)&&!blocked(map,1,x,z))return {x,z};
 if(!map.native)return null;
 const half=map.buildingWidth/2,depth=map.buildingDepth/2;
 for(const b of map.floors[1].balconies){
  const side=Math.abs(b.x)>half;
  const outward=side?Math.sign(b.x)*x-half:Math.sign(b.z)*z-depth;
  const across=side?Math.abs(z-b.z):Math.abs(x-b.x);
  if(outward<0||outward>(side?b.w:b.d)+2||across>(side?b.d:b.w)/2-RADIUS)continue;
  if(!blocked(map,1,x,z))return {x,z};
  // Pull over the outer railing onto clear floor, keeping the player's lateral position.
  const landing=side?{x:b.x,z}:{x,z:b.z};
  if(!blocked(map,1,landing.x,landing.z))return landing;
 }
 return null;
}
function canJumpUp(map,a){return !!jumpLanding(map,a);}
function jumpArc(map,height,climbing) {
 const gravity = climbing ? Math.max(JUMP_GRAVITY,map.height*3) : JUMP_GRAVITY;
 const velocity = climbing ? Math.sqrt(2*gravity*Math.max(1,map.height+.35-height)) : JUMP_SECOND;
 return {gravity,velocity};
}
function motionDelta(input,speed,dt){const {move=0,strafe=0,yaw=0}=input||{},len=Math.max(1,Math.hypot(move,strafe));return {x:(Math.sin(yaw)*move+Math.cos(yaw)*strafe)/len*speed*dt,z:(-Math.cos(yaw)*move+Math.sin(yaw)*strafe)/len*speed*dt};}
// Predict at most 180 ms beyond a received authoritative snapshot; all movement
// is clipped by the same map as the server, and stale state stops extrapolation.
function predictMotion(map,a,input,speed,age){const p={floor:a.floor,x:a.x,z:a.z};if(!input||a.dropping||a.hp<=0||age>.3)return p;const d=motionDelta(input,speed,clamp(age+.045,0,.18));move(map,p,d.x,d.z);return a.jumpClimb&&!canJumpUp(map,p)?{floor:a.floor,x:a.x,z:a.z}:p;}
return {MAX_HP,MAX_MANA,VERSION,HEIGHT,RADIUS,BOLT_SPEED,JUMP_GRAVITY,JUMP_FIRST,JUMP_SECOND,THEMES,COLORS,clamp,hash,rng,normalize,generate,validate,blocked,move,wallDistance,sight,DUST_RULES,dustAt,dustBlocks,nearest,grid,route,heading,describe,aimVector,plasmaTrace,jumpLanding,canJumpUp,jumpArc,motionDelta,predictMotion};});
