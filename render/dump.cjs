// dump.cjs mode outdir : write every visible mesh of a mode + materials + textures
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [,,mode,out]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:160,height:100}});
p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:8765/?fx=0',{timeout:100000});await p.waitForFunction(()=>window.DETAIL&&window.ATRIUM,null,{timeout:100000});await p.waitForTimeout(7000);
await p.evaluate(m=>{document.querySelector(m[0]==='b'?'#'+m:`#bar [data-m="${m}"]`).click()},mode);await p.waitForTimeout(6000);
const meta=await p.evaluate(()=>{const G=window.__g=[],gi=new Map(),mats=[],mi=new Map(),tex=window.__t=[],ti=new Map(),objs=[];
 const addT=t=>{if(!t||!t.image)return null;if(!ti.has(t)){ti.set(t,tex.length);tex.push(t)}return{i:ti.get(t),enc:t.encoding,rep:t.repeat.toArray(),off:t.offset.toArray(),rot:t.rotation,wrap:t.wrapS,flip:t.flipY}};
 const addM=m=>{if(!mi.has(m)){mi.set(m,mats.length);mats.push({name:m.name,type:m.type,color:m.color&&m.color.toArray(),rough:m.roughness,metal:m.metalness,em:m.emissive&&m.emissive.toArray(),ei:m.emissiveIntensity,op:m.opacity,tr:m.transparent,at:m.alphaTest,side:m.side,vc:!!m.vertexColors,map:addT(m.map),nm:addT(m.normalMap),ns:m.normalScale&&m.normalScale.toArray(),emap:addT(m.emissiveMap),amap:addT(m.alphaMap),lm:!!m.lightMap,env:m.envMapIntensity,trans:m.transmission,cc:m.clearcoat})}return mi.get(m)};
 APP.scene.updateMatrixWorld(true);
 const w=o=>{if(!o.visible)return;if(o.isMesh&&o.geometry&&o.geometry.attributes.position){const g=o.geometry;if(!gi.has(g)){gi.set(g,G.length);G.push(g)}
   const ms=[].concat(o.material).map(addM);let inst=null,ic=null;if(o.isInstancedMesh){inst=Array.from(o.instanceMatrix.array.slice(0,o.count*16));ic=o.instanceColor?Array.from(o.instanceColor.array.slice(0,o.count*3)):null}
   let pa=[],q=o.parent;while(q){pa.push(q.name);q=q.parent}
   objs.push({n:o.name,path:pa.filter(Boolean).slice(0,3).join('<'),g:gi.get(g),m:ms,groups:g.groups.map(x=>[x.start,x.count,x.materialIndex]),dr:[g.drawRange.start,isFinite(g.drawRange.count)?g.drawRange.count:-1],mw:o.matrixWorld.toArray(),inst,ic})}
  o.children.forEach(w)};w(APP.scene);
 const c=T3.camera;const gm=G.map(g=>{const a=g.attributes;return Object.fromEntries(['position','normal','uv','color'].filter(k=>a[k]).map(k=>[k,[a[k].count,a[k].itemSize]]).concat(g.index?[['index',[g.index.count,1]]]:[]))});
 return{objs,mats,geos:gm,ntex:tex.length,tsz:tex.map(t=>[t.image.width,t.image.height]),cam:{p:c.position.toArray(),q:c.quaternion.toArray(),fov:c.fov}}});
// geometry in chunks
const fd=fs.openSync(out+'/geo.bin','w');let off=0;const order=['position','normal','uv','color','index'];
for(let i=0;i<meta.geos.length;){const r=await p.evaluate(i=>{const order=['position','normal','uv','color'];const parts=[];let n=0,k=i;for(;k<__g.length&&n<2e7;k++){const g=__g[k];for(const nm of order){const a=g.attributes[nm];if(!a)continue;let f;if(a.array instanceof Float32Array&&!a.isInterleavedBufferAttribute)f=a.array;else{f=new Float32Array(a.count*a.itemSize);const G=['getX','getY','getZ','getW'];for(let v=0;v<a.count;v++)for(let c=0;c<a.itemSize;c++){f[v*a.itemSize+c]=a[G[c]](v)*(a.normalized&&!a.isInterleavedBufferAttribute?1/({Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535}[a.array.constructor.name]||1):1)}}parts.push(new Uint8Array(f.buffer,f.byteOffset,a.count*a.itemSize*4));n+=parts[parts.length-1].length}
  if(g.index){const u=new Uint32Array(g.index.array);parts.push(new Uint8Array(u.buffer));n+=u.byteLength}}
  const all=new Uint8Array(n);let o=0;for(const q of parts){all.set(q,o);o+=q.length}let s='';for(let j=0;j<n;j+=32768)s+=String.fromCharCode.apply(null,all.subarray(j,j+32768));return[k,btoa(s)]},i);
 const buf=Buffer.from(r[1],'base64');fs.writeSync(fd,buf);off+=buf.length;i=r[0]}
fs.closeSync(fd);
for(let i=0;i<meta.ntex;i++){const s=await p.evaluate(i=>{const t=__t[i],m=t.image;try{const c=document.createElement('canvas');c.width=m.width;c.height=m.height;const x=c.getContext('2d');if(m.data){const d=x.createImageData(m.width,m.height);const k=m.data.length/(m.width*m.height);for(let j=0;j<m.width*m.height;j++)for(let q=0;q<4;q++)d.data[j*4+q]=q<k?m.data[j*k+q]:255;x.putImageData(d,0,0)}else x.drawImage(m,0,0);return c.toDataURL('image/png').split(',')[1]}catch(e){return'!'+e.message}},i);
 if(s[0]==='!')console.log('tex',i,s);else fs.writeFileSync(`${out}/t${i}.png`,Buffer.from(s,'base64'))}
fs.writeFileSync(out+'/meta.json',JSON.stringify(meta));console.log(mode,'objs',meta.objs.length,'mats',meta.mats.length,'geos',meta.geos.length,'tex',meta.ntex,'MB',(off/1e6).toFixed(0));
await b.close()})();
