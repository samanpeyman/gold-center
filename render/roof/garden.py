# garden.py: roof garden and restaurant on top of roof0.blend -> roof1.blend.  Plan coordinates everywhere: X = plan x - .95, Y = plan z - 3.81
import bpy,sys,math,time
S='/tmp/claude-0/s/211278336086/scratchpad/';exec(open(S+'rf/plants.py').read().split("stem=solid")[0])
from mathutils import Vector,Matrix
from shapely.geometry import Polygon,Point,LineString,box as SB
from shapely.ops import unary_union
from shapely.prepared import prep
T0=time.time();bpy.ops.wm.open_mainfile(filepath=S+'pt/roof0.blend');sc=bpy.context.scene;col=bpy.data.collections.new('garden');sc.collection.children.link(col)
OX,OY,F0=-.95,-3.81,10.42
for M in bpy.data.materials:
    if M.name=='o_glass':
        N,L=M.node_tree.nodes,M.node_tree.links;N.clear();o=N.new('ShaderNodeOutputMaterial');t=N.new('ShaderNodeBsdfTransparent');t.inputs[0].default_value=(.86,.9,.89,1);g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.0;f=N.new('ShaderNodeFresnel');f.inputs[0].default_value=1.45;lw=N.new('ShaderNodeNewGeometry');ir=N.new('ShaderNodeMapRange');ir.inputs[3].default_value=1.45;ir.inputs[4].default_value=1/1.45;L.new(lw.outputs['Backfacing'],ir.inputs[0]);L.new(ir.outputs[0],f.inputs[0]);x=N.new('ShaderNodeMixShader');L.new(f.outputs[0],x.inputs[0]);L.new(t.outputs[0],x.inputs[1]);L.new(g.outputs[0],x.inputs[2]);L.new(x.outputs[0],o.inputs[0])
    if M.name=='o_rub':
        P=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED');[M.node_tree.links.remove(l) for l in list(P.inputs['Base Color'].links)];P.inputs['Base Color'].default_value=(.12,.11,.1,1);P.inputs['Roughness'].default_value=.6
# ---- old furniture, planters and plants out
dead={'m.347','m.349','m.350','m.351','m.352','m.353','m.377','m.378','m.379','m.380','m.381','m.382','m.383','m.384','m.395','m.396'};rm=[o for o in bpy.data.objects if o.type=='MESH' and o.data.name in dead]
rm+=[o for o in bpy.data.objects if o.type=='MESH' and o.data.name in {'m.%d'%k for k in list(range(354,377))+[394]}]
deck=next(o for o in rm if o.data.name=='m.347');polys=[]
for f in deck.data.polygons:
    q=[deck.matrix_world@deck.data.vertices[i].co for i in f.vertices]
    p=Polygon([(a.x-OX,a.y-OY) for a in q])
    if p.area>1e-6:polys.append(p.buffer(.002))
DECK=unary_union(polys).buffer(-.002);DECK=max(DECK.geoms,key=lambda g:g.area) if DECK.geom_type!='Polygon' else DECK;print('G deck',round(DECK.area),[round(x,1) for x in DECK.bounds])
bpy.data.batch_remove(rm)
import bmesh
for o in bpy.data.objects:                                 # column heads of the floor below stuck out of the roof
    if o.type=='MESH' and o.data.name in('m.331','m.308'):
        for v in o.data.vertices:
            p=o.matrix_world@v.co;x,y=p.x-OX,p.y-OY
            if p.z>10.3 and not(-17.1<x<-13.1 and y<-22.9) and not(10.8<x<13.2 and y>38):p.z=10.3;v.co=o.matrix_world.inverted()@p
for i in bpy.data.images:i.filepath=S+'pt/'+i.filepath.lstrip('/');i.reload();i.pack()
for nm,test in(('m.385',lambda lo,hi:hi[2]<11.1 and not(lo[0]>-5 and hi[0]<5 and hi[1]-lo[1]>10)),('m.386',lambda lo,hi:hi[2]<10.6 and not(lo[0]>-5.1 and hi[0]<5.1 and hi[1]-lo[1]>10) and hi[0]-lo[0]<8 and hi[1]-lo[1]<8),('m.392',lambda lo,hi:hi[2]<11.7 and 6.5<lo[0]<7.6 and lo[1]>24)):
    o=next(o for o in bpy.data.objects if o.type=='MESH' and o.data.name==nm);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005);bm.verts.ensure_lookup_table();seen=set();kill=[];k=0
    for v in bm.verts:
        if v.index in seen:continue
        st=[v];seen.add(v.index);I=[]
        while st:
            a=st.pop();I.append(a)
            for e in a.link_edges:
                b=e.other_vert(a)
                if b.index not in seen:seen.add(b.index);st.append(b)
        P=np.array([o.matrix_world@a.co for a in I])-[OX,OY,0];lo,hi=P.min(0),P.max(0)
        if test(lo,hi):kill+=I;k+=1
    bmesh.ops.delete(bm,geom=kill,context='VERTS');bm.to_mesh(o.data);bm.free();print('G cleaned',nm,k)
with bpy.data.libraries.load(S+'rf/kit.blend') as (a,b):b.meshes=[m for m in a.meshes if m.startswith('pl_')]
KIT={m.name:m for m in b.meshes};SP={}
for n in KIT:SP.setdefault(n.split('_')[1],[]).append(KIT[n])
def put(me,x,y,z=0,rz=0,s=1,rx=0):
    o=bpy.data.objects.new(me.name,me);col.objects.link(o);o.location=(x+OX,y+OY,F0+z);o.rotation_euler=(rx,0,rz);o.scale=(s,s,s) if np.isscalar(s) else s;return o
