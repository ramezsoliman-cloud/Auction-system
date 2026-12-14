"""Generates studio-style product photographs (procedural renders) for the demo data.
   Replace any public/img/products/<name>.jpg with a real photo of the same name and it is used automatically."""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
W, H, S = 1000, 750, 2
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'products')
rng = np.random.default_rng(7)

def bg(tint):
    y, x = np.mgrid[0:H*S, 0:W*S].astype(np.float32); y /= H*S; x /= W*S
    r = np.sqrt((x-.5)**2*1.2 + (y-.42)**2)
    base = np.array(tint, np.float32)
    img = base[None, None, :] * (1.18 - 0.9*r[..., None])
    floor = (y > .68)[..., None].astype(np.float32) * ((y[..., None]-.68) * 0.35)
    img = img * (1 - floor) + 18*floor
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA')

def layer(): return Image.new('L', (W*S, H*S), 0)
def sc(v): return [int(a*S) for a in v]
def shape(fn):
    m = layer(); d = ImageDraw.Draw(m); fn(d); return m

def fill(img, mask, c1, c2, angle='v', gloss=0.35):
    """gradient fill clipped by mask with bevel highlight/shadow"""
    ys, xs = np.mgrid[0:H*S, 0:W*S].astype(np.float32)
    bb = mask.getbbox()
    if not bb: return
    t = (ys-bb[1])/max(bb[3]-bb[1], 1) if angle == 'v' else (xs-bb[0])/max(bb[2]-bb[0], 1) if angle == 'h' else ((xs-bb[0])/max(bb[2]-bb[0], 1)+(ys-bb[1])/max(bb[3]-bb[1], 1))/2
    t = np.clip(t, 0, 1)[..., None]
    col = np.array(c1, np.float32)*(1-t) + np.array(c2, np.float32)*t
    L = Image.fromarray(col.astype(np.uint8)).convert('RGBA')
    m = mask
    soft = m.filter(ImageFilter.GaussianBlur(4*S))
    hi = ImageChops.subtract(m, ImageChops.offset(soft, 3*S, 3*S)).point(lambda v: min(255, v*3))
    lo = ImageChops.subtract(m, ImageChops.offset(soft, -3*S, -3*S)).point(lambda v: min(255, v*3))
    L = Image.composite(Image.new('RGBA', L.size, (255, 255, 255, 255)), L, hi.point(lambda v: int(v*gloss)))
    L = Image.composite(Image.new('RGBA', L.size, (0, 0, 0, 255)), L, lo.point(lambda v: int(v*gloss*.8)))
    img.paste(L, (0, 0), m)

def shadow(img, box, strength=150, blur=26):
    m = shape(lambda d: d.ellipse(sc(box), fill=strength)).filter(ImageFilter.GaussianBlur(blur*S))
    img.paste(Image.new('RGBA', img.size, (0, 0, 0, 255)), (0, 0), m)

def finish(img, name):
    img = img.convert('RGB').resize((W, H), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32)
    a += rng.normal(0, 3.2, a.shape)                      # film grain
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    v = 1 - 0.28*(((x/W-.5)**2 + (y/H-.5)**2)*2.2)        # vignette
    a *= v[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name+'.jpg'), quality=88)

def rr(d, box, r, **k): d.rounded_rectangle(sc(box), radius=int(r*S), **k)
def ell(d, box, **k): d.ellipse(sc(box), **k)

