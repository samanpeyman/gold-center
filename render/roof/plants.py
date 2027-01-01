# plants.py: builds kit.blend, a set of plants in metres with the origin at soil level (meshes named pl_<species>_<n>)
import bpy,json,math,sys
import numpy as np
S='/tmp/claude-0/s/211278336086/scratchpad/'
bpy.ops.wm.read_factory_settings(use_empty=True);R=np.random.default_rng(7);Z=np.array([0,0,1.])
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
U=lambda a,b,n:R.uniform(a,b,n)
def leafmat(n,c1,c2,rough=.42,trans=.35,tex=None,tint=(1,1,1),vein=0):
    M=bpy.data.materials.new(n);M.use_nodes=True;T=M.node_tree;N=T.nodes;L=T.links;P=N['Principled BSDF'];out=N['Material Output']
    at=N.new('ShaderNodeAttribute');at.attribute_name='var';oi=N.new('ShaderNodeObjectInfo')
    ad=N.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.3;L.new(oi.outputs['Random'],ad.inputs[0]);ml=N.new('ShaderNodeMath');ml.operation='MULTIPLY';ml.inputs[1].default_value=.7;L.new(at.outputs['Fac'],ml.inputs[0]);L.new(ml.outputs[0],ad.inputs[2])
    mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(*c1,1);mx.inputs[7].default_value=(*c2,1);L.new(ad.outputs[0],mx.inputs[0]);c=mx.outputs[2]
    alpha=None
    if tex:
        im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(tex);im.image.pack();m2=N.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=1;L.new(im.outputs[0],m2.inputs[6]);L.new(c,m2.inputs[7]);c=m2.outputs[2]
        g=N.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=.5;L.new(im.outputs[1],g.inputs[0]);alpha=g.outputs[0]
    if vein:
        uv=N.new('ShaderNodeUVMap');sp=N.new('ShaderNodeSeparateXYZ');L.new(uv.outputs[0],sp.inputs[0])
        # side veins run forward from the midrib; the midrib is paler
        ab=N.new('ShaderNodeMath');ab.operation='ABSOLUTE';L.new(sp.outputs[1],ab.inputs[0])
        k=N.new('ShaderNodeMath');k.operation='MULTIPLY_ADD';k.inputs[1].default_value=-.16;L.new(ab.outputs[0],k.inputs[0]);L.new(sp.outputs[0],k.inputs[2])
        s=N.new('ShaderNodeMath');s.operation='MULTIPLY';s.inputs[1].default_value=vein;L.new(k.outputs[0],s.inputs[0]);si=N.new('ShaderNodeMath');si.operation='SINE';L.new(s.outputs[0],si.inputs[0])
        b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=.35;b.inputs['Distance'].default_value=.004;L.new(si.outputs[0],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal'])
        r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=.0;r.inputs[2].default_value=.07;r.inputs[3].default_value=.55;r.inputs[4].default_value=0;L.new(ab.outputs[0],r.inputs[0])
        m3=N.new('ShaderNodeMix');m3.data_type='RGBA';L.new(r.outputs[0],m3.inputs[0]);L.new(c,m3.inputs[6]);m3.inputs[7].default_value=(.42,.5,.2,1);c=m3.outputs[2]
    L.new(c,P.inputs['Base Color']);P.inputs['Roughness'].default_value=rough;P.inputs['Specular IOR Level'].default_value=.4
    tr=N.new('ShaderNodeBsdfTranslucent');hs=N.new('ShaderNodeHueSaturation');hs.inputs['Hue'].default_value=.485;hs.inputs['Saturation'].default_value=1.15;hs.inputs['Value'].default_value=1.7;L.new(c,hs.inputs['Color']);L.new(hs.outputs[0],tr.inputs[0])
    mi=N.new('ShaderNodeMixShader');mi.inputs[0].default_value=trans;L.new(P.outputs[0],mi.inputs[1]);L.new(tr.outputs[0],mi.inputs[2]);o=mi.outputs[0]
    if alpha:
        tp=N.new('ShaderNodeBsdfTransparent');ma=N.new('ShaderNodeMixShader');L.new(alpha,ma.inputs[0]);L.new(tp.outputs[0],ma.inputs[1]);L.new(o,ma.inputs[2]);o=ma.outputs[0]
    L.new(o,out.inputs[0]);return M
def solid(n,c,r=.8,bump=0,sc=60):
    M=bpy.data.materials.new(n);M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;P=N['Principled BSDF'];P.inputs['Roughness'].default_value=r
    no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=sc;no.inputs['Detail'].default_value=6;tc=N.new('ShaderNodeTexCoord');L.new(tc.outputs['Object'],no.inputs['Vector'])
    mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(*[q*.55 for q in c],1);mx.inputs[7].default_value=(*[min(1,q*1.35) for q in c],1);L.new(no.outputs[0],mx.inputs[0]);L.new(mx.outputs[2],P.inputs['Base Color'])
    if bump:b=N.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump;b.inputs['Distance'].default_value=.01;L.new(no.outputs[0],b.inputs['Height']);L.new(b.outputs[0],P.inputs['Normal'])
    return M
class Acc:
    def __init__(s):s.V=[];s.F=[];s.M=[];s.UV=[];s.C=[];s.n=0;s.mats=[]
    def add(s,V,F,uv,var,mat):
        if mat not in s.mats:s.mats.append(mat)
        s.V.append(V);s.F.append(F+s.n);s.M.append(np.full(len(F),s.mats.index(mat)));s.UV.append(uv);s.C.append(var);s.n+=len(V)
    def leaves(s,P,d,u,Ln,W,mat,prof='ovate',droop=.4,seg=6,fold=.25,wave=0,var=None):
        n=len(P);d=nz(np.asarray(d,float));u=np.broadcast_to(np.asarray(u,float),d.shape);Ln=np.broadcast_to(Ln,(n,));W=np.broadcast_to(W,(n,));dr=np.broadcast_to(droop,(n,))
        t=np.linspace(0,1,seg+1)
        pr={'ovate':np.sin(np.pi*np.clip(t,0,1)**.72)**.85,'round':np.sin(np.pi*t**.8)**.55,'lance':np.sin(np.pi*t**.6)**.9,'blade':np.minimum(1,t*6+.45)*(1-t)**.55,'agave':np.minimum(1,.7+t*1.2)*(1-t**1.7)**.9,'paddle':np.sin(np.pi*t**.62)**.6}[prof].copy();pr[-1]=.02;pr[0]=max(pr[0],.06)
        p=np.array(P,float);VV=[];ph=U(0,6.28,n)
        for k in range(seg+1):
            dk=nz(d-Z*(dr*t[k])[:,None]);sd=np.cross(dk,u);bad=np.linalg.norm(sd,axis=1)<1e-3;sd[bad]=[1,0,0];sd=nz(sd);no=np.cross(sd,dk)
            w=(W*pr[k]/2)[:,None];wv=(np.sin(ph+t[k]*9)*wave*W)[:,None]*no
            VV+= [p-sd*w+no*w*fold*2+wv, p.copy(), p+sd*w+no*w*fold*2-wv]
            p=p+dk*(Ln/seg)[:,None]
        V=np.stack(VV,1).reshape(-1,3);m=3*(seg+1);F=[]
        for k in range(seg):
            a=3*k
            for j in(0,1):F.append([a+j,a+j+1,a+j+4,a+j+3])
        F=(np.array(F)[None]+np.arange(n)[:,None,None]*m).reshape(-1,4)
        uv=np.stack([np.repeat(t,3),np.tile([-1,0,1],seg+1)],1);uv=np.tile(uv,(n,1));var=R.random(n) if var is None else var
        s.add(V,F,uv,np.repeat(var,m),mat);return p
    def tube(s,Q,r,mat,k=6,var=.5):
        Q=np.asarray(Q,float);n=len(Q);r=np.broadcast_to(r,(n,));T=nz(np.gradient(Q,axis=0));a=np.cross(T,[.3,.9,.1]);a=nz(a);b=np.cross(T,a);th=np.linspace(0,2*np.pi,k,endpoint=False)
        V=(Q[:,None]+r[:,None,None]*(np.cos(th)[None,:,None]*a[:,None]+np.sin(th)[None,:,None]*b[:,None])).reshape(-1,3)
        F=np.array([[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(n-1) for j in range(k)]);uv=np.stack([np.repeat(np.linspace(0,n/4,n),k),np.tile(th/6.28,n)],1)
        s.add(V,F,uv,np.full(len(V),var),mat)
    def done(s,name):
        me=bpy.data.meshes.new(name);V=np.concatenate(s.V);F=np.concatenate(s.F)
        me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype('f4').ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.astype('i4').ravel());me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,F.shape[1],dtype='i4'))
        for m in s.mats:me.materials.append(m)
        me.polygons.foreach_set('material_index',np.concatenate(s.M).astype('i4'));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));me.update()
        ul=me.uv_layers.new(name='UVMap');ul.data.foreach_set('uv',np.concatenate(s.UV)[F.ravel()].astype('f4').ravel());at=me.attributes.new('var','FLOAT','POINT');at.data.foreach_set('value',np.concatenate(s.C).astype('f4'))
        me.validate();me.use_fake_user=True;lo,hi=V.min(0),V.max(0);print('K',name,len(F),(hi-lo).round(2).tolist(),flush=True);return me
