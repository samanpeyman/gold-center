import bpy,sys,math,time,os
from mathutils import Vector
# rend.py scene.blend out.png w h spp px pz dx dz eye fov sunElev sunAz lampmul exposure pitch
a=sys.argv[1:];out=a[1];W,H,S=map(int,a[2:5]);px,pz,dx,dz,eye,fov,se,sa,lamp,expo,pit=map(float,a[5:16]);T0=time.time();CK=1.
bpy.ops.wm.open_mainfile(filepath=a[0]);sc=bpy.context.scene;col=sc.collection
for M in bpy.data.materials:
    for n in M.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':n.inputs['Emission Strength'].default_value*=lamp
def noise(M,scale,detail=6,rough=.6):
    N=M.node_tree.nodes;L=M.node_tree.links;tc=N.new('ShaderNodeTexCoord');n=N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;L.new(tc.outputs['Object'],n.inputs['Vector']);return n
def setbump(M,P,h,st,di):
    b=M.node_tree.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=st;b.inputs['Distance'].default_value=di;M.node_tree.links.new(h,b.inputs['Height']);M.node_tree.links.new(b.outputs[0],P.inputs['Normal'])
for M in bpy.data.materials:
    nm=M.name.split('.')[0];P=next((n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None);L=M.node_tree.links
    if not P:continue
    if nm=='gleaf':                                  # hammered gold leaf, laid by hand in small squares
        n=noise(M,9,8,.7);setbump(M,P,n.outputs[0],.5,.03)
        n2=noise(M,3,10,.75);r=M.node_tree.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.65;r.inputs[3].default_value=.22;r.inputs[4].default_value=.6;L.new(n2.outputs[0],r.inputs[0]);L.new(r.outputs[0],P.inputs['Roughness'])
    elif nm in('ceil','paint','cream','ivory'):      # roller texture on paint
        setbump(M,P,noise(M,160,2).outputs[0],.12,.0015)
    elif nm=='o_park':                               # polished epoxy: uneven gloss, tyre haze
        n=noise(M,.55,10,.7);r=M.node_tree.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.32;r.inputs[2].default_value=.68;r.inputs[3].default_value=.07;r.inputs[4].default_value=.34;L.new(n.outputs[0],r.inputs[0]);L.new(r.outputs[0],P.inputs['Roughness']);setbump(M,P,noise(M,14,3).outputs[0],.06,.003)
    elif nm in('o_pceil','o_con','o_wall'):          # cast concrete: stains and pores
        n=noise(M,.8,12,.72);r=M.node_tree.nodes.new('ShaderNodeMix');r.data_type='RGBA';r.blend_type='MULTIPLY';r.inputs[0].default_value=1;q=M.node_tree.nodes.new('ShaderNodeMapRange');q.inputs[1].default_value=.3;q.inputs[2].default_value=.7;q.inputs[3].default_value=.68;q.inputs[4].default_value=1.05
        src=P.inputs['Base Color'].links[0].from_socket;L.new(n.outputs[0],q.inputs[0]);L.new(src,r.inputs[6]);L.new(q.outputs[0],r.inputs[7]);L.new(r.outputs[2],P.inputs['Base Color']);setbump(M,P,noise(M,38,6).outputs[0],.25,.004)
    elif nm=='sofa':                                 # boucle
        setbump(M,P,noise(M,140,5).outputs[0],.9,.006);P.inputs['Sheen Weight'].default_value=.4
    elif nm=='velvet':P.inputs['Sheen Weight'].default_value=.6
    elif nm in('floor','marble'):P.inputs['Coat Weight'].default_value=.25;P.inputs['Coat Roughness'].default_value=.03
    elif nm=='o_city':
        for l in list(P.inputs['Base Color'].links):L.remove(l)
        P.inputs['Base Color'].default_value=(.42,.38,.33,1)
# light: physical sky and sun
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;st=N.new('ShaderNodeTexSky')
st.sun_elevation=math.radians(se);st.sun_rotation=math.radians(sa);st.sun_size=math.radians(1.4);st.sun_intensity=float(os.environ.get('SUN','1'))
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
import os
if os.environ.get('PANO'):
    cam.type='PANO'
    (cam if hasattr(cam,'panorama_type') else cam.cycles).panorama_type='EQUIRECTANGULAR'
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=S;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03
cy.max_bounces=10;cy.diffuse_bounces=5;cy.glossy_bounces=5;cy.transmission_bounces=6;cy.transparent_max_bounces=16;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=6
sc.render.resolution_x=W;sc.render.resolution_y=H;sc.view_settings.view_transform='AgX'
try:sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e:print(e)
sc.view_settings.exposure=expo;sc.view_settings.use_white_balance=True;sc.view_settings.white_balance_temperature=float(os.environ.get('WB','5300'));sc.render.filepath=out;sc.render.threads_mode='FIXED';sc.render.threads=4
print('built',round(time.time()-T0),flush=True);bpy.ops.render.render(write_still=True);print('done',round(time.time()-T0),flush=True)
