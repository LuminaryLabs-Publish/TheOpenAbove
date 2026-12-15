"""blender -b -t 2 -P tools/wing/factory.py -- 431"""
import bpy,bmesh,json,random,sys
from mathutils import Vector
from pathlib import Path
from math import sin
seed=int(sys.argv[-1]) if '--' in sys.argv else 431
rng=random.Random(seed)
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parents[2]/'src/parasail/flight-kit.json'
wings=[]
pilots=[]
# Pass 1. Loft half-span control cages. Runtime adds mirrored cell skins.
for design,(name,width,drop,taper,sweep) in enumerate([
 ('Kestrel',5.96,2.72,1.91,.64),('Manta',5.75,2.42,2.14,.94),
 ('Swift',6.14,2.36,1.68,.33),('Cirrus',5.71,2.92,1.45,.52),
 ('Petrel',6.06,2.55,2.17,.79),('Condor',6.21,2.87,1.76,.41)]):
 for variant in range(5):
  verts=[]
  rake=sweep+rng.uniform(-.07,.07)
  for i in range(17):
   u=i/16
   e=u*u
   x=(width+.035*(variant-2))*sin(1.32*u)/sin(1.32)
   y=7.42-drop*e-.18*e*e
   chord=3.38+.052*(2-variant)-taper*e
   for side in [-1,1]:verts.append((x,y,-.13+rake*e+side*chord/2))
  mesh=bpy.data.meshes.new(name+str(variant))
  mesh.from_pydata(verts,[],[(i,i+1,i+3,i+2) for i in range(0,32,2)])
  assert not mesh.validate()
  wings.append(dict(name=mesh.name,cage=[round(c*1000) for a,b in zip(list(mesh.vertices)[::2],list(mesh.vertices)[1::2]) for c in (*a.co,b.co.z)]))
# Pass 2. Bevel webbing, riser hardware, helmet and reserve modules.
def kit(style):
 bm=bmesh.new()
 ink=bm.verts.layers.int.new('ink')
 def rail(a,b,w,d,color):
  a,b=Vector(a),Vector(b)
  vertices=bmesh.ops.create_cube(bm,size=1)['verts']
  rotation=(b-a).to_track_quat('Z','Y')
  for v in vertices:
   v.co=rotation@Vector((v.co.x*w,v.co.y*d,v.co.z*(a-b).length))+(a+b)/2
   v[ink]=color
 for s in [-1,1]:
  def bar(a,b,w,d,c):rail((s*a[0],*a[1:]),(s*b[0],*b[1:]),w,d,c)
  bar((.155,.14,.344),(.256,.7,.306),.051,.051,0)
  bar((.256,.69,.306),(.242,.82,.065),.047,.047,4)
  bar((.242,.8,.065),(.242,.963,.065),.033,.035,0)
  bar((.242,.927,.065),(.242,.981,.065),.055,.05,10)
  bar((.203,.354,.348),(.216,.423,.343),.084,.065,6)
  bar((.21,.371,.377),(.212,.4,.375),.055,.018,4)
  for i in range(1+style%3):
   y=.643-i*.049
   bar((.116,y,.406),(.195,y+.025,.382),.026,.035,5 if i==0 else 3)
  if style&1:bar((.14,1.025,0),(.14,1.102,0),.086,.12,4)
  if style&2:bar((.085,.77,.327),(.128,.922,.251),.071,.079,3)
  if style&4:bar((.322,.46,.139),(.322,.707,.12),.105,.125,11)
 rail((0,.675,.374),(0,.745,.357),.212,.068,3)
 if style in (0,3,5,6):
  rail((0,1.16,0),(0,1.252,0),.118,.09,0)
  rail((0,1.219,.045),(0,1.243,.045),.073,.022,4)
 bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.006,segments=1,affect='EDGES')
 bmesh.ops.triangulate(bm,faces=list(bm.faces))
 bm.verts.index_update()
 # Pass 3. Share topology across five fittings, quantize to millimetres.
 result=dict(v=[round(c*1000) for v in bm.verts for c in v.co],c=[v[ink] for v in bm.verts],f=[v.index for f in bm.faces for v in f.verts])
 bm.free()
 return result
for i,name in enumerate(['Scout','Relay','Guide','Ranger','Traverse','Beacon','Alpine','Survey']):
 pilots.append(dict(name=name,mesh=kit(i),fit=[round(1000+18*(v-2)+rng.uniform(-4,4)) for v in range(5)]))
out.write_text(json.dumps(dict(seed=seed,wings=wings,pilots=pilots),separators=(',',':')))
