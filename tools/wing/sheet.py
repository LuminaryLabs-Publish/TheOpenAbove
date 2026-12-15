# node tools/wing/check.mjs --sheet | python tools/wing/sheet.py /tmp/flight.png
from PIL import Image,ImageDraw
import sys,json
im=Image.new('RGB',(900,1560),'#b1cfdd')
d=ImageDraw.Draw(im)
faces=[]
for line in sys.stdin:
 i,w,v,c,f=json.loads(line)
 x=i%5*180+90
 y=i//5*80+115 if w else 576+i//5*134
 scale=14 if w else 50
 points=[(x+a*scale,y-b*scale,z) for a,b,z in v]
 for k in range(0,len(f),3):
  p=[points[j] for j in f[k:k+3]]
  faces.append((sum(q[2] for q in p),[q[:2] for q in p],c[f[k]]))
for _,p,c in sorted(faces):d.polygon(p,c)
im.save(sys.argv[1])
