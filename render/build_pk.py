import bpy,json,sys,math,numpy as np,time
from mathutils import Matrix,Vector
# pt.py dump out.png w h spp  px pz dx dz eye fov  sunElev sunAz  lamp exposure
a=sys.argv[1:];D=a[0];out=a[1];W,H,S=map(int,a[2:5]);lamp=float(a[5])
T0=time.time();m=json.load(open(D+'/meta.json'));buf=open(D+'/geo.bin','rb').read()
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
G=[];o=0
for g in m['geos']:
    d={}
    for k in('position','normal','uv','color','index'):
        if k in g:
            n,c=g[k];d[k]=np.frombuffer(buf,np.uint32 if k=='index' else np.float32,n*c,o).reshape(n,c) if c>1 else np.frombuffer(buf,np.uint32,n,o);o+=n*c*4
    G.append(d)
assert o==len(buf),(o,len(buf))
imgs={}
def img(t,nonc=False):
    k=(t['i'],nonc or t['enc']!=3001)
    if k not in imgs:
        im=bpy.data.images.load(f"{D}/t{t['i']}.png");im=im.copy() if (t['i'],not k[1]) in imgs else im
        im.colorspace_settings.name='Non-Color' if k[1] else 'sRGB';imgs[k]=im
    return imgs[k]
