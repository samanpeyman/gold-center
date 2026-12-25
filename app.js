import * as THREE from 'three';
import {OrbitControls} from './lib/jsm/controls/OrbitControls.js';
import {EffectComposer} from './lib/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from './lib/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from './lib/jsm/postprocessing/UnrealBloomPass.js';
import {GammaCorrectionShader} from './lib/jsm/shaders/GammaCorrectionShader.js';
import {RoomEnvironment} from './lib/jsm/environments/RoomEnvironment.js';
import {BufferGeometryUtils} from './lib/jsm/utils/BufferGeometryUtils.js';
import {GLTFExporter} from './lib/jsm/exporters/GLTFExporter.js';
import {M1,F1P,F1G,F1U,G0,U0,B0,G1,U1,B1,OUT0,OUTP2,OUTG2,OUTU2,core0,core1,PK0,PK1} from './data.js';
import {buildPlan,GL,inside as inPoly,CUT,LMAX,ESC} from './plan3d.js';
import {buildOutside,PKY,RZ} from './outside.js';

const $=id=>document.getElementById(id);
const fa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]).replace(/\./g,'٫');
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const sm=x=>{x=cl(x);return x*x*(3-2*x)};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const HEADLESS=!!window.HEADLESS;
const FILM=new URLSearchParams(location.search).has('tour'),FLOORS=new URLSearchParams(location.search).has('floors');let foliage=null;

// ---------------- renderer ----------------
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:HEADLESS});
const DPR=Math.min(window.devicePixelRatio||1,HEADLESS?1:2);
renderer.setPixelRatio(DPR);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(42,1,.2,4000);
const pm=new THREE.PMREMGenerator(renderer);
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;

// ---------------- textures ----------------
function ctex(w,h,draw,rep,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(...rep);return t}
const tMarble=ctex(1024,1024,(g,w,h)=>{g.fillStyle='#e9e2d6';g.fillRect(0,0,w,h);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`rgba(${200+rnd()*30|0},${190+rnd()*30|0},${170+rnd()*30|0},.35)`;g.fillRect(i*256,j*256,256,256)}
  for(let k=0;k<26;k++){g.strokeStyle=`rgba(150,130,105,${.08+rnd()*.15})`;g.lineWidth=.6+rnd()*1.8;g.beginPath();let x=rnd()*w,y=rnd()*h;g.moveTo(x,y);for(let s=0;s<40;s++){x+=(rnd()-.3)*40;y+=(rnd()-.5)*30;g.lineTo(x,y)}g.stroke()}
  g.strokeStyle='rgba(120,110,95,.45)';g.lineWidth=2;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*256,0);g.lineTo(i*256,h);g.stroke();g.beginPath();g.moveTo(0,i*256);g.lineTo(w,i*256);g.stroke()}},[1/4.8,1/4.8]);
const tPave=ctex(1024,1024,(g,w,h)=>{g.fillStyle='#4a4743';g.fillRect(0,0,w,h);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){const v=70+rnd()*30|0;g.fillStyle=`rgb(${v+6},${v+2},${v-4})`;g.fillRect(i*128+3,j*128+3,122,122);
    for(let k=0;k<30;k++){g.fillStyle=`rgba(255,255,255,${rnd()*.06})`;g.fillRect(i*128+3+rnd()*120,j*128+3+rnd()*120,3,3)}}},[1/9,1/9]);
const tAsph=ctex(512,512,(g,w,h)=>{g.fillStyle='#2a2b2e';g.fillRect(0,0,w,h);for(let i=0;i<12000;i++){g.fillStyle=`rgba(255,255,255,${rnd()*.06})`;g.fillRect(rnd()*w,rnd()*h,1,1)}},[1/6,1/6]);
const tConc=ctex(512,512,(g,w,h)=>{g.fillStyle='#9a9792';g.fillRect(0,0,w,h);for(let i=0;i<8000;i++){g.fillStyle=`rgba(0,0,0,${rnd()*.06})`;g.fillRect(rnd()*w,rnd()*h,2,2)}},[1/5,1/5]);
const tGlowV=ctex(4,256,(g,w,h)=>{const gr=g.createLinearGradient(0,h,0,0);gr.addColorStop(0,'#ffe2a6');gr.addColorStop(.05,'#f0a850');gr.addColorStop(.25,'#6a3a12');gr.addColorStop(.55,'#1e0f05');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,w,h)});
tGlowV.wrapS=tGlowV.wrapT=THREE.ClampToEdgeWrapping;
function skyTex(night){return ctex(1024,512,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);
  if(night){s.addColorStop(0,'#04070e');s.addColorStop(.3,'#0c1628');s.addColorStop(.47,'#2a3a58');s.addColorStop(.5,'#3c4458');s.addColorStop(.52,'#16181c');s.addColorStop(1,'#0e0f12')}
  else{s.addColorStop(0,'#3f72b5');s.addColorStop(.35,'#86aedb');s.addColorStop(.48,'#d9e5ef');s.addColorStop(.5,'#e8e4da');s.addColorStop(.52,'#6f7568');s.addColorStop(1,'#4a4e45')}
  g.fillStyle=s;g.fillRect(0,0,w,h);
  for(let i=0;i<120;i++){const x=rnd()*w,y=h*(.2+rnd()*.26),rx=30+rnd()*140,ry=6+rnd()*20;const r=g.createRadialGradient(x,y,0,x,y,rx);r.addColorStop(0,night?'rgba(120,135,165,.10)':'rgba(255,255,255,.32)');r.addColorStop(1,'rgba(255,255,255,0)');g.save();g.translate(x,y);g.scale(1,ry/rx);g.translate(-x,-y);g.fillStyle=r;g.fillRect(x-rx,y-rx,rx*2,rx*2);g.restore()}})}
const SKY={day:skyTex(false),night:skyTex(true)};Object.values(SKY).forEach(t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.wrapT=THREE.ClampToEdgeWrapping});

// ---------------- materials ----------------
const std=(o)=>new THREE.MeshStandardMaterial(o);
const M={
 marble:std({map:tMarble,roughness:.18,metalness:0,name:'marble_floor'}),
 slab:std({color:0xf1efea,roughness:.85,name:'ceiling_white'}),
 wall:std({color:0xf4f1ea,roughness:.8,name:'partition_plaster'}),
 unitFloor:std({color:0xd9d2c4,roughness:.35,name:'shop_floor'}),
 glass:std({color:0xa8bcc6,roughness:.04,metalness:.6,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,name:'glass'}),
 frame:std({color:0x2a2622,roughness:.4,metalness:.7,name:'frame_dark_metal'}),
 brass:std({color:0xc9a15a,roughness:.28,metalness:1,name:'brass'}),
 signBand:std({color:0x1c1a18,roughness:.5,metalness:.3,name:'sign_band'}),
 wood:std({color:0x6b4a30,roughness:.55,name:'wood'}),
 shelf:std({color:0xe8e2d6,roughness:.5,name:'shelf'}),
 light:std({color:0xffffff,emissive:0xfff3dc,emissiveIntensity:1.4,name:'light_panel'}),
 stone:std({color:0x2f2c29,roughness:.45,metalness:.1,name:'dark_stone'}),
 bronze:std({color:0x3a2614,roughness:.38,metalness:.8,emissiveMap:tGlowV,emissive:0xffffff,emissiveIntensity:.6,side:THREE.DoubleSide,name:'facade_bronze_panel'}),
 backing:std({color:0x15110d,roughness:.6,metalness:.3,side:THREE.DoubleSide,name:'facade_backing'}),
 gold:std({color:0xd7a64a,roughness:.25,metalness:1,emissive:0xffb24a,emissiveIntensity:.6,side:THREE.DoubleSide,name:'gold_trim'}),
 led:std({color:0xfff0d0,emissive:0xffe2a8,emissiveIntensity:5,name:'led'}),
 conc:std({map:tConc,roughness:.9,name:'concrete'}),
 paint:std({color:0xf2f0e8,roughness:.6,name:'paint_line'}),
 pave:std({map:tPave,roughness:.28,metalness:.05,name:'plaza_paving'}),
 asph:std({map:tAsph,roughness:.55,name:'asphalt'}),
 curb:std({color:0x8f8b84,roughness:.8,name:'curb'}),
 grass:std({color:0x33452a,roughness:1,name:'grass'}),
 leaf:std({color:0x2f4a24,roughness:.95,name:'tree_leaf'}),
 trunk:std({color:0x4a3626,roughness:.9,name:'tree_trunk'}),
 water:std({color:0x2f8fb0,roughness:.03,metalness:.2,transparent:true,opacity:.82,emissive:0x0b4a66,emissiveIntensity:.6,name:'water'}),
 jet:std({color:0xffffff,emissive:0xcfefff,emissiveIntensity:1.5,transparent:true,opacity:.6,depthWrite:false,name:'fountain_jet'}),
 pot:std({color:0x2a2724,roughness:.35,metalness:.2,name:'planter'}),
 tire:std({color:0x111111,roughness:.8,name:'tire'}),
 carGlass:std({color:0x0b0e12,roughness:.08,metalness:.6,name:'car_glass'}),
 hill:std({color:0x24331f,roughness:1,name:'hills'}),
};
//LIN
const carCols=[0xe8e8e8,0x1c1d20,0x8d9297,0x3b0f10,0x16233a,0xc8c2b4].map((c,i)=>std({color:c,roughness:.2,metalness:.6,name:'car_paint_'+i}));

[...Object.values(M),...carCols].forEach(m=>{m.color&&m.color.convertSRGBToLinear();m.emissive&&m.emissive.convertSRGBToLinear()});
// ---------------- geometry helpers ----------------
const area=P=>{let a=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1]});return a};
function clean(P){const o=[];P.forEach(p=>{const l=o[o.length-1];if(!l||Math.hypot(p[0]-l[0],p[1]-l[1])>.6)o.push(p)});const f=o[0],l=o[o.length-1];if(Math.hypot(f[0]-l[0],f[1]-l[1])<.6)o.pop();return o}
function inside([x,z],P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,zi]=P[i],[xj,zj]=P[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c}
function offsetPoly(P,d){const s=Math.sign(area(P)),n=P.length;const N=P.map((p,i)=>{const q=P[(i+1)%n],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)||1;return[s*dz/l,-s*dx/l]});
  return P.map((p,i)=>{const a=N[(i-1+n)%n],b=N[i];let mx=a[0]+b[0],mz=a[1]+b[1];const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml;const c=Math.max(.4,mx*b[0]+mz*b[1]);return[p[0]+mx*d/c,p[1]+mz*d/c]})}
function frontZ(P,x){let best=-1e9;P.forEach((p,i)=>{const q=P[(i+1)%P.length];if((p[0]-x)*(q[0]-x)<=0&&Math.abs(q[0]-p[0])>1e-3){const z=p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]);best=Math.max(best,z)}});return best}
const Y=(f,x,z)=>typeof f==='number'?f:f(x,z);
// collects box/plane geometries per material and merges them into one mesh with groups
class Bag{constructor(){this.g=new Map()}
  add(mat,geo){if(!this.g.has(mat))this.g.set(mat,[]);this.g.get(mat).push(geo.index?geo.toNonIndexed():geo)}
  box(mat,x,y,z,sx,sy,sz,ry=0){const g=new THREE.BoxGeometry(sx,sy,sz);if(ry)g.rotateY(ry);g.translate(x,y,z);this.add(mat,g)}
  mesh(name){const mats=[],gs=[];this.g.forEach((arr,m)=>{arr.forEach(a=>{['uv2','color'].forEach(k=>a.attributes[k]&&a.deleteAttribute(k));if(!a.attributes.uv)a.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(a.attributes.position.count*2),2));if(!a.attributes.normal)a.computeVertexNormals()});
    const mg=BufferGeometryUtils.mergeBufferGeometries(arr,false);mats.push(m);gs.push(mg)});
    if(!gs.length)return null;const geo=BufferGeometryUtils.mergeBufferGeometries(gs,true);const mesh=new THREE.Mesh(geo,mats.length>1?mats:mats[0]);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;return mesh}}
function skinGeo(P,y0,y1,o={}){const TW=o.tw||4,TH=o.th||4,pos=[],uv=[],nor=[];let u=0;const s=Math.sign(area(P)),n=P.length;
  for(let i=0;i<n;i++){const p=P[i],q=P[(i+1)%n],dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);if(L<1e-3)continue;const nx=s*dz/L,nz=-s*dx/L,k=Math.max(1,Math.ceil(L/(o.seg||1.5)));
    for(let j=0;j<k;j++){const a=[p[0]+dx*j/k,p[1]+dz*j/k],b=[p[0]+dx*(j+1)/k,p[1]+dz*(j+1)/k],ua=(u+L*j/k)/TW,ub=(u+L*(j+1)/k)/TW;
      const v=(x,y,z,uu)=>{pos.push(x,y,z);uv.push(uu,y/TH);nor.push(nx,0,nz)};const a0=Y(y0,...a),b0=Y(y0,...b),a1=Y(y1,...a),b1=Y(y1,...b);
      v(a[0],a0,a[1],ua);v(b[0],b0,b[1],ub);v(b[0],b1,b[1],ub);v(a[0],a0,a[1],ua);v(b[0],b1,b[1],ub);v(a[0],a1,a[1],ua)}u+=L}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g}
function shapeGeo(P,holes,depth){const sh=new THREE.Shape();P.forEach(([x,z],i)=>sh[i?'lineTo':'moveTo'](x,-z));(holes||[]).forEach(h=>{const p=new THREE.Path();p.absellipse(h[0],-h[1],h[2],h[3],0,Math.PI*2,true);sh.holes.push(p)});
  const g=depth?new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:48}):new THREE.ShapeGeometry(sh,48);g.rotateX(-Math.PI/2);
  if(!depth){const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i),-p.getZ(i))}return g}
function signTex(txt,w=256,h=96,col='#f1c46a',bg='#1c1a18',font=900){return ctex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=col;g.font=`${font} ${h*.62}px V`;g.textAlign='center';g.textBaseline='middle';g.direction='rtl';g.fillText(txt,w/2,h*.56)})}

// ---------------- levels ----------------
const LV={pk:-4.2,g:.15,f1:5.75,roof:11.35};
const SLAB=.4,BAND=LV.f1+SLAB+.05,CEIL=4.7;
const ROOT=new THREE.Group();ROOT.name='GilanMall';scene.add(ROOT);
const UNITS=[];
const [ATX,ATZ]=M1(350,620),ATR=[ATX,ATZ,50/10.5,87/10.5];
const USE={'B-1':'رستوران','B-2':'اداری','B-3':'اداری','B-4':'رستوران','B-5':'اداری'};
const FLN={g:'همکف',f1:'طبقه اول',roof:'فود سنتر و جیم',pk:'پارکینگ'};

function buildUnits(list,map,y,poly,lv,bname,grp){
  const rects=list.map(u=>{const[a,b]=map(u.x0,u.y0),[c,d]=map(u.x1,u.y1);return{u,x0:Math.min(a,c)+.06,x1:Math.max(a,c)-.06,z0:Math.min(b,d)+.06,z1:Math.max(b,d)-.06}});
  const inAny=(p,me)=>rects.some(o=>o!==me&&p[0]>o.x0-.15&&p[0]<o.x1+.15&&p[1]>o.z0-.15&&p[1]<o.z1+.15);
  rects.forEach(r=>{
    const w=r.x1-r.x0,d=r.z1-r.z0,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2;if(w<.8||d<.8)return;
    const sides=[{k:0,m:[cx,r.z0],o:[0,-1],L:w},{k:1,m:[cx,r.z1],o:[0,1],L:w},{k:2,m:[r.x0,cz],o:[-1,0],L:d},{k:3,m:[r.x1,cz],o:[1,0],L:d}];
    sides.forEach(s=>{const p1=[s.m[0]+s.o[0]*1.2,s.m[1]+s.o[1]*1.2],p2=[s.m[0]+s.o[0]*2.6,s.m[1]+s.o[1]*2.6];
      s.t=!inside(p1,poly)?'ext':(inAny(p1,r)||inAny(p2,r))?'wall':'open'});
    let front=sides.filter(s=>s.t==='open').sort((a,b)=>b.L-a.L)[0]||sides.filter(s=>s.t==='ext').sort((a,b)=>b.L-a.L)[0]||sides[1];
    const B=new Bag(),isRoof=lv==='roof',H=isRoof?3.8:CEIL;
    B.box(M.unitFloor,cx,y+.025,cz,w,.05,d);
    sides.forEach(s=>{const hor=s.k<2,len=s.L,x=s.k<2?cx:s.m[0]-s.o[0]*.06,z=s.k<2?s.m[1]-s.o[1]*.06:cz;
      if(isRoof||s.t==='open'||(s===front&&s.t!=='wall')){
        // storefront: glass, slim mullions, sign band
        const gh=isRoof?H:3.55;const gl=new THREE.PlaneGeometry(len,gh);if(!hor)gl.rotateY(Math.PI/2);gl.translate(x,y+gh/2,z);B.add(M.glass,gl);
        const n=Math.max(1,Math.round(len/1.6));for(let i=0;i<=n;i++){const t=-len/2+len*i/n;B.box(M.frame,hor?x+t:x,y+gh/2,hor?z:z+t,.06,gh,.08)}
        B.box(M.frame,x,y+.04,z,hor?len:.1,.08,hor?.1:len);B.box(M.frame,x,y+gh,z,hor?len:.1,.08,hor?.1:len);
        if(!isRoof){B.box(M.signBand,x,y+gh+.45,z,hor?len:.14,.82,hor?.14:len);B.box(M.wall,x,y+(gh+.86+H)/2+.0,z,hor?len:.12,H-gh-.86,hor?.12:len)}
      }else if(s.t==='wall'||!isRoof&&s.t==='ext')B.box(M.wall,x,y+H/2,z,hor?len:.12,H,hor?.12:len);
    });
    if(isRoof){B.box(M.frame,cx,y+H+.15,cz,w+.3,.3,d+.3);B.box(M.slab,cx,y+H-.02,cz,w,.04,d)}
    // interior fit-out: back shelving, counter, ceiling light
    const fo=front.o,back=[-fo[0],-fo[1]];const along=front.k<2;
    const bx=cx+back[0]*((along?0:w/2)-.35),bz=cz+back[1]*((along?d/2:0)-.35);
    if(!isRoof){B.box(M.shelf,along?cx:bx,y+1.25,along?bz:cz,along?w*.8:.45,2.4,along?.45:d*.8);
      for(let k=1;k<4;k++)B.box(M.wood,along?cx:bx+fo[0]*.02,y+.5+k*.55,along?bz+fo[1]*.02:cz,along?w*.78:.47,.04,along?.47:d*.78);
      const kx=cx+back[0]*(along?0:w*.18),kz=cz+back[1]*(along?d*.18:0);B.box(M.wood,kx,y+.5,kz,along?w*.42:.7,1,along?.7:d*.42);B.box(M.glass,kx,y+1.03,kz,along?w*.42:.7,.04,along?.7:d*.42)}
    else{B.box(M.wood,cx,y+.38,cz,w*.5,.75,d*.35);}
    const lp=new THREE.PlaneGeometry(w*.55,d*.55);lp.rotateX(Math.PI/2);lp.translate(cx,y+H-.06,cz);B.add(M.light,lp);
    const id=r.u.id;const mesh=B.mesh(`${bname}_${lv}_unit_${id}`);
    const info={id,a:r.u.a,lv,bname,mesh,cx,cz,y,w,d,front,H};mesh.userData.unit=info;
    // number sign on the storefront
    if(!isRoof){const st=signTex(fa(id));const sg=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.8,front.L*.6),.62),std({map:st,emissiveMap:st,emissive:0xffffff,emissiveIntensity:.9,roughness:.4,name:'sign_'+id}));
      const fx=front.k<2?cx:front.m[0]+fo[0]*.02,fz=front.k<2?front.m[1]+fo[1]*.02:cz;sg.position.set(fx,y+3.55+.45,fz);sg.lookAt(fx+fo[0],y+4,fz+fo[1]);sg.userData.unit=info;sg.name=mesh.name+'_sign';mesh.add(sg)}
    grp.add(mesh);UNITS.push(info);
  });
}
function downlights(P,y,rects,grp,step=3.2){const B=new Bag();const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]);
  for(let x=Math.min(...xs)+1.6;x<Math.max(...xs);x+=step)for(let z=Math.min(...zs)+1.6;z<Math.max(...zs);z+=step){if(!inside([x,z],P))continue;if(rects&&rects.some(r=>x>r[0]-.3&&x<r[2]+.3&&z>r[1]-.3&&z<r[3]+.3))continue;
    const g=new THREE.CylinderGeometry(.12,.12,.03,10);g.translate(x,y,z);B.add(M.light,g)}
  const m=B.mesh('corridor_downlights');if(m){m.castShadow=false;grp.add(m)}}