def plant(sp,x,y,z=0,s=1,rz=None):m=SP[sp];return put(m[R.integers(len(m))],x,y,z,R.uniform(0,6.28) if rz is None else rz,s*R.uniform(.88,1.12))
# ---- materials
def mat(n,c,r=.5,metal=0,**k):
    M=bpy.data.materials.new(n);M.use_nodes=True;P=M.node_tree.nodes['Principled BSDF'];P.inputs['Base Color'].default_value=(*c,1);P.inputs['Roughness'].default_value=r;P.inputs['Metallic'].default_value=metal
    for a,b in k.items():P.inputs[a.replace('_',' ')].default_value=b
    return M
def nodes(M):return M.node_tree.nodes,M.node_tree.links,M.node_tree.nodes['Principled BSDF']
def bump(M,sc_,st,di,det=5):
    N,L,P=nodes(M);tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc_;n.inputs['Detail'].default_value=det;L.new(tc.outputs['Object'],n.inputs['Vector']);b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=st;b.inputs['Distance'].default_value=di;L.new(n.outputs[0],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal']);return n
bronze=mat('g_bronze',(.075,.055,.04),.38,.85);brass=mat('g_brass',(.72,.5,.22),.28,1);cement=mat('g_cement',(.56,.51,.44),.62);bump(cement,14,.12,.01,8);rope=mat('g_rope',(.3,.235,.16),.85);bump(rope,300,.8,.002);rope2=mat('g_rope2',(.07,.085,.055),.85)
fab=mat('g_fabric',(.78,.73,.64),.95,Sheen_Weight=.3);bump(fab,420,.55,.0015,3);fab2=mat('g_olive',(.14,.17,.085),.95,Sheen_Weight=.3);bump(fab2,420,.55,.0015,3);fab3=mat('g_terra',(.42,.16,.07),.95,Sheen_Weight=.3);bump(fab3,420,.55,.0015,3)
china=mat('g_china',(.86,.84,.8),.16);glassM=mat('g_glass',(1,1,1),.0,Transmission_Weight=1,IOR=1.45);steelM=mat('g_steel',(.75,.72,.68),.2,1);soil=solid('g_soil',(.035,.022,.014),1,1,35);linen=mat('g_linen',(.5,.45,.36),.95)
led=mat('g_led',(1,.7,.4),.5,Emission_Color=(1,.56,.24,1),Emission_Strength=9);bulb=mat('g_bulb',(1,.8,.5),.5,Emission_Color=(1,.6,.28,1),Emission_Strength=28);flame=mat('g_flame',(1,.6,.2),.5,Emission_Color=(1,.45,.12,1),Emission_Strength=45)
def trav(M,scale):                                         # travertine: soft horizontal bands and small pits
    N,L,P=nodes(M);tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,scale*6,scale*6);L.new(tc.outputs['Object'],mp.inputs[0]);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.6;n.inputs['Detail'].default_value=9;n.inputs['Roughness'].default_value=.62;L.new(mp.outputs[0],n.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[0].color=(.4,.325,.235,1);r.color_ramp.elements[1].position=.7;r.color_ramp.elements[1].color=(.62,.55,.45,1);L.new(n.outputs[0],r.inputs[0]);L.new(r.outputs[0],P.inputs['Base Color']);return r,n,tc
stone=mat('g_stone',(.7,.6,.5),.32);trav(stone,1.3)
pave=mat('g_pave',(.6,.55,.47),.55);r,n,tc=trav(pave,.35);N,L,P=nodes(pave);br=N.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=1.2;br.inputs['Row Height'].default_value=.6;br.inputs['Mortar Size'].default_value=.0035;br.inputs['Mortar Smooth'].default_value=.1;br.inputs['Color1'].default_value=(.82,.82,.82,1);br.inputs['Color2'].default_value=(1,1,1,1);br.inputs['Mortar'].default_value=(.16,.15,.14,1);L.new(tc.outputs['Object'],br.inputs['Vector'])
mm=N.new('ShaderNodeMix');mm.data_type='RGBA';mm.blend_type='MULTIPLY';mm.inputs[0].default_value=1;L.new(r.outputs[0],mm.inputs[6]);L.new(br.outputs[0],mm.inputs[7]);L.new(mm.outputs[2],P.inputs['Base Color']);b=N.new('ShaderNodeBump');b.invert=True;b.inputs['Strength'].default_value=.6;b.inputs['Distance'].default_value=.004;L.new(br.outputs['Fac'],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal'])
def glb(n):
    old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=S+f'lib/glb/{n}.glb');new=[o for o in bpy.data.objects if o not in old];c=bpy.data.collections.new('L_'+n)
    for o in new:
        for q in list(o.users_collection):q.objects.unlink(o)
        c.objects.link(o)
    return c
def inst(c,x,y,z=0,rz=0,s=1):o=bpy.data.objects.new(c.name,None);o.instance_type='COLLECTION';o.instance_collection=c;col.objects.link(o);o.location=(x+OX,y+OY,F0+z);o.rotation_euler=(0,0,rz);o.scale=(s,s,s);return o
def woodmat(n,src,tint=1):                                 # planks: photo texture, each board takes its own patch
    c=glb(src);im=None;M0=next(o for o in c.objects if o.type=='MESH').data.materials[0]
    T={l.to_socket.name:l.from_node for l in M0.node_tree.links if l.to_node.type=='BSDF_PRINCIPLED'};q=T.get('Base Color')
    while q and q.type!='TEX_IMAGE':q=q.inputs[6].links[0].from_node if q.type=='MIX' and q.inputs[6].links else (q.inputs[0].links[0].from_node if q.inputs[0].links else None)
    M=mat(n,(.4,.25,.13),.55);N,L,P=nodes(M);t=N.new('ShaderNodeTexImage');t.image=q.image;uv=N.new('ShaderNodeUVMap');L.new(uv.outputs[0],t.inputs[0]);at=N.new('ShaderNodeAttribute');at.attribute_name='var';hs=N.new('ShaderNodeHueSaturation');mr=N.new('ShaderNodeMapRange');mr.inputs[3].default_value=.65*tint;mr.inputs[4].default_value=1.2*tint;L.new(at.outputs['Fac'],mr.inputs[0]);L.new(mr.outputs[0],hs.inputs['Value']);L.new(t.outputs[0],hs.inputs['Color']);L.new(hs.outputs[0],P.inputs['Base Color'])
    b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.25;b.inputs['Distance'].default_value=.003;L.new(t.outputs[0],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal']);return M
teak=woodmat('g_teak','floor.walnut',1.5)
# ---- mesh helpers
def boxes(A,C,H,m,rz=None,bev=.004):                       # many bevelled boxes: centres C, half sizes H
    C=np.asarray(C,float).reshape(-1,3);n=len(C);H=np.broadcast_to(np.asarray(H,float),(n,3));V=[];uv=[]
    for sz in((-1,0),(-1,1),(1,1),(1,0)):                  # bottom inset ring, bottom, top, top inset
        for(x,y) in((-1,-1),(1,-1),(1,1),(-1,1)):V.append(np.stack([x*(H[:,0]-bev*(1-sz[1])),y*(H[:,1]-bev*(1-sz[1])),sz[0]*(H[:,2]-bev*sz[1])],1))
    V=np.stack(V,1);o=R.random((n,1,2))*3;lng=np.argsort(-H,1);a=np.take_along_axis(V,lng[:,:1,None].repeat(16,1),2)[...,0];b_=V.sum(2)-a;uv=np.stack([b_,a],2)*.8+o
    if rz is not None:c,s=np.cos(rz),np.sin(rz);V=np.stack([V[...,0]*c-V[...,1]*s,V[...,0]*s+V[...,1]*c,V[...,2]],2)
    F=[[3,2,1,0],[12,13,14,15]]+[[k*4+i,k*4+(i+1)%4,k*4+4+(i+1)%4,k*4+4+i] for k in range(3) for i in range(4)]
    A.add((V+C[:,None]).reshape(-1,3),(np.array(F)[None]+np.arange(n)[:,None,None]*16).reshape(-1,4),uv.reshape(-1,2),np.repeat(R.random(n),16),m)
def lathe(A,pr,m,k=40,c=(0,0,0),flute=0,nf=24):
    pr=np.array(pr,float);th=np.linspace(0,2*np.pi,k,endpoint=False);rr=pr[:,0][:,None]*(1+flute*np.abs(np.cos(th*nf/2))[None]*(pr[:,0][:,None]>.05));V=np.stack([rr*np.cos(th),rr*np.sin(th),np.repeat(pr[:,1][:,None],k,1)],2).reshape(-1,3)+c
    F=np.array([[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(pr)-1) for j in range(k)]);A.add(V,F,np.zeros((len(V),2)),np.full(len(V),.5),m)
def cushion(A,c,w,d,h,m,rx=0,n=26,crease=1):
    u=np.linspace(-1,1,n);u=np.sign(u)*(1-(1-np.abs(u))**1.6);X,Y=np.meshgrid(u,u,indexing='ij');f=np.clip((1-np.abs(X)**5)*(1-np.abs(Y)**5),0,1)**.34;sq=1-.05*(np.abs(X)**4*np.abs(Y)**4);pz=R.uniform(0,6);wr=.02*h*(np.sin(X*9+pz+Y*3)+np.sin(Y*11-X*4+pz))*crease
    for sg in(1,-1):
        P=np.stack([X*w/2*sq*(.97+.03*f),Y*d/2*sq*(.97+.03*f),sg*(h/2*f*(1+.14*(1-X**2)*(1-Y**2))+wr*f)],2).reshape(-1,3);P=rot(P,rx)+c;I=np.arange(n*n).reshape(n,n);F=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],2).reshape(-1,4);A.add(P,F if sg>0 else F[:,::-1],np.stack([X,Y],2).reshape(-1,2),np.full(n*n,.5),m)
    t=np.linspace(0,2*np.pi,90);q=np.stack([np.sign(np.cos(t))*np.abs(np.cos(t))**.28*w/2*.975,np.sign(np.sin(t))*np.abs(np.sin(t))**.28*d/2*.975,0*t],1);A.tube(rot(q,rx)+c,.0055,m,6)