def dirs(n,e0,e1):  # random azimuth, elevation range in radians
    a=U(0,2*np.pi,n);e=U(e0,e1,n);return np.stack([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)],1)
stem=solid('k_stem',(.1,.14,.04),.6);woody=solid('k_wood',(.16,.11,.07),.9,.6,40);trunk=solid('k_trunk',(.13,.09,.06),.95,1,25)
box=leafmat('k_box',(.018,.06,.012),(.06,.15,.025),.38,.25);grassM=leafmat('k_grass',(.1,.17,.03),(.25,.27,.08),.55,.4);blue=leafmat('k_blue',(.12,.2,.17),(.2,.28,.22),.5,.12);strel=leafmat('k_strel',(.02,.075,.015),(.05,.14,.025),.33,.3,vein=170)
palmM=leafmat('k_palm',(.03,.09,.015),(.09,.17,.03),.38,.3);fernM=leafmat('k_fern',(.05,.14,.02),(.11,.24,.035),.5,.45);plume=leafmat('k_plume',(.62,.5,.36),(.8,.7,.55),.9,.5);lavL=leafmat('k_lavleaf',(.12,.17,.11),(.2,.25,.16),.7,.25);lav=leafmat('k_lav',(.16,.08,.36),(.33,.18,.55),.8,.3)
ivy=leafmat('k_ivy',(.02,.07,.012),(.07,.17,.03),.35,.3,vein=60);lime=leafmat('k_lime',(.12,.24,.02),(.24,.34,.05),.42,.4);white=leafmat('k_white',(.8,.78,.7),(.9,.88,.82),.6,.35);pink=leafmat('k_pink',(.6,.12,.2),(.75,.3,.36),.6,.35);dark=solid('k_dark',(.012,.025,.008),.95);red=leafmat('k_red',(.09,.012,.02),(.2,.04,.04),.4,.35)
def sphere(r,mat,A,c=(0,0,0)):
    th=np.linspace(.02,np.pi-.02,14);Q=np.stack([0*th,0*th,np.cos(th)*r],1)+c;A.tube(Q,np.sin(th)*r,mat,18)
