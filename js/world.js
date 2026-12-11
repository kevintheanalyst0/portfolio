import * as THREE from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
THREE.Cache.enabled=true;  // one download per URL: every model points at the same colormap.png
// All models arrive in one gzip file (tools/pack_models.py): 0.35 MB in one request instead of 2.1 MB in 45.
// boot.js starts the download before three.js has even loaded; here it is unpacked into three.js's cache,
// so every GLTFLoader call below is answered from memory. If anything fails, models load one by one as before.
const pack=window.__pack??fetch('models/island.pack').then(r=>{if(!r.ok)throw new Error('pack '+r.status);return r.arrayBuffer()});
async function unpack(){
  const gz=await pack;
  const buf=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n=new DataView(buf).getUint32(0,true),idx=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));
  for(const [name,[o,l]] of Object.entries(idx))THREE.Cache.add(`models/${name}`,buf.slice(4+n+o,4+n+o+l));
  return Object.keys(idx);
}
const loadBar=p=>window.__progress?.(p);

const Q=new URLSearchParams(location.search);
const BG=0xF3EFE7;
const canvas=document.getElementById('world');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
window.__r=renderer;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(BG);scene.fog=new THREE.Fog(BG,34,80);
if(Q.has("debug"))window.__s=scene;
const camera=new THREE.PerspectiveCamera(32,innerWidth/innerHeight,.1,200);
scene.add(new THREE.HemisphereLight(0xffffff,0xd8cbb4,1.3));
const sun=new THREE.DirectionalLight(0xfff1dc,2.3);sun.castShadow=true;sun.position.set(-9,22,13);
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:70});sun.shadow.bias=-.0006;
scene.add(sun,sun.target);
const world=new THREE.Group();scene.add(world);  // everything on the island turns together
// focus: the zone on screen keeps full colour, the rest of the island washes toward the sky colour
const FOCUS={uFocus:{value:0},uAng:{value:0},uInv:{value:new THREE.Matrix4()},uRmin:{value:2.6},uWash:{value:new THREE.Color(BG)}};
function focusPatch(m){if(!m||m.userData.focus||!(m.isMeshStandardMaterial||m.isMeshBasicMaterial))return;m.userData.focus=true;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,FOCUS);
    sh.vertexShader='varying vec3 vFocusP;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 fp=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nfp=instanceMatrix*fp;\n#endif\nvFocusP=(modelMatrix*fp).xyz;}');
    sh.fragmentShader='uniform float uFocus;uniform float uAng;uniform float uRmin;uniform mat4 uInv;uniform vec3 uWash;varying vec3 vFocusP;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',
      '{vec3 lp=(uInv*vec4(vFocusP,1.0)).xyz;float a=atan(lp.z,lp.x);float d=abs(atan(sin(a-uAng),cos(a-uAng)));float r=length(lp.xz);\nfloat dim=smoothstep(.42,.8,d)*smoothstep(uRmin,uRmin+1.4,r)*uFocus;float g=dot(gl_FragColor.rgb,vec3(.299,.587,.114));\ngl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(g),uWash,.5),dim*.72);}\n#include <tonemapping_fragment>')};
  m.customProgramCacheKey=()=>'focus'}
// merge static meshes that share a material into one draw call each
function bake(list){world.updateMatrixWorld(true);const inv=world.matrixWorld.clone().invert();const by=new Map();
  for(const o of list){o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||Array.isArray(m.material))return;
    let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);
    for(const k of Object.keys(g.attributes)){const at=g.attributes[k];if(!(at.array instanceof Float32Array)||at.normalized||at.isInterleavedBufferAttribute){const n=at.count,sz=at.itemSize,f=new Float32Array(n*sz);for(let i=0;i<n;i++)for(let c=0;c<sz;c++)f[i*sz+c]=at.getComponent(i,c);g.setAttribute(k,new THREE.BufferAttribute(f,sz))}}
    if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    g.morphAttributes={};const mt=m.material,key=[mt.type,mt.color?.getHex(),mt.map?.uuid,mt.emissive?.getHex(),mt.emissiveIntensity,mt.roughness,mt.metalness,mt.transparent,mt.opacity,mt.flatShading,mt.side,mt.toneMapped,mt.vertexColors].join('|');if(!by.has(key))by.set(key,{gs:[],shadow:false,mat:mt});const e=by.get(key);e.gs.push(g);e.shadow||=m.castShadow});o.parent?.remove(o)}
  for(const {gs,shadow,mat} of by.values()){const g=mergeGeometries(gs,false);if(!g)continue;const mesh=new THREE.Mesh(g,mat);mesh.castShadow=shadow;mesh.receiveShadow=true;world.add(mesh)}}

// ---- loading and recolouring ----
const loader=new GLTFLoader();const cache={};
async function recolor(src,fn){
  const img=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src});
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
  const d=g.getImageData(0,0,c.width,c.height),p=d.data,col=new THREE.Color(),h={};
  for(let i=0;i<p.length;i+=4){col.setRGB(p[i]/255,p[i+1]/255,p[i+2]/255);col.getHSL(h);if(fn(col,h)){p[i]=col.r*255;p[i+1]=col.g*255;p[i+2]=col.b*255}}
  g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;return t;
}
const MAPS={};
const purple=h=>h.h>.62&&h.h<.9&&h.s>.06;
async function makeMaps(){
  // factory kit purple -> petrol blue
  const [f,t,b]=await Promise.all([recolor('models/factory/Textures/colormap.png',(c,h)=>{if(h.h>.6&&h.h<.84&&h.s>.12){c.setHSL(.54,Math.min(1,h.s*1.05),Math.min(.92,h.l*1.12));return true}}),
  // hex kit: no purple anywhere. Terrain rocks -> warm stone; building roofs -> terracotta
  recolor('models/hex/Textures/colormap.png',(c,h)=>{if(purple(h)){c.setHSL(.08,.09,Math.min(.86,h.l*1.08));return true}if(h.h>.03&&h.h<.13&&h.s>.35&&h.l>.45){c.setHSL(h.h+.015,h.s*.62,Math.min(.88,h.l*1.07));return true}}),
  recolor('models/hex/Textures/colormap.png',(c,h)=>{if(purple(h)){if(h.s>.3)c.setHSL(.025,.58,Math.min(.62,h.l*1.05));else c.setHSL(.08,.09,Math.min(.86,h.l*1.08));return true}})]);
  MAPS.factory=f;MAPS.terrain=t;MAPS.build=b;
}
const isBuilding=n=>/^(unit-(?!tree)|building-)/.test(n);
function load(kit,name){
  const u=`models/${kit}/${name}.glb`;
  return cache[u]??=loader.loadAsync(u).then(g=>{
    const map=kit==='factory'?MAPS.factory:kit==='hex'?(isBuilding(name)?MAPS.build:MAPS.terrain):null;
    g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(map){o.material=o.material.clone();o.material.map=map}}});return g.scene})
}
function size(o){return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())}
async function place(kit,name,{x=0,z=0,h=null,w=null,ry=0,y=null,parent=world}={}){
  const o=(await load(kit,name)).clone(true);
  const s=size(o);const k=h?h/s.y:w?w/Math.max(s.x,s.z):1;o.scale.setScalar(k);
  o.position.set(x,y??TOP,z);o.rotation.y=ry;parent.add(o);return o;
}

// ---- small helpers: primitives, labels, boards ----
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
const MAT={wood:M(0xCC9C64,{roughness:.75}),dark:M(0x3A3F47),white:M(0xFBFAF7,{roughness:.5}),
  pin:M(0x1FA2B8,{emissive:0x0d6070,emissiveIntensity:.25}),skin:M(0xE9B990),blue:M(0x2E6FB5),orange:M(0xF29A3A),yellow:M(0xF2C14E),
  cloud:M(0xFFFFFF,{roughness:1}),glow:new THREE.MeshBasicMaterial({color:0x3FD3E6}),glass:M(0x2B4F63,{roughness:.2,metalness:.3}),amber:M(0xF2B33D,{emissive:0xF2B33D,emissiveIntensity:.6})};
