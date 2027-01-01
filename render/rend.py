import bpy,sys,math,time
from mathutils import Vector
# rend.py scene.blend out.png w h spp px pz dx dz eye fov sunElev sunAz lampmul exposure pitch
a=sys.argv[1:];out=a[1];W,H,S=map(int,a[2:5]);px,pz,dx,dz,eye,fov,se,sa,lamp,expo,pit=map(float,a[5:16]);T0=time.time();CK=1.
bpy.ops.wm.open_mainfile(filepath=a[0]);sc=bpy.context.scene;col=sc.collection
for M in bpy.data.materials:
    for n in M.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':n.inputs['Emission Strength'].default_value*=lamp
# light: physical sky and sun
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;st=N.new('ShaderNodeTexSky')
st.sun_elevation=math.radians(se);st.sun_rotation=math.radians(sa);st.sun_size=math.radians(.9)
bg=next(n for n in N if n.type=='BACKGROUND')
# thin broken cloud sheet, projected on a plane overhead
tc=N.new('ShaderNodeTexCoord');sx=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Generated'],sx.inputs[0])
ad=N.new('ShaderNodeMath');ad.operation='ADD';ad.inputs[1].default_value=.12;L.new(sx.outputs[2],ad.inputs[0])
dv=N.new('ShaderNodeVectorMath');dv.operation='DIVIDE';cb=N.new('ShaderNodeCombineXYZ');[L.new(ad.outputs[0],cb.inputs[k]) for k in range(3)];L.new(tc.outputs['Generated'],dv.inputs[0]);L.new(cb.outputs[0],dv.inputs[1])
no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1.1;no.inputs['Detail'].default_value=10;no.inputs['Roughness'].default_value=.58;no.inputs['Distortion'].default_value=.3;L.new(dv.outputs[0],no.inputs['Vector'])
mr=N.new('ShaderNodeMapRange');mr.interpolation_type='SMOOTHSTEP';mr.inputs[1].default_value=.44;mr.inputs[2].default_value=.66;mr.inputs[4].default_value=.8;L.new(no.outputs[0],mr.inputs[0])
hz=N.new('ShaderNodeMapRange');hz.inputs[1].default_value=0;hz.inputs[2].default_value=.15;L.new(sx.outputs[2],hz.inputs[0]);mm=N.new('ShaderNodeMath');mm.operation='MULTIPLY';L.new(mr.outputs[0],mm.inputs[0]);L.new(hz.outputs[0],mm.inputs[1])
mc=N.new('ShaderNodeMix');mc.data_type='RGBA';L.new(mm.outputs[0],mc.inputs[0]);L.new(st.outputs[0],mc.inputs[6]);cl=(3.2,2.3,1.6) if se<25 else (4.5,4.3,4.1);mc.inputs[7].default_value=(*[q*CK for q in cl],1);L.new(mc.outputs[2],bg.inputs[0]);bg.inputs[1].default_value=.35
cam=bpy.data.cameras.new('c');c=bpy.data.objects.new('c',cam);col.objects.link(c);sc.camera=c;cam.sensor_fit='VERTICAL';cam.angle=math.radians(fov)
c.location=(px-.95,-(3.81-pz),eye);pit=pit
c.rotation_euler=Vector((dx,dz,pit*math.hypot(dx,dz))).to_track_quat('-Z','Y').to_euler();cam.clip_start=.05
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=S;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03
cy.max_bounces=10;cy.diffuse_bounces=5;cy.glossy_bounces=5;cy.transmission_bounces=6;cy.transparent_max_bounces=16;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=6
sc.render.resolution_x=W;sc.render.resolution_y=H;sc.view_settings.view_transform='AgX'
try:sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e:print(e)
sc.view_settings.exposure=expo;sc.render.filepath=out;sc.render.threads_mode='FIXED';sc.render.threads=4
print('built',round(time.time()-T0),flush=True);bpy.ops.render.render(write_still=True);print('done',round(time.time()-T0),flush=True)