for v in range(2):                                         # clipped box ball, radius .5
    A=Acc();n=9000;d=nz(R.normal(size=(n,3)));r=.5*(1+.03*np.sin(d[:,0]*7+v)*np.sin(d[:,1]*6)+U(-.07,.012,n));P=d*r[:,None]+[0,0,.47];A.leaves(P,nz(d+R.normal(size=(n,3))*.6),d+.01,U(.022,.034,n),U(.013,.019,n),box,'round',0,3,.2);sphere(.45,dark,A,(0,0,.47));A.done(f'pl_ball_{v}')
A=Acc();n=12000;f=R.integers(0,5,n);P=np.stack([U(-.5,.5,n),U(-.22,.22,n),U(0,.6,n)],1);d=np.zeros((n,3))   # clipped hedge 1.0 x .44 x .6
for k,(ax,sg,va) in enumerate([(0,1,.5),(0,-1,-.5),(1,1,.22),(1,-1,-.22),(2,1,.6)]):q=f==k;P[q,ax]=va;d[q,ax]=sg
P-=d*U(-.012,.05,n)[:,None];A.leaves(P,nz(d+R.normal(size=(n,3))*.6),d+.01,U(.022,.034,n),U(.013,.019,n),box,'round',0,3,.2)
A.add(np.array([[x,y,z] for z in(0,.56) for y in(-.18,.18) for x in(-.47,.47)]),np.array([[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]),np.zeros((8,2)),np.zeros(8),dark);A.done('pl_hedge_0')
for v in range(3):                                         # feather grass / pampas
    A=Acc();n=520;d=dirs(n,.75,1.5);P=np.stack([R.normal(0,.05,n),R.normal(0,.05,n),0*d[:,0]],1);A.leaves(P,d,Z+d*.01+[.01,0,0],U(.6,1.15,n),U(.006,.011,n),grassM,'blade',U(.5,1.9,n),9,.2);A.done(f'pl_grass_{v}')
    A=Acc();n=700;d=dirs(n,.7,1.5);P=np.stack([R.normal(0,.09,n),R.normal(0,.09,n),0*d[:,0]],1);A.leaves(P,d,Z+[.01,0,0],U(.9,1.6,n),U(.008,.014,n),grassM,'blade',U(.6,2.,n),9,.2)
    for _ in range(11+v*3):
        a=dirs(1,1.2,1.5)[0];h=R.uniform(1.5,2.2);t=np.linspace(0,1,9)[:,None];Q=a*h*t-Z*(t**2)*.1+[R.normal(0,.06),R.normal(0,.06),0];A.tube(Q,.005,plume,5);T=nz(Q[-1]-Q[-2]);m=420;s=R.random(m);P=Q[-1]-T*.15+T*(s*.55)[:,None]-Z*(s**2*.07)[:,None];dd=nz(T+R.normal(size=(m,3))*.3);A.leaves(P,dd,Z+[.01,0,0],U(.09,.17,m)*(1.15-s*.75),.0035,plume,'lance',.9,4,.1)
    A.done(f'pl_pampas_{v}')
for v in range(2):                                         # agave
    A=Acc();n=46;k=np.arange(n);a=k*2.39996;e=.12+1.3*(k/n)**1.1;d=np.stack([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)],1);A.leaves(d*[.05,.05,0]+[0,0,.04],d,Z+.001,(.52-.2*k/n)*U(.9,1.1,n),.105,blue,'agave',-.25,9,.3);A.done(f'pl_agave_{v}')