const rectsOf=(list,map)=>list.map(u=>{const[a,b]=map(u.x0,u.y0),[c,d]=map(u.x1,u.y1);return[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)]});

function slabs(P,y,hole,grp,name){const s=new THREE.Mesh(shapeGeo(P,hole&&[hole],SLAB),M.slab);s.position.y=y-SLAB;s.name=name+'_slab';s.castShadow=s.receiveShadow=true;grp.add(s);
  const f=new THREE.Mesh(shapeGeo(P,hole&&[hole]),M.marble);f.position.y=y+.004;f.name=name+'_floor_marble';f.receiveShadow=true;grp.add(f)}
function cores(list,map,y,h,grp){const B=new Bag();list.forEach(([x0,y0,x1,y1])=>{const[a,b]=map(x0,y0),[c,d]=map(x1,y1);B.box(M.conc,(a+c)/2,y+h/2,(b+d)/2,Math.abs(c-a),h,Math.abs(d-b))});const m=B.mesh('stair_lift_cores');if(m)grp.add(m)}

function parking(P,map,list,grp){
  const y=LV.pk,B=new Bag(),cars=new Bag();
  slabs(P,y,null,grp,'parking');
  grp.add(Object.assign(new THREE.Mesh(skinGeo(P,y,LV.g-SLAB,{tw:5,th:5}),M.conc),{name:'retaining_wall'}));
  list.forEach(([x0,y0,x1,y1,n,dir])=>{for(let i=0;i<n;i++){let a,b,c,d;
    if(dir==='h'){const h=(y1-y0)/n;a=x0;b=y0+i*h;c=x1;d=b+h}else{const w=(x1-x0)/n;a=x0+i*w;b=y0;c=a+w;d=y1}
    const p=[map(a,b),map(c,b),map(c,d),map(a,d)];
    for(let k=0;k<4;k++){const s=p[k],e=p[(k+1)%4],len=Math.hypot(e[0]-s[0],e[1]-s[1]);B.box(M.paint,(s[0]+e[0])/2,y+.012,(s[1]+e[1])/2,len,.02,.1,-Math.atan2(e[1]-s[1],e[0]-s[0]))}
    const lx=Math.abs(p[1][0]-p[0][0])+Math.abs(p[3][0]-p[0][0]),lz=Math.abs(p[1][1]-p[0][1])+Math.abs(p[3][1]-p[0][1]);
    if(rnd()<.7){const[mx,mz]=map((a+c)/2,(b+d)/2);car(cars,mx,y,mz,lx>lz?0:Math.PI/2)}}});
  const m=B.mesh('parking_lines');if(m)grp.add(m);const cm=cars.mesh('parked_cars');if(cm)grp.add(cm);
  downlights(P,LV.g-SLAB-.02,null,grp,5)}
function car(B,x,y,z,r){const m=carCols[Math.floor(rnd()*carCols.length)];const c=Math.cos(r),s=Math.sin(r);
  const add=(mat,geo,dx,dy,dz)=>{geo.rotateY(r);geo.translate(x+dx*c+dz*s,y+dy,z-dx*s+dz*c);B.add(mat,geo)};
  add(m,new THREE.BoxGeometry(4.4,.62,1.82),0,.55,0);
  const cab=new THREE.BoxGeometry(2.4,.55,1.66);const p=cab.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setX(i,p.getX(i)*.78-.15);add(M.carGlass,cab,-.25,1.13,0);
  [[1.4,.85],[1.4,-.85],[-1.4,.85],[-1.4,-.85]].forEach(([dx,dz])=>{const w=new THREE.CylinderGeometry(.33,.33,.24,14);w.rotateX(Math.PI/2);add(M.tire,w,dx,.33,dz)})}

// ---------------- facade: 3D diamond lattice ----------------
function lattice(Pu,xe,crest,grp){
  const PL=offsetPoly(Pu,.35),s=Math.sign(area(PL)),n=PL.length;
  const segs=[];let Lt=0;PL.forEach((p,i)=>{const q=PL[(i+1)%n],dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);segs.push({p,dx,dz,L,s0:Lt,nx:s*dz/(L||1),nz:-s*dx/(L||1)});Lt+=L});
  const at=(t,off)=>{t=((t%Lt)+Lt)%Lt;let g=segs[segs.length-1];for(const sg of segs)if(t<sg.s0+sg.L){g=sg;break}const u=(t-g.s0)/(g.L||1);return[g.p[0]+g.dx*u+g.nx*off,g.p[1]+g.dz*u+g.nz*off,g.nx,g.nz]};
  const top=(x)=>12.7+crest*Math.exp(-((x-xe)**2)/(2*9.5*9.5))+1.1*Math.exp(-((x-xe)**2)/(2*32*32));
  grp.add(Object.assign(new THREE.Mesh(skinGeo(PL,BAND-.35,(x)=>top(x)+.02,{seg:1}),M.backing),{name:'facade_backing_wall',castShadow:true,receiveShadow:true}));
  const W=1.7,H=2.1,D=.24;const pos=[],uv=[],fr=new Bag(),led=new Bag();
  const V=(t,y,off)=>{const a=at(t,off);return[a[0],y,a[1]]};
  const rib=(A,B,nrm)=>{const d=new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]);const L=d.length();const side=new THREE.Vector3().crossVectors(d,new THREE.Vector3(nrm[0],0,nrm[1])).normalize().multiplyScalar(.045);
    const g=new THREE.BufferGeometry();const a=[A[0]-side.x,A[1]-side.y,A[2]-side.z],b=[A[0]+side.x,A[1]+side.y,A[2]+side.z],c=[B[0]+side.x,B[1]+side.y,B[2]+side.z],e=[B[0]-side.x,B[1]-side.y,B[2]-side.z];
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...e],3));g.computeVertexNormals();fr.add(M.gold,g)};
  for(let i=0;i<Lt/(W/2);i++)for(let j=0;j<16;j++){if((i+j)%2)continue;const t=i*W/2,yc=BAND+H/2+j*H/2;const ctr=at(t,0);if(yc+H/2>top(ctr[0])+.15)continue;
    const b=V(t,yc-H/2,.5),r=V(t+W/2,yc,.5),tp=V(t,yc+H/2,.5),l=V(t-W/2,yc,.5),c=V(t,yc-H*.08,.5+D);
    const tri=(A,va,B,vb)=>{pos.push(...A,...B,...c);uv.push(.5,va,.5,vb,.5,.42)};tri(b,0,r,.5);tri(r,.5,tp,1);tri(tp,1,l,.5);tri(l,.5,b,0);
    const nrm=[ctr[2],ctr[3]];const e=(A)=>[A[0]+nrm[0]*.04,A[1],A[2]+nrm[1]*.04];rib(e(b),e(r),nrm);rib(e(r),e(tp),nrm);rib(e(tp),e(l),nrm);rib(e(l),e(b),nrm);
    const lg=new THREE.OctahedronGeometry(.055);lg.translate(b[0]+nrm[0]*.12,b[1]+.06,b[2]+nrm[1]*.12);led.add(M.led,lg)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const pm_=new THREE.Mesh(g,M.bronze);pm_.name='facade_diamond_panels';pm_.castShadow=true;pm_.receiveShadow=true;grp.add(pm_);
  const fm=fr.mesh('facade_gold_frames');fm.castShadow=false;grp.add(fm);const lm=led.mesh('facade_leds');lm.castShadow=false;grp.add(lm);
  grp.add(Object.assign(new THREE.Mesh(skinGeo(offsetPoly(Pu,.95),(x)=>top(x)-.22,(x)=>top(x)+.08,{seg:1}),M.gold),{name:'facade_top_trim'}));
  grp.add(Object.assign(new THREE.Mesh(skinGeo(offsetPoly(Pu,.9),BAND-.5,BAND-.3,{seg:3}),M.gold),{name:'facade_bottom_trim'}));
  return top}

// ---------------- buildings ----------------
const BLD=[],ENT={};
function building(o){
  const grp=new THREE.Group();grp.name=o.name;ROOT.add(grp);
  const L={pk:new THREE.Group(),g:new THREE.Group(),f1:new THREE.Group(),roof:new THREE.Group(),fac:new THREE.Group()};
  Object.entries(L).forEach(([k,v])=>{v.name=o.name+'_'+({pk:'Parking',g:'GroundFloor',f1:'FirstFloor',roof:'Roof',fac:'Facade'})[k];grp.add(v)});
  const Pg=clean(o.Pg),Pu=clean(o.Pu),Pp=clean(o.Pp);
  // parking
  parking(Pp,o.mapP,o.pk,L.pk);
  // ground floor
  slabs(Pg,LV.g,null,L.g,'ground');buildUnits(o.G,o.mapG,LV.g,Pg,'g',o.name,L.g);cores(o.cores,o.mapG,LV.g,LV.f1-SLAB-LV.g,L.g);
  downlights(Pg,LV.f1-SLAB-.02,rectsOf(o.G,o.mapG),L.g);
  const gl=new THREE.Mesh(skinGeo(Pg,LV.g,LV.f1-SLAB,{tw:3}),M.glass);gl.name='ground_curtain_glass';L.g.add(gl);
  {const B=new Bag();const Pp2=offsetPoly(Pg,.05);Pp2.forEach((p,i)=>{const q=Pp2[(i+1)%Pp2.length],Ln=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.round(Ln/6.5));
    for(let j=0;j<=k;j++){const x=p[0]+(q[0]-p[0])*j/k,z=p[1]+(q[1]-p[1])*j/k;B.box(M.stone,x,(LV.g+LV.f1)/2-.2,z,.75,LV.f1-LV.g,.75,-Math.atan2(q[1]-p[1],q[0]-p[0]))}});
    L.g.add(B.mesh('ground_stone_piers'));
    L.g.add(Object.assign(new THREE.Mesh(skinGeo(offsetPoly(Pg,.2),LV.f1-SLAB-.05,BAND-.3,{seg:3}),M.stone),{name:'floor_edge_band'}))}
  // first floor
  slabs(Pu,LV.f1,o.hole,L.f1,'first');buildUnits(o.U,o.mapU,LV.f1,Pu,'f1',o.name,L.f1);cores(o.cores,o.mapG,LV.f1,LV.roof-SLAB-LV.f1,L.f1);
  downlights(Pu,LV.roof-SLAB-.02,rectsOf(o.U,o.mapU),L.f1);
  // roof
  {const s=new THREE.Mesh(shapeGeo(Pu,o.hole&&[o.hole],SLAB),M.slab);s.position.y=LV.roof-SLAB;s.castShadow=s.receiveShadow=true;s.name='roof_slab';L.roof.add(s);
   const f=new THREE.Mesh(shapeGeo(Pu,o.hole&&[o.hole]),std({color:0x8c8a85,roughness:.9,name:'roof_membrane'}));f.position.y=LV.roof+.004;f.receiveShadow=true;L.roof.add(f);
   buildUnits(o.B,o.mapU,LV.roof,Pu,'roof',o.name,L.roof)}
  // facade
  const top=lattice(Pu,o.xe,o.crest,L.fac);
  // main entrance: on the west side beside unit 54, where the plan marks the opening and steps.
  // Built facing +z around the origin, then turned to face the passage.
  const zf=frontZ(Pg,o.xe),zl=frontZ(offsetPoly(Pu,.35),o.xe),[ex,ez]=M1(110,737.8);
  {const B=new Bag(),g0=LV.g,hd=3.15,ct=LV.f1-SLAB-.1;
   B.box(M.stone,0,ct,2.1,8.6,.5,4.6);B.box(M.gold,0,ct-.2,4.42,8.7,.1,.06);[-1,1].forEach(k=>B.box(M.gold,k*4.32,ct-.2,2.1,.06,.1,4.7));
   for(let k=0;k<4;k++)B.box(M.led,-2.7+k*1.8,ct-.26,2.4,.9,.02,.16);
   for(let k=0;k<3;k++){const h=g0*(3-k)/3;B.box(M.stone,0,h/2,.75+k*.55,6.4+k*1.3,h,1.5+k*.35);B.box(M.led,0,h-.012,1.5+k*.725+.01,6.2+k*1.3,.02,.025)}
   // gold portal, dark leaf frames, full-height pulls
   [-1,1].forEach(k=>{B.box(M.gold,k*2.5,(g0+ct-.25)/2,.12,.2,ct-.25-g0,.34);B.box(M.led,k*2.36,(g0+hd)/2,.27,.03,hd-g0-.1,.03)});
   B.box(M.gold,0,hd+.08,.12,5,.16,.34);B.box(M.frame,0,hd+.6,.1,4.8,.88,.1);B.box(M.gold,0,hd+1.08,.12,4.8,.06,.2);
   [-2.35,-1.4,-.03,.03,1.4,2.35].forEach(x=>B.box(M.frame,x,(g0+hd)/2,.12,.07,hd-g0,.09));
   B.box(M.frame,0,g0+.05,.12,4.8,.1,.09);B.box(M.frame,0,hd-.04,.12,4.8,.08,.09);
   [-.2,.2].forEach(x=>{B.box(M.gold,x,1.45,.26,.045,1.7,.045);[.75,2.15].forEach(y=>B.box(M.gold,x,y,.2,.03,.03,.12))});
   const m=B.mesh('entrance');m.rotation.y=-Math.PI/2;m.position.set(ex,0,ez);L.fac.add(m);
   const put=(mat,w,h,y,d,name)=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);q.rotation.y=-Math.PI/2;q.position.set(ex-d,y,ez);q.name=name;L.fac.add(q)};
   const dt=signTex('ورودی اصلی',640,112,'#ffd98a','#120f0c');put(std({map:dt,emissiveMap:dt,emissive:0xffffff,emissiveIntensity:1.2,roughness:.4,name:'sign_entrance'}),3.6,.63,hd+.6,.17,'sign_entrance');
   ENT.put=put}
  {const c=document.createElement('canvas');c.width=1024;c.height=240;const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
   const mat=std({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:2.2,alphaTest:.4,transparent:false,metalness:.6,roughness:.3,name:'sign_gilan_mall'});
   const sg=new THREE.Mesh(new THREE.PlaneGeometry(12,12*240/1024),mat);sg.position.set(o.xe,BAND+3.6,zl+.9);sg.name='sign_gilan_mall';L.fac.add(sg);ENT.put(mat,9,9*240/1024,BAND+3.1,1.3,'sign_gilan_mall_side');
   SIGNS.push(()=>{const g=c.getContext('2d');g.clearRect(0,0,1024,240);const gr=g.createLinearGradient(0,40,0,200);gr.addColorStop(0,'#fff3cf');gr.addColorStop(.5,'#ffcf6a');gr.addColorStop(1,'#d68f2a');g.fillStyle=gr;g.font='900 170px V';g.textAlign='center';g.textBaseline='middle';g.direction='rtl';g.fillText('گلد سنتر',512,128);tex.needsUpdate=true})}
  const b={...o,grp,L,Pg,Pu,zf,top};BLD.push(b);return b}
const SIGNS=[];
const BL1=building({name:'GilanMall',Pg:OUT0.map(p=>M1(...p)),Pu:OUT0.map(p=>M1(...p)),Pp:OUT0.map(p=>M1(...p)),mapP:M1,mapG:M1,mapU:M1,pk:PK0,G:G0,U:U0,B:B0,cores:core0,hole:ATR,xe:M1(310,958)[0],crest:3.8});
const BL2=null&&building({name:'Building2',Pg:OUTG2.map(p=>F1G(...p)),Pu:OUTU2.map(p=>F1U(...p)),Pp:OUTP2.map(p=>F1P(...p)),mapP:F1P,mapG:F1G,mapU:F1U,pk:PK1,G:G1,U:U1,B:B1,cores:core1,xe:F1G(181,360)[0],crest:3.2});

