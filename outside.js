// Parking (sheet F0-1), roof (sheet F0-6) and everything seen from the street.
// Stalls, columns, roof units and the building outline come from the drawings; finishes, planting,
// furniture, the square and the street scenery are design. None of this uses the baked light maps.
import * as THREE from 'three';
import {Bag,GL,RISE,H,ESC,inside} from './plan3d.js';
export const PKY=-3.9,RZ=10.4;              // parking floor, roof deck
const TAU=Math.PI*2,WH=2.9,UH=3.3;
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const mid=P=>{let A=0,x=0,y=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length],k=p[0]*q[1]-q[0]*p[1];A+=k;x+=(p[0]+q[0])*k;y+=(p[1]+q[1])*k});return[x/A/3,y/A/3]};
const ccw=P=>{let A=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1]});return A<0?[...P].reverse():P};
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];

export function buildOutside(S,PM,tex,fa){
  const mats=[],std=(name,c,r,me=0,o={})=>{const m=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:me,...o});m.name=name;m.color.convertSRGBToLinear();m.emissive.convertSRGBToLinear();mats.push(m);return m};
  const M={wall:std('o_wall',0xd9d4cb,.8),cap:std('o_cap',0x2b2520,.7),con:std('o_con',0xb9b4aa,.8),yel:std('o_yel',0xe9b23c,.6),blk:std('o_blk',0x1c1b1a,.6),line:std('o_line',0xf4f1ea,.6,0,{emissive:0xf4f1ea,emissiveIntensity:.25,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
    dstone:std('o_dstone',0x3a332d,.42,.1),brass:std('o_brass',0x4a3524,.38,.7),gold:std('o_gold',0xf2c26e,.22,1),steel:std('o_steel',0xb9bdc1,.3,1),cream:std('o_cream',0xeadfce,.7),wood:std('o_wood',0xffffff,.55,0,{map:tex.wood}),noir:std('o_noir',0xffffff,.3,0,{map:tex.noir}),
    led:std('o_led',0,1,0,{emissive:0xffd9a0,emissiveIntensity:3}),cool:std('o_cool',0,1,0,{emissive:0xeaf1ff,emissiveIntensity:2.2}),glass:std('o_glass',0x6f8088,.04,.1,{transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide}),
    carGlass:std('o_cglass',0x11161b,.08,.4),tire:std('o_tire',0x131313,.8),lampF:std('o_lampf',0xffffff,.2,.2,{emissive:0xfff2d8,emissiveIntensity:.5}),lampR:std('o_lampr',0x8a1512,.3,0,{emissive:0xff2a1c,emissiveIntensity:.5}),paint:std('o_paint',0xffffff,.28,.35),
    mat:std('o_mat',0xb98a3c,.8),fab:std('o_fab',0xe9dfd0,.85),fabd:std('o_fabd',0x5a4a3c,.85),leaf:std('o_leaf',0xffffff,.6,0,{side:THREE.DoubleSide}),bark:std('o_bark',0x4a3626,.9),soil:std('o_soil',0x2a211a,1),asph:std('o_asph',0x3b3c3f,.75),rub:std('o_rub',0x4a4c50,.85),kerb:std('o_kerb',0x9b968d,.85),plot:std('o_plot',0x35322e,.95)};
  const grp=n=>{const g=new THREE.Group();g.name=n;return g},units=[];
  const inst=(geo,m,A,set,g)=>{const q=new THREE.InstancedMesh(geo,m,A.length),X=new THREE.Object3D();A.forEach((a,i)=>{X.position.set(0,0,0);X.rotation.set(0,0,0);X.scale.setScalar(1);set(X,a,q,i);X.updateMatrix();q.setMatrixAt(i,X.matrix)});q.frustumCulled=false;q.castShadow=!m.transparent;q.receiveShadow=true;g.add(q);return q};
  const V2=P=>P.map(p=>new THREE.Vector2(...p));
  // a flat outline carrying a picture painted at k pixels per metre; the picture also glows a little
  const painted=(P,y,k,name,rough,draw,holes=[])=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;P.forEach(([x,z])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,z);y1=Math.max(y1,z)});
    const cv=document.createElement('canvas');cv.width=Math.round((x1-x0)*k);cv.height=Math.round((y1-y0)*k);const c=cv.getContext('2d'),X=x=>(x-x0)*k,Y=y=>(y1-y)*k;const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
    const paint=()=>{c.globalCompositeOperation='source-over';draw(c,X,Y,k,cv);t.needsUpdate=true};paint();
    const s=new THREE.Shape(V2(P));holes.forEach(h=>s.holes.push(new THREE.Path(V2(h))));const g=new THREE.ShapeGeometry(s),u=g.attributes.uv,p=g.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,(p.getX(i)-x0)/(x1-x0),(p.getY(i)-y0)/(y1-y0));g.rotateX(-Math.PI/2);
    const m=std(name,0xffffff,rough,0,{map:t,emissive:0xffffff,emissiveMap:t}),q=new THREE.Mesh(g,m);q.position.y=y;q.receiveShadow=true;q.userData.paint=paint;q.name=name;return q};
  const pool=(c,x,y,r,col,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);for(let i=0;i<=8;i++){const k=i/8;g.addColorStop(k,`rgba(${col},${(a*(1-k*k)**2).toFixed(4)})`)}c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)};
  const poly=(c,X,Y,P)=>{c.beginPath();P.forEach((p,i)=>c[i?'lineTo':'moveTo'](X(p[0]),Y(p[1])));c.closePath()};
  const repaint=[];

  // ---------------- cars ----------------
  const side=(P,w,b)=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape(V2(P)),{depth:w-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:6,steps:1});g.translate(0,0,-(w-2*b)/2);g.computeVertexNormals();return g};
  const loft=(a,b)=>{const p=[],n=a.length;const tri=(...q)=>q.forEach(v=>p.push(...v));for(let i=0;i<n;i++){const j=(i+1)%n;tri(a[i],b[j],a[j]);tri(a[i],b[i],b[j])}tri(b[0],b[2],b[1]);tri(b[0],b[3],b[2]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g};
  const R4=(x0,x1,y,w)=>[[x0,y,-w],[x1,y,-w],[x1,y,w],[x0,y,w]];
  const carBody=side([[-2.05,.34],[-2.1,.62],[-2.02,.86],[-1.45,.95],[.85,.93],[1.75,.8],[2.08,.62],[2.1,.36],[1.82,.3],[-1.8,.3]],1.8,.1),carCab=loft(R4(-1.72,1.08,.98,.76),R4(-1.08,.22,1.44,.6)),carTop=loft(R4(-1.12,.26,1.43,.62),R4(-.95,.12,1.49,.54));
  const wheel=new THREE.CylinderGeometry(.33,.33,.22,20).rotateX(Math.PI/2),rim=new THREE.CylinderGeometry(.21,.21,.235,12).rotateX(Math.PI/2),lamp=new THREE.BoxGeometry(.06,.12,.36);
  const COL=[0xf2f2ef,0xf2f2ef,0x17191c,0x17191c,0x9a9ea3,0x9a9ea3,0x5c6066,0x7d1f1f,0x1f3557,0xc9bda6];
  const cars=(A,y,g)=>{const at=(X,[x,z,a],dx=0,dz=0,h=0)=>{X.position.set(x+dx*Math.cos(a)+dz*Math.sin(a),y+h,-z-dx*Math.sin(a)+dz*Math.cos(a));X.rotation.y=a},c=new THREE.Color(),cols=A.map(()=>COL[Math.floor(rnd()*COL.length)]);
    for(const geo of[carBody,carTop])inst(geo,M.paint,A,(X,a,q,i)=>{at(X,a);q.setColorAt(i,c.set(cols[i]).convertSRGBToLinear())},g);inst(carCab,M.carGlass,A,(X,a)=>at(X,a),g);
    const W=A.flatMap(a=>[[a,1.35,.82],[a,1.35,-.82],[a,-1.32,.82],[a,-1.32,-.82]]);inst(wheel,M.tire,W,(X,[a,u,v])=>at(X,a,u,v,.33),g);inst(rim,M.steel,W,(X,[a,u,v])=>at(X,a,u,v,.33),g);
    const Lp=s=>A.flatMap(a=>[[a,2.17*s,.62],[a,2.17*s,-.62]]);inst(lamp,M.lampF,Lp(1),(X,[a,u,v])=>at(X,a,u,v,.66),g);inst(lamp,M.lampR,Lp(-1),(X,[a,u,v])=>at(X,a,u,v,.72),g)};

  // ---------------- planting ----------------
  const leaves=[],blob=(x,y,z,r,n,sq=1,s=.16)=>{for(let i=0;i<n;i++){const a=rnd()*TAU,c=rnd()*2-1,q=Math.sqrt(1-c*c),d=r*(.55+.45*Math.cbrt(rnd()));leaves.push([x+Math.cos(a)*q*d,y+Math.sin(a)*q*d,z+c*d*sq,rnd()*TAU,rnd()*2-1,s*(.7+rnd()*.7),rnd(),c])}};
  const leafGeo=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0, 0,.18,-.55, 1,0,0, -1,0,0, 1,0,0, 0,.18,.55],3));g.computeVertexNormals();return g})();
  const plant=g=>{const L=leaves.splice(0),c=new THREE.Color();if(L.length)inst(leafGeo,M.leaf,L,(X,[x,y,z,a,t,s,v,k],q,i)=>{X.position.set(x,z,-y);X.rotation.set(t*.9,a,t*.6);X.scale.setScalar(s);q.setColorAt(i,c.setHSL(.22+.08*v,.34,.09+.09*v+.06*(k+1)).convertSRGBToLinear())},g)};
  const tree=(B,x,y,z,s=1)=>{B.cyl(M.bark,[x,y],.09*s,z,z+2.7*s,8);for(let i=0;i<5;i++){const a=TAU*i/5+rnd();blob(x+Math.cos(a)*.75*s,y+Math.sin(a)*.75*s,z+(3+rnd()*.9)*s,1*s,300,.8,.105*s)}blob(x,y,z+4*s,1.15*s,420,.8,.105*s)};
  const trough=(B,x0,y0,x1,y1,z,m=M.dstone)=>{B.prism(m,rect(x0,y0,x1,y1),z,z+.5);B.flat(M.soil,rect(x0+.05,y0+.05,x1-.05,y1-.05),z+.505);B.prism(M.led,rect(x0-.012,y0-.012,x1+.012,y1+.012),z+.03,z+.05);const w=x1-x0,d=y1-y0,n=Math.round(Math.max(w,d)/.42);for(let i=0;i<n;i++){const k=(i+.5)/n;blob(w>d?x0+w*k:x0+w/2,w>d?y0+d/2:y0+d*k,z+.7,.32,70,.8,.075)}};

  // ---------------- stairs and lifts, the same shafts on both levels ----------------
  const shaft=(B,z0,h,top)=>{for(const P of[...S.lift.map(([a,b])=>rect(a[0],b[1],b[0],a[1])),...S.lift2]){const Q=ccw(P),c=mid(Q),o=Q.map(p=>[p[0]+(p[0]-c[0])*.16,p[1]+(p[1]-c[1])*.16]);o.forEach((a,i)=>B.seg(M.con,a,o[(i+1)%4],.12,z0,z0+h));B.prism(M.steel,Q,z0,z0+(top?h:2.25));if(top)B.prism(M.cap,o,z0+h,z0+h+.12,{bottom:true});else o.forEach((a,i)=>B.seg(M.cap,a,o[(i+1)%4],.125,z0+h,z0+h+.004))}
    for(const P of S.stair){const Q=ccw(P),c=mid(Q),L=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],e=Q.map((p,i)=>Math.hypot(Q[(i+1)%4][0]-p[0],Q[(i+1)%4][1]-p[1])),r=e[0]>e[1]?Q:[Q[1],Q[2],Q[3],Q[0]];
      if(top){Q.forEach((a,i)=>B.seg(M.dstone,a,Q[(i+1)%4],.14,z0,z0+h));B.prism(M.cap,Q.map(p=>[p[0]+(p[0]-c[0])*.06,p[1]+(p[1]-c[1])*.06]),z0+h,z0+h+.14,{bottom:true});continue}
      for(const i of[0,1,2])B.seg(M.con,r[(i+2)%4],r[(i+3)%4],.14,z0,z0+h);const n=9;for(let f=0;f<2;f++)for(let i=0;i<n;i++){const a=.05+.7*i/n,b=.05+.7*(i+1)/n,v0=f?.54:.04,v1=f?.96:.46,pt=(u,v)=>L(L(r[0],r[1],u),L(r[3],r[2],u),v),t=z0+(f?1.55+(n-i)*.155:(i+1)*.155);B.prism(M.cream,[pt(a,v0),pt(b,v0),pt(b,v1),pt(a,v1)],f?t-.16:z0,t)}
      const pt=(u,v)=>L(L(r[0],r[1],u),L(r[3],r[2],u),v);B.prism(M.cream,[pt(.75,.04),pt(.98,.04),pt(.98,.96),pt(.75,.96)],z0+1.4,z0+1.55)}};

  // ================ parking ================
  const pk=grp('parking');{const B=new Bag(),P=ccw(S.G.slab),y=PKY,I=[-.4,4.35] /* the lane that faces the drawn vehicle entrance */;
    const st=S.pk.st.map((s,i)=>({x:s[0],y:s[1],w:s[2],d:s[3],n:i+1})),busy=st.map(()=>rnd()<.8),near=(x,z,r)=>st.some(s=>Math.abs(x-s.x)<s.w/2+r&&Math.abs(z-s.y)<s.d/2+r);
    const cars0=[];st.forEach((s,i)=>{if(!busy[i])return;const f=rnd()<.8?1:-1;const hor=s.w>s.d;
      // nose towards the wall or the neighbour, tail to the lane
      const lane=hor?(near(s.x+4.2,s.y,-.3)?-1:1):(near(s.x,s.y+4.2,-.3)?-1:1);cars0.push([s.x+(rnd()-.5)*.12,s.y+(rnd()-.5)*.12,(hor?0:Math.PI/2)+(lane*f>0?Math.PI:0)])});
    const fl=painted(P,y,28,'o_park',.35,(c,X,Y,k,cv)=>{c.fillStyle='#8d8f90';c.fillRect(0,0,cv.width,cv.height);for(const s of st){c.fillStyle='#5f6a70';c.fillRect(X(s.x-s.w/2),Y(s.y+s.d/2),s.w*k,s.d*k)}
      c.globalCompositeOperation='multiply';c.fillStyle='#6d6a66';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='lighter';for(let x=-18;x<22;x+=5)for(let z=-28;z<42;z+=5)if(inside(x,z,P))pool(c,X(x),Y(z),4.4*k,'235,226,208',.36);
      c.globalCompositeOperation='multiply';cars0.forEach(([x,z,a])=>{c.save();c.translate(X(x),Y(z));c.rotate(-a);c.filter=`blur(${.16*k}px)`;c.fillStyle='rgba(12,12,14,.85)';c.fillRect(-2.2*k,-.95*k,4.4*k,1.9*k);c.restore()});c.filter='none';
      P.forEach((a,i)=>{const b=P[(i+1)%P.length];c.strokeStyle='rgba(30,28,26,.35)';for(const w of[1.6,.9,.4]){c.lineWidth=w*k;c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.lineTo(X(b[0]),Y(b[1]));c.stroke()}});
      c.globalCompositeOperation='source-over';c.fillStyle='rgba(248,244,234,.92)';c.textAlign='center';c.textBaseline='middle';c.font=`900 ${.95*k}px V,Tahoma`;st.forEach((s,i)=>{if(!busy[i]){c.save();c.translate(X(s.x),Y(s.y));if(s.w>s.d)c.rotate(Math.PI/2*0);c.fillText(fa(s.n),0,0);c.restore()}})});
    repaint.push(fl.userData.paint);pk.add(fl);
    for(const s of st){const a=s.x-s.w/2,b=s.x+s.w/2,c=s.y-s.d/2,d=s.y+s.d/2;for(const[p,q]of s.w>s.d?[[[a,c],[b,c]],[[a,d],[b,d]]]:[[[a,c],[a,d]],[[b,c],[b,d]]])B.seg(M.line,p,q,.09,y+.004,y+.006,0)}
    // driving arrows down the clear lanes
    const arrow=(x,z,a)=>{const r=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)];for(const T of[[[-1,-.09],[.3,-.09],[.3,.09],[-1,.09]],[[.3,-.34],[1.05,0],[.3,.34]]])B.flat(M.line,T.map(p=>r(...p)),y+.008)};
    for(const z of[24,9,-5,-19])arrow(-13,z,-Math.PI/2);for(const[z,s]of[[17,1],[2.2,-1],[-12.4,1]])for(const x of[-5,3])arrow(x,z,s>0?0:Math.PI);arrow(2,35,-Math.PI/2);arrow(2,30.5,-Math.PI/2);arrow(12.2,20,Math.PI/2);arrow(12.2,29,Math.PI/2);
    // walls, open where the drawing marks the vehicle entrance
    const gate=(a,b)=>a[1]>36.5&&b[1]>36.5&&Math.min(a[0],b[0])<I[1]&&Math.max(a[0],b[0])>I[0];const wall=(a,b)=>{B.seg(M.wall,a,b,.24,y,y+WH,-.12);B.seg(M.cap,a,b,.25,y+WH,y+WH+.006,-.12);B.seg(M.gold,a,b,.02,y+1.02,y+1.1,.012);B.seg(M.fabd,a,b,.01,y,y+1.02,.006)};
    let gy=38.8;P.forEach((a,i)=>{const b=P[(i+1)%P.length];if(!gate(a,b))return wall(a,b);const[l,r]=a[0]<b[0]?[a,b]:[b,a],at=x=>[x,l[1]+(r[1]-l[1])*(x-l[0])/(r[0]-l[0])];const s=a[0]<b[0];for(const[p,q]of[[l,at(I[0])],[at(I[1]),r]])if(q[0]-p[0]>.05)s?wall(p,q):wall(q,p);gy=at((I[0]+I[1])/2)[1]});
    {const x0=I[0],x1=I[1],L=9,h=1.5,v=(x,d,z)=>[x,z,-(gy+d)];B.quad(M.asph,v(x0,-.3,y),v(x1,-.3,y),v(x1,L,y+h),v(x0,L,y+h));for(const x of[x0-.2,x1])B.prism(M.wall,rect(x,gy-.1,x+.2,gy+L),y,y+WH);for(const x of[x0-.2,x1])B.prism(M.cap,rect(x-.01,gy-.1,x+.21,gy+L),y+WH,y+WH+.006);for(let k=0;k<3;k++){const d=1.6+k*2.6,z=u=>y+.012+h*u/L,m=(x0+x1)/2;B.tri(M.line,v(m-.55,d+.9,z(d+.9)),v(m,d,z(d)),v(m+.55,d+.9,z(d+.9)))}
      B.prism(M.yel,rect(x0,gy-.55,x0+3.7,gy-.47),y+.95,y+1.05,{bottom:true});for(let k=0;k<4;k++)B.prism(M.blk,rect(x0+.5+k*.9,gy-.556,x0+.9+k*.9,gy-.464),y+.945,y+1.055,{bottom:true});B.prism(M.blk,rect(x0-.02,gy-.68,x0+.24,gy-.34),y,y+1.12)}
    for(const[x,z]of S.pk.cols){const p=rect(x-.25,z-.25,x+.25,z+.25);if(!inside(x,z,P)&&!P.some(q=>Math.hypot(q[0]-x,q[1]-z)<1))continue;B.prism(M.wall,p,y,y+WH);B.prism(M.cap,rect(x-.255,z-.255,x+.255,z+.255),y+WH,y+WH+.006);for(let k=0;k<4;k++)B.prism(k%2?M.blk:M.yel,rect(x-.262,z-.262,x+.262,z+.262),y+.1+k*.22,y+.32+k*.22)}
    for(const s of st)if(s.w>s.d?!near(s.x,s.y,0)||1:1){const hor=s.w>s.d,o=hor?(near(s.x+4.2,s.y,-.3)?1:-1):(near(s.x,s.y+4.2,-.3)?1:-1),c=(hor?s.w:s.d)/2-.42;for(const k of[-.55,.55]){const X=hor?s.x+o*c:s.x+k,Z=hor?s.y+k:s.y+o*c,a=hor?.07:.32,b=hor?.32:.07;B.prism(M.yel,rect(X-a,Z-b,X+a,Z+b),y,y+.1)}}
    shaft(B,y,WH,false);B.into(pk);cars(cars0,y,pk);
    st.forEach(s=>units.push({id:String(s.n),fl:'pk',kind:'جای پارک ',use:busy[s.n-1]?'پارکینگ خودرو':'پارکینگ خودرو (خالی در مدل)',a:Math.round(s.w*s.d*10)/10,p:rect(s.x-s.w/2,s.y-s.d/2,s.x+s.w/2,s.y+s.d/2),c:[s.x,s.y],y:PKY,h:1.7}))}

  // ================ the rest of the façade, from the drawn outline ================
  const skin=grp('skin'),SK=S.skin,Lk=[0];for(let i=1;i<SK.length;i++)Lk.push(Lk[i-1]+Math.hypot(SK[i][0]-SK[i-1][0],SK[i][1]-SK[i-1][1]));const LT=Lk[Lk.length-1];
  const sm=(a,b,v)=>{v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v)},topAt=s=>RISE+6.3+(5.32-6.3)*s+1.0*Math.sin(Math.PI*2.5*s)**2*sm(0,.12,s)*sm(1,.93,s);
  const pt=l=>{l=Math.max(0,Math.min(LT,l));let i=1;while(i<SK.length-1&&Lk[i]<l)i++;const k=(l-Lk[i-1])/(Lk[i]-Lk[i-1]),a=SK[i-1],b=SK[i],A=SK[Math.max(0,i-2)],C=SK[Math.min(SK.length-1,i+1)],h=Math.hypot(C[0]-A[0],C[1]-A[1]);return[[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],[(C[1]-A[1])/h,-(C[0]-A[0])/h]]};
  {const P=[],Q=[],E=[],D=[],T0=[],nv=4,nu=Math.round(LT/1.3),z0=RISE-.38,at=(u,v,d)=>{const s=u/nu,[q,n]=pt(s*LT),f=v/nv,e=d+.55*f*f*f;return[q[0]+n[0]*e,z0+(topAt(s)-z0)*f,-(q[1]+n[1]*e)]};
    for(let s=0;s<2;s++)for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i+s/2,v=j+s/2;if(u>nu||v>nv)continue;const K=[[.5,0],[0,.5],[-.5,0],[0,-.5]],G=[.1,0,.1,1],edge=u===0||u===nu||v===0||v===nv;
      K.forEach(([du,dv],k)=>{const[eu,ev]=K[(k+1)%4],mu=u+(du+eu)/2,mv=v+(dv+ev)/2;if(mu<0||mu>nu||mv<0||mv>nv)return;P.push(at(u,v,edge?.02:.05),at(u+du,v+dv,.2),at(u+eu,v+ev,.2));Q.push([.5,.2],[.5,G[k]],[.5,G[(k+1)%4]]);E.push([at(u+du,v+dv,.2),at(u+eu,v+ev,.2)])});if(v-.5>=0&&u>0&&u<nu)D.push(at(u,v-.5,.235))}
    for(let i=0;i<nu*2;i++){T0.push([at(i/2,nv,.12),at((i+1)/2,nv,.12)]);E.push([at(i/2,0,.1),at((i+1)/2,0,.1)])}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P.flat(),3));G.setAttribute('uv',new THREE.Float32BufferAttribute(Q.flat(),2));G.computeVertexNormals();const F=new THREE.Mesh(G,PM.facade);F.castShadow=F.receiveShadow=true;skin.add(F);
    const bars=(L,w,m)=>{const o=new THREE.Object3D(),b=new THREE.InstancedMesh(new THREE.BoxGeometry(w,w,1),m,L.length);L.forEach(([p,q],i)=>{const a=new THREE.Vector3(...p),z=new THREE.Vector3(...q);o.position.copy(a).add(z).multiplyScalar(.5);o.up.set(0,1,.01);o.lookAt(z);o.scale.set(1,1,a.distanceTo(z)*1.02);o.updateMatrix();b.setMatrixAt(i,o.matrix)});b.frustumCulled=false;skin.add(b)};
    bars(E,.035,PM.brass);bars(T0,.2,PM.gold);bars(T0.map(([a,b])=>[[a[0],a[1]-.13,a[2]],[b[0],b[1]-.13,b[2]]]),.03,PM.led);const dot=new THREE.InstancedMesh(new THREE.SphereGeometry(.035,8,6),PM.led,D.length);D.forEach((p,i)=>dot.setMatrixAt(i,new THREE.Matrix4().makeTranslation(...p)));dot.frustumCulled=false;skin.add(dot);
    {const u1=S.U.units['1'].p,u5=S.U.units['51'].p,mx=(A,i)=>Math.max(...A.map(p=>p[i])),mn=(A,i)=>Math.min(...A.map(p=>p[i]));const j=(X,Y,top,s)=>{const[q,n]=pt(s*LT),B=new Bag(),K=(f,o)=>{const e=.16+.55*f*f*f;return o?[X+e,z0+(top-z0)*f,-Y]:[q[0]+n[0]*e,z0+(topAt(s)-z0)*f,-(q[1]+n[1]*e)]},Z=(f)=>{const a=K(f,0),b=K(f,1);const m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],c=[X-.6,0,-(Y+(s?.6:-.6))],d=Math.hypot(m[0]-c[0],m[2]-c[2]),h=.12+.18*f;return[a,[m[0]+(m[0]-c[0])/d*h,m[1],m[2]+(m[2]-c[2])/d*h],b]};
      for(let i=0;i<8;i++){const a=Z(i/8),b=Z((i+1)/8);for(const k of[0,1]){B.quad(PM.brass,a[k],a[k+1],b[k+1],b[k]);B.quad(PM.brass,a[k+1],a[k],b[k],b[k+1])}}B.into(skin)};j(mx(u1,0)+.16,mn(u1,1)-.16,RISE+5.3,1);j(mx(u5,0)+.16,mx(u5,1)+.16,RISE+6.35,0)}
    // street level: open arcade in front of the western shops, dark stone and lit windows elsewhere
    const B=new Bag(),N=Math.round(LT/.5),W=[];for(let i=0;i<N;i++){const[a,n]=pt(LT*i/N),[b]=pt(LT*(i+1)/N),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],arc=m[0]<-17.4&&m[1]>-19.2&&m[1]<33.4;const o=(p,k)=>[p[0]+n[0]*k,p[1]+n[1]*k];
      B.flat(M.cream,[o(a,-1),o(b,-1),o(b,.3),o(a,.3)],RISE-.4,false);if(arc)B.flat(M.cream,[o(a,-.75),o(b,-.75),o(b,0),o(a,0)],-.012);
      if(arc){B.seg(M.dstone,a,b,.12,GL,-.02,-.05);B.seg(M.led,a,b,.03,-.1,-.06,-.12);if(i%2===0)continue;continue}
      B.seg(M.dstone,a,b,.1,GL,RISE-.38,-.05);B.seg(M.dstone,a,b,.16,GL,GL+.3,-.05);B.seg(M.gold,a,b,.03,3.3,3.34,-.11);B.seg(M.led,a,b,.02,3.285,3.3,-.115)}
    for(let l=1.6;l<LT-1.4;l+=2.75){const[c,n]=pt(l),[p1]=pt(l-1),[p2]=pt(l+1);const dv=Math.abs(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])-2);if(c[0]<-17&&c[1]>-19.6&&c[1]<33.8||dv>.02||c[1]>39.2)continue;W.push([c,n])}
    const win=(()=>{const cv=document.createElement('canvas');cv.width=64;cv.height=160;const c=cv.getContext('2d'),g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,'#fff0d0');g.addColorStop(.25,'#c98b46');g.addColorStop(1,'#4a2c16');c.fillStyle=g;c.fillRect(0,0,64,160);const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;return std('o_win',0x2a1c12,.6,0,{emissive:0xffffff,emissiveMap:t,emissiveIntensity:.9})})();
    const set=(d,h)=>(X,[c,n])=>{X.position.set(c[0]+n[0]*d,h,-(c[1]+n[1]*d));X.rotation.y=Math.atan2(n[0],-n[1])};inst(new THREE.PlaneGeometry(1.7,2.2),win,W,set(.125,1.25),skin);
    {const g1=S.G.units['1'].p,xe=Math.max(...g1.map(p=>p[0]))+.12,ys=Math.min(...g1.map(p=>p[1]))-.14,yb=-16.3,E=[];B.seg(M.dstone,[xe+.05,ys],[xe+.05,yb-.05],.04,GL,RISE-.38);for(let i=0;i<5;i++)E.push([[xe,ys+1.7+i*(yb-1.4-ys-1.9)/4.4],[1,0]]);inst(new THREE.PlaneGeometry(1.9,2.3),win,E,set(.078,1.2),skin)}
    const fr=new THREE.Shape(V2(rect(-.93,-1.18,.93,1.18)));fr.holes.push(new THREE.Path(V2(rect(-.86,-1.11,.86,1.11))));inst(new THREE.ExtrudeGeometry(fr,{depth:.42,bevelEnabled:false}),M.gold,W,set(.1,1.25),skin);inst(new THREE.BoxGeometry(1.7,.55,.36),M.brass,W,set(.3,.42),skin);
    const bust=new THREE.LatheGeometry(V2([[0,0],[.15,0],[.178,.05],[.186,.12],[.168,.19],[.13,.235],[.088,.27],[.074,.31],[.072,.37],[.06,.385],[0,.388]]),18),BU=W.flatMap(([c,n])=>[-.5,0,.5].map(k=>[[c[0]-n[1]*k,c[1]+n[0]*k],n,k]));inst(bust,M.cream,BU,(X,[c,n,k])=>{set(.3,.7+(k?0:.1))(X,[c,n]);X.scale.set(1.1,1.2,.7)},skin);inst(new THREE.TorusGeometry(.125,.014,8,24).rotateX(-.6),M.gold,BU,(X,[c,n,k])=>set(.36,.98+(k?0:.1))(X,[c,n]),skin);
    // glass rail on the arcade's edge
    for(let i=0;i<N;i++){const[a]=pt(LT*i/N),[b]=pt(LT*(i+1)/N),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(!(m[0]<-17.4&&m[1]>-19.2&&m[1]<33.4)||Math.abs(m[1]+11)<1.4)continue;B.seg(M.glass,a,b,.02,0,1,-.12);B.seg(M.gold,a,b,.045,1,1.04,-.12,{bottom:true})}
    // coping between façade and roof deck
    for(let i=0;i<N;i++){const[a,n]=pt(LT*i/N),[b,m]=pt(LT*(i+1)/N),z=RZ+.5,o=(p,q,k)=>[p[0]+q[0]*k,p[1]+q[1]*k],A=o(a,n,-.85),C=o(b,m,-.85);B.flat(M.dstone,[A,C,o(b,m,.34),o(a,n,.34)],z);B.seg(M.dstone,A,C,.06,RZ-.2,z);B.seg(M.led,A,C,.02,RZ+.06,RZ+.085,.045)}
    B.into(skin)}

  // ================ roof ================
  const roof=grp('roof'),lids=grp('lids');roof.add(lids);{const B=new Bag(),C=new Bag(),z=RZ,P=ccw(S.U.slab),U=S.roof.units,oval=k=>{const o=[];for(let i=0;i<64;i++)o.push([(4.5+k)*Math.cos(TAU*i/64),(7.965+k)*Math.sin(TAU*i/64)]);return o};
    const inU=(x,y,r=0)=>Object.values(U).some(u=>inside(x,y,u)||u.some((a,i)=>{const b=u[(i+1)%u.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)<r}));
    const deck=painted(P,z,30,'o_deck',.7,(c,X,Y,k,cv)=>{c.fillStyle='#a79c8d';c.fillRect(0,0,cv.width,cv.height);let q=7;const r=()=>(q=(q*16807)%2147483647)/2147483647;for(let y=-31;y<44;y+=1.2)for(let x=-21.6;x<23;x+=1.2){const v=150+r()*22|0;c.fillStyle=`rgb(${v+10},${v},${v-14})`;c.fillRect(X(x)+1,Y(y+1.2)+1,1.2*k-2,1.2*k-2)}
      // timber terraces beside the restaurants
      for(const T of[rect(-4.6,-29.9,3.68,-13.1),rect(-20.6,16.5,-5.41,29.24)]){c.save();poly(c,X,Y,T);c.clip();for(let x=T[0][0];x<T[1][0];x+=.145){const v=r();c.fillStyle=`rgb(${122+v*34|0},${84+v*24|0},${54+v*16|0})`;c.fillRect(X(x),Y(T[2][1]),.145*k-1,(T[2][1]-T[0][1])*k)}c.restore()}
      c.globalCompositeOperation='multiply';c.fillStyle='#77726e';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='lighter';P.forEach((a,i)=>{const b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=.6;s<l;s+=1.5)pool(c,X(a[0]+(b[0]-a[0])*s/l),Y(a[1]+(b[1]-a[1])*s/l),2*k,'255,196,120',.17)});
      Object.values(U).forEach(u=>u.forEach((a,i)=>{const b=u[(i+1)%u.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=.8;s<l;s+=1.6)pool(c,X(a[0]+(b[0]-a[0])*s/l),Y(a[1]+(b[1]-a[1])*s/l),3*k,'255,205,140',.17)}));oval(.8).forEach(([x,y],i)=>i%2||pool(c,X(x),Y(y),2.6*k,'255,214,150',.18));c.globalCompositeOperation='source-over'},[oval(.12),rect(...ESC.r2)]);roof.add(deck);
    // skylight kerb and glass
    const o=oval(.12),o2=oval(.4);o.forEach((a,i)=>{const j=(i+1)%64;B.prism(M.dstone,[a,o[j],o2[j],o2[i]],z,z+.42);B.seg(M.led,o2[i],o2[j],.02,z+.05,z+.08,-.02);B.seg(M.gold,a,o[j],.06,z+.42,z+.47)});
    {const g=new THREE.SphereGeometry(1,48,14,0,TAU,0,Math.PI/2);g.scale(4.52,1.93,7.99);const q=new THREE.Mesh(g,M.glass);q.position.y=RISE+H+.9;roof.add(q)}
    // gym: running machines and bikes by the glass, racks and benches, a mat area
    const run=[],bike=[],bench=[],mats=[],balls=[];
    const gym=(id,u,x0,y0,x1,y1,ok)=>{if(id==='B-2'){for(let x=x0+1.4;x<x1-1;x+=1.25)if(ok(x,y1-1.5,.55))run.push([x,y1-1.5,-Math.PI/2]);for(let x=x0+1.4;x<x1-1;x+=2.7)if(ok(x,y0+1.5,.8))bench.push([x,y0+1.5]);for(let x=x0+2;x<x1-2;x+=1.4)if(ok(x,y0+4,.5))bike.push([x,y0+4,Math.PI/2]);
        B.prism(M.blk,rect(x0+.35,y0+2.6,x0+.8,y0+5.6),z,z+.95);for(let k=0;k<11;k++)for(const h of[.38,.68,.98])B.cyl(M.steel,[x0+.58,y0+2.8+k*.26],.085,z+h,z+h+.1,8)}
      else{for(let x=x0+1.5;x<x1-1;x+=1.7)for(let y=y0+1.6;y<y1-1.6;y+=2.5)if(ok(x,y,.95))mats.push([x,y]);for(let k=0;k<6;k++)balls.push([x0+.7+k*.75,y0+.55])}};
    const chairs=[],tables=[],round=(x,y,n=4)=>{tables.push([x,y,0]);for(let i=0;i<n;i++){const a=TAU*i/n+Math.PI/4;chairs.push([x+.78*Math.cos(a),y+.78*Math.sin(a),a+Math.PI])}},sofas=[];
    for(const id in U){const u=ccw(U[id]),c=mid(u),food=id==='B-1'||id==='B-4',ins=(k)=>u.map(p=>{const d=Math.hypot(p[0]-c[0],p[1]-c[1]);return[p[0]+(c[0]-p[0])*k/d,p[1]+(c[1]-p[1])*k/d]});units.push({id,fl:'roof',kind:'واحد ',use:food?'فود سنتر':'جیم (باشگاه)',a:S.roof.a[id],p:u,c,y:z,h:UH});
      B.flat(food?M.wood:M.rub,u,z+.02);u.forEach((a,i)=>{const b=u[(i+1)%u.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)return;
        B.seg(M.brass,a,b,.09,z,z+.12);B.seg(M.gold,a,b,.1,z+UH-.08,z+UH);{B.seg(M.glass,a,b,.02,z+.12,z+UH-.08);const n=Math.max(1,Math.round(l/1.5));for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n;B.cyl(M.brass,[x,y],.045,z+.1,z+UH-.08,6)}}
        C.seg(M.led,a,b,.03,z+UH-.06,z+UH-.03,-.06)});
      // flat lid with a gold edge, its underside lit
      const big=u.map(p=>{const d=Math.hypot(p[0]-c[0],p[1]-c[1]);return[p[0]+(p[0]-c[0])*.35/d,p[1]+(p[1]-c[1])*.35/d]});C.prism(M.dstone,big,z+UH+.02,z+UH+.3);C.flat(M.cream,big,z+UH+.015,false);big.forEach((a,i)=>C.seg(M.gold,a,big[(i+1)%big.length],.03,z+UH+.02,z+UH+.1,-.02));
      const x0=Math.min(...u.map(p=>p[0])),x1=Math.max(...u.map(p=>p[0])),y0=Math.min(...u.map(p=>p[1])),y1=Math.max(...u.map(p=>p[1]));const ok=(x,y,r)=>[[r,r],[-r,r],[r,-r],[-r,-r]].every(([a,b])=>inside(x+a,y+b,u));
      for(let x=x0+2;x<x1-3;x+=5)for(let y=y0+2;y<y1-1.5;y+=4)if(ok(x,y,.8))C.prism(M.steel,rect(x-.6,y-.4,x+.6,y+.4),z+UH+.3,z+UH+.95);
      if(food){const kit=id==='B-1'?rect(x0+.15,y0+.15,x1-.15,y0+3.4):null;if(kit){B.prism(M.noir,rect(x0+.3,y0+3.1,x1-1.4,y0+3.7),z,z+1.1);B.prism(M.gold,rect(x0+.25,y0+3.05,x1-1.35,y0+3.75),z+1.1,z+1.14);for(let x=x0+.7;x<x1-1.6;x+=.75)chairs.push([x,y0+4.2,Math.PI/2*3]);B.prism(M.steel,rect(x0+.3,y0+.3,x1-.3,y0+1),z,z+.9)}else{B.prism(M.noir,rect(-9.6,35.2,-5.9,35.8),z,z+1.1);B.prism(M.gold,rect(-9.65,35.15,-5.85,35.85),z+1.1,z+1.14);B.prism(M.steel,rect(-9.4,36.8,-5.9,37.4),z,z+.9)}
        for(let x=x0+1.35;x<x1-1;x+=2.25)for(let y=(kit?y0+5.6:y0+1.4);y<(kit?y1-1:34.4);y+=2.25)if(ok(x,y,1))round(x,y)}
      else gym(id,u,x0,y0,x1,y1,ok)}
    // terraces
    for(let x=-3.2;x<3;x+=2.6)for(let y=-27.6;y<-14;y+=2.7)round(x,y);for(let x=-18;x<-6;x+=2.8)for(let y=19;y<28.5;y+=2.8)round(x,y);
    for(const[a,b,c,d]of[[-4.75,-29.2,-4.2,-24.6],[-4.75,-22.8,-4.2,-18.2],[-4.75,-16.8,-4.2,-13.1],[-19.6,15.9,-14.6,16.45],[-12.6,15.9,-7.6,16.45],[-2.6,28.2,2.4,28.75],[4,28.2,6,28.75],[8.2,9.2,8.75,14.2],[-19.9,-4,-19.35,1.5],[-19.9,3,-19.35,8.5]])trough(B,a,b,c,d,z);
    for(const[x,y]of[[-15,6],[-15,-2],[-13,-10],[11,15],[2,18.5],[-1.5,23.5],[14.5,17.5]]){B.cyl(M.dstone,[x,y],.75,z,z+.55,24);B.cyl(M.soil,[x,y],.68,z+.55,z+.56,24);B.cyl(M.led,[x,y],.765,z+.02,z+.05,24);tree(B,x,y,z+.5,.72)}
    for(const[x,y,a]of[[-11,3,0],[-11,-5,0],[6.5,16,Math.PI/2],[1.8,14,-Math.PI/2]])sofas.push([x,y,a]);
    shaft(B,z,2.9,true);
    // glass pavilion over the head of the escalator, open to the south
    {const r=ESC.r2,q=[[r[2]+.12,r[1]-1.9],[r[2]+.12,r[3]+.12],[r[0]-.12,r[3]+.12],[r[0]-.12,r[1]-1.9]],h=2.95;for(let i=0;i<3;i++){const a=q[i],b=q[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/1.4);B.seg(M.dstone,a,b,.12,z,z+.14);B.seg(M.glass,a,b,.02,z+.14,z+h);for(let k=0;k<=n;k++)B.cyl(M.brass,[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],.045,z,z+h,8)}
      const o=rect(q[2][0]-.3,q[0][1]-.45,q[0][0]+.3,q[1][1]+.3);C.prism(M.dstone,o,z+h,z+h+.24,{bottom:true});C.flat(M.cream,rect(q[2][0],q[0][1]-.2,q[0][0],q[1][1]),z+h-.005,false);q.slice(0,3).forEach((a,i)=>{B.seg(M.gold,a,q[i+1],.1,z+h-.08,z+h);C.seg(M.led,a,q[i+1],.03,z+h-.03,z+h-.01,.08)})}
    inst(new THREE.CylinderGeometry(.45,.45,.04,28),M.noir,tables,(X,[x,y])=>X.position.set(x,z+.74,-y),roof);inst(new THREE.CylinderGeometry(.04,.22,.72,16),M.gold,tables,(X,[x,y])=>X.position.set(x,z+.38,-y),roof);
    const seat=new THREE.CylinderGeometry(.23,.2,.1,18),back=new THREE.CylinderGeometry(.25,.23,.36,16,1,true,Math.PI/2-1,2);M.fab.side=THREE.DoubleSide;const cs=(h)=>(X,[x,y,a])=>{X.position.set(x,z+h,-y);X.rotation.y=a+Math.PI};inst(seat,M.fab,chairs,cs(.46),roof);inst(back,M.fab,chairs,cs(.68),roof);inst(new THREE.CylinderGeometry(.03,.19,.42,10),M.brass,chairs,cs(.22),roof);
    {const at=(A,dx,dy,h,rx=0)=>(X,[x,y,a=0])=>{X.position.set(x+dx*Math.cos(a)-dy*Math.sin(a),z+h,-(y+dx*Math.sin(a)+dy*Math.cos(a)));X.rotation.set(0,a,rx,'YXZ')},G=(w,h,d)=>new THREE.BoxGeometry(w,h,d),I=(q,m,A,...p)=>A.length&&inst(q,m,A,at(A,...p),roof);
      I(G(1.75,.16,.78),M.steel,run,0,0,.1);I(G(1.6,.02,.52),M.blk,run,0,0,.19);I(G(.07,1.2,.07),M.blk,run,.72,.36,.75);I(G(.07,1.2,.07),M.blk,run,.72,-.36,.75);I(G(.12,.34,.8),M.blk,run,.72,0,1.35,.3);I(G(.02,.24,.5),M.cool,run,.655,0,1.37,.3);
      I(new THREE.CylinderGeometry(.27,.27,.09,24).rotateX(Math.PI/2),M.blk,bike,.42,0,.38);I(G(1.05,.07,.1),M.steel,bike,0,0,.12);I(G(.08,.75,.08),M.steel,bike,-.2,0,.5);I(G(.28,.08,.2),M.blk,bike,-.22,0,.9);I(G(.08,.95,.08),M.steel,bike,.42,0,.6);I(G(.12,.06,.5),M.blk,bike,.36,0,1.08);
      I(G(.36,.1,1.25),M.blk,bench,0,0,.45);I(G(.1,.42,1),M.steel,bench,0,0,.21);for(const s of[-.55,.55])I(G(.07,1.5,.07),M.steel,bench,s,.5,.75);I(new THREE.CylinderGeometry(.018,.018,2,8).rotateZ(Math.PI/2),M.steel,bench,0,.46,1.12);for(const s of[-.82,-.76,.76,.82])I(new THREE.CylinderGeometry(.21,.21,.04,24).rotateZ(Math.PI/2),M.blk,bench,s,.46,1.12);
      I(G(.68,.02,1.8),M.mat,mats,0,0,.035);I(new THREE.SphereGeometry(.31,24,16),M.mat,balls,0,0,.33)}
    const sf=(dx,h)=>(X,[x,y,a])=>{X.position.set(x+dx*Math.cos(a),z+h,-(y+dx*Math.sin(a)));X.rotation.y=a};inst(new THREE.BoxGeometry(.8,.36,2),M.fab,sofas,sf(0,.26),roof);inst(new THREE.BoxGeometry(.2,.72,2),M.fab,sofas,sf(-.42,.42),roof);inst(new THREE.CylinderGeometry(.4,.4,.35,24),M.noir,sofas,sf(1.25,.2),roof);
    // cover over the canopy bulge and the glazed corner
    {const A=[];for(let y=-30;y<=-11.6;y+=.4){const b=y<-13.6?2.35*sm(-20.5,-15,y):2.35*Math.sqrt(Math.max(0,1-((y+13.6)/2.05)**2));A.push([10.71+b+.3,y])}B.flat(M.dstone,[[10.4,-30],...A,[10.4,-11.55]],z+.45);B.seg(M.dstone,[10.4,-30],[10.4,-11.55],.06,z-.1,z+.45);B.seg(M.led,[10.4,-30],[10.4,-11.55],.02,z+.06,z+.085,.045);B.seg(M.dstone,[10.4,-11.55],[10.1,2.5],.2,z-.4,z+.45)}
    plant(roof);B.into(roof);C.into(lids)}

  // ================ square, street and neighbours ================
  const site=grp('surroundings');{const B=new Bag(),g=GL-.01,R=(x,o)=>[x,-46+.395*(x+1)+o*1.075] /* a line parallel to Shariati Street, o metres north of its kerb */;
    const near=[],SL2=S.skin.concat([[10.7,-13]]),out=(x,y)=>!inside(x,y,S.U.slab);
    const sq=painted(rect(-62,-52,66,62),g,15,'o_square',.85,(c,X,Y,k,cv)=>{c.fillStyle='#4a453f';c.fillRect(0,0,cv.width,cv.height);let q=3;const r=()=>(q=(q*16807)%2147483647)/2147483647;for(let y=-52;y<62;y+=1.6)for(let x=-62;x<66;x+=1.6){const v=70+r()*14|0;c.fillStyle=`rgb(${v+6},${v},${v-7})`;c.fillRect(X(x)+.5,Y(y+1.6)+.5,1.6*k-1,1.6*k-1)}
      c.globalCompositeOperation='multiply';c.fillStyle='#8f8a86';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='lighter';for(let l=0;l<LT;l+=1.4){const[a,n]=pt(l);pool(c,X(a[0]+n[0]*.8),Y(a[1]+n[1]*.8),3.4*k,'255,176,92',.12)}for(let y=-29;y<-12;y+=1.4)pool(c,X(11.6),Y(y),3.6*k,'255,176,92',.13);pool(c,X(14.5),Y(-14.6),8*k,'255,196,120',.5);pool(c,X(11.8),Y(-4),6*k,'255,214,160',.3);for(let x=-14;x<40;x+=9){const p=R(x,3.2);pool(c,X(p[0]),Y(p[1]),7*k,'255,206,140',.22)}c.globalCompositeOperation='source-over'});site.add(sq);
    const strip=(o0,o1,m,z,dx=230)=>B.flat(m,[R(-dx,o0),R(dx,o0),R(dx,o1),R(-dx,o1)],z);
    {const far=new THREE.Mesh(new THREE.CircleGeometry(420,48).rotateX(-Math.PI/2),M.plot);far.position.y=g-.05;far.receiveShadow=true;site.add(far)}
    B.prism(M.asph,[R(-230,-9.9),R(230,-9.9),R(230,0),R(-230,0)],g-.02,g+.012);B.prism(M.kerb,[R(-230,0),R(230,0),R(230,.25),R(-230,.25)],g,g+.13);B.prism(M.kerb,[R(-230,-14.5),R(230,-14.5),R(230,-9.9),R(-230,-9.9)],g,g+.13);
    for(let x=-200;x<200;x+=5)B.flat(M.line,[R(x,-5.02),R(x+2.4,-5.02),R(x+2.4,-4.88),R(x,-4.88)],g+.02);
    // the drawn neighbouring plots, shown as low plinths so they do not hide the building
    const NB=[[[14.65,-34.6],[13.9,-13.1],[25.4,-14.4],[25.9,-10],[60,-7],[60,-17.8]],[[-30,-12.9],[-22.3,-32.4],[-27,-46],[-60,-59],[-60,-10]],[[-29.3,30],[-28,18.5],[-27.8,-10.6],[-30,-12.4],[-60,-10],[-60,28]]];
    NB.shift().forEach((a,i,P)=>B.seg(M.kerb,a,P[(i+1)%P.length],.05,g,g+.006)) /* the plot facing the entrance: outline only, level with the square */;
    for(const P of NB){B.prism(M.plot,P,g,g+.28);P.forEach((a,i)=>B.seg(M.kerb,a,P[(i+1)%P.length],.12,g+.28,g+.34,.06))}
    // the square between building and street: planting and benches leave the way to the door clear
    trough(B,-9.5,-33.4,-3.5,-32.4,g);trough(B,-1.5,-33.4,4.5,-32.4,g);trough(B,-7,-38.6,-6,-34.8,g);for(const[x,y,s]of[[-12.2,-33.5,1.25],[-7.6,-41.4,1.25],[-.4,-38.5,1.2],[3.4,-36.6,1.1]]){B.cyl(M.dstone,[x,y],1,g,g+.45,28);B.cyl(M.led,[x,y],1.015,g+.03,g+.06,28);B.cyl(M.soil,[x,y],.92,g+.45,g+.46,28);tree(B,x,y,g+.4,s)}
    for(let x=-60;x<80;x+=11)if(x<-16||x>62)tree(B,...R(x,2.1),g,1.2);for(let x=-90;x<110;x+=10)tree(B,...R(x,-12.2),g,1.15);plant(site);
    for(let x=-66;x<90;x+=18){if(x>10&&x<50)continue;const p=R(x,.9),q=R(x-.4,-1.4);B.cyl(M.brass,p,.07,g,g+6.4,10);B.seg(M.brass,p,q,.07,g+6.34,g+6.42);B.seg(M.led,q,[(p[0]+q[0]*3)/4,(p[1]+q[1]*3)/4],.2,g+6.3,g+6.34,0,{bottom:true})}
    // quiet city blocks around, windows partly lit
    const wt=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,512,512);for(let i=0;i<8;i++)for(let j=0;j<8;j++){const v=rnd();c.fillStyle=v<.42?`rgba(255,${190+v*80|0},${120+v*90|0},${.35+v})`:'rgba(60,70,90,.35)';c.fillRect(i*64+16,j*64+14,32,34)}const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t})(),bm=std('o_city',0x4a4642,.9,0,{emissive:0xffffff,emissiveMap:wt,emissiveIntensity:.55});
    const blk=(x,y,w,d,h,a)=>{const G=new THREE.BoxGeometry(w,h,d),u=G.attributes.uv,n=G.attributes.normal;for(let i=0;i<u.count;i++){if(Math.abs(n.getY(i))>.5)u.setXY(i,.02,.02);else u.setXY(i,u.getX(i)*Math.round((Math.abs(n.getX(i))>.5?d:w)/2.6)/8,u.getY(i)*Math.round(h/3.2)/8)}const m=new THREE.Mesh(G,bm);m.position.set(x,g+h/2,-y);m.rotation.y=a;m.castShadow=m.receiveShadow=true;site.add(m)};
    const A=Math.atan(.395);for(let x=-96;x<120;x+=15+rnd()*3){const p=R(x,-22-rnd()*2);blk(p[0],p[1],13,11,7+Math.floor(rnd()*4)*3.2,A)}for(let i=0;i<9;i++)blk(-72-rnd()*22,-44+i*15,13,12,7+Math.floor(rnd()*3)*3.2,.05);for(let i=0;i<11;i++)blk(-60+i*15,62+rnd()*14,12,12,7+Math.floor(rnd()*4)*3.2,-.12);for(let i=0;i<5;i++)blk(74+rnd()*16,6+i*15,13,12,7+Math.floor(rnd()*3)*3.2,.03);
    const T=[];for(let i=0;i<9;i++){const x=-58+i*15+rnd()*6,s=i%2;T.push([...R(x,s?-2.5:-7.4),A+(s?0:Math.PI)])}cars(T,g+.012,site);B.into(site)}

  // brightness of everything that glows, by day and by night
  const setNight=(v,m)=>{mats.forEach(q=>{q.envMapIntensity=v?.45:.8});const e=(n,k)=>mats.filter(q=>q.name===n).forEach(q=>q.emissiveIntensity=k);e('o_park',v?.62:.4);e('o_deck',v?.5:0);e('o_square',v?.55:0);e('o_city',v?.55:.04);e('o_win',v?.9:.5);e('o_led',v?3:1.6);e('o_lampf',v?.8:.15);e('o_lampr',v?.8:.1);M.glass.opacity=v?.16:.24};
  return{pk,roof,lids,skin,site,units,mats,square:site.children[0].material,setNight,repaint:()=>repaint.forEach(f=>f()),slabs:{pk:S.G.slab,roof:S.U.slab}}}