for v in range(3):                                         # bird of paradise
    A=Acc();n=13+v*2
    for k in range(n):
        a=k*2.39996+R.normal(0,.15);e=R.uniform(.95,1.45);h=R.uniform(.7,1.45);d=np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)]);t=np.linspace(0,1,8)[:,None];Q=d*h*t+np.array([np.cos(a),np.sin(a),0])*t**2*.14+[np.cos(a)*.05,np.sin(a)*.05,0];A.tube(Q,np.linspace(.013,.007,8),stem,7);T=nz(Q[-1]-Q[-2])
        A.leaves(Q[-1:],T[None]*.8+np.array([[np.cos(a)*.35,np.sin(a)*.35,0]]),Z+[.01,0,0],R.uniform(.5,.78),R.uniform(.19,.27),strel,'paddle',R.uniform(.5,1.2),14,.22,.02)
    A.done(f'pl_strel_{v}')
def frond(A,Q,L0,mat,w=.022,dens=1,dr=.7,tip=.25):
    T=nz(np.gradient(Q,axis=0));n=len(Q);side=nz(np.cross(T,Z+[.01,0,0]));t=np.linspace(0,1,n);ln=L0*np.maximum(tip,np.sin(np.pi*(t*.86+.1))**.7)
    for sg in(-1,1):d=side*sg+T*.75+np.cross(side,T)*.25*1+R.normal(size=(n,3))*.05;A.leaves(Q,d,Z+[.01,0,0],ln,w,mat,'lance',dr,5,.3)