def rot(P,a):c,s=math.cos(a),math.sin(a);return np.stack([P[:,0],P[:,1]*c-P[:,2]*s,P[:,1]*s+P[:,2]*c],1)
# ---- rope dining chair (front = -y)
def chair(rp,fb,name):
    A=Acc();t=np.radians(np.linspace(-28,208,48));top=np.stack([.305*np.cos(t),.03+.285*np.sin(t),.655+.085*np.clip(np.sin(t),0,1)**1.5],1);low=np.stack([.262*np.cos(t),.03+.25*np.sin(t),np.full(48,.405)],1)
    A.tube(top,.0125,bronze,10);th=np.linspace(0,2*np.pi,49);A.tube(np.stack([.262*np.cos(th),.03+.25*np.sin(th),np.full(49,.405)],1),.011,bronze,8)
    for i in range(0,48):
        for sh in(-2,2):
            j=min(47,max(0,i+sh));a,b=low[i],top[j];s=np.linspace(0,1,7)[:,None];mid=a*(1-s)+b*s;out=nz(mid*[1,1,0]-[0,.03,0]);A.tube(mid+out*.012*np.sin(np.pi*s),.0052,rp,5)
    for i in range(0,47):A.tube(top[i:i+2]+[0,0,0],.0175,rp,8)
    for x,y in((-.235,-.17),(.235,-.17),(-.2,.235),(.2,.235)):A.tube([[x*.93,y*.93+.01,.41],[x*1.06,y*1.1,.2],[x*1.14,y*1.2,0]],[.013,.012,.009],bronze,10)
    for s in(0,-1):A.tube([top[s],top[s]*[.97,1,1]-[0,.02,.1],[low[s][0]*.98,low[s][1]-.03,.405]],.0125,bronze,10)
    lathe(A,[(0,.4),(.25,.4),(.25,.41),(0,.41)],bronze,30,(0,.03,0));cushion(A,(0,.02,.455),.5,.48,.1,fb);cushion(A,(0,.215,.63),.44,.3,.13,fb,math.radians(75));return A.done(name)
