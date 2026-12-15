"""Run after node tools/catalog.mjs with blender -b -t 2 -P tools/catalog.py."""
import bpy,json
from pathlib import Path
from functools import lru_cache
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mat=bpy.data.materials.new('Alpine palette')
mat.use_nodes=True
shader=mat.node_tree.nodes.get('Principled BSDF')
attr=mat.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name='Paint'
mat.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
shader.inputs['Roughness'].default_value=.76
@lru_cache(None)
def color(h):
    return [float(int(h[i:i+2],16)/255)**2.2 for i in (1,3,5)]+[1.]
groups={}
for category,name,coords,indices,colors in json.load(open('/tmp/alpine-catalog.json')):
    if category not in groups:
        group=bpy.data.collections.new(category)
        scene.collection.children.link(group)
        groups[category]=group
    group=groups[category]
    n=len(group.objects)
    mesh=bpy.data.meshes.new(name)
    verts=[(x,-z,y) for x,y,z in zip(*[iter(coords)]*3)]
    faces=list(zip(*[iter(indices)]*3))
    mesh.from_pydata(verts,[],faces)
    paint=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
    vals=[v for h in colors for v in color(h)*3] if len(colors)>1 else color(colors[0])*len(mesh.loops)
    paint.data.foreach_set('color',vals)
    mesh.materials.append(mat)
    mesh.validate()
    obj=bpy.data.objects.new(name,mesh)
    group.objects.link(obj)
    x,y,dx,dy={'Wings':(0,0,15,7),'Pilots':(0,-8,2,2),'Flora':(0,66,5,5),'Geology':(36,66,5,5),'Buildings':(110,0,30,24),'Infrastructure':(290,0,32,22)}[category]
    obj.location=(x+n%5*dx,y+n//5*dy,0)
    obj['family']=category
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='VERTEX'
            v.region_3d.view_location=(30,16,4)
            v.region_3d.view_distance=64
            v.clip_end=3000
out=Path.cwd().parent/'Alpine-Catalog.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(out))
assert len(bpy.context.scene.objects)==410
print([(c.name,len(c.objects)) for c in bpy.context.scene.collection.children])
