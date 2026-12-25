// The accurate mall floors, built from plan.json (metres, read from the vector drawings).
// Plan x is east, plan y is north; in the scene north is -z.
// Large surfaces get a second UV set packed by this same code, so the light baked ahead of time
// (plan3d/bake.sh) lands on them without shipping UVs.
import * as THREE from 'three';

export const CUT=2.9,RISE=5.6,H=4.2;      // cutaway height, floor to floor, ceiling height
export const GL=-.9;                      // street and passage level, six steps below the ground floor
// inside escalators, east of the fountain: x range, foot and head of each flight, and the openings above them
export const TOP=4.8;                      // first floor to the food and gym floor
export const ESC={x0:6.75,x1:9.55,f1:[1.5,-10],f2:[.1,-10],r1:[6.62,-9.2,9.68,-.85],r2:[6.62,-9.2,9.68,-2.8]}; // climbs south, as in the reference film
export const LMAX=2.6;                    // brightest value stored in a light map
const ZT=RISE-.35,EA=4.5,EB=7.965,LMN=3072,PAD=2;
const TAU=Math.PI*2,hyp=(a,b)=>Math.sqrt(a*a+b*b);
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
export const inside=(x,y,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[d,e]=P[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const segd=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return hyp(x-a[0]-dx*t,y-a[1]-dy*t)};
const lin=c=>{const k=new THREE.Color(c).convertSRGBToLinear();return[k.r,k.g,k.b]};
const ccw=P=>{let A=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]});return A<0?[...P].reverse():P};

// Each shop belongs to one of six interior schemes.
const THEMES=[
  {wall:0xe9dfcf,back:0x0d4a38,body:0x123f33,stone:0,fab:0},   // emerald
  {wall:0xe4ddd3,back:0x17294a,body:0x16233f,stone:1,fab:0},   // midnight blue
  {wall:0xeadccb,back:0x5a1422,body:0x4b121d,stone:0,fab:0},   // garnet
  {wall:0xd9cdbb,back:0x1b1816,body:0x191614,stone:1,fab:1},   // onyx
  {wall:0xefe3d8,back:0xc7a594,body:0xe6d8ca,stone:0,fab:1},   // rose
  {wall:0xe3d8c5,back:0x3a261a,body:0x3b261a,stone:1,fab:0}    // walnut
].map(t=>({...t,wall:lin(t.wall),back:lin(t.back),body:lin(t.body)}));
const W1=[1,1,1];

// Collects flat-shaded faces, one mesh per material, with optional light-map charts.
export class Bag{
  constructor(atlas){this.d=new Map();this.atlas=atlas}
  arr(m){if(!this.d.has(m))this.d.set(m,{p:[],n:[],u:[],c:[],l:[]});return this.d.get(m)}
  // convex or triangulated face: V world points, T index triples, L chart coordinates in metres
  face(m,V,T,N,UV,L,c,share){const o=this.arr(m),s=o.p.length/3;for(const t of T)for(const i of t){o.p.push(...V[i]);o.n.push(...N);o.u.push(...UV[i]);o.c.push(...c);if(m.userData.lm)o.l.push(0,0)}
    if(!m.userData.lm)return;let k=0;const pts=[];for(const t of T)for(const i of t)pts.push(L[i]);
    if(share){this.atlas.shared.push({o,s,pts,share});return}
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])}
    const q=v=>Math.round((v+.000317)*1000)/1000,ch={o,s,pts,x0,y0,w:q(x1-x0),h:q(y1-y0),k:m.userData.lm};this.atlas.charts.push(ch);return ch}
  tri(m,a,b,c,col=W1){const o=this.arr(m),ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],l=Math.sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])||1;for(const q of[a,b,c]){o.p.push(...q);o.n.push(n[0]/l,n[1]/l,n[2]/l);o.u.push(q[0],q[2]);o.c.push(...col);if(m.userData.lm)o.l.push(0,0)}}
  quad(m,a,b,c,d,col){this.tri(m,a,b,c,col);this.tri(m,a,c,d,col)}
  flat(m,P,z,up=true,c=W1,share){P=ccw(P);const V=P.map(p=>[p[0],z,-p[1]]),T=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p[0],p[1])),[]).map(t=>up?t:[t[0],t[2],t[1]]);return this.face(m,V,T,[0,up?1:-1,0],P,P,c,share)}
  prism(m,P,z0,z1,o={}){P=ccw(P);const c=o.c||W1,h=z1-z0;if(!o.cap)P.forEach((p,i)=>{const q=P[(i+1)%P.length],w=hyp(q[0]-p[0],q[1]-p[1]);if(w<1e-4||(o.skip&&o.skip(p,q)))return;const nx=(q[1]-p[1])/w,ny=-(q[0]-p[0])/w,b=p[0]*-ny+p[1]*nx;
      this.face(m,[[p[0],z0,-p[1]],[q[0],z0,-q[1]],[q[0],z1,-q[1]],[p[0],z1,-p[1]]],[[0,1,2],[0,2,3]],[nx,0,-ny],[[b,z0],[b+w,z0],[b+w,z1],[b,z1]],[[0,0],[w,0],[w,h],[0,h]],c)});
    if(o.top!==false)this.flat(m,P,z1,true,c);if(o.bottom)this.flat(m,P,z0,false,c)}
  seg(m,a,b,t,z0,z1,off=0,o){const L=hyp(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/L,ny=(b[0]-a[0])/L,h=t/2;this.prism(m,[[a[0]+nx*(off+h),a[1]+ny*(off+h)],[a[0]+nx*(off-h),a[1]+ny*(off-h)],[b[0]+nx*(off-h),b[1]+ny*(off-h)],[b[0]+nx*(off+h),b[1]+ny*(off+h)]],z0,z1,o)}
  cyl(m,c,r,z0,z1,n=8,o){const P=[];for(let i=0;i<n;i++)P.push([c[0]+r*Math.cos(TAU*i/n),c[1]+r*Math.sin(TAU*i/n)]);this.prism(m,P,z0,z1,o)}
  into(g,cast=true){for(const[m,o]of this.d){const b=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);b.setAttribute('position',f(o.p,3));b.setAttribute('normal',f(o.n,3));b.setAttribute('uv',f(o.u,2));b.setAttribute('color',f(o.c,3));if(m.userData.lm)b.setAttribute('uv2',f(o.l,2));
    const q=new THREE.Mesh(b,m);q.name=m.name;q.castShadow=cast&&!m.transparent;q.receiveShadow=!m.transparent;g.add(q)}}
}
// shelf-packs every chart into one square map and writes the second UV set
function pack({charts,shared}){const S=charts.map((c,i)=>({c,i})).sort((a,b)=>b.c.h*b.c.k-a.c.h*a.c.k||a.i-b.i);
  const run=(d,write)=>{let x=PAD,y=PAD,row=0,n=0,bx=PAD,by=0;for(const{c}of S){const w=Math.max(1,Math.ceil(c.w*d*c.k)),h=Math.max(1,Math.ceil(c.h*d*c.k));if(n===2){bx=x;by=y+row+PAD;row=0}n++;if(x+w+PAD>LMN){y+=row+PAD;row=0;x=y<by?bx:PAD}if(w+2*PAD>LMN||y+h+PAD>LMN)return false;row=Math.max(row,h);
      if(write){c.at=(p)=>[(x0+(p[0]-c.x0)*sx)/LMN,(y0+(p[1]-c.y0)*sy)/LMN];const x0=x,y0=y,sx=w/(c.w||1),sy=h/(c.h||1);c.pts.forEach((p,i)=>{const u=c.at(p);c.o.l[(c.s+i)*2]=u[0];c.o.l[(c.s+i)*2+1]=u[1]})}x+=w+PAD}return true};
  let d=60;while(!run(d))d-=.2;run(d,true);shared.forEach(s=>s.pts.forEach((p,i)=>{const u=s.share.at(p);s.o.l[(s.s+i)*2]=u[0];s.o.l[(s.s+i)*2+1]=u[1]}));return d}

