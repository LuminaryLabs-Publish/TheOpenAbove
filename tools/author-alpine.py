# blender -b -t 2 -P tools/author-alpine.py -- path/to/alpine.blend
# Author in Blender Z up. Bake material batches to compact, synchronous +Y up runtime mesh.
import bpy,json,sys,math
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
palette=['17283b','fd5025','ffbc36','fff5d6','156677','49d5c8']
materials=[]
for color in palette:
 m=bpy.data.materials.new(color)
 m.diffuse_color=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 materials.append(m)
def assign(o,name,mat):
 o.name=name
 o.data.materials.append(materials[mat])
def ball(name,p,r,mat,angle=0):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=p)
 o=bpy.context.object
 o.scale=r
 o.rotation_euler.x=angle
 assign(o,name,mat)
def bone(name,p,q,r,mat):
 a,b=Vector(p),Vector(q)
 ball(name,(a+b)*.5,(r,r,(a-b).length*.5+r*.54),mat)
 bpy.context.object.rotation_euler=(a-b).to_track_quat('Z','Y').to_euler()
ball('Harness',(0,0,.45),(.31,.28,.49),0,-.24)
ball('Reserve',(0,-.225,.5),(.255,.14,.35),4)
ball('Spine',(0,-.35,.52),(.08,.025,.22),2)
ball('Helmet',(0,0,1.045),(.165,.165,.175),3)
ball('Visor',(0,.09,1.03),(.17,.122,.096),0)
for s in (-1,1):
 name='Left' if s<0 else 'Right'
 bone('Thigh',(.13*s,0,.23),(.19*s,.48,.29),.133,0)
 bone('Shin',(.19*s,.48,.29),(.18*s,.72,-.19),.104,4)
 bone('Boot',(.18*s,.67,-.2),(.18*s,.91,-.21),.102,0)
 bone('Webbing',(.13*s,-.302,.23),(.217*s,-.22,.76),.036,3)
 bone(name,(.21*s,0,.755),(.44*s,0,.565),.105,1)
 bone(name,(.44*s,0,.565),(.55*s,0,.945),.084,2)
 ball(name,(.55*s,0,.945),(.077,.08,.085),0)
# Forty ram-air cells with elliptical span, rib grooves and swept trim.
verts=[];faces=[];paint=[]
for i in range(161):
 u=i/80-1
 rib=sin(pi*i/4)**2
 for j in range(24):
  t=j*pi/12
  chord=.5-.5*cos(t)
  verts.append((6.1*sin(1.24*u),(.56-chord)*(3.1-1.76*u*u)-.58*u*u,
     7.6-2.9*u*u+(.34+.11*rib)*sin(t)*(1-.6*u*u)*(1.35-chord)-.69*chord))
  if i:
   a=(i-1)*24+j;b=(i-1)*24+(j+1)%24
   faces.append((a,a+24,b+24,b))
   k=abs(u)+.44*chord
   paint.append(0 if chord>.965 or k>1.15 else 5 if k>1 else 3 if k>.91 else 1 if k>.58 else 2)
for start in (0,160*24):
 faces.append(tuple(start+j for j in (range(24) if start==0 else reversed(range(24)))))
 paint.append(0)
mesh=bpy.data.meshes.new('RamAir40')
mesh.from_pydata(verts,[],faces)
for m in materials:mesh.materials.append(m)
for f,c in zip(mesh.polygons,paint):f.material_index=c
wing=bpy.data.objects.new('Wing',mesh)
bpy.context.collection.objects.link(wing)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[-1]).resolve()))
batches={}
for obj in bpy.context.scene.objects:
 group=obj.name.split('.')[0]
 if group not in ['Left','Right','Wing']:group='Pilot'
 batch=batches.setdefault(group,dict(vertices=[],faces=[],colors=[]))
 mesh=obj.data
 mesh.calc_loop_triangles()
 offset=len(batch['vertices'])//3
 for v in mesh.vertices:
  x,y,z=obj.matrix_world@v.co
  batch['vertices'].extend(round(n,4) for n in [x,z,-y])
 for f in mesh.loop_triangles:
  batch['faces'].extend(offset+i for i in f.vertices)
  batch['colors'].append(materials.index(mesh.materials[f.material_index]))
Path('src/parasail/alpine.json').write_text(json.dumps(dict(palette=palette,parts=batches),separators=(',',':')))
