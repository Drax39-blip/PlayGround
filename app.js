import * as THREE from 'three';
import { CHARACTER_CLIPS, CHARACTER_CLIP_INFO, CLIP_REFERENCE_SPEEDS } from './animation-clips.js';

const $ = id => document.getElementById(id);
const canvas = $('world');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9c2d4');
scene.fog = new THREE.FogExp2('#a9c2d4', .0036);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .08, 460);
const IS_COARSE = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
let pixelRatioCeiling = IS_COARSE ? 1.25 : 1.75;
let renderPixelRatio = Math.min(window.devicePixelRatio || 1, pixelRatioCeiling);
renderer.setPixelRatio(renderPixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
const world = new THREE.Group(); scene.add(world);
const ambient = new THREE.HemisphereLight('#fff1d9', '#5c6880', 1.5); scene.add(ambient);
const sun = new THREE.DirectionalLight('#ffe2b0', 2.75); sun.position.set(-35, 55, 24); sun.castShadow = true;
const shadowSize = IS_COARSE ? 512 : 1024;
sun.shadow.mapSize.set(shadowSize, shadowSize);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 150;
sun.shadow.camera.left = -52; sun.shadow.camera.right = 52; sun.shadow.camera.top = 52; sun.shadow.camera.bottom = -52;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
scene.add(sun); scene.add(sun.target);
const fillLight = new THREE.DirectionalLight('#9bb8d9', .45); fillLight.position.set(32, 26, -28); scene.add(fillLight);
const materials = { dark: new THREE.MeshStandardMaterial({ color: '#303643', roughness: .8 }), skin: new THREE.MeshStandardMaterial({ color: '#e8b99a', roughness: .8 }) };
const matCache = new Map();
function mat(color, roughness=.8, extra={}) {
  const key = `${color}|${roughness}|${JSON.stringify(extra)}`;
  if(matCache.has(key)) return matCache.get(key);
  const material = new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  matCache.set(key, material);
  return material;
}
// --- Procedural PBR surfaces: canvas albedo maps plus height-derived normal maps ---
const textureStats={maps:0,normalMaps:0};
function seededRandom(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function canvasTexture(width,height,draw,{color=true,repeat=[1,1]}={}){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(repeat[0],repeat[1]);
  texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;
  if(color)textureStats.maps++;
  return texture;
}
function normalMapFromHeight(heightCanvas,strength=2,repeat=[1,1]){
  const size=heightCanvas.width,src=heightCanvas.getContext('2d').getImageData(0,0,size,size).data;
  const out=document.createElement('canvas');out.width=size;out.height=size;
  const octx=out.getContext('2d'),image=octx.createImageData(size,size),dst=image.data;
  const height=(x,y)=>{x=(x+size)%size;y=(y+size)%size;const i=(y*size+x)*4;return (src[i]*.299+src[i+1]*.587+src[i+2]*.114)/255;};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(height(x+1,y)-height(x-1,y))*strength,dy=(height(x,y+1)-height(x,y-1))*strength;
    const inv=1/Math.sqrt(dx*dx+dy*dy+1),i=(y*size+x)*4;
    dst[i]=Math.round((-dx*inv*.5+.5)*255);dst[i+1]=Math.round((-dy*inv*.5+.5)*255);dst[i+2]=Math.round((inv*.5+.5)*255);dst[i+3]=255;
  }
  octx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(out);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(repeat[0],repeat[1]);
  texture.colorSpace=THREE.NoColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;
  textureStats.normalMaps++;return texture;
}
function makeSurfaceMaps({size=256,repeat=[1,1],colorPaint,heightPaint,normalStrength=1.8}){
  const map=canvasTexture(size,size,colorPaint,{repeat});
  const heightCanvas=document.createElement('canvas');heightCanvas.width=size;heightCanvas.height=size;
  heightPaint(heightCanvas.getContext('2d'),size,size,seededRandom(23));
  const normalMap=normalMapFromHeight(heightCanvas,normalStrength,repeat);
  return {map,normalMap};
}
const surfaceMaps={};
surfaceMaps.plaster=makeSurfaceMaps({
  size:256,repeat:[4,4],normalStrength:1.7,
  colorPaint(ctx,w,h){
    ctx.fillStyle='#e5d2b5';ctx.fillRect(0,0,w,h);const r=seededRandom(7);
    for(let i=0;i<900;i++){const a=.03+r()*.06;ctx.fillStyle=r()>.5?`rgba(255,246,228,${a})`:`rgba(126,101,75,${a})`;ctx.beginPath();ctx.arc(r()*w,r()*h,.6+r()*2.4,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='rgba(133,108,80,.16)';ctx.lineWidth=2;
    for(let y=32;y<h;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    for(let i=0;i<8;i++){const x=r()*w,y=r()*h;ctx.strokeStyle='rgba(110,87,64,.18)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(r()-.5)*34,y+18+r()*32);ctx.stroke();}
  },
  heightPaint(ctx,w,h,r){
    ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);
    for(let i=0;i<3200;i++){const g=Math.round(96+r()*80);ctx.fillStyle=`rgba(${g},${g},${g},.5)`;ctx.fillRect(r()*w,r()*h,1+r()*2.6,1+r()*2.6);}
    ctx.fillStyle='rgba(45,45,45,.6)';for(let y=31;y<h;y+=64)ctx.fillRect(0,y,w,2);
  }
});
surfaceMaps.roof=makeSurfaceMaps({
  size:256,repeat:[5,2.5],normalStrength:2.2,
  colorPaint(ctx,w,h){
    ctx.fillStyle='#5e2a2f';ctx.fillRect(0,0,w,h);const r=seededRandom(13),cols=8,rows=8,tw=w/cols,th=h/rows,tones=['#9f5049','#8d4240','#a85d52','#7e3a3b','#964a45'];
    for(let row=0;row<rows;row++)for(let col=-1;col<=cols;col++){
      const x=col*tw+(row%2)*tw*.5,y=row*th,inset=.6;ctx.fillStyle=tones[Math.floor(r()*tones.length)];
      ctx.beginPath();ctx.moveTo(x+inset,y);ctx.lineTo(x+tw-inset,y);ctx.lineTo(x+tw-inset,y+th*.72);ctx.quadraticCurveTo(x+tw*.5,y+th*1.06,x+inset,y+th*.72);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(55,21,25,.55)';ctx.lineWidth=1.5;ctx.stroke();
    }
  },
  heightPaint(ctx,w,h,r){
    ctx.fillStyle='#303030';ctx.fillRect(0,0,w,h);const cols=8,rows=8,tw=w/cols,th=h/rows;
    for(let row=0;row<rows;row++)for(let col=-1;col<=cols;col++){
      const x=col*tw+(row%2)*tw*.5,y=row*th,g=ctx.createLinearGradient(x,y,x,y+th);
      g.addColorStop(0,'#d0d0d0');g.addColorStop(.55,'#b0b0b0');g.addColorStop(1,'#5a5a5a');ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(x+1,y+1);ctx.lineTo(x+tw-1,y+1);ctx.lineTo(x+tw-1,y+th*.72);ctx.quadraticCurveTo(x+tw*.5,y+th*1.02,x+1,y+th*.72);ctx.closePath();ctx.fill();
    }
  }
});
surfaceMaps.paving=makeSurfaceMaps({
  size:256,repeat:[2,2],normalStrength:2.4,
  colorPaint(ctx,w,h){
    const r=seededRandom(29),tones=['#d9cbb5','#d0c0a7','#dfd3bf','#c9b99f'],sw=w/2,sh=h/2;
    ctx.fillStyle='#9c8e78';ctx.fillRect(0,0,w,h);
    for(let row=0;row<2;row++)for(let col=0;col<2;col++){
      const x=col*sw+3,y=row*sh+3;ctx.fillStyle=tones[Math.floor(r()*tones.length)];ctx.fillRect(x,y,sw-6,sh-6);
      for(let i=0;i<26;i++){ctx.fillStyle=r()>.5?'rgba(255,250,238,.12)':'rgba(94,78,58,.1)';ctx.fillRect(x+r()*(sw-6),y+r()*(sh-6),1+r()*2,1+r()*2);}
    }
    ctx.strokeStyle='rgba(86,72,56,.35)';ctx.lineWidth=2;ctx.strokeRect(3,3,w-6,h-6);
  },
  heightPaint(ctx,w,h,r){
    ctx.fillStyle='#383838';ctx.fillRect(0,0,w,h);const sw=w/2,sh=h/2;
    for(let row=0;row<2;row++)for(let col=0;col<2;col++){
      ctx.fillStyle='#b8b8b8';ctx.fillRect(col*sw+4,row*sh+4,sw-8,sh-8);
      for(let i=0;i<40;i++){const g=Math.round(150+r()*70);ctx.fillStyle=`rgba(${g},${g},${g},.45)`;ctx.fillRect(col*sw+4+r()*(sw-12),row*sh+4+r()*(sh-12),2+r()*5,2+r()*5);}
    }
  }
});
surfaceMaps.wood=makeSurfaceMaps({
  size:256,repeat:[1,1],normalStrength:1.6,
  colorPaint(ctx,w,h){
    const r=seededRandom(37);ctx.fillStyle='#9b704d';ctx.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){
      const x=r()*w;ctx.strokeStyle=`rgba(${r()>.5?'62,40,25':'214,172,132'},${.05+r()*.14})`;ctx.lineWidth=.7+r()*2.2;
      ctx.beginPath();ctx.moveTo(x,0);for(let y=0;y<=h;y+=16)ctx.lineTo(x+Math.sin(y*.05+i)*3+r()*2-1,y);ctx.stroke();
    }
    for(let i=0;i<4;i++){const x=r()*w,y=r()*h;ctx.strokeStyle='rgba(56,34,20,.28)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,4+r()*5,8+r()*9,0,0,Math.PI*2);ctx.stroke();}
  },
  heightPaint(ctx,w,h,r){
    ctx.fillStyle='#888';ctx.fillRect(0,0,w,h);
    for(let i=0;i<110;i++){const x=r()*w,g=Math.round(90+r()*100);ctx.strokeStyle=`rgba(${g},${g},${g},.5)`;ctx.lineWidth=.6+r()*1.8;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x+8,h*.33,x-8,h*.66,x+4,h);ctx.stroke();}
  }
});
surfaceMaps.parquet=makeSurfaceMaps({
  size:256,repeat:[8,5],normalStrength:2,
  colorPaint(ctx,w,h){
    const r=seededRandom(41),rows=8,rh=h/rows,tones=['#b78b61','#ad8057','#c0956a','#a4774f','#b3865d'];
    for(let row=0;row<rows;row++){
      const offset=(row%2)*32;
      for(let x=-64;x<w;x+=64){
        const px=x+offset,py=row*rh;ctx.fillStyle=tones[(row+Math.floor((x+64)/64))%tones.length];ctx.fillRect(px,py,62,rh-2);
        ctx.strokeStyle='rgba(69,43,24,.45)';ctx.lineWidth=1.4;ctx.strokeRect(px+.7,py+.7,60.6,rh-3.4);
        for(let i=0;i<4;i++){ctx.strokeStyle='rgba(84,54,32,.12)';ctx.beginPath();ctx.moveTo(px+6,py+3+r()*(rh-6));ctx.lineTo(px+54,py+3+r()*(rh-6));ctx.stroke();}
      }
    }
  },
  heightPaint(ctx,w,h,r){
    ctx.fillStyle='#3e3e3e';ctx.fillRect(0,0,w,h);const rows=8,rh=h/rows;
    for(let row=0;row<rows;row++){const offset=(row%2)*32;for(let x=-64;x<w;x+=64){const g=165+Math.round(r()*35);ctx.fillStyle=`rgb(${g},${g},${g})`;ctx.fillRect(x+offset+1,row*rh+1,60,rh-3);}}
  }
});
surfaceMaps.chalkboard=canvasTexture(512,256,(ctx,w,h)=>{
  ctx.fillStyle='#223b33';ctx.fillRect(0,0,w,h);const r=seededRandom(53);
  for(let i=0;i<160;i++){ctx.fillStyle=`rgba(235,240,225,${.015+r()*.035})`;ctx.fillRect(r()*w,r()*h,10+r()*60,1+r()*2);}
  ctx.strokeStyle='rgba(244,238,214,.82)';ctx.lineWidth=3;ctx.strokeRect(18,16,w-36,h-32);
  ctx.fillStyle='rgba(247,242,220,.92)';ctx.textAlign='center';ctx.font='700 25px Georgia, serif';ctx.fillText('LA VILLE LUMIÈRE',w/2,52);
  ctx.font='600 17px Georgia, serif';ctx.fillStyle='rgba(245,238,210,.78)';ctx.fillText('Géographie • Paris et la Seine',w/2,78);
  ctx.strokeStyle='rgba(159,211,229,.9)';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(74,176);ctx.bezierCurveTo(168,118,238,214,326,158);ctx.bezierCurveTo(378,126,414,140,454,106);ctx.stroke();
  ctx.fillStyle='rgba(246,217,152,.85)';ctx.font='700 15px Georgia, serif';ctx.fillText('LA SEINE',257,198);
  ctx.strokeStyle='rgba(248,237,200,.85)';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(92,206);ctx.quadraticCurveTo(122,128,144,78);ctx.quadraticCurveTo(166,132,200,206);ctx.moveTo(106,196);ctx.lineTo(188,196);ctx.moveTo(124,146);ctx.lineTo(170,146);ctx.moveTo(144,78);ctx.lineTo(144,54);ctx.stroke();
  ctx.textAlign='left';ctx.fillStyle='rgba(240,236,216,.74)';ctx.font='14px Georgia, serif';
  ['• 20 arrondissements','• La Seine traverse Paris','• Le collège: quartier latin','• Leçon 4 : les monuments'].forEach((line,i)=>ctx.fillText(line,300,102+i*27));
},{repeat:[1,1]});
surfaceMaps.globe=canvasTexture(256,128,(ctx,w,h)=>{
  ctx.fillStyle='#4e8fb0';ctx.fillRect(0,0,w,h);const r=seededRandom(59);ctx.fillStyle='#7fa26d';
  for(let i=0;i<24;i++){ctx.beginPath();ctx.ellipse(r()*w,r()*h,10+r()*26,6+r()*13,r()*Math.PI,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='rgba(245,241,225,.28)';ctx.lineWidth=1;
  for(let y=16;y<h;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  for(let x=16;x<w;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
},{repeat:[1,1]});
// Clone a base texture pair with its own repeat so world-scale tiling stays consistent
// across large surfaces while the generated canvas image is shared.
function retiledPair(pair,repeatX,repeatY){
  const cloneTexture=texture=>{const copy=texture.clone();copy.repeat.set(repeatX,repeatY);copy.needsUpdate=true;return copy;};
  return {map:cloneTexture(pair.map),normalMap:cloneTexture(pair.normalMap)};
}
const roofWorldMaps=retiledPair(surfaceMaps.roof,10,6);
const parquetAtriumMaps=retiledPair(surfaceMaps.parquet,20,13);
const parquetClassroomMaps=retiledPair(surfaceMaps.parquet,7,4);
const pavingWorldMaps=retiledPair(surfaceMaps.paving,5,5);
const woodDarkMaps=retiledPair(surfaceMaps.wood,2,1);
const plasterStoneMat=new THREE.MeshStandardMaterial({map:surfaceMaps.plaster.map,normalMap:surfaceMaps.plaster.normalMap,normalScale:new THREE.Vector2(.55,.55),color:'#fff6e8',roughness:.84});
const plasterTrimMat=new THREE.MeshStandardMaterial({color:'#f5ead7',normalMap:surfaceMaps.plaster.normalMap,normalScale:new THREE.Vector2(.18,.18),roughness:.68});
const roofTileMat=new THREE.MeshStandardMaterial({map:roofWorldMaps.map,normalMap:roofWorldMaps.normalMap,normalScale:new THREE.Vector2(.95,.95),color:'#fff4ea',roughness:.74});
const woodMaterial=new THREE.MeshStandardMaterial({map:surfaceMaps.wood.map,normalMap:surfaceMaps.wood.normalMap,normalScale:new THREE.Vector2(.45,.45),color:'#e2c19f',roughness:.68});
const woodDarkMaterial=new THREE.MeshStandardMaterial({map:woodDarkMaps.map,normalMap:woodDarkMaps.normalMap,normalScale:new THREE.Vector2(.5,.5),color:'#b48c6b',roughness:.72});
const parquetFloorMat=new THREE.MeshStandardMaterial({map:parquetAtriumMaps.map,normalMap:parquetAtriumMaps.normalMap,normalScale:new THREE.Vector2(.55,.55),color:'#f5e6d2',roughness:.58});
const classroomFloorMat=new THREE.MeshStandardMaterial({map:parquetClassroomMaps.map,normalMap:parquetClassroomMaps.normalMap,normalScale:new THREE.Vector2(.6,.6),color:'#f2dfc6',roughness:.62});
const pavingLightMat=new THREE.MeshStandardMaterial({map:pavingWorldMaps.map,normalMap:pavingWorldMaps.normalMap,normalScale:new THREE.Vector2(.6,.6),color:'#fff7ea',roughness:.9});
const pavingDarkMat=new THREE.MeshStandardMaterial({map:pavingWorldMaps.map,normalMap:pavingWorldMaps.normalMap,normalScale:new THREE.Vector2(.6,.6),color:'#eee2d0',roughness:.9});
const chalkboardMat=new THREE.MeshStandardMaterial({map:surfaceMaps.chalkboard,roughness:.94});
const globeMat=new THREE.MeshStandardMaterial({map:surfaceMaps.globe,roughness:.55,metalness:.05,emissive:'#2a4c5c',emissiveIntensity:.08});
// Animated environment hooks: clock hands, flags, classroom globe and pendant lamps.
const envAnimations=[];
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 14, 11);
const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 12);
const cylinderCache = new Map();
function box(parent,x,y,z,w,h,d,material,shadow=false) { const m=new THREE.Mesh(UNIT_BOX,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m; }
function sphere(parent,x,y,z,sx,sy,sz,material) { const m=new THREE.Mesh(UNIT_SPHERE,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m; }
function cylinder(parent,x,y,z,r1,r2,h,material,segments=12) { const key=`${r1}|${r2}|${h}|${segments}`;if(!cylinderCache.has(key))cylinderCache.set(key,new THREE.CylinderGeometry(r1,r2,h,segments));const m=new THREE.Mesh(cylinderCache.get(key),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m; }
const colliders=[];
function addCollider(minX,maxX,minY,maxY,minZ,maxZ,kind='prop'){colliders.push({minX,maxX,minY,maxY,minZ,maxZ,kind});}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,260), mat('#b8aa91')); ground.rotation.x=-Math.PI/2;ground.position.set(0,-.08,-25);ground.receiveShadow=true;world.add(ground);
// Courtyard paving uses two instanced meshes instead of hundreds of separate tiles.
const tileGeometry = new THREE.BoxGeometry(7.88, .025, 7.88);
const tileSets = [[], []];
for(let x=-70;x<=70;x+=8) for(let z=-68;z<=36;z+=8) tileSets[Math.abs(Math.round(x/8+z/8))%2].push([x,z]);
const tileDummy = new THREE.Object3D();
tileSets.forEach((positions,index)=>{
  const tiles=new THREE.InstancedMesh(tileGeometry,index?pavingDarkMat:pavingLightMat,positions.length);
  positions.forEach(([x,z],i)=>{tileDummy.position.set(x,-.035,z);tileDummy.rotation.set(0,0,0);tileDummy.updateMatrix();tiles.setMatrixAt(i,tileDummy.matrix);});
  tiles.instanceMatrix.needsUpdate=true;tiles.receiveShadow=true;world.add(tiles);
});
function makeLabelTexture(text,{color='#3f2a24',bg='#f7eedf',border='#b49b74',transparent=false}={}){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext('2d');
  if(!transparent){ctx.fillStyle=bg;ctx.fillRect(0,0,1024,256);ctx.strokeStyle=border;ctx.lineWidth=12;ctx.strokeRect(10,10,1004,236);}
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
  let size=108;ctx.font=`700 ${size}px Georgia, "Times New Roman", serif`;
  while(ctx.measureText(text).width>900&&size>26){size-=4;ctx.font=`700 ${size}px Georgia, "Times New Roman", serif`;}
  ctx.fillText(text,512,136);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return texture;
}
function labelPlane(parent,text,x,y,z,w,h,rotY=0,opts={}){
  const material=new THREE.MeshBasicMaterial({map:makeLabelTexture(text,opts),transparent:!!opts.transparent,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);mesh.position.set(x,y,z);mesh.rotation.y=rotY;parent.add(mesh);return mesh;
}
// --- Collège Françoise Dupont: walk-in courtyard facade and grand atrium ---
const schoolStone=plasterStoneMat, schoolTrim=plasterTrimMat, schoolRoof=roofTileMat, schoolGlass=mat('#8fb1bb',.28,{metalness:.15});
const school=box(world,-25.5,7,-60.25,19,14,21.5,schoolStone,true);
box(world,25.5,7,-60.25,19,14,21.5,schoolStone,true);
addCollider(-35,-16,0,14,-71,-49.5,'school');
addCollider(16,35,0,14,-71,-49.5,'school');
box(world,0,9.6,-49.78,32,8.8,.5,schoolStone,true);
addCollider(-16,-5,0,14,-50.08,-49.5,'school');
addCollider(5,16,0,14,-50.08,-49.5,'school');
// Back wall with a real walk-through doorway into Salle 13's classroom.
box(world,-3.875,7,-70.65,24.25,14,.7,schoolStone,true);
box(world,13.375,7,-70.65,5.25,14,.7,schoolStone,true);
box(world,9.5,8.575,-70.65,2.5,10.85,.7,schoolStone,true);
addCollider(-16,8.25,0,14,-71,-70.3,'school');
addCollider(10.75,16,0,14,-71,-70.3,'school');
addCollider(8.25,10.75,3.15,14,-71,-70.3,'school');
box(world,0,13.82,-60.25,32,.36,21.5,schoolRoof,true);
addCollider(-16,16,5.2,14,-70.3,-49.5,'school');
box(world,-25.5,14.25,-60.25,20.2,.5,22.6,schoolRoof,true);
box(world,25.5,14.25,-60.25,20.2,.5,22.6,schoolRoof,true);
box(world,0,14.18,-49.55,34,.42,1.5,schoolTrim,true);
box(world,0,14.35,-60.25,.5,.3,21.8,mat('#6d4c45'));
// Pilasters, arched entrance and steps
box(world,-5.25,2.7,-49.25,1.05,5.4,1.05,schoolTrim,true);box(world,5.25,2.7,-49.25,1.05,5.4,1.05,schoolTrim,true);
box(world,0,5.42,-49.3,11.6,.5,1.1,schoolTrim,true);
for(let i=0;i<3;i++){const h=.16+i*.16,z=-48.72-i*.32;box(world,0,h/2,z,11.4,h,.44,schoolTrim,true);addCollider(-5.7,5.7,0,h,z-.22,z+.22,'school-step');}
// Facade windows and sills on both wings and the upper hall
function schoolWindow(x,y,z,w=1.75,h=2.35,rotY=0){
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotY;world.add(g);
  box(g,0,0,0,w,h,.14,schoolTrim,false);box(g,0,0,.09,w-.28,h-.3,.06,schoolGlass,false);
  box(g,0,-h/2-.08,.14,w+.34,.14,.24,schoolTrim,true);box(g,0,h/2+.12,.08,w+.22,.22,.18,mat('#b7a58a'),false);
  box(g,0,0,.12,.07,h-.32,.05,schoolTrim,false);box(g,0,0,.12,w-.3,.06,.05,schoolTrim,false);
}
for(const baseX of [-25.5,25.5]){
  for(const y of [3.6,7.7,11.4]) for(const dx of [-6.4,-3.1,.2,3.5,6.4]) schoolWindow(baseX+dx,y,-49.42,1.85,y<4?2.5:2.1);
  // side elevation windows facing the streets
  for(const y of [4,8,11.6]) for(const dz of [-6.5,-2.5,1.5,5.5]) schoolWindow(baseX<0?-35.06:35.06,y,-60.25+dz,1.5,2,Math.PI/2);
}
for(const x of [-11.4,-7.6,7.6,11.4]) schoolWindow(x,10.1,-49.48,2.4,3.25);
labelPlane(world,'COLLÈGE FRANÇOISE DUPONT',0,6.55,-49.35,14.4,1.35,0,{bg:'#f6edd9',color:'#7a3f3c',border:'#b49a72'});
// Clock and crest above the entrance
const clockFace=cylinder(world,0,10.8,-49.43,1.05,1.05,.18,mat('#f7efdc',.55),28);clockFace.rotation.x=Math.PI/2;
const clockRim=cylinder(world,0,10.8,-49.5,1.25,1.25,.12,mat('#7d5145',.55),28);clockRim.rotation.x=Math.PI/2;
// Each hand hangs from its own hub pivot so it sweeps from the clock centre.
const clockHourPivot=new THREE.Group();clockHourPivot.position.set(0,10.8,-49.32);world.add(clockHourPivot);
const clockMinutePivot=new THREE.Group();clockMinutePivot.position.set(0,10.8,-49.3);world.add(clockMinutePivot);
box(clockHourPivot,0,.2,0,.095,.46,.05,mat('#3c2c2a'),false);
box(clockMinutePivot,0,.32,0,.06,.7,.045,mat('#3c2c2a'),false);
sphere(clockMinutePivot,0,0,0,.105,.105,.06,mat('#3c2c2a',.5)).castShadow=false;
envAnimations.push(now=>{const date=new Date();const minutes=date.getMinutes()+date.getSeconds()/60;const hours=(date.getHours()%12)+minutes/60;clockHourPivot.rotation.z=-hours/12*Math.PI*2;clockMinutePivot.rotation.z=-minutes/60*Math.PI*2;});
box(world,0,8.45,-49.4,2.6,1.75,.16,mat('#7d5145'),true);sphere(world,0,8.5,-49.24,.5,.5,.16,mat('#d9b56b',.35,{metalness:.5}));
// Tricolor flags flanking the facade
for(const x of [-13.6,13.6]){
  cylinder(world,x,5.4,-47.9,.055,.075,10.8,mat('#e9e1d2',.5),8);
  const flagCloth=new THREE.Group();flagCloth.position.set(x+.03,10.05,-47.9);world.add(flagCloth);
  for(let i=0;i<3;i++) box(flagCloth,.27+i*.54,0,0,.54,1.15,.04,mat(['#2f4d8a','#f6f1e6','#c63c4b'][i],.75),false);
  envAnimations.push((now,dt)=>{const t=now*.0022+x*.31;flagCloth.rotation.y=Math.sin(t)*.2;flagCloth.rotation.z=Math.sin(t*.73)*.045;});
}
// Interior atrium: parquet floor, carpet, lockers, classroom doors, trophy case and warm light
box(world,0,.02,-60.25,32,.05,21.5,parquetFloorMat,false);
box(world,0,.06,-59.5,3.8,.025,16.5,mat('#8d3e4b',.92),false);
for(const z of [-52.5,-65.5]) box(world,0,.075,z,8,.02,.22,mat('#d9b777',.6),false);
// Back wall classroom doors and plaque. Salle 12 is closed; Salle 13 opens into the classroom.
for(const x of [-9.5,9.5]){
  box(world,x,3.55,-70.15,2.6,.42,.16,schoolTrim,true);
  labelPlane(world,x=== -9.5?'SALLE 12':'SALLE 13',x,3.56,-70.05,2.1,.3,0,{bg:'#f3e7d2',color:'#5b3d33',border:'#ad8c60'});
  box(world,x,4.25,-70.24,2.5,.8,.08,mat('#ffd99a',.35,{emissive:'#ffbf6b',emissiveIntensity:.4}),false);
}
box(world,-9.5,1.6,-70.23,2.25,3.2,.2,woodDarkMaterial,true);
box(world,-9.5,1.62,-70.1,1.75,2.65,.12,woodMaterial,false);
sphere(world,-8.88,1.55,-69.98,.075,.075,.075,mat('#e6c374',.3,{metalness:.6}));
// Open doorway trim and a door leaf swung inward for Salle 13.
box(world,9.5,3.16,-70.15,2.85,.24,.28,schoolTrim,true);
box(world,8.14,1.57,-70.15,.22,3.12,.28,schoolTrim,true);
box(world,10.86,1.57,-70.15,.22,3.12,.28,schoolTrim,true);
const doorHinge=new THREE.Group();doorHinge.position.set(10.72,0,-70.28);doorHinge.rotation.y=-1.94;world.add(doorHinge);
box(doorHinge,-1.05,1.55,0,2.06,3.08,.1,woodDarkMaterial,true);
box(doorHinge,-1.05,1.68,-.07,1.7,2.5,.04,woodMaterial,false);
sphere(doorHinge,-.26,1.5,-.12,.07,.07,.07,mat('#e6c374',.3,{metalness:.6}));
labelPlane(world,'FRANÇOISE DUPONT • PARIS',0,8.9,-70.22,16,1.9,0,{bg:'#7d2f3d',color:'#f5e5c5',border:'#d4b06d'});

// --- Walk-in Salle 13 classroom behind the atrium ---
const classroom=new THREE.Group();classroom.position.set(9.5,0,-73.5);world.add(classroom);
{
  // Shell: parquet floor, plaster walls, timber wainscot, beamed ceiling.
  box(classroom,0,.015,0,11.2,.06,6.2,classroomFloorMat,false);
  box(classroom,0,4.42,0,11.4,.16,6.4,plasterTrimMat,false);
  box(classroom,-5.45,2.2,0,.22,4.4,6.3,plasterStoneMat,true);
  box(classroom,5.45,2.2,0,.22,4.4,6.3,plasterStoneMat,true);
  box(classroom,0,2.2,-3.05,11.1,4.4,.22,plasterStoneMat,true);
  box(classroom,-5.31,.78,0,.06,1.5,6.0,woodDarkMaterial,false);
  box(classroom,5.31,.78,0,.06,1.5,6.0,woodDarkMaterial,false);
  box(classroom,0,.78,-2.91,10.6,1.5,.06,woodDarkMaterial,false);
  box(classroom,-5.28,1.56,0,.1,.12,6.05,woodMaterial,false);
  box(classroom,5.28,1.56,0,.1,.12,6.05,woodMaterial,false);
  box(classroom,0,1.56,-2.86,10.6,.12,.1,woodMaterial,false);
  for(const z of [-2.1,-.7,.7,2.1]) box(classroom,0,4.25,z,11.0,.18,.22,woodDarkMaterial,false);
  // Sunlit trompe-l'oeil windows on the side walls keep the classroom bright and readable.
  for(const side of [-1,1]){
    for(const z of [-1.45,.95]){
      box(classroom,side*5.31,2.55,z,.08,1.55,1.55,schoolTrim,false);
      const pane=box(classroom,side*5.26,2.55,z,.04,1.28,1.28,mat('#d9ecf2',.24,{emissive:'#cfe4ee',emissiveIntensity:.4}),false);pane.castShadow=false;
      box(classroom,side*5.23,2.55,z,.03,.06,1.3,schoolTrim,false);
      box(classroom,side*5.23,2.55,z,.03,1.3,.06,schoolTrim,false);
    }
  }
  // Chalkboard with lesson map and chalk tray.
  box(classroom,-.35,2.42,-2.89,5.15,2.05,.12,woodDarkMaterial,true);
  const board=new THREE.Mesh(new THREE.PlaneGeometry(4.78,1.72),chalkboardMat);board.position.set(-.35,2.42,-2.82);classroom.add(board);
  box(classroom,-.35,1.37,-2.74,4.9,.09,.2,woodMaterial,false);
  for(const [cx,color] of [[-1.7,'#f7f1e3'],[-1.2,'#f0d06f'],[-.5,'#e58a8a']]) box(classroom,cx,1.43,-2.72,.16,.035,.035,mat(color,.8),false);
  // Teacher's desk, globe, pointer and class register.
  const teacherDesk=new THREE.Group();teacherDesk.position.set(-.35,0,-1.75);classroom.add(teacherDesk);
  box(teacherDesk,0,.82,0,2.5,.1,.92,woodMaterial,true);
  box(teacherDesk,0,.48,.25,2.28,.62,.32,woodDarkMaterial,false);
  for(const dx of [-1.08,1.08]) for(const dz of [-.34,.34]) box(teacherDesk,dx,.4,dz,.1,.8,.1,woodDarkMaterial,false);
  box(teacherDesk,-.66,.9,.05,.42,.04,.32,mat('#8d455f',.7),false);
  box(teacherDesk,0,.9,-.22,.65,.035,.16,mat('#f4ead7',.8),false);
  const globePivot=new THREE.Group();globePivot.position.set(.72,1.25,.02);classroom.add(globePivot);
  cylinder(globePivot,0,-.34,0,.16,.18,.05,mat('#b58a52',.4,{metalness:.35}),14);
  cylinder(globePivot,0,-.16,0,.035,.045,.34,mat('#b58a52',.4,{metalness:.35}),8);
  const globeBall=sphere(globePivot,0,.2,0,.27,.27,.27,globeMat);globeBall.castShadow=false;
  const globeCradle=new THREE.Mesh(new THREE.TorusGeometry(.3,.018,6,20),mat('#b58a52',.4,{metalness:.4}));globeCradle.position.y=.2;globeCradle.rotation.z=.35;globePivot.add(globeCradle);
  envAnimations.push((now,dt)=>{globeBall.rotation.y+=dt*.42;});
  // Eight student desks in two rows with a clear centre aisle to the doorway.
  const notebookColors=['#b34d5f','#3f6988','#4b8262','#b07a39'];
  for(const rowZ of [.45,1.9]){
    for(const x of [-3.7,-1.88,1.88,3.7]){
      const desk=new THREE.Group();desk.position.set(x,0,rowZ);classroom.add(desk);
      box(desk,0,.78,0,1.04,.065,.54,woodMaterial,true);
      box(desk,0,.62,0,.92,.12,.4,woodDarkMaterial,false);
      for(const dx of [-.43,.43]) for(const dz of [-.2,.2]) box(desk,dx,.38,dz,.055,.76,.055,mat('#4b3a31',.52,{metalness:.2}),false);
      const notebook=box(desk,-.12,.83,-.02,.38,.025,.27,mat(notebookColors[Math.floor(Math.abs(x*7+rowZ*3))%notebookColors.length],.72),false);notebook.rotation.y=.12;
      box(desk,.26,.82,.05,.2,.02,.03,mat('#e7c45d',.6),false);
      // Chair behind the desk facing the chalkboard.
      box(desk,0,.46,.62,.46,.06,.44,woodDarkMaterial,false);
      box(desk,0,.82,.83,.46,.62,.06,woodMaterial,false);
      for(const dx of [-.2,.2]) box(desk,dx,.22,.62,.045,.44,.045,mat('#4b3a31',.52,{metalness:.2}),false);
    }
  }
  // Bookcase along the back-left corner.
  const shelf=new THREE.Group();shelf.position.set(-4.72,0,-2.2);classroom.add(shelf);
  box(shelf,0,1.2,0,.46,2.4,1.9,woodDarkMaterial,true);
  for(let level=0;level<4;level++){
    box(shelf,.02,.34+level*.55,0,.42,.06,1.84,woodMaterial,false);
    const bookColors=['#8c4a4a','#3d5d80','#6a8c68','#c79c52','#755680','#bf7355'];
    for(let b=0;b<7;b++){
      const h=.26+((b+level)%3)*.07;
      box(shelf,.22,.37+level*.55+h/2,-.78+b*.25,.22,h,.14,mat(bookColors[(b+level)%bookColors.length],.78),false);
    }
  }
  // Bulletin board with pinned work on the right wall.
  box(classroom,5.3,2.15,.2,.06,1.25,2.9,mat('#b98a5a',.8),false);
  for(let i=0;i<6;i++) box(classroom,5.25,2.15+((i%2)-.5)*.42,.2+(i-2.5)*.4,.025,.34,.32,mat(['#f4ead7','#e8d7b9','#d7e4e8','#f6dfd2'][i%4],.86),false);
  // Pendant lamps with warm glowing bulbs and gentle sway.
  for(const [px,pz] of [[-2.4,.45],[2.4,.45]]){
    const pendant=new THREE.Group();pendant.position.set(px,4.3,pz);classroom.add(pendant);
    cylinder(pendant,0,-.38,0,.018,.018,.76,mat('#4a3f39',.5),6);
    cylinder(pendant,0,-.82,0,.12,.36,.22,mat('#d9b56b',.4,{metalness:.3}),16);
    const bulb=sphere(pendant,0,-.95,0,.12,.15,.12,mat('#ffe7bc',.28,{emissive:'#ffbf6f',emissiveIntensity:1.12}));bulb.castShadow=false;
    envAnimations.push((now,dt)=>{pendant.rotation.z=Math.sin(now*.0016+px)*.035;pendant.rotation.x=Math.cos(now*.0013+pz)*.022;});
  }
  const classroomLight=new THREE.PointLight('#ffd6a0',26,14,2);classroomLight.position.set(0,3.75,.2);classroom.add(classroomLight);
  // Collision shell around the classroom, leaving the Salle 13 doorway open.
  addCollider(3.8,4.2,0,14,-76.7,-70.3,'school');
  addCollider(14.8,15.2,0,14,-76.7,-70.3,'school');
  addCollider(3.8,15.2,0,14,-76.7,-76.35,'school');
  addCollider(3.8,15.2,4.3,14,-76.7,-70.3,'school');
  classroom.userData={type:'classroom',label:'Salle 13',desks:8,textured:true};
}
// Lockers along left wall
box(world,-15.72,1.45,-59.6,.48,2.65,14.8,mat('#6f8e9f',.55,{metalness:.2}),true);
for(let z=-66.1;z<=-53.1;z+=1.24){box(world,-15.45,1.45,z,.035,2.45,1.08,mat('#8aa7b5',.45,{metalness:.25}),false);box(world,-15.43,2.2,z-.3,.02,.08,.35,mat('#3d5060'),false);box(world,-15.43,1.25,z+.28,.04,.14,.08,mat('#d7b66f',.35,{metalness:.5}),false);}
// Trophy case and notice boards along right wall
box(world,15.7,1.35,-63.2,.55,2.3,4.8,mat('#6c4635',.65),true);box(world,15.38,1.52,-63.2,.05,1.95,4.2,mat('#bfd8dd',.18,{transparent:true,opacity:.42,metalness:.35}),false);
for(let i=0;i<3;i++){const z=-64.65+i*1.45;cylinder(world,15.15,1.08,z,.22,.3,.18,mat('#d6ad5b',.35,{metalness:.55}),12);sphere(world,15.15,1.34+i*.08,z,.16,.2,.16,mat(i===1?'#e7c66f':'#d39656',.3,{metalness:.5}));}
labelPlane(world,'TABLEAU D’HONNEUR',15.33,2.72,-63.2,3.9,.42,Math.PI/2,{bg:'#f4e6ca',color:'#653b32',border:'#b38b58'});
box(world,15.66,1.75,-56,.36,1.7,3.2,mat('#7b593f',.7),true);
labelPlane(world,'LA VILLE LUMIÈRE',15.45,2,-56,2.7,.55,Math.PI/2,{bg:'#f2e5cd',color:'#3e4d6b',border:'#b2946a'});
// Mezzanine gallery and warm pendants
for(const x of [-14.2,14.2]){
  box(world,x,5.05,-59.8,2.6,.22,19.2,mat('#b79e7e',.72),true);
  box(world,x+(x<0?1.25:-1.25),5.65,-59.8,.08,.9,19.2,mat('#5c4638',.6),false);
  for(let z=-68;z<=-51;z+=2.4) box(world,x+(x<0?1.25:-1.25),5.65,z,.1,1.05,.1,mat('#5c4638',.6),false);
}
for(const [x,z] of [[-8,-55],[8,-55],[-8,-65],[8,-65],[0,-60]]){
  cylinder(world,x,10.6,z,.035,.035,6.2,mat('#4a3f39',.5),6);
  const lamp=sphere(world,x,7.4,z,.42,.5,.42,mat('#ffe7bc',.28,{emissive:'#ffbf6f',emissiveIntensity:1.05}));
  cylinder(world,x,7.78,z,.16,.34,.22,mat('#6f5340',.55,{metalness:.25}),12);
  lamp.userData.flicker=Math.random()*6;
}
const schoolLight=new THREE.PointLight('#ffd39a',55,34,1.8);schoolLight.position.set(0,8.6,-60);scene.add(schoolLight);
// Exterior greenery and terrace lamps near the school
for(const x of [-43,43]){box(world,x,3,-42,1.25,6,1.25,mat('#879a9b'),true);sphere(world,x,6.6,-42,1.15,1.2,1.15,mat('#5f866c'));sphere(world,x-.6,5.8,-42,.75,.8,.75,mat('#6b9879'));}
for(const x of [-19,-11,11,19]){box(world,x,.32,-44,2.6,.64,1.1,mat('#9c8772',.85),true);for(let i=0;i<3;i++) sphere(world,x-.8+i*.8,.78,-44,.42,.36,.42,mat(['#d66f78','#e9c56b','#8fb27e'][i],.9));}
const BUILDING_COLORS=['#d9bda0','#c8aaa0','#d3c7b4','#bdaeb0','#e1c8a9','#d8c0a8','#c4b4a7','#e3cfb4'];
const ROOF_COLORS=['#75595b','#56677a','#86644e','#6d5a62'];
const windowGlassMat=mat('#86a7b1',.26,{metalness:.22}),windowTrimMat=mat('#f1e3cf',.72);
const buildingBatches=new Map(),buildingGlassMatrices=[],buildingTrimMatrices=[],buildingDummy=new THREE.Object3D();
function queueBuildingBox(material,px,py,pz,sx,sy,sz){
  buildingDummy.position.set(px,py,pz);buildingDummy.rotation.set(0,0,0);buildingDummy.scale.set(sx,sy,sz);buildingDummy.updateMatrix();
  let bucket=buildingBatches.get(material);if(!bucket){bucket=[];buildingBatches.set(material,bucket);}
  bucket.push(buildingDummy.matrix.clone());
}
function building(x,z,w,d,h,variant=0){
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  const b=(lx,ly,lz,sx,sy,sz,material)=>queueBuildingBox(material,x+lx,ly,z+lz,sx,sy,sz);
  const bodyColor=BUILDING_COLORS[variant%BUILDING_COLORS.length];
  const roofMat=mat(ROOF_COLORS[variant%ROOF_COLORS.length],.7);
  b(0,h/2,0,w,h,d,mat(bodyColor,.84));
  b(0,h+.14,0,w+.8,.28,d+.8,mat('#f0e4d1',.72));
  b(0,h+.52,0,w+.35,.48,d+.35,roofMat);
  // Mansard roof pieces and chimneys keep the Paris skyline readable from the rooftops.
  b(0,h+.95,0,w*.72,.42,d*.72,mat(ROOF_COLORS[variant%ROOF_COLORS.length],.68));
  for(const cx of [-w*.26,w*.26]){b(cx,h+1.35,d*.22,.62,1.15,.66,mat('#b58d73',.86));b(cx,h+1.98,d*.22,.72,.18,.76,mat('#7b6055',.8));}
  // Balcony rails on the courtyard-facing upper floors
  const frontSign=z<0?-1:1;
  for(let by=3.25;by<h-1;by+=6.4){
    b(0,by-.88,frontSign*(d/2+.36),w*.72,.11,.62,mat('#d9c7ab',.76));
    for(let bx=-w*.34;bx<=w*.34;bx+=1.8)b(bx,by-.56,frontSign*(d/2+.63),.07,.55,.07,mat('#4e4a4d',.55));
    b(0,by-.23,frontSign*(d/2+.63),w*.72,.07,.07,mat('#4e4a4d',.55));
  }
  // All facades across the whole city share two instanced window meshes.
  const push=(list,px,py,pz,rotY,sx,sy,sz)=>{buildingDummy.position.set(x+px,py,z+pz);buildingDummy.rotation.set(0,rotY,0);buildingDummy.scale.set(sx,sy,sz);buildingDummy.updateMatrix();list.push(buildingDummy.matrix.clone());};
  const rows=[];for(let y=3.35;y<h-1.15;y+=3.2)rows.push(y);
  const colsX=[];for(let wx=-w/2+1.7;wx<=w/2-1.7;wx+=2.55)colsX.push(wx);
  const colsZ=[];for(let wz=-d/2+1.7;wz<=d/2-1.7;wz+=2.55)colsZ.push(wz);
  for(const y of rows){
    for(const cx of colsX){
      for(const side of [1,-1]){
        const faceZ=side*(d/2+.035);
        push(buildingGlassMatrices,cx,y,faceZ,side>0?0:Math.PI,1.04,1.42,.08);
        push(buildingTrimMatrices,cx,y-.85,faceZ+side*.04,side>0?0:Math.PI,1.34,.13,.16);
        push(buildingTrimMatrices,cx,y+.86,faceZ+side*.02,side>0?0:Math.PI,1.22,.12,.11);
      }
    }
    for(const cz of colsZ){
      for(const side of [1,-1]){
        const faceX=side*(w/2+.035);
        push(buildingGlassMatrices,faceX,y,cz,side>0?Math.PI/2:-Math.PI/2,1.02,1.42,.08);
        push(buildingTrimMatrices,faceX+side*.04,y-.85,cz,side>0?Math.PI/2:-Math.PI/2,1.3,.13,.16);
      }
    }
  }
  addCollider(x-w/2,x+w/2,0,h+.76,z-d/2,z+d/2,'building');
  return g;
}
function finalizeBuildingBatches(){
  for(const [material,matrices] of buildingBatches){
    const mesh=new THREE.InstancedMesh(UNIT_BOX,material,matrices.length);
    matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();world.add(mesh);
  }
  buildingBatches.clear();
  const makeInstances=(matrices,material,castShadow)=>{
    if(!matrices.length)return;
    const mesh=new THREE.InstancedMesh(UNIT_BOX,material,matrices.length);
    matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=castShadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();world.add(mesh);
  };
  makeInstances(buildingGlassMatrices,windowGlassMat,false);
  makeInstances(buildingTrimMatrices,windowTrimMat,true);
  buildingGlassMatrices.length=0;buildingTrimMatrices.length=0;
}
for(let i=0;i<8;i++){if(i!==5&&i!==6)building(-62+i*18,-83,15,12,18+(i%3)*5,i);building(-65+i*19,46,16,12,19+(i%4)*4,i+2);}
// Parisian side avenues framing the school courtyard
for(let i=0;i<4;i++){building(-57,-44+i*22+(i%2)*2,14,15,17+(i%3)*4,i+1);building(57,-44+i*22+(i%2)*2,14,15,18+(i%3)*4,i+4);}
function bench(x,z){
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  box(g,0,.52,0,2.4,.14,.68,mat('#8b684f',.8),true);box(g,0,1.02,-.27,2.4,.7,.14,mat('#8b684f',.8),true);
  for(const dx of [-.85,.85]){box(g,dx,.28,0,.12,.56,.58,materials.dark,false);box(g,dx,.72,-.3,.12,.78,.13,materials.dark,false);}
  addCollider(x-1.22,x+1.22,0,1.38,z-.38,z+.38,'bench');
}
const grappleAnchors=[];
function lamp(x,z){
  cylinder(world,x,.12,z,.19,.24,.28,materials.dark,10);
  cylinder(world,x,2.35,z,.065,.085,4.5,materials.dark,10);
  sphere(world,x,4.68,z,.25,.3,.25,mat('#ffe5a7',.3,{emissive:'#ffbc68',emissiveIntensity:.75}));
  const halo=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial({color:'#ffcf8a',transparent:true,opacity:.13,depthWrite:false}));halo.position.set(x,4.68,z);halo.scale.setScalar(.85);world.add(halo);
  grappleAnchors.push(new THREE.Vector3(x,4.68,z));
}
[[-13,12],[13,12],[-26,0],[26,-4],[-24,32],[24,32],[-44,-24],[44,-24],[-44,20],[44,22],[-8,-28],[8,-28]].forEach(([x,z])=>bench(x,z));
[[-18,4],[18,4],[-29,-8],[29,5],[-40,-10],[40,10],[-47,-38],[47,-38],[-10,21],[10,21],[-21,-30],[21,-30]].forEach(([x,z])=>lamp(x,z));
function shop(x,z,color,label){
  const g=building(x,z,11,9,10,Math.floor(Math.abs(x))%5);
  const front=new THREE.Group();front.rotation.y=z>0?Math.PI:0;g.add(front);
  box(front,0,1.75,4.62,7.6,2.62,.28,mat(color,.7),true);
  box(front,-2.1,1.62,4.82,2.25,2.15,.12,mat('#b9d3d5',.2,{metalness:.25}),false);
  box(front,2.15,1.62,4.82,1.55,2.15,.16,mat('#6a4a36',.65),false);
  for(let i=0;i<5;i++)box(front,-4.3+i*2.15,3.27,5.02,2.15,.1,1.08,mat(i%2?'#f6eee0':color,.78),false);
  box(front,0,3.35,4.74,8.5,.3,.32,mat('#f3e5d0',.7),false);
  labelPlane(front,label,0,4.23,4.55,6.2,.86,0,{bg:'#f5ead6',color:'#4c3430',border:'#b3976d'});
}
shop(-35,-15,'#af5c52','BOULANGERIE');shop(36,-13,'#56736b','FLEURISTE');shop(-35,14,'#5b6989','LIBRAIRIE');shop(36,15,'#9b7955','CAFÉ');
finalizeBuildingBatches();
// Distant iron landmark: a layered Eiffel Tower silhouette with inward-curving legs.
{
  const tower=new THREE.Group();tower.position.set(62,0,-215);tower.scale.setScalar(1.75);world.add(tower);
  const iron=mat('#55667a',.62,{metalness:.25});
  const beam=(ax,ay,az,bx,by,bz,rTop,rBottom)=>{
    const from=new THREE.Vector3(ax,ay,az),to=new THREE.Vector3(bx,by,bz),dir=to.clone().sub(from),len=dir.length();
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,len,6),iron);
    mesh.position.copy(from).addScaledVector(dir,.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    tower.add(mesh);return mesh;
  };
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    beam(sx*11,0,sz*11,sx*5.6,10,sz*5.6,.62,1.12);
    beam(sx*5.6,10,sz*5.6,sx*2.8,21,sz*2.8,.34,.6);
    beam(sx*2.8,21,sz*2.8,sx*1.15,33,sz*1.15,.18,.34);
  }
  // Cross-bracing between the legs at two levels keeps the lattice silhouette readable.
  for(const y of [4.4,7.2]){
    const w=11+(5.6-11)*(y/10);
    for(const side of [-1,1]){
      box(tower,0,y,side*w,w*2,.14,.16,iron,false);
      box(tower,side*w,y,0,.16,.14,w*2,iron,false);
    }
  }
  for(const [y,w,h] of [[9.6,14,0.42],[10.35,12.8,0.34],[21.05,8.4,0.46],[21.45,7.4,0.2],[33.0,3.8,1.35],[34.05,2.7,0.7]]){
    box(tower,0,y,0,w,h,w,iron,false);
  }
  const spire=new THREE.Mesh(new THREE.CylinderGeometry(.06,.36,10,8),iron);spire.position.y=39.1;tower.add(spire);
  const beacon=sphere(tower,0,44.3,0,.14,.24,.14,mat('#fff0c7',.3,{emissive:'#ffbf6f',emissiveIntensity:.8}));beacon.castShadow=false;
  tower.traverse(child=>{if(child.isMesh)child.castShadow=false;});
}
const capsuleCache=new Map();
function capsuleGeometry(radius,length,segments=8){const key=`${radius}|${length}|${segments}`;if(!capsuleCache.has(key))capsuleCache.set(key,new THREE.CapsuleGeometry(radius,length,4,segments));return capsuleCache.get(key);}
const FEATURE={eyeWhite:mat('#f8f4ee',.42),iris:mat('#3c696b',.42),pupil:mat('#1e2028',.3),brow:mat('#3d2d29',.8),mouth:mat('#8f4d49',.65),blush:new THREE.MeshStandardMaterial({color:'#e39182',roughness:.85,transparent:true,opacity:.42}),shoe:mat('#242530',.62),belt:mat('#282631',.7),gold:mat('#e8c471',.32,{metalness:.55}),lips:mat('#b55d63',.55)};
const mouthGeometry=new THREE.TorusGeometry(.06,.012,4,12,Math.PI);
const EYE_STYLES=['bob','pigtails','short','curly','cap'];
function hashName(text){let h=0;for(let i=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))>>>0;return h;}
// --- Imported skeletal animation clips wired onto each articulated rig ---
// Track node names in animation-clips.js map to the procedural rig's joint groups.
const RIG_TRACK_TO_RIG={torso:'torsoGroup',head:'headGroup',armL:'armL',armR:'armR',elbowL:'elbowL',elbowR:'elbowR',legL:'legL',legR:'legR',kneeL:'kneeL',kneeR:'kneeR'};
const RIG_ANIM_NODE_KEYS=Object.values(RIG_TRACK_TO_RIG);
const RIG_BLEND_NEAREST=new THREE.Quaternion();
function captureRigPose(rig){
  for(let i=0;i<RIG_ANIM_NODE_KEYS.length;i++)rig.poseCache[i].copy(rig[RIG_ANIM_NODE_KEYS[i]].quaternion);
  rig.poseCacheTorsoY=rig.torsoGroup.position.y;
}
function restoreRigPoseCache(rig){
  for(let i=0;i<RIG_ANIM_NODE_KEYS.length;i++)rig[RIG_ANIM_NODE_KEYS[i]].quaternion.copy(rig.poseCache[i]);
  if(typeof rig.poseCacheTorsoY==='number')rig.torsoGroup.position.y=rig.poseCacheTorsoY;
}
function setupRigAnimation(rig){
  for(const [trackName,rigKey] of Object.entries(RIG_TRACK_TO_RIG))rig[rigKey].name=trackName;
  const mixer=new THREE.AnimationMixer(rig.visual);
  const actions={};const missing=[];let boundTracks=0,totalTracks=0;
  for(const clip of CHARACTER_CLIPS){
    const action=mixer.clipAction(clip);
    action.enabled=true;action.setLoop(THREE.LoopRepeat,Infinity);action.clampWhenFinished=false;action.setEffectiveWeight(0);
    actions[clip.name]=action;
    for(const track of clip.tracks){
      totalTracks++;
      const trackNode=track.name.split('.')[0];
      const binding=new THREE.PropertyBinding(rig.visual,track.name);
      if(binding.node&&binding.node===rig[RIG_TRACK_TO_RIG[trackNode]])boundTracks++;
      else missing.push(track.name);
    }
  }
  rig.mixer=mixer;rig.actions=actions;rig.clips=new Map(CHARACTER_CLIPS.map(clip=>[clip.name,clip]));
  rig.currentClip=null;rig.wasProcedural=false;
  rig.animationBinding={valid:missing.length===0,boundTracks,totalTracks,missing,root:'visual',nodes:Object.keys(RIG_TRACK_TO_RIG)};
  rig.animationStats={transitions:0,lastTransition:null};
  rig.sync={clip:'idle',groundSpeed:0,timeScale:1,referenceSpeed:0,strideSpeed:0,ratio:1};
  rig.poseCache=RIG_ANIM_NODE_KEYS.map(()=>new THREE.Quaternion());rig.poseCacheTorsoY=1;
  rig.blend={active:false,elapsed:0,duration:.15,snapshot:RIG_ANIM_NODE_KEYS.map(()=>new THREE.Quaternion()),torsoY:1};
  const idle=actions.idle;
  if(idle){idle.reset();idle.setEffectiveWeight(1);idle.timeScale=1;idle.play();rig.currentClip='idle';}
  mixer.update(0);captureRigPose(rig);
  return rig.animationBinding.valid;
}
function activateRigClip(rig,name,{timeScale=1,dt=0,fade=.18}={}){
  if(!rig||!rig.mixer)return null;
  const action=rig.actions&&rig.actions[name];if(!action)return null;
  const previous=rig.currentClip;
  if(previous!==name){
    if(rig.wasProcedural){rig.blend.elapsed=0;rig.blend.active=true;for(let i=0;i<RIG_ANIM_NODE_KEYS.length;i++)rig.blend.snapshot[i].copy(rig.poseCache[i]);rig.blend.torsoY=rig.poseCacheTorsoY;rig.wasProcedural=false;fade=0;}
    for(const [key,other] of Object.entries(rig.actions)){
      if(other===action||!other.isRunning())continue;
      if(key===previous&&fade>0)other.fadeOut(fade);else other.stop();
    }
    action.reset();action.enabled=true;action.setLoop(THREE.LoopRepeat,Infinity);action.timeScale=timeScale;
    action.setEffectiveWeight(1);
    if(fade>0)action.fadeIn(fade);
    action.play();
    rig.currentClip=name;
    rig.animationStats.transitions++;
    rig.animationStats.lastTransition={from:previous||null,to:name,at:Math.round(performance.now()),fade};
  }else{
    action.timeScale=timeScale;
    if(!action.isRunning()){action.reset();action.setEffectiveWeight(1);action.play();}
  }
  rig.mixer.update(dt);
  if(rig.blend.active){
    rig.blend.elapsed+=dt;
    const t=Math.min(1,rig.blend.elapsed/rig.blend.duration),k=t*t*(3-2*t);
    for(let i=0;i<RIG_ANIM_NODE_KEYS.length;i++){
      const node=rig[RIG_ANIM_NODE_KEYS[i]];
      RIG_BLEND_NEAREST.copy(node.quaternion);
      node.quaternion.slerpQuaternions(rig.blend.snapshot[i],RIG_BLEND_NEAREST,k);
    }
    rig.torsoGroup.position.y=THREE.MathUtils.lerp(rig.blend.torsoY,rig.torsoGroup.position.y,k);
    if(t>=1)rig.blend.active=false;
  }
  return action;
}
function stopRigClips(rig,fade=.1){
  if(!rig||!rig.mixer)return;
  if(rig.currentClip){
    for(const action of Object.values(rig.actions))if(action.isRunning())action.stop();
    rig.animationStats.transitions++;
    rig.animationStats.lastTransition={from:rig.currentClip,to:'procedural',at:Math.round(performance.now()),fade:0};
    rig.currentClip=null;
  }
  rig.wasProcedural=true;rig.blend.active=false;
  restoreRigPoseCache(rig);
}
function rigSyncStats(clip,speed,timeScale){
  const referenceSpeed=CLIP_REFERENCE_SPEEDS[clip]||0,strideSpeed=timeScale*referenceSpeed;
  return {clip,groundSpeed:+speed.toFixed(3),timeScale:+timeScale.toFixed(3),referenceSpeed,strideSpeed:+strideSpeed.toFixed(3),ratio:clip==='idle'?1:+(strideSpeed/Math.max(.001,speed)).toFixed(3)};
}
function person({name='Student',x=0,z=0,shirt='#354b70',hair='#34231f',scale=1,hero=false,accent='#f1d29f',style='auto',skin='#e8b99a',pants='#2e3448',dress=false,role='student',heroName=null}){
  const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);world.add(g);
  const visual=new THREE.Group();g.add(visual);
  const outfitMat=new THREE.MeshStandardMaterial({color:shirt,roughness:.72});
  const darkColor=new THREE.Color(shirt).multiplyScalar(.64);
  const outfitDark=mat(`#${darkColor.getHexString()}`,.8);
  const pantsMat=mat(pants,.86);
  const hairMat=new THREE.MeshStandardMaterial({color:hair,roughness:.86});
  const skinMat=new THREE.MeshStandardMaterial({color:skin,roughness:.64});
  const accentMat=new THREE.MeshStandardMaterial({color:accent,roughness:.34,metalness:.35,emissive:accent,emissiveIntensity:.18});
  const hairStyle=style==='auto'?EYE_STYLES[hashName(name+shirt)%EYE_STYLES.length]:style;
  // Torso, jacket details and hips
  const torsoGroup=new THREE.Group();torsoGroup.position.y=1;visual.add(torsoGroup);
  const torso=new THREE.Mesh(capsuleGeometry(.3,.38,10),outfitMat);torso.position.y=.4;torso.scale.set(1.06,1,.72);torso.castShadow=true;torso.receiveShadow=true;torsoGroup.add(torso);
  box(torsoGroup,0,.03,0,.56,.13,.36,FEATURE.belt,false);
  if(!dress){box(torsoGroup,0,.02,-.19,.16,.13,.04,FEATURE.gold,false);}
  else{const skirt=new THREE.Mesh(new THREE.CylinderGeometry(.29,.4,.36,14,1,true),outfitDark);skirt.position.y=.02;skirt.castShadow=true;torsoGroup.add(skirt);}
  const collar=box(torsoGroup,0,.77,-.2,.34,.12,.06,mat('#f4ead7',.7),false);collar.rotation.x=.12;
  // Neck and expressive head
  cylinder(torsoGroup,0,.9,0,.105,.11,.16,skinMat,10);
  const headGroup=new THREE.Group();headGroup.position.set(0,.95,0);torsoGroup.add(headGroup);
  const head=sphere(headGroup,0,.24,0,.285,.31,.275,skinMat);
  sphere(headGroup,0,.115,-.025,.235,.2,.245,skinMat); // jaw/chin volume
  for(const side of [-1,1]){
    const ear=sphere(headGroup,side*.275,.23,.01,.055,.08,.045,skinMat);
    const eye=sphere(headGroup,side*.095,.275,-.232,.058,.066,.034,FEATURE.eyeWhite);eye.castShadow=false;
    const iris=sphere(headGroup,side*.095,.273,-.259,.03,.035,.018,FEATURE.iris);iris.castShadow=false;
    const pupil=sphere(headGroup,side*.095,.273,-.272,.015,.019,.01,FEATURE.pupil);pupil.castShadow=false;
    const glint=sphere(headGroup,side*.086,.288,-.281,.007,.008,.005,FEATURE.eyeWhite);glint.castShadow=false;
    const brow=box(headGroup,side*.098,.368,-.238,.095,.024,.03,FEATURE.brow,false);brow.rotation.z=side*.12;
    const blush=sphere(headGroup,side*.155,.17,-.215,.058,.03,.022,FEATURE.blush);blush.castShadow=false;
  }
  const nose=sphere(headGroup,0,.195,-.274,.032,.045,.048,skinMat);nose.castShadow=false;
  const mouth=new THREE.Mesh(mouthGeometry,FEATURE.mouth);mouth.position.set(0,.115,-.247);mouth.rotation.z=Math.PI;mouth.scale.set(.95,.8,.4);headGroup.add(mouth);
  sphere(headGroup,0,.02,-.21,.05,.035,.04,skinMat);
  // Hair: layered cap with sculpted variant
  sphere(headGroup,0,.38,.02,.31,.255,.31,hairMat);
  sphere(headGroup,0,.27,.08,.295,.25,.255,hairMat);
  box(headGroup,.02,.475,-.145,.52,.15,.2,hairMat,false).rotation.z=-.06;
  for(const side of [-1,1]) sphere(headGroup,side*.125,.47,-.19,.145,.09,.11,hairMat);
  if(hairStyle==='pigtails'){
    for(const side of [-1,1]){
      sphere(headGroup,side*.33,.2,.015,.135,.21,.135,hairMat);
      sphere(headGroup,side*.29,.36,.02,.08,.08,.08,FEATURE.gold);
    }
  }else if(hairStyle==='bob'){
    for(const side of [-1,1]){sphere(headGroup,side*.25,.25,.03,.12,.27,.19,hairMat);sphere(headGroup,side*.18,.12,-.13,.13,.15,.09,hairMat);}
  }else if(hairStyle==='curly'){
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2;sphere(headGroup,Math.cos(a)*.25,.35+Math.sin(a*.7)*.15,.03+Math.sin(a)*.15,.14,.14,.14,hairMat);}
    sphere(headGroup,0,.54,.02,.25,.13,.22,hairMat);
  }else if(hairStyle==='cap'){
    const capMat=mat(shirt==='#598075'?'#b8524b':'#354b70',.8);
    sphere(headGroup,0,.48,.005,.315,.16,.31,capMat).scale.y=.17;
    const brim=box(headGroup,0,.43,-.29,.4,.055,.3,capMat,false);brim.rotation.x=-.08;
  }else{
    for(let i=0;i<3;i++)sphere(headGroup,-.16+i*.16,.5,-.08+i*.05,.13,.1,.16,hairMat);
  }
  // Hero masks and special identities
  if(heroName==='Ladybug'||name==='Ladybug'){
    const mask=sphere(headGroup,0,.285,-.225,.25,.075,.09,mat('#d9364e',.4));mask.castShadow=false;
    for(const [mx,my] of [[-.15,.3],[.15,.3],[0,.335],[-.2,.25],[.2,.25]]){const dot=sphere(headGroup,mx,my,-.297,.022,.022,.01,FEATURE.pupil);dot.castShadow=false;}
    for(const side of [-1,1]) sphere(headGroup,side*.33,.36,.015,.085,.06,.085,mat('#d9364e',.5));
  }
  if(heroName==='Cat Noir'||name==='Cat Noir'){
    const mask=sphere(headGroup,0,.288,-.227,.252,.075,.09,mat('#202532',.45));mask.castShadow=false;
    for(const side of [-1,1]){const ear=new THREE.Mesh(new THREE.ConeGeometry(.095,.22,4),mat('#202532',.6));ear.position.set(side*.185,.65,.02);ear.rotation.z=side*-.16;ear.castShadow=true;headGroup.add(ear);}
    sphere(torsoGroup,0,.78,-.215,.065,.07,.045,FEATURE.gold);
  }
  let playerHeroMask=null,playerHeroEars=null,playerMaskMat=null;
  if(role==='player'){
    playerHeroMask=new THREE.Group();playerHeroMask.visible=false;headGroup.add(playerHeroMask);
    playerMaskMat=new THREE.MeshStandardMaterial({color:'#d9364e',roughness:.42,emissive:'#d9364e',emissiveIntensity:.12});
    const mask=sphere(playerHeroMask,0,.285,-.228,.25,.075,.09,playerMaskMat);mask.castShadow=false;
    for(const [mx,my] of [[-.15,.3],[.15,.3],[0,.335],[-.2,.25],[.2,.25]]){const dot=sphere(playerHeroMask,mx,my,-.297,.022,.022,.01,FEATURE.pupil);dot.castShadow=false;}
    playerHeroEars=new THREE.Group();playerHeroEars.visible=false;headGroup.add(playerHeroEars);
    for(const side of [-1,1]){const ear=new THREE.Mesh(new THREE.ConeGeometry(.085,.2,4),mat('#202532',.6));ear.position.set(side*.185,.64,.02);ear.rotation.z=side*-.16;ear.castShadow=true;playerHeroEars.add(ear);}
  }
  // Arms with elbow pivots
  function makeArm(side){
    const shoulder=new THREE.Group();shoulder.position.set(side*.37,.73,0);shoulder.rotation.z=side*.07;torsoGroup.add(shoulder);
    const upper=new THREE.Mesh(capsuleGeometry(.085,.2,8),outfitMat);upper.position.y=-.17;upper.castShadow=true;shoulder.add(upper);
    const elbow=new THREE.Group();elbow.position.y=-.33;shoulder.add(elbow);
    const fore=new THREE.Mesh(capsuleGeometry(.073,.18,8),skinMat);fore.position.y=-.15;fore.castShadow=true;elbow.add(fore);
    const hand=sphere(elbow,0,-.325,0,.085,.1,.08,skinMat);
    return {shoulder,elbow,hand};
  }
  const armL=makeArm(-1),armR=makeArm(1);
  if(role==='reporter'){const phone=box(armR.elbow,0,-.33,-.08,.14,.22,.04,mat('#222735',.35,{metalness:.4}),false);phone.userData.isPhone=true;box(armR.elbow,0,-.33,-.105,.11,.17,.012,mat('#7fc9df',.25,{emissive:'#4da8c4',emissiveIntensity:.55}),false);}
  // Hips and articulated legs
  box(visual,0,.94,0,.52,.22,.32,pantsMat,true);
  function makeLeg(side){
    const hip=new THREE.Group();hip.position.set(side*.155,.95,0);visual.add(hip);
    const thigh=new THREE.Mesh(capsuleGeometry(.112,.24,8),pantsMat);thigh.position.y=-.23;thigh.castShadow=true;hip.add(thigh);
    const knee=new THREE.Group();knee.position.y=-.45;hip.add(knee);
    const shin=new THREE.Mesh(capsuleGeometry(.09,.23,8),pantsMat);shin.position.y=-.23;shin.castShadow=true;knee.add(shin);
    const shoe=box(knee,0,-.455,-.055,.23,.12,.36,FEATURE.shoe,true);
    return {hip,knee,shoe};
  }
  const legL=makeLeg(-1),legR=makeLeg(1);
  // Backpack for students and gold hero accents toggled after transformation
  if(role==='student'||role==='pedestrian'){const pack=box(visual,0,1.28,.29,.44,.56,.2,mat(role==='student'?'#6b5547':'#4a4d5e',.78),true);pack.rotation.x=.06;}
  const heroAccentGroup=new THREE.Group();heroAccentGroup.visible=!!hero;visual.add(heroAccentGroup);
  const emblem=new THREE.Mesh(new THREE.TorusGeometry(.105,.032,6,16),accentMat);emblem.position.set(0,1.48,-.235);heroAccentGroup.add(emblem);
  if(hero){
    for(let i=0;i<4;i++){const a=i/4*Math.PI*2;const dot=sphere(heroAccentGroup,Math.cos(a)*.23,1.48,Math.sin(a)*.23,.07,.07,.07,accentMat);dot.castShadow=false;}
    box(heroAccentGroup,0,1.07,0,.57,.08,.37,accentMat,false);
    if(heroName==='Cat Noir'||name==='Cat Noir'){
      for(let i=0;i<4;i++){const seg=new THREE.Mesh(capsuleGeometry(.048,.2,6),mat('#202532',.6));seg.position.set(Math.sin(i*.8)*.2,1.02-i*.14,.26+i*.13);seg.rotation.x=-.8+i*.25;seg.castShadow=true;visual.add(seg);}
    }
  }
  // Facial details and hair shade the face softly; the head shell casts the character shadow.
  headGroup.traverse(child=>{if(child.isMesh)child.castShadow=false;});
  const heading=Math.atan2(x,z);
  const rig={visual,torsoGroup,headGroup,armL:armL.shoulder,armR:armR.shoulder,elbowL:armL.elbow,elbowR:armR.elbow,legL:legL.hip,legR:legR.hip,kneeL:legL.knee,kneeR:legR.knee,outfitMat,outfitDark,hairMat,skinMat,accentMat,heroAccentGroup,playerHeroMask,playerHeroEars,playerMaskMat,baseScale:scale,blink:1+Math.random()*4,lookYaw:0,lookPitch:0,heading:Math.PI};
  setupRigAnimation(rig);
  g.userData={name,interactable:true,hero:!!hero,rig,home:{x,z},indoor:z<-50,role,style:hairStyle,state:'idle',stateTime:0,target:null,wait:1+Math.random()*3,wanderRadius:role==='pedestrian'?5.5:role==='reporter'?2.2:2.6,speed:role==='pedestrian'?1.35:role==='reporter'?1.5:1.65,phase:Math.random()*8,rescued:false,shelter:null,gesture:0,gestureTime:0,talkTime:0,personality:'Friendly',heading,vel:0};
  g.rotation.y=heading;
  return g;
}
let player=person({name:'You',x:0,z:13,shirt:'#263d65',hair:'#34231f',scale:1.04,role:'player',style:'short'});
player.rotation.y=Math.PI;
const classmates=[
  person({name:'Alya Césaire',x:6,z:10,shirt:'#a44963',hair:'#281e2a',style:'bob',dress:true,role:'reporter',skin:'#d8a47f'}),
  person({name:'Marinette Dupain-Cheng',x:-8,z:6,shirt:'#43557b',hair:'#30272c',style:'pigtails',dress:false,role:'student',skin:'#e8b99a'}),
  person({name:'Adrien Agreste',x:10,z:-1,shirt:'#b9ad84',hair:'#d8c194',style:'short',role:'student',skin:'#efc7a8'}),
  person({name:'Nino Lahiffe',x:-9,z:-5,shirt:'#598075',hair:'#302923',style:'cap',role:'student',skin:'#b9805e'}),
  person({name:'Classmate',x:15,z:-19,shirt:'#a06052',hair:'#49352c',scale:.94,style:'curly',role:'student',skin:'#c68f6e'}),
  person({name:'Classmate',x:-17,z:-18,shirt:'#66708f',hair:'#402b26',scale:.9,style:'bob',dress:true,role:'student',skin:'#d9a280'})
];
const pedestrians=[
  person({name:'Mme Laurent',x:-24,z:7,shirt:'#6c5f7a',hair:'#8f877b',style:'bob',scale:.96,role:'pedestrian',skin:'#e3b596'}),
  person({name:'Léo',x:12,z:6,shirt:'#4a7a90',hair:'#2f2622',style:'curly',scale:.92,role:'pedestrian',skin:'#c98f69'}),
  person({name:'Camille',x:-11,z:-62,shirt:'#8c6a8f',hair:'#4b2f2b',style:'pigtails',dress:true,scale:.92,role:'pedestrian',skin:'#dca982'})
];
const npcs=[...classmates,...pedestrians], interactables=[];

// --- Courtyard fountain, café terrace, trees and open-world discoveries ---
{
  const stoneMat=mat('#cbbca3',.8),stoneDark=mat('#a99a82',.86),waterMat=mat('#5e9ab0',.16,{metalness:.25,transparent:true,opacity:.86});
  const fountain=new THREE.Group();fountain.position.set(0,0,24);world.add(fountain);
  cylinder(fountain,0,.3,0,2.25,2.25,.6,stoneDark,22);
  cylinder(fountain,0,.63,0,2.4,2.4,.14,stoneMat,22);
  const basin=new THREE.Mesh(new THREE.CylinderGeometry(1.95,1.95,.1,22),waterMat);basin.position.y=.72;basin.receiveShadow=true;fountain.add(basin);
  cylinder(fountain,0,1.15,0,.36,.5,1.0,stoneMat,14);
  cylinder(fountain,0,1.72,0,1.0,.34,.2,stoneMat,18);
  cylinder(fountain,0,2.0,0,.16,.24,.6,stoneMat,10);
  sphere(fountain,0,2.35,0,.26,.36,.26,mat('#cdbf9f',.45,{metalness:.3}));
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const sp=sphere(fountain,Math.cos(a)*.5,1.9,Math.sin(a)*.5,.05,.05,.05,mat('#bfe4ef',.2,{emissive:'#8fd3ea',emissiveIntensity:.5}));sp.castShadow=false;}
  addCollider(-2.35,2.35,0,1.25,21.65,26.35,'fountain');
  // Café terrace on the east side of the courtyard
  const tableTops=[[25.5,14.5],[25.5,19.5],[33.2,23.8]];
  for(const [tx,tz] of tableTops){
    const table=new THREE.Group();table.position.set(tx,0,tz);world.add(table);
    cylinder(table,0,.78,0,.52,.52,.07,mat('#e7dcc8',.6),14);
    cylinder(table,0,.4,0,.06,.09,.76,materials.dark,8);
    cylinder(table,0,.05,0,.3,.34,.06,materials.dark,10);
    for(const [cx,cz] of [[.85,0],[-.85,0],[0,.85]]){
      cylinder(table,cx,.44,cz,.22,.24,.07,mat('#7a5a45',.7),10);
      for(const [bx,bz] of [[.18,0],[-.18,0]]){cylinder(table,cx+bx,.22,cz+bz,.03,.035,.44,materials.dark,6);}
    }
    cylinder(table,0,1.8,0,.035,.045,2.4,mat('#f1e6d2',.5),8);
    const canopy=new THREE.Mesh(new THREE.ConeGeometry(1.55,.55,12,1,true),mat(tx>30?'#d9b45c':'#b84d58',.72,{side:THREE.DoubleSide}));canopy.position.y=3.0;canopy.castShadow=true;table.add(canopy);
  }
  // Planter trees frame the promenade
  function courtyardTree(x,z,s=1){
    const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);world.add(g);
    cylinder(g,0,1.1,0,.34,.48,.24,mat('#a8947c',.85),10);
    cylinder(g,0,2.2,0,.19,.26,2.2,mat('#6f5847',.88),8);
    sphere(g,0,3.9,0,1.5,1.35,1.5,mat('#5f8c6b',.9));
    sphere(g,.9,3.35,.25,1.0,.9,1.0,mat('#6e9b77',.9));
    sphere(g,-.85,3.5,-.3,.95,.9,.95,mat('#56805f',.9));
    sphere(g,.1,4.65,-.1,.9,.8,.9,mat('#79a37f',.9));
    addCollider(x-.38,x+.38,0,2.2,z-.38,z+.38,'tree');
  }
  [[-43,-32],[-45,-4],[-44,22],[-27,37],[43,-32],[45,-4],[44,22],[27,37]].forEach(([x,z],i)=>courtyardTree(x,z,.92+(i%3)*.1));
}