// ---------------- jewellery ----------------
// every piece is three merged parts: display stand, gold, stones
function merge(L){const p=[],n=[],ix=[];let b=0;for(const g of L){const a=g.attributes.position,q=g.attributes.normal,k=g.index;for(let i=0;i<a.count;i++){p.push(a.getX(i),a.getY(i),a.getZ(i));n.push(q.getX(i),q.getY(i),q.getZ(i))}if(k)for(let i=0;i<k.count;i++)ix.push(k.getX(i)+b);else for(let i=0;i<a.count;i++)ix.push(i+b);b+=a.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);return g}
function jewels(hi){
  const s=(a,b)=>hi?a:b,at=(g,x,y,z)=>g.translate(x,y,z),lathe=(P,n)=>new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),n),torus=(r,t,a,b)=>new THREE.TorusGeometry(r,t,s(a,3),s(b,9)),gem=(r,x,y,z,k=1)=>{const g=new THREE.CylinderGeometry(r*.62,r,r*.42,s(8,4),1);g.translate(0,r*.21,0);const c=new THREE.ConeGeometry(r,r*.95,s(8,4),1,true);c.rotateX(Math.PI);c.translate(0,-r*.475,0);const q=merge([g.toNonIndexed(),c.toNonIndexed()]);q.scale(k,k,k);q.translate(x,y,z);return q};
  // necklace on a neck form; the chain follows the form's own profile
  const pr=[[0,.105],[.01,.108],[.03,.104],[.07,.098],[.12,.092],[.15,.08],[.175,.058],[.195,.042],[.225,.037],[.27,.037],[.285,.033],[.29,.0]],R=y=>{for(let i=1;i<pr.length;i++)if(y<=pr[i][0]){const[a,b]=pr[i-1],[c,d]=pr[i];return b+(d-b)*(y-a)/(c-a)}return 0},FZ=.62;
  const form=lathe(pr.map(([y,r])=>[r,y]),s(28,8));form.scale(1,1,FZ);form.computeVertexNormals();
  const chain=(top,drop,o)=>{const P=[],n=s(40,10);for(let i=0;i<=n;i++){const a=-2.5+5*i/n,k=Math.max(0,Math.cos(a*.62)),y=top-drop*k*k*k,r=R(y)+o;P.push(new THREE.Vector3(r*Math.sin(a),y,(R(y)*FZ+o)*Math.cos(a)))}return P};
  const c1=chain(.2,.085,.004),c2=chain(.205,.13,.004),tube=(P,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),s(48,10),r,s(6,3)),front=P=>P[Math.floor(P.length/2)];
  const f1=front(c1),f2=front(c2),beads=hi?c1.filter((p,i)=>i>9&&i<31&&i%2).map(p=>gem(.0062,p.x*1.04,p.y-.007,p.z+.005)):[];
  const neck=[form,merge([tube(c1,.0034),tube(c2,.0022),at(torus(.012,.0028,6,16),f2.x,f2.y-.014,f2.z+.004)]),merge([gem(.0095,f2.x,f2.y-.012,f2.z+.008),...beads,gem(.011,f1.x,f1.y-.012,f1.z+.007)])];
  const pearl=hi?chain(.2,.075,.006).filter((p,i)=>i>2&&i<38):chain(.2,.075,.006),neck2=[form.clone(),tube(chain(.19,.115,.004),.0042),merge(pearl.map(p=>at(new THREE.SphereGeometry(.0056,s(8,3),s(6,2)),p.x,p.y,p.z)))];
  // solitaire on a cone
  const ring=(x,y,z,r=.0125,k=1)=>[at(torus(r*k,.0021*k,8,28),x,y,z),gem(.0062*k,x,y+r*k+.004*k,z)],r0=ring(0,.052,0,.0125,1.6),cone=[merge([lathe([[.026,0],[.026,.006],[.012,.012],[.0105,.05],[.007,.058],[0,.06]],s(20,7))]),r0[0],r0[1]];
  // bangles on a bolster
  const bol=new THREE.CylinderGeometry(.03,.03,.17,s(24,7));bol.rotateZ(Math.PI/2);bol.translate(0,.075,0);const post=at(new THREE.CylinderGeometry(.012,.034,.05,s(16,6)),0,.025,0),bg=[],bs=[];[-.055,-.02,.018,.056].forEach((x,i)=>{const t=torus(.034+(i%2)*.001,i%2?.0034:.005,8,36);t.rotateY(Math.PI/2);t.translate(x,.0755,0);bg.push(t);if(i%2)for(let k=0;k<s(9,2);k++){const a=-.9+1.8*k/8;bs.push(at(gem(.0042,0,0,0),x,.0755+.0375*Math.cos(a),.0375*Math.sin(a)))}});
  // earrings on a small tee
  const tee=merge([at(new THREE.BoxGeometry(.1,.008,.012),0,.115,0),at(new THREE.BoxGeometry(.008,.11,.008),0,.058,0),at(new THREE.CylinderGeometry(.032,.035,.008,s(20,7)),0,.004,0)]),eg=[],es=[];[-.032,.032].forEach(x=>{eg.push(at(torus(.0065,.0012,5,14),x,.106,.007),at(torus(.0115,.0022,6,20),x,.08,.007));es.push(gem(.0058,x,.097,.009),gem(.0078,x,.08,.009,1))});
  // a tray of five rings
  const tray=merge([at(new THREE.BoxGeometry(.2,.022,.075),0,.011,0),...[-.02,0,.02].map(z=>{const c=new THREE.CylinderGeometry(.0085,.0085,.196,s(10,5));c.rotateZ(Math.PI/2);return at(c,0,.022,z)})]),tg=[],ts=[];for(let i=0;i<5;i++){const q=ring(-.076+.038*i,.034,(i%2?1:-1)*.01,.0118,1.15);tg.push(q[0]);ts.push(q[1])}
  return[neck,neck2,cone,[merge([bol,post]),merge(bg),merge(bs)],[tee,merge(eg),merge(es)],[tray,merge(tg),merge(ts)]]
}

