# scout.py scene out name:x,z,top,dx,dz ... : small panoramas, standing on whatever floor lies below `top`
import sys,bpy
exec(open('rend.py').read().split("cam=bpy.data.cameras.new")[0].replace("a=sys.argv[1:]","A=sys.argv[1:];a=[A[0],'x','512','256','8','0','0','0','1','1','60','55','150','3','.3','0']"))
from mathutils import Vector
cam=bpy.data.cameras.new('c');c=bpy.data.objects.new('c',cam);col.objects.link(c);sc.camera=c;cam.clip_start=.05;cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR'
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=8;cy.use_denoising=True;cy.max_bounces=8;cy.transparent_max_bounces=16;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=6
r=sc.render;r.resolution_x=640;r.resolution_y=320;r.use_persistent_data=True;v=sc.view_settings;v.view_transform='AgX';v.look='AgX - Medium High Contrast';v.exposure=.3;v.use_white_balance=True;v.white_balance_temperature=5300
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
    c.location=(o.x,o.y,f+1.6);c.rotation_euler=Vector((dx,dz,0)).to_track_quat('-Z','Y').to_euler();r.filepath=f'{A[1]}/{n}.png';bpy.ops.render.render(write_still=True);print('SC',n,'floor',round(f,2),h[4].data.materials[0].name if h[0] else None,flush=True)
