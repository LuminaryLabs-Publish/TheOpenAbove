"""Blender 4.3.2 • run from the checkout with blender -b -t 2 -P tools/station/author.py -- /tmp/art
Author Signal House and its cable support in metres. Y is up in the game, Z in Blender.
"""
import bpy, sys, math, json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={'slate':'233642','timber':'73432e','sun':'e0ad72','rust':'aa3127','red':'ee4e25','snow':'ffebc6','blue':'488aa3','charcoal':'122938','brass':'f09c23','stone':'756961','light':'b4b1a2','dark':'3f4446'}
materials={}
for name,hexval in palette.items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((int(hexval[k:k+2],16)/255)**2.2 for k in (0,2,4))+(1,)
    m.roughness=.72
    materials[name]=m
def xyz(v):
    return Vector((v[0],-v[2],v[1]))
def add(name,material):
    obj=bpy.context.object;obj.name=name;obj.data.materials.append(materials[material])
    obj['piece']=kit
    return obj
def box(n,c,p,dim,ang=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p))
    obj=add(n,c);obj.scale=(dim[0],dim[2],dim[1]);obj.rotation_euler[1]=-ang
def beam(n,c,a,b,width):
    a,b=xyz(a),xyz(b)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(a+b)/2)
    obj=add(n,c);obj.scale=(width,width,(b-a).length)
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
def wheel(x,y,z,r):
    for i,(f,d,c) in enumerate([(1,.8,'slate'),(.79,.94,'brass'),(.48,1.05,'rust'),(.21,1.25,'snow')]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12,depth=d,radius=r*f,location=xyz((x,y,z)),rotation=(math.pi/2,0,0))
        add('sheave '+str(i),c)
kit='station'
box('granite abutment','stone',(0,-7,0),(52,19,31))
box('lower sill','dark',(0,2.8,0),(54,1.2,32))
box('plank walls','sun',(0,11.4,0),(51,16,30))
for sign in [-1,1]:
    box('clerestory','slate',(0,14.1,sign*15.12),(49,7.6,.5))
    for i in (-4,-3,-2,2,3,4):
        box('tall pane','blue',(i*5.32,14.15,sign*15.47),(4.45,6.55,.23))
        box('glint','snow',(i*5.32,16.92,sign*15.62),(4.45,.26,.14))
    for j in [-24,-8,8,24]:
        box('larch upright','timber',(j,11.5,sign*15.81),(1.12,16.5,.95))
    box('skirt','rust',(0,8.9,sign*15.48),(51,2,1))
    for i in (-2,-1,0,1,2):
        box('gallery','charcoal',(sign*25.66,14.1,i*5.48),(.42,6.5,4.7))
        box('crosspiece','snow',(sign*26,12.7,i*5.48),(.34,.52,4.7))
    # The triangular pediment closes the wall without internal slices.
    verts=[xyz((x,y,sign*15)) for x,y in [(-25.5,19.4),(25.5,19.4),(0,28.65)]]
    mesh=bpy.data.meshes.new('pediment');mesh.from_pydata(verts,[],[(0,1,2) if sign>0 else (2,1,0)])
    obj=bpy.data.objects.new('pediment',mesh);bpy.context.collection.objects.link(obj)
    obj['piece']=kit;mesh.materials.append(materials['timber'])
    angle=-sign*math.atan(9.25/25.5)
    box('overhanging eave','rust',(14*sign,23.4,0),(29.8,1.65,35),angle)
    box('red standing seam','red',(14*sign,24.4,0),(30.05,.7,35),angle)
    for z in (-17.3,-11,-5.5,0,5.5,11,17.3):
        box('joint','rust',(14*sign,24.85,z),(29.84,.28,.35),angle)
    for z in [-17.45,17.45]:
        box('cream fascia','snow',(14*sign,23.38,z),(29.8,1.2,.3),angle)
    for i in [11.2,20.1]:
        box('dock post','slate',(sign*i,5.3,16),(1,4,1))
        beam('brace','timber',(sign*i,4,15.8),(sign*(i-3.2),8,15.8),.85)
box('ridge cap','rust',(0,29.36,0),(1.5,1.1,35.5))
box('loading port','charcoal',(0,10.61,15.98),(12.5,14.6,.65))
box('boardwalk','light',(0,3.27,16.3),(47,.76,3.0))
box('lintel','slate',(0,18,16.7),(15,2,1.9))
wheel(0,17,17.5,3.65)
box('west flue','slate',(-17,23.2,-7),(3.1,13,3.6))
box('flue cap','light',(-17,29.9,-7),(4.4,1,4.7))
box('painted band','red',(-17,28.4,-7),(3.2,1.7,3.7))
# Arrival terrace, steps and old distance flags on the level station shelf.
for n in range(6):
    h=3.3-n*.54
    box('boarding stair','timber',(0,h/2,18.5+n*1.15),(14,h,1.16))
    box('tread','sun',(0,h+.08,18.5+n*1.15),(14.2,.16,1.16))
for side in [-1,1]:
    for step in (0,5):
        y=3.3-step*.54
        box('rail post','timber',(side*7.15,y+1,18.5+step*1.15),(.47,2.85,.47))
    beam('hand rail','rust',(side*7.15,5.7,18.5),(side*7.15,3.,24.25),.44)
    for j in range(4):
        x=side*(15+j*3)
        box('deck pier','timber',(x,1.7,17),(.8,4,.8))
    for j in range(3):
        x=side*(17+j*3.5)
        box('deck baluster','timber',(x,4.7,17.6),(.5,2.9,.5))
    box('deck rail','brass',(side*20.5,6,17.6),(8.75,.46,.46))
    # Sun-faded signal poles flank the arrival.
    x=side*34
    box('marker foundation','stone',(x,.5,9),(2.3,4,2.3))
    box('flag pole','slate',(x,9,9),(.55,18,.55))
    for j in range(3):
        box('flag stripe','red' if j!=1 else 'snow',(x,16-j*1.35,11.9),(.23,1.35,5.8))
kit='pylon'
for sign in [-1,1]:
    box('anchorage','stone',(sign*4.1,-2,0),(3.9,7.5,5.5))
    beam('upright','dark',(sign*4.1,1,0),(sign*.9,31,0),1.3)
    for i in range(3):
        beam('truss','slate',(sign*(4-i),2+i*9,0),(-sign*(3-i),11+i*9,0),.65)
    beam('arm','slate',(0,26,0),(sign*6,31,0),.8)
box('beam','red',(0,31.3,0),(13,1.4,2.9))
box('reflector','snow',(0,32.1,0),(13,.44,2.95))
for sign in [-1,1]:
    box('guide','slate',(sign*5,32,0),(1.5,1.45,4.2))
bpy.context.view_layer.update()
packed={'palette':['#'+c for c in palette.values()]}
for piece in ('station','pylon'):
    points=[];faces=[]
    for ob in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        if ob['piece']!=piece:continue
        m=ob.data
        off=len(points)//3
        for v in m.vertices:
            x,y,z=ob.matrix_world@v.co;points.extend(round(t*100) for t in (x,z,-y))
        m.calc_loop_triangles()
        for f in m.loop_triangles:
            faces.extend([list(palette).index(m.materials[f.material_index].name),*[off+i for i in f.vertices]])
        if piece=='pylon':ob.location.x+=52
    packed[piece]=[points,faces]
    print(piece,len(points)//3,'points',len(faces)//4,'tris')
(root/'src/parasail/station-kit.json').write_text(json.dumps(packed,separators=(',',':'))+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Signal-House.blend'),compress=True)

