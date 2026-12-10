/* Stateless compact snapshots. A lost or skipped snapshot cannot corrupt the next one. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.InfinityNet=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const ACTOR_KEYS=Object.freeze(['id','name','team','cls','bot','connected','x','z','floor','height','dropping','yaw','hp','score','kills','deaths']);
 const ROWS=Object.freeze({supplies:['id','floor','x','z','kind','active'],bolts:['id','actor','team','x','y','z','dx','dy','dz','left'],air:['id','floor','x','z','court','at','expires']});
 const SELF_KEYS=Object.freeze(['assists','classCooldown','classBuff','shield','jumps','jumpQueued','vy','motionSpeed','shockCharges','shockSeconds','guardUsed','guardQuestion','detained','pulseCharges','kit','mana','ammo','reserve','quiz','quizRemaining','streak','reload','respawn','blink','correct','wrong']);
 const row=(o,keys)=>keys.map(k=>o[k]??null);
 const exact=(o,keys)=>o&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const object=(values,keys)=>{if(!Array.isArray(values)||values.length!==keys.length)throw Error('Invalid compact row');return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));};
 // Cache only arrays shared by snapshots within this broadcast.
 function rowsFor(items,keys,cache,validate){
  if(cache?.has(items))return cache.get(items);
  const rows=validate&&!items.every(o=>exact(o,keys))?items:items.map(o=>row(o,keys));
  cache?.set(items,rows);
  return rows;
 }
 function pack(s,format=1,cache){if(s?.type!=='state'||!Array.isArray(s.actors))return s;const out={...s,actorFormat:1,actors:rowsFor(s.actors,ACTOR_KEYS,cache,false)};if(format===2){out.stateFormat=2;for(const [key,keys] of Object.entries(ROWS))if(Array.isArray(s[key]))out[key]=rowsFor(s[key],keys,cache,true);if(exact(s.self,SELF_KEYS))out.self=row(s.self,SELF_KEYS);}return out;}
 function unpack(s){if(s?.type!=='state'||s.actorFormat!==1)return s;if(!Array.isArray(s.actors)||s.actors.some(a=>!Array.isArray(a)||a.length!==ACTOR_KEYS.length))throw Error('Invalid compact state');const {actorFormat,stateFormat,...rest}=s;if(stateFormat===2){for(const [key,keys] of Object.entries(ROWS))if(Array.isArray(rest[key]))rest[key]=rest[key].map(v=>Array.isArray(v)?object(v,keys):v);if(Array.isArray(rest.self))rest.self=object(rest.self,SELF_KEYS);}return {...rest,actors:s.actors.map(v=>object(v,ACTOR_KEYS))};}
 // Each WebSocket owns its baseline. A reliable, ordered stream permits patches
 // between full frames; old clients continue receiving complete snapshots.
 function signature(value, cache) {
  if (value === null || typeof value !== 'object') return value;
  if (cache.has(value)) return cache.get(value);
  const serialized = JSON.stringify(value);
  cache.set(value, serialized);
  return serialized;
 }
 function actorChanges(current, previous) {
  const changes = [];
  for (let i = 0; i < current.length; i++) {
   const values = [];
   let mask = 0;
   for (let k = 1; k < ACTOR_KEYS.length; k++) {
    if (current[i][k] === previous[i][k]) continue;
    mask |= 1 << k;
    values.push(current[i][k]);
   }
   if (mask) changes.push([i, mask, ...values]);
  }
  return changes;
 }
 // Existing bolts retain their shot identity and direction for the entire flight.
 // Each entry is either a new complete row or the moving fields of a known bolt.
 function packBoltUpdates(current, previous){
  const known=new Map(previous.map(row=>[row[0],row]));
  return current.map(row=>known.has(row[0])?[row[0],row[3],row[4],row[5],row[9]]:row);
 }
 function restoreBoltUpdates(updates,previous){
  const known=new Map(previous.map(row=>[row[0],row]));
  return updates.map(update=>{
   if(update.length===ROWS.bolts.length)return update;
   const [id,x,y,z,left]=update,prior=known.get(id);
   if(update.length!==5||!prior)throw Error('Invalid bolt update');
   return [id,prior[1],prior[2],x,y,z,prior[6],prior[7],prior[8],left];
  });
 }
 function makePatch(state, previous, cache = new Map(), boltDelta=false) {
  const signatures = {};
  for (const key of Object.keys(state)) {
   if (key !== 'actors') signatures[key] = signature(state[key], cache);
  }
  const actors = state.actors;
  const full = !previous || state.finished || state.time <= previous.time ||
   state.time - previous.fullAt >= 2 || actors.length !== previous.actors.length ||
   actors.some((a,i) => a[0] !== previous.actors[i][0]);
  const next = {actors, signatures, bolts:state.bolts, time:state.time, fullAt:full ? state.time : previous.fullAt};
  if (full) return {message:state, next};
  const message = {type:'statePatch', base:previous.time, time:state.time};
  for (const key of Object.keys(signatures)) {
   if (key !== 'type' && signatures[key] !== previous.signatures[key]) message[key] = state[key];
  }
  if(boltDelta&&Array.isArray(message.bolts)&&message.bolts.length&&previous.bolts?.length){
   message.boltUpdates=packBoltUpdates(message.bolts,previous.bolts);
   if(message.boltUpdates.some(row=>row.length===5))delete message.bolts;
   else delete message.boltUpdates;
  }
  // Actor arrays are shared by all peers that received the same previous broadcast.
  if (!cache.has(previous.actors)) cache.set(previous.actors, actorChanges(actors, previous.actors));
  const changes = cache.get(previous.actors);
  if (changes.length) message.moves = changes;
  return {message, next};
 }
 function streamDecoder() {
  let baseline = null;
  return message => {
   if (message.type !== 'statePatch') {
    if (message.type === 'state') baseline = message;
    else if (message.type === 'start' || message.type === 'left') baseline = null;
    return message;
   }
   if (!baseline || message.base !== baseline.time) return null;
   const {type, base, moves, boltUpdates, ...fields} = message;
   if(boltUpdates)fields.bolts=restoreBoltUpdates(boltUpdates,baseline.bolts||[]);
   const actors = moves ? baseline.actors.slice() : baseline.actors;
   if (moves) for (const [i,mask,...values] of moves) {
    const row = actors[i].slice();
    let j = 0;
    for (let k = 1; k < ACTOR_KEYS.length; k++) if (mask & (1 << k)) row[k] = values[j++];
    actors[i] = row;
   }
   baseline = {...baseline, ...fields, actors};
   return baseline;
  };
 }
 // Keep text control messages and asynchronous binary decodes in socket order.
 function receiver(deliver,onError){
  let pending=null;
  const restore=streamDecoder();
  const accept=message=>{const state=restore(message);if(state)deliver(unpack(state));};
  function read(data){
   if(typeof data==='string'){accept(JSON.parse(data));return;}
   const stream=new Response(data).body.pipeThrough(new DecompressionStream('deflate'));
   return new Response(stream).json().then(accept);
  }
  return data=>{
   try{
    const work=pending?pending.then(()=>read(data)):read(data);
    if(work){
     const end=work.catch(onError);
     pending=end;
     end.then(()=>{if(pending===end)pending=null;});
    }
   }catch(error){onError(error);}
  };
 }
 return {receiver,pack,unpack,makePatch,streamDecoder,ACTOR_KEYS,ROWS,SELF_KEYS};
});