def camera():
    i = bg((196, 188, 178)); shadow(i, (170, 560, 830, 640))
    fill(i, shape(lambda d: rr(d, (190, 290, 810, 560), 26, fill=255)), (46, 46, 50), (20, 20, 22))        # body
    fill(i, shape(lambda d: rr(d, (190, 250, 810, 345), 22, fill=255)), (232, 232, 236), (150, 150, 158))  # top plate
    fill(i, shape(lambda d: rr(d, (205, 380, 360, 540), 14, fill=255)), (70, 52, 40), (40, 28, 22))        # leatherette
    fill(i, shape(lambda d: rr(d, (640, 380, 795, 540), 14, fill=255)), (70, 52, 40), (40, 28, 22))
    fill(i, shape(lambda d: rr(d, (420, 205, 560, 262), 10, fill=255)), (210, 210, 214), (120, 120, 128))  # prism
    fill(i, shape(lambda d: ell(d, (610, 262, 680, 322), fill=255)), (215, 60, 50), (120, 20, 20), 'd')    # shutter button
    for r, c1, c2 in ((190, (30, 30, 34), (8, 8, 10)), (160, (110, 112, 120), (40, 40, 46)), (130, (20, 22, 30), (6, 6, 10)), (96, (30, 50, 90), (8, 14, 36)), (58, (70, 110, 170), (12, 22, 50))):
        fill(i, shape(lambda d, r=r: ell(d, (500-r, 430-r, 500+r, 430+r), fill=255)), c1, c2, 'd')
    fill(i, shape(lambda d: ell(d, (452, 380, 500, 418), fill=255)), (240, 250, 255), (120, 150, 200), 'd', 0.1)
    finish(i, 'camera')

def watch():
    i = bg((184, 176, 196)); shadow(i, (300, 600, 700, 660))
    fill(i, shape(lambda d: rr(d, (410, 60, 590, 330), 30, fill=255)), (70, 50, 38), (40, 28, 22))
    fill(i, shape(lambda d: rr(d, (410, 420, 590, 700), 30, fill=255)), (70, 50, 38), (40, 28, 22))
    fill(i, shape(lambda d: ell(d, (270, 230, 730, 690), fill=255)), (236, 236, 240), (110, 112, 122), 'd')
    fill(i, shape(lambda d: ell(d, (292, 252, 708, 668), fill=255)), (150, 152, 160), (225, 226, 232), 'd')
    fill(i, shape(lambda d: ell(d, (310, 270, 690, 650), fill=255)), (16, 28, 52), (30, 52, 96), 'd')
    fill(i, shape(lambda d: rr(d, (728, 420, 760, 500), 8, fill=255)), (225, 225, 230), (120, 120, 128), 'h')
    m = layer(); d = ImageDraw.Draw(m)
    import math
    for k in range(60):
        a = math.radians(k*6); r1, r2 = (292 if k % 5 == 0 else 304), 318
        d.line(sc((500+r2*0+ (r1)*math.sin(a)*0.64+0, 460-(r1)*math.cos(a)*0.64, 500+(r2)*math.sin(a)*0.64, 460-(r2)*math.cos(a)*0.64)), fill=255, width=int(5*S if k % 5 == 0 else 2*S))
    i.paste(Image.new('RGBA', i.size, (235, 235, 245, 255)), (0, 0), m)
    for ang, ln, w, col in ((-60, 150, 14, (235, 235, 245)), (35, 200, 10, (235, 235, 245)), (150, 210, 4, (230, 150, 40))):
        a = math.radians(ang); mm = layer(); ImageDraw.Draw(mm).line(sc((500, 460, 500+ln*math.sin(a), 460-ln*math.cos(a))), fill=255, width=int(w*S))
        i.paste(Image.new('RGBA', i.size, col+(255,)), (0, 0), mm)
    fill(i, shape(lambda d: ell(d, (486, 446, 514, 474), fill=255)), (230, 230, 236), (120, 120, 128), 'd')
    finish(i, 'watch')

def guitar():
    i = bg((176, 150, 120)); shadow(i, (200, 640, 800, 700), 120)
    import math
    fill(i, shape(lambda d: (ell(d, (230, 410, 570, 700), fill=255), ell(d, (330, 330, 640, 600), fill=255), ell(d, (390, 270, 560, 420), fill=255))), (222, 150, 70), (128, 62, 20), 'd')
    fill(i, shape(lambda d: ell(d, (400, 420, 520, 540), fill=255)), (30, 18, 12), (8, 6, 4), 'd')              # sound hole
    fill(i, shape(lambda d: ell(d, (395, 415, 525, 545), outline=255, width=int(8*S))), (180, 120, 60), (90, 50, 20))
    m = shape(lambda d: d.polygon(sc((520, 330, 560, 350, 920, 130, 890, 90)), fill=255))                      # neck
    fill(i, m, (96, 60, 36), (52, 30, 18), 'd')
    fill(i, shape(lambda d: d.polygon(sc((880, 100, 960, 70, 990, 130, 910, 155)), fill=255)), (58, 34, 22), (30, 18, 10), 'd')  # headstock
    fill(i, shape(lambda d: rr(d, (400, 560, 520, 585), 6, fill=255)), (50, 30, 20), (24, 14, 8), 'h')           # bridge
    m = layer(); d = ImageDraw.Draw(m)
    for k in range(6): d.line(sc((470+k*3, 540, 930+k*4, 118+k*5)), fill=255, width=int(1.6*S))
    i.paste(Image.new('RGBA', i.size, (225, 225, 215, 255)), (0, 0), m)
    finish(i, 'guitar')

