import bpy, numpy as np, math
def scene(w=900,h=700,s=12):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=s; sc.cycles.use_denoising=False; sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.image_settings.file_format='JPEG'; sc.view_settings.view_transform='AgX'
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.65,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.5
    l=bpy.data.lights.new('s','SUN'); l.energy=3.2; l.angle=.1; o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(50),0,math.radians(35)); sc.collection.objects.link(o); return sc
def mesh(name,V,F,col=(.6,.42,.33),smooth=True,sub=0,rough=.5,UV=None):
    m=bpy.data.meshes.new(name); V=np.asarray(V); m.from_pydata(np.c_[V[:,0],-V[:,2],V[:,1]].tolist(),[],[list(f) if f[-1]!=f[0] else list(f[:-1]) for f in np.asarray(F).tolist()]); 
    if smooth: m.shade_smooth()
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    mt=bpy.data.materials.new(name); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; m.materials.append(mt)
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
def shot(sc,path,pos,look,lens=50,ortho=None):
    from mathutils import Vector
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); p=Vector((pos[0],-pos[2],pos[1])); l=Vector((look[0],-look[2],look[1])); o.location=p; o.rotation_euler=(l-p).to_track_quat('-Z','Y').to_euler(); sc.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    sc.render.filepath=path; bpy.ops.render.render(write_still=True)
