"""blender -b -t 2 -P tools/settlement/factory.py (from repository root)."""
import bpy, random, json, sys
from pathlib import Path
from math import sin, cos, pi
palette = "#766860 #efe0bd #693e31 #bc432c #345258 #223341 #ffd179 #ce8d46 #faf2df #ff5022 #468079".split()
houses = "chalet barn chapel inn workshop mill lodge refuge school tower market dairy".split()
works = "span pier mast sock fence gate lamp sign well bench trough beacon cairn shed platform arch".split()
sizes = [(13,9,7),(17,12,6),(9,16,10),(20,11,10),(14,12,5),(10,10,13),
         (21,13,8),(9,7,5),(18,9,8),(7,7,15),(19,10,6),(14,10,6)]
bpy.ops.wm.read_factory_settings(use_empty=True)
mats=[]
for c in palette:
    m=bpy.data.materials.new(c)
    m.diffuse_color=[(int(c[i:i+2],16)/255)**2.2 for i in (1,3,5)]+[1]
    mats.append(m)

def build(name,v,detail):
    rng=random.Random(2471+v+140*names.index(name))
    p=[]; f=[]; colors=[]
    def prism(c,a,b):
        n=len(a); i=len(p)
        p.extend(a+b)
        f.extend([list(range(i+n-1,i-1,-1)),list(range(i+n,i+2*n))])
        for j in range(n):
            k=(j+1)%n
            f.append([i+j,i+k,i+k+n,i+j+n])
        colors.extend([c]*(n+2))
    def box(c,x,y,z,w,h,d,t=1):
        def ring(Y,s):
            return [(x+i*w*s/2,Y,z+j*d*s/2) for i,j in [(-1,1),(1,1),(1,-1),(-1,-1)]]
        prism(c,ring(y,1),ring(y+h,t))
    def roof(x,y,z,w,d,h):
        def g(Z):
            return [(x-w/2,y-.5,Z),(x+w/2,y-.5,Z),(x+w/2,y,Z),(x,y+h,Z),(x-w/2,y,Z)]
        prism(tile,g(z-d/2),g(z+d/2))
    tile=[3,4,2,10,3][v]
    k=.84+v*.08
    if name in houses:
        w,d,h=sizes[houses.index(name)]
        w*=k; h*=rng.uniform(.93,1.08)
        box(0,0,-12,0,w+.4,13,d+.4)
        box(2 if name in ('barn','refuge') else 1,0,1,0,w,h-1,d)
        roof(0,h+.35,0,w+2,d+2,w*.21)
        if name in ('chapel','tower','mill','school'):
            x=w*.28
            box(1,x,1,d*.4,4,h+4,4)
            box(tile,x,h+5,d*.4,5,7,5,.07)
            box(5,x,h+2,d*.4+2,2,2,.2)
        if name in ('lodge','inn','dairy','workshop'):
            box(2,-w*.3,-11,d*.5,6,15,6)
            roof(-w*.3,4,d*.5,7,8,2)
        if detail:
            box(0,-w*.23,h+1,-d*.25,1.4,w*.15+1,1.4)
            box(7,0,1,d/2,3,3,.3)
            for side in (-1,1):
                box(2,0,h-1,side*d/2,w,.55,.4)
                for j in range(int(w/4)):
                    x=(j-(int(w/4)-1)/2)*3.8
                    if abs(x)<2 and side==1: continue
                    box(5,x,h*.5,side*d/2,2,1.7,.3)
                    box(rng.choice([6,4]),x,h*.5+.2,side*(d/2+.16),1.5,1.25,.1)
            if name in ('market','chalet','inn'):
                box(2,0,h*.58,d/2+.8,w,.4,2)
                for j in range(7): box(7,(j-3)*w/7,h*.58,d/2+1.6,.25,1.4,.25)
                box(2,0,h*.58+1.3,d/2+1.6,w,.3,.3)
    elif name=='span':
        box(2,0,-2,0,20,2,9*k)
        for s in (-1,1):
            box(3,0,1.6,s*4*k,20,.5,.5)
            for x in range(-10,10,5): box(7,x,0,s*4*k,.45,1.7,.45)
    elif name=='pier':
        box(0,0,-40,0,8*k,37,12,.56)
        box(1,0,-4,0,7*k,2,10)
    elif name=='mast':
        box(5,0,-4,0,.9*k,19,.9*k,.46)
        for i in range(3):box(8 if i%2 else 9,0,11+i,0,.58*k,1,.58*k)
    elif name=='sock':
        def ring(x):
            r=(1.48-.08*x)*k
            return [(x,r*cos(i*pi/4),r*sin(i*pi/4)) for i in range(8)]
        for i in range(5):prism(9 if i%2==0 else 8,ring(i*2),ring(i*2+2))
    elif name in ('fence','gate','arch','shed'):
        h=dict(fence=2,gate=5,arch=8,shed=4)[name]*k
        for x in (-5,5):box(0 if name=='arch' else 2,x,-5,0,1,5+h,1)
        box(7,0,h-.5,0,11,.6,1)
        if name=='fence':box(7,0,h*.4,0,11,.4,.5)
        if name in ('arch','shed'):roof(0,h,0,13,7 if name=='shed' else 2,2)
        if name=='shed':
            for x in (-5,5):box(2,x,-5,-2,1,5+h,1)
    elif name in ('lamp','sign','beacon'):
        h=dict(lamp=5,sign=3,beacon=12)[name]*k
        box(5,0,-4,0,1,4+h,1,.5)
        if name=='sign':box(7,.6,h,0,5,1,.55)
        else:
            box(6,0,h,0,2,2,2)
            box(3,0,h+2,0,3,1.6,3,.1)
    elif name=='cairn':
        for i in range(5):box(0 if i%2 else 1,.15*i,i*1.6-2,0,(6-i)*k,2,6-i,.8)
    elif name in ('trough','well'):
        w=4 if name=='well' else 7
        box(0,0,-3,0,w*k,5,4)
        box(10,0,2,0,w*k-.6,.1,3.4)
        if name=='well':
            for x in (-1.6,1.6):box(2,x,2,0,.3,3,.3)
            roof(0,5,0,6,6,1.6)
    else:
        w=14 if name=='platform' else 5
        for x in (-w*.4,w*.4):box(2,x,-4,0,1,5,w*.35)
        box(7,0,1,0,w*k,.5,w*.46)
        if name=='bench':box(2,0,1,-1,w*k,1.6,.4)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in p],[],f)
    for m in mats:mesh.materials.append(m)
    for poly,c in zip(mesh.polygons,colors):poly.material_index=c
    assert not mesh.validate()
    obj=bpy.data.objects.new(f'{name}-{v}',mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=(names.index(name)*35,v*40,0)
    mesh.calc_loop_triangles()
    return [[round(a*100) for point in p for a in point],
            [a for tri in mesh.loop_triangles for a in (tri.material_index,*tri.vertices)]]

names=houses+works
# Blockout, facade detailing, then indexed centimetre packing of selected variants.
for n in houses:build(n,2,False)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
catalog={n:[build(n,v,True) for v in range(5)] for n in names}
Path('/tmp/settlement-review.json').write_text(json.dumps(dict(palette=palette,models=catalog)))
chosen={n:catalog[n][(i*3+2)%5 if n in houses else 2] for i,n in enumerate(names)}
Path('src/parasail/settlement.json').write_text(json.dumps(dict(palette=palette,**chosen),separators=(',',':')))