export function buildPlan(S,{fa=String,tex={},lights}={}){
  const cut=new THREE.Plane(new THREE.Vector3(0,-1,0),CUT);
  const std=(name,c,r,me=0,o={})=>{const{lm,noclip,...q}=o,m=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:me,...q});m.name=name;m.color.convertSRGBToLinear();m.emissive.convertSRGBToLinear();m.userData.lm=lm||0;if(!noclip)m.clippingPlanes=[cut];return m};
  const vc={vertexColors:true};
  const M={
    floor:std('floor',0xffffff,.14,0,{lm:1,map:tex.marble}),plank:std('plank',0xffffff,.32,0,{lm:1,map:tex.wood}),dark:std('dark',0xffffff,.12,0,{lm:1,map:tex.noir,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
    ceil:std('ceil',0xfaf5ec,.92,0,{lm:.8}),paint:std('paint',0xffffff,.78,0,{lm:1,...vc}),shell:std('shell',0xe6dccd,.8,0,{lm:.22}),lac:std('lac',0xffffff,.22,0,{lm:.9,...vc}),velvet:std('velvet',0xffffff,.95,0,{lm:.9,...vc}),
    marble:std('marble',0xffffff,.2,0,{lm:1,map:tex.marble}),noir:std('noir',0xffffff,.16,0,{lm:.8,map:tex.noir}),wood:std('wood',0xffffff,.4,0,{lm:.8,map:tex.wood}),
    cap:std('cap',0x2b2520,.6,0,{noclip:true}),gold:std('gold',0xf2c26e,.2,1),brz:std('brz',0xa8794a,.3,1),steel:std('steel',0xc3c6c9,.28,1),rubber:std('rubber',0x17181a,.5),stepm:std('stepm',0x54575b,.4,.8),deck:std('deck',0xffffff,.25,0,{map:tex.marble,emissive:0xffe8c8,emissiveMap:tex.marble,emissiveIntensity:.22}),gleaf:std('gleaf',0xd9ae62,.42,1),dstone:std('dstone',0x3a332d,.42,.1),brass:std('brass',0x4a3524,.38,.7),deckm:std('deckm',0x2a2420,.35,.8),cream:std('cream',0xeadfce,.62),sofa:std('sofa',0xcdb9a4,.88,0,{side:THREE.DoubleSide}),
    led:std('led',0x000000,1,0,{emissive:0xffd9a0,emissiveIntensity:3.2}),glow:std('glow',0x000000,1,0,{emissive:0xffe6c2,emissiveIntensity:4.2}),
    glass:std('glass',0x3a4244,.03,0,{transparent:true,opacity:.1,depthWrite:false}),
    water:std('water',0x1f8794,.09,0,{normalMap:tex.ripple,normalScale:new THREE.Vector2(.07,.07)}),pool:std('pool',0x000000,1,0,{emissive:0xbff2ff,emissiveIntensity:2.4}),
    leaf:std('leaf',0xffffff,.42,0,{side:THREE.DoubleSide}),bark:std('bark',0x4a3626,.85),soil:std('soil',0x1a130d,1)};
  const root=new THREE.Group();root.name='plan';
  const out={root,floors:{},units:[],M,mats:Object.values(M),cut,items:[],light:[],size:LMN};
  const L=(t,x,y,z,w,o={})=>out.light.push({t,p:[x,y,z],w,...o});
  const oval=(a,b,n=96)=>{const P=[];for(let i=0;i<n;i++)P.push([a*Math.cos(TAU*i/n),b*Math.sin(TAU*i/n)]);return P},hole=oval(EA,EB);
  const annulus=(B,m,P,Q,z,up,share)=>P.forEach((p,i)=>{const j=(i+1)%P.length,q=P[j],r=Q[j],s=Q[i];B.flat(m,[p,q,r,s],z,up,W1,share)});
  // a slab with an oval hole: split across the middle so each half is a simple outline
  const box4=r=>[[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]],inR=(r,x,y,d=0)=>x>r[0]-d&&x<r[2]+d&&y>r[1]-d&&y<r[3]+d;
  const withHole=(B,m,P,z,up,r)=>{const V2=Q=>Q.map(p=>new THREE.Vector2(...p)),O=ccw(P),K=[ccw(hole).reverse(),ccw(box4(r)).reverse()],T=THREE.ShapeUtils.triangulateShape(V2(O),K.map(V2)),V=[O,...K].flat();return B.face(m,V.map(p=>[p[0],z,-p[1]]),T.map(t=>up?t:[t[0],t[2],t[1]]),[0,up?1:-1,0],V,V,W1)};

  const ids=[];for(const k of'GU')for(const u in S[k].units)ids.push(k+u);
  const cols=10,rows=Math.ceil(ids.length/cols);let signM=std('sign',0x000000,.6,0,{transparent:true});
  if(typeof document!=='undefined'){const cv=document.createElement('canvas');cv.width=2048;cv.height=rows*100;const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;signM.emissiveMap=signM.map=t;signM.emissive.set(0xffd694).convertSRGBToLinear();signM.emissiveIntensity=2;
    out.paintSigns=()=>{const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);g.fillStyle='#fff';g.font='900 74px V';g.textAlign='center';g.textBaseline='middle';g.direction='ltr';ids.forEach((id,i)=>g.fillText(fa(id.slice(1)),(i%cols+.5)*204.8,(Math.floor(i/cols)+.54)*100));t.needsUpdate=true}}
  out.mats.push(signM);

  const stools=[],leaves=[],rings=[];
  ['G','U'].forEach((key,fi)=>{
    const F=S[key],up=key==='U',Y=up?RISE:0,g=new THREE.Group(),ceil=new THREE.Group(),atlas={charts:[],shared:[]},B=new Bag(atlas),C=new Bag(atlas);g.position.y=Y;g.name=key;root.add(g);g.add(ceil);out.floors0=g;
    const U=F.units,inUnit=(x,y)=>Object.values(U).some(u=>inside(x,y,u.p));
    // floor and ceiling; everything lying on the floor borrows the floor's light
    const RH=up?ESC.r2:ESC.r1,base=up?withHole(B,M.floor,F.slab,0,true,ESC.r1):B.flat(M.floor,F.slab,0),roof=withHole(C,M.ceil,F.slab,H,false,RH);
    F.slab.forEach((p,i)=>{const q=F.slab[(i+1)%F.slab.length];const a=[[p[0],-.35,-p[1]],[q[0],-.35,-q[1]],[q[0],0,-q[1]],[p[0],0,-p[1]]];B.quad(M.cream,...a);B.quad(M.cream,a[1],a[0],a[3],a[2])});
    if(!up){const o=[1.1,1.55,1.66,1.72].map(k=>oval(3.35+k,6.5+k));annulus(B,M.dark,o[0],o[1],.004,true,base);annulus(B,M.gold,o[2],o[3],.004,true)}
    // front lines: which side is the walkway?
    const fr=F.fronts.map(([a,b])=>{const l=hyp(b[0]-a[0],b[1]-a[1]);if(l<.05)return null;const nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,s=inUnit(mx+nx*.4,my+ny*.4)?-1:1;return{a,b,l,n:[nx*s,ny*s],s,m:[mx,my]}}).filter(Boolean);
    for(const{a,b,l,n,s,m}of fr){if(!inside(m[0]+n[0]*.5,m[1]+n[1]*.5,F.slab)||inUnit(m[0]+n[0]*.5,m[1]+n[1]*.5))continue;const o=(p,k)=>[p[0]+n[0]*k,p[1]+n[1]*k];B.flat(M.dark,[o(a,.12),o(b,.12),o(b,.42),o(a,.42)],.004,true,W1,base);B.flat(M.gold,[o(a,.46),o(b,.46),o(b,.48),o(a,.48)],.004)}
    // walkway ceiling: light coves around the void, downlights elsewhere
    const free=(x,y,r=.35)=>inside(x,y,F.slab)&&!inUnit(x,y)&&!fr.some(f=>segd(x,y,f.a,f.b)<r);
    for(const k of[.55,1.5,2.75]){const p=oval(EA+k,EB+k),q=oval(EA+k+.09,EB+k+.09);p.forEach((a,i)=>{const j=(i+1)%96;if(!free(...a)||!free(...p[j])||inR(RH,...a,.15)||inR(RH,...p[j],.15))return;C.flat(M.led,[a,p[j],q[j],q[i]],H-.012,false);if(i%6===0)L('area',a[0],Y+H-.03,-a[1],k<1?11:9,{s:.35,c:[1,.82,.6]})})}
    for(let x=-19.6;x<22;x+=2.45)for(let y=-28;y<41;y+=2.45){const e=(x/(EA+3.1))**2+(y/(EB+3.1))**2;if(e<1||!free(x,y,.6)||inR(RH,x,y,.2))continue;C.cyl(M.gold,[x,y],.105,H-.03,H,16,{bottom:true,top:false});C.cyl(M.glow,[x,y],.075,H-.034,H-.02,16,{bottom:true,top:false});L('spot',x,Y+H-.05,-y,46,{c:[1,.86,.68],a:1.75})}
    // the opening the escalator rises through: lined edge below, glass rails above
    {const Q=box4(RH);Q.forEach((p,i)=>{const q=Q[(i+1)%4],z1=up?TOP:ZT;C.quad(M.cream,[p[0],H,-p[1]],[q[0],H,-q[1]],[q[0],z1,-q[1]],[p[0],z1,-p[1]]);C.quad(M.cream,[q[0],H,-q[1]],[p[0],H,-p[1]],[p[0],z1,-p[1]],[q[0],z1,-q[1]]);C.seg(M.gold,p,q,.05,H-.03,H+.12,0,{bottom:true});C.seg(M.led,p,q,.03,H+.16,H+.2,.03)});
      if(up){const r=ESC.r1;for(const x of[r[0]-.03,r[2]+.03]){B.seg(M.glass,[x,r[1]],[x,r[3]],.018,.02,1.06);B.seg(M.gold,[x,r[1]],[x,r[3]],.06,1.06,1.1,0,{bottom:true});B.seg(M.gold,[x,r[1]],[x,r[3]],.05,-.36,.03,0,{bottom:true})}}
      const E=(z1,[y0,y1])=>{const X=ESC.x0,rp=p=>[X+p[1],-p[0]],rw=v=>[X-v[2],v[1],v[0]],R={quad:(m,...v)=>B.quad(m,...v.map(rw)),prism:(m,P,...o)=>B.prism(m,P.map(rp),...o)};escalator(R,[[-y0,0],[-y1,ESC.x1-ESC.x0]],0,z1,g,rw)};up?E(TOP,ESC.f2):E(RISE,ESC.f1)}
    // void edge
    hole.forEach((p,i)=>{const q=hole[(i+1)%96];if(!up){C.quad(M.cream,[q[0],H,-q[1]],[p[0],H,-p[1]],[p[0],ZT,-p[1]],[q[0],ZT,-q[1]]);C.seg(M.gold,p,q,.05,H-.03,H+.14,0,{bottom:true});C.seg(M.led,p,q,.03,ZT-.12,ZT-.06,.03)}
      else{B.seg(M.gold,p,q,.04,-.36,.03,0,{bottom:true});B.seg(M.glass,p,q,.018,.02,1.06,-.06);B.seg(M.gold,p,q,.06,1.06,1.1,-.06,{bottom:true});C.quad(M.cream,[q[0],H,-q[1]],[p[0],H,-p[1]],[p[0],H+.9,-p[1]],[q[0],H+.9,-q[1]]);C.seg(M.gold,p,q,.05,H-.03,H+.12,0,{bottom:true})}});
    if(up){const D=(a,k)=>{const r=Math.cos(k*Math.PI/2);return new THREE.Vector3(EA*r*Math.cos(a),H+.9+1.9*Math.sin(k*Math.PI/2),EB*r*Math.sin(a))},P=[];for(let i=0;i<24;i++)for(let j=0;j<6;j++)for(const s of[-1,1]){const a=TAU*(i+(j%2)/2)/24;P.push([D(a,j/6.6),D(a+s*TAU/48,(j+1)/6.6)])}out.dome=P}

    // ---------------- shops ----------------
    let no=0;for(const id in U){const u=U[id],ui=out.units.length,t=THEMES[(no++*5+fi*2)%6],Z=[],P=ccw(u.p),N=P.length;
      const edge=P.map((a,i)=>{const b=P[(i+1)%N],l=hyp(b[0]-a[0],b[1]-a[1])||1e-6,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;const f=fr.some(q=>segd(mx,my,q.a,q.b)<.22);return{a,l,nx,ny,f,d:f?.06:.125}});
      const q=edge.map((e,i)=>{const p=edge[(i+N-1)%N],x=p.nx*e.ny-p.ny*e.nx,c1=p.nx*e.a[0]+p.ny*e.a[1]+p.d,c2=e.nx*e.a[0]+e.ny*e.a[1]+e.d;return Math.abs(x)<.12?[e.a[0]+e.nx*e.d,e.a[1]+e.ny*e.d]:[(c1*e.ny-c2*p.ny)/x,(p.nx*c2-e.nx*c1)/x]});
      out.units.push({id,fl:up?'f1':'g',a:u.a,p:u.p,c:u.c,n:u.n,front:null,y:Y,fit:(u.fit||[]).map(f=>f[1])});
      B.flat(t.stone?M.floor:M.plank,q,.006,true,W1,base);
      const fits=u.fit||[],near=(x,y,r)=>fits.some(([,f])=>inside(x,y,f)||f.some((a,i)=>segd(x,y,a,f[(i+1)%f.length])<r));
      edge.forEach((e,i)=>{if(e.f)return;const a=q[i],b=q[(i+1)%N],l=hyp(b[0]-a[0],b[1]-a[1]);if(l<.06)return;const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l,pt=(s,k)=>[a[0]+dx*s+e.nx*k,a[1]+dy*s+e.ny*k],box=(m,s0,s1,k,z0,z1,o)=>B.prism(m,[pt(s0,0),pt(s1,0),pt(s1,k),pt(s0,k)],z0,z1,o);
        // cladding, skirting, cornice with a hidden light line
        const V=[pt(0,.022),pt(l,.022)];B.face(M.paint,[[V[0][0],0,-V[0][1]],[V[1][0],0,-V[1][1]],[V[1][0],H,-V[1][1]],[V[0][0],H,-V[0][1]]].map(v=>v),[[1,0,2],[2,0,3]].map(t=>[t[0],t[2],t[1]].reverse()),[e.nx,0,-e.ny],[[0,0],[l,0],[l,H],[0,H]],[[0,0],[l,0],[l,H],[0,H]],t.wall);
        B.flat(M.cap,[pt(0,-.02),pt(l,-.02),pt(l,.022),pt(0,.022)],CUT-.004);
        box(M.gold,0,l,.034,0,.1);box(M.lac,0,l,.13,H-.34,H-.2,{c:t.wall,bottom:true});box(M.gold,0,l,.137,H-.352,H-.34,{bottom:true});B.flat(M.led,[pt(0,.03),pt(l,.03),pt(l,.1),pt(0,.1)],H-.195);
        if(l<.7)return;const n=Math.max(1,Math.round(l/1.15)),w=l/n;for(let k=0;k<n;k++){const s0=k*w+.1,s1=(k+1)*w-.1,mid=pt((k+.5)*w,.15),c=near(...mid,.14);if(!c)for(const[z0,z1]of[[.24,.92],[1.06,2.78],[2.98,3.72]]){box(M.gold,s0,s1,.036,z0,z0+.014,{bottom:true});box(M.gold,s0,s1,.036,z1-.014,z1,{bottom:true});box(M.gold,s0,s0+.014,.036,z0,z1);box(M.gold,s1-.014,s1,.036,z0,z1)}
          const sp=pt((k+.5)*w,.42);if(inside(...sp,q)){C.cyl(M.gold,sp,.05,H-.03,H,12,{bottom:true,top:false});C.cyl(M.glow,sp,.034,H-.034,H-.02,12,{bottom:true,top:false});L('spot',sp[0],Y+H-.05,-sp[1],20,{c:[1,.84,.64],a:1.15})}}});
      // ring pendant
      const pr=Math.min(.75,Math.sqrt(u.a)*.15);if(inside(...u.c,q)){rings.push([u.c[0],Y+3.35,-u.c[1],pr]);L('area',u.c[0],Y+3.3,-u.c[1],15+u.a*1.15,{s:pr*1.8,c:[1,.87,.7]});L('area',u.c[0],Y+3.42,-u.c[1],8,{s:pr*1.8,c:[1,.87,.7],up:1})}
      const item=(k,p,z,n,s)=>F.cols.some(c=>Math.abs(c[0]-p[0])<.36&&Math.abs(c[1]-p[1])<.36)||out.items.push([k,p[0],Y+z,-p[1],Math.atan2(n[0],-n[1]),s,ui,t.fab]);
      for(const[kind,f0]of fits){const f=ccw(f0);
        if(kind==='back'){B.prism(M.paint,f,0,H,{c:t.wall});B.flat(M.cap,f,CUT-.004);continue}
        if(kind==='shelf'){const[a,b,,d]=f0,l=hyp(b[0]-a[0],b[1]-a[1]),D=hyp(a[0]-d[0],a[1]-d[1]),n=[(a[0]-d[0])/D,(a[1]-d[1])/D],dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l,pt=(s,k)=>[d[0]+dx*s+n[0]*k,d[1]+dy*s+n[1]*k],box=(m,s0,s1,k0,k1,z0,z1,o)=>B.prism(m,[pt(s0,k0),pt(s1,k0),pt(s1,k1),pt(s0,k1)],z0,z1,o);
          const nb=Math.max(1,Math.round(l/1.05)),w=l/nb,X=D+.04;box(M.lac,0,l,0,X,.08,.82,{c:t.body});box(M.rubber,.02,l-.02,0,X-.05,0,.08,{top:false});box(M.noir,0,l,0,X+.02,.82,.86,{});box(M.gold,0,l,0,X+.012,.8,.82,{top:false});
          box(M.velvet,0,l,0,.03,.86,2.5,{c:t.back,top:false});box(M.lac,0,l,0,X,2.5,2.72,{c:t.body,bottom:true});box(M.gold,0,l,0,X+.012,2.5,2.52,{bottom:true});box(M.gold,0,l,0,X+.012,2.7,2.72);
          for(let i=0;i<=nb;i++){const s=Math.min(l-.022,Math.max(0,i*w-.011));box(M.brz,s,s+.022,.03,X,.86,2.5,{top:false});if(i<nb){box(M.gold,i*w+w/2-.09,i*w+w/2+.09,X,X+.02,.69,.705,{bottom:true});box(M.gold,i*w+w/2-.09,i*w+w/2+.09,X,X+.02,.39,.405,{bottom:true});box(M.brz,i*w+.02,(i+1)*w-.02,X,X+.003,.5,.506);
              L('area',...(p=>[p[0],Y+2.46,-p[1]])(pt((i+.5)*w,X-.06)),5.5,{s:w*.7,s2:.05,c:[1,.86,.68],az:Math.atan2(dy,dx)})}}
          [.86,1.4,1.95].forEach((h,r)=>{if(r){box(M.glass,.02,l-.02,.03,X-.02,h-.01,h);box(M.gold,.02,l-.02,X-.022,X-.008,h-.014,h+.002,{bottom:true})}box(M.led,.03,l-.03,.032,.045,h+.012,h+.024);
            for(let i=0;i<nb;i++){const c=Math.max(2,Math.floor((w-.1)/.24)),k0=rnd();for(let j=0;j<c;j++){const v=rnd(),k=r===2?(v<.5?0:1):r===1?(v<.35?0:v<.6?1:v<.8?3:4):(v<.45?3:v<.75?4:2);item(k,pt(i*w+.05+(w-.1)*(j+.5)/c,.2),h+.004,n,k<2?1.15+.12*k0:k===2?1.7:1.25)}}});
          continue}
        // vitrines: closed base, brass frame, glass case
        const l1=hyp(f0[1][0]-f0[0][0],f0[1][1]-f0[0][1]),l2=hyp(f0[3][0]-f0[0][0],f0[3][1]-f0[0][1]),R=l1>l2?f0:[f0[1],f0[2],f0[3],f0[0]],l=Math.max(l1,l2),D=Math.min(l1,l2),dx=(R[1][0]-R[0][0])/l,dy=(R[1][1]-R[0][1])/l,ex=(R[3][0]-R[0][0])/D,ey=(R[3][1]-R[0][1])/D,pt=(s,k)=>[R[0][0]+dx*s+ex*k,R[0][1]+dy*s+ey*k],box=(m,s0,s1,k0,k1,z0,z1,o)=>B.prism(m,[pt(s0,k0),pt(s1,k0),pt(s1,k1),pt(s0,k1)],z0,z1,o);
        const win=kind==='win',zb=win?.62:.74,zt=win?1.12:.99,e=.016,n=u.n||[1,0],face=ex*n[0]+ey*n[1]>0?[ex,ey]:[-ex,-ey],go=win?face:[...face];
        box(M.rubber,.06,l-.06,.06,D-.06,0,.09,{top:false});box(M.lac,0,l,0,D,.09,zb,{c:t.body,bottom:true});box(M.gold,-.006,l+.006,-.006,D+.006,.09,.105,{bottom:true});box(M.gold,-.006,l+.006,-.006,D+.006,zb-.02,zb,{bottom:true});box(M.velvet,.02,l-.02,.02,D-.02,zb,zb+.02,{c:t.fab?t.back:THEMES[4].wall});
        {const m=Math.max(1,Math.round(l/.6));for(let i=0;i<m;i++)for(const k of[-.004,D]){const s0=i*l/m+.07,s1=(i+1)*l/m-.07;for(const[p,r,z0,z1]of[[s0,s1,.17,.178],[s0,s1,zb-.1,zb-.092],[s0,s0+.008,.17,zb-.092],[s1-.008,s1,.17,zb-.092]])box(M.gold,p,r,k,k+.004,z0,z1)}}
        for(const s of[0,l-e])for(const k of[0,D-e])box(M.gold,s,s+e,k,k+e,zb,zt,{top:false});for(const[s0,s1,k0,k1]of[[0,l,0,e],[0,l,D-e,D],[0,e,0,D],[l-e,l,0,D]])box(M.gold,s0,s1,k0,k1,zt,zt+e,{bottom:true});
        box(M.led,e,l-e,win?e:D/2-.004,win?e+.008:D/2+.004,zt-.004,zt+.002,{bottom:true});B.prism(M.glass,[pt(.004,.004),pt(l-.004,.004),pt(l-.004,D-.004),pt(.004,D-.004)],zb+.02,zt+e*.6);
        const c=Math.max(2,Math.floor(l/(win?.27:.25)));for(let i=0;i<c;i++){const s=.07+(l-.14)*(i+.5)/c,v=rnd();if(win)item(v<.55?0:v<.85?1:3,pt(s,D/2+(rnd()-.5)*.08),zb+.02,go,1.2);else{item(v<.55?5:v<.75?3:2,pt(s,D*.3),zb+.02,go,v<.55?1.1:v<.75?1:1.6);item(v>.45?5:4,pt(s,D*.7),zb+.02,go,1.1)}}
        const w=Math.max(4,l*4);L('area',...(p=>[p[0],Y+zt+.75,-p[1]])(pt(l/2,D/2)),w,{s:l*.6,s2:.1,c:[1,.87,.7],az:Math.atan2(dy,dx)});
        if(!win){const m=Math.max(1,Math.floor(l/.85)),cc=pt(l/2,D/2);for(let i=0;i<m;i++){const b=pt(l*(i+.5)/m,D/2),p=[b[0]+face[0]*(D/2+.36),b[1]+face[1]*(D/2+.36)];if(inside(...p,q)&&!near(...p,.23)&&!edge.some((e,i)=>segd(...p,q[i],q[(i+1)%N])<.26))stools.push([p[0],Y,-p[1],Math.atan2(face[0],-face[1]),t.fab,fi])}}
      }
    }
    // ---------------- structure ----------------
    const FT=F.foot,cover=(P,z=CUT-.004)=>B.flat(M.cap,P,z);
    FT.party.forEach(q=>{B.prism(M.shell,q,0,ZT);cover(q)});[...FT.ext,...FT.core].forEach(q=>{B.prism(M.shell,q,0,ZT);cover(q)});FT.front.forEach(q=>{B.prism(M.brz,q,CUT-.1,CUT,{bottom:true});cover(q);B.prism(M.noir,q,CUT,3.55,{});B.prism(M.shell,q,3.55,ZT)});
    const fl=out.units.filter(u=>u.fl===(up?'f1':'g')),sg={p:[],n:[],u:[]};
    for(const{a,b,l,n,s,m:[mx,my]}of fr){B.seg(M.brz,a,b,.07,0,.07);B.seg(M.glass,a,b,.016,.07,CUT-.1);B.seg(M.gold,a,b,.02,CUT+.0,CUT+.02,s*.115,{bottom:true});B.seg(M.gold,a,b,.02,3.53,3.55,s*.115,{bottom:true});B.seg(M.led,a,b,.03,CUT-.104,CUT-.1,s*.09,{bottom:true});
      const m=Math.max(1,Math.round(l/1.25)),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];for(let i=0;i<=m;i++){const c=at(i/m),t=[(b[0]-a[0])/l,(b[1]-a[1])/l];B.prism(M.brz,[[-.02,-.045],[.02,-.045],[.02,.045],[-.02,.045]].map(([x,y])=>[c[0]+t[0]*x+n[0]*y,c[1]+t[1]*x+n[1]*y]),.07,CUT-.1,{top:false})}
      for(const u of fl)if(l>1&&u.n&&inside(mx-u.n[0]*.35,my-u.n[1]*.35,u.p)&&(!u.front||l>u.front.L))u.front={L:l,x:mx,y:my,a,b,m}}
    for(const u of fl){if(!u.front)continue;const i=ids.indexOf(key+u.id),n=u.n,t=[-n[1],n[0]],o=.13,w=.62,h=.3,x=u.front.x+n[0]*o,y=u.front.y+n[1]*o,z=3.23,c=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([p,q])=>[x+t[0]*p,z+q,-(y+t[1]*p)]);
      const u0=(i%cols)/cols,u1=u0+1/cols,v1=1-Math.floor(i/cols)/rows,v0=v1-1/rows,uv=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];for(const k of[0,1,2,0,2,3]){sg.p.push(...c[k]);sg.n.push(n[0],0,-n[1]);sg.u.push(...uv[k])}
      // door pulls on the middle mullion
      const F0=u.front,k=Math.round(F0.m/2)/F0.m,d=[F0.a[0]+(F0.b[0]-F0.a[0])*k,F0.a[1]+(F0.b[1]-F0.a[1])*k];for(const s of[-.09,.09])B.cyl(M.gold,[d[0]+t[0]*s+n[0]*.06,d[1]+t[1]*s+n[1]*.06],.014,.75,1.75,8,{bottom:true})}
    {const b=new THREE.BufferGeometry(),f=(a,k)=>new THREE.Float32BufferAttribute(a,k);b.setAttribute('position',f(sg.p,3));b.setAttribute('normal',f(sg.n,3));b.setAttribute('uv',f(sg.u,2));g.add(new THREE.Mesh(b,signM))}
    const sq=(c,r)=>[[c[0]-r,c[1]-r],[c[0]+r,c[1]-r],[c[0]+r,c[1]+r],[c[0]-r,c[1]+r]];
    F.cols.forEach(c=>{B.prism(M.marble,sq(c,.25),0,ZT,{top:false});cover(sq(c,.25));B.prism(M.gold,sq(c,.262),0,.1);if(!inUnit(...c)){B.prism(M.gold,sq(c,.256),2.6,2.63,{bottom:true});B.prism(M.led,sq(c,.33),H-.07,H-.05,{});B.prism(M.lac,sq(c,.36),H-.05,H,{c:THEMES[0].wall,bottom:true});for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]])B.prism(M.gold,sq([c[0]+i*.247,c[1]+j*.247],.008),.1,H-.05,{top:false})}});
    const lift=q=>{B.prism(M.marble,q,0,ZT);cover(q)};S.lift.forEach(([a,b])=>lift([[a[0],a[1]],[b[0],a[1]],[b[0],b[1]],[a[0],b[1]]]));S.lift2.forEach(lift);
    for(const Q of[...S.lift.map(([a,b])=>[[a[0],a[1]],[b[0],a[1]],[b[0],b[1]],[a[0],b[1]]]),...S.lift2])ccw(Q).forEach((p,i,P)=>{const r=P[(i+1)%4],l=hyp(r[0]-p[0],r[1]-p[1]),n=[(r[1]-p[1])/l,-(r[0]-p[0])/l],m=[(p[0]+r[0])/2,(p[1]+r[1])/2];if(!free(m[0]+n[0]*.9,m[1]+n[1]*.9,.2))return;const t=[(r[0]-p[0])/l,(r[1]-p[1])/l],bx=(m0,x0,x1,k,z0,z1)=>B.prism(m0,[[x0,0],[x1,0],[x1,k],[x0,k]].map(([x,y])=>[m[0]+t[0]*x+n[0]*y,m[1]+t[1]*x+n[1]*y]),z0,z1,{bottom:true});bx(M.gold,-.66,-.58,.05,0,2.36);bx(M.gold,.58,.66,.05,0,2.36);bx(M.gold,-.66,.66,.05,2.28,2.36);bx(M.steel,-.58,-.006,.02,.01,2.28);bx(M.steel,.006,.58,.02,.01,2.28)});
    S.stair.forEach(([a,b,c,d])=>{const l=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],N=14,G=(u,v)=>l(l(a,b,.1+.78*u),l(d,c,.1+.78*u),v);for(let i=0;i<N;i++)for(const[s,e,h]of[[0,.46,(i+1)*.17],[.54,1,(2*N-i)*.17]])B.prism(M.marble,[G(i/N,s),G((i+1)/N,s),G((i+1)/N,e),G(i/N,e)],Math.max(0,h-.5),h,{bottom:true})});
    const at=(p,q,y)=>[p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]),y],[e0,e1]=S.east;
    S.east.forEach(([a,b])=>B.seg(M.shell,a,b,.1,H,ZT));B.seg(M.cream,e0[1],e1[0],.1,H,ZT);if(!up)B.seg(M.cream,e1[1],[S.U.units['1'].p[0][0]+.06,e1[1][1]-3.4],.1,H,ZT);
    [e0,[e0[1],e1[0]],e1,S.east[2]].forEach(([a,b])=>{B.seg(M.glass,a,b,.02,.05,H);B.seg(M.brz,a,b,.08,0,.05);B.seg(M.brz,a,b,.08,CUT-.08,CUT);const n=Math.max(1,Math.round(hyp(b[0]-a[0],b[1]-a[1])/1.5));for(let i=0;i<=n;i++)B.cyl(M.brz,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],.04,0,H,10)});
    if(up)facade(g,B);
    if(!up){ // west arcade glazing and the main entrance
      const[a0,b0]=S.ent,y0=Math.min(a0[1],b0[1]),y1=Math.max(a0[1],b0[1]),ax=a0[0];
      F.slab.forEach((a,i)=>{const b=F.slab[(i+1)%F.slab.length],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,l=hyp(b[0]-a[0],b[1]-a[1]);if(!(mx<-9&&my>-19&&my<=38&&l>.2))return;const n=Math.max(1,Math.round(l/1.5));
        for(let k=0;k<n;k++){const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],q=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n];B.seg(M.shell,p,q,.14,H,ZT);if(Math.min(p[1],q[1])<y1+.1&&Math.max(p[1],q[1])>y0-.1)continue;B.seg(M.glass,p,q,.02,.06,H);B.seg(M.brz,p,q,.08,0,.06);B.seg(M.brz,p,q,.07,CUT-.08,CUT);B.cyl(M.brz,p,.04,0,H,10)}});
      const bx=(x0,x1,p,q,z0,z1,m)=>B.prism(m,[[x0,p],[x1,p],[x1,q],[x0,q]],z0,z1,{bottom:true});bx(ax-.18,ax+.18,y0-.3,y0,0,3.3,M.gold);bx(ax-.18,ax+.18,y1,y1+.3,0,3.3,M.gold);bx(ax-.18,ax+.18,y0-.3,y1+.3,3.3,3.7,M.gold);bx(ax-.1,ax+.1,y0-.3,y1+.3,3.7,ZT,M.shell);for(let i=0;i<6;i++)bx(ax-.33*(i+1)-.1,ax-.1,y0-.3,y1+.3,GL,-.15*i-.02,M.marble);
      B.prism(M.deckm,F.slab,GL,-.03);F.slab.forEach((a,i)=>B.seg(M.dstone,a,F.slab[(i+1)%F.slab.length],.3,GL,-.004));B.flat(M.deck,[...S.pas.slice(0,2),...S.pas.slice(5)],GL);mainDoor(B,g);fountain(g,B);hall(B,g);
      S.dots.forEach(([x,y])=>{const pt=lathe([[.3,0],[.33,.02],[.4,.5],[.42,.56],[.4,.58],[.37,.57],[.36,.5]],40,M.gold);y+=Math.sign(y)*.95;x+=Math.sign(x)*.15;pt.position.set(x,0,-y);g.add(pt);B.cyl(M.soil,[x,y],.36,.4,.52,20);L('spot',x,Y+H-.06,-y,60,{c:[1,.9,.75],a:1});
        for(let s=0;s<3;s++){const a=TAU*s/3+rnd(),tip=[x+Math.cos(a)*.3,2.15+rnd()*.25,-y+Math.sin(a)*.3],mid=[x+Math.cos(a)*.1,1.2,-y+Math.sin(a)*.1],cv=new THREE.CatmullRomCurve3([[x+Math.cos(a)*.05,.5,-y+Math.sin(a)*.05],mid,tip].map(p=>new THREE.Vector3(...p)));const t=new THREE.Mesh(new THREE.TubeGeometry(cv,10,.018,6),M.bark);g.add(t);
          for(let i=0;i<430;i++){const th=rnd()*TAU,v=2*rnd()-1,r=Math.cbrt(.25+.75*rnd()),q=Math.sqrt(1-v*v);leaves.push([tip[0]+.62*r*q*Math.cos(th),tip[1]+.02+.58*r*v,tip[2]+.62*r*q*Math.sin(th),th+rnd()-.5,.25-rnd()*1.1,.75+rnd()*.6,rnd()])}}});
      // two curved sofas facing the water, upholstered in soft sections
      const arc=(P,a0,a1,m,seg)=>{const V=[],I=[],n=P.length;for(let i=0;i<=seg;i++){const a=a0+(a1-a0)*i/seg,e=Math.min(1,Math.min(i,seg-i)/2.2),s=Math.sqrt(1-(1-e)*(1-e));P.forEach(([k,z],q)=>{const cz=(P[0][1]+P[n>>1][1])/2,ck=(P[0][0]+P[n>>1][0])/2,f=.86+.14*s,K=ck+(k-ck)*f,Z=cz+(z-cz)*f;V.push((3.35+K)*Math.cos(a),Z,-(6.5+K)*Math.sin(a))})}
        for(let i=0;i<seg;i++)for(let q=0;q<n;q++){const u=i*n+q,v=i*n+(q+1)%n;I.push(u,v,v+n,u,v+n,u+n)}for(const e of[0,seg]){const c=V.length/3;let s=[0,0,0];for(let q=0;q<n;q++)for(let d=0;d<3;d++)s[d]+=V[(e*n+q)*3+d]/n;V.push(...s);for(let q=0;q<n;q++){const u=e*n+q,v=e*n+(q+1)%n;e?I.push(u,v,c):I.push(v,u,c)}}
        const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(V,3));b.setIndex(I);b.computeVertexNormals();const q=new THREE.Mesh(b,m);q.castShadow=q.receiveShadow=true;g.add(q)};
      const rr=(k0,k1,z0,z1,r)=>{const P=[];for(const[x,y,a]of[[k1-r,z0+r,-1],[k1-r,z1-r,0],[k0+r,z1-r,1],[k0+r,z0+r,2]])for(let i=0;i<=4;i++){const b=(a+i/4)*Math.PI/2;P.push([x+r*Math.cos(b),y+r*Math.sin(b)])}return P};
      M.cream.side=THREE.DoubleSide;for(const s of[1,-1]){const A=TAU/4*s,w=.37;arc(rr(2.04,2.66,.03,.12,.01),A-w,A+w,M.gold,30);for(let c=0;c<4;c++){const a0=A-w+2*w*c/4+.004,a1=A-w+2*w*(c+1)/4-.004;arc(rr(1.95,2.66,.12,.44,.07),a0,a1,M.sofa,14);arc(rr(2.48,2.74,.4,.84,.08),a0,a1,M.sofa,14)}}}
    out.density=[...(out.density||[]),pack(atlas)];
    B.into(g);C.into(ceil,false);ceil.visible=false;ceil.children.forEach(m=>m.material.name==='ceil'&&(m.receiveShadow=false));
    out.floors[up?'f1':'g']={g,ceil,slab:F.slab,y:Y}
  });

  function lathe(P,n,m){const q=new THREE.Mesh(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),n),m);q.castShadow=true;return q}
  function inst(geo,m,A,set,g){const q=new THREE.InstancedMesh(geo,m,A.length),X=new THREE.Object3D();A.forEach((a,i)=>{X.position.set(0,0,0);X.rotation.set(0,0,0);X.scale.setScalar(1);set(X,a,q,i);X.updateMatrix();q.setMatrixAt(i,X.matrix)});q.frustumCulled=false;g.add(q);return q}
  // ring pendants, stools, leaves, dome
  const ceilOf=y=>y>RISE?out.floors.f1.ceil:out.floors.g.ceil,floorOf=k=>k?out.floors.f1.g:out.floors.g.g;
  for(const k of[0,1]){const oy=k*RISE,A=rings.filter(r=>(r[1]>RISE)==!!k),cg=k?out.floors.f1.ceil:out.floors.g.ceil,box=(w,h)=>{const s=[];for(const[x,y]of[[1-w,-h],[1+w,-h],[1+w,h],[1-w,h],[1-w,-h]])s.push(new THREE.Vector2(x,y));return new THREE.LatheGeometry(s,56)};
    inst(box(.045,.03),M.gold,A,(X,[x,y,z,r])=>{X.position.set(x,y-oy,z);X.scale.set(r,1,r)},cg);inst(new THREE.RingGeometry(.968,1.032,56).rotateX(Math.PI/2),M.glow,A,(X,[x,y,z,r])=>{X.position.set(x,y-oy-.032,z);X.scale.set(r,1,r)},cg);
    const wires=A.flatMap(r=>[0,1,2].map(i=>[r[0]+r[3]*Math.cos(TAU*i/3),r[1],r[2]+r[3]*Math.sin(TAU*i/3)]));inst(new THREE.CylinderGeometry(.004,.004,H-3.35,4),M.steel,wires,(X,[x,y,z])=>X.position.set(x,y-oy+(H-3.35)/2,z),cg);
    const T=stools.filter(s=>s[5]===k),seat=merge([new THREE.LatheGeometry([[0,.4],[.2,.4],[.225,.42],[.23,.46],[.215,.5],[.17,.515],[0,.52]].map(p=>new THREE.Vector2(...p)),28),(()=>{const c=new THREE.CylinderGeometry(.245,.225,.26,20,1,false,Math.PI*.6,Math.PI*.8);c.translate(0,.62,0);const d=new THREE.CylinderGeometry(.2,.19,.26,20,1,true,Math.PI*.6,Math.PI*.8);d.scale(1,1,1);d.translate(0,.62,0);return merge([c,d])})()]);
    const sm=[M.cream,std('onyx',0x23201d,.7)];sm[1].side=THREE.DoubleSide;M.cream.side=THREE.DoubleSide;if(!k)out.mats.push(sm[1]);for(const f of[0,1]){const t=T.filter(s=>s[4]===f);if(t.length)inst(seat,sm[f],t,(X,[x,y,z,r])=>{X.position.set(x,0,z);X.rotation.y=r},floorOf(k))}
    inst(new THREE.LatheGeometry([[0,.4],[.03,.39],[.018,.36],[.018,.06],[.05,.03],[.19,.018],[.2,0]].reverse().map(p=>new THREE.Vector2(...p)),24),M.gold,T,(X,[x,y,z])=>X.position.set(x,0,z),floorOf(k))}
  {const b=new THREE.BufferGeometry(),l=.115,w=.03,P=[],I=[];[[0,0],[.3,.9],[.6,1],[.85,.55],[1,0]].forEach(([u,k])=>{const y=-.03*u*u;P.push(-w*k,y+.008*k,l*u,0,y,l*u,w*k,y+.008*k,l*u)});for(let i=0;i<4;i++){const a=i*3;I.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5)}b.setAttribute('position',new THREE.Float32BufferAttribute(P,3));b.setIndex(I);b.computeVertexNormals();
    const c=new THREE.Color(),q=inst(b,M.leaf,leaves,(X,[x,y,z,a,t,s,v],q,i)=>{X.position.set(x,y,z);X.rotation.set(-t,Math.PI/2-a,0,'YXZ');X.scale.setScalar(s);q.setColorAt(i,c.setHSL(.27+.06*v,.42,.2+.16*v).convertSRGBToLinear())},out.floors.g.g);q.castShadow=true}
  const rods=(E,r,m,g)=>{const Y1=new THREE.Vector3(0,1,0);return inst(new THREE.CylinderGeometry(r,r,1,6),m,E,(X,[a,b])=>{const d=b.clone().sub(a);X.position.copy(a).add(b).multiplyScalar(.5);X.scale.set(1,d.length(),1);X.quaternion.setFromUnitVectors(Y1,d.normalize())},g)};
  rods(out.dome,.035,M.gold,out.floors.f1.ceil);

  // jewellery: fine pieces near the visitor, light ones further away
  const fab=[std('ivory',0xf7f1e6,.8),std('black',0x1b1917,.8)],jg=std('jgold',0xffc768,.16,1),js=std('stone',0xffffff,.0,.9,{flatShading:true}),jp=std('pearl',0xfff6ea,.18,.1);out.mats.push(...fab,jg,js,jp);
  const mk=(hi,cap)=>jewels(hi).map((parts,k)=>parts.map((geo,i)=>{const m=i===0?fab[0]:i===1?jg:k===1?jp:js,q=new THREE.InstancedMesh(geo,m,Math.max(1,out.items.filter(t=>t[0]===k).length));q.count=0;q.frustumCulled=false;if(i===0){q.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(q.instanceMatrix.count*3),3)}root.add(q);return q}));
  const HI=mk(true),LO=mk(false),X=new THREE.Object3D(),dk=new THREE.Color(.012,.011,.01),wt=new THREE.Color(1,1,1);
  // show the pieces of the floors given; p is where the visitor stands
  out.focus=(fl,p,lift)=>{const all=[...HI,...LO];all.forEach(t=>t.forEach(q=>q.count=0));for(const[k,x,y,z,r,s,u,f]of out.items){const f1=y>RISE;if(f1?!fl.f1:!fl.g)continue;const d=p?hyp(x-p[0],z+p[1])+(Math.abs(y-p[2])>3?9:0):99;if(p&&d>34)continue;const set=(d<9?HI:LO)[k];if(lift!==undefined&&y-(f1?RISE:0)>CUT)continue;X.position.set(x,y+(f1&&lift||0),z);X.rotation.set(0,r,0);X.scale.setScalar(s);X.updateMatrix();set.forEach((q,i)=>{q.setMatrixAt(q.count,X.matrix);if(i===0)q.setColorAt(q.count,f?dk:wt);q.count++})}all.forEach(t=>t.forEach(q=>{q.instanceMatrix.needsUpdate=true;if(q.instanceColor)q.instanceColor.needsUpdate=true;q.visible=q.count>0}))};

  // automatic sliding door: frameless tempered glass, two leaves standing open between two fixed panes
  function box(B,m,x0,x1,p,q,z0,z1){B.prism(m,[[x0,p],[x1,p],[x1,q],[x0,q]],z0,z1,{bottom:true})}
  function slider(B,x,yb,ya,T){const w=ya-yb,f=w*.25,o=w*.17;
    for(const[p,q,d]of[[yb,yb+f,0],[ya-f,ya,0],[yb+f-o+.04,yb+2*f-o,.07],[ya-2*f+o,ya-f+o-.04,.07]]){box(B,M.glass,x+d-.006,x+d+.006,p,q,.04,T);box(B,M.steel,x+d-.018,x+d+.018,p,q,.012,.075);box(B,M.steel,x+d-.018,x+d+.018,p,q,T-.06,T);
      for(const e of[p,q-.045])box(B,M.gold,x+d-.02,x+d+.02,e,e+.045,.012,T);for(let i=0,n=Math.floor((q-p-.06)/.075);i<n;i++)for(const z of[1.02,1.5])box(B,M.gold,x+d+.007,x+d+.01,p+.06+i*.075,p+.11+i*.075,z,z+.05)}
    box(B,M.steel,x-.09,x+.13,yb,ya,T,T+.17);box(B,M.rubber,x+.13,x+.17,(ya+yb)/2-.13,(ya+yb)/2+.13,T+.04,T+.12);box(B,M.steel,x-.05,x+.12,yb,ya,0,.012)}
  // main entrance, ground floor: a wide fan of steps under the facade's canopy, then the automatic glass door
  function mainDoor(B,g){const x=S.east[1][1][0],ya=S.east[1][1][1]-.04,yb=-16.3,T=3.05,ym=(ya+yb)/2,w0=2.5;
    for(let i=0;i<6;i++){const d=.31*i,c=.75+d*.45,X=x+1.25+d,a=ym+w0+d,b=ym-w0-d,z=-.15*i,P=[[x-.1,b],[X-c,b],[X,b+c],[X,a-c],[X-c,a],[x-.1,a]];B.prism(M.dstone,P,GL,z-(i?0:.002));
      for(let k=0;k<5;k++)B.seg(M.led,P[k],P[k+1],.018,z-.05,z-.028,.006)}
    for(const s of[-1,1]){const y=ym+s*(w0-.15),p=[[x+.35,0],[x+.95,0],[x+2.65,GL]];for(let k=0;k<2;k++){const[u,h]=p[k],[v,e]=p[k+1],q=s*.33*(k?1:0);for(const[dz,m]of[[.92,M.gold],[.5,M.gold]]){const A=new THREE.Vector3(u,h+dz,-(y)),C=new THREE.Vector3(v,e+dz,-(y+(k?s*1.1:0))),L=A.distanceTo(C),o=new THREE.Mesh(new THREE.CylinderGeometry(dz>.6?.024:.012,dz>.6?.024:.012,L,10),m);o.position.copy(A).add(C).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),C.clone().sub(A).normalize());g.add(o)}}
      for(const[u,e,yy]of[[x+.35,0,y],[x+.95,0,y],[x+2.65,GL,y+s*1.1]])B.cyl(M.gold,[u,yy],.022,e,e+.92,10)}
    for(const[p,q]of[[ya-.16,ya],[yb,yb+.16]])box(B,M.gold,x-.1,x+.14,p,q,0,H);box(B,M.gold,x-.1,x+.14,yb,ya,H-.1,H);box(B,M.glass,x-.01,x+.01,yb+.16,ya-.16,T+.17,H-.1);box(B,M.led,x+.13,x+.16,yb+.16,ya-.16,T+.15,T+.17);
    slider(B,x,yb+.16,ya-.16,T);box(B,M.rubber,x+.3,x+1.05,ym-1,ym+1,0,.008);
    // dark stone over the outer walls, a gold line, and lit display windows along the passage
    const u1=S.G.units['1'].p,xe=Math.max(...u1.map(p=>p[0]))+.12,ys=Math.min(...u1.map(p=>p[1]))-.14,m3=S.G.units['53'].p,xw=Math.min(...m3.map(p=>p[0]))-.12,xr=Math.max(...m3.map(p=>p[0]))+.12,y0=Math.min(...m3.map(p=>p[1]))-.12,y1=Math.max(...m3.map(p=>p[1]))+.12;
    for(const[a,b]of[[[xe,ys],[xe,yb-.05]],[[xe+.03,ys],[7,ys]],[[xw,y0],[xr,y0]],[[xr,y0],[xr,y1]]]){B.seg(M.dstone,a,b,.07,GL,ZT);B.seg(M.dstone,a,b,.12,GL,GL+.3)}
    B.seg(M.gold,[xw,y0-.04],[xr+.04,y0-.04],.03,3.3,3.34);B.seg(M.led,[xw,y0-.05],[xr+.05,y0-.05],.02,3.285,3.3);B.seg(M.gold,[xr+.04,y0],[xr+.04,y1],.03,3.3,3.34);
    [S.east[0],[S.east[0][1],S.east[1][0]],S.east[1],[S.east[1][1],[xe,yb]]].forEach(([a,b])=>B.seg(M.dstone,a,b,.16,H+.01,ZT));
    B.seg(M.dstone,[xe-.1,yb-.25],[xe+.2,yb-.25],.5,0,ZT);
    const n=5,bu=lathe([[0,0],[.15,0],[.178,.05],[.186,.12],[.168,.19],[.13,.235],[.088,.27],[.074,.31],[.072,.37],[.06,.385],[0,.388]],24,M.ivory||M.cream);
    for(let i=0;i<n;i++){const c=ys+1.7+i*(yb-1.4-ys-1.9)/(n-.6),W=.95,z0=.05,z1=2.35,X=xe+.035;box(B,M.brass,X,X+.02,c-W,c+W,z0,z1);for(const[p,q,u,v]of[[c-W-.06,c-W,z0-.06,z1+.06],[c+W,c+W+.06,z0-.06,z1+.06],[c-W,c+W,z0-.06,z0],[c-W,c+W,z1,z1+.06]])box(B,M.gold,X-.02,X+.42,p,q,u,v);
      box(B,M.glass,X+.385,X+.395,c-W,c+W,z0,z1);box(B,M.led,X+.05,X+.36,c-W+.1,c+W-.1,z1-.03,z1-.012);box(B,M.brass,X+.02,X+.38,c-W,c+W,z0,.62);
      for(const k of[-.55,0,.55]){const o=bu.clone();o.position.set(X+.2,.62+(k?0:.12),-(c+k));o.scale.set(.6,1.15,1.05);g.add(o);if(!k)box(B,M.brass,X+.06,X+.34,c-.16,c+.16,.62,.74);const h=new THREE.Mesh(new THREE.TorusGeometry(.125,.013,8,28),M.gold);h.position.set(X+.235,.62+.235+(k?0:.12),-(c+k));h.rotation.set(0,Math.PI/2,0);h.rotateX(-.95);g.add(h)}}
    if(typeof document!=='undefined'){const cv=document.createElement('canvas');cv.width=1024;cv.height=300;const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;const m=std('esign',0x000000,.6,0,{transparent:true,emissive:0xffc070,emissiveIntensity:2.6,map:t,emissiveMap:t});out.mats.push(m);
      const q=new THREE.Mesh(new THREE.PlaneGeometry(4.8,1.4),m);q.rotation.y=Math.PI/2;q.position.set(xe+2.85,6.75,14.9);g.add(q);
      const old=out.paintSigns;out.paintSigns=()=>{old();const c=cv.getContext('2d');c.clearRect(0,0,1024,300);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 230px V';c.fillText('گلد سنتر',512,160);t.needsUpdate=true}}}
  // the building's facade: dark pillowed diamonds lit from below in gold, swelling out over the entrance
  // as a canopy and running on over the first-floor glass; its top edge is one wave
  function facade(g,B){const U=S.U.units,ex=(k,i,f)=>f(...U[k].p.map(p=>p[i])),xe=ex('1',0,Math.max)+.16,ys=ex('1',1,Math.min)-.16,P=[],Q=[],E=[],D=[],T0=[];
    const sm=(a,b,v)=>{v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)},BU=2.35,yR=-11.55;
    const bul=y=>y<-13.6?BU*sm(-20.5,-15,y):BU*Math.sqrt(Math.max(0,1-((y+13.6)/(yR+13.6))**2));
    const top=(x,y)=>x>11&&y>0?5.75+.6*sm(10,19,x):y<-14.5?5.3+1.75*sm(-27,-14.5,y):y<-3?7.05-1.55*sm(-14.5,-3,y):5.5+.25*sm(-3,2,y);
    const sheet=(path,z0,nv,w0)=>{const L=[0];for(let i=1;i<path.length;i++)L.push(L[i-1]+hyp(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));const Lt=L[L.length-1],nu=Math.round(Lt/w0);
      const pt=u=>{const l=Math.max(0,Math.min(Lt,u*Lt/nu));let i=1;while(i<path.length-1&&L[i]<l)i++;const k=(l-L[i-1])/(L[i]-L[i-1]||1),a=path[i-1],b=path[i],q=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],A=path[Math.max(0,i-2)],C=path[Math.min(path.length-1,i+1)],h=hyp(C[0]-A[0],C[1]-A[1]);return[q,[(C[1]-A[1])/h,-(C[0]-A[0])/h]]};
      const at=(u,v,d)=>{const[q,n]=pt(u),f=v/nv,z1=top(q[0],q[1]),e=d+.55*f*f*f;return[q[0]+n[0]*e,z0+(z1-z0)*f,-(q[1]+n[1]*e)]};
      for(let s=0;s<2;s++)for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i+s/2,v=j+s/2;if(u>nu||v>nv)continue;const K=[[.5,0],[0,.5],[-.5,0],[0,-.5]],G=[.1,0,.1,1],edge=u===0||u===nu||v===0||v===nv;
        K.forEach(([du,dv],k)=>{const[eu,ev]=K[(k+1)%4],mu=u+(du+eu)/2,mv=v+(dv+ev)/2;if(mu<0||mu>nu||mv<0||mv>nv)return;P.push(at(u,v,edge?.02:.05),at(u+du,v+dv,.2),at(u+eu,v+ev,.2));Q.push([.5,.2],[.5,G[k]],[.5,G[(k+1)%4]]);E.push([at(u+du,v+dv,.2),at(u+eu,v+ev,.2)])});
        if(v-.5>=0&&u>0&&u<nu)D.push(at(u,v-.5,.235))}
      for(let i=0;i<nu*2;i++){T0.push([at(i/2,nv,.12),at((i+1)/2,nv,.12)]);E.push([at(i/2,0,.1),at((i+1)/2,0,.1)])}};
    const A=[];for(let y=ys;y<-20.5;y+=1)A.push([xe,y]);for(let y=-20.5;y<-13.6;y+=.3)A.push([xe+bul(y),y]);for(let i=0;i<=14;i++){const a=i/14*Math.PI/2;A.push([xe+BU*Math.cos(a),-13.6+(yR+13.6)*Math.sin(a)])}
    const[e0,e1]=S.east,x5=ex('51',0,Math.max)+.16,y5=ex('51',1,Math.min)-.16,y6=ex('51',1,Math.max)+.16;
    sheet(A,-.38,4,1.3);sheet([[xe,yR],[e1[0][0]+.16,e1[0][1]],[e0[1][0]+.16,e0[1][1]],[e0[0][0]+.2,y5]],4.12,1,1.3);const Cn=[[e0[0][0]+.2,y5],[13,y5],[16,y5],[18.2,y5]];for(let i=0;i<=8;i++){const a=-Math.PI/2+i/8*Math.PI/2;Cn.push([x5-.4+.4*Math.cos(a),y5+.4+.4*Math.sin(a)])}Cn.push([x5,y5+2.5],[x5,y6]);sheet(Cn,-.38,4,1.3);
    // canopy soffit with downlights
    const c=A.filter(p=>p[0]>xe+.02),so=[...c,[xe-.1,yR],[xe-.1,c[0][1]]];B.prism(M.cream,so,-.42,-.36,{bottom:true});for(const[a,b]of[[1.7,-16.6],[1.8,-15.2],[1.8,-13.8],[1.3,-12.6],[.7,-16.9],[.7,-15.2],[.7,-13.8]]){B.cyl(M.gold,[xe+a,b],.09,-.435,-.42,20,{bottom:true});B.cyl(M.led,[xe+a,b],.06,-.44,-.434,20,{bottom:true})}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P.flat(),3));G.setAttribute('uv',new THREE.Float32BufferAttribute(Q.flat(),2));G.computeVertexNormals();
    const gd=new Uint8Array(64*4);for(let i=0;i<64;i++){const k=(i/63)**2.4*255;gd.set([k,k,k,255],i*4)}const gt=new THREE.DataTexture(gd,1,64,THREE.RGBAFormat);gt.minFilter=gt.magFilter=THREE.LinearFilter;gt.needsUpdate=true;
    const m=M.facade=std('facade',0x3b2f26,.36,.55,{side:THREE.DoubleSide,emissive:0xff9a3c,emissiveIntensity:1.1,emissiveMap:gt});out.mats.push(m);const F=new THREE.Mesh(G,m);F.castShadow=F.receiveShadow=true;g.add(F);
    const o=new THREE.Object3D(),bars=(L,w,m)=>{const b=new THREE.InstancedMesh(new THREE.BoxGeometry(w,w,1),m,L.length);L.forEach(([p,q],i)=>{const a=new THREE.Vector3(...p),z=new THREE.Vector3(...q);o.position.copy(a).add(z).multiplyScalar(.5);o.up.set(0,1,.01);o.lookAt(z);o.scale.set(1,1,a.distanceTo(z)*1.02);o.updateMatrix();b.setMatrixAt(i,o.matrix)});b.frustumCulled=false;g.add(b)};
    bars(E,.035,M.brass);bars(T0,.2,M.gold);bars(T0.map(([a,b])=>[[a[0],a[1]-.13,a[2]],[b[0],b[1]-.13,b[2]]]),.03,M.led);
    const dot=new THREE.InstancedMesh(new THREE.SphereGeometry(.035,8,6),M.led,D.length);D.forEach((p,i)=>dot.setMatrixAt(i,new THREE.Matrix4().makeTranslation(...p)));dot.frustumCulled=false;g.add(dot)}

  // the hall: leaning round columns at the four points marked on the plan, and flowing lines of light
  function hall(B,g){for(const[x,y]of S.dots){const a=new THREE.Vector3(x,0,-y),b=new THREE.Vector3(x*1.24,H,-y*1.13),d=b.clone().sub(a),c=new THREE.Mesh(new THREE.CylinderGeometry(.25,.2,d.length()+.1,28),M.brass);c.position.copy(a).add(b).multiplyScalar(.5);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());c.castShadow=true;g.add(c);B.cyl(M.gold,[x,y],.3,0,.04,28);B.cyl(M.gold,[x*1.24,y*1.13],.36,H-.05,H,28,{bottom:true})}
    const strip=(f,n,w,z0,z1,m=M.led)=>{for(let i=0;i<n;i++)B.seg(m,f(i/n),f((i+1)/n),w,z0,z1,.004,{bottom:true})};
    const wave=(x0,s,p,A)=>k=>{const y=8.9+6*k;return[x0+A*Math.sin(p+k*4.4)*(.35+.65*k)+.9*k*Math.sign(x0),s*y]};
    strip(k=>[(EA+.75)*Math.cos(k*TAU),(EB+.75)*Math.sin(k*TAU)],120,.035,0,.005);
    for(const s of[-1,1])for(const[x0,p,A]of[[-5.2,0,.7],[-3.5,.6,.55],[3.3,2.6,.6],[5.1,3.1,.7]])if(s<0||x0>9)strip(wave(x0,s,p,A),40,.03,0,.005);
    for(const[x0,p,A]of[[-5.6,.2,.8],[-2.6,1,.6],[2.4,2.2,.6],[5.4,3.3,.8]])strip(wave(x0,-1,p,A),40,.05,H-.03,H-.018);
    for(const[a,b]of[[[-5.35,.2,.8],[-3.6,1.6,.9]],[[3.5,.9,.9],[5.15,3.3,.8]]]){const u=wave(a[0],-1,a[1],a[2]),v=wave(b[0],-1,b[1],b[2]);const P=[];for(let i=0;i<=30;i++){const q=u(i/30);P.push([q[0]+.22*Math.sin(i*.9)*Math.sin(i*.31),q[1]])}for(let i=30;i>=0;i--){const q=v(i/30);P.push([q[0]+.25*Math.sin(i*.8+1)*Math.sin(i*.27),q[1]])}B.prism(M.gleaf,P,H-.016,H-.006,{bottom:true})}}

  function escalator(B,[[x0,ya],[x1,yb]],Z0,Z1,g,rw){const lo=Math.min(ya,yb),hi=Math.max(ya,yb),mid=(lo+hi)/2,xa=x0+.9,xb=x1-.9,pr=[[x0,Z0],[xa,Z0],[xb,Z1],[x1,Z1]];
    const inc=(m,y0,y1,d0,d1)=>{for(let i=0;i<3;i++){const[a,za]=pr[i],[b,zb]=pr[i+1],v=(x,z,y)=>[x,z,-y];B.quad(m,v(a,za+d1,y0),v(b,zb+d1,y0),v(b,zb+d1,y1),v(a,za+d1,y1));B.quad(m,v(a,za+d0,y1),v(b,zb+d0,y1),v(b,zb+d0,y0),v(a,za+d0,y0));B.quad(m,v(a,za+d0,y0),v(b,zb+d0,y0),v(b,zb+d1,y0),v(a,za+d1,y0));B.quad(m,v(b,zb+d0,y1),v(a,za+d0,y1),v(a,za+d1,y1),v(b,zb+d1,y1))}};
    for(const[a,b]of[[lo,mid-.05],[mid+.05,hi]]){inc(M.steel,a+.2,b-.2,-.5,-.12);for(const s of[a+.1,b-.2])inc(M.deckm,s,s+.1,-.55,.06);inc(M.glass,a+.12,a+.14,.05,.95);inc(M.glass,b-.14,b-.12,.05,.95);for(const y of[a+.13,b-.13]){const h=.96,P=[],arc=(cx,cz,s)=>{for(let i=1;i<9;i++){const t=Math.PI*i/9;P.push([cx+s*.33*Math.sin(t),cz-.33+.33*Math.cos(t)])}};P.push([xa,Z1+.3]);P.length=0;const h0=Z0+h;arc(x0+.12,h0,-1);P.reverse();P.push([x0+.12,h0],[xa-.35,h0],[xa+.35,h0+.2],[xb-.35,Z1+h-.2],[xb+.35,Z1+h],[x1-.12,Z1+h]);arc(x1-.12,Z1+h,1);const c=new THREE.CurvePath();const v=P.map(([p,z])=>new THREE.Vector3(...rw([p,z,-y])));const tb=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v,false,'centripetal'),120,.038,8),M.rubber);tb.castShadow=true;g.add(tb)}inc(M.gold,a+.1,a+.16,.02,.08);inc(M.gold,b-.16,b-.1,.02,.08);const N=Math.round((Z1-Z0)/.2),w=(xb-xa)/N;for(let i=0;i<N;i++){const x=xa+i*w,z=Z0+(Z1-Z0)*(i+1)/N;B.prism(M.stepm,[[x,a+.22],[x+w,a+.22],[x+w,b-.22],[x,b-.22]],z-.24,z);B.prism(M.led,[[x+.012,a+.24],[x+.025,a+.24],[x+.025,b-.24],[x+.012,b-.24]],z,z+.002)}for(const[p,q,z]of[[x0,xa,Z0],[xb,x1,Z1]])B.prism(M.steel,[[p,a+.2],[q,a+.2],[q,b-.2],[p,b-.2]],z+.005,z+.03);inc(M.led,a+.2,a+.215,.1,.125);inc(M.led,b-.215,b-.2,.1,.125);}
    box(B,M.deckm,x1-.1,x1+.02,lo+.02,hi-.02,Z1-.62,Z1-.002);box(B,M.deckm,x0,x0+.9,lo+.1,hi-.1,Z0,Z0+.02);
  }

  function fountain(g,B){
    const A=3.35,Bz=6.5,ring=(P,m)=>{const q=lathe(P.map(([k,z])=>[1+k/A,z]),128,m);const a=q.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),r=hyp(x,z)||1,k=(r-1)*A;a.setXYZ(i,(A+k)*x/r,a.getY(i),(Bz+k)*z/r)}q.geometry.computeVertexNormals();q.receiveShadow=true;g.add(q);return q};
    const stone=std('basin',0xffffff,.12,0,{map:tex.noir});out.mats.push(stone);
    ring([[-.05,.05],[-.02,.05],[-.02,.36],[.03,.4],[.03,.43],[-.02,.45],[-.34,.45],[-.36,.43],[-.36,.2]],stone);ring([[.034,.4],[.044,.405],[.044,.42],[.034,.425]],M.gold);ring([[-.36,.44],[-.37,.452],[-.4,.452],[-.41,.44]],M.gold);ring([[-.03,.0],[.0,.0],[.0,.045],[-.03,.045]],M.led);
    const disc=(k,z,m)=>{const q=new THREE.Mesh(new THREE.CircleGeometry(1,96),m);q.rotation.x=-Math.PI/2;q.position.y=z;const a=q.geometry.attributes,U=a.uv;for(let i=0;i<U.count;i++)U.setXY(i,a.position.getX(i)*(A-k)/5,a.position.getY(i)*(Bz-k)/5);q.scale.set(A-k,Bz-k,1);g.add(q);return q};out.water=disc(.37,.395,M.water);
    const ped=lathe([[.85,.38],[.85,.5],[.8,.53],[.55,.56],[.42,.7],[.27,1.05],[.2,1.45],[.21,1.58],[.3,1.72],[.32,1.75],[.29,1.78],[.1,1.8]],72,M.gold);g.add(ped);
    // brilliant cut: table, stars, kites, girdle, pavilion
    const n=8,rg=(r,z,o,c=n)=>{const v=[];for(let i=0;i<c;i++){const a=TAU*(i+o)/c;v.push([r*Math.cos(a),z,r*Math.sin(a)])}return v},t=rg(.96,4.02,.5),k=rg(1.4,3.78,0),G1=rg(1.75,3.44,0,16),G0=rg(1.75,3.37,0,16),p=rg(.62,2.38,.5),cu=[0,1.66,0],T=[],E=[],J=i=>(i+n)%n,g1=i=>G1[(i+16)%16],g0=i=>G0[(i+16)%16];
    for(let i=0;i<n;i++){const a=t[J(i-1)],b=t[i];T.push([[0,4.02,0],b,a],[a,b,k[i]],[b,k[J(i+1)],g1(2*i+1)],[b,g1(2*i+1),k[i]],[k[i],g1(2*i+1),g1(2*i)],[k[i],g1(2*i),g1(2*i-1)]);for(const j of[2*i,2*i+1])T.push([g1(j),g1(j+1),g0(j+1)],[g1(j),g0(j+1),g0(j)]);T.push([g0(2*i),g0(2*i+1),p[i]],[g0(2*i+1),g0(2*i+2),p[i]],[g0(2*i+2),p[J(i+1)],p[i]],[p[i],p[J(i+1)],cu]);E.push([a,b],[a,k[i]],[b,k[i]],[k[i],g1(2*i)],[p[i],p[J(i+1)]],[p[i],cu],[g0(2*i),p[i]],[g0(2*i+2),p[i]])}for(let j=0;j<16;j++)E.push([g0(j),g0(j+1)]);
    const c0=[0,3,0],b=new THREE.BufferGeometry(),P=[],Nn=[],V=v=>new THREE.Vector3(...v);T.forEach(([x,y,z])=>{const m=V(y).sub(V(x)).cross(V(z).sub(V(x))).normalize(),mid=V(x).add(V(y)).add(V(z)).multiplyScalar(1/3).sub(V(c0));if(m.dot(mid)<0){m.negate();[y,z]=[z,y]}for(const q of[x,y,z]){P.push(...q);Nn.push(m.x,m.y,m.z)}});b.setAttribute('position',new THREE.Float32BufferAttribute(P,3));b.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));
    // light bends in, bounces off the opposite facets and splits into colours
    const gem=out.gem=new THREE.ShaderMaterial({uniforms:{env:{value:null},t:{value:0},ex:{value:1}},vertexShader:'varying vec3 vN,vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform samplerCube env;uniform float t,ex;varying vec3 vN,vP;
vec3 E(vec3 d){return textureCube(env,vec3(-d.x,d.yz)).rgb*ex;}
vec3 fac(vec3 d){float a=atan(d.z,d.x),s=6.28318/16.;a=(floor(a/s)+.5)*s;return normalize(vec3(cos(a),d.y<0.?-1.05:.75,sin(a)));}
void main(){vec3 N=normalize(vN),I=normalize(vP-cameraPosition);float F=.17+.83*pow(1.-abs(dot(N,I)),5.);vec3 c;
 for(int i=0;i<3;i++){float e=1./(2.38+.045*float(i));vec3 d=refract(I,N,e);vec3 n1=fac(d+N*.15);d=reflect(d,-n1);vec3 n2=fac(d.zyx);d=reflect(d,-n2);vec3 q=E(d);c[i]=i==0?q.r:i==1?q.g:q.b;}
 c=pow(c,vec3(1.15))*1.9+vec3(.15,.18,.22)*(.4+.6*abs(N.y));c=mix(c,E(reflect(I,N)),F);
 vec3 h=reflect(I,N);float s=pow(max(0.,sin(h.x*31.+t*.6)*sin(h.z*27.-t*.4)*sin(h.y*23.)),18.);c+=s*1.6;
 gl_FragColor=vec4(c/(1.+.25*c),1.);
}`});
    g.add(out.gemMesh=new THREE.Mesh(b,gem));rodsLater=[E.map(([a,b])=>[V(a),V(b)]),g];
    const J0=[],Pj=[],Vj=[];for(let i=0;i<20;i++){const a=TAU*(i+.5)/20;J0.push([2.5*Math.cos(a),5.35*Math.sin(a),1.15+.35*(i%2)+1.1*Math.abs(Math.cos(a))**3])}for(let i=0;i<8;i++){const a=TAU*(i+.5)/8;J0.push([1.35*Math.cos(a),2.7*Math.sin(a),1.5])}
    J0.forEach(([x,z,h])=>{const v=Math.sqrt(19.6*h);B.cyl(M.steel,[x,-z],.035,.39,.42,10);B.cyl(M.pool,[x,-z],.1,.38,.4,14);for(let i=0;i<260;i++){Pj.push(x,.42,z);const a=rnd()*TAU,r=.13*Math.sqrt(rnd());Vj.push(r*Math.cos(a),v*(.9+rnd()*.1),r*Math.sin(a),rnd())}});
    const w=new THREE.BufferGeometry();w.setAttribute('position',new THREE.Float32BufferAttribute(Pj,3));w.setAttribute('v',new THREE.Float32BufferAttribute(Vj,4));
    out.waterMat=new THREE.ShaderMaterial({uniforms:{t:{value:0},s:{value:600}},transparent:true,depthWrite:false,vertexShader:'attribute vec4 v;uniform float t,s;varying float f;void main(){float T=v.y/4.9,q=fract(v.w+t/T)*T;vec3 p=position+vec3(v.x*q,v.y*q-4.9*q*q,v.z*q);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;f=.32+.3*q/T;gl_PointSize=clamp(s*(.028+.03*q)/-m.z,1.2,16.);}',fragmentShader:'varying float f;void main(){vec2 c=gl_PointCoord-.5;c.x*=1.7;float d=length(c);if(d>.5)discard;gl_FragColor=vec4(.9,.95,1.,smoothstep(.5,.0,d)*f);}'});
    const pts=new THREE.Points(w,out.waterMat);pts.frustumCulled=false;g.add(pts);out.jets=pts}
  rods(rodsLater[0],.011,M.gold,rodsLater[1]);
  return out}
let rodsLater=null;