// ---------------- atrium: fountain, balustrade, triangulated skylight ----------------
const ATRG=new THREE.Group();ATRG.name='atrium';BL1.L.g.add(ATRG);
const JETS=[];
{const[rx,rz]=[ATR[2],ATR[3]];const B=new Bag();
 const ell=(r1,r2,y,h,mat,open=true)=>{const g=new THREE.CylinderGeometry(1,1,h,72,1,open);g.scale(r1,1,r2);g.translate(ATX,y+h/2,ATZ);B.add(mat,g)};
 ell(rx*.62,rz*.62,LV.g,.55,M.stone,false);ell(rx*.58,rz*.58,LV.g+.3,.26,M.water,false);
 const rim=new THREE.TorusGeometry(1,.06,8,96);rim.rotateX(Math.PI/2);rim.scale(rx*.62,1,rz*.62);rim.translate(ATX,LV.g+.56,ATZ);B.add(M.brass,rim);
 // planters with trees around the basin
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2,x=ATX+Math.cos(a)*rx*.86,z=ATZ+Math.sin(a)*rz*.86;const p=new THREE.CylinderGeometry(.55,.45,.7,20);p.translate(x,LV.g+.35,z);B.add(M.pot,p);
   const t=new THREE.CylinderGeometry(.07,.1,1.6,8);t.translate(x,LV.g+1.4,z);B.add(M.trunk,t);for(let k=0;k<3;k++){const l=new THREE.IcosahedronGeometry(.55+rnd()*.2,1);l.translate(x+(rnd()-.5)*.5,LV.g+2.3+rnd()*.5,z+(rnd()-.5)*.5);B.add(M.leaf,l)}}
 // first-floor void edge: glass balustrade + brass handrail
 const y1=LV.f1;ell(rx+.02,rz+.02,y1,1.1,M.glass);const hr=new THREE.TorusGeometry(1,.05,8,120);hr.rotateX(Math.PI/2);hr.scale(rx,1,rz);hr.translate(ATX,y1+1.12,ATZ);B.add(M.brass,hr);
 const band=new THREE.CylinderGeometry(1,1,SLAB+.02,96,1,true);band.scale(rx-.01,1,rz-.01);band.translate(ATX,y1-SLAB/2,ATZ);B.add(M.gold,band);
 const cove=new THREE.CylinderGeometry(1,1,.06,96,1,true);cove.scale(rx-.05,1,rz-.05);cove.translate(ATX,y1-SLAB-.03,ATZ);B.add(M.led,cove);
 ATRG.add(B.mesh('atrium_fountain_balustrade'));
 // jets
 const jg=new THREE.CylinderGeometry(.035,.06,1,8,1,true);jg.translate(0,.5,0);
 for(let i=0;i<20;i++){const a=i/20*Math.PI*2,j=new THREE.Mesh(jg,M.jet);j.position.set(ATX+Math.cos(a)*rx*.42,LV.g+.56,ATZ+Math.sin(a)*rz*.42);j.userData.h=2.6+(i%2)*1.6;j.userData.ph=i*.7;j.scale.y=j.userData.h;ATRG.add(j);JETS.push(j)}
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2,j=new THREE.Mesh(jg,M.jet);j.position.set(ATX+Math.cos(a)*rx*.15,LV.g+.56,ATZ+Math.sin(a)*rz*.15);j.userData.h=4.6;j.userData.ph=i;j.scale.y=4.6;ATRG.add(j);JETS.push(j)}
 // skylight: geodesic half-dome, glass + frames
 const ico=new THREE.IcosahedronGeometry(1,3).toNonIndexed();const p=ico.attributes.position;const keep=[];const edges=new Map();
 for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(k=>new THREE.Vector3(p.getX(i+k),p.getY(i+k),p.getZ(i+k)));if(v.some(q=>q.y<-.02))continue;keep.push(...v);
   for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];const key=[a,b].map(q=>q.toArray().map(x=>x.toFixed(3)).join(',')).sort().join('|');edges.set(key,[a,b])}}
 const S=new THREE.Vector3(rx+.35,3.4,rz+.35),O=new THREE.Vector3(ATX,LV.roof+.05,ATZ);const tf=q=>q.clone().setY(Math.max(q.y,0)).multiply(S).add(O);
 const dg=new THREE.BufferGeometry().setFromPoints(keep.map(tf));dg.computeVertexNormals();const SB=new Bag();SB.add(M.glass,dg);
 edges.forEach(([a,b])=>{const A=tf(a),Bv=tf(b);const d=Bv.clone().sub(A);const g=new THREE.BoxGeometry(.07,.07,d.length());g.lookAt(d);g.translate((A.x+Bv.x)/2,(A.y+Bv.y)/2,(A.z+Bv.z)/2);SB.add(M.brass,g)});
 const ring=new THREE.TorusGeometry(1,.14,8,96);ring.rotateX(Math.PI/2);ring.scale(rx+.35,1,rz+.35);ring.translate(ATX,LV.roof+.08,ATZ);SB.add(M.gold,ring);
 const sm_=SB.mesh('atrium_skylight');sm_.castShadow=false;BL1.L.roof.add(sm_);
 const al=new THREE.PointLight(0xffd9a8,1.2,40,2);al.position.set(ATX,LV.f1+3,ATZ);ATRG.add(al);const al2=al.clone();al2.position.y=LV.g+3.5;ATRG.add(al2);
}

// ---------------- site ----------------
const SITE=new THREE.Group();SITE.name='site';scene.add(SITE);
const SA=Math.atan2(180,800),[SX0,SZ00]=M1(560,1045),SZ0=SZ00+7;
const SD=[Math.cos(SA),-Math.sin(SA)],SN=[Math.sin(SA),Math.cos(SA)];
const SP=(s,off=0)=>[SX0+SD[0]*s+SN[0]*off,SZ0+SD[1]*s+SN[1]*off];
{const pv=new THREE.Mesh(new THREE.PlaneGeometry(220,150),M.pave);pv.rotation.x=-Math.PI/2;pv.position.set(10,-.01,-2);pv.receiveShadow=true;pv.name='plaza';
 const uv=pv.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*220,uv.getY(i)*150);SITE.add(pv);
 const gr=new THREE.Mesh(new THREE.CircleGeometry(1400,64),M.grass);gr.rotation.x=-Math.PI/2;gr.position.y=-.06;gr.receiveShadow=true;SITE.add(gr);
 const B=new Bag(),len=700;const strip=(w,off,m,h,y=0)=>{const g=new THREE.BoxGeometry(len,h,w);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*len,uv.getY(i)*w);g.rotateY(SA);const p=SP(0,off);g.translate(p[0],y+h/2,p[1]);B.add(m,g)};
 strip(14,0,M.asph,.04,-.02);strip(4.2,-9.2,M.pave,.18,-.02);strip(4.2,9.2,M.pave,.18,-.02);strip(.3,-7.1,M.curb,.2,-.02);strip(.3,7.1,M.curb,.2,-.02);
 for(let s=-340;s<340;s+=7){const[x,z]=SP(s);B.box(M.paint,x,.03,z,3,.02,.16,SA)}
 for(let s=-200;s<220;s+=18)for(const off of[-9.8,9.8]){const[x,z]=SP(s,off);B.box(M.frame,x,3.6,z,.16,7.2,.16);const[hx,hz]=SP(s,off+(off<0?1.2:-1.2));B.box(M.frame,(x+hx)/2,7.15,(z+hz)/2,.1,.1,2.4,SA+Math.PI/2);B.box(M.led,hx,7.05,hz,.7,.1,.35,SA)}
 for(let s=-200;s<220;s+=18)for(const off of[-9.6,9.6]){const[x,z]=SP(s+9,off);tree(B,x,z,1+rnd()*.3)}
 [[-40,-50],[-44,-20],[-42,10],[-44,40],[20,-50],[110,-40],[118,-10],[116,20],[104,40],[28,-12],[27,12]].forEach(([x,z])=>tree(B,x,z,1.2+rnd()*.4));
 const m=B.mesh('street_and_landscape');SITE.add(m);
 const H=new Bag();for(let i=0;i<26;i++){const a=-.3-rnd()*2.6,r=700+rnd()*300;const g=new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2);g.scale(160+rnd()*200,50+rnd()*110,120+rnd()*120);g.translate(Math.cos(a)*r,-2,Math.sin(a)*r);H.add(M.hill,g)}
 const hm=H.mesh('hills');hm.castShadow=hm.receiveShadow=false;SITE.add(hm);
 const CB=new Bag();for(let i=0;i<10;i++){const s=-60+i*15+rnd()*6;const[x,z]=SP(s,i%2?3.3:-3.3);car(CB,x,0,z,-SA+(i%2?Math.PI:0))}SITE.add(CB.mesh('street_cars'))}
function tree(B,x,z,s){if(FILM){const[ex,ez]=M1(310,958);if(z>ez+4&&z<ez+45&&x>ex-34&&x<ex+9)return;
    foliage=foliage||std({map:ctex(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<150;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*108,v=rnd()*46|0;g.save();g.translate(128+Math.cos(a)*d,128+Math.sin(a)*d);g.rotate(rnd()*6.283);g.fillStyle=`rgb(${48+v},${76+v},${32+v*.5|0})`;g.beginPath();g.ellipse(0,0,15,6,0,0,7);g.fill();g.restore()}}),alphaTest:.45,side:THREE.DoubleSide,roughness:.9,name:'foliage'});
    const t=new THREE.CylinderGeometry(.07*s,.15*s,3.6*s,8);t.translate(x,1.8*s,z);B.add(M.trunk,t);
    for(let k=0;k<150;k++){const a=rnd()*6.283,c=rnd()*2-1,q=Math.sqrt(1-c*c),d=.55+.45*Math.sqrt(rnd()),n=[Math.cos(a)*q,c,Math.sin(a)*q];const g=new THREE.PlaneGeometry(1.05*s,1.05*s);g.rotateX(rnd()*3.14);g.rotateY(rnd()*6.283);g.translate(x+n[0]*1.75*s*d,(4.3+n[1]*1.6*d)*s,z+n[2]*1.75*s*d);
      const nn=g.attributes.normal;for(let i=0;i<4;i++)nn.setXYZ(i,n[0]*.8,n[1]*.6+.5,n[2]*.8);B.add(foliage,g)}return}
  const t=new THREE.CylinderGeometry(.1*s,.16*s,3.2*s,8);t.translate(x,1.6*s,z);B.add(M.trunk,t);
  for(let k=0;k<6;k++){const l=new THREE.IcosahedronGeometry((.9+rnd()*.4)*s,2);l.translate(x+(rnd()-.5)*1.4*s,(3.6+rnd()*1.4)*s,z+(rnd()-.5)*1.4*s);B.add(M.leaf,l)}}

// ---------------- lights ----------------
const hemi=new THREE.HemisphereLight(0xcfe0ff,0x3a3326,.6);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1dc,2.6);sun.position.set(-120,170,140);sun.target.position.set(0,0,0);scene.add(sun,sun.target);
sun.castShadow=true;sun.shadow.mapSize.set(HEADLESS?2048:4096,HEADLESS?2048:4096);Object.assign(sun.shadow.camera,{left:-75,right:75,top:75,bottom:-75,near:20,far:500});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;

// ---------------- post ----------------
const isGL2=renderer.capabilities.isWebGL2;
const rt=isGL2?new THREE.WebGLMultisampleRenderTarget(2,2,{type:THREE.HalfFloatType,stencilBuffer:true}):new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType});
if(isGL2)rt.samples=4;
const composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.7,.5,.9);composer.addPass(bloom);
composer.addPass(new ShaderPass(GammaCorrectionShader));

// ---------------- accurate floors, built from the drawings ----------------
const PLAN=new URLSearchParams(location.search).has('build')?null:await loadPlan();
async function loadPlan(){
  const T=new THREE.TextureLoader(),get=(u,rep)=>new Promise((ok,no)=>T.load(u,x=>{x.wrapS=x.wrapT=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;if(rep){x.repeat.set(1/rep,1/rep);x.anisotropy=8}else{x.generateMipmaps=false;x.minFilter=THREE.LinearFilter}ok(x)},undefined,no));
  const[S,marble,noir,wood,ripple,lg,lu]=await Promise.all([fetch('plan.json').then(r=>r.json()),get('tex/marble.webp',3),get('tex/noir.webp',2.6),get('tex/wood.webp',1.6),get('tex/ripple.webp',1),get('light/G.webp'),get('light/U.webp')]);
  [marble,noir,wood,lg,lu].forEach(x=>x.encoding=THREE.sRGBEncoding);
  const P=buildPlan(S,{fa,tex:{marble,noir,wood,ripple}});
  P.cutW=P.cut.clone();
  // baked light replaces the sky's diffuse part; each floor has its own map
  const maps=THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+=[^;]*;/,'').replace('#ifdef USE_LIGHTMAP','if(rI>.5)irradiance=vec3(0.);\n#ifdef USE_LIGHTMAP'),dup=new Map();
  P.mirror={rT:{value:null},rM:{value:new THREE.Matrix4()},rK:{value:0},rI:{value:0},rY:{value:0},rP:{value:new THREE.Vector2(1/512,1/512)}};
  const patch=m=>{const kind=m.name;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,P.mirror);
      sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 wP;\nvoid main() {').replace('#include <project_vertex>','#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
      let f=sh.fragmentShader.replace('#include <lights_fragment_maps>',maps).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nfloat occ=clamp(dot(lightMapTexel.rgb,vec3(.33))*2.6,.06,1.);reflectedLight.indirectSpecular*=occ;');
      f=f.replace('void main() {','varying vec3 wP;uniform sampler2D rT;uniform mat4 rM;uniform float rK,rY,rI;uniform vec2 rP;float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\nvoid main() {');
      // large slabs, each cut from another part of the stone; planks laid with staggered ends
      if(kind==='floor'||kind==='plank'){const fl=kind==='floor';f=f.replace('#include <map_fragment>',`vec2 q0=vUv*${fl?'3.':'1.6'},sz=vec2(${fl?'1.2,1.2':'1.5,.15'});${fl?'':'q0.x+=floor(q0.y/.15)*.47;'}vec2 id=floor(q0/sz),fq=q0-id*sz;vec2 ed=min(fq,sz-fq);float hh=h1(id+.37);vec2 uq=vUv+vec2(hh,h1(id+7.1))*7.;${fl?'if(hh>.5)uq=uq.yx;':''}
vec4 tc=mapTexelToLinear(texture2DGradEXT(map,uq,dFdx(vUv),dFdy(vUv)));float jw=${fl?'.0022':'.0012'},px=length(fwidth(q0))*.7,jn=1.-smoothstep(jw,jw+px,min(ed.x,ed.y));tc.rgb*=${fl?'.94+.1*hh':'.72+.6*hh'};tc.rgb*=1.-jn*${fl?'.42':'.7'}*clamp(jw*2./px,0.,1.);diffuseColor*=tc;`)}
      if(kind==='floor'||kind==='plank'||kind==='dark'){const rough=kind==='plank'?'5.':'2.2',str=kind==='plank'?'.55':'1.';
        f=f.replace('reflectedLight.indirectSpecular*=occ;','bool mir=rK>.5&&abs(wP.y-rY)<.05;reflectedLight.indirectSpecular*=mir?0.:occ;').replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
if(mir){vec4 rc=rM*vec4(wP,1.);vec2 u=rc.xy/rc.w;vec3 a=vec3(0.);for(int i=0;i<9;i++){float g=float(i)*2.4;a+=min(texture2D(rT,u+vec2(cos(g),sin(g))*sqrt(float(i)/9.)*rP*${rough},1.).rgb,vec3(1.));}float c=clamp(dot(normalize(cameraPosition-wP),vec3(0.,1.,0.)),0.,1.),F=(.05+.95*pow(1.-c,5.))*${str};gl_FragColor.rgb=mix(gl_FragColor.rgb,a/9.,min(F,.75));}`)}
      sh.fragmentShader=f};m.customProgramCacheKey=()=>'lm-'+kind};
  P.root.traverse(o=>{const m=o.material;if(!o.isMesh||!m.userData?.lm)return;let k=o;while(k.name!=='G'&&k.name!=='U')k=k.parent;const id=m.name+k.name;if(!dup.has(id)){const c=m.clone();c.clippingPlanes=m.clippingPlanes?[/shell|paint|dark|marble/.test(m.name)?P.cutW:P.cut]:null;c.name=m.name;c.lightMap=k.name==='G'?lg:lu;c.lightMapIntensity=LMAX;patch(c);dup.set(id,c)}o.material=dup.get(id)});
  P.lit=[...dup.values()];P.mats.push(...P.lit);
  // parking, roof and the outside
  const O=P.out=buildOutside(S,P.M,{marble,noir,wood},fa);P.oroot=new THREE.Group();P.oroot.add(O.pk,O.roof,O.skin,O.site);P.oroot.position.set(ATX,0,ATZ);
  P.units.push(...O.units);P.floors.pk={y:PKY,slab:O.slabs.pk,g:O.pk};P.floors.roof={y:RZ,slab:O.slabs.roof,g:O.roof};P.floors.ext={y:GL-.01,slab:[],g:O.site};P.floors.ex={y:1e3,slab:[],g:new THREE.Group()};
  // the paving of the square is slightly wet: it mirrors the lit building
  O.square.onBeforeCompile=sh=>{Object.assign(sh.uniforms,P.mirror);sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 wP;\nvoid main() {').replace('#include <project_vertex>','#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 wP;uniform sampler2D rT;uniform mat4 rM;uniform float rK,rY;uniform vec2 rP;float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\nvoid main() {').replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
if(rK>.5&&abs(wP.y-rY)<.05){vec4 rc=rM*vec4(wP,1.);float w=.35+.65*smoothstep(.3,.7,n1(wP.xz*.55)*.65+n1(wP.xz*2.1)*.35);vec2 u=rc.xy/rc.w+(vec2(n1(wP.xz*3.),n1(wP.zx*3.+9.))-.5)*.012;vec3 a=vec3(0.);for(int i=0;i<14;i++){float g=float(i)*2.4,q=sqrt(float(i)/14.);a+=min(texture2D(rT,u+vec2(cos(g)*q*2.,sin(g)*q*9.)*rP,1.).rgb,vec3(1.));}float c=clamp(dot(normalize(cameraPosition-wP),vec3(0.,1.,0.)),0.,1.),F=.05+.95*pow(1.-c,4.);gl_FragColor.rgb+=a/14.*min(F,.8)*w;}`)};O.square.customProgramCacheKey=()=>'square';return P}
renderer.localClippingEnabled=true;
if(PLAN){PLAN.root.position.set(ATX,0,ATZ);PLAN.root.visible=false;scene.add(PLAN.root);scene.add(PLAN.oroot)}
const ENV0=scene.environment;
// a picture of the surroundings, so gold and glass reflect the real room
const probes=new Map();
function probe(x,y,z,size=256){const R=PLAN.root,keep=[renderer.toneMappingExposure,PLAN.gemMesh.visible,PLAN.jets.visible,renderer.shadowMap.autoUpdate,PLAN.cut.constant,PLAN.mirror.rK.value];const rt=new THREE.WebGLCubeRenderTarget(size,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),c=new THREE.CubeCamera(.05,200,rt);c.position.set(x,y,z);scene.add(c);
  renderer.toneMappingExposure=.3;renderer.shadowMap.autoUpdate=false;PLAN.gemMesh.visible=PLAN.jets.visible=false;PLAN.cut.constant=1e3;PLAN.mirror.rK.value=0;if(selPoly)selPoly.visible=false;c.update(renderer,scene);scene.remove(c);
  [renderer.toneMappingExposure,PLAN.gemMesh.visible,PLAN.jets.visible,renderer.shadowMap.autoUpdate,PLAN.cut.constant,PLAN.mirror.rK.value]=keep;return rt}