const cityGroup=new THREE.Group();world.add(cityGroup);
const cityObjects=[];
const SECRET_SPOTS=[
  {id:'boulangerie',name:'Bakery Window Spark',x:-35,z:-8.0},
  {id:'fleuriste',name:'Flower Stall Spark',x:36,z:-5.9},
  {id:'librairie',name:'Bookshop Spark',x:-35,z:7.4},
  {id:'cafe',name:'Café Terrace Spark',x:36,z:8.2},
  {id:'west-garden',name:'West Garden Spark',x:-42,z:-40},
  {id:'east-walk',name:'East Promenade Spark',x:42,z:27},
  {id:'park-bench',name:'Park Bench Spark',x:-17,z:34},
  {id:'school-oak',name:'School Oak Spark',x:19,z:-36}
];
const PHOTO_SPOTS=[
  {id:'fountain',name:'Fountain Plaza',x:0,z:18.6},
  {id:'cafe-terrace',name:'Café Terrace',x:22.6,z:17.2},
  {id:'school-gates',name:'Collège Gates',x:-29,z:-38}
];
function updateCityActivitiesUI(){
  const secrets=profile.secrets?.length||0,photos=profile.photos?.length||0;
  const s=$('secrets-count'),p=$('photos-count');
  if(s)s.textContent=`${secrets} / ${SECRET_SPOTS.length}`;
  if(p)p.textContent=`${photos} / ${PHOTO_SPOTS.length}`;
}
function rebuildCityActivities(){
  for(const obj of cityObjects){cityGroup.remove(obj);disposeEffect(obj);}
  cityObjects.length=0;
  for(let i=interactables.length-1;i>=0;i--){const kind=interactables[i].userData.kind;if(kind==='secret'||kind==='photo')interactables.splice(i,1);}
  const collectedSecrets=profile.secrets||[],collectedPhotos=profile.photos||[];
  SECRET_SPOTS.forEach((spot,index)=>{
    if(collectedSecrets.includes(spot.id))return;
    const g=new THREE.Group();g.position.set(spot.x,0,spot.z);
    const color=index%2?'#f6c56c':'#f08da0';
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.62,.045,8,30),new THREE.MeshBasicMaterial({color:'#ffe1a8',transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;ring.position.y=.1;g.add(ring);
    const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.28),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.85,roughness:.25,metalness:.35}));orb.position.y=1.05;orb.castShadow=true;g.add(orb);
    const halo=new THREE.Mesh(new THREE.SphereGeometry(.5,12,9),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.y=1.05;g.add(halo);
    g.userData={name:spot.name,id:spot.id,kind:'secret',interactable:true,spotIndex:index,ring,orb,halo};
    cityGroup.add(g);cityObjects.push(g);interactables.push(g);
  });
  PHOTO_SPOTS.forEach((spot,index)=>{
    if(collectedPhotos.includes(spot.id))return;
    const g=new THREE.Group();g.position.set(spot.x,0,spot.z);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.7,.05,8,32),new THREE.MeshBasicMaterial({color:'#9ad7ea',transparent:true,opacity:.8}));ring.rotation.x=Math.PI/2;ring.position.y=.1;g.add(ring);
    const frame=new THREE.Mesh(new THREE.BoxGeometry(.72,.46,.1),new THREE.MeshStandardMaterial({color:'#f3e3c4',roughness:.5,metalness:.3}));frame.position.set(0,.72,0);frame.castShadow=true;g.add(frame);
    const lens=new THREE.Mesh(new THREE.BoxGeometry(.54,.3,.13),new THREE.MeshStandardMaterial({color:'#7bc3da',roughness:.2,emissive:'#4ea6c2',emissiveIntensity:.4}));lens.position.set(0,.72,0);g.add(lens);
    const knob=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.1,10),new THREE.MeshStandardMaterial({color:'#3e3b46',roughness:.4,metalness:.4}));knob.position.set(0,1.02,0);g.add(knob);
    g.userData={name:spot.name,id:spot.id,kind:'photo',interactable:true,spotIndex:index,ring};
    cityGroup.add(g);cityObjects.push(g);interactables.push(g);
  });
  updateCityActivitiesUI();
}
function collectCityObject(target){
  const data=target.userData;
  if(data.kind==='secret'){
    if(!profile.secrets)profile.secrets=[];
    if(!profile.secrets.includes(data.id))profile.secrets.push(data.id);
    showToast(`Paris secret found: ${data.name}`);storyMessage('A hidden spark of Paris joins your collection');
  }else{
    if(!profile.photos)profile.photos=[];
    if(!profile.photos.includes(data.id))profile.photos.push(data.id);
    showToast(`Postcard saved: ${data.name}`);storyMessage('A perfect snapshot of your first day');
  }
  const index=cityObjects.indexOf(target);if(index>=0)cityObjects.splice(index,1);
  const i2=interactables.indexOf(target);if(i2>=0)interactables.splice(i2,1);
  cityGroup.remove(target);disposeEffect(target);
  updateCityActivitiesUI();saveGame();
}
function updateCityObjects(now){
  for(const obj of cityObjects){
    const d=obj.userData;
    if(d.orb){d.orb.rotation.y+=.016;d.orb.position.y=1.05+Math.sin(now*.0024+d.spotIndex)*.13;d.orb.rotation.x=Math.sin(now*.0011+d.spotIndex)*.35;}
    if(d.halo)d.halo.scale.setScalar(1+Math.sin(now*.003+d.spotIndex)*.12);
    if(d.ring)d.ring.rotation.z+=(d.kind==='photo'?.004:.009);
  }
  for(const marker of markers){
    const orb=marker.children[1],ring=marker.children[0];
    if(orb){orb.rotation.y+=.02;orb.position.y=.75+Math.sin(now*.003)*.12;}
    if(ring)ring.rotation.z+=.01;
  }
}
// --- NPC behaviour: courtyard wandering, chats, gestures and storm shelter routes ---
const SHELTER_SPOTS=[[-8,-56],[8,-56],[-8,-64],[8,-64],[0,-59],[-4,-53],[4,-67]];
let shelterCursor=0;
function npcInsideCollider(x,z,pad=.45){
  // NPCs walk on the ground plane; ignore low steps and overhead ceilings/lintels.
  for(const c of colliders){if(c.maxY<.9||c.minY>1.5)continue;if(x>c.minX-pad&&x<c.maxX+pad&&z>c.minZ-pad&&z<c.maxZ+pad)return true;}
  return false;
}
function npcHomeBounds(npc){
  const ud=npc.userData;
  if(ud.indoor)return {minX:-14,maxX:14,minZ:-69.5,maxZ:-51.8};
  return {minX:-47,maxX:47,minZ:-45.5,maxZ:39};
}
// Steer an NPC toward a waypoint without entering solid colliders. Direct movement is
// tried first; if blocked, a side-steering angle is chosen and remembered so characters
// walk around benches, fountains and corners instead of dithering or clipping through.
function moveNPCToward(npc,tx,tz,step,bounds=null,pad=.34){
  const ud=npc.userData,pos=npc.position;
  const dx=tx-pos.x,dz=tz-pos.z,dist=Math.hypot(dx,dz);
  if(dist<1e-5||step<=0)return 0;
  const travel=Math.min(dist,step),base=Math.atan2(dx,dz),side=ud.avoidSide||1;
  const offsets=[0,.5*side,-.5*side,.95*side,-.95*side,1.45*side,-1.45*side,2.0*side,-2.0*side];
  for(const offset of offsets){
    const angle=base+offset,nx=pos.x+Math.sin(angle)*travel,nz=pos.z+Math.cos(angle)*travel;
    if(bounds&&(nx<bounds.minX||nx>bounds.maxX||nz<bounds.minZ||nz>bounds.maxZ))continue;
    if(npcInsideCollider(nx,nz,pad))continue;
    pos.x=nx;pos.z=nz;
    ud.stepDx=Math.sin(angle);ud.stepDz=Math.cos(angle);
    if(offset===0)ud.avoidSide=0;else if(!ud.avoidSide)ud.avoidSide=offset>0?1:-1;
    return travel;
  }
  return 0;
}
function moveNPCAndFace(npc,tx,tz,step,bounds,dt,pad=.34){
  const moved=moveNPCToward(npc,tx,tz,step,bounds,pad);
  if(moved>0){
    const ud=npc.userData;
    ud.vel=dt>1e-4?moved/dt:0;
    ud.heading=Math.atan2(ud.stepDx,ud.stepDz)+Math.PI;
  }
  return moved;
}
function pickWanderTarget(npc){
  const ud=npc.userData,bounds=npcHomeBounds(npc);
  for(let attempt=0;attempt<16;attempt++){
    const angle=Math.random()*Math.PI*2,radius=Math.random()*ud.wanderRadius;
    const tx=THREE.MathUtils.clamp(ud.home.x+Math.cos(angle)*radius,bounds.minX,bounds.maxX);
    const tz=THREE.MathUtils.clamp(ud.home.z+Math.sin(angle)*radius,bounds.minZ,bounds.maxZ);
    if(!npcInsideCollider(tx,tz,.6)&&Math.hypot(tx-player.position.x,tz-player.position.z)>1.1){ud.target={x:tx,z:tz};ud.state='wander';return;}
  }
  ud.target=null;ud.state='idle';ud.wait=1+Math.random()*2;
}
function routeToShelter(npc,goal){
  const p=npc.position,startIndoor=p.z<-50.2,goalIndoor=goal.z<-50;
  const route=[];
  if(!startIndoor&&goalIndoor)route.push({x:THREE.MathUtils.clamp(p.x*.18,-3.2,3.2),z:-45.4},{x:0,z:-49.8});
  else if(startIndoor&&!goalIndoor)route.push({x:0,z:-48.0});
  route.push({x:goal.x,z:goal.z});
  return route;
}
function assignShelter(npc){
  const ud=npc.userData;if(ud.shelter)return ud.shelter;
  const spot=SHELTER_SPOTS[(shelterCursor++)%SHELTER_SPOTS.length];
  const goal={x:spot[0]+(Math.random()-.5)*1.6,z:spot[1]+(Math.random()-.5)*1.2};
  ud.shelter=goal;ud.state='shelter';ud.route=routeToShelter(npc,goal);ud.target=null;ud.wait=0;
  return goal;
}
function sendNPCToShelter(npc){if(!npc||npc.userData.hero)return;npc.userData.rescued=true;npc.userData.talkTime=0;assignShelter(npc);}
function resetNPCs(){
  shelterCursor=0;
  for(const npc of npcs){
    const ud=npc.userData;
    npc.position.set(ud.home.x,0,ud.home.z);npc.rotation.y=ud.heading;
    ud.state='idle';ud.stateTime=0;ud.wait=.5+Math.random()*3.4;ud.target=null;ud.shelter=null;ud.route=null;ud.rescued=false;ud.talkTime=0;ud.gesture=0;ud.gestureTime=2.5+Math.random()*5;ud.gestureLeft=0;ud.vel=0;ud.avoidSide=0;ud.stepDx=0;ud.stepDz=0;
  }
}
function prepareStormNPCs(){
  shelterCursor=0;
  for(const npc of npcs){npc.userData.rescued=false;npc.userData.shelter=null;npc.userData.talkTime=0;assignShelter(npc);}
}
const HERO_PATROLS={
  'Ladybug':[[-5,-24],[-10,-17],[-15,-22],[-7,-30],[-1,-23]],
  'Cat Noir':[[4,-25],[10,-18],[15,-23],[6,-30],[0,-24]]
};
function updateHeroActor(hero,dt,now){
  const ud=hero.userData;ud.talkTime=Math.max(0,ud.talkTime-dt);
  const dxp=player.position.x-hero.position.x,dzp=player.position.z-hero.position.z,dp=Math.hypot(dxp,dzp);
  const focusPlayer=started&&dp<4.4&&Math.abs(player.position.y-hero.position.y)<3;
  ud.vel=0;
  if(ud.talkTime>0||focusPlayer){
    ud.heading=Math.atan2(dxp,dzp)+Math.PI;ud.pause=Math.max(ud.pause||0,.7);
  }else{
    ud.pause=Math.max(0,(ud.pause||0)-dt);
    if(ud.pause<=0&&ud.patrol){
      const wp=ud.patrol[ud.patrolIndex%ud.patrol.length];
      const dx=wp[0]-hero.position.x,dz=wp[1]-hero.position.z,dist=Math.hypot(dx,dz);
      if(dist<.55){ud.patrolIndex++;ud.pause=.9+Math.random()*1.6;}
      else{const sp=3.8;moveNPCAndFace(hero,wp[0],wp[1],sp*dt,null,dt,.28);}
    }
  }
  animateNPC(hero,dt,now);
}
function updateNPCs(dt,now){
  for(const npc of npcs){
    const ud=npc.userData,pos=npc.position;
    ud.talkTime=Math.max(0,ud.talkTime-dt);
    ud.vel=0;
    const dxp=player.position.x-pos.x,dzp=player.position.z-pos.z,dp=Math.hypot(dxp,dzp);
    const playerNear=started&&dp<3.9&&Math.abs(player.position.y-pos.y)<2.8;
    const sheltering=!!ud.shelter;
    if(sheltering){
      if(ud.talkTime>0){ud.heading=Math.atan2(dxp,dzp)+Math.PI;}
      else if(ud.route&&ud.route.length){
        const wp=ud.route[0],dx=wp.x-pos.x,dz=wp.z-pos.z,dist=Math.hypot(dx,dz);
        if(dist<.48){ud.route.shift();if(!ud.route.length){ud.state='sheltered';ud.avoidSide=0;}}
        else{const sp=4.1;moveNPCAndFace(npc,wp.x,wp.z,sp*dt,null,dt,.32);}
      }else{ud.state='sheltered';if(ud.talkTime<=0&&playerNear){ud.heading=lerpAngle(ud.heading,Math.atan2(dxp,dzp)+Math.PI,1-Math.exp(-5*dt));}}
    }else if(ud.talkTime>0){
      ud.heading=Math.atan2(dxp,dzp)+Math.PI;
    }else if(ud.state==='wander'&&ud.target){
      const dx=ud.target.x-pos.x,dz=ud.target.z-pos.z,dist=Math.hypot(dx,dz);
      if(dist<.14){ud.state='idle';ud.target=null;ud.wait=.8+Math.random()*3.4;ud.avoidSide=0;}
      else{
        const sp=ud.speed*(playerNear?.35:1);
        const moved=moveNPCAndFace(npc,ud.target.x,ud.target.z,sp*dt,npcHomeBounds(npc),dt,.34);
        if(moved<=0){ud.state='idle';ud.target=null;ud.wait=.4;ud.avoidSide=0;}
      }
    }else{
      ud.wait-=dt;
      if(playerNear)ud.heading=lerpAngle(ud.heading,Math.atan2(dxp,dzp)+Math.PI,1-Math.exp(-4*dt));
      if(ud.wait<=0){
        if(Math.random()<.74)pickWanderTarget(npc);
        else{ud.wait=1.2+Math.random()*3;ud.gestureLeft=1.3;ud.gestureTime=3+Math.random()*5;}
      }
    }
    ud.gestureTime-=dt;if(ud.gestureTime<=0){ud.gestureTime=4+Math.random()*6;if(!sheltering&&ud.talkTime<=0)ud.gestureLeft=1.2;}
    ud.gestureLeft=Math.max(0,ud.gestureLeft-dt);
    animateNPC(npc,dt,now);
  }
  for(const hero of heroActors)updateHeroActor(hero,dt,now);
}
function animateNPC(npc,dt,now){
  const ud=npc.userData,rig=ud.rig;if(!rig)return;
  const speed=ud.vel||0,moving=speed>.25,talking=ud.talkTime>0,hero=!!ud.hero;
  if(moving)ud.phase+=dt*(speed>3?11.5:speed*4.6);
  // Imported clips drive the walk/run/idle cycle; playback rate is locked to ground speed.
  const clip=moving?(speed>3.2?'run':'walk'):'idle';
  const timeScale=clip==='idle'?1:speed/CLIP_REFERENCE_SPEEDS[clip];
  activateRigClip(rig,clip,{timeScale,dt,fade:.2});
  rig.sync=rigSyncStats(clip,speed,timeScale);
  ud.animClip=clip;ud.animTimeScale=+timeScale.toFixed(3);
  // Layer talking gestures, reporter filming, waving and look-at on top of the clip pose.
  const dx=player.position.x-npc.position.x,dz=player.position.z-npc.position.z,dist=Math.hypot(dx,dz);
  const near=started&&dist<4.5&&Math.abs(player.position.y-npc.position.y)<2.8;
  const k=1-Math.exp(-10*dt);
  if(ud.role==='reporter'&&!talking){
    rig.armR.rotation.x=THREE.MathUtils.lerp(rig.armR.rotation.x,1.02+Math.sin(now*.002+ud.phase)*.06,k);
    rig.armR.rotation.z=THREE.MathUtils.lerp(rig.armR.rotation.z,.24,k);
    rig.elbowR.rotation.x=THREE.MathUtils.lerp(rig.elbowR.rotation.x,1.15,k);
  }
  if(talking||(ud.gestureLeft>0&&!moving)){
    if(ud.role==='reporter'&&talking){
      rig.armR.rotation.x=THREE.MathUtils.lerp(rig.armR.rotation.x,1.32+Math.sin(now*.005)*.12,k);
      rig.armR.rotation.z=THREE.MathUtils.lerp(rig.armR.rotation.z,.32,k);
      rig.elbowR.rotation.x=THREE.MathUtils.lerp(rig.elbowR.rotation.x,.7,k);
    }else{
      rig.armR.rotation.x=THREE.MathUtils.lerp(rig.armR.rotation.x,1.28+Math.sin(now*.006)*.26,k);
      rig.armR.rotation.z=THREE.MathUtils.lerp(rig.armR.rotation.z,.45,k);
      rig.elbowR.rotation.x=THREE.MathUtils.lerp(rig.elbowR.rotation.x,.72,k);
    }
  }
  if(ud.state==='sheltered'&&near&&!talking&&!moving){
    rig.armL.rotation.x=THREE.MathUtils.lerp(rig.armL.rotation.x,.55+Math.sin(now*.004)*.12,k);
    rig.armL.rotation.z=THREE.MathUtils.lerp(rig.armL.rotation.z,-.55,k);
    rig.elbowL.rotation.x=THREE.MathUtils.lerp(rig.elbowL.rotation.x,.55,k);
  }
  if(hero&&!moving&&!talking){
    rig.armL.rotation.z=THREE.MathUtils.lerp(rig.armL.rotation.z,-.18,k);
    rig.armR.rotation.z=THREE.MathUtils.lerp(rig.armR.rotation.z,.18,k);
    rig.elbowL.rotation.x=THREE.MathUtils.lerp(rig.elbowL.rotation.x,.35,k);
    rig.elbowR.rotation.x=THREE.MathUtils.lerp(rig.elbowR.rotation.x,.35,k);
  }
  if(near){
    const worldYaw=Math.atan2(dx,dz)+Math.PI;
    let delta=((worldYaw-npc.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
    const headY=THREE.MathUtils.clamp(delta,-.65,.65);
    rig.headGroup.rotation.y=THREE.MathUtils.lerp(rig.headGroup.rotation.y,headY,k);
  }
  if(talking){
    const tilt=Math.sin(now*.004+ud.home.z)*.045;
    rig.headGroup.rotation.z=THREE.MathUtils.lerp(rig.headGroup.rotation.z,tilt,k);
  }
  npc.rotation.y=lerpAngle(npc.rotation.y,ud.heading,1-Math.exp(-(moving?9:5)*dt));
  if(hero&&rig.accentMat)rig.accentMat.emissiveIntensity=.32+.16*Math.sin(now*.004+ud.home.x);
}

// Floating motes and cloud banks animate the Paris sky.
const moteMat=new THREE.MeshBasicMaterial({color:'#fff0c7',transparent:true,opacity:.72}),motes=[];
for(let i=0;i<45;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.055+Math.random()*.045,6,6),moteMat);m.position.set((Math.random()-.5)*95,1+Math.random()*15,(Math.random()-.5)*100);scene.add(m);m.userData={phase:Math.random()*8,speed:.25+Math.random()*.6};motes.push(m);}
const cloudMat=new THREE.MeshStandardMaterial({color:'#f8f2ea',roughness:1,transparent:true,opacity:.68}),clouds=[];
for(let i=0;i<8;i++){const c=new THREE.Group();c.position.set((Math.random()-.5)*130,34+Math.random()*9,-50-Math.random()*100);scene.add(c);for(let j=0;j<5;j++)sphere(c,(j-2)*2.5,Math.random()*1.1,Math.random()*1.2,3.4,1.1,2.2,cloudMat);c.userData={speed:.28+Math.random()*.35};clouds.push(c);}
const rainGeom=new THREE.BufferGeometry(),rainCount=700,rainPos=new Float32Array(rainCount*3);
for(let i=0;i<rainCount;i++){rainPos[i*3]=(Math.random()-.5)*120;rainPos[i*3+1]=Math.random()*55;rainPos[i*3+2]=(Math.random()-.5)*120;}rainGeom.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeom,new THREE.PointsMaterial({color:'#d9e8ff',size:.09,transparent:true,opacity:.68}));scene.add(rain);rain.visible=false;
const cameraTarget=new THREE.Vector3(0,1.35,13);let camYaw=0,camPitch=.24,dragging=false,lastX=0,lastY=0;let transformed=false,weatherActive=false,storyStep=0,progress=0,started=false,audioOn=false;const keys={};const joystick={x:0,y:0,active:false,pointerId:null};
// Camera rig: smooth third-person follow with collision pull-in, shoulder framing and a true first-person mode.
let cameraMode='third',cameraShake=0,cameraCurrentDistance=7.4,firstPersonYaw=0;
const CAMERA={distance:7.4,minDistance:3.2,maxDistance:12.5,shoulder:.42,baseFov:54,firstFov:68};
function rayHitsCollider(origin,dir,maxDist,collider,pad=.28){
  let tmin=0,tmax=maxDist;
  const axes=[['x','minX','maxX'],['y','minY','maxY'],['z','minZ','maxZ']];
  for(const [axis,minKey,maxKey] of axes){
    const o=origin[axis],d=dir[axis],min=collider[minKey]-pad,max=collider[maxKey]+pad;
    if(Math.abs(d)<1e-6){if(o<min||o>max)return null;}
    else{let t1=(min-o)/d,t2=(max-o)/d;if(t1>t2){const tmp=t1;t1=t2;t2=tmp;}tmin=Math.max(tmin,t1);tmax=Math.min(tmax,t2);if(tmin>tmax)return null;}
  }
  return tmin>=0&&tmin<=maxDist?tmin:null;
}
function cameraOcclusion(origin,dir,maxDist){
  let nearest=maxDist;
  for(const c of colliders){
    if(c.maxY-c.minY<1.8)continue;
    const hit=rayHitsCollider(origin,dir,nearest,c,c.kind==='school'||c.kind==='building'?.08:.22);
    if(hit!==null&&hit>0&&hit<nearest)nearest=hit;
  }
  return nearest;
}
function setCameraMode(mode,announce=true){
  cameraMode=mode==='first'?'first':'third';
  const rig=player.userData.rig;
  if(rig)rig.visual.visible=cameraMode!=='first';
  if(cameraMode==='first'){
    camPitch=THREE.MathUtils.clamp(camPitch,-.45,.45);camera.fov=CAMERA.firstFov;
    player.rotation.y=camYaw;firstPersonYaw=camYaw;
    cameraTarget.set(player.position.x,player.position.y+1.62*playerBaseScale,player.position.z);
  }else{
    camPitch=THREE.MathUtils.clamp(camPitch,.04,.55);camera.fov=CAMERA.baseFov;
    cameraCurrentDistance=Math.min(cameraCurrentDistance,CAMERA.distance);
    cameraTarget.set(player.position.x,player.position.y+1.35,player.position.z);
  }
  camera.updateProjectionMatrix();
  const label=$('camera-mode-label');if(label)label.textContent=cameraMode==='first'?'1ST':'3RD';
  $('camera-toggle')?.classList.toggle('active-view',cameraMode==='first');
  if(announce)showToast(cameraMode==='first'?'First-person view — press V to switch back':'Third-person view');
}
function toggleCameraMode(){setCameraMode(cameraMode==='first'?'third':'first');}
function cameraForward2D(){return new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));}
function cameraUpdate(dt){
  const now=performance.now();
  cameraShake=Math.max(0,cameraShake-dt*2.2);
  // Keep the shadow frustum centred on the action for crisp character shadows.
  sun.position.set(player.position.x-28,58,player.position.z+22);sun.target.position.set(player.position.x,0,player.position.z);sun.target.updateMatrixWorld();
  if(cameraMode==='first'){
    const zoomOut=camPitch;
    cameraTarget.lerp(new THREE.Vector3(player.position.x,player.position.y+(1.62+Math.max(0,zoomOut)*0)*playerBaseScale,player.position.z),1-Math.exp(-22*dt));
    const speed=Math.hypot(physics.velocity.x,physics.velocity.z);
    const bob=physics.onGround&&speed>.6?Math.sin(physics.animPhase*2)*Math.min(.035,speed*.004):0;
    const eye=new THREE.Vector3(cameraTarget.x,cameraTarget.y+bob,cameraTarget.z);
    const cosPitch=Math.cos(camPitch),dir=new THREE.Vector3(-Math.sin(camYaw)*cosPitch,-Math.sin(camPitch),-Math.cos(camYaw)*cosPitch);
    const shake=cameraShake*.06;
    camera.position.set(eye.x+Math.sin(now*.045)*shake,eye.y+Math.sin(now*.06)*shake,eye.z);
    camera.lookAt(eye.x+dir.x*10,eye.y+dir.y*10,eye.z+dir.z*10);
    camera.near=.08;camera.updateProjectionMatrix();
    return;
  }
  const heightOffset=1.38;
  const target=new THREE.Vector3(player.position.x,player.position.y+heightOffset,player.position.z);
  cameraTarget.lerp(target,1-Math.exp(-9*dt));
  const right=new THREE.Vector3(Math.cos(camYaw),0,-Math.sin(camYaw));
  const forward=cameraForward2D();
  const focus=new THREE.Vector3(cameraTarget.x,cameraTarget.y,cameraTarget.z).addScaledVector(right,CAMERA.shoulder*Math.min(1,cameraCurrentDistance/CAMERA.distance+.35));
  const dir=new THREE.Vector3(Math.sin(camYaw)*Math.cos(camPitch),Math.sin(camPitch),Math.cos(camYaw)*Math.cos(camPitch));
  const speed=Math.hypot(physics.velocity.x,physics.velocity.z);
  const desiredDistance=CAMERA.distance+(speed>7?Math.min(.7,speed*.05):0);
  const rayOrigin=new THREE.Vector3(cameraTarget.x,cameraTarget.y+.35,cameraTarget.z);
  const occlusion=cameraOcclusion(rayOrigin,dir,desiredDistance+.4);
  const allowed=Math.max(1.15,Math.min(desiredDistance,occlusion-.35));
  cameraCurrentDistance+=(allowed-cameraCurrentDistance)*(1-Math.exp(-(allowed<cameraCurrentDistance?30:5.5)*dt));
  // Keep the camera above the courtyard floor.
  const pos=focus.clone().addScaledVector(dir,cameraCurrentDistance);
  pos.y=Math.max(pos.y,.55);
  const shake=cameraShake*.09;
  camera.position.set(pos.x+Math.sin(now*.07)*shake,pos.y+Math.cos(now*.09)*shake,pos.z);
  camera.lookAt(focus.x+forward.x*.6,focus.y+.42+Math.sin(camPitch)*.5,focus.z+forward.z*.6);
  if(Math.abs(camera.fov-CAMERA.baseFov)>.01){camera.fov=CAMERA.baseFov;camera.updateProjectionMatrix();}
}
function rotateCamera(dx,dy){
  camYaw-=dx*(cameraMode==='first'?.0026:.004);
  if(cameraMode==='first')camPitch=THREE.MathUtils.clamp(camPitch+dy*.0028,-1.05,1.05);
  else camPitch=THREE.MathUtils.clamp(camPitch+dy*.003,-.22,.92);
}
function applyRendererQuality(){
  renderPixelRatio=Math.min(window.devicePixelRatio||1,pixelRatioCeiling);
  renderer.setPixelRatio(renderPixelRatio);
  renderer.setSize(innerWidth,innerHeight);
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyRendererQuality();}addEventListener('resize',resize);
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;dragging=true;lastX=e.clientX;lastY=e.clientY;try{canvas.setPointerCapture(e.pointerId);}catch(error){}});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);canvas.addEventListener('lostpointercapture',()=>dragging=false);canvas.addEventListener('pointermove',e=>{if(!dragging)return;rotateCamera(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;});
canvas.addEventListener('wheel',e=>{if(cameraMode!=='third')return;e.preventDefault();CAMERA.distance=THREE.MathUtils.clamp(CAMERA.distance+e.deltaY*.006,CAMERA.minDistance,CAMERA.maxDistance);},{passive:false});
canvas.addEventListener('dblclick',()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.().catch(()=>{});});
const PLAYER_RADIUS=.42,PLAYER_HEIGHT=2.45,STEP_HEIGHT=.5,playerBaseScale=1.04,WORLD_BOUNDS={minX:-78,maxX:78,minZ:-77.5,maxZ:56};
const physics={velocity:new THREE.Vector3(),vy:0,onGround:true,groundY:0,jumpsLeft:2,coyote:0,jumpBuffer:0,climb:null,wall:null,wallSlide:false,swing:null,staffTime:0,staffCooldown:0,landing:0,airTime:0,wallJumpLock:0,moveBlend:0,climbPhase:0,animPhase:0,flip:0,flipTime:0};
const traversalLineGeom=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
const traversalLine=new THREE.Line(traversalLineGeom,new THREE.LineBasicMaterial({color:'#ec3e54',transparent:true,opacity:.92}));
traversalLine.frustumCulled=false;traversalLine.visible=false;scene.add(traversalLine);
const anchorMarker=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshStandardMaterial({color:'#ffdf9b',emissive:'#ffb84d',emissiveIntensity:.9}));
anchorMarker.visible=false;scene.add(anchorMarker);
const staffMesh=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,1,8),new THREE.MeshStandardMaterial({color:'#1a1e2d',roughness:.35,metalness:.55,emissive:'#d7c34b',emissiveIntensity:.16}));
staffMesh.castShadow=true;staffMesh.visible=false;scene.add(staffMesh);
const heroAura=new THREE.Mesh(new THREE.RingGeometry(.46,.76,28),new THREE.MeshBasicMaterial({color:'#ffd27b',transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
heroAura.rotation.x=-Math.PI/2;heroAura.visible=false;scene.add(heroAura);

// Story progression and local browser save slot.
const saveKey='miraculous-new-hero-slot-1';
const episodeTitles=['Stormy Weather','The Bubbler','The Pharaoh','Lady WiFi','Timebreaker','Mr. Pigeon','The Evillustrator','Rogercop','The Mime','Horrificator','Dark Cupid','The Darkblade','The Puppeteer','The Gamer','Reflekta','Pixie Girl','Guitar Villain','Princess Fragrance','The Collector','Simon Says','Animan','Antibug','Kung Food','Le Dessinateur','Volpina','Origins'];
const miraculousPool=[
 {name:'Ladybug Miraculous',kwami:'Tikki',power:'Lucky Charm',color:'#d9364e',hero:'Ladybug',line:'A little luck and a brave heart can change everything.',tool:'yoyo'},
 {name:'Cat Miraculous',kwami:'Plagg',power:'Cataclysm',color:'#202532',hero:'Cat Noir',line:'Destruction is a power that must always be used wisely.',tool:'staff'},
 {name:'Fox Miraculous',kwami:'Trixx',power:'Mirage',color:'#e77b43',hero:'Vulpine',line:'A clever illusion can make space for the truth.'},
 {name:'Turtle Miraculous',kwami:'Wayzz',power:'Shell-ter',color:'#4c9d73',hero:'Carapace',line:'A steady heart can protect an entire team.'},
 {name:'Bee Miraculous',kwami:'Pollen',power:'Venom',color:'#e5bf45',hero:'Queen Bee',line:'Precision and courage can stop danger in its tracks.'},
 {name:'Mouse Miraculous',kwami:'Mullo',power:'Multitude',color:'#8c78bd',hero:'Mouseling',line:'Small steps can make a very big difference.'},
 {name:'Dragon Miraculous',kwami:'Longg',power:'Elemental Shift',color:'#d44d55',hero:'Tempest',line:'Adapt to the moment, and let your courage lead.'},
 {name:'Tiger Miraculous',kwami:'Roaar',power:'Clout',color:'#d58242',hero:'Tigress',line:'Your strength is greatest when guided by kindness.'}
];
function defaultProfile(){return {name:'Alex Morgan',personality:'Friendly',hair:'#34231f',outfit:'#263d65',miraculous:null,completed:0,met:[],rescued:0,secrets:[],photos:[]};}
let profile=defaultProfile();
let markers=[],nearby=null,abilityCooldown=0,saveTimer=0,heroActors=[];
function saveGame(){try{localStorage.setItem(saveKey,JSON.stringify({...profile,position:{x:+player.position.x.toFixed(2),y:+player.position.y.toFixed(2),z:+player.position.z.toFixed(2)},storyStep,progress,transformed}));}catch(e){console.warn('Save unavailable',e);}}
function loadGame(){try{const data=JSON.parse(localStorage.getItem(saveKey)||'null');if(data&&typeof data==='object'){profile={...defaultProfile(),...data,met:Array.isArray(data.met)?data.met:[],secrets:Array.isArray(data.secrets)?data.secrets:[],photos:Array.isArray(data.photos)?data.photos:[]};storyStep=data.storyStep||0;progress=data.progress||0;transformed=!!data.transformed;return true;}}catch(e){console.warn('Could not read save',e);}return false;}
function applyPlayerAppearance(){
  const rig=player.userData.rig;if(!rig)return;
  const m=profile.miraculous;
  const outfit=transformed&&m?m.color:profile.outfit||'#263d65';
  rig.outfitMat.color.set(outfit);
  rig.outfitDark.color.set(outfit).multiplyScalar(.62);
  rig.hairMat.color.set(profile.hair||'#34231f');
  rig.heroAccentGroup.visible=!!transformed;
  if(rig.playerHeroMask){rig.playerHeroMask.visible=!!transformed;if(rig.playerMaskMat&&m){rig.playerMaskMat.color.set(m.color);rig.playerMaskMat.emissive.set(m.color);}}
  if(rig.playerHeroEars)rig.playerHeroEars.visible=!!transformed&&m?.hero==='Cat Noir';
  rig.accentMat.color.set(m?.hero==='Cat Noir'?'#d7c34b':'#f1d29f');
  heroAura.material.color.set(m?.color||'#ffd27b');
}
function setStormVisuals(active){
  weatherActive=!!active;
  rain.visible=weatherActive;
  scene.background.set(weatherActive?'#71849a':'#a9c2d4');
  scene.fog.color.set(weatherActive?'#71849a':'#a9c2d4');
  scene.fog.density=weatherActive?.009:.0036;
  sun.intensity=weatherActive?1.5:2.75;ambient.intensity=weatherActive?1.15:1.5;
  cloudMat.opacity=weatherActive?.94:.68;
  $('weather-name').textContent=weatherActive?'STORM APPROACHING':'CLEAR SKIES';
}
function showToast(text){$('toast-text').textContent=String(text).toUpperCase();$('toast').classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>$('toast').classList.remove('show'),2300);}
function storyMessage(text){const el=$('story-toast');el.textContent=text;el.classList.add('show');clearTimeout(storyMessage.timer);storyMessage.timer=setTimeout(()=>el.classList.remove('show'),3200);}
function setObjective(title,copy,now=0,total=1){const ratio=total>0?Math.max(0,Math.min(1,now/total)):0;$('quest-title').textContent=title;$('quest-copy').textContent=copy;$('progress-label').textContent=`${now} / ${total}`;$('progress-fill').style.width=`${ratio*100}%`;$('mission-title').textContent=title;$('mission-copy').textContent=copy;$('mission-progress-label').textContent=`${now} / ${total}`;$('mission-progress-fill').style.width=`${ratio*100}%`;$('mission-status').textContent=storyStep>=5?'EPISODE COMPLETE':'ACTIVE OBJECTIVE';saveGame();}
function updateProfileUI(){ $('player-name').textContent=profile.name.toUpperCase();$('preview-caption').textContent=profile.name.toUpperCase();$('hero-status').textContent=transformed?`${profile.miraculous?.hero||'Hero'} • Ready to help`:'Just an ordinary day…';$('level').textContent=String(1+Math.floor(profile.completed/2)).padStart(2,'0'); }
function closeOverlays(){document.querySelectorAll('.overlay').forEach(el=>el.classList.add('hidden'));}
function openOverlay(id){$(id).classList.remove('hidden');}
function showDialogue(speaker,title,copy,button='CONTINUE'){ $('dialog-speaker').textContent=speaker.toUpperCase();$('dialog-title').textContent=title;$('dialog-copy').textContent=copy;$('dialog-next').innerHTML=`${button} <span>↗</span>`;openOverlay('dialog-overlay');}
function makeMarker(x,z,color='#f4cf90',name='Clue'){const g=new THREE.Group();g.position.set(x,.12,z);world.add(g);const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.055,8,36),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;g.add(ring);const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.27),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.75}));orb.position.y=.75;g.add(orb);g.userData={name,interactable:true,kind:'marker'};interactables.push(g);markers.push(g);return g;}
function addClueMarkers(){markers.forEach(m=>world.remove(m));markers=[];for(let i=interactables.length-1;i>=0;i--)if(interactables[i].userData.kind==='marker')interactables.splice(i,1);[[-13,1,'#eed298','Wind-bent notice'],[13,-4,'#eed298','Fallen branch'],[0,-17,'#eed298','Strange cloud']].forEach(([x,z,c,n])=>makeMarker(x,z,c,n));}
function removeMarker(marker){world.remove(marker);interactables.splice(interactables.indexOf(marker),1);markers.splice(markers.indexOf(marker),1);}
function startStorm(){setStormVisuals(true);prepareStormNPCs();storyMessage('A sudden storm rolls over Paris!');storyStep=3;profile.rescued=0;setObjective('Help classmates find shelter','Follow two classmates into the school and check in with them.',0,2);saveGame();showDialogue('Alya Césaire','That sky changed in seconds!','The courtyard is getting dangerous. Everyone is heading inside — follow them in and make sure no one is missing while the heroes handle the storm.','HELP OUT');}
function spawnHeroes(){if(heroActors.length)return;heroActors=[person({name:'Ladybug',x:-4,z:-24,shirt:'#d52f4b',hair:'#241d2a',scale:1.13,hero:true,accent:'#111522',heroName:'Ladybug',style:'pigtails',role:'hero'}),person({name:'Cat Noir',x:4,z:-25,shirt:'#202532',hair:'#171a24',scale:1.13,hero:true,accent:'#d7c34b',heroName:'Cat Noir',style:'short',role:'hero'})];heroActors.forEach((h,index)=>{h.rotation.y=Math.PI;h.userData.patrol=HERO_PATROLS[h.userData.name];h.userData.patrolIndex=index;h.userData.pause=.8;h.userData.heading=Math.PI;h.userData.indoor=false;h.userData.home={x:h.position.x,z:h.position.z};});storyMessage('Paris’s heroes have arrived!');}
function finishEpisode(){profile.completed=Math.max(profile.completed,1);storyStep=5;started=false;setStormVisuals(false);resetNPCs();setObjective('Stormy Weather complete','You helped your classmates reach safety. A mysterious keepsake is waiting at the school archive.',1,1);$('chapter-name').textContent='STORMY WEATHER • COMPLETE';saveGame();showDialogue('Episode complete','A city, a storm, and a new beginning.','You helped classmates reach safety and witnessed Paris’s heroes in action. A mysterious keepsake from the old school archive is waiting for you…','DISCOVER THE GLOW');}
function beginDiscovery(){if(!profile.miraculous){profile.miraculous=miraculousPool[Math.floor(Math.random()*miraculousPool.length)];saveGame();}const m=profile.miraculous;$('discovery-title').innerHTML=`The ${m.name.split(' ')[0]} <em>chose you.</em>`;$('discovery-copy').textContent=`A warm glow spills from the old keepsake. “${m.line}”`;$('miraculous-choice').innerHTML=`<span class="miraculous-badge" style="border-color:${m.color}">${m.name}</span><span class="miraculous-badge">KWAMI • ${m.kwami}</span><span class="miraculous-badge">POWER • ${m.power}</span>`;openOverlay('discovery-overlay');}
function prepareDiscovery(){closeOverlays();const m=profile.miraculous;$('transform-title').innerHTML=`Meet <em>${m.kwami}.</em>`;$('transform-copy').textContent=`Your ${m.name} is bound to ${m.kwami}. The special ability is ${m.power}. “${m.line}”`;openOverlay('transform-overlay');}
function transform(){
  if(!profile.miraculous){showToast('Your story has not revealed the Miraculous yet');return;}
  transformed=!transformed;
  const m=profile.miraculous;
  if(!transformed){endSwing(false);physics.staffTime=0;staffMesh.visible=false;heroAura.visible=false;}
  applyPlayerAppearance();
  if(transformed){
    spawnPowerRing(m.color,player.position,{y:.12,startRadius:.55,thickness:.08,duration:900,expand:3.4});
    setTimeout(()=>spawnPowerRing('#ffe1a0',player.position,{y:.28,startRadius:.3,thickness:.05,duration:800,expand:4.6}),110);
    cameraShake=Math.max(cameraShake,.45);
    storyMessage(`${m.kwami}: ${m.power}!`);
  }else storyMessage('Secret identity restored');
  updateProfileUI();
  showToast(transformed?`${m.hero} transformation complete`:'Returned to civilian form');
  closeOverlays();
  if(sceneReady)started=true;
  saveGame();
}
function disposeEffect(object){object.traverse(child=>{if(child.geometry)child.geometry.dispose();if(child.material){if(Array.isArray(child.material))child.material.forEach(material=>material.dispose());else child.material.dispose();}});}
function spawnPowerRing(color,pos,options={}){
  const {y=.18,startRadius=2.2,thickness=.09,duration=1400,expand=2.4}=options;
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(startRadius,thickness,8,42),material);
  ring.rotation.x=Math.PI/2;ring.position.set(pos.x,pos.y+y,pos.z);scene.add(ring);
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/duration);ring.scale.setScalar(1+t*expand);material.opacity=.9*(1-t);if(t<1)requestAnimationFrame(tick);else{scene.remove(ring);ring.geometry.dispose();material.dispose();}};
  requestAnimationFrame(tick);
}
function cloneCharacterForGhost(source){
  // Rig references make userData circular, so clone mesh hierarchy without it.
  const data=source.userData;source.userData={};
  let ghost=null;
  try{ghost=source.clone(true);}finally{source.userData=data;}
  return ghost;
}
function spawnGhosts(m,pos,{count=3,scale=1,radius=2.4,duration=4200,orbit=false}={}){
  const ghosts=[],materials=[];
  for(let i=0;i<count;i++){
    const ghost=cloneCharacterForGhost(player);
    ghost.traverse(child=>{
      if(!child.isMesh)return;
      child.castShadow=false;
      if(Array.isArray(child.material))return;
      const material=child.material.clone();material.transparent=true;material.opacity=.34;material.depthWrite=false;material.color.set(m.color);
      if(material.emissive){material.emissive.set(m.color);material.emissiveIntensity=.22;}
      child.material=material;materials.push(material);
    });
    const angle=(i/count)*Math.PI*2+player.rotation.y;
    ghost.position.set(pos.x+Math.cos(angle)*radius,pos.y,pos.z+Math.sin(angle)*radius);
    ghost.rotation.y=player.rotation.y+angle;
    ghost.scale.multiplyScalar(scale);
    scene.add(ghost);ghosts.push(ghost);
  }
  const start=performance.now();
  const tick=now=>{
    const t=Math.min(1,(now-start)/duration);
    ghosts.forEach((ghost,index)=>{
      ghost.visible=Math.sin(now*.009+index*1.8)>-.45;
      if(orbit){const angle=(index/count)*Math.PI*2+t*Math.PI*2;ghost.position.x=pos.x+Math.cos(angle)*radius;ghost.position.z=pos.z+Math.sin(angle)*radius;}
    });
    if(t<1)requestAnimationFrame(tick);
    else{ghosts.forEach(ghost=>scene.remove(ghost));materials.forEach(material=>material.dispose());}
  };
  requestAnimationFrame(tick);
}
function powerLuckyCharm(m,pos){
  const group=new THREE.Group();group.position.set(pos.x,pos.y+3,pos.z);
  const charmMaterial=new THREE.MeshStandardMaterial({color:m.color,roughness:.3,metalness:.15,emissive:m.color,emissiveIntensity:.4});
  const charm=new THREE.Mesh(new THREE.TorusKnotGeometry(.34,.12,44,8),charmMaterial);group.add(charm);
  const spotMaterial=new THREE.MeshBasicMaterial({color:'#151824'});
  for(let i=0;i<5;i++){const spot=new THREE.Mesh(new THREE.SphereGeometry(.085,8,6),spotMaterial);const angle=i/5*Math.PI*2;spot.position.set(Math.cos(angle)*.37,Math.sin(angle*1.7)*.2,Math.sin(angle)*.37);group.add(spot);}
  scene.add(group);
  spawnPowerRing('#f5cf76',pos,{y:.2,startRadius:.8,thickness:.06,duration:950,expand:3.2});
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/5000);charm.rotation.y+=.055;group.position.y=pos.y+3+Math.sin(now*.004)*.2;group.scale.setScalar(1-t*.18);if(t<1)requestAnimationFrame(tick);else{scene.remove(group);disposeEffect(group);}};
  requestAnimationFrame(tick);
}
function powerCataclysm(m,pos){
  spawnPowerRing('#151824',pos,{startRadius:.6,thickness:.14,duration:1100,expand:4});
  spawnPowerRing('#7de381',pos,{y:.25,startRadius:.35,thickness:.05,duration:900,expand:5});
  const material=new THREE.MeshBasicMaterial({color:'#11131f',transparent:true,opacity:.78,depthWrite:false});
  const core=new THREE.Mesh(new THREE.SphereGeometry(.6,16,12),material);core.position.set(pos.x,pos.y+1.2,pos.z);scene.add(core);
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/1100);core.scale.setScalar(1+t*2.6);material.opacity=.78*(1-t);if(t<1)requestAnimationFrame(tick);else{scene.remove(core);core.geometry.dispose();material.dispose();}};
  requestAnimationFrame(tick);
}
function powerShellter(m,pos){
  const material=new THREE.MeshStandardMaterial({color:'#5bd68b',emissive:'#2f9b5f',emissiveIntensity:.42,transparent:true,opacity:.22,roughness:.3,side:THREE.DoubleSide,depthWrite:false});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(2.7,20,12,0,Math.PI*2,0,Math.PI/2),material);dome.position.copy(pos);scene.add(dome);
  spawnPowerRing('#5bd68b',pos,{startRadius:2.7,thickness:.06,duration:900,expand:.45});
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/5500);dome.position.set(player.position.x,player.position.y,player.position.z);dome.rotation.y+=.005;material.opacity=.22*(1-Math.max(0,(t-.8)/.2));if(t<1)requestAnimationFrame(tick);else{scene.remove(dome);dome.geometry.dispose();material.dispose();}};
  requestAnimationFrame(tick);
}
function powerVenom(m,pos){
  const dir=new THREE.Vector3(-Math.sin(player.rotation.y),0,-Math.cos(player.rotation.y));
  const startPoint=new THREE.Vector3(pos.x,pos.y+1.4,pos.z),length=5.5;
  const end=startPoint.clone().addScaledVector(dir,length);
  const material=new THREE.MeshBasicMaterial({color:'#ffd84f',transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.08,.14,1,8),material);
  beam.position.copy(startPoint).add(end).multiplyScalar(.5);beam.scale.set(1,length,1);beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(startPoint).normalize());scene.add(beam);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.32,12,10),material);tip.position.copy(end);scene.add(tip);
  spawnPowerRing('#ffd84f',pos,{y:end.y-pos.y,startRadius:.35,thickness:.06,duration:850,expand:3.2});
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/900);material.opacity=.9*(1-t);beam.scale.x=beam.scale.z=1+t*1.6;tip.scale.setScalar(1+t*1.5);if(t<1)requestAnimationFrame(tick);else{scene.remove(beam);scene.remove(tip);beam.geometry.dispose();tip.geometry.dispose();material.dispose();}};
  requestAnimationFrame(tick);
}
function powerElemental(m,pos){
  const group=new THREE.Group();group.position.set(pos.x,pos.y+1.2,pos.z);scene.add(group);
  const colors=['#ff6a4a','#57b8ff','#f7f1df'],materials=[];
  colors.forEach((color,index)=>{const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending});const ring=new THREE.Mesh(new THREE.TorusGeometry(1.3+index*.35,.06,8,32),material);ring.rotation.x=Math.PI/2+index*.4;ring.position.y=(index-1)*.55;group.add(ring);materials.push(material);});
  spawnPowerRing(m.color,pos,{startRadius:1,thickness:.08,duration:1200,expand:3});
  const start=performance.now();
  const tick=now=>{const t=Math.min(1,(now-start)/3000);group.rotation.y+=.03;group.position.y=pos.y+1.2+t*1.2;group.children.forEach((ring,index)=>{ring.rotation.z+=.04*(index%2?1:-1);});materials.forEach(material=>material.opacity=.8*(1-t));if(t<1)requestAnimationFrame(tick);else{scene.remove(group);disposeEffect(group);}};
  requestAnimationFrame(tick);
}
function powerClout(m,pos){
  spawnPowerRing('#f29a4a',pos,{startRadius:.7,thickness:.14,duration:900,expand:4.8});
  setTimeout(()=>spawnPowerRing('#ffd08a',pos,{y:.35,startRadius:.5,thickness:.09,duration:900,expand:5.6}),130);
  setTimeout(()=>spawnPowerRing('#fff1d6',pos,{y:.1,startRadius:.4,thickness:.06,duration:800,expand:6}),260);
}
function useHeroTool(){
  if(!transformed||!profile.miraculous){showToast('Transform first to use hero powers');return;}
  if(profile.miraculous.kwami==='Tikki')toggleGrapple();
  else if(profile.miraculous.kwami==='Plagg')staffVault();
  else doAbility();
}
function doAbility(){
  if(!transformed||!profile.miraculous){showToast('Transform first to use your special ability');return;}
  if(abilityCooldown>0){showToast(`Ability recharging • ${Math.ceil(abilityCooldown)}s`);return;}
  const m=profile.miraculous;abilityCooldown=18;
  showToast(`${m.power} activated`);storyMessage(`${m.kwami}: ${m.power}!`);
  const pos=player.position.clone();
  if(m.kwami==='Tikki')powerLuckyCharm(m,pos);
  else if(m.kwami==='Plagg')powerCataclysm(m,pos);
  else if(m.kwami==='Trixx'){spawnGhosts(m,pos,{count:3,scale:1,radius:2.4,duration:4200});showToast('Mirage activated');}
  else if(m.kwami==='Wayzz')powerShellter(m,pos);
  else if(m.kwami==='Pollen')powerVenom(m,pos);
  else if(m.kwami==='Mullo'){spawnGhosts(m,pos,{count:4,scale:.42,radius:1.35,duration:4200,orbit:true});showToast('Multitude activated');}
  else if(m.kwami==='Longg')powerElemental(m,pos);
  else if(m.kwami==='Roaar')powerClout(m,pos);
  else spawnPowerRing(m.color,pos);
}
function resetHeroActors(){for(const hero of heroActors)world.remove(hero);heroActors=[];}
function createProfile(){
  profile=defaultProfile();
  profile.name=$('name-input').value.trim().slice(0,18)||'Alex Morgan';
  profile.personality=$('personality-input').value;
  profile.outfit=$('outfit-input').value;
  profile.hair=document.querySelector('.swatch.selected')?.dataset.color||'#34231f';
  transformed=false;
  player.position.set(0,0,13);player.rotation.y=Math.PI;
  resetMovementState();physics.onGround=true;
  resetNPCs();resetHeroActors();setStormVisuals(false);
  applyPlayerAppearance();
  camYaw=0;camPitch=.24;cameraCurrentDistance=CAMERA.distance;setCameraMode('third',false);cameraTarget.set(0,1.35,13);
  addClueMarkers();rebuildCityActivities();
  $('intro').classList.add('hidden');$('hud').classList.remove('hidden');closeOverlays();
  started=true;simulationActive=true;storyStep=0;progress=0;
  updateProfileUI();$('chapter-name').textContent='THE FIRST DAY';
  setObjective('Meet Alya near the school gates','Your first day at Françoise Dupont is underway. Find Alya and say hello.',0,1);
  showDialogue(profile.name,'Welcome to Françoise Dupont!','Alya waves from the courtyard. The sky is bright, but a strange breeze is picking up. Head over and introduce yourself.','LET’S GO');
  populateEpisodes();saveGame();
}
function resumeGame(){
  if(!loadGame()){showToast('No saved adventure yet — start a new story first');return;}
  $('intro').classList.add('hidden');$('hud').classList.remove('hidden');started=true;simulationActive=true;resetMovementState();
  const pos=profile.position||{x:0,y:0,z:13};
  player.position.set(THREE.MathUtils.clamp(Number(pos.x)||0,WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX),Math.max(0,Number(pos.y)||0),THREE.MathUtils.clamp(Number.isFinite(pos.z)?pos.z:13,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ));
  player.rotation.y=Math.PI;transformed=!!transformed&&!!profile.miraculous;
  physics.velocity.set(0,0,0);physics.vy=0;physics.onGround=true;
  applyPlayerAppearance();
  resetNPCs();resetHeroActors();
  const storm=storyStep===3||storyStep===4;setStormVisuals(storm);if(storm)prepareStormNPCs();
  camYaw=0;camPitch=.24;cameraCurrentDistance=CAMERA.distance;setCameraMode('third',false);cameraTarget.set(player.position.x,player.position.y+1.35,player.position.z);
  if(storyStep>=2&&storyStep<5)addClueMarkers();
  rebuildCityActivities();updateProfileUI();populateEpisodes();
  const objectives=[
    ['Meet Alya near the school gates','Find Alya and introduce yourself.',0,1],
    ['Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',profile.met.filter(n=>n!=='Alya Césaire').length,2],
    ['Investigate the strange weather','Find the three unusual signs around the courtyard.',progress,3],
    ['Help classmates find shelter','Follow two classmates into the school and check in with them.',profile.rescued,2],
    ['Watch the heroes protect Paris','Head toward Ladybug and Cat Noir near the school entrance.',1,1],
    ['The storm has passed','Your new adventure is waiting.',1,1]
  ];
  setObjective(...objectives[Math.min(storyStep,5)]);
  if(storyStep>=4)spawnHeroes();
  storyMessage('Adventure resumed');
  if(storyStep>=5&&!profile.miraculous){started=false;beginDiscovery();}
}
function populateEpisodes(){const list=$('episode-list');list.innerHTML='';episodeTitles.forEach((title,i)=>{const unlocked=i<=profile.completed;const tile=document.createElement('button');tile.className=`episode-tile ${i===0?'current':''} ${unlocked?'':'locked'}`;tile.innerHTML=`<b>${String(i+1).padStart(2,'0')} ${unlocked?'✦':'🔒'}</b><span>${title}</span>`;tile.disabled=!unlocked;tile.addEventListener('click',()=>{closeOverlays();if(i===0){showToast('Stormy Weather is ready to replay');}});list.appendChild(tile);});}
function closestTarget(){let best=null,bestDist=3.35;for(const obj of interactables){if(!obj.visible)continue;const d=player.position.distanceTo(obj.position);if(d<bestDist){best=obj;bestDist=d;}}for(const npc of npcs){const d=player.position.distanceTo(npc.position);if(d<bestDist){best=npc;bestDist=d;}}for(const hero of heroActors){const d=player.position.distanceTo(hero.position);if(d<bestDist){best=hero;bestDist=d;}}return best;}
function interact(){
  if(!started)return;
  const target=closestTarget();
  if(!target){showToast('Move closer to a classmate, clue or discovery');return;}
  if(target.userData.kind==='marker'){removeMarker(target);if(storyStep===2){progress++;setObjective('Investigate the strange weather','Find the three unusual signs around the courtyard.',progress,3);if(progress>=3)startStorm();}return;}
  if(target.userData.kind==='secret'||target.userData.kind==='photo'){collectCityObject(target);return;}
  if(target.userData.talkTime!==undefined)target.userData.talkTime=2.6;
  const name=target.userData.name;
 if(storyStep===0&&name==='Alya Césaire'){profile.met=['Alya Césaire'];storyStep=1;progress=0;setObjective('Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',0,2);showDialogue('Alya Césaire','A very strange breeze…','Welcome! I was just filming the clouds for the Ladyblog. They’re moving in the wrong direction. Maybe ask Marinette and Adrien if they noticed it too.','I’LL ASK AROUND');return;}
 if(storyStep===1&&['Marinette Dupain-Cheng','Adrien Agreste'].includes(name)){if(!profile.met.includes(name)){profile.met.push(name);progress=profile.met.filter(n=>n!=='Alya Césaire').length;setObjective('Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',progress,2);showDialogue(name,name==='Marinette Dupain-Cheng'?'Did you feel that gust?':'The clouds are gathering fast.','The air feels unusually cold. You should check the courtyard for signs of what is coming.','TAKE A LOOK');}if(profile.met.includes('Marinette Dupain-Cheng')&&profile.met.includes('Adrien Agreste')){storyStep=2;progress=0;addClueMarkers();setObjective('Investigate the strange weather','Look for three unusual signs around the courtyard.',0,3);storyMessage('New objective: investigate the courtyard');}return;}
 if(storyStep===3&&target!==player&&!target.userData.hero){
  if(!target.userData.rescued){
   target.userData.rescued=true;profile.rescued++;sendNPCToShelter(target);
   setObjective('Help classmates find shelter','Follow two classmates into the school and check in with them.',profile.rescued,2);
   showDialogue(name==='Classmate'?'Classmate':name,'Thanks for checking on us!','We’re safe inside. The heroes are dealing with the storm—everyone should stay clear of the gates.','KEEP GOING');
   if(profile.rescued>=2){storyStep=4;spawnHeroes();setObjective('Watch the heroes protect Paris','Head toward Ladybug and Cat Noir near the school entrance.',1,1);}
  }else showDialogue(name==='Classmate'?'Classmate':name,'We’re safe in here.','The atrium is holding up well. Ladybug and Cat Noir are just outside—you should see them in action!','OK');
  return;
 }
 if(storyStep===4&&['Ladybug','Cat Noir'].includes(name)){finishEpisode();return;}
 if(storyStep===5&&['Ladybug','Cat Noir'].includes(name)){showDialogue(name,'Paris is counting on you.','The storm is fading, and your Miraculous is awake now. Try transforming, then explore the city for secrets and postcard spots.','ON MY WAY');return;}
 if(transformed&&name==='Alya Césaire'){showDialogue('Alya Césaire','Ladyblog exclusive!','A new hero in Paris? My followers are going to love this. Keep an eye out for glowing city secrets—and smile for the camera!','STAY TUNED');return;}
 showDialogue(name,'A strange day at school','Everyone is keeping an eye on the sky.','OK');
}
function handleDialogNext(){closeOverlays();if(storyStep===5&&!profile.miraculous){beginDiscovery();return;}}
function approachValue(current,target,maxDelta){return current<target?Math.min(current+maxDelta,target):Math.max(current-maxDelta,target);}
function lerpAngle(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2))-Math.PI;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;}
function resolvePlayerRotation(dx,dz,dt){
  if(Math.hypot(dx,dz)<.01&&cameraMode!=='first')return;
  const target=cameraMode==='first'?camYaw:Math.atan2(dx,dz)+Math.PI;
  player.rotation.y=lerpAngle(player.rotation.y,target,1-Math.exp(-(cameraMode==='first'?18:14)*dt));
}
function readMoveInput(){
  const keyForward=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0);
  const keyRight=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  const forward=THREE.MathUtils.clamp(keyForward+(joystick.active?joystick.y:0),-1,1);
  const right=THREE.MathUtils.clamp(keyRight+(joystick.active?joystick.x:0),-1,1);
  const magnitude=Math.min(1,Math.hypot(forward,right));
  const inputDir=new THREE.Vector3();
  if(magnitude>.01){const f=new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));const r=new THREE.Vector3(Math.cos(camYaw),0,-Math.sin(camYaw));inputDir.addScaledVector(f,forward).addScaledVector(r,right).normalize();}
  // Keyboard move is a normal walk; SHIFT sprints. A full-tilt touch joystick also sprints.
  const usingKeyboard=keyForward!==0||keyRight!==0;
  const joystickTilt=joystick.active?Math.hypot(joystick.x,joystick.y):0;
  const sprint=!!(keys.shift||keys.touch_sprint||(!usingKeyboard&&joystickTilt>.86));
  return {forward,right,inputDir,magnitude,sprint};
}
function supportAt(x,z,maxHeight){
  let height=0,collider=null;
  for(const c of colliders){
    if(x>c.minX-PLAYER_RADIUS*.55&&x<c.maxX+PLAYER_RADIUS*.55&&z>c.minZ-PLAYER_RADIUS*.55&&z<c.maxZ+PLAYER_RADIUS*.55&&c.maxY<=maxHeight+.05&&c.maxY>height){height=c.maxY;collider=c;}
  }
  return {height,collider};
}
function findNearWall(maxDist=.72){
  const pos=player.position;let best=null;
  for(const c of colliders){
    if(pos.y>=c.maxY-.06||pos.y+PLAYER_HEIGHT<c.minY)continue;
    const nx=THREE.MathUtils.clamp(pos.x,c.minX,c.maxX),nz=THREE.MathUtils.clamp(pos.z,c.minZ,c.maxZ);
    let dx=pos.x-nx,dz=pos.z-nz,dist=Math.hypot(dx,dz);
    if(dist>maxDist)continue;
    if(dist<.0001){const dl=pos.x-c.minX,dr=c.maxX-pos.x,db=pos.z-c.minZ,df=c.maxZ-pos.z;const m=Math.min(dl,dr,db,df);if(m===dl){dx=-1;dz=0;}else if(m===dr){dx=1;dz=0;}else if(m===db){dx=0;dz=-1;}else{dx=0;dz=1;}}
    else{dx/=dist;dz/=dist;}
    const normal=new THREE.Vector3(dx,0,dz);
    if(!best||dist<best.dist)best={collider:c,normal,dist,nx,nz};
  }
  return best;
}
function moveHorizontalAxis(axis,amount){
  if(!amount)return false;
  const pos=player.position;let hit=false;
  pos[axis]+=amount;
  for(const c of colliders){
    if(pos.y>=c.maxY-.12||pos.y+PLAYER_HEIGHT<=c.minY+.05)continue;
    if(pos.x<=c.minX-PLAYER_RADIUS||pos.x>=c.maxX+PLAYER_RADIUS||pos.z<=c.minZ-PLAYER_RADIUS||pos.z>=c.maxZ+PLAYER_RADIUS)continue;
    if(axis==='x'){
      pos.x=amount>0?c.minX-PLAYER_RADIUS:c.maxX+PLAYER_RADIUS;
      physics.velocity.x=0;
      physics.wall={collider:c,normal:new THREE.Vector3(amount>0?-1:1,0,0)};
    }else{
      pos.z=amount>0?c.minZ-PLAYER_RADIUS:c.maxZ+PLAYER_RADIUS;
      physics.velocity.z=0;
      physics.wall={collider:c,normal:new THREE.Vector3(0,0,amount>0?-1:1)};
    }
    hit=true;
  }
  return hit;
}
function triggerLanding(impact){
  physics.landing=Math.min(.9,Math.max(.25,(impact-2.5)/10));
  cameraShake=Math.max(cameraShake,Math.min(.6,impact*.035));
  const ring=new THREE.Mesh(new THREE.RingGeometry(.32,.42,24),new THREE.MeshBasicMaterial({color:'#f8e7c8',transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.set(player.position.x,player.position.y+.03,player.position.z);scene.add(ring);
  if(transformed)ring.material.color.copy(heroAura.material.color);
  let elapsed=0;
  const tick=()=>{elapsed+=.045;ring.scale.setScalar(1+elapsed*4.2);ring.material.opacity=Math.max(0,.6-elapsed*1.3);if(elapsed<.48)requestAnimationFrame(tick);else{scene.remove(ring);ring.geometry.dispose();ring.material.dispose();}};
  tick();
}
function resetRigPose(rig){
  if(!rig)return;
  if(rig.mixer){
    rig.mixer.stopAllAction();
    for(const action of Object.values(rig.actions)){action.stop();action.enabled=true;action.setEffectiveWeight(0);action.timeScale=1;action.paused=false;}
    rig.mixer.setTime(0);
    rig.currentClip=null;rig.wasProcedural=false;rig.blend.active=false;
    rig.animationStats.lastTransition=null;rig.sync={clip:'idle',groundSpeed:0,timeScale:1,referenceSpeed:0,strideSpeed:0,ratio:1};
  }
  rig.armL.rotation.set(0,0,-.07);rig.armR.rotation.set(0,0,.07);
  rig.elbowL.rotation.set(0,0,0);rig.elbowR.rotation.set(0,0,0);
  rig.legL.rotation.set(0,0,0);rig.legR.rotation.set(0,0,0);
  rig.kneeL.rotation.set(0,0,0);rig.kneeR.rotation.set(0,0,0);
  rig.torsoGroup.rotation.set(0,0,0);rig.torsoGroup.position.y=1;
  rig.headGroup.rotation.set(0,0,0);
  rig.visual.position.set(0,0,0);rig.visual.rotation.set(0,0,0);rig.visual.scale.set(1,1,1);
  rig.visual.visible=cameraMode!=='first';
  rig.heroAccentGroup.visible=!!transformed;
  if(rig.mixer&&rig.actions.idle){
    const idle=rig.actions.idle;idle.reset();idle.enabled=true;idle.setEffectiveWeight(1);idle.timeScale=1;idle.play();
    rig.currentClip='idle';rig.mixer.update(0);captureRigPose(rig);
  }
}
function resetMovementState(){
  physics.velocity.set(0,0,0);physics.vy=0;physics.onGround=false;physics.groundY=0;physics.jumpsLeft=1;physics.coyote=0;physics.jumpBuffer=0;physics.climb=null;physics.wall=null;physics.wallSlide=false;physics.swing=null;physics.staffTime=0;physics.staffCooldown=0;physics.landing=0;physics.airTime=0;physics.wallJumpLock=0;physics.moveBlend=0;physics.climbPhase=0;physics.animPhase=0;physics.flip=0;physics.flipTime=0;
  traversalLine.visible=false;anchorMarker.visible=false;staffMesh.visible=false;heroAura.visible=false;
  player.scale.setScalar(playerBaseScale);
  resetRigPose(player.userData.rig);
}
function jump(){if(!started)return;physics.jumpBuffer=.14;}
function performGroundJump(doubleJump=false){
  if(doubleJump){
    physics.vy=transformed?9.3:8.9;physics.jumpsLeft=Math.max(0,physics.jumpsLeft-1);
    physics.flip=1;physics.flipTime=0;
    showToast(transformed?'Hero double jump':'Double jump');
  }
  else physics.vy=9.6;
  physics.onGround=false;physics.coyote=0;physics.airTime=0;physics.climb=null;physics.wallSlide=false;physics.landing=0;
}
function performWallJump(){
  const wall=physics.wall||physics.climb;if(!wall)return;
  const n=wall.normal;
  physics.velocity.x=n.x*8.2+physics.velocity.x*.15;
  physics.velocity.z=n.z*8.2+physics.velocity.z*.15;
  physics.vy=8.7;physics.onGround=false;physics.coyote=0;physics.climb=null;physics.wallSlide=false;physics.wallJumpLock=.16;physics.jumpsLeft=1;physics.airTime=0;
  resolvePlayerRotation(n.x,n.z,.2);
}
function mantle(collider,normal){
  const pos=player.position;
  pos.y=collider.maxY;
  pos.x=THREE.MathUtils.clamp(pos.x-normal.x*(PLAYER_RADIUS+.32),collider.minX+.15,collider.maxX-.15);
  pos.z=THREE.MathUtils.clamp(pos.z-normal.z*(PLAYER_RADIUS+.32),collider.minZ+.15,collider.maxZ-.15);
  physics.climb=null;physics.onGround=true;physics.groundY=collider.maxY;physics.vy=0;physics.velocity.set(0,0,0);physics.jumpsLeft=1;physics.wallSlide=false;physics.landing=.45;
  triggerLanding(4.5);
}
function updateClimbing(dt,forward,right){
  const climb=physics.climb;if(!climb)return false;
  const near=findNearWall(1.05);
  if(!near||near.collider!==climb.collider||!(keys.c||keys.touch_climb)){physics.climb=null;return false;}
  const tangent=new THREE.Vector3(-near.normal.z,0,near.normal.x);
  const camRight=new THREE.Vector3(Math.cos(camYaw),0,-Math.sin(camYaw));
  const lateral=camRight.dot(tangent)*right;
  player.position.addScaledVector(tangent,lateral*2.3*dt);
  let vertical=0;if(forward>0)vertical=3.1;else if(forward<0)vertical=-3.2;
  player.position.y=Math.max(0,player.position.y+vertical*dt);
  const after=findNearWall(1.1);
  if(!after||after.collider!==climb.collider){physics.climb=null;return false;}
  player.position.x=after.nx+after.normal.x*(PLAYER_RADIUS+.03);
  player.position.z=after.nz+after.normal.z*(PLAYER_RADIUS+.03);
  physics.climbPhase+=dt*(2.4+Math.abs(vertical)+Math.abs(lateral)*2);
  resolvePlayerRotation(-after.normal.x,-after.normal.z,dt);
  if(forward>0&&player.position.y+1.9>=after.collider.maxY){mantle(after.collider,after.normal);return true;}
  if(player.position.y<=0&&vertical<0){player.position.y=0;physics.climb=null;physics.onGround=true;physics.groundY=0;return true;}
  physics.velocity.set(0,0,0);physics.vy=0;physics.onGround=false;physics.airTime=0;
  return true;
}
function findGrappleAnchor(){
  const origin=new THREE.Vector3(player.position.x,player.position.y+1.4,player.position.z);
  const forward=cameraForward2D();let best=null,bestScore=Infinity;
  const candidates=[];
  for(const point of grappleAnchors)candidates.push(point);
  for(const c of colliders){candidates.push(new THREE.Vector3(c.minX,c.maxY,c.minZ),new THREE.Vector3(c.maxX,c.maxY,c.minZ),new THREE.Vector3(c.minX,c.maxY,c.maxZ),new THREE.Vector3(c.maxX,c.maxY,c.maxZ));}
  for(const point of candidates){
    const dx=point.x-origin.x,dz=point.z-origin.z,horiz=Math.hypot(dx,dz);
    if(horiz<2.5||horiz>36)continue;
    const dy=point.y-origin.y;
    if(dy<1||dy>20)continue;
    const dot=(dx*forward.x+dz*forward.z)/horiz;
    if(dot<0.12)continue;
    const dist=Math.hypot(horiz,dy);
    const score=dist*(1.45-dot)+Math.abs(dy-horiz*.45)*.6;
    if(score<bestScore){bestScore=score;best=point.clone();}
  }
  return best;
}
function endSwing(boost=false){
  if(!physics.swing)return;
  physics.swing=null;traversalLine.visible=false;anchorMarker.visible=false;
  if(boost){physics.vy+=3.6;physics.jumpsLeft=Math.max(physics.jumpsLeft,1);}
  physics.airTime=0;
}
function toggleGrapple(){
  if(!started)return;
  if(!transformed||!profile.miraculous||profile.miraculous.kwami!=='Tikki'){showToast(transformed?'The yo-yo belongs to the Ladybug Miraculous':'Transform first to use hero powers');return;}
  if(physics.swing){endSwing(false);return;}
  if(physics.climb)physics.climb=null;
  const anchor=findGrappleAnchor();
  if(!anchor){showToast('No swing anchor in range');return;}
  const hand=new THREE.Vector3(player.position.x,player.position.y+1.4,player.position.z);
  physics.swing={anchor,length:Math.max(2.8,Math.min(20,hand.distanceTo(anchor)))};
  physics.onGround=false;physics.coyote=0;physics.climb=null;physics.wallSlide=false;physics.landing=0;physics.jumpsLeft=1;
  const f=cameraForward2D();
  physics.velocity.x+=f.x*4.2;physics.velocity.z+=f.z*4.2;physics.vy=Math.max(physics.vy,4.2);
  resolvePlayerRotation(f.x,f.z,.2);
  traversalLine.visible=true;anchorMarker.visible=true;
  showToast('Yo-yo swing');
}
function updateSwing(dt,inputDir,sprint){
  const swing=physics.swing;if(!swing)return;
  const anchor=swing.anchor,pos=player.position;
  physics.vy-=22*dt;
  const pumping=inputDir.lengthSq()>.01;
  swing.length=Math.max(4.2,swing.length-(pumping?(sprint?5.2:3.6):1.1)*dt);
  const pump=(sprint?18:14)*dt;
  physics.velocity.x+=inputDir.x*pump;physics.velocity.z+=inputDir.z*pump;
  physics.velocity.x*=Math.pow(.997,dt*60);physics.velocity.z*=Math.pow(.997,dt*60);
  const prevY=pos.y;
  pos.x+=physics.velocity.x*dt;pos.y+=physics.vy*dt;pos.z+=physics.velocity.z*dt;
  const ox=pos.x-anchor.x,oy=pos.y+1.4-anchor.y,oz=pos.z-anchor.z;
  const len=Math.hypot(ox,oy,oz);
  if(len>swing.length){
    const scale=swing.length/len;
    pos.x=anchor.x+ox*scale;pos.y=anchor.y+oy*scale-1.4;pos.z=anchor.z+oz*scale;
    const nx=ox/len,ny=oy/len,nz=oz/len;
    const radial=physics.velocity.x*nx+physics.vy*ny+physics.velocity.z*nz;
    if(radial>0){physics.velocity.x-=radial*nx;physics.vy-=radial*ny;physics.velocity.z-=radial*nz;}
  }
  if(len<1.1){endSwing(false);return;}
  if(physics.vy<=0){
    let landY=null;
    for(const c of colliders){
      if(pos.x>c.minX-PLAYER_RADIUS*.55&&pos.x<c.maxX+PLAYER_RADIUS*.55&&pos.z>c.minZ-PLAYER_RADIUS*.55&&pos.z<c.maxZ+PLAYER_RADIUS*.55&&prevY>=c.maxY-.35&&pos.y<=c.maxY&&(landY===null||c.maxY>landY))landY=c.maxY;
    }
    if(pos.y<=0&&(landY===null||landY<0))landY=0;
    if(landY!==null){
      const impact=Math.max(4,Math.abs(physics.vy));endSwing(false);pos.y=landY;physics.vy=0;physics.onGround=true;physics.groundY=landY;physics.jumpsLeft=1;physics.wallSlide=false;physics.airTime=0;triggerLanding(impact);return;
    }
  }
  const speed=Math.hypot(physics.velocity.x,physics.velocity.z);if(speed>.4)resolvePlayerRotation(physics.velocity.x,physics.velocity.z,dt);
}
function staffVault(){
  if(!started||physics.staffCooldown>0)return;
  if(!transformed||!profile.miraculous||profile.miraculous.kwami!=='Plagg'){showToast(transformed?'The staff belongs to Cat Noir':'Transform first to use hero powers');return;}
  if(physics.swing)endSwing(false);
  if(physics.climb)physics.climb=null;
  const {inputDir}=readMoveInput();
  const dir=inputDir.lengthSq()>.01?inputDir.clone():cameraForward2D();
  resolvePlayerRotation(dir.x,dir.z,.25);
  const nearWall=physics.wall||findNearWall(.85);
  if(nearWall&&!physics.onGround){
    physics.velocity.x=nearWall.normal.x*9+dir.x*2.2;physics.velocity.z=nearWall.normal.z*9+dir.z*2.2;physics.vy=10.4;
  }else{
    const speed=Math.hypot(physics.velocity.x,physics.velocity.z);
    const boost=7.8+Math.min(speed,10.4)*.35;
    physics.velocity.x=dir.x*boost;physics.velocity.z=dir.z*boost;physics.vy=Math.max(physics.vy,9.8);
  }
  physics.onGround=false;physics.coyote=0;physics.jumpsLeft=Math.max(physics.jumpsLeft,1);physics.wallSlide=false;physics.staffTime=.48;physics.staffCooldown=.62;physics.airTime=0;
  cameraShake=Math.max(cameraShake,.32);
  showToast('Cat Noir staff vault');
}
function updateTraversalVisuals(){
  if(physics.swing){
    const hand=new THREE.Vector3(player.position.x,player.position.y+1.5,player.position.z);
    const attr=traversalLine.geometry.attributes.position;
    attr.setXYZ(0,hand.x,hand.y,hand.z);attr.setXYZ(1,physics.swing.anchor.x,physics.swing.anchor.y,physics.swing.anchor.z);attr.needsUpdate=true;
    traversalLine.visible=true;anchorMarker.visible=true;anchorMarker.position.copy(physics.swing.anchor);
  }else{traversalLine.visible=false;anchorMarker.visible=false;}
  if(physics.staffTime>0){
    const dir=new THREE.Vector3(-Math.sin(player.rotation.y),0,-Math.cos(player.rotation.y));
    const start=new THREE.Vector3(player.position.x,player.position.y+1.35,player.position.z);
    const end=start.clone().addScaledVector(dir,1.15);end.y=Math.max(0,player.position.y-1.1);
    const mid=start.clone().add(end).multiplyScalar(.5),len=start.distanceTo(end);
    staffMesh.position.copy(mid);staffMesh.scale.set(1,Math.max(.1,len),1);staffMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize());staffMesh.visible=true;
  }else staffMesh.visible=false;
}
function updatePlayerAnimation(dt,now){
  const rig=player.userData.rig;if(!rig)return;
  const speed=Math.hypot(physics.velocity.x,physics.velocity.z),moving=speed>.3,hero=transformed;
  const procedural=!!(physics.climb||physics.swing||physics.staffTime>0||!physics.onGround||physics.flip>0);
  if(procedural){
    // Traversal poses (climbing, swinging, vaulting, jumping and flipping) override the clip pose.
    stopRigClips(rig,.1);
    let armLx=.04,armRx=.04,armLz=-.09,armRz=.09,elbowL=.22,elbowR=.22;
    let legLx=0,legRx=0,kneeL=0,kneeR=0,torsoX=0,torsoY=1,headX=0,flipRot=0;
    if(physics.climb){
      const p=physics.climbPhase;
      legLx=Math.sin(p)*.55+.25;legRx=-Math.sin(p)*.55+.25;kneeL=-Math.max(0,Math.sin(p))*.9-.15;kneeR=-Math.max(0,-Math.sin(p))*.9-.15;
      armLx=2.25-Math.sin(p)*.55;armRx=2.25+Math.sin(p)*.55;elbowL=.45;elbowR=.45;torsoX=-.12;
    }else if(physics.swing){
      armLx=2.65;armRx=2.65;armLz=-.22;armRz=.22;elbowL=.25;elbowR=.25;
      legLx=-.35+Math.sin(now*.004)*.2;legRx=-.25-Math.sin(now*.004)*.2;kneeL=-.75;kneeR=-.65;torsoX=-.15;
    }else if(physics.staffTime>0){
      armLx=1.15;armRx=1.35;armLz=-.25;armRz=.25;elbowL=.35;elbowR=.25;
      legLx=.7;legRx=-.5;kneeL=-1.2;kneeR=-.85;torsoX=-.3;
    }else if(!physics.onGround){
      if(physics.vy>0){
        armLx=hero?1.1:2.1;armRx=hero?1.4:2.1;armLz=-.25;armRz=.25;elbowL=.35;elbowR=.35;
        legLx=-.45;legRx=.35;kneeL=-.65;kneeR=-.95;torsoX=hero?-.2:-.05;
      }else{
        armLx=.5;armRx=.55;armLz=-1.0;armRz=1.0;elbowL=.35;elbowR=.35;
        legLx=-.25;legRx=.2;kneeL=-.45;kneeR=-.55;torsoX=.06;
      }
      if(hero&&physics.wallSlide){torsoX=-.25;armLx=1.9;armRx=.4;legLx=-.2;legRx=.45;}
      if(physics.flip>0){
        physics.flipTime+=dt;
        const progress=Math.min(1,physics.flipTime/.62);
        flipRot=-progress*Math.PI*2;
        legLx=.9;legRx=.9;kneeL=-1.35;kneeR=-1.35;armLx=.9;armRx=.9;elbowL=1.2;elbowR=1.2;torsoX=-.4;
        if(progress>=1){physics.flip=0;physics.flipTime=0;flipRot=0;}
      }
    }
    const k=1-Math.exp(-16*dt),ks=1-Math.exp(-18*dt);
    rig.armL.rotation.x+=(armLx-rig.armL.rotation.x)*k;rig.armL.rotation.z+=(armLz-rig.armL.rotation.z)*k;
    rig.armR.rotation.x+=(armRx-rig.armR.rotation.x)*k;rig.armR.rotation.z+=(armRz-rig.armR.rotation.z)*k;
    rig.elbowL.rotation.x+=(elbowL-rig.elbowL.rotation.x)*k;rig.elbowR.rotation.x+=(elbowR-rig.elbowR.rotation.x)*k;
    rig.legL.rotation.x+=(legLx-rig.legL.rotation.x)*ks;rig.legR.rotation.x+=(legRx-rig.legR.rotation.x)*ks;
    rig.kneeL.rotation.x+=(kneeL-rig.kneeL.rotation.x)*ks;rig.kneeR.rotation.x+=(kneeR-rig.kneeR.rotation.x)*ks;
    rig.torsoGroup.rotation.x+=(torsoX-rig.torsoGroup.rotation.x)*k;rig.torsoGroup.position.y+=(torsoY-rig.torsoGroup.position.y)*k;
    rig.headGroup.rotation.x+=(headX-rig.headGroup.rotation.x)*k;
    const headDelta=((camYaw-player.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
    const targetHeadY=cameraMode==='third'?THREE.MathUtils.clamp(headDelta,-.35,.35)*.5:0;
    rig.headGroup.rotation.y+=(targetHeadY-rig.headGroup.rotation.y)*(1-Math.exp(-7*dt));
    if(physics.flip>0)rig.visual.rotation.x=flipRot;
    else if(Math.abs(rig.visual.rotation.x)>.001)rig.visual.rotation.x=lerpAngle(rig.visual.rotation.x,0,1-Math.exp(-14*dt));
    else rig.visual.rotation.x=0;
    rig.sync={clip:'procedural',groundSpeed:+speed.toFixed(3),timeScale:0,referenceSpeed:0,strideSpeed:0,ratio:1};
    captureRigPose(rig);
  }else{
    // Grounded locomotion: imported idle / walk / run clips with speed-locked playback.
    const clip=!moving?'idle':(speed>7.2?'run':'walk');
    const timeScale=clip==='idle'?1:speed/CLIP_REFERENCE_SPEEDS[clip];
    activateRigClip(rig,clip,{timeScale,dt,fade:.18});
    rig.sync=rigSyncStats(clip,speed,timeScale);
    const headDelta=((camYaw-player.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
    const targetHeadY=cameraMode==='third'?THREE.MathUtils.clamp(headDelta,-.35,.35)*.5:0;
    rig.headGroup.rotation.y+=targetHeadY*.8;
    if(Math.abs(rig.visual.rotation.x)>.001)rig.visual.rotation.x=lerpAngle(rig.visual.rotation.x,0,1-Math.exp(-14*dt));
    else rig.visual.rotation.x=0;
    captureRigPose(rig);
  }
  const squash=physics.landing;
  player.scale.set(playerBaseScale*(1+squash*.09),playerBaseScale*(1+squash*.17),playerBaseScale*(1+squash*.09));
  if(hero){
    heroAura.visible=true;heroAura.position.set(player.position.x,player.position.y+.04,player.position.z);
    heroAura.scale.setScalar(1+Math.sin(now*.005)*.07);heroAura.material.opacity=.2+.09*Math.sin(now*.004);
    rig.accentMat.emissiveIntensity=.42+.2*Math.sin(now*.005);
  }else{heroAura.visible=false;rig.accentMat.emissiveIntensity=.18;}
}
function updatePlayerMovement(dt,now){
  physics.jumpBuffer=Math.max(0,physics.jumpBuffer-dt);
  physics.coyote=Math.max(0,physics.coyote-dt);
  physics.staffCooldown=Math.max(0,physics.staffCooldown-dt);
  physics.wallJumpLock=Math.max(0,physics.wallJumpLock-dt);
  physics.landing=Math.max(0,physics.landing-dt*3.2);
  if(physics.staffTime>0)physics.staffTime=Math.max(0,physics.staffTime-dt);
  const {forward,right,inputDir,sprint,magnitude}=readMoveInput();
  const inputLen=Math.hypot(forward,right);
  const nearWall=findNearWall(.72);
  physics.wall=nearWall;
  if(physics.jumpBuffer>0){
    if(physics.swing){endSwing(true);physics.jumpBuffer=0;}
    else if(physics.climb||(!physics.onGround&&physics.wall)){performWallJump();physics.jumpBuffer=0;}
    else if(physics.onGround||physics.coyote>0){performGroundJump(false);physics.jumpBuffer=0;}
    else if(physics.jumpsLeft>0){performGroundJump(true);physics.jumpBuffer=0;}
  }
  if(physics.climb){
    if(updateClimbing(dt,forward,right)){updatePlayerAnimation(dt,now);updateTraversalVisuals();return;}
  }
  if((keys.c||keys.touch_climb)&&!physics.swing&&nearWall){
    physics.climb={collider:nearWall.collider};physics.onGround=false;physics.coyote=0;physics.vy=0;physics.velocity.set(0,0,0);physics.wallSlide=false;
    if(updateClimbing(dt,forward,right)){updatePlayerAnimation(dt,now);updateTraversalVisuals();return;}
  }
  if(physics.swing){updateSwing(dt,inputDir,sprint);updatePlayerAnimation(dt,now);updateTraversalVisuals();return;}
  const maxSpeed=(sprint?10.4:6.2)*(transformed?1.08:1)*Math.max(.22,magnitude);
  const desiredX=inputLen>0?inputDir.x*maxSpeed:0,desiredZ=inputLen>0?inputDir.z*maxSpeed:0;
  const accel=(physics.onGround?(transformed?55:48):(transformed?21:17))*dt,decel=(physics.onGround?36:3)*dt;
  if(physics.wallJumpLock<=0){
    if(inputLen>0){
      physics.velocity.x=approachValue(physics.velocity.x,desiredX,accel);physics.velocity.z=approachValue(physics.velocity.z,desiredZ,accel);
      resolvePlayerRotation(inputDir.x,inputDir.z,dt);
    }else{
      physics.velocity.x=approachValue(physics.velocity.x,0,decel);physics.velocity.z=approachValue(physics.velocity.z,0,decel);
    }
  }
  physics.wall=null;
  moveHorizontalAxis('x',physics.velocity.x*dt);
  moveHorizontalAxis('z',physics.velocity.z*dt);
  player.position.x=THREE.MathUtils.clamp(player.position.x,WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX);
  player.position.z=THREE.MathUtils.clamp(player.position.z,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ);
  if(!physics.wall&&!physics.onGround){const nw=findNearWall(.62);if(nw)physics.wall=nw;}
  if(physics.onGround){
    const support=supportAt(player.position.x,player.position.z,player.position.y+STEP_HEIGHT);
    if(support.height<player.position.y-.18){physics.onGround=false;physics.coyote=.12;physics.vy=0;physics.airTime=0;physics.jumpsLeft=Math.max(physics.jumpsLeft,1);}
    else{player.position.y=support.height;physics.groundY=support.height;physics.vy=0;physics.jumpsLeft=1;}
  }
  const pressingIntoWall=nearWall&&inputLen>0&&(inputDir.x*-nearWall.normal.x+inputDir.z*-nearWall.normal.z)>.15;
  const canWallSlide=!!physics.wall&&!physics.onGround&&physics.vy<0&&(pressingIntoWall||!!(keys.c||keys.touch_climb));
  physics.wallSlide=canWallSlide;
  if(!physics.onGround){
    physics.airTime+=dt;
    const gravity=(physics.vy>0&&!(keys.space||keys.touch_jump))?31:23.5;
    physics.vy-=gravity*dt;
    if(physics.wallSlide)physics.vy=Math.max(physics.vy,-2.25);
    const prevY=player.position.y;
    player.position.y+=physics.vy*dt;
    if(physics.vy<=0){
      let landY=null;
      for(const c of colliders){
        if(player.position.x>c.minX-PLAYER_RADIUS*.55&&player.position.x<c.maxX+PLAYER_RADIUS*.55&&player.position.z>c.minZ-PLAYER_RADIUS*.55&&player.position.z<c.maxZ+PLAYER_RADIUS*.55&&prevY>=c.maxY-.25&&player.position.y<=c.maxY&&(landY===null||c.maxY>landY))landY=c.maxY;
      }
      if(player.position.y<=0&&(landY===null||landY<0))landY=0;
      if(landY!==null){
        const impact=Math.abs(physics.vy);player.position.y=landY;physics.onGround=true;physics.groundY=landY;physics.vy=0;physics.jumpsLeft=1;physics.wallSlide=false;physics.coyote=0;physics.airTime=0;
        if(impact>3.2)triggerLanding(impact);
      }
    }
  }else physics.airTime=0;
  updatePlayerAnimation(dt,now);
  updateTraversalVisuals();
}

let resolveSceneReady;
const sceneReadyPromise=new Promise(resolve=>{resolveSceneReady=resolve;});
let sceneReady=false,lastFrameTime=performance.now();
let simulationActive=false,perfElapsed=0,perfFrames=0;
function gameLoop(now){
  const dt=Math.min(.05,Math.max(0,(now-lastFrameTime)/1000));
  lastFrameTime=now;
  if(started){
    updatePlayerMovement(dt,now);
    abilityCooldown=Math.max(0,abilityCooldown-dt);
    saveTimer+=dt;
    if(saveTimer>=5){saveTimer=0;saveGame();}
  }
  if(simulationActive)updateNPCs(dt,now);
  updateCityObjects(now);
  for(const animate of envAnimations)animate(now,dt);
  for(const mote of motes){mote.position.y+=Math.sin(now*.0007+mote.userData.phase)*dt*.22;mote.position.x+=mote.userData.speed*dt*.16;if(mote.position.x>52)mote.position.x=-52;}
  for(const cloud of clouds){cloud.position.x+=cloud.userData.speed*dt;if(cloud.position.x>78)cloud.position.x=-78;}
  if(rain.visible){const positions=rainGeom.attributes.position;for(let i=0;i<rainCount;i++){const y=i*3+1;rainPos[y]-=24*dt;if(rainPos[y]<0)rainPos[y]=55;}positions.needsUpdate=true;}
  cameraUpdate(dt);
  renderer.render(scene,camera);
  if(!sceneReady){sceneReady=true;resolveSceneReady();}
  // Adaptive resolution keeps frame pacing smooth on lower-powered Android devices.
  if(simulationActive){
    perfElapsed+=dt;perfFrames++;
    if(perfElapsed>=2.6){
      const average=perfElapsed/perfFrames;
      if(average>1/36&&pixelRatioCeiling>1){pixelRatioCeiling=Math.max(1,pixelRatioCeiling-.25);applyRendererQuality();}
      perfElapsed=0;perfFrames=0;
    }
  }
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
function startNewGame(){profile=defaultProfile();started=false;simulationActive=false;transformed=false;$('name-input').value=profile.name;$('personality-input').value=profile.personality;$('outfit-input').selectedIndex=0;$('intro').classList.add('hidden');openOverlay('creation-overlay');}

let loadingLocked=false,loadingTipTimer=null;
const loadingStages=[
  'Loading city environment',
  'Loading school',
  'Loading characters',
  'Loading animations',
  'Preparing first chapter'
];
const loadingTips=[
  'Explore Paris to discover hidden secrets.',
  'Meet your classmates at school.',
  'Your Miraculous adventure is about to begin.'
];
// Model manifest: every visible asset slot is declared here with the procedural fallback that
// ships with the game and the optional local file that can replace it once supplied.
// Required slots are validated during loading; missing external files are reported without
// blocking play because the procedural fallback is already active.
const MODEL_MANIFEST=[
  {id:'ui-shell',label:'Menu, loading and HUD',kind:'ui',fallback:'Procedural DOM interface',check:()=>[...document.querySelectorAll('#intro,#loading-screen,#hud')].length===3},
  {id:'player-alex',label:'Alex Moreno',kind:'character',externalPath:'assets/models/alex-moreno.glb',fallback:'Procedural articulated student rig',check:()=>hasCharacterMeshes(player)&&!!player.userData.rig},
  {id:'classmates',label:'Classmates',kind:'character',externalPath:'assets/models/classmates.glb',fallback:'Procedural classmate rigs',check:()=>classmates.length>0&&classmates.every(character=>hasCharacterMeshes(character)&&!!character.userData.rig)},
  {id:'npc-crowd',label:'NPC crowd',kind:'character',fallback:'Procedural NPC rigs with state machines',check:()=>npcs.length>=classmates.length&&npcs.every(npc=>hasCharacterMeshes(npc)&&!!npc.userData.rig)},
  {id:'school-francoise-dupont',label:'Françoise Dupont school',kind:'environment',externalPath:'assets/models/school-francoise-dupont.glb',fallback:'Procedural lycée, walk-in classroom, atrium and courtyard',check:()=>!!(school&&school.isMesh&&school.geometry&&school.material&&classroom&&classroom.children.length>20&&surfaceMaps.plaster.normalMap&&textureStats.normalMaps>=4&&textureStats.maps>=5&&envAnimations.length>0)},
  {id:'paris-city',label:'Paris avenues and landmarks',kind:'environment',externalPath:'assets/models/paris-landmarks.glb',fallback:'Procedural avenues, shops and Eiffel Tower',check:()=>cityObjects.length>0&&world.children.length>20&&tileSets.every(set=>set.length>0)},
  {id:'city-activities',label:'Secrets and photo spots',kind:'gameplay',fallback:'Procedural collectibles and markers',check:()=>cityObjects.some(object=>object.userData.kind==='secret')&&cityObjects.some(object=>object.userData.kind==='photo')},
  {id:'weather-effects',label:'Rain, clouds and motes',kind:'effects',fallback:'Procedural particle systems',check:()=>clouds.length>0&&motes.length>0&&!!rain.geometry&&!!rainGeom.attributes.position},
  {id:'character-animations',label:'Character animation clips',kind:'animation',externalPath:'assets/animations/character-clips.glb',fallback:'Imported Three.js idle/walk/run clips on articulated rigs',check:()=>CHARACTER_CLIPS.length===3&&[player,...npcs].every(character=>{const rig=character.userData.rig;return !!rig&&!!rig.mixer&&!!rig.animationBinding&&rig.animationBinding.valid&&CHARACTER_CLIPS.every(clip=>!!rig.actions[clip.name]);})&&typeof resetRigPose==='function'&&typeof animateNPC==='function'&&typeof updateNPCs==='function'}
];
function hasCharacterMeshes(character){let found=false;character.traverse(child=>{if(child.isMesh&&child.geometry)found=true;});return found;}
let forcedMissingAsset=null;
const assetReport={validated:false,valid:true,required:0,prepared:0,missing:[],fallbacks:[],pendingExternal:[]};
function validateModelManifest(){
  assetReport.missing=[];assetReport.fallbacks=[];assetReport.pendingExternal=[];
  for(const entry of MODEL_MANIFEST){
    let ok=false;
    try{ok=!!entry.check();}catch(error){ok=false;}
    if(forcedMissingAsset&&entry.id===forcedMissingAsset)ok=false;
    entry.proceduralReady=ok;
    if(ok)assetReport.fallbacks.push({id:entry.id,source:'procedural',label:entry.fallback});
    else assetReport.missing.push(entry.id);
    if(entry.externalPath)assetReport.pendingExternal.push({id:entry.id,path:entry.externalPath,supplied:false});
  }
  assetReport.required=MODEL_MANIFEST.length;
  assetReport.prepared=MODEL_MANIFEST.length-assetReport.missing.length;
  assetReport.valid=assetReport.missing.length===0;
  assetReport.validated=true;
  const signature=JSON.stringify([assetReport.missing,assetReport.pendingExternal.length]);
  if(signature!==validateModelManifest.lastSignature){
    validateModelManifest.lastSignature=signature;
    if(!assetReport.valid)console.warn('Asset manifest missing required slots:',assetReport.missing.join(', '));
    else if(assetReport.pendingExternal.length)console.info('Asset manifest: procedural fallbacks active; optional external files not supplied:',assetReport.pendingExternal.map(entry=>entry.path).join(', '));
  }
  return assetReport;
}
function revealLoadingCity(progress){
  const buildings=[...document.querySelectorAll('.loading-city .building')];
  const people=[...document.querySelectorAll('.loading-people i')];
  buildings.forEach((building,index)=>building.classList.toggle('is-built',progress>=(index+1)*7));
  if(progress>=35){$('loading-road').classList.add('is-built');$('loading-school').classList.add('is-built');}
  else{$('loading-road').classList.remove('is-built');$('loading-school').classList.remove('is-built');}
  people.forEach((person,index)=>person.classList.toggle('is-built',progress>=43+index*9));
  $('loading-screen').classList.toggle('city-lit',progress>=62);
}
function showLoadingProgress(progress,stageIndex){
  const value=Math.max(0,Math.min(100,progress));
  $('loading-progress').style.width=`${value}%`;
  $('loading-percent').textContent=`${Math.floor(value)}%`;
  document.querySelector('.loading-track').setAttribute('aria-valuenow',String(Math.floor(value)));
  $('loading-task').textContent=loadingStages[Math.min(stageIndex,loadingStages.length-1)];
  revealLoadingCity(value);
}
function waitForPaint(){return new Promise(resolve=>requestAnimationFrame(()=>resolve()));}
async function verifyLoadingStage(index){
  await waitForPaint();
  const report=validateModelManifest();
  if(!report.valid)throw new Error(`Missing required asset slots: ${report.missing.join(', ')}`);
  if(index===0){
    await renderer.compileAsync(scene,camera);
    if(renderer.getContext().isContextLost())throw new Error('The WebGL graphics context was lost.');
    return;
  }
  if(index===1){
    if(!school.isMesh||!school.geometry||!school.material||!classroom||classroom.children.length<20)throw new Error('The school environment is incomplete.');
    if(!surfaceMaps.plaster?.normalMap||textureStats.normalMaps<4||envAnimations.length<3)throw new Error('School textures, normal maps or animations are missing.');
    return;
  }
  if(index===2){
    const hasMeshes=character=>{let found=false;character.traverse(child=>{if(child.isMesh&&child.geometry)found=true;});return found;};
    const characters=[player,...classmates,...pedestrians];
    if(characters.some(character=>!hasMeshes(character)||!character.userData.rig||!character.userData.rig.mixer||!character.userData.rig.animationBinding?.valid))throw new Error('A character could not be prepared.');
    return;
  }
  if(index===3){
    const hasClips=character=>{const rig=character.userData.rig;return !!rig&&CHARACTER_CLIPS.every(clip=>rig.actions?.[clip.name]&&rig.animationBinding?.valid);};
    if(!clouds.length||!motes.length||!rain.geometry||!cityObjects.length||!npcs.every(hasClips)||!hasClips(player))throw new Error('The city animation systems are unavailable.');
    return;
  }
  await sceneReadyPromise;
  cameraUpdate(.016);
  renderer.render(scene,camera);
  if(renderer.getContext().isContextLost())throw new Error('The city could not be rendered.');
}
function begin_new_game(){
  if(loadingLocked)return;
  loadingLocked=true;started=false;simulationActive=false;
  closeOverlays();$('intro').classList.add('hidden');$('hud').classList.add('hidden');
  $('loading-screen').classList.remove('hidden','has-error');
  $('loading-error').classList.add('hidden');
  $('loading-error-message').textContent='Some required assets could not be loaded.';
  showLoadingProgress(0,0);
  let tipIndex=0;
  $('loading-tip').textContent=loadingTips[tipIndex];
  clearInterval(loadingTipTimer);
  loadingTipTimer=setInterval(()=>{
    tipIndex=(tipIndex+1)%loadingTips.length;
    $('loading-tip').textContent=loadingTips[tipIndex];
  },4200);

  const run=async()=>{
    try{
      for(let index=0;index<loadingStages.length;index++){
        showLoadingProgress(index/loadingStages.length*100,index);
        await verifyLoadingStage(index);
        showLoadingProgress((index+1)/loadingStages.length*100,index);
      }
      clearInterval(loadingTipTimer);
      await new Promise(resolve=>setTimeout(resolve,300));
      await enter_school();
    }catch(error){
      clearInterval(loadingTipTimer);
      loadingLocked=false;
      const missing=assetReport.missing.length?` Missing asset slots: ${assetReport.missing.join(', ')}.`:'';
      $('loading-error-message').textContent=assetReport.missing.length?`Required assets could not be prepared.${missing}`:'We couldn’t finish preparing Paris. Check your connection or graphics support, then try again.';
      $('loading-error').classList.remove('hidden');
      $('loading-screen').classList.add('has-error');
      $('loading-task').textContent='Loading interrupted — retry when ready';
      console.error('Required scene preparation failed:',error);
    }
  };
  run();
}
async function enter_school(){
  const fade=$('scene-fade');
  started=false;
  if(document.readyState!=='complete')await new Promise(resolve=>addEventListener('load',resolve,{once:true}));
  await sceneReadyPromise;

  fade.classList.add('active');
  await new Promise(resolve=>setTimeout(resolve,500));

  $('loading-screen').classList.add('hidden');
  player.position.set(0,0,13);
  player.rotation.y=Math.PI;
  transformed=false;storyStep=0;progress=0;
  setStormVisuals(false);
  resetNPCs();resetHeroActors();resetMovementState();physics.onGround=true;
  profile=defaultProfile();
  applyPlayerAppearance();
  camYaw=0;camPitch=.24;cameraCurrentDistance=CAMERA.distance;setCameraMode('third',false);
  cameraTarget.set(0,1.35,13);
  addClueMarkers();rebuildCityActivities();
  cameraUpdate(.016);

  $('chapter-name').textContent='CHAPTER 1 • STORMY WEATHER';
  $('intro').classList.add('hidden');
  $('hud').classList.remove('hidden');
  closeOverlays();
  updateProfileUI();
  setObjective('Meet Alya near the school gates','Your first day at Françoise Dupont is underway. Find Alya and say hello.',0,1);
  populateEpisodes();
  saveGame();

  await new Promise(resolve=>setTimeout(resolve,100));
  renderer.render(scene,camera);
  fade.classList.remove('active');
  await new Promise(resolve=>setTimeout(resolve,1000));
  simulationActive=true;started=true;
  showDialogue(profile.name,'Welcome to Françoise Dupont!','Alya is waiting near the school entrance. The wind feels strange, but you are ready to begin your first day.','LET’S GO');
  loadingLocked=false;
}

const startGameButton=$('start_game');
if(startGameButton){
  startGameButton.remove();
}
$('loading-retry').addEventListener('click',begin_new_game);
$('continue-button')?.addEventListener('click',resumeGame);
$('create-button').addEventListener('click',()=>{closeOverlays();createProfile();$('hud').classList.remove('hidden');});
$('dialog-next').addEventListener('click',handleDialogNext);
$('discovery-continue').addEventListener('click',prepareDiscovery);
$('transform-button').addEventListener('click',transform);
$('transform-close').addEventListener('click',()=>{closeOverlays();if(sceneReady){started=true;if(profile.miraculous)showToast('Press Q or tap the power button to transform when ready');}});
$('sound-toggle').addEventListener('click',()=>{audioOn=!audioOn;$('sound-toggle').textContent=audioOn?'♪':'♫';showToast(audioOn?'Sound on':'Sound off');});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',closeOverlays));
$('mission-button').addEventListener('click',()=>openOverlay('mission-overlay'));
$('track-button').addEventListener('click',()=>openOverlay('mission-overlay'));
$('mission-resume').addEventListener('click',closeOverlays);
$('episodes-button').addEventListener('click',()=>openOverlay('episodes-overlay'));
$('map-button').addEventListener('click',()=>openOverlay('map-overlay'));
$('camera-toggle').addEventListener('click',toggleCameraMode);
addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
  const typing=e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement;
  if(typing){if(key==='escape')e.target.blur();return;}
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();
  keys[key]=true;
  if(e.repeat)return;
  if(key==='e')interact();
  if(key===' ')jump();
  if(key==='q')transform();
  if(key==='f')doAbility();
  if(key==='g')toggleGrapple();
  if(key==='x')staffVault();
  if(key==='o')openOverlay('mission-overlay');
  if(key==='j')openOverlay('episodes-overlay');
  if(key==='m')openOverlay('map-overlay');
  if(key==='v')toggleCameraMode();
  if(key==='escape'){
    const hadOverlay=!!document.querySelector('.overlay:not(.hidden)');
    closeOverlays();
    if(hadOverlay&&sceneReady&&!loadingLocked&&!started){started=true;simulationActive=true;}
  }
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
const joystickZone=$('touch-joystick'),joystickKnob=$('joystick-knob');
function updateJoystickFromEvent(e){
  const rect=joystickZone.getBoundingClientRect();
  const radius=rect.width*.5,deadzone=.08,maxTravel=radius*.62;
  let dx=(e.clientX-(rect.left+radius))/maxTravel,dy=(e.clientY-(rect.top+radius))/maxTravel;
  const length=Math.hypot(dx,dy);
  if(length>1){dx/=length;dy/=length;}
  const magnitude=Math.hypot(dx,dy);
  if(magnitude<deadzone){joystick.x=0;joystick.y=0;joystickKnob.style.transform='translate(0px,0px)';return;}
  joystick.x=dx;joystick.y=-dy;
  joystickKnob.style.transform=`translate(${dx*maxTravel}px,${dy*maxTravel}px)`;
}
function releaseJoystick(){
  joystick.active=false;joystick.pointerId=null;joystick.x=0;joystick.y=0;
  joystickZone.classList.remove('active');joystickKnob.style.transform='translate(0px,0px)';
}
if(joystickZone){
  joystickZone.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    joystick.active=true;joystick.pointerId=e.pointerId;
    joystickZone.classList.add('active');
    try{joystickZone.setPointerCapture(e.pointerId);}catch(error){}
    updateJoystickFromEvent(e);
  });
  joystickZone.addEventListener('pointermove',e=>{if(!joystick.active||e.pointerId!==joystick.pointerId)return;e.preventDefault();updateJoystickFromEvent(e);});
  for(const eventName of ['pointerup','pointercancel','lostpointercapture'])joystickZone.addEventListener(eventName,e=>{if(joystick.pointerId===null||e.pointerId===joystick.pointerId)releaseJoystick();});
}
document.querySelectorAll('[data-action]').forEach(button=>{
  const action=button.dataset.action;
  button.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    if(action==='interact')interact();
    else if(action==='jump'){keys.touch_jump=true;jump();try{button.setPointerCapture(e.pointerId);}catch(error){}}
    else if(action==='climb'){keys.touch_climb=true;button.classList.add('active');try{button.setPointerCapture(e.pointerId);}catch(error){}}
    else if(action==='tool')useHeroTool();
    else if(action==='power')doAbility();
    else if(action==='camera')toggleCameraMode();
  });
  for(const eventName of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(eventName,()=>{
    if(action==='jump')keys.touch_jump=false;
    if(action==='climb'){keys.touch_climb=false;button.classList.remove('active');}
  });
});
addEventListener('blur',()=>{Object.keys(keys).forEach(key=>keys[key]=false);releaseJoystick();});
populateEpisodes();rebuildCityActivities();cameraUpdate(1);renderer.render(scene,camera);

// Lightweight read-only diagnostics hook used for automated smoke checks.
function rigAnimationDebug(rig){
  if(!rig||!rig.mixer)return null;
  const clipName=rig.currentClip,action=clipName?rig.actions[clipName]:null;
  return {
    operation:'skeleton-rig',
    clip:clipName||(rig.wasProcedural?'procedural':null),
    mode:rig.wasProcedural?'procedural-override':'clip',
    availableClips:Object.keys(rig.actions),
    clipDuration:action?+action.getClip().duration.toFixed(3):null,
    actionTime:action?+action.time.toFixed(3):null,
    actionRunning:action?action.isRunning():false,
    activeActions:Object.entries(rig.actions).filter(([,entry])=>entry.isRunning()&&entry.getEffectiveWeight()>.001).map(([name,entry])=>({name,weight:+entry.getEffectiveWeight().toFixed(2)})),
    weight:action?+action.getEffectiveWeight().toFixed(2):0,
    timeScale:action?+action.timeScale.toFixed(3):0,
    looping:action?action.loop===THREE.LoopRepeat&&action.repetitions===Infinity&&!action.paused:false,
    mixerTime:+rig.mixer.time.toFixed(3),
    binding:rig.animationBinding,
    transitions:rig.animationStats.transitions,
    lastTransition:rig.animationStats.lastTransition,
    sync:rig.sync,
    pose:{torso:+rig.torsoGroup.rotation.x.toFixed(3),armL:+rig.armL.rotation.x.toFixed(3),armR:+rig.armR.rotation.x.toFixed(3),legL:+rig.legL.rotation.x.toFixed(3),legR:+rig.legR.rotation.x.toFixed(3)}
  };
}
window.__parisDebug={
  scene,world,camera,classroom,
  get colliders(){return colliders.map(c=>({minX:c.minX,maxX:c.maxX,minY:c.minY,maxY:c.maxY,minZ:c.minZ,maxZ:c.maxZ,kind:c.kind}));},
  get snapshot(){
    return {
      started,sceneReady,simulationActive,transformed,storyStep,progress,weatherActive,cameraMode,
      player:{x:+player.position.x.toFixed(2),y:+player.position.y.toFixed(2),z:+player.position.z.toFixed(2),rotY:+player.rotation.y.toFixed(2),grounded:physics.onGround,vy:+physics.vy.toFixed(2)},
      camera:{x:+camera.position.x.toFixed(2),y:+camera.position.y.toFixed(2),z:+camera.position.z.toFixed(2),fov:camera.fov},
      npcs:npcs.map(npc=>({name:npc.userData.name,x:+npc.position.x.toFixed(2),z:+npc.position.z.toFixed(2),state:npc.userData.state,rescued:npc.userData.rescued,wait:+(npc.userData.wait||0).toFixed(2),hasTarget:!!npc.userData.target,route:npc.userData.route?.length||0,animClip:npc.userData.animClip||null,animTimeScale:npc.userData.animTimeScale||1})),
      heroes:heroActors.map(hero=>({name:hero.userData.name,x:+hero.position.x.toFixed(2),z:+hero.position.z.toFixed(2),animClip:hero.userData.animClip||null})),
      secrets:profile.secrets?.length||0,photos:profile.photos?.length||0,availableCityObjects:cityObjects.length,
      objectives:{title:$('quest-title').textContent,progress:$('progress-label').textContent,missionTitle:$('mission-title').textContent,missionProgress:$('mission-progress-label').textContent,status:$('mission-status').textContent},
      openOverlays:[...document.querySelectorAll('.overlay:not(.hidden)')].map(el=>el.id),
      loadingVisible:!$('loading-screen').classList.contains('hidden'),
      loadingError:!$('loading-error').classList.contains('hidden'),
      assets:{validated:assetReport.validated,valid:assetReport.valid,required:assetReport.required,prepared:assetReport.prepared,missing:[...assetReport.missing],fallbacks:assetReport.fallbacks.map(entry=>entry.id),pendingExternal:assetReport.pendingExternal.map(entry=>entry.path)},
      render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},
      quality:{pixelRatio:renderPixelRatio,ceiling:pixelRatioCeiling},
      progression:{name:profile.name,hero:profile.miraculous?.hero||null,kwami:profile.miraculous?.kwami||null,completed:profile.completed,met:[...(profile.met||[])],rescued:profile.rescued||0},
      animationClips:CHARACTER_CLIP_INFO,
      animations:{player:rigAnimationDebug(player.userData.rig),npcs:npcs.map(npc=>({name:npc.userData.name,...rigAnimationDebug(npc.userData.rig)})),heroes:heroActors.map(hero=>({name:hero.userData.name,...rigAnimationDebug(hero.userData.rig)}))},
      environment:{textureMaps:textureStats.maps,normalMaps:textureStats.normalMaps,envAnimations:envAnimations.length,classroom:{children:classroom.children.length,desks:classroom.userData.desks,label:classroom.userData.label}}
    };
  },
  teleport(x,z,y=0){player.position.set(x,y,z);physics.velocity.set(0,0,0);physics.vy=0;physics.onGround=true;cameraTarget.set(x,y+1.35,z);if(cameraMode==='third')cameraCurrentDistance=CAMERA.distance;},
  look(yaw,pitch){camYaw=yaw;camPitch=pitch;},
  advanceSimulation(seconds,step=1/60){const active=simulationActive;simulationActive=true;let t=0;const base=performance.now();while(t<seconds){updateNPCs(step,base+t*1000);t+=step;}simulationActive=active;},
  simulateAssetFailure(id=null){forcedMissingAsset=id?String(id):null;},
  spawnGhosts(color='#e77b43'){spawnGhosts({color},player.position,{count:3,duration:1200});spawnGhosts({color:'#8c78bd'},player.position,{count:4,scale:.42,radius:1.35,duration:1200,orbit:true});},
  closeOverlays,transform,toggleCameraMode,interact,doAbility,useHeroTool,jump
};
$('intro').classList.add('hidden');
$('hud').classList.add('hidden');
begin_new_game();