CH=[chair(rope,fab,'f_chair0'),chair(rope2,fab,'f_chair1')]
def table(r,name,sets=4):
    A=Acc();lathe(A,[(0,.715),(r-.03,.715),(r-.006,.722),(r,.735),(r-.004,.748),(r-.02,.752),(0,.752)],stone,72);lathe(A,[(.3*r/.55,0),(.3*r/.55,.02),(.2*r/.55,.1),(.13*r/.55,.36),(.17*r/.55,.66),(.3*r/.55,.715)],cement,96,flute=.07,nf=28);z=.752
    for k in range(sets):
        a=k*2*np.pi/sets-np.pi/2;c=np.array([np.cos(a),np.sin(a),0]);s=np.array([-c[1],c[0],0]);p=c*(r-.19)+[0,0,z]
        lathe(A,[(0,.004),(.085,.004),(.125,.016),(.135,.019),(.133,.022),(.085,.009),(0,.008)],china,48,p);lathe(A,[(0,.012),(.06,.012),(.095,.024),(.1,.027),(.06,.017),(0,.016)],china,40,p)
        g=c*(r-.37)+s*.13+[0,0,z];lathe(A,[(0,.001),(.033,.001),(.034,.004),(.005,.01),(.004,.085),(.02,.1),(.037,.13),(.038,.16),(.031,.21),(.0295,.21),(.036,.16),(.035,.132),(.018,.104),(0,.1)],glassM,32,g)
        for sg,w in((-1,.9),(1,1)):q=p+s*sg*.165;A.tube([q-c*-.09+[0,0,.004],q+[0,0,.005],q-c*.1+[0,0,.004]],[.0035,.003,.007*w],steelM,6)
        boxes(A,[p+[0,0,.027]],[.035,.07,.006],linen,a,.003)
    lathe(A,[(0,.001),(.045,.001),(.047,.08),(.046,.1),(.044,.1),(.044,.01),(0,.01)],glassM,32,(.1,.02,z));lathe(A,[(0,.01),(.03,.01),(.03,.05),(0,.05)],china,20,(.1,.02,z));lathe(A,[(0,.052),(.005,.058),(.0045,.066),(0,.08)],flame,10,(.1,.02,z));return A.done(name)
TB=table(.58,'f_table4');T2=table(.4,'f_table2',2);FL=glb('vase.flowers')
# the flower model holds two vases side by side; keep one
for o in list(FL.objects):
    if o.type=='MESH':
        xs=[(o.matrix_world@Vector(c)).x for c in o.bound_box];
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if (o.matrix_world@v.co).x>0],context='VERTS');bm.to_mesh(o.data);bm.free()
MV=[v for o in FL.objects if o.type=='MESH' for v in [(o.matrix_world@q.co) for q in o.data.vertices]];FX=(min(v.x for v in MV)+max(v.x for v in MV))/2;FY=(min(v.y for v in MV)+max(v.y for v in MV))/2
def dine(x,y,me,r,n,rz=0):
    put(me,x,y,0,rz);inst(FL,x-FX*1.5-.08*math.cos(rz),y-FY*1.5,.752,0,1.5);c=CH[R.integers(2)] if n==2 else CH[int(x*7+y*3)%2]
    for k in range(n):a=rz+k*2*np.pi/n-np.pi/2;q=r+.2+R.uniform(-.03,.1);put(c,x+math.cos(a)*q,y+math.sin(a)*q,0,a-np.pi/2+np.pi+R.normal(0,.09)+np.pi)
