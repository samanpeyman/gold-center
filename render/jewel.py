# jewel.py scene.blend jewels.json out.blend : swap the far-LOD display pieces for the detailed ones, and light the cases
import bpy,json,sys,math,random,numpy as np
from mathutils import Matrix,Vector,Euler
a=sys.argv[1:];J=json.load(open(a[1]));bpy.ops.wm.open_mainfile(filepath=a[0]);col=bpy.context.scene.collection
old=[o for o in bpy.data.objects if o.type=='MESH' and o.data.materials and o.data.materials[0].name=='ivory.001' and o.name.split('.')[0]=='i']
print('removed',len(old));bpy.data.batch_remove(old)
def mat(n,c,r,m=0,tr=0,ior=1.5,**k):
    M=bpy.data.materials.new(n);M.use_nodes=True;P=next(x for x in M.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    P.inputs['Base Color'].default_value=(*c,1);P.inputs['Roughness'].default_value=r;P.inputs['Metallic'].default_value=m;P.inputs['IOR'].default_value=ior;P.inputs['Transmission Weight'].default_value=tr
    for q,v in k.items():P.inputs[q.replace('_',' ')].default_value=v
    return M
def linen(M,s=420):
    N=M.node_tree.nodes;L=M.node_tree.links;tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=s;b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.25;b.inputs['Distance'].default_value=.0008
    L.new(tc.outputs['Object'],n.inputs['Vector']);L.new(n.outputs[0],b.inputs['Height']);L.new(b.outputs[0],next(x for x in N if x.type=='BSDF_PRINCIPLED').inputs['Normal']);return M
BUST={0:linen(mat('bust_ivory',(.46,.39,.31),.8,Sheen_Weight=.3)),2:linen(mat('bust_navy',(.025,.035,.075),.8,Sheen_Weight=.5))}
GOLD=mat('jw_gold',(1,.70,.30),.14,1);PEARL=mat('jw_pearl',(.93,.86,.78),.16,0,Coat_Weight=.8,Coat_Roughness=.05,Sheen_Weight=.2)
STONE=[mat('jw_diamond',(.97,.98,1),.0,.55,0,2.4),mat('jw_emerald',(.01,.36,.14),.02,0,.35,1.58,Coat_Weight=1),mat('jw_ruby',(.55,.01,.03),.02,0,.35,1.77,Coat_Weight=1),mat('jw_sapphire',(.02,.06,.5),.02,0,.35,1.77,Coat_Weight=1)]
G=J['gs'];cache={}
def mesh(k,M):
    key=(k,M.name)
    if key in cache:return cache[key]
    g=G[k];p=np.array(g['pos'],np.float32).reshape(-1,3);ix=np.array(g['idx'] if g['idx'] else range(len(p)),np.int32).reshape(-1,3)
    me=bpy.data.meshes.new(f'jw{k}');me.from_pydata(p.tolist(),[],ix.tolist());fl=g['mat']=='stone';me.polygons.foreach_set('use_smooth',[not fl]*len(ix))
    if not fl and g['nor']:
        n=np.array(g['nor'],np.float32).reshape(-1,3);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6);me.normals_split_custom_set(n[ix.ravel()].tolist())
    me.materials.append(M);cache[key]=me;return me
Y=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));mw=J['mw'];W=Y@Matrix([mw[i::4] for i in range(4)]);rnd=random.Random(5);cells={}
for t,x,y,z,r,s,_,c in J['items']:
    m=W@Matrix.Translation((x,y,z))@Matrix.Rotation(r,4,'Y')@Matrix.Scale(s,4)
    st=STONE[0] if rnd.random()<.72 else STONE[1+rnd.randrange(3)]
    for q in range(3):
        k=t*3+q;n=G[k]['mat'];o=bpy.data.objects.new('j',mesh(k,BUST[c] if q==0 else GOLD if q==1 else PEARL if n=='pearl' else st));o.matrix_world=m;col.objects.link(o)
    f=(m.to_3x3()@Vector((0,0,1))).normalized();p=m.translation;u=Vector((-f.y,f.x,0));al=p.dot(u)
    key=(round(f.x,1),round(f.y,1),round(p.dot(f),1),round(p.z*4),math.floor(al/.9));cells.setdefault(key,[]).append((p.copy(),f,u,al))
# one slim warm-white LED bar over the front of each group, as real jewellery cases have
# (one emissive mesh: Cycles tests separate area lights one by one for every ray, which made renders 8x slower)
VV=[];TT=[]
for v in cells.values():
    p=sum((q[0] for q in v),Vector())/len(v);f,u=v[0][1],v[0][2]
    pos=p+f*.17+Vector((0,0,.50));d=(p+Vector((0,0,.10))-pos).normalized();w=max(.3,min(.75,max(q[3] for q in v)-min(q[3] for q in v)+.25))
    X=u*(w/2);Yv=d.cross(u).normalized()*.015;k=len(VV);VV+=[(pos+e*X+h*Yv)[:] for e,h in((-1,-1),(1,-1),(1,1),(-1,1))];n=X.cross(Yv);TT.append((k,k+1,k+2,k+3) if n.dot(d)>0 else (k+3,k+2,k+1,k))
me=bpy.data.meshes.new('cases');me.from_pydata(VV,[],TT);M=bpy.data.materials.new('caselight');M.use_nodes=True;N=M.node_tree.nodes;K=M.node_tree.links
E=N.new('ShaderNodeEmission');E.inputs[0].default_value=(1,.90,.76,1);E.inputs[1].default_value=float(a[3]);B=N.new('ShaderNodeBsdfTransparent');g=N.new('ShaderNodeNewGeometry');mx=N.new('ShaderNodeMixShader')
K.new(g.outputs['Backfacing'],mx.inputs[0]);K.new(E.outputs[0],mx.inputs[1]);K.new(B.outputs[0],mx.inputs[2]);K.new(mx.outputs[0],next(n for n in N if n.type=='OUTPUT_MATERIAL').inputs[0]);M.cycles.emission_sampling='FRONT'
me.materials.append(M);o=bpy.data.objects.new('caselights',me);o.visible_camera=False;o.visible_shadow=False;col.objects.link(o)
for M in bpy.data.materials:       # anti-reflective case glass, as jewellers fit
    if M.name.split('.')[0]=='glass':
        for n in M.node_tree.nodes:
            if n.type=='FRESNEL':n.inputs[0].default_value=1.13
print('items',len(J['items']),'lights',len(cells));bpy.ops.wm.save_as_mainfile(filepath=a[2],compress=False)