function roomEnv(p,y){const k=[p[0].toFixed(1),p[1].toFixed(1),y].join();if(!probes.has(k)){if(probes.size>7){const f=probes.keys().next().value;probes.get(f).dispose();probes.delete(f)}const rt=probe(ATX+p[0],y,ATZ-p[1],128);probes.set(k,pm.fromCubemap(rt.texture));rt.dispose()}return probes.get(k).texture}
function gemLight(){if(PLAN.gem.uniforms.env.value)return;const v=[PLAN.floors.g.ceil.visible,PLAN.floors.f1.ceil.visible,PLAN.floors.f1.g.visible];PLAN.floors.g.ceil.visible=PLAN.floors.f1.ceil.visible=PLAN.floors.f1.g.visible=true;const rt=probe(ATX,3.2,ATZ,512);[PLAN.floors.g.ceil.visible,PLAN.floors.f1.ceil.visible,PLAN.floors.f1.g.visible]=v;PLAN.gem.uniforms.env.value=rt.texture}
// polished floors: the room drawn once more from below the floor
const MR=new THREE.WebGLRenderTarget(4,4,{stencilBuffer:true,type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),mcam=new THREE.PerspectiveCamera();
function mirror(){const y=PLAN.floors[mode].y,w=Math.round(innerWidth*DPR*.5),h=Math.round(innerHeight*DPR*.5);if(MR.width!==w||MR.height!==h){MR.setSize(w,h);PLAN.mirror.rP.value.set(1/w,1/h).multiplyScalar(h/300)}
  camera.updateMatrixWorld();const p=camera.position.clone();p.y=2*y-p.y;const d=camera.getWorldDirection(new THREE.Vector3());d.y=-d.y;mcam.position.copy(p);mcam.up.set(0,1,0);const u=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);mcam.up.set(-u.x,u.y,-u.z);mcam.lookAt(p.clone().add(d));mcam.near=camera.near;mcam.far=camera.far;mcam.updateMatrixWorld();mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert();mcam.projectionMatrix.copy(camera.projectionMatrix);
  PLAN.mirror.rM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
  const pl=new THREE.Plane(new THREE.Vector3(0,1,0),-(y+.012)).applyMatrix4(mcam.matrixWorldInverse),c=new THREE.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),e=mcam.projectionMatrix.elements,q=new THREE.Vector4((Math.sign(c.x)+e[8])/e[0],(Math.sign(c.y)+e[9])/e[5],-1,(1+e[10])/e[14]);c.multiplyScalar(2/c.dot(q));e[2]=c.x;e[6]=c.y;e[10]=c.z+1;e[14]=c.w;mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
  const U=PLAN.mirror,a=renderer.shadowMap.autoUpdate;U.rK.value=0;U.rT.value=null;U.rY.value=y;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(MR);renderer.clear();renderer.render(scene,mcam);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=a;U.rT.value=MR.texture;U.rK.value=1}
const inHall=()=>INS||(tour?.H&&tour.n===1);
function draw(){if(PLAN&&!INS&&!(tour?.H&&tour.n===1)){const n=cl(camera.position.distanceTo(controls.target)*.06,.2,5);if(Math.abs(n-camera.near)>.02){camera.near=n;camera.updateProjectionMatrix()}} // a far near plane keeps thin layers apart
  if(PLAN&&onPlan()){PLAN.gem.uniforms.t.value=performance.now()/1000;PLAN.water.material.normalMap.offset.set(performance.now()/42000%1,performance.now()/61000%1);PLAN.cutW.constant=Math.min(PLAN.cut.constant,PLAN.out.roof.visible?RZ-.03:1e3);if(inHall()||mode==='ext')mirror();else PLAN.mirror.rK.value=0}composer.render()}
const PGND=new THREE.Mesh(new THREE.CircleGeometry(400,48),std({color:0xd8d2c8,roughness:.95,name:'plan_ground'}));PGND.rotation.x=-Math.PI/2;PGND.position.y=GL-.02;PGND.receiveShadow=true;PGND.visible=false;scene.add(PGND);
const onPlan=()=>!!PLAN;
const OUTER=()=>!INS&&(mode==='ext'||mode==='roof'||(tour?.H&&tour.n===0));
// ---------------- the levels pulled apart, one above the other ----------------
const EX=(()=>{if(!PLAN)return null;const K=['pk','g','f1','roof'],F=PLAN.floors,E={k:0,on:false,K,y:{},pairs:[],ref:[]},top=k=>k==='g'?0:F[k].y,box=r=>new THREE.Path([[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]].map(p=>new THREE.Vector2(...p)));
  let P=20;E.fit=()=>{P=innerWidth<innerHeight?31:20;K.forEach((k,i)=>E.y[k]=(i-1)*P-top(k))};E.fit(); // how far each level moves from its true height
  const own={g:new THREE.Plane(new THREE.Vector3(0,-1,0),CUT),f1:new THREE.Plane(new THREE.Vector3(0,-1,0),CUT)};
  // both shop floors are cut open at once, so each needs materials with its own cutting plane
  for(const k of['g','f1']){const dup=new Map(),one=m=>{if(!m.clippingPlanes?.length||m.isShaderMaterial)return m;if(!dup.has(m)){const c=m.clone();c.name=m.name;c.clippingPlanes=[own[k]];c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;dup.set(m,c);E.ref.push([m,c])}return dup.get(m)};
    F[k].g.traverse(o=>{if(!o.material)return;const a=o.material,b=Array.isArray(a)?a.map(one):one(a);if(a!==b)E.pairs.push([o,a,b])})}
  // a slab edge and underside for every level, and four rods that show how they line up
  const g=E.grp=new THREE.Group(),side=std({color:0x3a322b,roughness:.6,name:'ex_side'}),gold=std({color:0xe0b060,roughness:.35,metalness:.6,emissive:0xe0a850,emissiveIntensity:.45,name:'ex_gold'});g.position.set(ATX,0,ATZ);g.visible=false;scene.add(g);
  E.slabs=K.map((k,i)=>{const s=new THREE.Shape(F[k].slab.map(p=>new THREE.Vector2(...p)));if(i>1){const e=new THREE.Path();e.absellipse(0,0,4.5,7.96,0,Math.PI*2);s.holes.push(e,box(i>2?ESC.r2:ESC.r1))}
    const q=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.6,bevelEnabled:false,curveSegments:40}).rotateX(-Math.PI/2),side);g.add(q);const l=new THREE.CatmullRomCurve3(F[k].slab.map(p=>new THREE.Vector3(p[0],0,-p[1])),true,'catmullrom',0),r=new THREE.Mesh(new THREE.TubeGeometry(l,F[k].slab.length*6,.09,6,true),gold);g.add(r);return[q,r]});
  const far=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>F.f1.slab.filter(p=>inPoly(p[0]*.985,p[1]*.985,F.g.slab)&&inPoly(p[0]*.985,p[1]*.985,F.pk.slab)).reduce((m,p)=>a*p[0]*2+b*p[1]>a*m[0]*2+b*m[1]?p:m));
  E.rods=far.map(p=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1,8),gold);q.position.set(p[0]*.985,0,-p[1]*.985);g.add(q);return q});
  E.place=k=>{E.k=k;for(const n of K){const d=E.y[n]*k;F[n].g.position.y=(n==='f1'?F.f1.y:0)+d}own.g.constant=CUT;own.f1.constant=F.f1.y+E.y.f1*k+CUT;
    E.slabs.forEach(([q,r],i)=>{const y=F[K[i]].y+E.y[K[i]]*k;q.position.y=y-.67;r.position.y=y-.12});const a=F.pk.y+E.y.pk*k,b=F.roof.y+E.y.roof*k;E.rods.forEach(q=>{q.scale.y=b-a;q.position.y=(a+b)/2})};
  E.sync=()=>E.ref.forEach(([m,c])=>{c.envMapIntensity=m.envMapIntensity;c.lightMapIntensity=m.lightMapIntensity;c.emissiveIntensity=m.emissiveIntensity;c.emissive?.copy(m.emissive)});
  E.set=(on,instant)=>{if(on===E.on)return;E.on=on;E.pairs.forEach(([o,a,b])=>o.material=on?b:a);g.visible=on;E.anim=null;E.fit();E.place(on&&instant?1:0);if(on&&!instant)E.anim=performance.now()};
  E.step=now=>{if(!E.anim)return false;const u=cl((now-E.anim-250)/1700);E.place(1-Math.pow(1-u,3));if(u>=1){E.anim=null;PLAN.focus({g:1,f1:1},null,E.y.f1)}return true};
  E.view=(k=1)=>{const n=innerWidth<innerHeight,a=innerWidth/innerHeight,d=(n?Math.max(200,93/a):Math.max(122,170/a))*k,e=n?.47:.42,h=n?1.12:.42,c=[ATX+2,P*.5-(n?6:3.5),ATZ-6];return[[c[0]+d*Math.cos(e)*Math.cos(h),c[1]+d*Math.sin(e),c[2]+d*Math.cos(e)*Math.sin(h)],c]};
  return E})();
// which parts of the model each view needs
function parts(){const O=PLAN.out,I=!!inHall(),ext=mode==='ext',roof=mode==='roof',pk=mode==='pk'&&!I,ex=mode==='ex';PLAN.root.visible=!pk;O.pk.visible=pk||ex;O.skin.visible=O.site.visible=I||ext||roof;O.roof.visible=(ext||roof||ex)&&!I;O.lids.visible=ext;PGND.visible=!I&&!ext&&!roof&&!ex;PGND.position.y=pk?PKY-.03:GL-.02;PLAN.floors.f1.g.children.forEach(o=>{if(o.isMesh&&o.material.clippingPlanes?.[0]===PLAN.cutW)o.castShadow=!O.roof.visible});for(const k of['g','f1'])PLAN.floors[k].g.children.forEach(o=>{if(o.name==='shell')o.visible=!ext||I}) /* the plain outer walls sit behind the façade */}

// ---------------- day / night ----------------
const ALLMATS=new Set();scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>ALLMATS.add(m))});
const base=new Map();ALLMATS.forEach(m=>base.set(m,m.emissiveIntensity));
let night=true;
function setNight(v){night=v;$('bNight').classList.toggle('on',v);$('bNight').textContent=v?'شب':'روز';
  scene.background=v?SKY.night:SKY.day;scene.fog=new THREE.FogExp2(v?0x121a28:0xc9d6e2,v?.0012:.0009);
  hemi.intensity=v?.12:.65;hemi.color.set(v?0x7c90c0:0xcfe0ff);sun.intensity=v?.25:2.6;sun.color.set(v?0x9fb4e0:0xfff1dc);sun.castShadow=!v;
  ALLMATS.forEach(m=>{m.envMapIntensity=v?(m===M.glass||m===M.water?.5:.16):1;if(m.emissive&&base.get(m)!==undefined){const k=m===M.bronze?(v?1:.08):m===M.gold?(v?1:.15):m.name.startsWith('sign')?(v?1:.6):(v?1:.5);m.emissiveIntensity=base.get(m)*k}});
  hem.water=1;bloom.strength=v?.75:.12;renderer.toneMappingExposure=v?1.05:1;
  document.body.classList.toggle('lite',!!onPlan()&&!v);
  if(onPlan()){const I=!!inHall(),X=!I&&(mode==='ext'||mode==='roof'),K=!I&&(mode==='pk'||mode==='ex');parts();PLAN.out.setNight(v);PLAN.mirror.rI.value=I?1:0;hemi.intensity=I?(v?.16:.6):X?(v?.3:.6):K?(v?.3:.45):v?.1:.42;hemi.color.set(X?(v?0x8fa3d0:0xdbe7ff):v?0xffe6c4:0xf2f4ff);sun.intensity=I?0:X?(v?.3:2.3):v?.18:1.05;sun.color.set(X&&v?0x9fb4e0:v?0xffdcae:0xfff1dc);sun.castShadow=!I&&mode!=='ex';PLAN.mats.forEach(m=>{m.envMapIntensity=I?2.6:v?.5:.7;if(m.lightMap)m.lightMapIntensity=LMAX*(I?1:v?1:.72)});PLAN.M.facade.envMapIntensity=X?(v?.16:.5):I?2.6:.5;PGND.material.color.set(v?0x37312b:0xd8d1c6).convertSRGBToLinear();PGND.material.envMapIntensity=.3;
    PLAN.gem.uniforms.ex.value=I?3:2.6;PLAN.water.material.emissive.setRGB(.01,.17,.2);PLAN.water.material.emissiveIntensity=v?.9:.15;scene.background=I||X?(v?SKY.night:SKY.day):PBG[v?mode==='ex'?2:0:1];scene.fog=X?new THREE.FogExp2(v?0x18202f:0xc9d6e2,v?.0035:.0018):null;bloom.strength=I?.16:X?(v?.42:.06):v?.2:.05;renderer.toneMappingExposure=I?1.02:v?1.0:.9;PLAN.cut.constant=I||X?1e3:PLAN.floors[mode].y+CUT;if(!I)scene.environment=ENV0;EX.sync()}need()}
let INS=null;const PBG=[new THREE.Color(0x171411),new THREE.Color(0xe4dfd6),new THREE.Color(0x030302)];
const hem={};

// ---------------- camera, controls ----------------
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.08;controls.maxPolarAngle=Math.PI*.495;controls.minDistance=1.5;controls.maxDistance=600;
controls.addEventListener('change',()=>need());
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();need()}
addEventListener('resize',resize);
let fly=null;
function flyTo(pos,tgt,dur=1.6){fly={p0:camera.position.clone(),t0:controls.target.clone(),p1:new THREE.Vector3(...pos),t1:new THREE.Vector3(...tgt),s:performance.now(),d:dur*1000};need()}
const e1=BL1.xe,z1=BL1.zf;
const VIEWS={
 ext:[[e1-30,4.5,z1+42],[e1+8,9,z1-6]],
 pk:[[30,55,75],[0,-4,0]],g:[[34,62,80],[0,0,0]],f1:[[34,66,82],[0,5,0]],roof:[[34,70,86],[0,11,0]],
 atr:[[ATX+5,LV.g+2.2,ATZ+ATR[3]+9],[ATX,LV.g+3.5,ATZ]]};
let mode='ext';
function setMode(m,instant){if(EX)EX.set(m==='ex',instant);mode=m;document.querySelectorAll('#bar [data-m]').forEach(b=>{b.classList.toggle('on',b.dataset.m===m);if(b.dataset.m===m)$('bar').scrollTo({left:b.offsetLeft+b.offsetWidth/2-$('bar').clientWidth/2,behavior:'smooth'})});
  const ord={pk:0,g:1,f1:2,roof:3,ext:4};const k=ord[m];
  BLD.forEach(b=>{b.L.pk.visible=k===0;b.L.g.visible=k>=1;b.L.f1.visible=k>=2;b.L.roof.visible=k>=3;b.L.fac.visible=k===4});
  SITE.children.forEach(c=>{if(c.name==='plaza'||c.geometry?.type==='CircleGeometry')c.visible=k!==0});
  controls.maxPolarAngle=m==='ext'?Math.PI*.495:Math.PI*.49;
  const v=VIEWS[m]||VIEWS.ext;if(instant){camera.position.set(...v[0]);controls.target.set(...v[1]);camera.lookAt(...v[1])}else flyTo(...v);selectUnit(null);
  if(PLAN){leave();const p=m==='g'||m==='f1',w=m==='ext'||m==='roof',x=m==='ex';BL1.grp.visible=SITE.visible=false;PLAN.floors.f1.g.visible=m==='f1'||w||x;gemLight();PLAN.floors.g.ceil.visible=m==='f1'||w;PLAN.floors.f1.ceil.visible=w;PLAN.focus({g:m==='g'||w||x,f1:m==='f1'||w||x&&instant},null,x?EX.y.f1:undefined);
    controls.maxDistance=x?320:190;controls.maxPolarAngle=m==='ext'?Math.PI*.488:Math.PI*.49;buildLabels(m==='ext'?null:m);const V=x?EX.view():m==='ext'?extView():planView(m);if(instant){camera.position.set(...V[0]);controls.target.set(...V[1]);camera.lookAt(...V[1])}else{camera.position.set(...(x?EX.view(1.2):m==='ext'?extView(1.35):planView(m,1.25))[0]);controls.target.set(...V[1]);flyTo(...V)}}
  setNight(night);$('hint').style.display=m==='ext'?'':'none';need()}