function box(w,h,d,mat,x=0,y=0,z=0,parent=world){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function cyl(r1,r2,h,mat,x,y,z,parent){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,20),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function texLoad(u){const t=new THREE.TextureLoader().load(u);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function labelTex(text,{w=256,h=128,bg='#ffffff',fg='#17181C',size=56,radius=18}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  g.fillStyle=bg;g.beginPath();g.roundRect(0,0,w,h,radius);g.fill();
  g.fillStyle=fg;g.font=`600 ${size}px "Inter Tight","Segoe UI",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function sprite(tex,w,h,parent){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthWrite:false}));s.scale.set(w,h,1);parent.add(s);return s}
// a screen on two posts, in a district's local frame (front = +z)
function board(parent,tex,x,z,ry,w,h,y0){
  const g=new THREE.Group();g.position.set(x,TOP,z);g.rotation.y=ry;parent.add(g);(parent.userData.boards??=[]).push(g);
  box(.06*W,y0+h*.5,.06*W,MAT.dark,-w*.36,(y0+h*.5)/2,0,g);box(.06*W,y0+h*.5,.06*W,MAT.dark,w*.36,(y0+h*.5)/2,0,g);
  box(w+.08*W,h+.08*W,.06*W,MAT.dark,0,y0+h/2,-.03*W,g);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texLoad(tex),toneMapped:false}));s.position.set(0,y0+h/2,.005*W);g.add(s);
  g.updateMatrixWorld(true);return s.getWorldPosition(new THREE.Vector3());
}
// glowing dots travelling along a curve: data moving into a screen
const pulses=[];
function flow(a,b,lift,n=2,speed=.35){
  const mid=a.clone().lerp(b,.5);mid.y+=lift;const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.012*W,5,false),new THREE.MeshBasicMaterial({color:0x7ADBE8,transparent:true,opacity:.5})));
  for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.05*W,10,8),MAT.glow);world.add(m);pulses.push({m,curve,off:i/n,speed})}
}

// ---- island layout (hex grid) ----
let W=1,D=1,TOP=0,POINTY=true;
const hexPos=(q,r)=>POINTY?new THREE.Vector3(W*(q+r/2),0,D*.75*r):new THREE.Vector3(W*.75*q,0,D*(r+q/2));
const ring=(q,r)=>(Math.abs(q)+Math.abs(r)+Math.abs(-q-r))/2;
function rnd(a,b){const s=Math.sin(a*91.7+b*47.3)*43758.5;return s-Math.floor(s)}
// the four districts sit on the four sides of the island; scrolling flies the camera around it
const DIST={bramvel:[-5,0],tower:[0,-5],auto:[5,-5],tools:[5,0]};
// six zones, one per side of the hexagon, each with its own ground. The village holds the other projects; the ruins greet you on the landing
const ZONE_POS={...DIST,village:[0,5],ruins:[-5,5]};
const zoneOf=(q,r)=>{const p=hexPos(q,r);let best='ruins',bd=9;for(const [k,[a,b]] of Object.entries(ZONE_POS)){const c=hexPos(a,b);const d=Math.abs(Math.atan2(p.x*c.z-p.z*c.x,p.x*c.x+p.z*c.z));if(d<bd){bd=d;best=k}}return best};
const OTHERS=[['Context Hub','shared memory for my AIs','unit-mansion'],['Lumet','personal finance','unit-house'],['Brennel','game planner','unit-tower'],['Toby','smart home','building-house'],
  ['Estela','PDF to audiobook','unit-mill'],['Pulse','usage meter','building-market'],['Home server','self-hosted services','building-farm']];
const animated=[],belts=[],rising=[],ships=[],clouds=[],pins=[],docs=[],walkers=[];let COSTS=[];
const DGROUPS=[];const RAD={};let RR=5;  // district distance from centre; ring road radius
const nearAny=(q,r,k=1)=>Object.values(DIST).some(([a,b])=>ring(q-a,r-b)<=k);
const LV=(q,r)=>{const d=ring(q,r);if(d>=4||nearAny(q,r,1))return 0;if(d<=1)return 3;if(d===2)return 2;return rnd(q+7,r)<.35?2:1};
const yAt=(q,r)=>LV(q,r)*2*TOP;
const angOf=(q,r)=>{const p=hexPos(q,r);return Math.atan2(p.z,p.x)};
// the other projects all live in the village zone
function pickSpots(n){
  const cand=[];for(let q=-7;q<=7;q++)for(let r=-7;r<=7;r++){const d=ring(q,r);if(d<3||d>6||zoneOf(q,r)!=='village')continue;{const p=hexPos(q,r);if(Math.abs(Math.hypot(p.x,p.z)-RR)<.9*W)continue}cand.push([q,r])}
  const out=[];
  while(out.length<n&&cand.length){let best=cand[0],bd=-1;for(const c of cand){const m=out.length?Math.min(...out.map(o=>ring(c[0]-o[0],c[1]-o[1]))):9-ring(...c);if(m>bd){bd=m;best=c}}out.push(best);cand.splice(cand.indexOf(best),1)}
  return out;
}
// each district is built in its own frame: +z faces its camera, +x is to the right on screen
function district(key){
  const c=hexPos(...DIST[key]);RAD[key]=Math.hypot(c.x,c.z);
  const g=new THREE.Group();g.position.copy(c);g.rotation.y=Math.atan2(c.x,c.z);world.add(g);g.updateMatrixWorld(true);DGROUPS.push(g);
  return g;
}
const L=(g,x,y,z)=>g.localToWorld(new THREE.Vector3(x,y,z));

// ---- zone themes: tinted ground, lava, smoke, embers, palms, autumn trees, crystals, drones ----
const TINT={chrome:0xF4F8FC,ash:0x8F8A85,basalt:0x524744,autumn:0xFFB868,lagoon:0xB4FFF0};
const LAVA=new THREE.MeshStandardMaterial({color:0xFF6A1A,emissive:0xFF5A14,emissiveIntensity:1.4,roughness:.4,toneMapped:false});
const tcache={};
function tinted(o,key){o.traverse(m=>{if(!m.isMesh)return;if(key==='lava'){m.material=LAVA;return}
  m.material=tcache[m.material.uuid+key]??=(()=>{const c=m.material.clone();c.color.multiply(new THREE.Color(TINT[key]));return c})()})}
const SPH=new THREE.SphereGeometry(1,10,8);
const smokes=[],embers=[],drones=[],floaters=[],glows=[];
function smoke(x,y,z,{n=6,col=0xEEEEEE,size=.16,rise=1.5,speed=.22}={}){for(let i=0;i<n;i++)smokes.push({x,y,z,col,off:i/n,size:size*W,rise:rise*W,speed})}
function ember(x,y,z,i){embers.push({x,y,z,off:rnd(i,4),speed:.3+rnd(i,5)*.25,dx:(rnd(i,6)-.5)*.4*W,col:0xFFB347})}
let smokeIM=null,emberPts=null;const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_p=new THREE.Vector3();
function buildParticles(){
  smokeIM=new THREE.InstancedMesh(SPH,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:.62,depthWrite:false}),smokes.length);
  smokes.forEach((s,i)=>smokeIM.setColorAt(i,new THREE.Color(s.col)));smokeIM.frustumCulled=false;world.add(smokeIM);
  const pos=new Float32Array(embers.length*3),col=new Float32Array(embers.length*3);embers.forEach((e,i)=>{const c=new THREE.Color(e.col);col.set([c.r,c.g,c.b],i*3)});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  emberPts=new THREE.Points(g,new THREE.PointsMaterial({size:.07*W,vertexColors:true,transparent:true,opacity:.95,depthWrite:false}));emberPts.frustumCulled=false;world.add(emberPts)}
const offRoad=p=>Math.abs(Math.hypot(p.x,p.z)-RR)>.75*W;
function spread(list,n,minD){const out=[];for(const t of list){if(out.length>=n)break;if(out.every(o=>Math.hypot(o.p.x-t.p.x,o.p.z-t.p.z)>minD*W))out.push(t)}return out}
const byV=a=>[...a].sort((x,y)=>y.v-x.v);
function palm(x,y,z,s,ry){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);world.add(g);
  const bark=M(0xA77B52,{roughness:.9}),leaf=M(0x4F9A43,{roughness:.7,flatShading:true});let px=0,py=0;
  for(let i=0;i<6;i++){const sg=cyl(.055*W*(1-i*.08),.065*W*(1-i*.08),.2*W,bark,px,py+.1*W,0,g);sg.rotation.z=-i*.06;px+=i*.018*W;py+=.19*W}
  for(let k=0;k<7;k++){const a=k/7*Math.PI*2;const f=new THREE.Group();f.position.set(px,py,0);f.rotation.y=a;g.add(f);
    const b=box(.5*W,.02*W,.13*W,leaf,.24*W,-.04*W,0,f);b.rotation.z=-.45}
  for(const a of [0,2.1,4.2]){const c=new THREE.Mesh(SPH,M(0x6B4A2E));c.scale.setScalar(.045*W);c.position.set(px+Math.cos(a)*.06*W,py-.05*W,Math.sin(a)*.06*W);g.add(c)}}
function crystal(x,y,z,s,col){const g=new THREE.Group();g.position.set(x,y,z);world.add(g);
  const mat=new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.45,roughness:.2,metalness:.1,flatShading:true,transparent:true,opacity:.92});glows.push(mat);
  for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.1*W,0),mat);m.scale.set(1,2.4+rnd(i,s*9)*1.2,1);m.position.set((rnd(i,1)-.5)*.22*W,.2*W,(rnd(i,2)-.5)*.22*W);m.rotation.set((rnd(i,3)-.5)*.6,rnd(i,4)*3,(rnd(i,5)-.5)*.6);m.scale.multiplyScalar(s*(i?.7:1));m.castShadow=true;g.add(m)}return g}
function decorate(ZT){
  // futuristic: cool light posts, a holo ring over the skyline, drones
  for(const t of spread(byV(ZT.bramvel.filter(t=>!t.near&&offRoad(t.p))),14,1.1)){const y=t.p.y+TOP;
    cyl(.035*W,.045*W,.8*W,MAT.white,t.p.x+.2*W,y+.4*W,t.p.z,world);const b=new THREE.Mesh(new THREE.CylinderGeometry(.06*W,.06*W,.22*W,12),MAT.glow);b.position.set(t.p.x+.2*W,y+.9*W,t.p.z);world.add(b)}
  {const g=DGROUPS[0];const ringM=new THREE.MeshBasicMaterial({color:0x5FE0EE,transparent:true,opacity:.75});
   const r1=new THREE.Mesh(new THREE.TorusGeometry(1.0*W,.025*W,8,64),ringM);r1.rotation.x=Math.PI/2;const h1=new THREE.Group();h1.position.set(-.4*W,TOP+2.5*W,0);h1.add(r1);g.add(h1);h1.userData.spin=.4;animated.push(h1);
   const r2=new THREE.Mesh(new THREE.TorusGeometry(.75*W,.015*W,8,64),ringM);r2.rotation.x=Math.PI/2+.25;const h2=new THREE.Group();h2.position.copy(h1.position);h2.position.y+=.15*W;h2.add(r2);g.add(h2);h2.userData.spin=-.6;animated.push(h2);
   for(let i=0;i<3;i++){const d=new THREE.Group();g.add(d);box(.2*W,.06*W,.2*W,MAT.white,0,0,0,d);
     for(const [x,z] of [[-.13,-.13],[.13,-.13],[-.13,.13],[.13,.13]]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.07*W,.07*W,.01*W,12),MAT.dark);r.position.set(x*W,.04*W,z*W);d.add(r)}
     const l=new THREE.Mesh(SPH,MAT.glow);l.scale.setScalar(.03*W);l.position.y=-.04*W;d.add(l);drones.push({o:d,r:(1.3+i*.35)*W,h:TOP+(1.6+i*.35)*W,ph:i*2.1,sp:(.35+i*.1)*(i%2?-1:1),cx:-.4*W})}}
  // industrial: brick smokestacks and tanks, dark smoke
  {const brick=M(0xB4634A,{roughness:.85}),band=MAT.white;
   for(const t of spread(ZT.tower.filter(t=>!t.near&&t.lv===0&&offRoad(t.p)&&t.d>=4),4,1.9)){const y=t.p.y+TOP,hh=(1.3+t.v*.6)*W;
     cyl(.14*W,.19*W,hh,brick,t.p.x,y+hh/2,t.p.z,world);cyl(.15*W,.15*W,.07*W,band,t.p.x,y+hh*.82,t.p.z,world);cyl(.165*W,.15*W,.06*W,MAT.dark,t.p.x,y+hh,t.p.z,world);
     smoke(t.p.x,y+hh+.05*W,t.p.z,{n:4,col:0xC9C5C0,size:.1,rise:1.1})}
   for(const t of spread(ZT.tower.filter(t=>!t.near&&t.lv>0),3,1.3)){const y=t.p.y+TOP;cyl(.32*W,.32*W,.42*W,M(0xD9DDE0,{roughness:.4,metalness:.3}),t.p.x,y+.21*W,t.p.z,world);
     const dome=new THREE.Mesh(new THREE.SphereGeometry(.32*W,16,8,0,Math.PI*2,0,Math.PI/2),M(0xD9DDE0,{roughness:.4,metalness:.3}));dome.position.set(t.p.x,y+.42*W,t.p.z);dome.castShadow=true;world.add(dome)}}
  // futuristic: a glowing ring on the ground round the skyline and glass domes
  {const g=DGROUPS[0];const gl=new THREE.Mesh(new THREE.RingGeometry(1.62*W,1.68*W,72),new THREE.MeshBasicMaterial({color:0x5FE0EE,side:THREE.DoubleSide}));gl.rotation.x=-Math.PI/2;gl.position.set(-.3*W,TOP+.02*W,0);g.add(gl);
   const glass=M(0xBFE6EE,{roughness:.1,metalness:.2,transparent:true,opacity:.7});
   for(const t of spread(ZT.bramvel.filter(t=>!t.near&&offRoad(t.p)).sort((a,b)=>a.v-b.v),4,1.6)){const dm=new THREE.Mesh(new THREE.SphereGeometry(.38*W,20,10,0,Math.PI*2,0,Math.PI/2),glass);dm.position.set(t.p.x,t.p.y+TOP,t.p.z);world.add(dm);
     cyl(.4*W,.4*W,.05*W,MAT.white,t.p.x,t.p.y+TOP+.02*W,t.p.z,world);const c=new THREE.Mesh(SPH,MAT.glow);c.scale.setScalar(.08*W);c.position.set(t.p.x,t.p.y+TOP+.15*W,t.p.z);world.add(c)}}
  // industrial: stacked shipping containers
  {const CC=[0xC8553D,0x2E6F8E,0xE0A33B,0x5E8C61];
   for(const [i,t] of spread(ZT.tower.filter(t=>!t.near&&offRoad(t.p)&&t.lv===0).sort((a,b)=>a.v-b.v),4,1.4).entries()){const y=t.p.y+TOP;
     for(let k=0;k<3;k++){const cbox=box(.5*W,.2*W,.22*W,M(CC[(i+k)%4],{roughness:.7}),t.p.x+(k===2?.12*W:0),y+.1*W+(k===2?.2*W:0),t.p.z+(k===1?.24*W:0),world);cbox.rotation.y=t.v*3}}}
  // lava forge: a smoking volcano behind the robots, glowing pools, rising embers
  {const lava=ZT.auto.filter(t=>t.n==='water');lava.forEach((t,i)=>{for(let k=0;k<3;k++)ember(t.p.x+(rnd(i,k)-.5)*.5*W,t.p.y+TOP*.9,t.p.z+(rnd(k,i)-.5)*.5*W,i*3+k)});
   const c=hexPos(...DIST.auto),dir=new THREE.Vector3(-c.x,0,-c.z).normalize();
   const cand=ZT.auto.filter(t=>!t.near&&t.d>=2&&t.d<=3).sort((a,b)=>new THREE.Vector3(b.p.x,0,b.p.z).normalize().dot(c.clone().normalize())-new THREE.Vector3(a.p.x,0,a.p.z).normalize().dot(c.clone().normalize()));
   const t=cand[0];if(t){const y=t.p.y+TOP;const vg=new THREE.CylinderGeometry(.28*W,1.0*W,1.5*W,14,5,true);const pv=vg.attributes.position;for(let i=0;i<pv.count;i++){const k=1+(rnd(i,11)-.5)*.2;pv.setX(i,pv.getX(i)*k);pv.setZ(i,pv.getZ(i)*k)}vg.computeVertexNormals();
     const vol=new THREE.Mesh(vg,M(0x4A403C,{roughness:.95,flatShading:true}));vol.position.set(t.p.x,y+.75*W,t.p.z);vol.castShadow=vol.receiveShadow=true;world.add(vol);
     const crater=new THREE.Mesh(new THREE.CircleGeometry(.27*W,14),LAVA);crater.rotation.x=-Math.PI/2;crater.position.set(t.p.x,y+1.44*W,t.p.z);world.add(crater);
     for(let k=0;k<4;k++){const a=k/4*Math.PI*2+.4;const st=box(.07*W,.9*W,.03*W,LAVA,t.p.x+Math.cos(a)*.62*W,y+.95*W,t.p.z+Math.sin(a)*.62*W,world);st.lookAt(t.p.x,y+.95*W,t.p.z);st.rotateX(-.45)}
     const pl=new THREE.PointLight(0xFF6A20,3,2.2*W,2);pl.position.set(t.p.x,y+1.8*W,t.p.z);world.add(pl);glows.push({set emissiveIntensity(v){pl.intensity=2+v*3}});
     smoke(t.p.x,y+1.5*W,t.p.z,{n:6,col:0x8E8782,size:.15,rise:1.6,speed:.16});
     for(let k=0;k<10;k++)ember(t.p.x+(rnd(k,2)-.5)*.3*W,y+1.45*W,t.p.z+(rnd(k,3)-.5)*.3*W,100+k)}}
  // autumn woods: instanced trees in reds, oranges and golds
  {const spots=[];ZT.tools.filter(t=>!t.near&&t.n==='grass').forEach((t,i)=>{const k=t.v<.55?4:t.v<.8?2:1;for(let j=0;j<k;j++){const x=t.p.x+(rnd(i,j)-.5)*.6*W,z=t.p.z+(rnd(j,i+5)-.5)*.6*W;if(Math.abs(Math.hypot(x,z)-RR)<.45*W)continue;spots.push([x,t.p.y+TOP,z,.75+rnd(i,j+9)*.5,rnd(i,j+2)])}});
   const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.03*W,.045*W,.3*W,6),M(0x7A5236),spots.length);
   const can=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.2*W,0),M(0xFFFFFF,{roughness:.8,flatShading:true}),spots.length);
   const COLS=[0xE36E2C,0xD2452A,0xF0B23A,0xC8582B,0xE8902F],mm=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),col=new THREE.Color();
   spots.forEach(([x,y,z,s,v],i)=>{mm.compose(new THREE.Vector3(x,y+.15*W*s,z),q,sc.set(s,s,s));trunk.setMatrixAt(i,mm);
     q.setFromEuler(new THREE.Euler(0,v*6,0));mm.compose(new THREE.Vector3(x,y+.42*W*s,z),q,sc.set(s,s*1.15,s));can.setMatrixAt(i,mm);can.setColorAt(i,col.setHex(COLS[Math.floor(v*COLS.length)]));q.identity()});
   for(const m of [trunk,can]){m.castShadow=m.receiveShadow=true;world.add(m)}
   {const lit=[];ZT.tools.filter(t=>!t.near).forEach((t,i)=>{for(let j=0;j<5;j++){const x=t.p.x+(rnd(i,j+20)-.5)*.8*W,z=t.p.z+(rnd(j+20,i)-.5)*.8*W;if(Math.abs(Math.hypot(x,z)-RR)>.3*W)lit.push([x,t.p.y+TOP+.01*W,z,rnd(i,j+30)])}});
    const lm=new THREE.InstancedMesh(new THREE.CircleGeometry(.07*W,5),M(0xFFFFFF,{roughness:.9,side:THREE.DoubleSide}),lit.length);
    lit.forEach(([x,y,z,v],i)=>{mm.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,v*6)),sc.set(1,1,1));lm.setMatrixAt(i,mm);lm.setColorAt(i,col.setHex(COLS[Math.floor(v*5)]))});lm.receiveShadow=true;world.add(lm)}
   // a few falling leaves
   for(let i=0;i<14;i++){const t=ZT.tools[Math.floor(rnd(i,7)*ZT.tools.length)];
     embers.push({x:t.p.x,y:t.p.y+TOP+.9*W,z:t.p.z,off:rnd(i,8),speed:.12+rnd(i,9)*.08,dx:(rnd(i,10)-.5)*.6*W,fall:true,col:COLS[i%5]})}}
  // tropical lagoon: palms on the sand
  for(const t of spread(byV(ZT.village.filter(t=>!t.near&&t.n!=='water'&&offRoad(t.p))),22,.9)){palm(t.p.x+(t.v-.5)*.3*W,t.p.y+TOP,t.p.z,.85+t.v*.4,t.v*9)}
  // enchanted ruins: crystal clusters and small floating islets
  {const ru=ZT.ruins.filter(t=>!t.near&&t.n!=='water'&&offRoad(t.p));
   spread(byV(ru),11,1.0).forEach((t,i)=>crystal(t.p.x,t.p.y+TOP,t.p.z,.9+t.v*.5,i%3?0x6FE3D4:0xF4D27A));
   spread([...ru].sort((a,b)=>a.v-b.v),3,2).forEach((t,i)=>{const g=new THREE.Group();g.position.set(t.p.x,t.p.y+TOP+(1.7+i*.4)*W,t.p.z);world.add(g);
     const rk=new THREE.Mesh(new THREE.ConeGeometry(.35*W,.6*W,7),M(0x8A8178,{flatShading:true}));rk.rotation.x=Math.PI;rk.position.y=-.3*W;rk.castShadow=true;g.add(rk);
     cyl(.36*W,.36*W,.08*W,M(0x7DBA5A,{flatShading:true}),0,.0,0,g);const cr=crystal(0,0,0,.7,0x6FE3D4);world.remove(cr);cr.position.set(0,.04*W,0);g.add(cr);floaters.push({g,base:g.position.y,ph:i*1.7})})}
}

let ZT;
async function build(){
  const [,packed]=await Promise.all([makeMaps(),unpack().catch(e=>console.warn('model pack failed, loading one by one',e))]);loadBar(.9);
  // read every model now, side by side; the steps below then find each one ready instead of reading it in turn
  for(const f of packed??[]){const [kit,name]=f.replace(/\.glb$/,'').split('/');load(kit,name)}
  const g0=await load('hex','grass');const s=size(g0);W=s.x;D=s.z;TOP=s.y;POINTY=s.z>=s.x;RR=6.8*W;
  const spots=pickSpots(OTHERS.length);const spotSet=new Set(spots.map(p=>p.join()));
  const jobs=[],cliffs=[];ZT={bramvel:[],tower:[],auto:[],tools:[],village:[],ruins:[]};
  // every zone gets its own world: futuristic (Bramvel), industrial (Tower), lava forge (Automations), autumn woods (Toolbox), tropical lagoon (village), enchanted ruins (landing)
  const STONE_T={bramvel:'chrome',tower:'ash',auto:'basalt'};
  for(let q=-9;q<=9;q++)for(let r=-9;r<=9;r++){
    const d=ring(q,r);if(d>9)continue;
    const near=nearAny(q,r)||spotSet.has(q+','+r),z=zoneOf(q,r);
    let n='grass',v=rnd(q,r),tree=false,tint=null;
    const p=hexPos(q,r),lv=LV(q,r);
    if(d>=8&&Math.hypot(p.x,p.z)<RR+.95*W){n='sand';tint=z==='auto'?'basalt':z==='tower'?'ash':null}  // the beach always reaches under the road
    else if(d>=8)n=v<.07?'water-rocks':'water';
    else if(d===7){n=v<.18?'sand-rocks':'sand';tint=z==='auto'?'basalt':z==='tower'?'ash':null}
    else if(q===0&&r===0)n='stone-mountain';
    else if(lv===3&&!near){n='stone-hill';tint=STONE_T[z]??null}
    else if(z==='bramvel'){n='stone';tint='chrome'}
    else if(z==='tower'){n=near?'stone':v<.2?'stone-rocks':v<.32?'dirt':'stone';tint='ash'}
    else if(z==='auto'){n=near?'stone':(v<.42&&!lv)?'water':v<.6?'stone-rocks':'stone';tint=n==='water'?'lava':'basalt'}
    else if(z==='tools'){n=near?'dirt-lumber':'grass';tint=near?null:'autumn'}
    else if(z==='village'){n=near?'sand':(v<.34&&d>=4&&!lv)?'water':v<.3?'sand-rocks':'sand';if(n==='water')tint='lagoon'}
    else {n=(ring(q+4,r-4)<=1&&d>=4)?'water':v<.28?'grass-forest':v<.36?'stone-hill':'grass';tree=v>.88}
    if(lv>0)cliffs.push([p.x,p.z,lv*2*TOP,z]);
    p.y=lv*2*TOP;
    if(d<=6&&!(q===0&&r===0))ZT[z].push({p,lv,near,v,d,n});
    const wet=n==='water'||n==='water-rocks';
    jobs.push(load('hex',n).then(m=>{const t=m.clone(true);t.userData.tile=true;if(tint)tinted(t,tint);t.position.copy(p);if(wet&&d>=8){t.position.y=-TOP*.35}world.add(t)}));
    if(tree&&n.startsWith('grass')&&d<=6&&Math.abs(Math.hypot(p.x,p.z)-RR)>.7*W)jobs.push(place('hex','unit-tree',{x:p.x+.15,z:p.z-.1,h:W*.55,y:TOP+p.y}));
  }
  await Promise.all(jobs);loadBar(.95);
  {const geo=new THREE.CylinderGeometry(W/Math.sqrt(3)*1.0,W/Math.sqrt(3)*1.0,1,6,1);geo.translate(0,.5,0);
   const CC={bramvel:0xD9E0E6,tower:0x96918B,auto:0x4E4440,tools:0xB89E7E,village:0xE4D2AA,ruins:0xBDB2A2};
   const im=new THREE.InstancedMesh(geo,M(0xFFFFFF,{roughness:.9,flatShading:true}),cliffs.length);const mm=new THREE.Matrix4(),cc=new THREE.Color();
   cliffs.forEach(([x,z,h,zn],i)=>{mm.makeScale(1,h,1);mm.setPosition(x,0,z);im.setMatrixAt(i,mm);im.setColorAt(i,cc.setHex(CC[zn]))});im.castShadow=im.receiveShadow=true;world.add(im);}
  {const road=new THREE.Mesh(new THREE.RingGeometry(RR-.2*W,RR+.2*W,120,1),M(0xE6D6B8,{roughness:.9}));road.rotation.x=-Math.PI/2;road.position.y=TOP+.012*W;road.receiveShadow=true;world.add(road);
   const dash=new THREE.Mesh(new THREE.RingGeometry(RR-.015*W,RR+.015*W,120,1),M(0xFFFFFF,{roughness:.9}));dash.rotation.x=-Math.PI/2;dash.position.y=TOP+.016*W;world.add(dash);}
  buildRider();buildBalloon();
  buildBase();
  await place('hex','stone-mountain',{x:0,z:0,w:2.4*W,y:TOP+3*2*TOP-.05*W});
  {const c=hexPos(-5,5);const out=new THREE.Vector3(c.x,0,c.z).normalize(),side=new THREE.Vector3(-out.z,0,out.x);
   const at=(f,s2)=>c.clone().addScaledVector(out,f*W).addScaledVector(side,s2*W);
   let p=at(-.3,-1.2);await place('hex','building-wizard-tower',{x:p.x,z:p.z,w:1.0*W,ry:.4});
   p=at(.4,1.3);await place('hex','building-castle',{x:p.x,z:p.z,w:1.1*W,ry:2.1});
   p=at(.9,-.1);await place('hex','building-tower',{x:p.x,z:p.z,w:.6*W,ry:1.2});}

  // ---------- Bramvel: a skyline rises and feeds a forecast board ----------
  {const g=district('bramvel');
  const sky=[['building-skyscraper-a',-.3,-.4,2.1],['building-skyscraper-b',.55,-.65,1.7],['building-skyscraper-c',-1.1,-.15,1.5],['building-skyscraper-d',-.2,.5,1.85],
             ['building-skyscraper-e',-1.0,.6,1.3],['building-a',.7,.15,.7],['building-c',-1.6,-.75,.75],['building-f',.25,-1.25,.6],['building-h',-.75,-1.2,.75]];
  const tops=[];
  for(const [n,x,z,h] of sky){const o=await place('city',n,{x:x*W,z:z*W,h:h*W,ry:[0,Math.PI/2][Math.round(rnd(x,z))],parent:g});o.userData.full=o.scale.y;o.scale.y=.001;rising.push(o);if(h>1.4)tops.push(L(g,x*W,TOP+h*W,z*W))}
  const bc=board(g,'tex/forecast.png',1.45*W,.55*W,-.25,1.5*W,.95*W,.5*W);
  tops.forEach((p,i)=>flow(p,bc.clone().add(new THREE.Vector3(0,(.2-i*.12)*W,0)),.6*W,2,.28+i*.05));}

  // ---------- Cost Control Tower: parts pick up costs on the line, the tower shows them live ----------
  {const g=district('tower');
  await place('factory','hopper-high-round',{x:-1.45*W,z:.3*W,h:.85*W,parent:g});
  await place('factory','machine',{x:1.0*W,z:.35*W,w:.6*W,ry:-Math.PI/2,parent:g});
  const crane=await place('factory','crane',{x:.1*W,z:-.75*W,h:1.3*W,parent:g});crane.userData.spin=.35;animated.push(crane);
  const belt=await place('factory','conveyor-long',{x:-.2*W,z:.35*W,w:1.75*W,parent:g});
  const top=new THREE.Box3().setFromObject(belt).max.y-g.position.y;
  COSTS=['$412','$736','$1,018','$1,284'].map(t=>labelTex(t,{w:220,h:96,size:50}));
  for(let i=0;i<4;i++){const b=await place('factory','box-small',{z:.35*W,w:.22*W,y:top,parent:g});
    belts.push({o:b,x0:-1.05*W,len:1.65*W,off:i/4,speed:.15,tag:sprite(COSTS[0],.42*W,.18*W,g)})}
  // the control tower: mast, glass cab, amber ring, turning dish
  const tw=new THREE.Group();tw.position.set(-.85*W,TOP,-.75*W);g.add(tw);
  cyl(.3*W,.36*W,.15*W,MAT.dark,0,.075*W,0,tw);cyl(.12*W,.16*W,1.7*W,MAT.white,0,.95*W,0,tw);cyl(.36*W,.3*W,.08*W,MAT.white,0,1.82*W,0,tw);
  cyl(.34*W,.38*W,.3*W,MAT.glass,0,2.01*W,0,tw);cyl(.4*W,.36*W,.07*W,MAT.white,0,2.19*W,0,tw);cyl(.355*W,.355*W,.03*W,MAT.amber,0,1.88*W,0,tw);
  const dish=new THREE.Group();dish.position.y=2.23*W;tw.add(dish);const dm=cyl(.16*W,.04*W,.06*W,MAT.white,.06*W,.12*W,0,dish);dm.rotation.z=.9;
  dish.userData.spin=1.1;animated.push(dish);
  const tc=board(g,'tex/dash.png',1.15*W,-.65*W,-.2,1.6*W,1.0*W,.45*W);
  flow(L(g,.65*W,top+.2*W,.35*W),tc,.6*W,3,.4);
  flow(L(g,-.85*W,TOP+2.3*W,-.75*W),tc.clone().add(new THREE.Vector3(0,.3*W,0)),.4*W,2,.3);}

  // ---------- Automations: invoices ride the belt past two robots and come out checked ----------
  {const g=district('auto');
  const belt=await place('factory','conveyor-long',{x:0,z:.15*W,w:2.0*W,parent:g});
  const top=new THREE.Box3().setFromObject(belt).max.y-g.position.y;
  const a1=await place('factory','robot-arm-a',{x:-.35*W,z:-.45*W,h:1.05*W,parent:g});a1.userData.sway=1;animated.push(a1);
  const a2=await place('factory','robot-arm-b',{x:.45*W,z:.75*W,h:1.0*W,ry:Math.PI,parent:g});a2.userData.sway=-1.3;animated.push(a2);
  for(const [n,x,z,w,sp] of [['cog-a',-1.25,-.7,.55,.9],['cog-b',-.8,-.95,.4,-1.4]]){const c=await place('factory',n,{x:x*W,z:z*W,w:w*W,parent:g});c.userData.spin=sp;animated.push(c)}
  await place('factory','machine-fortified',{x:-1.35*W,z:.15*W,w:.55*W,ry:Math.PI/2,parent:g});
  const docTex=texLoad('tex/doc.png'),okTex=labelTex('✓',{w:96,h:96,bg:'#2FBF7A',fg:'#ffffff',size:64,radius:48});
  for(let i=0;i<5;i++){
    const d=new THREE.Mesh(new THREE.PlaneGeometry(.34*W,.26*W),new THREE.MeshStandardMaterial({map:docTex,roughness:.8}));
    d.rotation.x=-Math.PI/2;d.position.set(0,top+.012*W,.15*W);d.castShadow=true;g.add(d);
    docs.push({d,ok:sprite(okTex,.15*W,.15*W,g),x0:-1.0*W,len:2.0*W,off:i/5,y:top})}
  const rc=board(g,'tex/report.png',1.35*W,-.6*W,-.2,1.4*W,.9*W,.45*W);
  flow(L(g,.95*W,top+.1*W,.15*W),rc,.5*W,2,.35);}

  // ---------- Toolbox: labelled crates on a shelf, a worker restocking from a belt ----------
  {const g=district('tools');
  const shelf=new THREE.Group();shelf.position.set(-.2*W,TOP,-.55*W);g.add(shelf);
  const SW=2.2*W,SH=1.1*W;
  [-SW/2,0,SW/2].forEach(x=>box(.06*W,SH,.5*W,MAT.dark,x,SH/2,0,shelf));
  [.04*W,SH/2,SH].forEach(y=>box(SW+.06*W,.05*W,.52*W,MAT.dark,0,y,0,shelf));
  ['SQL','Python','Power BI','DAX','dbt','SAP','Excel','ECharts'].forEach((t,i)=>{const col=i%4,row=1-Math.floor(i/4);const cx=-SW/2+SW/8+col*SW/4,cy=(row?SH/2:.04*W)+.21*W;
    box(.46*W,.36*W,.4*W,MAT.wood,cx,cy,0,shelf);
    const l=new THREE.Mesh(new THREE.PlaneGeometry(.4*W,.2*W),new THREE.MeshBasicMaterial({map:labelTex(t,{size:t.length>6?42:54}),toneMapped:false}));l.position.set(cx,cy,.205*W);shelf.add(l)});
  const belt=await place('factory','conveyor-long',{x:.1*W,z:.6*W,w:1.6*W,parent:g});
  const top=new THREE.Box3().setFromObject(belt).max.y-g.position.y;
  for(let i=0;i<3;i++)belts.push({o:box(.22*W,.18*W,.2*W,MAT.wood,0,top+.09*W,.6*W,g),x0:-.7*W,len:1.6*W,off:i/3,speed:.15});
  // blocky worker walking between the belt and the shelf, carrying a crate
  const w=new THREE.Group();g.add(w);
  const legL=box(.07*W,.22*W,.08*W,MAT.blue,-.05*W,.11*W,0,w),legR=box(.07*W,.22*W,.08*W,MAT.blue,.05*W,.11*W,0,w);
  box(.18*W,.22*W,.12*W,MAT.orange,0,.33*W,0,w);box(.12*W,.12*W,.12*W,MAT.skin,0,.5*W,0,w);box(.13*W,.05*W,.13*W,MAT.yellow,0,.575*W,0,w);
  const carry=box(.2*W,.16*W,.16*W,MAT.wood,0,.36*W,.13*W,w);
  walkers.push({o:w,legL,legR,carry,a:new THREE.Vector3(.85*W,TOP,.25*W),b:new THREE.Vector3(.6*W,TOP,-.15*W)});
  await place('hex','building-port',{x:-1.55*W,z:.45*W,w:.9*W,ry:.6,parent:g});}

  // ---------- the rest: small pinned houses, one per other project ----------
  for(let i=0;i<OTHERS.length;i++){
    const [name,note,model]=OTHERS[i];const p=hexPos(...spots[i]);
    const yy=yAt(...spots[i]);await place('hex',model,{x:p.x,z:p.z,w:.8*W,ry:rnd(i,3)*6,y:TOP+yy});
    const pin=new THREE.Group();pin.position.set(p.x,TOP+yy+1.1*W,p.z);world.add(pin);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(.09*W,.26*W,12),MAT.pin);cone.rotation.x=Math.PI;cone.position.y=-.1*W;pin.add(cone);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.12*W,16,12),MAT.pin);ball.position.y=.06*W;pin.add(ball);
    const el=document.createElement('div');el.className='tag';el.innerHTML=name+'<small>'+note+'</small>';document.getElementById('tags').appendChild(el);
    pins.push({pin,el,base:pin.position.y,ph:i*.8});
  }

  decorate(ZT);
  buildParticles();

  // ---------- ambient life: boats around the island, a few slow clouds ----------
  for(const [model,rad,speed,ph,w] of [['unit-ship',8.1,.045,0,.75],['unit-ship-large',8.4,-.03,2.4,.95],['unit-ship',8.2,.038,4.3,.7]]){
    const o=await place('hex',model,{w:w*W,y:-TOP*.1});ships.push({o,rad:rad*W,speed,ph});
  }
  for(let i=0;i<4;i++){
    const c=new THREE.Group();const n=3+Math.floor(rnd(i,9)*3);
    for(let k=0;k<n;k++){const m=new THREE.Mesh(new THREE.SphereGeometry((.32+rnd(i,k)*.22)*W,14,10),MAT.cloud);m.position.set((k-n/2)*.38*W,rnd(k,i)*.12*W,(rnd(k,i+3)-.5)*.3*W);m.scale.y=.55;m.castShadow=true;c.add(m)}
    c.position.set((rnd(i,1)-.5)*16*W,8.5*W+rnd(i,2)*W,(rnd(i,4)-.5)*12*W);scene.add(c);clouds.push({c,speed:(.25+rnd(i,5)*.2)*W});
  }
}

// ---- the island floats: layered base, rocky underside, waterfalls off the rim ----
const falls=[];
function buildBase(){
  const R=9.55*W,y0=-TOP*.35;const seg=(r1,r2,h,col,y,rough=.85)=>{const g=new THREE.CylinderGeometry(r1,r2,h,6,1);const m=new THREE.Mesh(g,M(col,{roughness:rough,flatShading:true}));m.rotation.y=Math.PI/6;m.position.y=y-h/2;m.receiveShadow=true;world.add(m);return m};
  seg(R,R,.45*W,0x67BCD6,y0,.3);seg(R,R*.995,.22*W,0xE7C38E,y0-.45*W);seg(R*.995,R*.97,.55*W,0x9C6B47,y0-.67*W);
  // rocky underside: a jagged cone
  const cone=new THREE.ConeGeometry(R*.97,4.2*W,18,4,true);const pa=cone.attributes.position;
  for(let i=0;i<pa.count;i++){const y=pa.getY(i),top=y>2.0*W;if(top)continue;const k=1+(rnd(i,3)-.5)*.28;pa.setX(i,pa.getX(i)*k);pa.setZ(i,pa.getZ(i)*k);pa.setY(i,y+(rnd(i,7)-.5)*.5*W)}
  cone.computeVertexNormals();const under=new THREE.Mesh(cone,M(0x7E756C,{roughness:.95,flatShading:true}));under.rotation.x=Math.PI;under.position.y=y0-1.22*W-2.1*W;world.add(under);

}

// ---- a striped hot-air balloon greets you on the landing and drifts up as you scroll ----
let balloon=null;
function buildBalloon(){
  const g=new THREE.Group();scene.add(g);
  const c=document.createElement('canvas');c.width=512;c.height=64;const x=c.getContext('2d');
  for(let i=0;i<8;i++){x.fillStyle=i%2?'#FBF6EC':'#D9643F';x.fillRect(i*64,0,64,64)}
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const env=new THREE.Mesh(new THREE.SphereGeometry(.75*W,32,20),new THREE.MeshStandardMaterial({map:tex,roughness:.7}));env.scale.y=1.18;env.position.y=1.25*W;env.castShadow=true;g.add(env);
  const neck=new THREE.Mesh(new THREE.ConeGeometry(.36*W,.5*W,24,1,true),new THREE.MeshStandardMaterial({color:0xD9643F,roughness:.7,side:THREE.DoubleSide}));neck.rotation.x=Math.PI;neck.position.y=.42*W;g.add(neck);
  box(.3*W,.22*W,.3*W,MAT.wood,0,-.05*W,0,g);
  const rope=M(0x6B5A48);for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const r=box(.012*W,.42*W,.012*W,rope,a*.13*W,.24*W,b*.13*W,g);r.rotation.set(b*-.25,0,a*.25)}
  balloon=g;
}
// ---- the rider: pedals along the ring road at the front; the island turns beneath ----
let rider=null;
function buildRider(){
  const b=new THREE.Group();scene.add(b);
  const wheel=x=>{const w=new THREE.Mesh(new THREE.TorusGeometry(.13*W,.022*W,8,24),MAT.dark);w.position.set(x,.15*W,0);w.castShadow=true;b.add(w);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.02*W,.02*W,.05*W,8),MAT.white);hub.rotation.x=Math.PI/2;w.add(hub);return w};
  const wf=wheel(-.22*W),wb=wheel(.22*W);
  const frameM=M(0x2E8FA3,{roughness:.4});
  const bar=(x1,y1,x2,y2)=>{const len=Math.hypot(x2-x1,y2-y1),m=new THREE.Mesh(new THREE.BoxGeometry(len,.03*W,.03*W),frameM);m.position.set((x1+x2)/2,(y1+y2)/2,0);m.rotation.z=Math.atan2(y2-y1,x2-x1);m.castShadow=true;b.add(m)};
  bar(.22*W,.15*W,0,.15*W);bar(0,.15*W,.06*W,.36*W);bar(.06*W,.36*W,-.16*W,.36*W);bar(-.16*W,.36*W,-.22*W,.15*W);bar(-.16*W,.36*W,-.18*W,.46*W);
  box(.03*W,.03*W,.2*W,MAT.dark,-.18*W,.46*W,0,b);box(.1*W,.03*W,.06*W,MAT.dark,.06*W,.39*W,0,b);
  // rider
  const body=new THREE.Group();body.position.set(.03*W,.42*W,0);b.add(body);
  box(.13*W,.2*W,.12*W,MAT.orange,-.03*W,.1*W,0,body).rotation.z=.35;
  box(.11*W,.11*W,.11*W,MAT.skin,-.09*W,.24*W,0,body);box(.12*W,.05*W,.12*W,MAT.yellow,-.09*W,.3*W,0,body);
  const arm=box(.16*W,.04*W,.04*W,MAT.orange,-.13*W,.1*W,.07*W,body);arm.rotation.z=-.5;const arm2=arm.clone();arm2.position.z=-.07*W;body.add(arm2);
  const legs=[0,1].map(i=>{const hip=new THREE.Group();hip.position.set(.03*W,.42*W,(i?-.045:.045)*W);b.add(hip);
    const thigh=box(.05*W,.15*W,.05*W,MAT.blue,0,-.075*W,0,hip);const knee=new THREE.Group();knee.position.y=-.15*W;hip.add(knee);box(.045*W,.14*W,.045*W,MAT.blue,0,-.07*W,0,knee);return {hip,knee}});
  rider={b,wf,wb,legs,phase:0,body};
}
const riderAt=new THREE.Vector3();
function updateRider(dt){
  if(!rider)return;
  // sit on the road a little left of centre, facing against the way the ground moves
  const x=-1.25*W,z=Math.sqrt(RR*RR-x*x);rider.b.position.set(x,TOP+.012*W,z);
  const vx=z,vz=-x,len=Math.hypot(vx,vz),dx=-vx/len,dz=-vz/len;rider.b.rotation.y=Math.atan2(dz,-dx);
  const speed=Math.abs(rotVel)*RR;              // ground speed under the wheels
  rider.phase+=speed/(.13*W)*dt*Math.sign(rotVel||1);
  rider.wf.rotation.z=rider.wb.rotation.z=rider.phase;
  const c=rider.phase*.6;rider.legs.forEach((l,i)=>{const a=c+i*Math.PI;l.hip.rotation.z=-.95+Math.sin(a)*.45;l.knee.rotation.z=1.25-Math.cos(a)*.45});
  rider.body.position.y=.42*W+Math.abs(Math.sin(c))*.008*W;
}

// ---- fixed camera; scrolling turns the island like a carousel ----
const ORDER=['home','bramvel','tower','auto','tools','more','experience','contact'];
const P2=Math.PI/2;
// rotation that brings each district to the front: bramvel (west) -> tower (north) -> auto (east) -> tools (south), always turning the same way
const D60=Math.PI/3;const ROT=[D60*.5,D60*1.5,D60*2.5,D60*3.5,D60*4.5,D60*5.5,D60*6.1,D60*6.6];
const SKY=[0xF3EFE7,0xE7EFF4,0xE9E6E2,0xF7E4D6,0xF6EAD3,0xE3F2EE,0xF3EFE7,0xF3EFE7].map(c=>new THREE.Color(c));const skyC=new THREE.Color();
const offs=[.24,.24,.24,.24,.24,.2,.3,0];
const FOC=[0,1,1,1,1,1,0,0],ZK=[null,'bramvel','tower','auto','tools','village',null,null];
const zAng=k=>{const c=hexPos(...ZONE_POS[k]);return Math.atan2(c.z,c.x)};
const angLerp=(a,b,e)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*e;const stops=[];
function makeStops(){
  stops.length=0;
  const near=k=>({pos:new THREE.Vector3(0,5.0*W,RAD[k]+9.6*W),look:new THREE.Vector3(0,.95*W,RAD[k]*.95)});
  stops.push({pos:new THREE.Vector3(1.5*W,7.2*W,25.5*W),look:new THREE.Vector3(0,-.4*W,0)});
  for(const k of ['bramvel','tower','auto','tools'])stops.push(near(k));
  stops.push({pos:new THREE.Vector3(0,9*W,19*W),look:new THREE.Vector3(0,.4*W,3.2*W)});
  stops.push({pos:new THREE.Vector3(0,7.5*W,27*W),look:new THREE.Vector3(0,.2*W,0)});
  stops.push({pos:new THREE.Vector3(0,8*W,34*W),look:new THREE.Vector3(0,3.6*W,0)});
}
const ease=t=>t*t*(3-2*t);
const curPos=new THREE.Vector3(),curLook=new THREE.Vector3();let curOff=0,curRot=0,rotVel=0,first=true,progress=0;
const mouse={x:0,y:0};addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5});
function target(t){
  const f=Math.min(scrollY/innerHeight,stops.length-1),i=Math.min(Math.floor(f),stops.length-2),e=ease(f-i);progress=f;
  const idle=Math.max(0,1-f)*Math.sin(t*.18)*.3;  // on the landing the island sways a little on its own
  skyC.copy(SKY[i]).lerp(SKY[i+1],e);
  const a0=ZK[i]??ZK[i+1],a1=ZK[i+1]??ZK[i];const focus=FOC[i]+(FOC[i+1]-FOC[i])*e,ang=a0&&a1?angLerp(zAng(a0),zAng(a1),e):FOCUS.uAng.value;
  return{pos:stops[i].pos.clone().lerp(stops[i+1].pos,e),look:stops[i].look.clone().lerp(stops[i+1].look,e),off:offs[i]+(offs[i+1]-offs[i])*e,rot:ROT[i]+(ROT[i+1]-ROT[i])*e+idle,focus,ang};
}

// ---- sections ----
const secs=[...document.querySelectorAll('section')];let risen=false;
const io=new IntersectionObserver(es=>es.forEach(e=>{e.target.classList.toggle('on',e.isIntersecting);if(e.isIntersecting&&e.target.id==='bramvel')risen=true}),{threshold:.55});
secs.forEach(s=>io.observe(s));
document.querySelectorAll('nav a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const i=ORDER.indexOf(a.getAttribute('href').slice(1));if(i<0)return;e.preventDefault();scrollTo({top:i*innerHeight,behavior:'smooth'})}));

// ---- loop ----
const clock=new THREE.Clock();const v3=new THREE.Vector3(),fw=new THREE.Vector3();
function frame(){
  const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
  const tg=target(t);
  tg.pos.x+=mouse.x*.8*W;tg.pos.y-=mouse.y*.6*W;
  if(first){curPos.copy(tg.pos);curLook.copy(tg.look);curOff=tg.off;curRot=tg.rot;first=false}
  const k=1-Math.pow(.004,dt);curPos.lerp(tg.pos,k);curLook.lerp(tg.look,k);curOff+=(tg.off-curOff)*k;
  const prevRot=curRot;curRot+=(tg.rot-curRot)*k;rotVel=(curRot-prevRot)/Math.max(dt,1e-3);world.rotation.y=curRot;
  scene.background.lerp(skyC,k);scene.fog.color.copy(scene.background);
  world.updateMatrixWorld();FOCUS.uInv.value.copy(world.matrixWorld).invert();FOCUS.uWash.value.copy(scene.background);
  FOCUS.uFocus.value+=(tg.focus-FOCUS.uFocus.value)*k;FOCUS.uAng.value=angLerp(FOCUS.uAng.value,tg.ang,k);
  camera.position.copy(curPos);camera.lookAt(curLook);
  camera.setViewOffset(innerWidth,innerHeight,-innerWidth*curOff,0,innerWidth,innerHeight);
  updateRider(dt);
  if(balloon){balloon.position.set(3.4*W+Math.sin(t*.25)*.3*W,4.6*W+Math.sin(t*.6)*.2*W+progress*7*W,3*W);balloon.rotation.y=t*.1;balloon.visible=progress<1.4}
  // screens of districts turned away would show their black backs: hide them
  for(const g of DGROUPS){const face=Math.cos(g.rotation.y+curRot);for(const b of g.userData.boards||[])b.visible=face>-.15}
  for(const o of animated){
    if(o.userData.wave!==undefined)o.position.y=-TOP*.35+Math.sin(t*1.2+o.userData.wave)*TOP*.06;
    if(o.userData.spin)o.rotation.y+=o.userData.spin*dt;
    if(o.userData.float!==undefined)o.position.y+=Math.sin(t*.8+o.userData.float)*.0015*W;
    if(o.userData.sway)o.rotation.y=Math.PI*(o.userData.sway<0)+Math.sin(t*1.3*Math.abs(o.userData.sway))*.9;
  }
  for(const b of belts){const u=(t*b.speed+b.off)%1;b.o.position.x=b.x0+u*b.len;b.o.visible=u>.03&&u<.97;
    if(b.tag){b.tag.material.map=COSTS[Math.min(3,Math.floor(u*4))];b.tag.position.set(b.o.position.x,b.o.position.y+.42*W,b.o.position.z);b.tag.visible=b.o.visible}}
  for(const d of docs){const u=(t*.12+d.off)%1;d.d.position.x=d.x0+u*d.len;d.d.visible=u>.03&&u<.97;d.ok.position.set(d.d.position.x,d.y+.2*W,d.d.position.z);d.ok.visible=d.d.visible&&u>.62}
  LAVA.emissiveIntensity=1.3+Math.sin(t*2.2)*.3;for(const g of glows)g.emissiveIntensity=.4+Math.sin(t*1.6)*.15;
  if(smokeIM){smokes.forEach((s,i)=>{const u=(t*s.speed+s.off)%1;_p.set(s.x+Math.sin(u*4+s.off*6)*.12*W*u,s.y+u*s.rise,s.z+u*.25*W);
      _s.setScalar(s.size*(.5+u*1.6)*Math.min(1,(1-u)*2.5)*Math.min(1,u*6));smokeIM.setMatrixAt(i,_m4.compose(_p,_q,_s))});smokeIM.instanceMatrix.needsUpdate=true}
  if(emberPts){const pa=emberPts.geometry.attributes.position;embers.forEach((e,i)=>{const u=(t*e.speed+e.off)%1;
      if(e.fall)pa.setXYZ(i,e.x+e.dx*u+Math.sin(t*2+e.off*9)*.1*W,e.y-u*.9*W,e.z+Math.cos(t*1.7+e.off*9)*.1*W);else pa.setXYZ(i,e.x+e.dx*u*.3,e.y+u*1.4*W,e.z)});pa.needsUpdate=true}
  for(const d of drones){const a=d.ph+t*d.sp;d.o.position.set(d.cx+Math.cos(a)*d.r,d.h+Math.sin(t*2+d.ph)*.06*W,Math.sin(a)*d.r);d.o.rotation.y=-a}
  for(const f of floaters){f.g.position.y=f.base+Math.sin(t*.9+f.ph)*.12*W;f.g.rotation.y+=.003}
  for(const f of falls){f.tex.offset.y=t*.9;f.mist.scale.setScalar(1+Math.sin(t*3)*.05);f.mist.scale.y*=.5}
  for(const p of pulses){const u=(t*p.speed+p.off)%1;p.curve.getPointAt(u,p.m.position)}
  for(const s of ships){const a=s.ph+t*s.speed;s.o.position.x=Math.cos(a)*s.rad;s.o.position.z=Math.sin(a)*s.rad;s.o.position.y=-TOP*.1+Math.sin(t*1.4+s.ph)*TOP*.05;s.o.rotation.y=-a+(s.speed>0?Math.PI:0)}
  for(const c of clouds){c.c.position.x+=c.speed*dt;if(c.c.position.x>11*W)c.c.position.x=-11*W}
  for(const w of walkers){const ph=(t*.22)%1,go=ph<.5,s=ease(go?ph*2:(ph-.5)*2),from=go?w.a:w.b,to=go?w.b:w.a;
    w.o.position.copy(from).lerp(to,s);w.o.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
    const sw=Math.sin(t*9)*.5*(s>.02&&s<.98);w.legL.rotation.x=sw;w.legR.rotation.x=-sw;w.carry.visible=go}
  if(risen)rising.forEach((o,i)=>{o.userData.t0??=t+i*.12;const d=Math.max(0,Math.min(1,(t-o.userData.t0)*1.4));o.scale.y=o.userData.full*Math.max(.001,1-Math.pow(1-d,3))});
  // pins bob; their labels show on the "more" stop
  const showPins=Math.abs(progress-5)<.35;
  for(const p of pins){p.pin.position.y=p.base+Math.sin(t*2+p.ph)*.06*W;
    p.pin.getWorldPosition(v3);v3.y+=.25*W;v3.project(camera);
    const x=(v3.x*.5+.5)*innerWidth,y=(-v3.y*.5+.5)*innerHeight;
    p.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-120%)`;p.el.classList.toggle('show',showPins&&x>innerWidth*.4&&y>90)}
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

function finish(){
  const dyn=new Set([...animated,...DGROUPS,...floaters.map(f=>f.g),...pins.map(p=>p.pin),...ships.map(s=>s.o),...pulses.map(p=>p.m),smokeIM,emberPts,rider?.b,balloon].filter(Boolean));
  bake(world.children.filter(o=>!dyn.has(o)&&!o.isInstancedMesh&&!o.isPoints&&!o.isLight&&!o.isSprite));
  const moving=new Set([...animated,...rising,...belts.flatMap(b=>[b.o,b.tag]),...docs.flatMap(d=>[d.d,d.ok]),...walkers.map(w=>w.o),...drones.map(d=>d.o)].filter(Boolean));
  for(const g of DGROUPS)bake(g.children.filter(c=>!moving.has(c)&&!(g.userData.boards||[]).includes(c)&&!c.isSprite&&!c.isLight));
  FOCUS.uRmin.value=2.6*W;
  scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(focusPatch)});
}
build().then(async()=>{if(document.body.classList.contains('static'))return;  // boot.js gave up waiting
  finish();makeStops();
  // prepare the GPU programs off the main thread, so the first frame does not freeze the page for most of a second
  await renderer.compileAsync(scene,camera).catch(()=>{});
  loadBar(1);document.body.classList.add('ready');frame()})
  .catch(e=>{console.error(e);window.__goStatic?.()});