# ---- modular outdoor sofa (front = -y)
def sofa(n,name,left=1,right=1,fb=fab):
    A=Acc();w=.88*n;boxes(A,[[0,(k-2.5)*.145,.2] for k in range(6)],[w/2,.066,.016],teak);boxes(A,[[sx*(w/2-.05),sy*.37,.1] for sx in(-1,1) for sy in(-1,1)],[.03,.03,.1],bronze);boxes(A,[[0,.43,.45]],[w/2,.018,.17],teak)
    for k in range(n):x=(k-(n-1)/2)*.88;cushion(A,(x,-.05,.31),.865,.82,.2,fb);cushion(A,(x,.3,.57),.84,.46,.2,fb,math.radians(74))
    for s,on in((-1,left),(1,right)):
        if on:boxes(A,[[s*(w/2+.03),0,.36]],[.03,.44,.18],teak)
    for k in range(n+1):
        x=R.uniform(-w/2+.25,w/2-.25);cushion(A,(x,.13,.6),.42,.42,.15,[fab2,fab3,fab][k%3],math.radians(66),crease=2)
    return A.done(name)
S3,S2=sofa(3,'f_sofa3'),sofa(2,'f_sofa2');ARM=glb('chair.arm-modern');CT=glb('table.coffee-round');LAMP=glb('light.pendant-modern');SET=glb('outdoor.table-set')
def lantern(h):
    A=Acc();w=.13;boxes(A,[[0,0,.012],[0,0,h-.012]],[w,w,.012],bronze);boxes(A,[[x*(w-.008),y*(w-.008),h/2] for x in(-1,1) for y in(-1,1)],[.008,.008,h/2],bronze);lathe(A,[(0,.024),(.045,.024),(.045,h*.45),(0,h*.45)],china,24);lathe(A,[(0,h*.45),(.008,h*.45+.015),(.007,h*.45+.03),(0,h*.45+.06)],flame,10);A.tube([[0,-.06,h],[0,-.05,h+.09],[0,.05,h+.09],[0,.06,h]],.005,bronze,6);return A.done(f'f_lant{h}')
LN=[lantern(.38),lantern(.6)]
# ---- planting beds
def smooth(P,k=14,closed=True):
    P=np.array(P,float);n=len(P);Q=[]
    for i in range(n):
        a,b,c,d=P[i-1],P[i],P[(i+1)%n],P[(i+2)%n]
        for t in np.linspace(0,1,k,endpoint=False):Q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return Polygon(Q).buffer(0)
INS=DECK.buffer(-.32);BEDS=[]
def ringmesh(A,pg,prof,m):                                 # sweep a (offset,z) profile round a polygon
    L_=[];ln=pg.exterior
    N_=max(40,int(ln.length/.09));pt=np.array([ln.interpolate(k/N_,True).coords[0] for k in range(N_)]);T=nz(np.roll(pt,-1,0)-np.roll(pt,1,0));no=np.stack([T[:,1],-T[:,0]],1)
    if not ln.is_ccw:no=-no
    V=np.concatenate([np.c_[pt+no*o,np.full(N_,z)] for o,z in prof]);q=len(prof);F=np.array([[i*N_+j,i*N_+(j+1)%N_,(i+1)*N_+(j+1)%N_,(i+1)*N_+j] for i in range(q-1) for j in range(N_)]);A.add(V+[OX,OY,F0],F,np.zeros((len(V),2)),np.full(len(V),.5),m)
def fill(pg,z,m,name):
    me=bpy.data.meshes.new(name);bm=bmesh.new();c=[bm.verts.new((x+OX,y+OY,F0+z)) for x,y in pg.exterior.coords[:-1]];f=bm.faces.new(c)
    for h in pg.interiors:pass
    if f.normal.z<0 or True:f.normal_update();(f.normal.z<0 and f.normal_flip())
    bmesh.ops.triangulate(bm,faces=[f]);bm.to_mesh(me);bm.free();me.materials.append(m);o=bpy.data.objects.new(name,me);col.objects.link(o)
def bed(pg,h=.5,trees=(),mix=(),dens=1,edge=None,name='bed'):
    pg=pg.intersection(INS).buffer(-.12).buffer(.12)
    if pg.geom_type!='Polygon':pg=max(pg.geoms,key=lambda g:g.area)
    pg=Polygon(pg.exterior).simplify(.01);BEDS.append(pg);A=Acc();ringmesh(A,pg,[(-.07,0),(-.07,.05),(-.02,.06),(0,.075),(0,h-.012),(-.012,h),(-.1,h),(-.11,h-.01),(-.11,h-.12)],cement);ringmesh(A,pg,[(-.065,.018),(-.065,.042)],led);me=A.done('bedwall');o=bpy.data.objects.new('bedwall',me);col.objects.link(o);fill(pg.buffer(-.09),h-.06,soil,'bedsoil')
    zone=pg.buffer(-.28);pz=prep(zone);placed=[];z=h-.07
    for sp,x,y,s in trees:plant(sp,x,y,z,s);placed.append((x,y,.45))
    x0,y0,x1,y1=zone.bounds
    for sp,rad,cnt,s,where in mix:
        c=0
        for _ in range(4000):
            if c>=max(1,int(cnt*pg.area*dens*1.5)):break
            p=(R.uniform(x0,x1),R.uniform(y0,y1));q=Point(p)
            if not pz.contains(q):continue
            dd=pg.exterior.distance(q)
            if where=='edge' and dd>.62 or where=='mid' and dd<.6:continue
            if any((p[0]-a)**2+(p[1]-b)**2<(rad+r_)**2*.5 for a,b,r_ in placed):continue
            plant(sp,*p,z,s);placed.append((*p,rad));c+=1
    for _ in range(int(pg.area*9)):
        p=(R.uniform(x0-.2,x1+.2),R.uniform(y0-.2,y1+.2))
        if pg.buffer(-.38).contains(Point(p)):put(SP['cover'][R.integers(2)],*p,z-.02,R.uniform(0,6.28),R.uniform(.7,1.15))
