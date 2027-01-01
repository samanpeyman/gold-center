# tour.py: scout.py at full quality, six cube faces per stop; finished faces are skipped. W and S from env
import sys,bpy
exec(open('rend.py').read().split("cam=bpy.data.cameras.new")[0].replace("a=sys.argv[1:]","A=sys.argv[1:];a=[A[0],'x','512','256','8','0','0','0','1','1','60','55','150','3','.3','0']"))
from mathutils import Vector,Matrix
cam=bpy.data.cameras.new('c');c=bpy.data.objects.new('c',cam);col.objects.link(c);sc.camera=c;cam.clip_start=.05;W=int(os.environ.get('W','1024'));R=W+64;cam.sensor_fit='HORIZONTAL';cam.angle=2*math.atan(R/W)
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=int(os.environ.get('S','24'));cy.use_denoising=True;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.02;cy.max_bounces=10;cy.diffuse_bounces=5;cy.glossy_bounces=5;cy.transmission_bounces=6;cy.transparent_max_bounces=16;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=6
r=sc.render;r.resolution_x=R;r.resolution_y=R;r.image_settings.file_format='PNG';r.image_settings.color_depth='16';r.use_persistent_data=True;v=sc.view_settings;v.view_transform='AgX';v.look='AgX - Medium High Contrast';v.exposure=.3;v.use_white_balance=True;v.white_balance_temperature=5300
dg=bpy.context.evaluated_depsgraph_get()

def city():
    for M in bpy.data.materials:
        if M.name.split('.')[0]!='o_city':continue
        N=M.node_tree.nodes;L=M.node_tree.links;P=next(n for n in N if n.type=='BSDF_PRINCIPLED')
        g=N.new('ShaderNodeNewGeometry');sx=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],sx.inputs[0]);sn=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['True Normal'],sn.inputs[0])
        def m(op,a,b=0):
            n=N.new('ShaderNodeMath');n.operation=op
            for i,q in enumerate((a,b)):
                if isinstance(q,(int,float)):n.inputs[i].default_value=q
                else:L.new(q,n.inputs[i])
            return n.outputs[0]
        row=m('GREATER_THAN',m('FRACT',m('DIVIDE',sx.outputs[2],3.3)),.42);colm=m('GREATER_THAN',m('FRACT',m('DIVIDE',m('ADD',sx.outputs[0],sx.outputs[1]),2.3)),.34);wall=m('LESS_THAN',m('ABSOLUTE',sn.outputs[2]),.5)
        w=m('MULTIPLY',m('MULTIPLY',row,colm),wall);mx=N.new('ShaderNodeMix');mx.data_type='RGBA';L.new(w,mx.inputs[0]);mx.inputs[6].default_value=(.40,.34,.27,1);mx.inputs[7].default_value=(.03,.045,.06,1)
        for l in list(P.inputs['Base Color'].links)+list(P.inputs['Emission Color'].links)+list(P.inputs['Roughness'].links):L.remove(l)
        L.new(mx.outputs[2],P.inputs['Base Color']);P.inputs['Emission Strength'].default_value=0;r=N.new('ShaderNodeMapRange');r.inputs[3].default_value=.8;r.inputs[4].default_value=.08;L.new(w,r.inputs[0]);L.new(r.outputs[0],P.inputs['Roughness'])
city()
q5=lambda q,i,d:float(q[i]) if len(q)>i else d
BM=[(n,n.inputs['Emission Strength'].default_value) for M in bpy.data.materials if M.name.split('.')[0] in('glow','o_plamp') for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED']
def boost(k):
    for n,e in BM:n.inputs['Emission Strength'].default_value=e*k
for s in A[2:]:
    n,q=s.split(':');q=q.split(',');x,z,t,dx,dz=map(float,q[:5]);v.exposure=float(q[5]) if len(q)>5 else .3;
    st.sun_elevation=math.radians(q5(q,6,55));st.sun_intensity=q5(q,9,.5);boost(q5(q,7,1));v.white_balance_temperature=q5(q,8,5300);o=Vector((x-.95,z-3.81,t));h=sc.ray_cast(dg,o,Vector((0,0,-1)));f=h[1].z if h[0] else t-1.6
    c.location=(o.x,o.y,f+1.6);print('SC',n,round(f,2),flush=True)
    for k,(F,U) in {'pz':((0,1,0),(0,0,1)),'nx':((-1,0,0),(0,0,1)),'px':((1,0,0),(0,0,1)),'ny':((0,0,-1),(0,1,0)),'py':((0,0,1),(0,-1,0)),'nz':((0,-1,0),(0,0,1))}.items():
        p=f'{A[1]}/{n}_{k}.png'
        if os.path.exists(p):continue
        F=Vector(F);U=Vector(U);X=F.cross(U);c.rotation_euler=Matrix((X,U,-F)).transposed().to_euler();T=time.time()
        r.filepath=p[:-4]+'.tmp.png';bpy.ops.render.render(write_still=True);os.rename(r.filepath,p);print('face',n,k,round(time.time()-T),flush=True)