// frame the whole floor: from the east on a wide screen, from the south on a tall one
const extView=(k=1)=>{const n=innerWidth<innerHeight,c=[ATX+(n?11:11.5),n?4.4:4.6,ATZ+(n?13.5:12)],d=(n?44:31)*k,a=n?.62:.56;return[[c[0]+d*Math.cos(a),n?5.4:3.4,c[2]+d*Math.sin(a)],c]};
function planView(m,k=1){const y=PLAN.floors[m].y,a=innerWidth/innerHeight,c=[ATX+(a<1?1:3),y,ATZ-6.4];const d=(a<1?Math.max(92,54/Math.tan(.3839)/a*.455):Math.max(78,122/a))*k,e=a<1?1.02:.96;return[a<1?[c[0],y+d*Math.sin(e),c[2]+d*Math.cos(e)]:[c[0]+d*Math.cos(e),y+d*Math.sin(e),c[2]+4],c]}

// ---------------- number labels over the shops ----------------
let LB=[],tags=true;const lbox=$('lbl');
$('bTag').onclick=()=>{tags=!tags;$('bTag').classList.toggle('on',tags);$('bTag').setAttribute('aria-pressed',tags);need()};
function buildLabels(m){lbox.textContent='';LB=[];if(!m)return;if(m==='ex'){EX.K.forEach(k=>{const e=document.createElement('i');e.textContent=FLN[k];lbox.appendChild(e);LB.push({u:{id:FLN[k],go:k},e,v:new THREE.Vector3()})});return}PLAN.units.filter(u=>u.fl===m).forEach(u=>{const e=document.createElement('i');e.textContent=fa(u.id);lbox.appendChild(e);LB.push({u,e,v:new THREE.Vector3(ATX+u.c[0],u.y+(u.h||CUT)+.5,ATZ-u.c[1])})})}
const pv=new THREE.Vector3();
function placeLabels(){if(!LB.length)return;if(!tags){lbox.style.display='none';LB.forEach(l=>l.r=null);return}const W=innerWidth,H=innerHeight,put=[];lbox.style.display=INS||tour?'none':'';if(INS||tour)return;
  // level names sit at the left end of each slab
  if(mode==='ex')LB.forEach(l=>{const k=l.u.go,y=PLAN.floors[k].y+EX.y[k]*EX.k;let m=9;for(const p of PLAN.floors[k].slab){pv.set(ATX+p[0],y,ATZ-p[1]).project(camera);if(pv.x<m){m=pv.x;l.v.set(ATX+p[0],y,ATZ-p[1])}}});
  const L=LB.map(l=>{pv.copy(l.v).project(camera);const x=(pv.x+1)*W/2;return{l,x:l.u.go?Math.max(x-20,l.e.offsetWidth/2+8):x,y:(1-pv.y)*H/2,z:pv.z}}).sort((a,b)=>(b.l.u===sel)-(a.l.u===sel)||a.z-b.z);
  for(const q of L){const w=q.l.u.go?q.l.e.offsetWidth:q.l.u.id.length*7+12,ok=q.z<1&&q.x>0&&q.x<W&&q.y>0&&q.y<H&&!put.some(p=>Math.abs(p.x-q.x)<(p.w+w)/2-2&&Math.abs(p.y-q.y)<17);q.w=w;q.l.r=ok?q:null;q.l.e.style.opacity=ok?1:0;if(ok){put.push(q);q.l.e.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;q.l.e.className=q.l.u.go?'lv':q.l.u===sel?'on':''}}}

// ---------------- walking inside ----------------
const lookSpeed=controls.rotateSpeed;
function stand(p,dir,m,info,dur=1.7){INS={m,unit:info||null};document.body.classList.add('inside');$('card').classList.remove('show');if(selPoly)selPoly.visible=false;
  $('inT').textContent=info?'مغازه '+fa(info.id):'سالن الماس';$('inS').textContent=info?FLN[info.fl]+' · '+fa(info.a)+' متر مربع':FLN[m]||FLN[m==='f1'?'f1':'g'];$('inP').style.display=$('inN').style.display=info?'':'none';
  const y=PLAN.floors[m].y+1.6,a=new THREE.Vector3(ATX+p[0],y,ATZ-p[1]),b=a.clone().add(new THREE.Vector3(dir[0],-.07,-dir[1]).normalize().multiplyScalar(.5));controls.minDistance=.01;controls.maxDistance=1e4;controls.maxPolarAngle=Math.PI*.8;controls.minPolarAngle=Math.PI*.25;controls.enableZoom=controls.enablePan=false;controls.rotateSpeed=-.35;camera.near=.05;
  PLAN.floors.f1.g.visible=true;setNight(night);ceils(true);PLAN.focus({g:1,f1:1},[p[0],p[1],y]);scene.environment=roomEnv(p,y);if(camera.position.distanceTo(a)>16){ceils(false);PLAN.cut.constant=PLAN.floors[m].y+CUT;PLAN.floors.f1.g.visible=m==='f1'}flyTo(a.toArray(),b.toArray(),dur);fly.f0=camera.fov;fly.f1=innerWidth<innerHeight?78:64;fly.end=()=>{ceils(true);PLAN.cut.constant=1e3;PLAN.floors.f1.g.visible=true}}
function ceils(v){PLAN.floors.g.ceil.visible=PLAN.floors.f1.ceil.visible=v}
function leave(){if(!INS)return;ceils(false);PLAN.floors.f1.g.visible=INS.m==='f1';PLAN.floors.g.ceil.visible=INS.m==='f1';PLAN.focus({g:INS.m==='g',f1:INS.m==='f1'});INS=null;document.body.classList.remove('inside');controls.minDistance=1.5;controls.maxDistance=190;controls.maxPolarAngle=Math.PI*.49;controls.minPolarAngle=0;controls.enableZoom=controls.enablePan=true;controls.rotateSpeed=lookSpeed;camera.fov=42;camera.near=.2;camera.updateProjectionMatrix()}
function enter(u){if(mode!==u.fl)setMode(u.fl,true);sel=u;const n=u.n||[-1,0];
  // stand just inside the door, looking at the back wall; without a door, at the inner side
  let p=u.front?clear(u,n):u.c.slice();for(let k=0;k<8&&!inPoly(...p,u.p);k++)p=[p[0]+(u.c[0]-p[0])*.2,p[1]+(u.c[1]-p[1])*.2];
  const d=u.front?[-n[0]*2+(u.c[0]-p[0])*.4,-n[1]*2+(u.c[1]-p[1])*.4]:[-n[0],-n[1]];stand(p,d,u.fl,u)}
// first spot behind the door that is free of furniture
function clear(u,n){const F=S0(u),ok=p=>inPoly(...p,u.p)&&!F.some(f=>inPoly(...p,f)||f.some((a,i)=>{const b=f[(i+1)%f.length],dx=b[0]-a[0],dy=b[1]-a[1],t=cl(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)<.27}));for(let d=.5;d<3;d+=.15)for(const s of[0,.3,-.3,.6,-.6,.9,-.9,1.2,-1.2]){const p=[u.front.x-n[0]*d-n[1]*s,u.front.y-n[1]*d+n[0]*s];if(ok(p))return p}return[u.front.x-n[0]*.8,u.front.y-n[1]*.8]}
const S0=u=>u.fit||[];
function step(k){const L=PLAN.units.filter(u=>u.fl===INS.unit.fl);const o=u=>parseFloat(u.id)+(u.id.includes('-')?.5:0);L.sort((a,b)=>o(a)-o(b));enter(L[(L.indexOf(INS.unit)+k+L.length)%L.length])}
$('inX').onclick=()=>{const m=INS.m;leave();setNight(night);selectUnit(null);flyTo(...planView(m))};$('inP').onclick=()=>step(-1);$('inN').onclick=()=>step(1);
document.querySelectorAll('#bar [data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m==='ex'&&mode==='ex'?'ext':b.dataset.m));
$('bNight').onclick=()=>setNight(!night);
$('bAtr').onclick=()=>{if(PLAN){if(mode!=='g')setMode('g',true);stand([1.4,-13.3],[-.1,1],'g',null);return}setMode('ext',true);flyTo(...VIEWS.atr);BL1.L.fac.visible=false;BL1.L.f1.visible=true;BL1.L.g.visible=true;BL1.L.roof.visible=true;BL1.L.fac.visible=true};

// ---------------- picking ----------------
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();let downAt=null,sel=null;
const selBox=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0xffc861}));selBox.visible=false;scene.add(selBox);
const selFill=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xffc861,transparent:true,opacity:.14,depthWrite:false}));selFill.visible=false;scene.add(selFill);
canvas.addEventListener('pointerdown',e=>{downAt=[e.clientX,e.clientY]});
canvas.addEventListener('pointerup',e=>{if(!downAt||Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])>6)return;
  mv.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(mv,camera);
  if(onPlan())return planTap(e.clientX,e.clientY);
  const hits=ray.intersectObjects(ROOT.children,true).filter(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent}return h.object.material!==M.glass&&!(Array.isArray(h.object.material)&&h.object.material[h.face?.materialIndex]===M.glass)});
  const u=hits.find(h=>h.object.userData.unit);
  if(hits.length&&hits[0].object.userData.unit)selectUnit(hits[0].object.userData.unit);
  else if(u&&mode!=='ext')selectUnit(u.object.userData.unit);
  else if(mode==='ext'&&hits.length){$('hint').animate([{background:'rgba(233,189,94,.45)'},{background:'rgba(14,16,22,.7)'}],{duration:900})}});
const selMat=new THREE.MeshBasicMaterial({color:0xffc861,transparent:true,opacity:.35,depthWrite:false});let selPoly=null;
function planTap(x,y){if(mode==='ext')return;const o=ray.ray.origin,d=ray.ray.direction,fl=PLAN.floors[mode],at=h=>{const k=(h-o.y)/d.y;return[o.x+d.x*k-ATX,-(o.z+d.z*k-ATZ)]};
  if(INS){const hit=ray.intersectObjects(fl.g.children.filter(c=>c.isMesh&&!c.isInstancedMesh),false).find(h=>h.object.material.opacity>.3&&h.distance>.3);
    if(hit&&hit.point.y<fl.y+.1&&hit.distance<16){const p=[hit.point.x-ATX,-(hit.point.z-ATZ)],u=PLAN.units.find(q=>q.fl===mode&&inPoly(...p,q.p));if(!inPoly(...p,fl.slab))return;const v=camera.getWorldDirection(new THREE.Vector3());stand(p,[v.x,-v.z],mode,u||null,.4+hit.distance*.12);if(!u)$('inT').textContent='راهرو و سالن',$('inS').textContent=FLN[mode]}return}
  const l=LB.find(q=>q.r&&Math.abs(q.r.x-x)<q.r.w/2+5&&Math.abs(q.r.y-y)<13);if(l)return l.u.go?setMode(l.u.go):selectUnit(l.u);
  if(mode==='ex'){if(d.y<-.02&&!EX.anim)for(const k of['roof','f1','g','pk'])if(inPoly(...at(PLAN.floors[k].y+EX.y[k]),PLAN.floors[k].slab))return setMode(k);return}
  if(d.y<-.02)for(let k=0;k<=14;k++){const p=at(fl.y+(mode==='pk'?.75:CUT)*(1-k/14)),u=PLAN.units.find(q=>q.fl===mode&&inPoly(...p,q.p));if(u)return selectUnit(u)}selectUnit(null)}
function selectPlan(u){if(selPoly){scene.remove(selPoly);selPoly.geometry.dispose();selPoly=null}if(!u)return;const g=new THREE.ExtrudeGeometry(new THREE.Shape(u.p.map(p=>new THREE.Vector2(...p))),{depth:(u.h||CUT)+.06,bevelEnabled:false});g.rotateX(-Math.PI/2);selPoly=new THREE.Mesh(g,selMat);selPoly.position.set(ATX,u.y+.02,ATZ);scene.add(selPoly);
  $('cIn').style.display=u.kind?'none':'';$('cId').textContent=(u.kind||'مغازه ')+fa(u.id);$('cFl').textContent=FLN[u.fl];$('cBl').textContent=u.c[0]<0?'ضلع غربی':'ضلع شرقی';$('cAr').textContent=fa(u.a)+' متر مربع';$('cUse').textContent=u.use||'گالری طلا و جواهر'}
function selectUnit(u){sel=u;if(PLAN){selectPlan(u&&u.p?u:null);if(!u||u.p){$('card').classList.toggle('show',!!u);selBox.visible=selFill.visible=false;need();return}}$('card').classList.toggle('show',!!u);selBox.visible=selFill.visible=!!u;
  if(u){selBox.position.set(u.cx,u.y+u.H/2,u.cz);selBox.scale.set(u.w+.1,u.H+.1,u.d+.1);selFill.position.copy(selBox.position);selFill.scale.copy(selBox.scale);
    $('cId').textContent=(u.lv==='roof'?'واحد ':'مغازه ')+fa(u.id);$('cFl').textContent=FLN[u.lv];$('cBl').textContent=u.cx-ATX<0?'ضلع غربی':'ضلع شرقی';
    $('cAr').textContent=u.a?fa(u.a)+' متر مربع':'—';$('cUse').textContent=u.lv==='roof'?(USE[u.id]||'اداری / رستوران'):'تجاری'}need()}
$('cX').onclick=()=>selectUnit(null);
$('cIn').onclick=()=>{if(!sel)return;if(sel.p)return enter(sel);const u=sel,f=u.front.o;const dist=Math.max(u.w,u.d)*.5+3.2;
  const sx=f[1]*.45,sz=-f[0]*.45;const ex=u.cx+f[0]*dist+sx,ez=u.cz+f[1]*dist+sz;selFill.visible=selBox.visible=false;$('card').classList.remove('show');
  flyTo([ex,u.y+1.65,ez],[u.cx-f[0]*.5,u.y+1.4,u.cz-f[1]*.5],2);controls.maxPolarAngle=Math.PI*.6};

// ---------------- cinematic tour ----------------
const TOUR=[[[e1-70,30,z1+95],[e1+20,6,0]],[[e1-34,3,z1+36],[e1,8,z1]],[[e1-8,2,z1+15],[e1,6.5,z1]],[[e1-1,2,z1+4],[e1,2.2,z1-6]],
 [[ATX+3,LV.g+2,ATZ+ATR[3]+6],[ATX,LV.g+3,ATZ]],[[ATX-6,LV.f1+2.4,ATZ+ATR[3]+2],[ATX,LV.g+2,ATZ]],[[ATX+2,LV.roof+18,ATZ+22],[ATX,LV.roof,ATZ]],
 [[55,40,75],[0,6,0]],[[75,30,-30],[0,8,0]],[[10,110,140],[0,0,0]]];
let tour=null;
$('bTour').onclick=()=>startTour();
function startTour(){setMode('ext',true);selectUnit(null);if(PLAN)return planTour();document.body.classList.add('tour');const P=new THREE.CatmullRomCurve3(TOUR.map(k=>new THREE.Vector3(...k[0])),false,'centripetal'),T=new THREE.CatmullRomCurve3(TOUR.map(k=>new THREE.Vector3(...k[1])),false,'centripetal');
  tour={P,T,s:performance.now(),d:42000};need()}
// outside first, then a walk round the diamond and up over the first floor
const HALL=[[8.3,-13.7],[2,-13.4],[-3.2,-10.6],[-6.7,-6],[-6.9,0],[-6.8,6],[-3.4,10.2],[1.5,10.6],[5.6,8.2],[6,4.6]].map((p,i)=>[p,1.7+.25*Math.sin(i*.55)]);
const PT=[[[62,17,-58],[8,5,-8]],[[40,6,-40],[10,5,-11]],[[27,2,-24],[10.5,3.6,-13.5]],[[16,1.3,-15.2],[9,2,-13.6]]].map(k=>k.map(([x,y,z])=>[ATX+x,y,ATZ-z]));
function planTour(){document.body.classList.add('tour');const C=a=>new THREE.CatmullRomCurve3(a.map(v=>new THREE.Vector3(...v)),false,'centripetal');tour={P:C(PT.map(k=>k[0])),T:C(PT.map(k=>k[1])),s:performance.now(),d:44000,H:C(HALL.map(([p,y])=>[ATX+p[0],y,ATZ-p[1]])),n:0};camera.near=.1;need()}
function planTourAt(u){const s=u*44,T=tour;if(s<13){const k=sm(s/13)*.8;camera.position.copy(T.P.getPointAt(k));controls.target.copy(T.T.getPointAt(k))}
  else if(s<33){if(T.n<1){T.n=1;const t=tour;tour=null;setMode('g',true);tour=t;document.body.classList.add('tour');camera.fov=62;camera.near=.05;camera.updateProjectionMatrix();PLAN.floors.f1.g.visible=true;ceils(true);setNight(night);PLAN.focus({g:1,f1:1},[0,0,1.6]);scene.environment=roomEnv([5,-9.5],1.7)}const k=(s-13)/20;camera.position.copy(T.H.getPointAt(k*k*(3-2*k)*.4+k*.6));controls.target.set(ATX,2.1,ATZ)}
  else{if(T.n<2){T.n=2;ceils(false);PLAN.mirror.rK.value=0;const t=tour;tour=null;setMode('f1',true);tour=t;document.body.classList.add('tour');camera.fov=42;camera.near=.2;camera.updateProjectionMatrix()}const k=sm((s-33)/11),v=planView('f1');controls.target.set(...v[1]);camera.position.set(...v[0]).sub(controls.target).multiplyScalar(.55+.45*k).applyAxisAngle(new THREE.Vector3(0,1,0),(1-k)*1.1).add(controls.target)}
  camera.lookAt(controls.target)}
function stopTour(){if(tour?.H){ceils(false);camera.fov=42;camera.near=.2;camera.updateProjectionMatrix();if(onPlan()){}}const was=tour;tour=null;if(was?.H){setNight(night);setMode(mode)}document.body.classList.remove('tour');controls.target.copy(controls.target);need()}
canvas.addEventListener('pointerdown',()=>{if(tour)stopTour()});
function tourAt(u){u=cl(u);if(tour.H)return planTourAt(u);const k=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;const e=k*.25+u*.75;camera.position.copy(tour.P.getPointAt(e));controls.target.copy(tour.T.getPointAt(e));camera.lookAt(controls.target)}