BUMP={'floor':.0,'sofa':.5,'velvet':.5,'bark':1,'chairA':.5,'chairB':.5,'chairC':.5,'trav':.35,'o_square':.3,'o_asph':.5,'o_dstone':.15,'dstone':.15}
def mk(x):
    M=bpy.data.materials.new(x['name'] or 'x');M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links
    P=next(n for n in N if n.type=='BSDF_PRINCIPLED');O=next(n for n in N if n.type=='OUTPUT_MATERIAL');nm=x['name']
    col=list(x.get('color') or [1,1,1])[:3]
    def tx(t,nonc=False):
        uv=N.new('ShaderNodeUVMap');uv.uv_map='uv';mp=N.new('ShaderNodeMapping');r=t['rep'];f=t['off']
        mp.inputs['Scale'].default_value=(r[0],r[1],1);mp.inputs['Location'].default_value=(f[0],f[1],0);mp.inputs['Rotation'].default_value=(0,0,t['rot'])
        I=N.new('ShaderNodeTexImage');I.image=img(t,nonc);I.extension='EXTEND' if t['wrap']==1001 else 'REPEAT'
        L.new(uv.outputs[0],mp.inputs[0]);src=mp.outputs[0]
        if not t['flip']:
            fl=N.new('ShaderNodeMapping');fl.inputs['Scale'].default_value=(1,-1,1);fl.inputs['Location'].default_value=(0,1,0);L.new(src,fl.inputs[0]);src=fl.outputs[0]
        L.new(src,I.inputs[0]);return I
    def mul(a_,b_):
        q=N.new('ShaderNodeMix');q.data_type='RGBA';q.blend_type='MULTIPLY';q.inputs[0].default_value=1
        for s,i in((a_,6),(b_,7)):
            if isinstance(s,(list,tuple)):q.inputs[i].default_value=(*s,1)
            else:L.new(s,q.inputs[i])
        return q.outputs[2]
    c=[min(v,.93) for v in col];I=None
    if x.get('map'):I=tx(x['map']);c=mul(I.outputs[0],c)
    vcol=N.new('ShaderNodeVertexColor');vcol.layer_name='col';c=mul(vcol.outputs[0],c)
    L.new(c,P.inputs['Base Color'])
    r=x.get('rough');r=.5 if r is None else r
    P.inputs['Metallic'].default_value=x.get('metal') or 0
    if nm in('floor','marble','deck','noir','dark','basin','k_top','nblue','lime','gold','o_gold','brz','wood','ash','k_wood'):   # polished things are never evenly polished
        tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.7;n.inputs['Detail'].default_value=8;n.inputs['Roughness'].default_value=.65
        mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=.35;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=r*.55;mr.inputs[4].default_value=r*1.5
        L.new(tc.outputs['Object'],n.inputs['Vector']);L.new(n.outputs[0],mr.inputs[0]);L.new(mr.outputs[0],P.inputs['Roughness'])
    else:P.inputs['Roughness'].default_value=max(r,.03)
    nrm=None
    if nm in BUMP and BUMP[nm]:
        tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=90;n.inputs['Detail'].default_value=4
        b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=BUMP[nm];b.inputs['Distance'].default_value=.004
        L.new(tc.outputs['Object'],n.inputs['Vector']);L.new(n.outputs[0],b.inputs['Height']);nrm=b.outputs[0]
    elif nm not in('water','glass','o_glass','k_clear','leaf','o_leaf','k_item','k_soft'):  # tiny rounded edges that catch light
        b=N.new('ShaderNodeBevel');b.samples=3;b.inputs['Radius'].default_value=.006;nrm=b.outputs[0]
    if nrm:L.new(nrm,P.inputs['Normal'])
    em=[v*(x.get('ei') or 0) for v in(x.get('em') or [0,0,0])]
    warm=nm in('led','o_led','glow','node','twig','sign','esign','k_sign','o_cool','o_plamp','o_sgn','k_shade','d_sign','o_lampf','o_win','o_city')
    if max(em)>0 and warm:
        k={'glow':lamp*2.2,'led':lamp,'o_led':lamp,'o_city':.25}.get(nm,lamp*.5)
        if x.get('emap'):
            e=mul(tx(x['emap']).outputs[0],[min(v,4) for v in em]);L.new(e,P.inputs['Emission Color'])
        else:P.inputs['Emission Color'].default_value=(*em,1)
        P.inputs['Emission Strength'].default_value=k
    if nm in('glass','o_glass','k_clear','d_glass') or x['type']=='ShaderMaterial':
        t=N.new('ShaderNodeBsdfTransparent');g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.0;f=N.new('ShaderNodeFresnel');f.inputs[0].default_value=1.5;mx=N.new('ShaderNodeMixShader')
        t.inputs[0].default_value=(.95,.97,.96,1);L.new(f.outputs[0],mx.inputs[0]);L.new(t.outputs[0],mx.inputs[1]);L.new(g.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],O.inputs[0])
    elif nm=='water':
        P.inputs['Base Color'].default_value=(.02,.16,.2,1);
        tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=5;n.inputs['Detail'].default_value=5;b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.55;b.inputs['Distance'].default_value=.05
        for l in list(P.inputs['Base Color'].links):M.node_tree.links.remove(l)
        L.new(tc.outputs['Object'],n.inputs['Vector']);L.new(n.outputs[0],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal']);P.inputs['Roughness'].default_value=.02
    elif I and x.get('tr'):
        L.new(I.outputs[1],P.inputs['Alpha'])
    if nm in('leaf','o_leaf','gleaf0'):
        t=N.new('ShaderNodeBsdfTranslucent');L.new(c,t.inputs[0]);mx=N.new('ShaderNodeMixShader');mx.inputs[0].default_value=.3;L.new(P.outputs[0],mx.inputs[1]);L.new(t.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],O.inputs[0])
    return M
mats={}
def mat(i):
    if i not in mats:mats[i]=mk(m['mats'][i])
    return mats[i]