LOW=[('ball',.32,.16,.62,0),('pampas',.5,.06,.75,'mid'),('strel',.5,.13,.9,'mid'),('agave',.38,.22,.85,0),('grass',.3,.45,.7,0),('lav',.24,1.1,1,'edge'),('flower',.28,.55,.8,0),('fern',.3,.5,.85,0),('grass',.2,.9,.5,0),('lav',.2,.9,.85,0)]
TALL=[('strel',.45,.3,1.15,'mid'),('bush1',.5,.08,.8,'mid'),('pampas',.5,.12,.9,'mid'),('ball',.34,.14,.7,0)]+LOW[3:]
# west border, along the parapet
bed(smooth([(-22,-17),(-17,-18),(-16.2,-14),(-17.6,-10),(-16.4,-5.5),(-17.9,-1),(-16.6,4),(-17.5,8),(-16.8,11.6),(-22,12)]),.55,[('palm',-18.3,-14.6,1.1),('ash1',-18.6,-9.5,1),('oak1',-18.2,-4.6,1),('palm',-18.9,.3,1.05),('ash2',-18.2,5,1.05),('aspen1',-19.2,8.5,1),('palm',-18.4,10,.9)],TALL)
def arc(a0,a1,i,o):t=np.radians(np.linspace(a0,a1,40));f=lambda k:np.stack([np.cos(t)*(4.98+k),np.sin(t)*(8.48+k)],1);return Polygon(np.r_[f(i),f(o)[::-1]]).buffer(-.25).buffer(.25)
bed(arc(112,188,.02,1.7),.42,[],LOW,1.2);bed(arc(203,252,.02,1.5),.42,[],LOW,1.2);bed(arc(-62,-4,.02,1.5),.42,[],LOW,1.2);bed(arc(14,76,.02,1.7),.42,[],LOW,1.2)
# islands
bed(smooth([(-3.6,13.2),(-.5,12.1),(3,13),(4.4,15.6),(2.6,18.2),(-.8,18.9),(-3.9,17.2),(-4.4,15.1)]),.6,[('oak1',-1.6,15.6,1.15),('ash1',2,16,1.1),('palm',.3,17.2,1)],TALL)
bed(smooth([(14.6,8.5),(24,8),(24,23),(16.5,22.6),(15.4,19.6),(16.6,16),(14.9,12.6)]),.55,[('palm',17.4,10.4,1.1),('ash2',18,13.6,1.1),('palm',18.6,17.2,1),('ash1',18.8,20.6,1)],TALL)
bed(smooth([(5.7,20.8),(8.5,20.3),(11.3,20.9),(11.2,22.3),(8.4,22.5),(5.8,22.2)]),.5,[('aspen1',7,21.4,.85),('aspen1',10,21.5,.9)],LOW)
bed(smooth([(-5.3,-29),(-3.9,-29),(-3.9,-20.5),(-4.1,-20),(-5.1,-20),(-5.3,-20.5)],8),.6,[('bush1',-4.6,-27,.75),('bush1',-4.6,-22.3,.75)],[('strel',.4,.5,.9,0),('grass',.28,.9,.8,0),('ball',.3,.5,.6,0),('lav',.22,1,1,0)])
bed(smooth([(-12.2,-12.2),(-8.8,-11.4),(-6.6,-12.8),(-7.4,-14.4),(-10.4,-14.3),(-12.6,-13.7)]),.55,[('ash2',-9.4,-12.9,1.15),('palm',-11.3,-13,.85)],TALL)
bed(smooth([(9.9,8.6),(12.4,8.3),(13,9.3),(12.2,10.3),(10,10.2),(9.4,9.4)]),.5,[('bush1',11.2,9.3,.8)],TALL,1.1)
# hedge-and-grass troughs on the south side of the restaurant
for a,b in((-19.4,-14.2),(-11.4,-6.2)):bed(SB(a,13.0,b,13.9),.62,[],[('grass',.3,1.2,.8,0),('strel',.4,.45,.85,0),('ball',.28,.7,.55,0),('lav',.2,1.2,1,0)])
bed(SB(-5.9,14.6,-5.0,24.6),.62,[('bush1',-5.45,17,.7),('bush1',-5.45,22,.75)],[('grass',.3,1.2,.8,0),('strel',.4,.45,.85,0),('ball',.28,.7,.55,0),('lav',.2,1.2,1,0)])
# ---- paving and timber terraces
fill(Polygon(DECK.exterior),-.015,pave,'paving')
for o in col.objects:
    if o.name.startswith('paving'):pass
def terrace(pg,step=.145):
    x0,y0,x1,y1=pg.bounds;pp=prep(pg);A=Acc();C=[];H=[];y=y0+step/2
    while y<y1:
        x=x0-R.uniform(0,2)
        while x<x1:
            L0=R.uniform(1.8,2.6);a,b_=max(x,x0),min(x+L0,x1);s=pg.intersection(LineString([(a,y),(max(b_,a+.01),y)]))
            if s.length>.06:q=s.bounds;C.append([(q[0]+q[2])/2+OX,y+OY,F0+.014]);H.append([(q[2]-q[0])/2-.002,step/2-.003,.016])
            x+=L0
        y+=step
    boxes(A,C,np.array(H),teak,bev=.003);o=bpy.data.objects.new('terrace',A.done('terrace'));col.objects.link(o);fill(pg,-.006,soil,'under')
