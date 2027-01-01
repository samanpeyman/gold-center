# views.py blend out spp w h  "x,pz,eye,yaw(0=+pz,90=+x),pitch,fov" ...   quick golden-hour looks at the roof
import bpy,sys,math,time
from mathutils import Vector
a=sys.argv[1:];bpy.ops.wm.open_mainfile(filepath=a[0]);sc=bpy.context.scene;t=time.time()
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;st=N.new('ShaderNodeTexSky')
st.sun_elevation=math.radians(11);st.sun_rotation=math.radians(235);st.sun_size=math.radians(1.4)
bg=next(n for n in N if n.type=='BACKGROUND');L.new(st.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.35
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;c.clip_start=.05;c.sensor_fit='HORIZONTAL'
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=int(a[2]);cy.use_denoising=True;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.05;cy.max_bounces=7;cy.transparent_max_bounces=24;cy.caustics_reflective=cy.caustics_refractive=False;cy.sample_clamp_indirect=5
sc.render.resolution_x=int(a[3]);sc.render.resolution_y=int(a[4]);sc.render.use_persistent_data=True;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=-.25
for i,v in enumerate(a[5:]):
    x,pz,e,yaw,pit,fov=map(float,v.split(','));co.location=(x-.95,pz-3.81,e);y=math.radians(yaw);p=math.radians(pit);c.angle=math.radians(fov)
    co.rotation_euler=Vector((math.sin(y)*math.cos(p),math.cos(y)*math.cos(p),math.sin(p))).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'{a[1]}{i}.png';bpy.ops.render.render(write_still=True);print('T',i,round(time.time()-t),flush=True)
