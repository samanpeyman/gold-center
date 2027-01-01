const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:160,height:100}});
p.on('pageerror',e=>console.log('PE',e.message));await p.goto('http://localhost:8765/?fx=0',{timeout:60000});await p.waitForFunction(()=>window.ATRIUM,null,{timeout:80000});
const r=await p.evaluate(()=>{const P=APP.PLAN;if(!P.items||!P.jewels)return Object.keys(P);P.jewels[0].updateWorldMatrix(true,false);
 const gs=P.jewels.slice(0,18).map(m=>{let g=m.geometry;return{mat:m.material.name,n:g.attributes.position.count,flat:m.material.flatShading,pos:Array.from(g.attributes.position.array),nor:g.attributes.normal?Array.from(g.attributes.normal.array):null,idx:g.index?Array.from(g.index.array):null}});
 // colours: read them from the far LOD after showing everything
 P.focus({g:true,f1:true},null);const A=P.jewels.slice(36),cols=A.map(m=>Array.from(m.instanceColor.array.slice(0,m.count*3)));
 return{mw:P.jewels[0].matrixWorld.toArray(),gs,items:P.items,cols,cnt:A.map(m=>m.count)}});
fs.writeFileSync('jewels.json',JSON.stringify(r));console.log(Array.isArray(r)?r.join():[r.items.length,r.cnt,r.gs.map(g=>g.mat+':'+g.n),r.mw.map(x=>+x.toFixed(2)),JSON.stringify(r.items.slice(0,3))].join(' | '));await b.close()})()
