"""From game/ run blender -b -t 2 --python-exit-code 1 -P tools/nature/grow.py -- 7331"""
import bpy, bmesh, sys, random, json, math
from pathlib import Path
seed=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 7331
# Ring count, sides, taper, lean, radial aspect. Ground plane at -.25.
flora=[
 ('spruce',4,6,.76,.03,1),('silverFir',3,7,.67,.04,.96),('larch',5,5,.8,.09,.9),
 ('stonePine',2,8,.95,.11,.94),('juniper',3,5,.77,.45,.73),('cypress',5,6,.94,.06,.8),
 ('mountainPine',3,8,.81,.27,.92),('hemlock',4,5,.7,.19,.88),('dwarfFir',2,6,.61,.12,1),
 ('cedar',4,7,.84,.23,.8),('birch',2,7,1.14,.23,.86),('aspen',3,6,1.08,.09,.92),
 ('alder',2,8,1.22,.34,.75),('willow',2,6,1.31,.51,.67),('rowan',2,5,1.35,.28,.88),
 ('bilberry',3,7,.86,.41,.69),('heather',2,5,.93,.66,.57),('rhododendron',3,8,1.03,.35,.86),
 ('sedge',4,4,.82,.71,.42),('reed',5,3,.91,.53,.28)]
stone=[
 ('slate',2,5,.86,.16,.39),('granite',3,7,.76,.12,.91),('needle',4,5,.58,.23,.55),
 ('schist',3,6,.92,.46,.55),('pillar',4,6,.96,.11,.74),('erratic',3,8,.85,.26,.98),
 ('shard',2,4,.44,.55,.53),('basalt',2,6,.99,.08,.9),('scree',2,5,.61,.33,.78),
 ('fin',3,5,.72,.61,.26),('crag',4,7,.8,.47,.67),('cobble',3,8,.71,.09,.82),
 ('bench',2,7,.97,.24,.63),('spur',3,4,.68,.42,.54),('ridge',4,5,.83,.14,.34),
 ('block',2,4,.96,.12,.92),('wedge',2,3,.67,.4,.8),('stack',4,8,.88,.24,.86),
 ('talus',2,6,.67,.3,.95),('horn',4,4,.53,.41,.69)]
def build(spec,tree,rng):
    name,n,s,t,lean,aspect=spec
    verts=[]; faces=[]
    # Form closed tiered crowns or a continuous rock extrusion.
    def ring(z,r):
        start=len(verts)
        for i in range(s):
            a=math.tau*i/s+z*.6
            verts.append((r*math.cos(a),r*aspect*math.sin(a),z))
        return list(range(start,start+s))
    def bridge(a,b):
        for i in range(s):
            faces.append([a[i-1],a[i],b[i],b[i-1]])
    if tree and name in ('birch','aspen','alder','willow','rowan','bilberry','heather','rhododendron','sedge','reed'):
        shrub=name in ('bilberry','heather','rhododendron')
        grass=name in ('sedge','reed')
        if not shrub and not grass:
            a=ring(-.39,.09); b=ring(.25,.05)
            faces.extend([a[::-1],b]); bridge(a,b)
        for j in range(n+int(shrub)):
            start=len(verts)
            angle=j*math.tau/(n+int(shrub))
            base=-.36 if shrub or grass else -.13
            r=.11 if grass else (.63 if shrub else .71)
            a=ring(base,r*.32); faces.append(a[::-1])
            for h,width in [(.26,1),(.68,t*.8),(1,.32)]:
                b=ring(base+h*(.75 if shrub else .96)*rng.uniform(.8,1),r*width)
                bridge(a,b); a=b
            faces.append(a)
            for k in range(start,len(verts)):
                x,y,z=verts[k]
                d=(z-base)*(.91 if shrub or grass else .42)
                verts[k]=(x+d*math.cos(angle),y+d*math.sin(angle),z)
    elif tree:
        for j in range(n):
            h=-.33+.72*j/n
            a=ring(h,t**j)
            faces.append(a[::-1])
            top=len(verts)
            verts.append((0,0,h+.72/n+.19))
            for i in range(s): faces.append([a[i-1],a[i],top])
    else:
        a=ring(-.62,.83); faces.append(a[::-1])
        for j in range(n):
            b=ring(-.25+.84*j/max(1,n-1),t**j)
            bridge(a,b); a=b
        faces.append(a)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    # Refine silhouette with repeatable wind lean, chipped edges and uneven skirts.
    tilt=lean*rng.uniform(.52,1.3)
    for v in mesh.vertices:
        p=v.co
        p.xy*=rng.uniform(.81,1.13)
        p.x+=tilt*(p.z+.25)
        p.z+=rng.uniform(-.045,.045) if tree else rng.uniform(-.11,.11)
    # Indexed triangles, quantized coordinates, no unused Blender data.
    bm=bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh); bm.free()
    xyz=[round(100*c) for v in mesh.vertices for c in (v.co.x,v.co.z,-v.co.y)]
    idx=[i for f in mesh.polygons for i in f.vertices]
    bpy.data.meshes.remove(mesh)
    return [xyz,idx]
models={spec[0]:[build(spec,i<20,random.Random(seed+i*5+j)) for j in range(5)] for i,spec in enumerate(flora+stone)}
Path('src/parasail/nature-models.js').write_text('export default '+json.dumps(models,separators=(',',':'))+';\n')