// ---------------- export GLB ----------------
// r128's exporter ignores material groups on non-indexed geometry, so every primitive would carry the whole mesh
const indexGroups=root=>root.traverse(o=>{const g=o.geometry;if(g&&Array.isArray(o.material)&&!g.index){const n=g.attributes.position.count,ix=new Uint32Array(n);for(let i=0;i<n;i++)ix[i]=i;g.setIndex(new THREE.BufferAttribute(ix,1))}});
if($('bGlb'))$('bGlb').onclick=()=>{const b=$('bGlb');b.textContent='در حال آماده‌سازی…';
  setTimeout(()=>{const vis=[];ROOT.traverse(o=>{vis.push([o,o.visible]);o.visible=true});indexGroups(ROOT);
    new GLTFExporter().parse(ROOT,res=>{vis.forEach(([o,v])=>o.visible=v);const blob=new Blob([res],{type:'model/gltf-binary'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='gilan-mall.glb';a.click();b.textContent='دانلود مدل GLB';need()},{binary:true,onlyVisible:false,maxTextureSize:2048})},50)};
window.EXPORT_GLB=()=>new Promise(r=>{ROOT.traverse(o=>o.visible=true);indexGroups(ROOT);new GLTFExporter().parse(ROOT,res=>r(new Uint8Array(res)),{binary:true,onlyVisible:false,maxTextureSize:2048})});

// ---------------- loop ----------------
let dirty=true,last=performance.now();function need(){dirty=true}
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;
  if(fly){const u=cl((now-fly.s)/fly.d),k=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;camera.position.lerpVectors(fly.p0,fly.p1,k);controls.target.lerpVectors(fly.t0,fly.t1,k);if(fly.f1){camera.fov=fly.f0+(fly.f1-fly.f0)*k;camera.updateProjectionMatrix()}camera.lookAt(controls.target);if(u>=1){const f=fly;fly=null;f.end&&f.end()}dirty=true}
  if(EX&&EX.step(now))dirty=true;
  if(tour){const u=(now-tour.s)/tour.d;if(u>=1)stopTour();else tourAt(u);dirty=true}
  const t=now/1000;const showJets=BL1.L.g.visible&&BL1.grp.visible;if(showJets){JETS.forEach(j=>{j.scale.y=j.userData.h*(.82+.18*Math.sin(t*2.2+j.userData.ph))});dirty=dirty||isNear()}
  if(!tour&&!fly&&controls.update())dirty=true;
  if(onPlan()){PLAN.waterMat.uniforms.t.value=t%600;PLAN.waterMat.uniforms.s.value=innerHeight*DPR;if(!RM&&!PLAN.out.site.visible&&mode!=='pk'||!RM&&inHall())dirty=true}
  if(dirty&&!HEADLESS){draw();placeLabels();dirty=false}}
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function isNear(){return camera.position.distanceTo(new THREE.Vector3(ATX,3,ATZ))<60}
// headless hooks for stills
window.APP={PLAN,scene,renderer,enter,placeLabels,stand,seek:s=>{if(!tour)startTour();tour.s=performance.now()-s*1000},setMode,setNight,flyTo,selectUnit,UNITS,render:(p,t)=>{if(p){camera.position.set(...p);controls.target.set(...t);camera.lookAt(...t)}draw()},cam:camera,tourAt:u=>{const P=new THREE.CatmullRomCurve3(TOUR.map(k=>new THREE.Vector3(...k[0])),false,'centripetal'),T=new THREE.CatmullRomCurve3(TOUR.map(k=>new THREE.Vector3(...k[1])),false,'centripetal');tour={P,T};tourAt(u);tour=null;composer.render()}};
document.fonts.load('900 100px V').then(()=>document.fonts.ready).then(()=>{SIGNS.forEach(f=>f());PLAN&&PLAN.paintSigns();
  UNITS.forEach(u=>{const s=u.mesh.children[0];if(s&&s.material.map){const id=u.id;const c=s.material.map.image,g=c.getContext('2d');g.fillStyle='#1c1a18';g.fillRect(0,0,c.width,c.height);g.fillStyle='#f1c46a';g.font=`900 ${c.height*.62}px V`;g.textAlign='center';g.textBaseline='middle';g.fillText(fa(id),c.width/2,c.height*.56);s.material.map.needsUpdate=true}});
  setNight(true);setMode('ext',true);resize();$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);window.READY=true;requestAnimationFrame(frame)});

