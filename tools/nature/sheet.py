"""Inspect all packed assets with python tools/nature/sheet.py."""
import json
from PIL import Image,ImageDraw
models=json.loads(open('src/parasail/nature-models.js').read()[15:].strip()[:-1])
assert len(models)==40
im=Image.new('RGB',(840,760),'#e2e6df')
draw=ImageDraw.Draw(im)
for i,(name,forms) in enumerate(models.items()):
    assert len(set(map(str,forms)))==5
    for j,(p,f) in enumerate(forms):
        x=i//20*420+j*65+100;y=i%20*38+21
        if not j: draw.text((x-98,y-7),name,fill='#182933')
        pts=list(zip(*[iter(p)]*3))
        faces=list(zip(*[iter(f)]*3))
        for face in sorted(faces,key=lambda a:sum(pts[k][2] for k in a)):
            a,b,c=[(x+pts[k][0]*(.078 if i<20 else .19),y-pts[k][1]*.23) for k in face]
            tone=int(110+sum(pts[k][1] for k in face)*.38+pts[face[0]][0]*.15)
            draw.polygon([a,b,c],(tone//3,tone,tone*2//3) if i<20 else (tone,tone-5,tone-10))
im.save('/tmp/nature.png')
