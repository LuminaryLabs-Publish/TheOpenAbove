import json
from PIL import Image, ImageDraw
data=json.load(open('/tmp/settlement-review.json'))
im=Image.new('RGB',(1000,910),'#aed1ce')
draw=ImageDraw.Draw(im)
for i,(name,models) in enumerate(data['models'].items()):
    for v,(p,f) in enumerate(models):
        x=(i//14*5+v)*100+50;y=i%14*65+48
        pts=[(a/100,max(-2,b/100),c/100) for a,b,c in zip(*[iter(p)]*3)]
        scale=40/max(10,max(b for a,b,c in pts),max(abs(a)*1.25 for a,b,c in pts))
        tris=[(c,[pts[j] for j in t]) for c,*t in zip(*[iter(f)]*4)]
        for c,t in sorted(tris,key=lambda q:sum(a*.5+b*.6+d for a,b,d in q[1])):
            draw.polygon([(x+scale*(a-.5*d),y+scale*(.22*a+.4*d-b)) for a,b,d in t],data['palette'][c])
        if not v:draw.text((x-49,y-48),name,fill='#213541')
im.save('/tmp/towns.png')