for v in range(2):                                         # date-type palm with a trunk
    A=Acc();h=1.5+v*.5;t=np.linspace(0,1,40);Q=np.stack([.08*np.sin(t*2),.05*t,t*h],1);A.tube(Q,.115+.018*(np.arange(40)%2)-t*.02,trunk,14)
    for k in range(34):
        a=k*2.39996;e=1.35-1.45*(k/34)**.9;d=np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)]);L0=R.uniform(1.35,1.65);s=np.linspace(0,1,62);q=np.zeros((62,3));p=Q[-1]+d*.05
        for i in range(62):q[i]=p;p=p+nz(d-Z*s[i]*1.15)*L0/62
        A.tube(q[::4],np.linspace(.012,.003,len(q[::4])),stem,5);frond(A,q[9:],.36,palmM,.02,dr=.5)
    A.done(f'pl_palm_{v}')
for v in range(2):                                         # fern
    A=Acc()
    for k in range(30):
        a=k*2.39996;e=R.uniform(.5,1.3);d=np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)]);s=np.linspace(0,1,40);q=np.zeros((40,3));p=d*.02;L0=R.uniform(.45,.72)
        for i in range(40):q[i]=p;p=p+nz(d-Z*s[i]*1.7)*L0/40
        A.tube(q[::4],.0025,stem,4);frond(A,q[5:],.085,fernM,.017,dr=.3,tip=.1)
    A.done(f'pl_fern_{v}')
for v in range(2):                                         # lavender
    A=Acc();n=420;d=dirs(n,.5,1.5);A.leaves(R.normal(0,.05,(n,3))*[1,1,0],d,Z+[.01,0,0],U(.12,.26,n),.006,lavL,'lance',.3,3,.2)
    for d in dirs(85,.85,1.5):
        h=R.uniform(.38,.56);Q=d*h*np.linspace(0,1,5)[:,None]+[d[0]*.05,d[1]*.05,0];A.tube(Q,.0016,lavL,4);m=46;s=R.random(m);A.leaves(Q[-1]-d*.09*s[:,None],nz(d*.6+R.normal(size=(m,3))*.8),Z+.01,.013,.009,lav,'round',0,2,.3)
    A.done(f'pl_lav_{v}')
for v in range(3):                                         # living-wall tile 1 x 1 m, facing -y
    A=Acc();cx=U(-.5,.5,16);cz=U(0,1,16);kind=R.integers(0,5,16)
    for (m,n,L0,W0,pf,dr) in[(ivy,1500,.075,.06,'ovate',.8),(lime,900,.06,.045,'round',.7),(fernM,1500,.16,.014,'lance',1.5),(ivy,900,.12,.085,'ovate',1.),(red,700,.085,.05,'ovate',.9)]:
        x=U(-.5,.5,n*3);z=U(0,1,n*3);near=np.argmin((x[:,None]-cx)**2+(z[:,None]-cz)**2,1);k=[ivy,lime,fernM,ivy,red].index(m) if m is not ivy else (0 if n>1000 else 3);q=np.where(kind[near]==k)[0][:n]
        if len(q)<2:continue
        g=len(q);P=np.stack([x[q],U(-.1,0,g),z[q]],1);A.leaves(P,np.stack([R.normal(0,.5,g),U(-1,-.3,g),U(-.2,.8,g)],1),np.array([0,-.4,1.]),L0*U(.7,1.2,g),W0*U(.8,1.15,g),m,pf,dr,4,.2)
    A.add(np.array([[-.5,.01,0],[.5,.01,0],[.5,.01,1],[-.5,.01,1.]]),np.array([[0,1,2,3]]),np.zeros((4,2)),np.zeros(4),dark);A.done(f'pl_wall_{v}')