terrace(SB(-19.7,14,-5.95,29.1).intersection(DECK.buffer(-.1)));terrace(SB(-3.7,-29.6,3.55,-12.9).intersection(DECK.buffer(-.1)));terrace(Point(-9.6,-18.6).buffer(3.3,64));terrace(Point(9.9,14.6).buffer(3.5,64))
for cx,cy,r in((-9.6,-18.6,3.3),(9.9,14.6,3.5)):
    A=Acc();ringmesh(A,Point(cx,cy).buffer(r+.02,64),[(-.16,-.01),(-.16,.034),(.05,.034),(.05,-.01)],bronze);o=bpy.data.objects.new('trim',A.done('trim'));col.objects.link(o)
# lawns, flush with the paving, steel edge
LM=leafmat('g_lawn',(.05,.13,.018),(.13,.24,.04),.55,.4);TL=[]
for v in range(3):
    A=Acc();n=620;A.leaves(np.stack([U(-.15,.15,n),U(-.15,.15,n),0*U(0,1,n)],1),dirs(n,.8,1.5),Z+[.01,0,0],U(.035,.07,n),U(.0035,.0055,n),LM,'blade',U(.2,1.2,n),3,.2);TL.append(A.done(f'lawn{v}'))
def lawn(pg):
    A=Acc();ringmesh(A,pg,[(0,-.01),(0,.025),(.015,.025),(.015,-.01)],bronze);o=bpy.data.objects.new('lawnedge',A.done('lawnedge'));col.objects.link(o);fill(pg,.004,soil,'lawnsoil');x0,y0,x1,y1=pg.bounds;pp=prep(pg.buffer(-.14))
    for x in np.arange(x0,x1,.24):
        for y in np.arange(y0,y1,.24):
            if pp.contains(Point(x,y)):put(TL[R.integers(3)],x+U(-.02,.02,1)[0],y,.004,R.integers(4)*1.5708+R.normal(0,.2))
L1=smooth([(-13.9,2.2),(-10.6,1.2),(-8.3,3.6),(-8.1,7.2),(-10.2,10),(-13.2,9.8),(-14.8,6.6)]);L2=smooth([(5.6,-.2),(8.6,-.9),(9.3,2),(9,6.4),(6.9,7.6),(5.6,5)]);L3=smooth([(-13.9,-10.9),(-11,-9.9),(-8.3,-9.3),(-8.8,-7.9),(-12.3,-8.4),(-14.4,-9.3)])
lawn(L1);lawn(L2)
bed(smooth([(-12.9,5),(-11.1,4.2),(-9.9,5.6),(-10.5,7.5),(-12.2,7.8),(-13.3,6.6)]),.5,[('oak1',-11.5,6,1.25)],[('flower',.26,1.2,.85,0),('lav',.22,1.5,1,0),('grass',.26,1,.7,0),('ball',.3,.4,.6,0)])
for k,y in enumerate((8.9,2.6)):inst(ARM,-10.4+k*.3,y,.02,.6+k*2);inst(ARM,-11.9,y+.1,.02,-.5-k*2)
bed(smooth([(6.6,1.6),(7.9,1),(8.4,3),(8,5.4),(6.9,5.8),(6.3,3.8)]),.5,[('palm',7.3,3.4,1.1)],LOW,1.2)
# ---- pergola over the restaurant
A=Acc();X0,X1,Y0,Y1,HH=-19.2,-6.5,14.6,28.0,3.05;xs=np.linspace(X0,X1,4);ys=np.linspace(Y0,Y1,4)
boxes(A,[[x+OX,y+OY,F0+HH/2] for x in xs for y in ys if not(x in xs[1:3] and y in ys[1:3])],[.06,.06,HH/2],bronze)
boxes(A,[[x+OX,(Y0+Y1)/2+OY,F0+HH+.1] for x in xs],[.05,(Y1-Y0)/2+.35,.1],bronze);boxes(A,[[(X0+X1)/2+OX,y+OY,F0+HH+.1] for y in(Y0-.3,Y1+.3)],[(X1-X0)/2+.06,.05,.1],bronze)
yy=np.arange(Y0-.1,Y1+.2,.3);boxes(A,[[(X0+X1)/2+OX,y+OY,F0+HH+.27] for y in yy],[(X1-X0)/2+.3,.024,.07],teak)
boxes(A,[[x+.056+OX,(Y0+Y1)/2+OY,F0+HH+.03] for x in xs],[.004,(Y1-Y0)/2,.012],led);o=bpy.data.objects.new('pergola',A.done('pergola'));col.objects.link(o)
for x in xs:
    for y in np.arange(Y0,Y1,.55):
        if R.random()<(.95 if x in(X0,X1) else .6):put(SP['vine'][R.integers(3)],x+R.normal(0,.1),y,HH+.2,R.uniform(0,6.28),R.uniform(.7,1.15))
for x in np.arange(X0,X1,.5):
    for y in(Y0-.3,Y1+.3):
        if R.random()<.7:put(SP['vine'][R.integers(3)],x,y,HH+.2,R.uniform(0,6.28),R.uniform(.5,1.05))
