/* Native Academy: reuse the actual offline scene factories, not an approximation.
 * This module owns only rendering/static collision extraction; no offline engine,
 * answer bank, quiz, local bot, or combat logic is loaded in multiplayer. */
(function(root){'use strict';
 const T=root.THREE;
 // Bake contact shading once into the slab texture. No extra draw calls,
 // collision objects or real-time shadow pass on integrated GPUs.
 function shadeSlab(mat,id,boxes){
  const tex=mat?.map;
  if(!tex?.image||!root.document||!(tex.repeat.x>1))return;
  const size=1024,span=tex.repeat.x*2,k=size/span;
  const make=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
  const slab=make(),ctx=slab.getContext('2d'),mask=make(),ink=mask.getContext('2d');
  if(!ctx||!ink||!ctx.createPattern||!ctx.drawImage)return;
  const tile=tex.image;
  const pattern=ctx.createPattern(tile,'repeat');
  if(!pattern)return;
  ctx.save();
  ctx.scale(2*k/tile.width,2*k/tile.height);
  ctx.fillStyle=pattern;
  ctx.fillRect(0,0,tex.repeat.x*tile.width,tex.repeat.y*tile.height);
  ctx.restore();
  const wash=ctx.createLinearGradient(0,0,size,size);
  wash.addColorStop(0,'rgba(255,236,190,.18)');
  wash.addColorStop(.48,'rgba(253,247,234,.03)');
  wash.addColorStop(1,'rgba(64,111,156,.15)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,size,size);
  ink.fillStyle='#132636';
  for(const b of boxes){
   if(b.floorId!==id||b.type!=='wall'||b.maxY-b.minY<1.8)continue;
   ink.fillRect(size/2+b.minX*k-3,size/2+b.minZ*k-3,(b.maxX-b.minX)*k+6,(b.maxZ-b.minZ)*k+6);
  }
  ctx.globalAlpha=.56;
  ctx.filter='blur(6px)';
  ctx.drawImage(mask,0,0);
  ctx.filter='none';
  ctx.globalAlpha=1;
  // A narrow inlaid line picks up the wayfinding colour of each storey.
  ctx.strokeStyle=['#61949e','#7688b5','#b29162'][id]||'#61949e';
  ctx.lineWidth=2;
  const inset=k*.65;
  ctx.strokeRect(inset,inset,size-inset*2,size-inset*2);
  tex.image=slab;tex.repeat.set(1,1);tex.needsUpdate=true;
 }
 // Online-only sports finish: use the original court meshes and positions.
 // World-sized texture UVs and a single batch of painted lines keep detail at
 // shallow viewing angles without extra lights or a texture download.
 function finishSports(yard){
  const palette=new Map([[0x258250,'#246d41'],[0x37935b,'#388b54'],[0x244b77,'#264b70'],[0x4a8271,'#44816e'],[0xa65746,'#ae583e'],[0xb69355,'#b18a42']]);
  const textures=new Map(),paint=[],geometries=new Set();
  function surface(color){if(textures.has(color))return textures.get(color);const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=palette.get(color);ctx.fillRect(0,0,128,128);let seed=(color^0x9e3779b9)>>>0;for(let k=0;k<3700;k++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed&127,y=(seed>>>12)&127;ctx.fillStyle=k%3?'rgba(0,0,0,.065)':'rgba(255,255,255,.10)';ctx.fillRect(x,y,k%4===0?2:1,k%4===0?2:1);}const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.name='CampusCourtGrain';textures.set(color,tex);return tex;}
  const prepared=new Map();for(const mesh of yard.children.slice()){
   if(mesh.isMesh&&mesh.geometry?.type==='PlaneGeometry'&&mesh.material?.color&&palette.has(mesh.material.color.getHex())){const color=mesh.material.color.getHex(),p=mesh.geometry.parameters,uv=mesh.geometry.attributes.uv;let m=prepared.get(color);if(!m){m=mesh.material.clone();m.color.setHex(0x9faeaa);m.map=surface(color);m.roughness=.94;prepared.set(color,m);}mesh.material=m;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*p.width/2.5,uv.getY(i)*p.height/2.5);uv.needsUpdate=true;mesh.name='CampusCourtSurface';}
   // The source uses one-pixel Lines for markings. Replace only near-ground
   // court paint (not nets) by flat, finite-width strips in a single geometry.
   if(mesh.isLine&&!mesh.isLineSegments){const a=mesh.geometry.attributes.position;if(!a||a.count<2||Array.from({length:a.count},(_,j)=>a.getY(j)).some(y=>y<0||y>.07))continue;for(let j=1;j<a.count;j++){const x=a.getX(j-1),z=a.getZ(j-1),X=a.getX(j),Z=a.getZ(j),len=Math.hypot(X-x,Z-z);if(len<.0001)continue;const w=.047,dx=-(Z-z)/len*w,dz=(X-x)/len*w,y=.071;paint.push(x+dx,y,z+dz,x-dx,y,z-dz,X+dx,y,Z+dz,x-dx,y,z-dz,X-dx,y,Z-dz,X+dx,y,Z+dz);}mesh.visible=false;}
  }
  if(paint.length){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(paint,3));const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xf4f5dd,side:T.DoubleSide,toneMapped:false}));m.name='CampusCourtPaint';yard.add(m);}
  for(const child of yard.children)if(['FootballGoalNet','BasketballNet','PickleballNet'].includes(child.name)){child.material.opacity=.95;child.material.color?.setHex(child.name==='PickleballNet'?0x293c45:0xe9f3e8);}
  return yard;
 }
 // Standard BoxGeometry has the same six UV rectangles at every size.
 // Keep custom UVs, transparent materials and animated objects out of batches.
 function batchCampus(native){
  const scene=native.scene,T=root.THREE;
  const exclude=new Set([...native.base.pillars,...native.base.portals].map(p=>p.mesh));
  const scopes=[];
  for(const group of scene.children){
   if(group===native.base.mapGroup)scopes.push(...group.children.filter(child=>child.isGroup));
   else if(group.isGroup)scopes.push(group);
  }
  scene.updateMatrixWorld(true);
  const unitBox=new T.BoxGeometry(1,1,1),standardUV=unitBox.attributes.uv.array;
  const unitBounds=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
  const localBounds=new T.Box3(),scale=new T.Matrix4(),matrix=new T.Matrix4();
  let replaced=0,batches=0;
  for(const scope of scopes){
   const groups=new Map(),inverse=scope.matrixWorld.clone().invert();
   function visit(object){
    if(exclude.has(object)||object!==scope&&!object.visible)return;
    const {geometry,material}=object;
    if(object.isMesh&&!object.isInstancedMesh&&geometry?.type==='BoxGeometry'&&material&&
     !Array.isArray(material)&&!material.transparent&&!material.alphaMap&&!material.normalMap&&
     !material.displacementMap&&!material.wireframe&&object.matrixWorld.determinant()>0){
     const {widthSegments=1,heightSegments=1,depthSegments=1}=geometry.parameters;
     const uv=geometry.attributes.uv?.array;
     const standardMapping=!material.map||uv?.length===standardUV.length&&uv.every((value,i)=>value===standardUV[i]);
     if(widthSegments===1&&heightSegments===1&&depthSegments===1&&standardMapping){
      let items=groups.get(material);
      if(!items)groups.set(material,items=[]);
      items.push(object);
     }
    }
    for(const child of object.children)visit(child);
   }
   visit(scope);
   for(const [material,items] of groups){
    if(items.length<4)continue;
    const batch=new T.InstancedMesh(unitBox.clone(),material,items.length),bounds=new T.Box3();
    batch.name='CampusStaticBatch';
    items.forEach((mesh,i)=>{
     const {width,height,depth}=mesh.geometry.parameters;
     scale.makeScale(width,height,depth);
     matrix.copy(inverse).multiply(mesh.matrixWorld).multiply(scale);
     batch.setMatrixAt(i,matrix);
     bounds.union(localBounds.copy(unitBounds).applyMatrix4(matrix));
     mesh.visible=false;
     mesh.updateMatrix();
     mesh.matrixAutoUpdate=false;
    });
    batch.matrixAutoUpdate=false;
    batch.updateMatrix();
    batch.instanceMatrix.needsUpdate=true;
    batch.geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    batch.frustumCulled=true;
    scope.add(batch);
    replaced+=items.length;
    batches++;
   }
  }
  unitBox.dispose();
 // Three r128 has no automatic per-instance bounding sphere. Own the
 // sphere per batch, including original factory batches sharing a unit box.
 let bounded=0;const originalGeometry=new Set();scene.traverse(o=>{if(!o.isInstancedMesh||o.name==='CampusStaticBatch'||o.count<1)return;const source=o.geometry;if(!source?.attributes?.position)return;source.computeBoundingBox();const bounds=new T.Box3(),matrix=new T.Matrix4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);bounds.union(source.boundingBox.clone().applyMatrix4(matrix));}o.geometry=source.clone();o.geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());o.frustumCulled=true;originalGeometry.add(source);bounded++;});const stillUsed=new Set();scene.traverse(o=>{if(o.geometry)stillUsed.add(o.geometry);});for(const g of originalGeometry)if(!stillUsed.has(g))g.dispose();
 const dynamic=new Set();for(const p of native.base.pillars)for(const o of [p.crystal,p.orbitRing])if(o)o.traverse(v=>dynamic.add(v));for(const p of native.base.portals)if(p.vortex)p.vortex.traverse(v=>dynamic.add(v));let frozen=0;scene.traverse(o=>{if(o===scene||dynamic.has(o)||o.isLight)return;o.updateMatrix();o.matrixAutoUpdate=false;frozen++;});scene.userData.batchStats={replaced,batches,frozen,bounded};return scene.userData.batchStats;}
 function build(){
  if(!root.GameMapBuilder||!root.GameCampus||!root.DecorFloor1)throw Error('Native academy assets missing');
  // GameMaterials caches material objects. A new match must never reuse disposed textures.
  Object.assign(root.GameMaterials,{_initialized:false,_floorThemes:{},_shared:{}});
  const cfg=root.GAME_CONFIG, B=cfg.BUILDING, scene=new T.Group();scene.name='NativeOfflineCampus';
  const noLight=new T.HemisphereLight();scene.add(noLight);
  const base=root.GameMapBuilder.buildMap(scene,cfg);scene.remove(noLight);
  // Preserve generated architecture and shared original textures. Add subtle
  // surface definition with baked texture shading; no extra meshes.
  for(const f of B.FLOORS){const theme=root.GameMaterials.getFloorTheme(f.id);shadeSlab(theme.floorMat,f.id,base.colliders);const wall=theme.wallMat;if(wall?.map){wall.roughness=.94;wall.metalness=0;wall.color.setHex(0x7c858c);wall.map.anisotropy=4;wall.map.needsUpdate=true;}theme.ceilingMat.color.setHex(0x596573);theme.ceilingMat.roughness=.95;theme.ledMat.emissiveIntensity=.26;root.OverdriveVisual?.finishTheme(theme,f.id);}

  finishSports(root.FrontYardBuilder.build(scene));
  const colliders=base.colliders.slice(),decors=[],covers=[];
  const mat=(color)=>new T.MeshStandardMaterial({color,roughness:.65,metalness:.12});
  const coverMat=mat(0x334155),trim=new T.MeshStandardMaterial({color:0x38bdf8,emissive:0x0284c7,emissiveIntensity:.6});
  const box=(parent,w,h,d,x,y,z,material,solid=false)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);if(solid)colliders.push(new T.Box3(new T.Vector3(x-w/2,y-h/2,z-d/2),new T.Vector3(x+w/2,y+h/2,z+d/2)));return m;};
  for(const floor of B.FLOORS){const group=new T.Group();group.name='OfflineTacticalCovers'+floor.id;scene.add(group);covers.push(group);for(const r of B.ROOM_OFFSETS){for(const c of [{x:r.x-6,z:r.z+5.5,w:4.2,d:.8},{x:r.x+6,z:r.z-5.5,w:.8,d:4.2}]){box(group,c.w,2.1,c.d,c.x,floor.y+1.05,c.z,coverMat,true);box(group,c.w+.1,.14,c.d+.1,c.x,floor.y+2.12,c.z,trim);}}}
  for(const builder of [root.DecorFloor1,root.DecorFloor2,root.DecorFloor3]){
   const start=colliders.length,decor=builder.build(scene,colliders);decors.push(decor);
   // The offline arena bleachers sit close to the new balcony doorways.
   // Move only those bleachers in the online assembly, including their AABB.
   if(builder===root.DecorFloor3)for(const c of colliders.slice(start)){
    if(!c.isBox3)continue;const size=c.getSize(new T.Vector3()),center=c.getCenter(new T.Vector3());
    const side=Math.abs(size.x-2.5)<.001&&Math.abs(size.z-8.6)<.001,rear=Math.abs(size.z-2.5)<.001&&Math.abs(size.x-9.6)<.001;
    if(!side&&!rear)continue;const g=decor.children.find(o=>o.isGroup&&Math.abs(o.position.x-center.x)<.001&&Math.abs(o.position.z-center.z)<.001);if(!g)throw Error('Bleacher geometry missing');
    const d=new T.Vector3(side?-Math.sign(center.x)*2.2:0,0,rear?-Math.sign(center.z)*2.2:0);g.position.add(d);c.translate(d);
   }
  }
  const campus=root.GameCampus.build(T);scene.add(campus.group);
  // Gates have no authoritative open/close state in this online mode. Leave
  // them visibly open, and do not export their closed collision volumes.
  campus.gate.visible=false;campus.sportsGate.visible=false;
  colliders.push(...campus.colliders.filter(c=>c!==campus.sportsGateCollider));
  // The annex in the offline engine is not a standalone builder. Reproduce its
  // exact floor plan, desk, chair, detention area, and sign here.
  const office=new T.Group();office.name='DisciplineOfficeGroundFloor';scene.add(office);
  const materials=new Map(),om=color=>{if(!materials.has(color))materials.set(color,mat(color));return materials.get(color);};
  const ob=(w,h,d,x,y,z,c,solid=false)=>box(office,w,h,d,x,y,z,om(c),solid);
  ob(9,.16,9,39.5,-.055,12,0xd8c6a9);ob(9,3.6,.24,39.5,1.8,7.5,0xdac9b2,true);ob(9,3.6,.24,39.5,1.8,16.5,0xdac9b2,true);ob(.24,3.6,9,44,1.8,12,0xdac9b2,true);
  for(const z of [9,15])ob(.24,3.6,3,35,1.8,z,0xdac9b2,true);
  ob(.3,.55,3,35,3.3,12,0x475664);ob(9.25,.22,9.25,39.5,3.7,12,0x8e614c);ob(2.7,.055,3,34,.026,12,0x73919b);
  ob(2.6,.92,1.25,39,.46,10.3,0x80583c,true);ob(2.8,.09,1.4,39,.965,10.3,0xc0a07d);ob(.8,.49,.75,39,.245,12,0x344b59);ob(.8,.75,.12,39,.75,12.36,0x344b59);ob(.07,.48,.65,39.9,1.26,10.3,0x273d4a);ob(1.2,.04,.7,39,1.04,10.52,0xf5e8d4);
  ob(.15,2.5,2.1,40.5,1.25,15.25,0x577282,true);ob(2.1,2.5,.15,43,1.25,13.9,0x577282,true);ob(2.05,.42,.8,42.75,.21,16,0x7c6650,true);
  const sign=new T.Mesh(new T.PlaneGeometry(3.2,.8),root.GameMaterials.createRoomSignMaterial('PHÒNG GIÁM THỊ','TẦNG 1',0xd6ad60));sign.position.set(34.83,3.12,12);sign.rotation.y=-Math.PI/2;office.add(sign);
  // The original physical staircase/rooftop gameplay is not networked. Mark
  // portals as the only cross-floor route, never introduce a fake stair object.
  const groups=decors.map((decor,i)=>({decor,i}));
  root.OverdriveVisual?.matteCampus(scene);
  scene.updateMatrixWorld(true);
  return {scene,colliders,base,campus,office,groups,setFloor(f){decors.forEach((g,i)=>{g.visible=i===f;});covers.forEach((g,i)=>{g.visible=i===f;});office.visible=f===0;},update:(dt,time)=>base.update(dt,time)};
 }
 root.NativeAcademy={build,finishSports,batchCampus};
})(window);