def laptop():
    i = bg((170, 190, 200)); shadow(i, (110, 560, 890, 640), 140)
    fill(i, shape(lambda d: rr(d, (210, 150, 790, 520), 18, fill=255)), (200, 202, 208), (120, 122, 130))
    fill(i, shape(lambda d: rr(d, (228, 168, 772, 502), 8, fill=255)), (10, 12, 18), (22, 26, 38))
    fill(i, shape(lambda d: rr(d, (228, 168, 772, 502), 8, fill=255)), (40, 90, 180), (230, 120, 90), 'd', 0.05)
    fill(i, shape(lambda d: d.polygon(sc((228, 168, 560, 168, 440, 502, 228, 502)), fill=255)), (28, 36, 70), (20, 20, 40), 'd', 0.0)
    fill(i, shape(lambda d: d.polygon(sc((130, 530, 870, 530, 920, 610, 80, 610)), fill=255)), (214, 216, 222), (140, 142, 150), 'v')
    m = layer(); d = ImageDraw.Draw(m)
    for r in range(4):
        for c in range(14): rr(d, (200+c*45+r*6, 545+r*12, 236+c*45+r*6, 553+r*12), 2, fill=255) if False else d.rounded_rectangle(sc((165+c*50+r*5, 540+r*15, 203+c*50+r*5, 552+r*15)), radius=int(2*S), fill=255)
    i.paste(Image.new('RGBA', i.size, (92, 94, 102, 255)), (0, 0), m)
    fill(i, shape(lambda d: rr(d, (420, 585, 580, 605), 6, fill=255)), (190, 192, 198), (120, 122, 130))
    finish(i, 'laptop')

def bike():
    i = bg((186, 190, 196)); shadow(i, (120, 700, 880, 740), 130)
    import math
    m = layer(); d = ImageDraw.Draw(m)
    for cx in (270, 740):
        d.ellipse(sc((cx-150, 580-150, cx+150, 580+150)), outline=255, width=int(14*S))
    i.paste(Image.new('RGBA', i.size, (24, 24, 26, 255)), (0, 0), m)
    m = layer(); d = ImageDraw.Draw(m)
    for cx in (270, 740):
        d.ellipse(sc((cx-136, 580-136, cx+136, 580+136)), outline=255, width=int(3*S))
        for k in range(16):
            a = math.radians(k*22.5); d.line(sc((cx, 580, cx+136*math.cos(a), 580+136*math.sin(a))), fill=255, width=int(1.2*S))
    i.paste(Image.new('RGBA', i.size, (170, 172, 178, 255)), (0, 0), m)
    def tube(p1, p2, w=16):
        return shape(lambda d: d.line(sc(p1+p2), fill=255, width=int(w*S)))
    for a, b in (((270, 580), (450, 580)), ((450, 580), (360, 370)), ((360, 370), (270, 580)), ((360, 370), (630, 360)), ((450, 580), (630, 360)), ((630, 360), (740, 580)), ((270, 580), (360, 370))):
        fill(i, tube(a, b, 18), (30, 30, 36), (170, 20, 30), 'h', 0.5)
    fill(i, tube((630, 360), (655, 300), 12), (200, 200, 205), (110, 110, 116), 'h')
    fill(i, shape(lambda d: d.line(sc((640, 292, 700, 292, 730, 330)), fill=255, width=int(10*S))), (40, 40, 44), (20, 20, 22))
    fill(i, shape(lambda d: rr(d, (320, 345, 410, 365), 8, fill=255)), (30, 30, 34), (10, 10, 12))
    fill(i, shape(lambda d: ell(d, (425, 555, 475, 605), fill=255)), (200, 200, 206), (100, 100, 108), 'd')
    finish(i, 'bike')

