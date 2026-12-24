"""Bereitet Flagge und Wappen vor. Aufruf: python3 bilder.py <flagge.jpg> <wappen.jpg> <portrait-freigestellt.png> <Zielordner>"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
fl, wa, po, out = sys.argv[1:]
Image.open(fl).convert("RGB").resize((1600, 1600), Image.LANCZOS).save(out+"/bild-flagge.jpg", quality=93)
m = Image.new("L", (1600, 1600)); d = ImageDraw.Draw(m)
P = [(114,192),(200,206),(330,222),(440,221),(560,215),(640,232),(690,245),(698,256),(690,322),(704,370),(714,420),(716,470),(706,535),(690,575),(600,586),(500,580),(400,570),(320,562),(250,572),(122,577)]
d.polygon([(x*2, y*2) for x, y in P], fill=255); flag = m.filter(ImageFilter.GaussianBlur(3)); full = m.copy(); d = ImageDraw.Draw(full)
d.rectangle((156, 290, 206, 1600), fill=255); d.ellipse((152, 238, 200, 288), fill=255)
halo = full.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(7))
Image.merge("RGB", (flag, full.filter(ImageFilter.GaussianBlur(2)), halo)).save(out+"/bild-flagge-maske.png")
a = Image.open(wa).convert("RGB"); a = a.resize((a.width*3, a.height*3), Image.LANCZOS); A = np.asarray(a).astype(float)
gold = np.clip((A[..., 0]*.5+A[..., 1]*.5-45)/70, 0, 1)*(A[..., 0] > A[..., 2]+12)
lab, n = nd.label(nd.binary_closing(gold > .5, iterations=6)); size = nd.sum(gold > .5, lab, range(1, n+1)); keep = np.isin(lab, 1+np.flatnonzero(size > size.max()*.02))
print("Teile", n, sorted(size)[-6:])
alpha = nd.gaussian_filter(gold*nd.binary_dilation(keep, iterations=4), .8)
solid = nd.gaussian_filter(nd.binary_fill_holes(nd.binary_closing(keep, iterations=16)).astype(float), 1.6)
ys, xs = np.where(solid > .5); box = (xs.min()-20, ys.min()-20, xs.max()+20, ys.max()+20); print(box, a.size)
Image.fromarray(np.dstack([A, alpha*255]).astype(np.uint8)).crop(box).save(out+"/bild-wappen.png")
Image.fromarray(np.dstack([np.zeros_like(A), np.maximum(solid, alpha)*255]).astype(np.uint8)).crop(box).save(out+"/bild-wappen-form.png")
p = Image.open(po); p.save(out+"/bild-portrait.png")