// ---------------- construction time-lapse (?build): window.R(t) renders second t of 15 ----------------
if(new URLSearchParams(location.search).has('build')){
  document.body.classList.add('tour','film');
  renderer.localClippingEnabled=true;
  const PL=(nx,ny,nz)=>new THREE.Plane(new THREE.Vector3(nx,ny,nz),0);
  const Pfin=PL(0,-1,0),Pframe=PL(0,-1,0),Pabove=PL(0,1,0),Pfac=PL(0,-1,0),Pscaf=PL(0,-1,0),Pdirt=PL(1,0,0);
  const Pg=BL1.Pg,Pu=BL1.Pu;
  // per-material clones so shared site materials stay unclipped
  const ORIG=new Map(),cache=new Map();
  const cloneM=(m,planes,key)=>{const k=m.uuid+key;if(!cache.has(k)){const c=m.clone();c.clippingPlanes=planes;c.clipShadows=true;ORIG.set(c,m);cache.set(k,c)}return cache.get(k)};
  const ghostM=std({map:M.conc.map,color:0xbdbab3,roughness:.95,name:'ghost_concrete'});ghostM.color.convertSRGBToLinear();ghostM.clippingPlanes=[Pframe,Pabove];ghostM.clipShadows=true;ghostM.side=THREE.DoubleSide;
  const INV=new THREE.MeshBasicMaterial({visible:false});
  const isFac=o=>{while(o){if(o===BL1.L.fac)return true;o=o.parent}return false};
  const meshes=[];ROOT.traverse(o=>{if(o.isMesh)meshes.push(o)});
  meshes.forEach(o=>{const fac=isFac(o);const map=m=>cloneM(m,fac?[Pfac]:[Pfin],fac?'f':'n');
    o.material=Array.isArray(o.material)?o.material.map(map):map(o.material);
    if(fac||JETS.includes(o))return;
    const g=m=>{const om=ORIG.get(m)||m;return(om.transparent||om===M.light||om===M.led||om===M.water||om===M.jet||om.name.startsWith('sign')||om.name.startsWith('car_'))?INV:ghostM};
    const gh=new THREE.Mesh(o.geometry,Array.isArray(o.material)?o.material.map(g):g(o.material));gh.position.copy(o.position);gh.rotation.copy(o.rotation);gh.scale.copy(o.scale);gh.castShadow=gh.receiveShadow=true;gh.name='ghost';o.parent.add(gh)});
  // ground with a hole for the pit
  const holeP=offsetPoly(Pg,.3);
  const ringShape=(outer)=>{const sh=new THREE.Shape();outer(sh);const h=new THREE.Path();holeP.forEach(([x,z],i)=>h[i?'lineTo':'moveTo'](x,-z));sh.holes.push(h);const g=new THREE.ShapeGeometry(sh,64);g.rotateX(-Math.PI/2);return g};
  const rect=(sh)=>{sh.moveTo(-100,-73);sh.lineTo(120,-73);sh.lineTo(120,77);sh.lineTo(-100,77)};
  const worldUV=(g,s=1)=>{const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*s,p.getZ(i)*s);return g};
  SITE.children.forEach(c=>{if(c.name==='plaza'){c.geometry=worldUV(ringShape(rect));c.rotation.set(0,0,0);c.position.set(0,-.01,0)}
    else if(c.geometry?.type==='CircleGeometry'){c.geometry=ringShape(sh=>sh.absarc(0,0,1400,0,Math.PI*2,false));c.rotation.set(0,0,0);c.position.set(0,-.06,0)}});
  const tDirt=ctex(512,512,(g,w,h)=>{g.fillStyle='#7a6650';g.fillRect(0,0,w,h);for(let i=0;i<14000;i++){const v=rnd();g.fillStyle=v<.5?`rgba(60,45,30,${rnd()*.25})`:`rgba(170,150,120,${rnd()*.22})`;const s=1+rnd()*3;g.fillRect(rnd()*w,rnd()*h,s,s)}},[1/6,1/6]);
  const dirtM=std({map:tDirt,color:0xb3a28c,roughness:1,name:'dirt'});dirtM.color.convertSRGBToLinear();dirtM.clippingPlanes=[Pdirt];
  const dirt=new THREE.Mesh(worldUV(ringShape(rect)),dirtM);dirt.position.y=.008;dirt.receiveShadow=true;SITE.add(dirt);
  const pitM=std({map:tDirt,color:0xb8a890,roughness:1,side:THREE.DoubleSide,name:'pit'});
  pitM.color.convertSRGBToLinear();const PIT=new THREE.Group();scene.add(PIT);
  {const w=new THREE.Mesh(skinGeo(holeP,-4.8,0,{tw:6,th:6}),pitM);w.receiveShadow=true;PIT.add(w);const f=new THREE.Mesh(shapeGeo(holeP),pitM);f.position.y=-4.79;f.receiveShadow=true;PIT.add(f)}
  // scaffolding + netting
  const scM=std({color:0x9aa3aa,roughness:.4,metalness:.7,name:'scaffold'});scM.clippingPlanes=[Pscaf];
  const plM=std({color:0x8a6a44,roughness:.9,name:'plank'});plM.clippingPlanes=[Pscaf];
  const netM=std({color:0x3f6e58,roughness:.9,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false,name:'net'});netM.clippingPlanes=[Pscaf];
  [scM,plM,netM].forEach(m=>{m.color.convertSRGBToLinear();m.clipShadows=true});
  const SC=new THREE.Group();scene.add(SC);
  {const B=new Bag();const P=offsetPoly(Pu,1.5),P2=offsetPoly(Pu,2.6);
   [P,P2].forEach((Q,qi)=>Q.forEach((p,i)=>{const q=Q[(i+1)%Q.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.round(L/2.4)),r=-Math.atan2(q[1]-p[1],q[0]-p[0]);
     for(let j=0;j<k;j++){const x=p[0]+(q[0]-p[0])*j/k,z=p[1]+(q[1]-p[1])*j/k;B.box(scM,x,8.5,z,.07,17,.07)}
     for(let y=0;y<=17;y+=2){B.box(scM,(p[0]+q[0])/2,y,(p[1]+q[1])/2,L,.06,.06,r);if(qi===0&&y>0)B.box(plM,(p[0]+q[0])/2,y-.02,(p[1]+q[1])/2,L,.05,1.0,r)}
     if(qi===1)for(let j=0;j<k;j+=2){const x=p[0]+(q[0]-p[0])*(j+.5)/k,z=p[1]+(q[1]-p[1])*(j+.5)/k;for(let y=0;y<16;y+=4){const g=new THREE.BoxGeometry(L/k*2.2,.05,.05);g.rotateZ(Math.atan2(4,L/k*2));g.rotateY(r);g.translate(x,y+2,z);B.add(scM,g)}}}));
   SC.add(B.mesh('scaffold'));const n=new THREE.Mesh(skinGeo(offsetPoly(Pu,2.75),0,17,{seg:1}),netM);SC.add(n)}
  // tower crane
  const crM=std({color:0xf0b418,roughness:.5,metalness:.4,name:'crane'});crM.color.convertSRGBToLinear();
  const CR=new THREE.Group(),JIB=new THREE.Group();scene.add(CR);
  {const B=new Bag(),H=38;for(const[dx,dz]of[[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]])B.box(crM,dx,H/2,dz,.14,H,.14);
   for(let y=0;y<H;y+=1.6)for(const r of[0,Math.PI/2]){const g=new THREE.BoxGeometry(1.6,.08,.08);g.rotateZ(.78);g.translate(0,y+.8,.8);g.rotateY(r);B.add(crM,g);const g2=g.clone();g2.rotateY(Math.PI);B.add(crM,g2)}
   CR.add(B.mesh('mast'));const J=new Bag();J.box(crM,10,0,0,42,1.1,1.1);J.box(crM,-6,0,0,12,1.1,1.1);J.box(M.conc,-10,-.8,0,3,2,2.2);J.box(M.frame,0,1.6,0,2.4,2.2,2.4);J.box(crM,0,4,0,.4,6,.4);
   for(let x=-10;x<31;x+=1.4){const g=new THREE.BoxGeometry(.06,1.2,.06);g.rotateZ(.6);g.translate(x,.6,.5);J.add(crM,g);const g2=g.clone();g2.translate(0,0,-1);J.add(crM,g2)}
   const hook=new THREE.BoxGeometry(.05,14,.05);hook.translate(24,-7,0);J.add(M.frame,hook);J.box(M.frame,24,-14.2,0,.6,.6,.6);
   JIB.add(J.mesh('jib'));JIB.position.y=H+.6;CR.add(JIB);CR.position.set(ATX+18,0,ATZ-22)}
  // sky dome blending day/night with a sunset glow
  const skyU={d:{value:SKY.day},n:{value:SKY.night},v:{value:0},s:{value:0}};
  const skyMat=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D d,n;uniform float v,s;varying vec3 vD;void main(){vec2 uv=vec2(atan(vD.z,vD.x)/6.2831853+.5,asin(clamp(vD.y,-1.,1.))/3.14159265+.5);vec3 a=pow(texture2D(d,uv).rgb,vec3(2.2)),b=pow(texture2D(n,uv).rgb,vec3(2.2));vec3 c=mix(a,b,v);float hz=exp(-max(vD.y,0.)*6.);c=mix(c,vec3(1.,.42,.16)*(.9-v*.5),s*hz*.85);gl_FragColor=vec4(c,1.);}'});
  const skyM=new THREE.Mesh(new THREE.SphereGeometry(3000,48,24),skyMat);skyM.renderOrder=-1;scene.add(skyM);
  // overlays
  const ov=document.createElement('div');ov.innerHTML='<div id="fP" style="position:fixed;left:4vw;bottom:5vh;font:600 2.2vw V,sans-serif;color:#fff;text-shadow:0 2px 12px #000a;direction:rtl"></div><div id="fT" style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:9vh;color:#ffd77e;font:800 6vw V,sans-serif;text-shadow:0 4px 30px #000c;opacity:0">گلد سنتر<div style="font:600 1.9vw V,sans-serif;color:#fff;margin-top:1vh">رشت، خیابان شریعتی</div></div>';document.body.appendChild(ov);
  const lerp=(a,b,k)=>a+(b-a)*k,seg=(t,a,b)=>sm((t-a)/(b-a));
  const cA=new THREE.Color(),cB=new THREE.Color();
  const KD=om=>om===M.bronze?.08:om===M.gold?.15:om.name.startsWith('sign')?.6:.5;
  function TOD(v,sunset){skyU.v.value=v;skyU.s.value=sunset;scene.background=null;
    scene.fog=scene.fog||new THREE.FogExp2(0,.001);scene.fog.color.copy(cA.set(0xc9d6e2).lerp(cB.set(0x121a28),v));scene.fog.density=lerp(.0006,.0012,v);
    hemi.intensity=lerp(.42,.12,v);hemi.color.copy(cA.set(0xcfe0ff).lerp(cB.set(0x7c90c0),v));
    sun.intensity=lerp(2.6,.25,v)*(1-sunset*.35);sun.color.copy(cA.set(0xfff1dc).lerp(cB.set(0xff9a55),sunset).lerp(cB.set(0x9fb4e0),cl((v-.6)/.4)));sun.castShadow=v<.85;
    const all=new Set();scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>all.add(m))});
    all.forEach(m=>{const om=ORIG.get(m)||m;if(m.isShaderMaterial)return;m.envMapIntensity=lerp(1,om===M.glass||om===M.water?.5:.16,v);const b=base.get(om);if(m.emissive&&b!==undefined)m.emissiveIntensity=b*lerp(KD(om),1,v)});
    bloom.strength=lerp(.12,.75,v);renderer.toneMappingExposure=lerp(1,1.05,v)}
  const CP=new THREE.CatmullRomCurve3([[e1-72,48,z1+70],[e1-62,30,z1+66],[e1-50,19,z1+60],[e1-38,13,z1+54]].map(p=>new THREE.Vector3(...p)),false,'centripetal');
  const CT=new THREE.CatmullRomCurve3([[e1+14,-2,-8],[e1+12,3,-6],[e1+10,5,z1-8],[e1+7,6,z1-6]].map(p=>new THREE.Vector3(...p)),false,'centripetal');
  SITE.children.forEach(c=>{if(c.name==='hills')c.scale.set(1,.45,1)});
  window.R=t=>{
    BL1.L.pk.visible=true;const dig=seg(t,1,2.6)*4.8;PIT.visible=t<9;PIT.scale.y=Math.max(dig,.01)/4.8;
    const frameY=t<2.4?-99:lerp(-4.8,16.5,seg(t,2.4,7.2)),finY=t<4.6?-99:lerp(-4.8,15,seg(t,4.6,8.6));
    Pframe.constant=frameY;Pabove.constant=-finY;Pfin.constant=finY;
    const fr=seg(t,6.6,10.2);Pfac.constant=t<6.6?-99:BAND-.6+Math.floor(fr*18)*1.05+(fr>=1?50:0);
    Pscaf.constant=t<2.4?-99:t<10.2?Math.min(frameY+1.2,17.2):lerp(17.2,-1,seg(t,10.2,11.2));SC.visible=t>=2.4&&t<11.3;
    CR.visible=t>1.8&&t<11.3;CR.position.y=t<1.8?0:-lerp(0,45,seg(t,10.4,11.3))+lerp(-40,0,seg(t,1.8,2.6));JIB.rotation.y=t*.7;
    Pdirt.constant=-lerp(-105,125,seg(t,10.2,12));dirt.visible=t<12;
    ROOT.traverse(o=>{if(o.name==='ghost')o.visible=t<9.5});
    const v=seg(t,9.2,12.6),ss=Math.sin(Math.PI*cl((t-8)/4.6))*(1-seg(t,11.5,12.8));TOD(v,ss);
    const az=lerp(-.4,2.9,cl(t/11.5)),el=lerp(.35,.05,cl((t-6)/5.5))+.55*Math.sin(Math.PI*cl(t/9))*(1-cl((t-6)/5.5));
    sun.position.set(Math.cos(az)*220,Math.sin(Math.max(el,.06))*220+15,Math.sin(az)*220);
    JETS.forEach(j=>{j.visible=t>8.6;j.scale.y=j.userData.h*(.82+.18*Math.sin(t*2.2+j.userData.ph))});
    const u=sm(cl(t/14.2)),e=u*.8+cl(t/14.2)*.2;camera.position.copy(CP.getPointAt(e));controls.target.copy(CT.getPointAt(e));camera.lookAt(controls.target);
    const pct=Math.round(cl((t-1)/10.4)*100);$('fP').textContent=t<.6||t>12.2?'':'پیشرفت ساخت '+fa(pct)+'٪';$('fP').style.opacity=t<.6||t>12.2?0:1;
    $('fT').style.opacity=seg(t,12.6,13.6);
    composer.render()};
  // ---- ?build&tour: longer cut that continues through the doors, round the fountain, up the void and out of the skylight ----
  if(new URLSearchParams(location.search).has('tour')){
    const T_IN=17,DUR=46.5,IN=new THREE.Group();IN.name='interior_dressing';scene.add(IN);
    const lin=o=>{const m=std(o);m.color.convertSRGBToLinear();m.emissive.convertSRGBToLinear();return m};
    const goods=[0xe2a83c,0xf0c566,0xd08f2c,0xf3d692,0xe8e6e0].map(c=>lin({color:c,roughness:.22,metalness:.85,emissive:c,emissiveIntensity:.6}));
    const velvet=lin(FLOORS?{color:0x15302b,roughness:.8}:{color:0x0d3d2f,roughness:.8,emissive:0x0b3527,emissiveIntensity:.35}),cream=lin({color:0xf3e9d8,roughness:.7});
    const lit=lin({color:0xffffff,emissive:0xffe0b0,emissiveIntensity:1.6}),seat=lin({color:0x7a5436,roughness:.5});
    const lathe=(pts)=>new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),18);
    const pick=()=>goods[Math.floor(rnd()*goods.length)];
    let B=new Bag();const BG=B,BU=FLOORS?new Bag():B,BR=FLOORS?new Bag():B; // one bag per storey when floors move apart
    UNITS.filter(u=>u.lv!=='roof').forEach(u=>{B=u.lv==='f1'?BU:BG;const f=u.front.o,al=u.front.k<2,hw=(al?u.d:u.w)/2,len=al?u.w:u.d;
      const at=(a,out)=>al?[u.cx+a,u.cz+f[1]*out]:[u.cx+f[0]*out,u.cz+a];
      const put=(m,a,y,out,sa,sy,so)=>{const[x,z]=at(a,out);B.box(m,x,u.y+y,z,al?sa:so,sy,al?so:sa)};
      const bk=-hw+.72;
      const neck=(a,y,out,r)=>{const g=new THREE.TorusGeometry(r,r*.17,4,12);if(!al)g.rotateY(Math.PI/2);const[x,z]=at(a,out);g.translate(x,u.y+y,z);B.add(pick(),g)};
      put(velvet,0,1.45,bk-.13,len*.86,2.5,.04);put(M.brass,0,2.72,bk-.1,len*.86,.05,.08);
      for(let k=1;k<4;k++){const y=.5+k*.55;put(seat,0,y,bk,len*.8,.05,.36);put(lit,0,y-.035,bk+.17,len*.78,.02,.02);
        for(let a=-len*.36;a<=len*.36;a+=.36){put(cream,a,y+.19,bk+.02,.21,.32,.07);neck(a,y+.21,bk+.075,.07)}}
      // glass showcase: velvet-lined, lit, with rows of gold pieces
      const showcase=(a,out,sa,so)=>{put(seat,a,.42,out,sa,.8,so);put(M.brass,a,.84,out,sa+.03,.03,so+.03);put(velvet,a,.87,out,sa-.04,.03,so-.04);put(lit,a,1.13,out,sa-.02,.015,.02);if(!FLOORS)put(M.glass,a,1.01,out,sa,.28,so);
        for(let x=-sa/2+.14;x<sa/2-.08;x+=.2)for(let z=-so/2+.13;z<so/2-.08;z+=.2)if(rnd()<.9)put(pick(),a+x,.91,out+z,.11+rnd()*.05,.04,.11+rnd()*.04)};
      {const w=len*.4,y=1.07,o=-hw*.36,dp=Math.min(.6,hw*.5);put(velvet,0,y,o,w,.03,dp);for(let x=-w/2+.12;x<w/2-.06;x+=.22)for(const z of[-.16,.04,.2])put(pick(),x,y+.035,o+z,.13,.04,.1)}
      const rl=Math.min(2.6,hw*1.1);if(hw>1.5)[-1,1].forEach(sd=>showcase(sd*(len/2-.42),.15,.5,rl));
      const n=len>3.4?3:2;for(let i=0;i<n;i++){const a=(i-(n-1)/2)*len*.28,[x,z]=at(a,hw-.5);put(M.stone,a,.5,hw-.5,.34,1,.34);put(M.brass,a,1.01,hw-.5,.37,.03,.37);
        if(FLOORS){const g=lathe([[.12,1.03],[.15,1.12],[.16,1.24],[.07,1.36],[.055,1.5],[0,1.52]]);g.translate(x,u.y,z);B.add(cream,g);neck(a,1.27,hw-.35,.1);continue}
        // display bust: wide shoulders, shallow depth; strands are traced on its surface so they lie flat
        const PR=[[1.03,.17],[1.08,.2],[1.15,.195],[1.21,.165],[1.26,.12],[1.31,.075],[1.37,.056],[1.45,.05]],DP=.5,m=pick();
        const rad=y=>{for(let q=1;q<PR.length;q++)if(y<=PR[q][0]){const A=PR[q-1],C=PR[q];return A[1]+(C[1]-A[1])*(y-A[0])/(C[0]-A[0])}return .05};
        const on=(ph,y,o)=>{const r=rad(y),s1=Math.sin(ph)*(r+o),c1=Math.cos(ph)*(r*DP+o);return al?new THREE.Vector3(x+s1,u.y+y,z+f[1]*c1):new THREE.Vector3(x+f[0]*c1,u.y+y,z+s1)};
        const g=lathe([[0,1.03],...PR.map(([y,r])=>[r,y]),[0,1.46]]);g.scale(al?1:DP,1,al?DP:1);g.translate(x,u.y,z);g.computeVertexNormals();B.add(velvet,g);
        [[1.255,.008],[1.195,.012],[1.125,.009]].forEach(([lo,th])=>{const pt=[];for(let q=0;q<=32;q++){const ph=(q/32*2-1)*2.5;pt.push(on(ph,lo+(1.385-lo)*Math.pow(Math.abs(ph)/2.5,1.15),th*.8))}B.add(m,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt),48,th,6))});
        const pd=new THREE.OctahedronGeometry(.028),pc=on(0,1.105,.012);pd.scale(1,1.6,1);pd.translate(pc.x,pc.y-.012,pc.z);B.add(m,pd)}
      put(lit,0,3.3,hw-.2,len*.86,.03,.05);
    });
    B=BG;const[rx,rz]=[ATR[2],ATR[3]];
    for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,x=ATX+Math.cos(a)*(rx+.15),z=ATZ+Math.sin(a)*(rz+.15),r=-Math.atan2(Math.cos(a)*rz,-Math.sin(a)*rx);
      B.box(seat,x,LV.g+.45,z,2,.07,.5,r);B.box(M.stone,x,LV.g+.21,z,1.7,.42,.34,r)}
    B=BR;[[3.4,5.6,8.7],[2.7,4.4,9.7],[2,3.2,10.7]].forEach(([a,b,y])=>{const g=new THREE.TorusGeometry(1,.022,8,120);g.rotateX(Math.PI/2);g.scale(a,3,b);g.translate(ATX,y,ATZ);B.add(M.led,g);
      const g2=new THREE.TorusGeometry(1.012,.016,8,120);g2.rotateX(Math.PI/2);g2.scale(a,5,b);g2.translate(ATX,y+.1,ATZ);B.add(M.brass,g2);
      for(let i=0;i<8;i++){const t=i/8*Math.PI*2;B.box(M.brass,ATX+Math.cos(t)*a,(y+11.6)/2,ATZ+Math.sin(t)*b,.012,11.6-y,.012)}});
    B=BG;// leafy shrubs replace the round atrium trees so the fountain stays in view
    const atMesh=ATRG.children.find(o=>o.name==='atrium_fountain_balustrade'),atM0=atMesh.material,atM1=atM0.map(m=>[M.leaf,M.trunk].includes(ORIG.get(m))?INV:m);
    const tLeaf=ctex(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<11;i++){const y=20+i*21,sd=i%2?1:-1;g.save();g.translate(128,y);g.rotate(sd*.95);const v=rnd()*40|0;g.fillStyle=`rgb(${52+v},${92+v},${40+v*.6|0})`;g.beginPath();g.ellipse(sd*52,0,56,15,0,0,7);g.fill();g.strokeStyle='rgba(190,215,150,.5)';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(sd*100,0);g.stroke();g.restore()}g.fillStyle='#4d5a30';g.fillRect(125,8,6,248)});
    const leafC=std({map:tLeaf,alphaTest:.45,side:THREE.DoubleSide,roughness:.6});
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2,x=ATX+Math.cos(a)*rx*.86,z=ATZ+Math.sin(a)*rz*.86;
      for(let k=0;k<46;k++){const l=.5+rnd()*.45,g=new THREE.PlaneGeometry(l*.62,l,1,4),pp=g.attributes.position;for(let q=0;q<pp.count;q++){const y=pp.getY(q)+l/2;pp.setXYZ(q,pp.getX(q),y,-.35*y*y/l)}
        g.rotateX(-(.15+rnd()*1.15));g.rotateY(rnd()*6.283);g.translate(x+(rnd()-.5)*.45,LV.g+.66+rnd()*.35,z+(rnd()-.5)*.45);g.computeVertexNormals();B.add(leafC,g)}}
    const IM=[...new Set([BG,BU,BR])].map(b=>{const m=b.mesh('interior');m.castShadow=false;IN.add(m);return m});
    const PLT=[[0,13,5],[0,-9.6,4.6],[-6.6,3,4.6],[7.6,3,4.6]].map(([x,z,y])=>{const l=new THREE.PointLight(0xffe2ba,0,22,1.6);l.position.set(ATX+x,y,ATZ+z);scene.add(l);return l});
    const PLU=[[-7,0],[7.5,0]].map(([x,z])=>{const l=new THREE.PointLight(0xffe2ba,0,22,1.6);l.position.set(ATX+x,10,ATZ+z);scene.add(l);return l});
    // water: ballistic droplets, position is a pure function of t
    const NJ=34,ND=130,dp=new Float32Array(NJ*ND*3),dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));
    const dtex=ctex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(225,242,255,.7)');r.addColorStop(1,'rgba(200,230,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});
    const drops=new THREE.Points(dg,new THREE.PointsMaterial({map:dtex,size:.1,transparent:true,opacity:.75,depthWrite:false,color:0xd6ecff,blending:THREE.AdditiveBlending}));drops.frustumCulled=false;IN.add(drops);
    const jet=Array.from({length:NJ},(_,i)=>{const c=i>=26,n=c?8:26,a=(c?i-26:i)/n*Math.PI*2;return{a,c,r:c?.1:.5,vr:c?.012:-.27,h:c?4.4:(i%2?2.5:1.9)}});
    const dj=Array.from({length:NJ*ND},()=>[rnd(),(rnd()-.5)*.07,(rnd()-.5)*.07]);
    const water=t=>{for(let i=0,k=0;i<NJ;i++){const j=jet[i],T=2*Math.sqrt(2*j.h/9.8),v=9.8*T/2;for(let d=0;d<ND;d++,k++){const q=dj[k],ph=(d/ND+t/T+q[0]*.008)%1,s=ph*T,r=j.r+j.vr*ph*(j.c?1:1.25),w=.3+ph*1.6;
      dp[k*3]=ATX+Math.cos(j.a)*rx*r+q[1]*w;dp[k*3+1]=LV.g+.56+v*s-4.9*s*s;dp[k*3+2]=ATZ+Math.sin(j.a)*rz*r+q[2]*w}}dg.attributes.position.needsUpdate=true};
    // planar reflection on whichever polished floor the camera is over
    const RT=new THREE.WebGLRenderTarget(960,540,{type:THREE.HalfFloatType}),mc=new THREE.PerspectiveCamera(),TM=new THREE.Matrix4();
    const rU={rT:{value:RT.texture},rM:{value:TM},rY:{value:0},rK:{value:0}};
    [...cache.values()].filter(m=>ORIG.get(m)===M.marble).forEach(m=>{m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,rU);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform sampler2D rT;uniform mat4 rM;uniform float rY,rK;')
       .replace('#include <encodings_fragment>','#include <encodings_fragment>\nif(rK>0.&&abs(vWP.y-rY)<.05){vec4 q=rM*vec4(vWP,1.);vec2 u=q.xy/q.w;vec3 a=vec3(0.);for(int i=-2;i<=2;i++)for(int j=-1;j<=1;j++)a+=texture2D(rT,u+vec2(float(j)*.0011,float(i)*.0022)).rgb;a/=15.;float c=abs(normalize(cameraPosition-vWP).y);gl_FragColor.rgb=mix(gl_FragColor.rgb,min(a,vec3(1.6)),rK*(.13+.6*pow(1.-c,3.)));}')};
      m.customProgramCacheKey=()=>'mirror';m.needsUpdate=true});
    const mirror=y=>{rU.rY.value=y;rU.rK.value=0;const F=new THREE.Matrix4().set(1,0,0,0, 0,-1,0,2*y, 0,0,1,0, 0,0,0,1);
      camera.updateMatrixWorld();const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),d=new THREE.Vector3();camera.getWorldDirection(d);
      mc.position.copy(camera.position).applyMatrix4(F);mc.up.set(up.x,-up.y,up.z);mc.lookAt(mc.position.x+d.x,mc.position.y-d.y,mc.position.z+d.z);mc.updateMatrixWorld();mc.projectionMatrix.copy(camera.projectionMatrix);
      TM.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
      const pl=new THREE.Plane(new THREE.Vector3(0,1,0),-y-.01).applyMatrix4(mc.matrixWorldInverse),c=new THREE.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),P=mc.projectionMatrix.elements;
      const q=new THREE.Vector4((Math.sign(c.x)+P[8])/P[0],(Math.sign(c.y)+P[9])/P[5],-1,(1+P[10])/P[14]);c.multiplyScalar(2/c.dot(q));P[2]=c.x;P[6]=c.y;P[10]=c.z+1;P[14]=c.w;
      const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(RT);renderer.clear();renderer.render(scene,mc);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=au;rU.rK.value=1};
    // screen-space AO from a half-res depth render, interior only
    const DT=new THREE.WebGLRenderTarget(960,540);DT.depthTexture=new THREE.DepthTexture(960,540,THREE.UnsignedIntType);
    const aoU={tDiffuse:{value:null},tD:{value:DT.depthTexture},pI:{value:new THREE.Matrix4()},pM:{value:new THREE.Matrix4()},k:{value:0}};
    const FS={uniforms:aoU,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse,tD;uniform mat4 pI,pM;uniform float k;
      vec3 P(vec2 q){vec4 c=pI*vec4(vec3(q,texture2D(tD,q).x)*2.-1.,1.);return c.xyz/c.w;}
      void main(){vec4 c=texture2D(tDiffuse,u);vec3 p=P(u);vec2 e=vec2(1./960.,1./540.);
       vec3 r=P(u+vec2(e.x,0.))-p,l=p-P(u-vec2(e.x,0.)),t=P(u+vec2(0.,e.y))-p,b=p-P(u-vec2(0.,e.y));
       vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
       float rnd=fract(52.9829189*fract(dot(floor(mod(gl_FragCoord.xy,4.)),vec2(.0671106,.00583715))*97.))*6.2832,o=0.,sc=pM[1][1]*.5/max(-p.z,.5);
       for(int i=0;i<28;i++){float f=(float(i)+.5)/28.,a=float(i)*2.39996+rnd;vec2 q=u+vec2(cos(a)*.5625,sin(a))*f*min(sc*1.3,.35);vec3 d=P(q)-p;float L=length(d);o+=max(dot(d/max(L,1e-3),n)-.08,0.)*smoothstep(1.8,.2,L);}
       float ao=1.-k*clamp(o/28.*2.1,0.,.8);gl_FragColor=vec4(c.rgb*mix(vec3(1.),vec3(ao,ao*.985+.015*ao,ao),1.),c.a);}`};
    const aoP=new ShaderPass(new THREE.ShaderMaterial(FS),'tDiffuse');aoP.enabled=false;composer.insertPass(aoP,1);aoP.uniforms.tD.value=DT.depthTexture;
    const depthPass=k=>{aoP.uniforms.k.value=k;aoP.uniforms.pM.value.copy(camera.projectionMatrix);aoP.uniforms.pI.value.copy(camera.projectionMatrixInverse);const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;const dv=drops.visible;drops.visible=false;renderer.setRenderTarget(DT);renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(null);drops.visible=dv;renderer.shadowMap.autoUpdate=au};
    // time-keyed Hermite track: [t, x,y,z, tx,ty,tz]
    const track=K=>t=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=cl((t-a[0])/h);
      const tan=(j,c)=>j<=0||j>=K.length-1?0:(K[j+1][c]-K[j-1][c])/(K[j+1][0]-K[j-1][0]);const u2=u*u,u3=u2*u;
      return[1,2,3,4,5,6].map(c=>(2*u3-3*u2+1)*a[c]+(u3-2*u2+u)*h*tan(i,c)+(-2*u3+3*u2)*b[c]+(u3-u2)*h*tan(i+1,c))};
    const OUT=track([[0,e1-72,48,z1+70,e1+14,-2,-8],[4.5,e1-62,32,z1+66,e1+12,2,-6],[8.5,e1-50,20,z1+60,e1+10,5,z1-8],[12.4,e1-34,11,z1+48,e1+6,6.5,z1-4],[14.8,e1-13,4.2,z1+25,e1+1,5,z1],[16.3,e1-2,2.3,z1+9,e1,2.6,z1-6],[17.3,e1,2,z1+1.5,e1,2.2,z1-10]]);
    const orb=(t,deg,k,y,ty,lead=0,kt=0)=>{const a=deg*Math.PI/180,l=(deg+lead)*Math.PI/180;return[t,ATX+Math.sin(a)*6.7*k,y,ATZ+Math.cos(a)*10.4*k,ATX+Math.sin(l)*6.7*kt,ty,ATZ+Math.cos(l)*10.4*kt]};
    const kIn=[[T_IN,ATX-2.5,1.9,ATZ+16.5,ATX,2.6,ATZ],[19,ATX-.5,1.85,ATZ+12.6,ATX+.3,2.6,ATZ]];
    for(let i=1;i<=8;i++)kIn.push(orb(19+[0,1.25,3,4.75,6,7.25,9,10.75,12][i],i*45,1,1.85+i*.1,2.6+i*.05,180,.12));
    kIn.push(orb(32.6,408,.72,4.9,4.2,180,.5),orb(34.1,455,.55,7.4,6.6,180,.9),orb(35.7,505,.5,7.9,7.3,180,1),orb(37.1,545,.3,9.6,7,180,.6));
    kIn.push([38.9,ATX,17.5,ATZ+3,ATX,5,ATZ-1.5],[41.2,e1-6,29,z1+16,ATX-1,7,ATZ+12],[43.9,e1-23,11,z1+38,e1+3,6,z1-4],[DUR,e1-25,7.5,z1+37,e1+3,4.6,z1-4]);
    const INS=track(kIn);
    const wash=document.createElement('div');wash.style.cssText='position:fixed;inset:0;background:radial-gradient(circle,#fff6e2,#ffe3ae);opacity:0';ov.insertBefore(wash,ov.firstChild);
    const cap=document.createElement('div');cap.style.cssText='position:fixed;left:0;right:0;bottom:7vh;text-align:center;font:700 2.3vw V,sans-serif;color:#fff;direction:rtl';const cs=document.createElement('span');cs.style.cssText='background:rgba(16,14,12,.62);padding:1vh 2.2vw;border-radius:1vw';cap.appendChild(cs);ov.appendChild(cap);
    const CAPS=[[19.6,30.4,'آتریوم و آب‌نمای مرکزی — همکف'],[33.2,36.9,'طبقه اول — گالری‌های طلا و جواهر']];
    window.EXPORT_FILM=()=>{goods.forEach((m,i)=>m.name='goods_'+i);velvet.name='velvet';cream.name='jewellery_bust';lit.name='shelf_light';seat.name='walnut';leafC.name='plant_leaf';[ROOT,SITE,IN].forEach(indexGroups);drops.visible=false;
      return new Promise(r=>new GLTFExporter().parse([ROOT,SITE,IN],b=>r({glb:new Uint8Array(b),drops:Array.from(dp)}),{binary:true,onlyVisible:true,maxTextureSize:2048}))};
    const baseR=window.R;let quiet=false;const render0=composer.render.bind(composer);composer.render=(...a)=>{if(!quiet)render0(...a)};
    window.DUR=DUR;
    // clearer shopfront glass and warm shop finishes so the gold reads from the corridor
    if(!FLOORS)[...cache.values()].forEach(m=>{const om=ORIG.get(m);if(om===M.glass)m.opacity=.13;const c={[M.unitFloor.uuid]:0xb58a62,[M.shelf.uuid]:0x123b2e,[M.wood.uuid]:0x5a3820,[M.marble.uuid]:0xf3e4cd}[om.uuid];if(c)m.color.set(c).convertSRGBToLinear()});
    window.R=t=>{quiet=true;baseR(Math.min(t,13));quiet=false;
      const ins=seg(t,T_IN-.05,T_IN)*(1-seg(t,38,39.8)),inside=t>=T_IN&&t<39.6;
      ATRG.children.forEach(o=>{if(o.isLight)o.intensity=1.2*seg(t,8.4,10)});IN.visible=t>12.6;atMesh.material=t>12.6?atM1:atM0;[...cache.values()].forEach(m=>{const om=ORIG.get(m);if(om===M.water)m.color.set(0x0f5a70).convertSRGBToLinear();if(om.name==='roof_membrane')m.color.setScalar(.05)});BL1.L.pk.visible=t<13;const near=seg(t,13,16);
      JETS.forEach(j=>j.visible=false);water(t);
      const c=t<T_IN?OUT(t):INS(t);camera.position.set(c[0],c[1],c[2]);controls.target.set(c[3],c[4],c[5]);camera.fov=lerp(42,60,ins);camera.near=lerp(.6,.25,Math.max(ins,seg(t,15,16.3)*(t<T_IN+1?1:0)));camera.updateProjectionMatrix();camera.lookAt(controls.target);
      hemi.intensity=lerp(hemi.intensity,.36,ins);hemi.color.lerp(cB.set(0xffe6c8),ins);hemi.groundColor.set(0x3a3326).lerp(cB.set(0xc09a70),ins);
      if(ins>0){scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>{if(!m.isShaderMaterial&&m.envMapIntensity!==undefined)m.envMapIntensity=Math.max(m.envMapIntensity,.3*ins)})})}
      PLT.forEach(l=>l.intensity=.42*Math.max(ins,near*.5));PLU.forEach(l=>l.intensity=.42*ins);
      bloom.strength=lerp(bloom.strength,.22,ins);renderer.toneMappingExposure=lerp(renderer.toneMappingExposure,.86,ins);
      wash.style.opacity=t<T_IN?seg(t,16.1,T_IN-.05):1-seg(t,T_IN,T_IN+.8);
      const k=CAPS.find(c=>t>c[0]&&t<c[1]);cs.textContent=k?k[2]:'';cap.style.opacity=k?seg(t,k[0],k[0]+.6)*(1-seg(t,k[1]-.6,k[1])):0;
      if(t>12.2)$('fP').textContent='';$('fT').style.opacity=seg(t,43,44.2);
      if(inside)mirror(c[1]>LV.f1+.3?LV.f1+.004:LV.g+.004);else rU.rK.value=0;
      aoP.enabled=ins>0;if(ins>0)depthPass(ins);
      composer.render()};
    // ---- ?build&tour&floors: storey-by-storey explainer of the one building ----
    if(FLOORS){
      const CLEAN=new URLSearchParams(location.search).has('clean'),D=33,INF=999,HT=PL(0,-1,0),KS=['g','f1','roof'],SW={},SG={},AL=PL(0,-1,0),AH=PL(0,1,0);KS.forEach(k=>{SW[k]=PL(-1,0,0);SG[k]=PL(-1,0,0)});
      const lc=new Map(),lv=(m,key,planes)=>{const k=m.uuid+key;if(!lc.has(k)){const c=m.clone();c.clippingPlanes=planes;c.clipShadows=true;ORIG.set(c,ORIG.get(m)||m);lc.set(k,c)}return lc.get(k)};
      const re=(o,key,planes,base=o.material)=>{o.material=Array.isArray(base)?base.map(m=>m===INV?m:lv(m,key,planes)):lv(base,key,planes)};
      const atHi=new THREE.Mesh(atMesh.geometry,atM1);atHi.castShadow=true;BL1.L.f1.add(atHi);re(atHi,'atH',[SW.f1,HT,AH],atM1);re(atMesh,'atL',[SW.g,HT,AL],atM1);
      const dl=[];KS.forEach(k=>BL1.L[k].traverse(o=>{if(!o.isMesh||o===atMesh||o===atHi)return;if(o.name==='ghost'||JETS.includes(o)){o.visible=false;return}if(o.name==='corridor_downlights')dl.push(o);re(o,k,[SW[k],HT])}));
      BL1.L.pk.traverse(o=>{if(o.name==='corridor_downlights')dl.push(o);if(o.name==='ghost')o.visible=false});BL1.L.fac.traverse(o=>{if(o.name==='ghost')o.visible=false});
      IM.forEach((m,i)=>re(m,'in'+KS[i],[SG[KS[i]],HT]));
      SITE.children.forEach(o=>{if(o.name==='street_cars')o.visible=false});
      // finishes read from above in daylight, so they need more tone than the interior shots
      const deck=lin({map:M.conc.map,color:0x77787a,roughness:.9}),TINT=new Map([[M.marble,0xcdb898],[M.unitFloor,0xa98260],[M.wall,0xdcd3c4],[M.slab,0xcfc8bc],[M.shelf,0x1c332e],[M.wood,0x5a3a22]]);
      BL1.L.pk.traverse(o=>{if(o.name==='parking_floor_marble')o.material=deck});
      const GLOW=[];lc.forEach(m=>{const om=ORIG.get(m);if(TINT.has(om))m.color.set(TINT.get(om)).convertSRGBToLinear();if(om.name==='roof_membrane')m.color.set(0x9a948a).convertSRGBToLinear();
        if([M.wall,M.unitFloor,M.shelf,M.wood,seat,cream,velvet].includes(om)){m.emissive.copy(m.color).multiply(cA.set(0xffd9a6).convertSRGBToLinear());GLOW.push(m)}});
      // floating shop numbers
      const LB=UNITS.map(u=>{const c=document.createElement('canvas');c.width=192;c.height=112;const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,toneMapped:false,fog:false}));
        SIGNS.push(()=>{const g=c.getContext('2d'),q=26;g.fillStyle='#1d1813';g.beginPath();g.moveTo(q,4);g.arcTo(188,4,188,108,q);g.arcTo(188,108,4,108,q);g.arcTo(4,108,4,4,q);g.arcTo(4,4,188,4,q);g.fill();g.fillStyle='#ffd27a';const s=fa(u.id);g.font=`900 ${s.length>3?58:76}px V`;g.textAlign='center';g.textBaseline='middle';g.direction='ltr';g.fillText(s,96,62);tx.needsUpdate=true});
        sp.position.set(u.cx,u.y+u.H+.9,u.cz);scene.add(sp);return{u,sp}});
      const css=document.createElement('style');css.textContent=`#fx{position:fixed;inset:0;direction:rtl;font-family:V,sans-serif;color:#fff}
       #fx .cd{position:absolute;right:4.2vw;bottom:7vh;background:rgba(22,18,14,.86);border-right:.35vw solid #e9b44c;border-radius:.9vw;padding:2.2vh 2.4vw 2.4vh 3vw;opacity:0;min-width:17vw}
       #fx .cd b{display:block;font-weight:900;font-size:3.1vw;line-height:1.35;color:#ffd27a}#fx .cd span{font-weight:700;font-size:1.55vw}
       #fx .st{position:absolute;left:4.2vw;bottom:7vh;width:9.5vw;opacity:0}#fx .st div{margin-top:.8vh;padding:1vh 0;text-align:center;font-weight:700;font-size:1.25vw;border-radius:.6vw;background:rgba(22,18,14,.62);color:#e8dfd0}#fx .st div.on{background:#e9b44c;color:#1d1510}
       #fx .ti,#fx .en{position:absolute;left:0;right:0;text-align:center;opacity:0;text-shadow:0 .3vh 2.4vh #000c}#fx .ti{bottom:0;padding:16vh 0 8vh;background:linear-gradient(#0000,#0b0806c0)}
       #fx b.n{display:block;font-weight:900;font-size:6.4vw;line-height:1.3;color:#ffd27a}#fx i{font-style:normal;font-weight:700;font-size:1.9vw}
       #fx .en{bottom:0;padding:12vh 0 4.5vh;background:linear-gradient(#0000,#0b0806d0 60%)}#fx .nm{display:flex;justify-content:center;gap:5vw;margin-top:2.4vh}#fx .nm div{font-weight:700;font-size:1.5vw}#fx .nm u{display:block;text-decoration:none;font-weight:900;font-size:3.2vw;line-height:1.3;color:#ffd27a}`;document.head.appendChild(css);
      const fx=document.createElement('div');fx.id='fx';fx.innerHTML='<div class="ti"><b class="n">گلد سنتر</b><i>مجتمع تجاری · رشت، خیابان شریعتی</i></div><div class="st"><div>بام</div><div>طبقه اول</div><div>همکف</div><div>پارکینگ</div></div><div class="cd"><b></b><span></span></div><div class="en"><b class="n">گلد سنتر</b><i>رشت، خیابان شریعتی</i><div class="nm"><div><u>۱۳۹</u>واحد تجاری</div><div><u>۴</u>واحد بام</div><div><u>۸۶</u>جای پارک</div></div></div>';document.body.appendChild(fx);
      const q=c=>fx.querySelector(c),win=(t,a,b,i=.5,o=.4)=>seg(t,a,a+i)*(1-seg(t,b-o,b));
      const CC=[[5.6,8.7,'پارکینگ','۸۶ جای پارک',[3]],[9.2,13.5,'طبقه همکف','۷۰ واحد تجاری · آب‌نمای مرکزی',[2]],[14,18.1,'طبقه اول','۶۹ واحد تجاری · دور آتریوم',[1]],[18.6,21.3,'بام','۲ رستوران · ۲ واحد اداری',[0]],[21.8,25.4,'همه طبقات','از پارکینگ تا بام، در یک مجتمع',[0,1,2,3]]];
      const RV={g:[8.7,11.3],f1:[13.5,16.1],roof:[18.1,20]};
      // polar camera: [t, azimuth, radius, height, tx,ty,tz]
      const CAM=track([[0,-29,76,7,2,6,18],[3.2,-23,84,19,1,5,12],[5.6,-14,74,70,1,-5,5],[8.6,-5,66,70,1,-5,5],[13.4,10,68,70,2,-2,5],[18,24,72,73,2,1,5],[21.2,30,80,68,2,5,4],[23.2,22,116,72,2,19,2],[25.1,9,116,60,1,17,3],[28.4,-19,86,12,1,6,14],[D,-25,78,6.5,2.5,4.6,18]]);
      window.DUR=D;
      window.R=t=>{quiet=true;baseR(13);quiet=false;
        const v=seg(t,25.6,28.4);TOD(v,Math.sin(Math.PI*cl((t-25.2)/3.4))*.8);
        sun.position.set(-130+t*2.2,lerp(170,60,v),lerp(130,150,v));
        const h=t<5.7?lerp(18,-1,seg(t,3.1,5.6)):INF,hi=h>17?INF:h;HT.constant=hi;PIT.visible=true;PIT.scale.y=1;
        const ex=seg(t,21.2,22.8)*(1-seg(t,25,26.5)),off={g:9*ex,f1:22*ex,roof:36*ex};
        Pfac.constant=t<5.7?hi:t<26.3?-99:lerp(BAND-6,19,seg(t,26.3,28.3))+(t>28.3?INF:0);Pfin.constant=INF;BL1.L.fac.visible=t<5.7||t>26.3;
        AL.constant=4+off.g;AH.constant=-(4+off.f1);
        KS.forEach((k,i)=>{const w=t<5.7?1:cl((t-RV[k][0])/(RV[k][1]-RV[k][0])),x=t<5.7?INF:lerp(-27,48,w);SW[k].constant=w>=1?INF:x;SG[k].constant=w>=1?INF:x-10;
          const on=t<5.7||w>0;BL1.L[k].visible=on;IM[i].visible=on;BL1.L[k].position.y=IM[i].position.y=off[k]});
        drops.visible=t<5.7?false:t>RV.g[0]+1.9;drops.position.y=off.g;if(drops.visible)water(t);
        const open=t>3.1&&t<27.4;dl.forEach(o=>o.visible=!open);
        LB.forEach(({u,sp})=>{const w=t<5.7?1:cl((t-RV[u.lv][0])/(RV[u.lv][1]-RV[u.lv][0])),x=lerp(-27,48,w),g=t<5.7||w>=1?1:1-Math.pow(1-cl((x-u.cx)/9),3),s=Math.max(g,.001);u.mesh.scale.y=s;u.mesh.position.y=u.y*(1-s);
          const nx={g:13.3,f1:17.9,roof:21.1}[u.lv],a=t>RV[u.lv][0]?seg(x,u.cx+7,u.cx+13)*(1-seg(t,nx-.3,nx)):0;sp.visible=a>.01;sp.scale.set(2.8*a,1.63*a,1)});
        ATRG.children.forEach(o=>{if(o.isLight)o.intensity=lerp(.3,1.2,v)});PLT.forEach(l=>l.intensity=.25*v);PLU.forEach(l=>l.intensity=.25*v);
        [...lc.values(),...cache.values()].forEach(m=>{const om=ORIG.get(m);if(om===M.water)m.color.set(0x1b7f9c).convertSRGBToLinear();if(om.name==='roof_membrane'&&cache.get(om.uuid+'n')!==m)m.color.set(0x8f897f).convertSRGBToLinear()});
        GLOW.forEach(m=>m.emissiveIntensity=.55*v);hemi.intensity=lerp(.3,.16,v);renderer.toneMappingExposure=lerp(.74,1.1,v);scene.environment&&[...lc.values()].forEach(m=>m.envMapIntensity=lerp(.6,m.envMapIntensity,v));
        const c=CAM(t),a=c[0]*Math.PI/180;camera.position.set(Math.sin(a)*c[1],c[2],Math.cos(a)*c[1]);controls.target.set(c[3],c[4],c[5]);camera.fov=40;camera.near=2;camera.updateProjectionMatrix();camera.lookAt(controls.target);
        rU.rK.value=0;aoP.enabled=true;depthPass(.75);
        $('fP').textContent='';$('fT').style.opacity=0;wash.style.opacity=0;cap.style.opacity=0;
        const k=CC.find(k=>t>=k[0]&&t<k[1]);if(k){q('.cd b').textContent=k[2];q('.cd span').textContent=k[3];[...q('.st').children].forEach((d,i)=>d.classList.toggle('on',k[4].includes(i)))}
        const ca=k?win(t,k[0],k[1]):0;q('.cd').style.opacity=ca;q('.cd').style.transform=`translateY(${(1-ca)*2}vh)`;q('.st').style.opacity=win(t,5.6,25.4);
        q('.ti').style.opacity=win(t,.5,3.5,.7,.6);q('.en').style.opacity=seg(t,28.8,29.8);canvas.style.filter=`brightness(${seg(t,0,.5)*(1-seg(t,D-.5,D))})`;fx.style.opacity=1-seg(t,D-.5,D);
        if(CLEAN){fx.style.display='none';canvas.style.filter='none';LB.forEach(l=>l.sp.visible=false)}
        composer.render()}}
  }
}