Y=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
mesh={};tri=0
def build(ob,tag,cc=None):
    global tri
    key=(ob['g'],tuple(ob['m']),tuple(ob['dr']),tag)
    if key in mesh:return mesh[key]
    g=G[ob['g']];p=g['position'];ix=g['index'] if 'index' in g else np.arange(len(p),dtype=np.uint32)
    s,n=ob['dr'];ix=ix[s:] if n<0 else ix[s:s+n];ix=ix[:len(ix)//3*3].astype(np.int32);nt=len(ix)//3
    mi=np.zeros(nt,np.int32);sl=ob['m']
    if len(sl)>1:
        for q,c,k in ob['groups']:mi[max(0,(q-s)//3):max(0,(q-s+c)//3)]=k
    me=bpy.data.meshes.new('m');me.vertices.add(len(p));me.vertices.foreach_set('co',p.ravel());me.loops.add(nt*3);me.loops.foreach_set('vertex_index',ix)
    me.polygons.add(nt);me.polygons.foreach_set('loop_start',np.arange(0,nt*3,3,dtype=np.int32));me.polygons.foreach_set('material_index',mi)
    if 'uv' in g:
        u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',g['uv'][ix][:,:2].ravel())
    ca=me.color_attributes.new(name='col',type='FLOAT_COLOR',domain='CORNER');v=np.ones((nt*3,4),np.float32)
    if 'color' in g and any(m['mats'][k].get('vc') for k in sl):v[:,:3]=g['color'][ix][:,:3]
    if cc is not None:v[:,:3]*=np.array(cc,np.float32)
    ca.data.foreach_set('color',v.ravel());me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth',np.ones(nt,bool))
    if 'normal' in g:
        nn=g['normal'];l=np.linalg.norm(nn,axis=1,keepdims=True);nn=nn/np.maximum(l,1e-6);me.normals_split_custom_set(nn[ix].tolist())
    for k in sl:me.materials.append(mat(k))
    tri+=nt;mesh[key]=me;return me
col=sc.collection
def M4(v):return Matrix([v[i::4] for i in range(4)])
skip=0
for ob in m['objs']:
    ns=[m['mats'][k] for k in ob['m']]
    if ns[0]['type']=='ShaderMaterial' and ns[0]['name']!='skyglass':skip+=1;continue     # glow cards and live jets
    if 'sky' in ob['n'].lower():continue
    mw=Y@M4(ob['mw'])
    if ob['inst'] is not None:
        for i in range(len(ob['inst'])//16):
            c=ob['ic'][i*3:i*3+3] if ob['ic'] else None;c=tuple(round(q*16)/16 for q in c) if c else None
            q=bpy.data.objects.new('i',build(ob,c,c));q.matrix_world=mw@M4(ob['inst'][i*16:i*16+16]);col.objects.link(q)
    else:
        q=bpy.data.objects.new(ob['n'] or 'o',build(ob,None));q.matrix_world=mw;col.objects.link(q)
# fountain jets: real water, broken into a rope of drops
jets=[(0,0,5.3)]
for n,r,off,h in((8,.24,.5,(5,4.1)),(12,.46,0,(4.7,2.3,3.6)),(18,.68,.5,(1.5,3,1)),(26,.84,0,(.75,1.1))):
    for k in range(n):
        t=math.tau*(k+off)/n;jets.append((3.35*r*math.cos(t),6.5*r*math.sin(t),h[k%len(h)]))
wm=bpy.data.materials.new('jet');wm.use_nodes=True;P=next(n for n in wm.node_tree.nodes if n.type=='BSDF_PRINCIPLED');P.inputs['Transmission Weight'].default_value=.55;P.inputs['Roughness'].default_value=.12;P.inputs['IOR'].default_value=1.33;P.inputs['Base Color'].default_value=(.95,.98,1,1)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1);ico=bpy.context.object
iv=np.array([v.co[:] for v in ico.data.vertices],np.float32);it=np.array([p.vertices[:] for p in ico.data.polygons],np.int32);bpy.data.objects.remove(ico)
rng=np.random.default_rng(3);VV=[];TT=[];nv=0
for x,z,h in jets[:1]:
    for i in range(int(900*h)+260):
        v=math.sqrt(19.6*h)*(.86+.14*rng.random());t=rng.random()*v/4.9;y=v*t-4.9*t*t;sp=.10*math.sqrt(rng.random());an=rng.random()*6.28;up=t<v/9.8
        s=.0022+.0055*rng.random()**2;e=max(1,min(9,abs(v-9.8*t)*1.1));sp*=.75
        VV.append(iv*np.array([s,s,s*e],np.float32)+np.array([x-.95+sp*t*math.cos(an),-(3.81+z)+sp*t*math.sin(an),.5+y],np.float32));TT.append(it+nv);nv+=len(iv)
VV=np.concatenate(VV);TT=np.concatenate(TT);dm=bpy.data.meshes.new('drops');dm.from_pydata(VV.tolist(),[],TT.tolist());dm.polygons.foreach_set('use_smooth',[True]*len(dm.polygons));dm.materials.append(wm);col.objects.link(bpy.data.objects.new('drops',dm))
bpy.ops.file.pack_all() if 0 else None
bpy.ops.wm.save_as_mainfile(filepath=out,compress=False);print('built',round(time.time()-T0),'tris',tri,'objs',len(bpy.data.objects))