BL=Acc();lathe(BL,[(0,-.05),(.035,-.035),(.05,0),(.035,.035),(0,.05)],bulb,16);BL=BL.done('f_bulb')
for x in np.linspace(-17.3,-8.4,4):
    for k,y in enumerate(np.linspace(16.4,26.4,4)):
        dine(x,y,TB,.58,4,R.uniform(-.2,.2)+(k%2)*.78);inst(LAMP,x,y,1.95);put(BL,x,y,2.14)
for k,y in enumerate(np.linspace(-27.6,-14.8,6)):dine(1.9,y,T2,.4,2,np.pi/2);dine(-1.4,y+.2,TB if k%2 else T2,.58 if k%2 else .4,4 if k%2 else 2,.4)
for x in np.linspace(-17.4,-7.3,5):
    for y in(31.2,34.3):
        if x>-15.5 or y<32:dine(x,y,TB,.58,4,.4)
for y in np.linspace(-27.4,-15,5):dine(6.9,y,TB,.58,4,.78)
# ---- lounges
def lounge(x,y,a,big=1):
    def at(dx,dy):c,s=math.cos(a),math.sin(a);return x+dx*c-dy*s,y+dx*s+dy*c
    put(S3,*at(0,1.65),.03,a);put(S2,*at(-2.05,0),.03,a+np.pi/2);inst(ARM,*at(1.75,.35),.03,a-np.pi/2-.25);inst(ARM,*at(1.35,-1.1),.03,a-np.pi+.5);inst(CT,*at(0,0),.03,0,.85);put(LN[0],*at(.25,.1),.45,.3);put(LN[1],*at(-1.9,1.6),.03,.2);put(LN[0],*at(-1.6,-1.35),.03,.6);inst(FL,at(-.25,-.1)[0]-FX*1.6,at(-.25,-.1)[1]-FY*1.6,.45,0,1.6)
lounge(-9.6,-18.6,-.5+np.pi);lounge(9.9,14.6,.25)
lounge(-12.2,-5.2,np.pi/2+.1)
# pots
A=Acc();lathe(A,[(0,0),(.2,0),(.215,.01),(.3,.34),(.33,.55),(.335,.6),(.325,.615),(.3,.6),(.28,.52),(0,.52)],cement,56);POT=A.done('f_pot');A=Acc();lathe(A,[(0,0),(.24,0),(.25,.01),(.25,.72),(.245,.73),(.22,.73),(.215,.66),(0,.66)],bronze,48);POT2=A.done('f_pot2');A=Acc();lathe(A,[(0,.0),(.285,0)],soil,24);SL=A.done('f_soil')
for x,y,sp,s,p in[(-13.4,13.45,'strel',1,0),(-12.2,13.45,'strel',1,0),(-3.1,-12.5,'palm',.72,0),(3.2,-12.4,'ball',.62,1),(-5.5,11.4,'strel',1.05,0),(-6.3,10.7,'agave',.8,1),(5.9,10.2,'palm',.75,0),(6.9,9.7,'ball',.6,1),(5.6,9.2,'agave',.8,1),(-14.2,-20.7,'strel',1,0),(-13.3,-21.2,'agave',.8,1),(-5.9,-15.9,'strel',.95,0),(-4.3,27.6,'palm',.8,0),(-3.5,27.2,'ball',.62,1),(4.9,27.4,'strel',1.1,0),(4.7,22.9,'strel',1,0),(13.4,22.6,'ball',.62,1),(14.2,22.5,'agave',.8,1),(-15.2,-1.6,'strel',1,0),(-14.9,-7.9,'palm',.75,0),(7,18.6,'agave',.8,1),(13.2,17.6,'strel',1,0),(-7.2,-9.6,'ball',.62,1),(-7.9,-9.1,'lav',1.1,0),(3.2,10.9,'flower',1,1),(-2.6,24.5,'bush1',.7,0),(-1.2,25.2,'ball',.62,1),(.4,24.6,'strel',1,0),(2.2,25.1,'agave',.85,1)]:
    put([POT,POT2][p],x,y,0,0,1);z=.52 if p==0 else .66;put(SL,x,y,z,0,.98 if p==0 else .74);plant(sp,x,y,z-(.1 if sp=='ball' else 0),s)
exec(open(S+'rf/gym.py').read())
# ---- living walls on the stair and lift cores
def wall(x0,y0,x1,y1,h=2.9):                               # outward normal is to the right of the direction
    L0=math.hypot(x1-x0,y1-y0);n=max(1,round(L0));a=math.atan2(y1-y0,x1-x0)
    for k in range(n):
        for j in range(3):t=(k+.5)/n;put(SP['wall'][R.integers(3)],x0+(x1-x0)*t,y0+(y1-y0)*t,.02+j*.96,a,(L0/n*1.02,1,.97))
wall(-10.1,-26.68,-14.4,-26.68);wall(-10.05,-29.8,-10.05,-26.7);wall(-17,-24.72,-13.2,-24.72)if 0 else None;wall(-13.15,-24.6,-13.15,-23.1);wall(-17.02,-23.0,-17.02,-24.7)
n=sum(len(o.data.polygons) for o in col.objects if o.type=='MESH');print('G objects',len(col.objects),'polys',n,'t',round(time.time()-T0))
bpy.ops.wm.save_as_mainfile(filepath=S+'rf/roof1.blend')
