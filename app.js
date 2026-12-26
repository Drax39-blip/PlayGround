import * as THREE from 'three';

const $ = id => document.getElementById(id);
const canvas = $('world');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9c2d4');
scene.fog = new THREE.FogExp2('#a9c2d4', .0036);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .1, 420);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const world = new THREE.Group(); scene.add(world);
const ambient = new THREE.HemisphereLight('#fff0d6', '#566078', 2.0); scene.add(ambient);
const sun = new THREE.DirectionalLight('#ffe3b2', 3.2); sun.position.set(-35, 55, 24); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90; scene.add(sun);
const materials = { dark: new THREE.MeshStandardMaterial({ color: '#303643', roughness: .8 }), skin: new THREE.MeshStandardMaterial({ color: '#e8b99a', roughness: .8 }) };
function mat(color, roughness=.8, extra={}) { return new THREE.MeshStandardMaterial({ color, roughness, ...extra }); }
function box(parent,x,y,z,w,h,d,material,shadow=false) { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m; }
function sphere(parent,x,y,z,sx,sy,sz,material) { const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m; }
function cylinder(parent,x,y,z,r1,r2,h,material,segments=12) { const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m; }
const colliders=[];
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,260), mat('#d4c5ac')); ground.rotation.x=-Math.PI/2;ground.position.set(0,-.08,-25);ground.receiveShadow=true;world.add(ground);
// Courtyard paving, garden beds and a welcoming school facade.
for(let x=-70;x<=70;x+=8) for(let z=-68;z<=36;z+=8) { const tile=box(world,x,-.035,z,7.88,.025,7.88,mat((Math.abs(x/8+z/8)%2)?'#d8ccb8':'#e2d5c1'));tile.receiveShadow=true; }
const school=box(world,0,7,-54,70,14,9,mat('#d7c6a9'),true);box(world,0,14,-54,74,1,-1,mat('#a8514d'),true);
colliders.push({minX:-35,maxX:35,minY:0,maxY:14,minZ:-58.5,maxZ:-49.5,kind:'school'});
box(world,0,3,-49,12,6,1,mat('#53617a'),true);box(world,-22,5,-48.9,10,5,.5,mat('#8cabb1'));box(world,22,5,-48.9,10,5,.5,mat('#8cabb1'));
for(let x=-31;x<=31;x+=6){box(world,x,7,-48.8,2.1,2.5,.3,mat('#f3e7d2'));box(world,x,7,-48.6,1.7,2.1,.08,mat('#a8c4ca'));}
box(world,0,10,-48.8,17,1.6,.4,mat('#f1e2c9'));box(world,0,10,-48.55,13,.4,.1,mat('#7a4c4a'));
for(const x of [-43,43]){box(world,x,3,-38,1.2,6,1.2,mat('#879a9b'),true);sphere(world,x,6.6,-38,1.1,1.1,1.1,mat('#5f866c'));}
function building(x,z,w,d,h,variant=0){const colors=['#d9bda0','#c8aaa0','#d3c7b4','#bdaeb0','#e1c8a9'];const g=new THREE.Group();g.position.set(x,0,z);world.add(g);box(g,0,h/2,0,w,h,d,mat(colors[variant%colors.length]),true);box(g,0,h+.25,0,w+1,.5,d+1,mat(['#75595b','#56677a','#86644e'][variant%3]),true);for(let y=2.2;y<h-1;y+=3)for(let wx=-w/2+2;wx<w/2-1;wx+=3){box(g,wx,y,d/2+.03,1.15,1.4,.08,mat('#8fa9ad'));box(g,wx,y-.85,d/2+.08,1.35,.12,.15,mat('#f0e2ce'));}colliders.push({minX:x-w/2,maxX:x+w/2,minY:0,maxY:h+.5,minZ:z-d/2,maxZ:z+d/2,kind:'building'});return g;}
for(let i=0;i<8;i++){building(-62+i*18,-83,15,12,18+(i%3)*5,i);building(-65+i*19,46,16,12,19+(i%4)*4,i+2);}
function bench(x,z){const g=new THREE.Group();g.position.set(x,0,z);world.add(g);box(g,0,.62,0,2.4,.18,.65,mat('#785744'));box(g,0,1.05,-.24,2.4,.75,.16,mat('#785744'));for(const dx of [-.85,.85]){box(g,dx,.32,0,.12,.65,.14,materials.dark);box(g,dx,.73,-.22,.12,.65,.13,materials.dark);}}
const grappleAnchors=[];
function lamp(x,z){cylinder(world,x,2.3,z,.075,.09,4.6,materials.dark,10);sphere(world,x,4.65,z,.25,.25,.25,mat('#ffe5a7',.3,{emissive:'#ffbc68',emissiveIntensity:.65}));grappleAnchors.push(new THREE.Vector3(x,4.65,z));}
[[-13,12],[13,12],[-26,0],[26,-4],[-24,32],[24,32]].forEach(([x,z])=>bench(x,z));[[-18,4],[18,4],[-29,-8],[29,5],[-40,-10],[40,10]].forEach(([x,z])=>lamp(x,z));
function shop(x,z,color,label){const g=building(x,z,11,9,10,Math.floor(Math.abs(x))%5);box(g,0,1.8,4.65,7,2.6,.38,mat(color),true);box(g,0,3.35,4.75,8,.35,.55,mat('#f3e5d0'));box(g,0,4.25,4.62,5,.75,.35,mat('#283248'));const sign=box(g,0,4.25,4.83,3.1,.3,.05,mat('#f2e5d0'));}
shop(-35,-15,'#af5c52','BOULANGERIE');shop(36,-13,'#56736b','FLEURISTE');shop(-35,14,'#5b6989','LIBRAIRIE');shop(36,15,'#9b7955','CAFÉ');
// Distant iron landmark: the Eiffel Tower silhouette.
const tower=new THREE.Group();tower.position.set(-5,0,-103);world.add(tower);const iron=mat('#414b57',.62,{metalness:.45});
for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;const leg=new THREE.Mesh(new THREE.CylinderGeometry(.13,1.1,34,8),iron);leg.position.set(Math.cos(a)*7,17,Math.sin(a)*7);leg.rotation.z=Math.sin(a)*-.32;leg.rotation.x=Math.cos(a)*.32;leg.castShadow=true;tower.add(leg);}
for(const [y,r] of [[8,7.1],[18,4.1],[27,1.9],[34,.4]]){const ring=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.55,8),iron);ring.position.y=y;tower.add(ring);}const spire=new THREE.Mesh(new THREE.CylinderGeometry(.05,.4,10,8),iron);spire.position.y=39;tower.add(spire);
function person({name='Student',x=0,z=0,shirt='#354b70',hair='#34231f',scale=1,hero=false,accent='#f1d29f'}){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);world.add(g);const torso=mat(shirt),hm=mat(hair),sm=materials.skin;box(g,0,1.22,0,.65,.82,.39,torso,true);sphere(g,0,1.94,0,.36,.4,.34,sm);sphere(g,0,2.17,-.015,.38,.28,.36,hm);cylinder(g,-.16,.52,0,.105,.14,.95,materials.dark);cylinder(g,.16,.52,0,.105,.14,.95,materials.dark);const arm1=cylinder(g,-.43,1.28,0,.09,.11,.73,torso);arm1.rotation.z=-.12;const arm2=cylinder(g,.43,1.28,0,.09,.11,.73,torso);arm2.rotation.z=.12;if(hero){sphere(g,0,2.2,0,.42,.12,.38,mat(accent));for(let i=0;i<4;i++)sphere(g,Math.cos(i*Math.PI/2)*.24,1.55,Math.sin(i*Math.PI/2)*.23,.08,.08,.08,mat(accent));}g.userData={name,interactable:true};return g;}
let player=person({name:'You',x:0,z:13,shirt:'#263d65',hair:'#34231f',scale:1.04});player.rotation.y=Math.PI;
const classmates=[person({name:'Alya Césaire',x:6,z:10,shirt:'#a44963',hair:'#281e2a'}),person({name:'Marinette Dupain-Cheng',x:-8,z:6,shirt:'#43557b',hair:'#30272c'}),person({name:'Adrien Agreste',x:10,z:-1,shirt:'#b9ad84',hair:'#d8c194'}),person({name:'Nino Lahiffe',x:-9,z:-5,shirt:'#598075',hair:'#302923'}),person({name:'Classmate',x:15,z:-19,shirt:'#a06052',hair:'#49352c',scale:.94}),person({name:'Classmate',x:-17,z:-18,shirt:'#66708f',hair:'#402b26',scale:.9})];
const npcs=classmates, interactables=[];
// Floating motes and cloud banks animate the Paris sky.
const moteMat=new THREE.MeshBasicMaterial({color:'#fff0c7',transparent:true,opacity:.72}),motes=[];
for(let i=0;i<45;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.055+Math.random()*.045,6,6),moteMat);m.position.set((Math.random()-.5)*95,1+Math.random()*15,(Math.random()-.5)*100);scene.add(m);m.userData={phase:Math.random()*8,speed:.25+Math.random()*.6};motes.push(m);}
const cloudMat=new THREE.MeshStandardMaterial({color:'#f8f2ea',roughness:1,transparent:true,opacity:.68}),clouds=[];
for(let i=0;i<8;i++){const c=new THREE.Group();c.position.set((Math.random()-.5)*130,34+Math.random()*9,-50-Math.random()*100);scene.add(c);for(let j=0;j<5;j++)sphere(c,(j-2)*2.5,Math.random()*1.1,Math.random()*1.2,3.4,1.1,2.2,cloudMat);c.userData={speed:.28+Math.random()*.35};clouds.push(c);}
const rainGeom=new THREE.BufferGeometry(),rainCount=700,rainPos=new Float32Array(rainCount*3);
for(let i=0;i<rainCount;i++){rainPos[i*3]=(Math.random()-.5)*120;rainPos[i*3+1]=Math.random()*55;rainPos[i*3+2]=(Math.random()-.5)*120;}rainGeom.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeom,new THREE.PointsMaterial({color:'#d9e8ff',size:.09,transparent:true,opacity:.68}));scene.add(rain);rain.visible=false;
const cameraTarget=new THREE.Vector3(0,1.25,13);let camYaw=0,camPitch=.22,dragging=false,lastX=0,lastY=0;let transformed=false,weatherActive=false,storyStep=0,progress=0,started=false,audioOn=false;const keys={};const joystick={x:0,y:0,active:false,pointerId:null};
const PLAYER_RADIUS=.42,PLAYER_HEIGHT=2.45,STEP_HEIGHT=.5,playerBaseScale=1.04,WORLD_BOUNDS={minX:-78,maxX:78,minZ:-72,maxZ:56};
const physics={velocity:new THREE.Vector3(),vy:0,onGround:true,groundY:0,jumpsLeft:2,coyote:0,jumpBuffer:0,climb:null,wall:null,wallSlide:false,swing:null,staffTime:0,staffCooldown:0,landing:0,airTime:0,wallJumpLock:0,moveBlend:0,climbPhase:0};
const traversalLineGeom=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
const traversalLine=new THREE.Line(traversalLineGeom,new THREE.LineBasicMaterial({color:'#ec3e54',transparent:true,opacity:.92}));
traversalLine.frustumCulled=false;traversalLine.visible=false;scene.add(traversalLine);
const anchorMarker=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),new THREE.MeshStandardMaterial({color:'#ffdf9b',emissive:'#ffb84d',emissiveIntensity:.9}));
anchorMarker.visible=false;scene.add(anchorMarker);
const staffMesh=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,1,8),new THREE.MeshStandardMaterial({color:'#1a1e2d',roughness:.35,metalness:.55,emissive:'#d7c34b',emissiveIntensity:.16}));
staffMesh.castShadow=true;staffMesh.visible=false;scene.add(staffMesh);
function cameraForward2D(){return new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));}
function cameraUpdate(dt){const target=new THREE.Vector3(player.position.x,player.position.y+1.25,player.position.z);cameraTarget.lerp(target,1-Math.exp(-4*dt));const distance=13,horizontal=Math.cos(camPitch)*distance;camera.position.set(cameraTarget.x+Math.sin(camYaw)*horizontal,cameraTarget.y+Math.sin(camPitch)*distance+3.1,cameraTarget.z+Math.cos(camYaw)*horizontal);camera.lookAt(cameraTarget.x,cameraTarget.y+1,cameraTarget.z);}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);
canvas.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);canvas.addEventListener('pointermove',e=>{if(!dragging)return;camYaw-=(e.clientX-lastX)*.004;camPitch=Math.max(-.04,Math.min(.5,camPitch+(e.clientY-lastY)*.003));lastX=e.clientX;lastY=e.clientY;});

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
let profile={name:'Alex Morgan',personality:'Friendly',hair:'#34231f',outfit:'#263d65',miraculous:null,completed:0,met:[],rescued:0};
let markers=[],nearby=null,abilityCooldown=0,saveTimer=0,heroActors=[];
function saveGame(){try{localStorage.setItem(saveKey,JSON.stringify({...profile,position:{x:player.position.x,y:player.position.y,z:player.position.z},storyStep,progress,transformed}));}catch(e){console.warn('Save unavailable',e);}}
function loadGame(){try{const data=JSON.parse(localStorage.getItem(saveKey)||'null');if(data&&typeof data==='object'){profile={...profile,...data,met:Array.isArray(data.met)?data.met:[]};storyStep=data.storyStep||0;progress=data.progress||0;transformed=!!data.transformed;return true;}}catch(e){console.warn('Could not read save',e);}return false;}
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
function startStorm(){weatherActive=true;rain.visible=true;scene.background.set('#71849a');scene.fog.color.set('#71849a');scene.fog.density=.009;sun.intensity=1.35;cloudMat.opacity=.94;$('weather-name').textContent='STORM APPROACHING';storyMessage('A sudden storm rolls over Paris!');storyStep=3;profile.rescued=0;setObjective('Help classmates find shelter','Check in with two classmates around the courtyard.',0,2);saveGame();showDialogue('Alya Césaire','That sky changed in seconds!','The courtyard is getting dangerous. Let’s help everyone get under cover while the heroes handle the storm.','HELP OUT');}
function spawnHeroes(){if(heroActors.length)return;heroActors=[person({name:'Ladybug',x:-4,z:-24,shirt:'#d52f4b',hair:'#241d2a',scale:1.13,hero:true,accent:'#111522'}),person({name:'Cat Noir',x:4,z:-25,shirt:'#202532',hair:'#171a24',scale:1.13,hero:true,accent:'#d7c34b'})];heroActors.forEach(h=>h.rotation.y=Math.PI);storyMessage('Paris’s heroes have arrived!');}
function finishEpisode(){profile.completed=Math.max(profile.completed,1);storyStep=5;started=false;setObjective('Stormy Weather complete','You helped your classmates reach safety. A mysterious keepsake is waiting at the school archive.',1,1);$('chapter-name').textContent='STORMY WEATHER • COMPLETE';showDialogue('Episode complete','A city, a storm, and a new beginning.','You helped classmates reach safety and witnessed Paris’s heroes in action. A mysterious keepsake from the old school archive is waiting for you…','DISCOVER THE GLOW');}
function beginDiscovery(){if(!profile.miraculous){profile.miraculous=miraculousPool[Math.floor(Math.random()*miraculousPool.length)];saveGame();}const m=profile.miraculous;$('discovery-title').innerHTML=`The ${m.name.split(' ')[0]} <em>chose you.</em>`;$('discovery-copy').textContent=`A warm glow spills from the old keepsake. “${m.line}”`;$('miraculous-choice').innerHTML=`<span class="miraculous-badge" style="border-color:${m.color}">${m.name}</span><span class="miraculous-badge">KWAMI • ${m.kwami}</span><span class="miraculous-badge">POWER • ${m.power}</span>`;openOverlay('discovery-overlay');}
function prepareDiscovery(){closeOverlays();const m=profile.miraculous;$('transform-title').innerHTML=`Meet <em>${m.kwami}.</em>`;$('transform-copy').textContent=`Your ${m.name} is bound to ${m.kwami}. The special ability is ${m.power}. “${m.line}”`;openOverlay('transform-overlay');}
function transform(){
  if(!profile.miraculous){showToast('Your story has not revealed the Miraculous yet');return;}
  transformed=!transformed;
  if(!transformed){endSwing(false);physics.staffTime=0;staffMesh.visible=false;}
  const outfit=transformed?profile.miraculous.color:profile.outfit;
  player.children[0].material.color.set(outfit);player.children[5].material.color.set(outfit);player.children[6].material.color.set(outfit);
  updateProfileUI();
  showToast(transformed?`${profile.miraculous.hero} transformation complete`:'Returned to civilian form');
  storyMessage(transformed?`${profile.miraculous.kwami}: ${profile.miraculous.power}!`:'Secret identity restored');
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
function spawnGhosts(m,pos,{count=3,scale=1,radius=2.4,duration=4200,orbit=false}={}){
  const ghosts=[],materials=[];
  for(let i=0;i<count;i++){
    const ghost=player.clone(true);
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
function createProfile(){profile.name=$('name-input').value.trim().slice(0,18)||'Alex Morgan';profile.personality=$('personality-input').value;profile.outfit=$('outfit-input').value;profile.hair=document.querySelector('.swatch.selected')?.dataset.color||'#34231f';player.children[0].material.color.set(profile.outfit);player.children[5].material.color.set(profile.outfit);player.children[6].material.color.set(profile.outfit);player.children[2].material.color.set(profile.hair);player.position.set(0,0,13);player.rotation.y=Math.PI;resetMovementState();physics.onGround=true;cameraTarget.set(0,1.25,13);$('intro').classList.add('hidden');$('hud').classList.remove('hidden');closeOverlays();started=true;storyStep=0;progress=0;profile.met=[];profile.rescued=0;profile.completed=0;profile.miraculous=null;transformed=false;addClueMarkers();updateProfileUI();$('chapter-name').textContent='THE FIRST DAY';setObjective('Meet Alya near the school gates','Your first day at Françoise Dupont is underway. Find Alya and say hello.',0,1);showDialogue(profile.name,'Welcome to Françoise Dupont!','Alya waves from the courtyard. The sky is bright, but a strange breeze is picking up. Head over and introduce yourself.','LET’S GO');populateEpisodes();saveGame();}
function resumeGame(){if(!loadGame()){showToast('No saved adventure yet — start a new story first');return;}$('intro').classList.add('hidden');$('hud').classList.remove('hidden');started=true;resetMovementState();if(profile.position)player.position.set(profile.position.x||0,profile.position.y||0,profile.position.z??13);cameraTarget.set(player.position.x,player.position.y+1.25,player.position.z);if(profile.outfit){player.children[0].material.color.set(transformed?profile.miraculous?.color||profile.outfit:profile.outfit);player.children[5].material.color.copy(player.children[0].material.color);player.children[6].material.color.copy(player.children[0].material.color);}updateProfileUI();if(storyStep>=2&&storyStep<5)addClueMarkers();if(storyStep>=3){weatherActive=true;rain.visible=true;scene.background.set('#71849a');scene.fog.color.set('#71849a');scene.fog.density=.009;sun.intensity=1.35;cloudMat.opacity=.94;$('weather-name').textContent='STORM APPROACHING';}else{$('weather-name').textContent='CLEAR SKIES';}populateEpisodes();const objectives=[['Meet Alya near the school gates','Find Alya and introduce yourself.',0,1],['Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',profile.met.filter(n=>n!=='Alya Césaire').length,2],['Investigate the strange weather','Find the three unusual signs around the courtyard.',progress,3],['Help classmates find shelter','Check in with two classmates around the courtyard.',profile.rescued,2],['Watch the heroes protect Paris','Head toward Ladybug and Cat Noir near the school entrance.',1,1],['The storm has passed','Your new adventure is waiting.',1,1]];setObjective(...objectives[Math.min(storyStep,5)]);if(storyStep>=4)spawnHeroes();storyMessage('Adventure resumed');}
function populateEpisodes(){const list=$('episode-list');list.innerHTML='';episodeTitles.forEach((title,i)=>{const unlocked=i<=profile.completed;const tile=document.createElement('button');tile.className=`episode-tile ${i===0?'current':''} ${unlocked?'':'locked'}`;tile.innerHTML=`<b>${String(i+1).padStart(2,'0')} ${unlocked?'✦':'🔒'}</b><span>${title}</span>`;tile.disabled=!unlocked;tile.addEventListener('click',()=>{closeOverlays();if(i===0){showToast('Stormy Weather is ready to replay');}});list.appendChild(tile);});}
function closestTarget(){let best=null,bestDist=3.35;for(const obj of interactables){if(!obj.visible)continue;const d=player.position.distanceTo(obj.position);if(d<bestDist){best=obj;bestDist=d;}}for(const npc of npcs){const d=player.position.distanceTo(npc.position);if(d<bestDist){best=npc;bestDist=d;}}for(const hero of heroActors){const d=player.position.distanceTo(hero.position);if(d<bestDist){best=hero;bestDist=d;}}return best;}
function interact(){if(!started)return;const target=closestTarget();if(!target){showToast('Move closer to a classmate or glowing clue');return;}if(target.userData.kind==='marker'){removeMarker(target);if(storyStep===2){progress++;setObjective('Investigate the strange weather','Find the three unusual signs around the courtyard.',progress,3);if(progress>=3)startStorm();}return;}const name=target.userData.name;
 if(storyStep===0&&name==='Alya Césaire'){profile.met=['Alya Césaire'];storyStep=1;progress=0;setObjective('Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',0,2);showDialogue('Alya Césaire','A very strange breeze…','Welcome! I was just filming the clouds for the Ladyblog. They’re moving in the wrong direction. Maybe ask Marinette and Adrien if they noticed it too.','I’LL ASK AROUND');return;}
 if(storyStep===1&&['Marinette Dupain-Cheng','Adrien Agreste'].includes(name)){if(!profile.met.includes(name)){profile.met.push(name);progress=profile.met.filter(n=>n!=='Alya Césaire').length;setObjective('Say hello to your classmates','Meet Marinette and Adrien in the courtyard.',progress,2);showDialogue(name,name==='Marinette Dupain-Cheng'?'Did you feel that gust?':'The clouds are gathering fast.','The air feels unusually cold. You should check the courtyard for signs of what is coming.','TAKE A LOOK');}if(profile.met.includes('Marinette Dupain-Cheng')&&profile.met.includes('Adrien Agreste')){storyStep=2;progress=0;addClueMarkers();setObjective('Investigate the strange weather','Look for three unusual signs around the courtyard.',0,3);storyMessage('New objective: investigate the courtyard');}return;}
 if(storyStep===3&&target!==player){if(!target.userData.rescued){target.userData.rescued=true;profile.rescued++;target.position.x+=target.position.x>0?1.5:-1.5;setObjective('Help classmates find shelter','Check in with two classmates around the courtyard.',profile.rescued,2);showDialogue(name==='Classmate'?'Classmate':name,'Thanks for checking on us!','We’re heading inside. The heroes are dealing with the storm—everyone should stay clear of the gates.','KEEP GOING');if(profile.rescued>=2){storyStep=4;spawnHeroes();setObjective('Watch the heroes protect Paris','Head toward Ladybug and Cat Noir near the school entrance.',1,1);}}return;}
 if(storyStep===4&&['Ladybug','Cat Noir'].includes(name)){finishEpisode();return;}showDialogue(name,'A strange day at school','Everyone is keeping an eye on the sky.','OK');}
function handleDialogNext(){closeOverlays();if(storyStep===5){beginDiscovery();return;}}
function approachValue(current,target,maxDelta){return current<target?Math.min(current+maxDelta,target):Math.max(current-maxDelta,target);}
function lerpAngle(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2))-Math.PI;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;}
function resolvePlayerRotation(dx,dz,dt){if(Math.hypot(dx,dz)<.01)return;const target=Math.atan2(dx,dz)+Math.PI;player.rotation.y=lerpAngle(player.rotation.y,target,1-Math.exp(-14*dt));}
function readMoveInput(){
  const keyForward=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0);
  const keyRight=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  const forward=THREE.MathUtils.clamp(keyForward+(joystick.active?joystick.y:0),-1,1);
  const right=THREE.MathUtils.clamp(keyRight+(joystick.active?joystick.x:0),-1,1);
  const magnitude=Math.min(1,Math.hypot(forward,right));
  const inputDir=new THREE.Vector3();
  if(magnitude>.01){const f=new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));const r=new THREE.Vector3(Math.cos(camYaw),0,-Math.sin(camYaw));inputDir.addScaledVector(f,forward).addScaledVector(r,right).normalize();}
  return {forward,right,inputDir,magnitude,sprint:!!(keys.shift||keys.touch_sprint||magnitude>.86)};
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
  const ring=new THREE.Mesh(new THREE.RingGeometry(.32,.42,24),new THREE.MeshBasicMaterial({color:'#f8e7c8',transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.set(player.position.x,player.position.y+.03,player.position.z);scene.add(ring);
  let elapsed=0;
  const tick=()=>{elapsed+=.045;ring.scale.setScalar(1+elapsed*4.2);ring.material.opacity=Math.max(0,.6-elapsed*1.3);if(elapsed<.48)requestAnimationFrame(tick);else{scene.remove(ring);ring.geometry.dispose();ring.material.dispose();}};
  tick();
}
function resetMovementState(){
  physics.velocity.set(0,0,0);physics.vy=0;physics.onGround=false;physics.groundY=0;physics.jumpsLeft=1;physics.coyote=0;physics.jumpBuffer=0;physics.climb=null;physics.wall=null;physics.wallSlide=false;physics.swing=null;physics.staffTime=0;physics.staffCooldown=0;physics.landing=0;physics.airTime=0;physics.wallJumpLock=0;physics.moveBlend=0;physics.climbPhase=0;
  traversalLine.visible=false;anchorMarker.visible=false;staffMesh.visible=false;
  player.scale.setScalar(playerBaseScale);
  player.children.forEach((child,index)=>{if(index>=3)child.rotation.x=0;});
}
function jump(){if(!started)return;physics.jumpBuffer=.14;}
function performGroundJump(doubleJump=false){
  if(doubleJump){physics.vy=8.9;physics.jumpsLeft=Math.max(0,physics.jumpsLeft-1);showToast('Double jump');}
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
  const speed=Math.hypot(physics.velocity.x,physics.velocity.z),moving=speed>.35,sprinting=speed>7.2;
  const legs=[player.children[3],player.children[4]],arms=[player.children[5],player.children[6]];
  let legL=0,legR=0,armL=0,armR=0;
  if(physics.climb){
    const phase=physics.climbPhase;legL=Math.sin(phase)*.45;legR=-Math.sin(phase)*.45;armL=-Math.sin(phase)*.6-.3;armR=Math.sin(phase)*.6-.3;
  }else if(physics.swing){
    const t=now*.004;legL=.35+Math.sin(t)*.18;legR=.25-Math.sin(t)*.18;armL=-1.1;armR=-1.1;
  }else if(!physics.onGround){
    const rising=physics.vy>0;legL=rising?-.28:.22;legR=rising?.28:.15;armL=rising?-1:-.45;armR=rising?-1:-.45;
  }else if(moving){
    const phase=now*.001*(sprinting?12:8.5)*Math.min(1.25,speed/6.2),amp=Math.min(1,speed/10.4)*(sprinting?.72:.48);
    legL=Math.sin(phase)*amp;legR=-Math.sin(phase)*amp;armL=-Math.sin(phase)*amp*.85;armR=Math.sin(phase)*amp*.85;
  }
  const k=1-Math.exp(-13*dt);
  legs[0].rotation.x+=(legL-legs[0].rotation.x)*k;legs[1].rotation.x+=(legR-legs[1].rotation.x)*k;
  arms[0].rotation.x+=(armL-arms[0].rotation.x)*k;arms[1].rotation.x+=(armR-arms[1].rotation.x)*k;
  const squash=physics.landing;
  player.scale.set(playerBaseScale*(1+squash*.1),playerBaseScale*(1-squash*.18),playerBaseScale*(1+squash*.1));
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
  const maxSpeed=(sprint?10.4:6.2)*Math.max(.22,magnitude);
  const desiredX=inputLen>0?inputDir.x*maxSpeed:0,desiredZ=inputLen>0?inputDir.z*maxSpeed:0;
  const accel=(physics.onGround?48:17)*dt,decel=(physics.onGround?36:3)*dt;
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
function gameLoop(now){
  const dt=Math.min(.05,Math.max(0,(now-lastFrameTime)/1000));
  lastFrameTime=now;
  if(started){
    updatePlayerMovement(dt,now);
    abilityCooldown=Math.max(0,abilityCooldown-dt);
    saveTimer+=dt;
    if(saveTimer>=5){saveTimer=0;saveGame();}
  }
  for(const mote of motes){mote.position.y+=Math.sin(now*.0007+mote.userData.phase)*dt*.22;mote.position.x+=mote.userData.speed*dt*.16;if(mote.position.x>52)mote.position.x=-52;}
  for(const cloud of clouds){cloud.position.x+=cloud.userData.speed*dt;if(cloud.position.x>78)cloud.position.x=-78;}
  if(rain.visible){const positions=rainGeom.attributes.position;for(let i=0;i<rainCount;i++){const y=i*3+1;rainPos[y]-=24*dt;if(rainPos[y]<0)rainPos[y]=55;}positions.needsUpdate=true;}
  cameraUpdate(dt);
  renderer.render(scene,camera);
  if(!sceneReady){sceneReady=true;resolveSceneReady();}
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
function startNewGame(){profile={name:'Alex Morgan',personality:'Friendly',hair:'#34231f',outfit:'#263d65',miraculous:null,completed:0,met:[],rescued:0};started=false;transformed=false;$('name-input').value=profile.name;$('personality-input').value=profile.personality;$('outfit-input').selectedIndex=0;$('intro').classList.add('hidden');openOverlay('creation-overlay');}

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
  if(index===0){
    await renderer.compileAsync(scene,camera);
    if(renderer.getContext().isContextLost())throw new Error('The WebGL graphics context was lost.');
    return;
  }
  if(index===1){
    if(!school.isMesh||!school.geometry||!school.material)throw new Error('The school environment is incomplete.');
    return;
  }
  if(index===2){
    const characters=[player,...classmates];
    if(characters.some(character=>!character.children.some(child=>child.isMesh&&child.geometry)))throw new Error('A character could not be prepared.');
    return;
  }
  if(index===3){
    if(!clouds.length||!motes.length||!rain.geometry)throw new Error('The city animation systems are unavailable.');
    return;
  }
  await sceneReadyPromise;
  cameraUpdate(.016);
  renderer.render(scene,camera);
  if(renderer.getContext().isContextLost())throw new Error('The city could not be rendered.');
}
function begin_new_game(){
  if(loadingLocked)return;
  loadingLocked=true;
  closeOverlays();$('intro').classList.add('hidden');$('hud').classList.add('hidden');
  $('loading-screen').classList.remove('hidden');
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

  const manager=new THREE.LoadingManager();
  manager.onProgress=(_url,loaded,total)=>showLoadingProgress(total?loaded/total*100:0,loaded);
  const run=async()=>{
    try{
      for(let index=0;index<loadingStages.length;index++){
        const resource=`procedural://required/${index+1}`;
        manager.itemStart(resource);
        try{
          await verifyLoadingStage(index);
          manager.itemEnd(resource);
        }catch(error){
          manager.itemError(resource);
          manager.itemEnd(resource);
          throw error;
        }
      }
      clearInterval(loadingTipTimer);
      await new Promise(resolve=>setTimeout(resolve,300));
      await enter_school();
    }catch(error){
      clearInterval(loadingTipTimer);
      loadingLocked=false;
      $('loading-error-message').textContent='We couldn’t finish preparing Paris. Check your connection or graphics support, then try again.';
      $('loading-error').classList.remove('hidden');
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
  resetMovementState();
  physics.onGround=true;
  cameraTarget.set(0,1.25,13);
  transformed=false;
  weatherActive=false;
  rain.visible=false;
  scene.background.set('#a9c2d4');
  scene.fog.color.set('#a9c2d4');
  scene.fog.density=.0036;
  sun.intensity=3.2;
  camYaw=0;camPitch=.22;
  cameraUpdate(.016);

  profile={name:'Alex Morgan',personality:'Friendly',hair:'#34231f',outfit:'#263d65',miraculous:null,completed:0,met:[],rescued:0};
  storyStep=0;progress=0;started=false;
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
  started=true;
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
$('transform-close').addEventListener('click',()=>closeOverlays());
$('sound-toggle').addEventListener('click',()=>{audioOn=!audioOn;$('sound-toggle').textContent=audioOn?'♪':'♫';showToast(audioOn?'Sound on':'Sound off');});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',closeOverlays));
$('mission-button').addEventListener('click',()=>openOverlay('mission-overlay'));
$('track-button').addEventListener('click',()=>openOverlay('mission-overlay'));
$('mission-resume').addEventListener('click',closeOverlays);
$('episodes-button').addEventListener('click',()=>openOverlay('episodes-overlay'));
$('map-button').addEventListener('click',()=>openOverlay('map-overlay'));
addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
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
  });
  for(const eventName of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(eventName,()=>{
    if(action==='jump')keys.touch_jump=false;
    if(action==='climb'){keys.touch_climb=false;button.classList.remove('active');}
  });
});
addEventListener('blur',()=>{Object.keys(keys).forEach(key=>keys[key]=false);releaseJoystick();});
$('transform-button')?.addEventListener('click',()=>{});
populateEpisodes();cameraUpdate(1);renderer.render(scene,camera);

// The experience opens directly into loading, with no start/menu button required.
$('intro').classList.add('hidden');
$('hud').classList.add('hidden');
begin_new_game();