def book():
    i = bg((196, 178, 156)); shadow(i, (170, 560, 830, 650), 150)
    cols = [((70, 36, 40), (130, 50, 56)), ((30, 58, 74), (50, 98, 120)), ((60, 74, 40), (100, 124, 66))]
    for k, (c1, c2) in enumerate(cols):
        y = 440 - k*130
        fill(i, shape(lambda d, y=y: rr(d, (210-k*12, y, 790+k*10, y+112), 6, fill=255)), c1, c2, 'd')
        fill(i, shape(lambda d, y=y: rr(d, (236-k*12, y+14, 784+k*10, y+98), 3, fill=255)), (240, 230, 206), (206, 194, 168), 'v', 0.2)
        m = layer(); dd = ImageDraw.Draw(m)
        for t in range(14): dd.line(sc((240-k*12, y+20+t*5.2, 780+k*10, y+20+t*5.2)), fill=90, width=S)
        i.paste(Image.new('RGBA', i.size, (120, 108, 86, 255)), (0, 0), m)
        fill(i, shape(lambda d, y=y: rr(d, (214-k*12, y+10, 236-k*12, y+102), 3, fill=255)), (200, 160, 70), (140, 104, 30), 'h')
    finish(i, 'book')

def vase():
    i = bg((214, 206, 192)); shadow(i, (300, 620, 700, 690), 130)
    m = shape(lambda d: (d.polygon(sc((440, 110, 560, 110, 575, 250, 690, 400, 700, 540, 640, 650, 360, 650, 300, 540, 310, 400, 425, 250)), fill=255), ell(d, (430, 90, 570, 130), fill=255)))
    fill(i, m, (240, 244, 250), (96, 134, 178), 'h', 0.5)
    m2 = shape(lambda d: d.polygon(sc((330, 430, 680, 430, 690, 470, 322, 470)), fill=255)); i.paste(Image.new('RGBA', i.size, (30, 70, 130, 255)), (0, 0), ImageChops.multiply(m2, m))
    m3 = layer(); d = ImageDraw.Draw(m3)
    import math
    for k in range(9):
        cx = 345+k*40; d.ellipse(sc((cx-14, 520-14, cx+14, 520+14)), fill=255)
    i.paste(Image.new('RGBA', i.size, (30, 70, 130, 255)), (0, 0), ImageChops.multiply(m3, m))
    finish(i, 'vase')

def ball():
    i = bg((120, 150, 110)); shadow(i, (270, 600, 740, 690), 170, 30)
    import math
    m = shape(lambda d: ell(d, (270, 150, 730, 610), fill=255))
    fill(i, m, (250, 250, 250), (150, 150, 156), 'd', 0.2)
    pm = layer(); d = ImageDraw.Draw(pm); cx, cy = 500, 380
    def pent(cx, cy, r, rot=0): return [(cx+r*math.cos(math.radians(rot+k*72-90)), cy+r*math.sin(math.radians(rot+k*72-90))) for k in range(5)]
    d.polygon(sc([c for p in pent(cx, cy, 62) for c in p]), fill=255)
    for k in range(5):
        a = math.radians(k*72-90); px, py = cx+150*math.cos(a), cy+150*math.sin(a)
        d.polygon(sc([c for p in pent(px, py, 46, 36) for c in p]), fill=255)
        d.line(sc((cx+62*math.cos(a), cy+62*math.sin(a), px, py)), fill=255, width=int(4*S))
    i.paste(Image.new('RGBA', i.size, (28, 28, 34, 255)), (0, 0), ImageChops.multiply(pm, m))
    hl = shape(lambda d: ell(d, (330, 180, 470, 270), fill=120)).filter(ImageFilter.GaussianBlur(18*S)); i.paste(Image.new('RGBA', i.size, (255, 255, 255, 255)), (0, 0), ImageChops.multiply(hl, m))
    finish(i, 'ball')

os.makedirs(OUT, exist_ok=True)
for f in (camera, watch, guitar, laptop, bike, book, vase, ball): f(); print('rendered', f.__name__)
#this is the photos