for v in range(3):                                         # hanging vine, origin at the top
    A=Acc()
    for _ in range(9):
        h=R.uniform(.35,1.25);t=np.linspace(0,1,14);x0=R.normal(0,.13,2);Q=np.stack([x0[0]+.05*np.sin(t*5+x0[0]*30),x0[1]+.05*np.cos(t*4),-h*t+.05],1);A.tube(Q,.002,stem,4);m=int(h*75);s=R.random(m);P=np.stack([np.interp(s,t,Q[:,i]) for i in range(3)],1);A.leaves(P,np.stack([R.normal(0,1,m),R.normal(0,1,m),U(-.6,.5,m)],1),Z+.01,U(.04,.075,m),U(.03,.05,m),lime if v==2 else ivy,'ovate',.9,4,.2)
    A.done(f'pl_vine_{v}')
for v,mt in enumerate((white,pink)):                       # low flowering shrub
    A=Acc();n=900;d=dirs(n,.1,1.5);P=d*U(.12,.36,n)[:,None];A.leaves(P,d+R.normal(size=(n,3))*.4,Z+.01,U(.05,.08,n),U(.03,.045,n),ivy,'ovate',.4,4,.2)
    for d in dirs(26,.35,1.5):c=d*R.uniform(.34,.42);m=70;e=nz(R.normal(size=(m,3))*.8+d);A.leaves(c+e*.035,e+R.normal(size=(m,3))*.9,e+.01,.022,.02,mt,'round',0,2,.25)
    A.done(f'pl_flower_{v}')
for v,(m,a,b_) in enumerate(((ivy,.055,.042),(lime,.045,.036))):  # creeping ground cover
    A=Acc();n=150;P=np.stack([R.normal(0,.11,n),R.normal(0,.11,n),U(0,.07,n)],1);A.leaves(P,dirs(n,-.1,.9),Z+[.01,0,0],U(a*.7,a*1.2,n),U(b_*.7,b_*1.2,n),m,'ovate',.7,4,.2);A.done(f'pl_cover_{v}')
LT={k:leafmat('k_t_'+k,c1,c2,.5,.4,S+f'npm/ez-tree/package/src/lib/assets/leaves/{k}_color.png') for k,c1,c2 in(('ash',(.55,.62,.4),(1,1,.75)),('oak',(.5,.55,.4),(.9,.95,.7)),('aspen',(.55,.7,.4),(1,1,.7)),('pine',(.6,.65,.5),(.9,.95,.8)))}
def bark(k):
    M=bpy.data.materials.new('k_b_'+k);M.use_nodes=True;N=M.node_tree.nodes;L=M.node_tree.links;P=N['Principled BSDF'];P.inputs['Roughness'].default_value=.9
    for f,i in(('color','Base Color'),('normal','Normal')):
        t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(S+f'npm/ez-tree/package/src/lib/assets/bark/{k}_{f}_1k.jpg');t.image.pack()
        if f=='normal':t.image.colorspace_settings.name='Non-Color';m=N.new('ShaderNodeNormalMap');L.new(t.outputs[0],m.inputs[1]);L.new(m.outputs[0],P.inputs[i])
        else:L.new(t.outputs[0],P.inputs[i])
    return M
BK={k:bark(k) for k in('oak','birch','pine')}
for n,h in(('ash1',3.9),('ash2',3.5),('aspen1',4.2),('oak1',3.6),('bush1',1.5),('bush2',1.7),('bush3',1.1),('pine1',3.2)):
    j=json.load(open(S+f'lib/tree_{n}.json'));B=np.array(j['b']['p']).reshape(-1,3);k=h/B[:,1].max();A=Acc()
    for q,m in((j['b'],BK[j['bark']]),(j['l'],LT[j['leaf']])):
        P=np.array(q['p']).reshape(-1,3);V=np.stack([P[:,0],-P[:,2],P[:,1]],1)*k;F=np.array(q['i']).reshape(-1,3);uv=np.array(q['u']).reshape(-1,2);A.add(V,F,uv,np.repeat(R.random(len(V)//4+1),4)[:len(V)],m)
    A.done('pl_'+n+'_0')
bpy.ops.wm.save_as_mainfile(filepath=S+'rf/kit.blend')
