"""Generate material maps for export. Run with Python, Pillow and NumPy.
Only MakeHuman system assets and mathematical patterns enter the texture pipeline.
"""
from math import pi, sin, cos
import random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from base import WORK

rand = random.Random(440)
rng = np.random.default_rng(440)

def noise(size, n):
    field = rng.standard_normal((n, n), dtype=np.float32)
    return np.asarray(Image.fromarray(field).resize((size, size), Image.Resampling.BICUBIC))

def write(name, data, **kwargs):
    Image.fromarray(np.clip(data, 0, 255).astype('uint8')).save(WORK / name, **kwargs)

def complexion():
    # Blend the two CC0 male skin maps, attenuate the light baked into the
    # second one, then add fine variation and a warmer undertone.
    def skin(folder):
        file = next((WORK/'system/skins'/folder).glob('*.png'))
        return np.asarray(Image.open(file), dtype=np.float32)
    n = 2048
    skinmap = skin('young_caucasian_male2')*.68 + skin('young_caucasian_male')*.32
    grain = 1.45*noise(n,n) + 1.15*noise(n,550) + noise(n,120)
    skinmap *= [.939, .897, .893]
    skinmap += grain[:, :, None]
    rough = 139 + 3.2*grain + 10*noise(n,76)
    # The face UV island is rotated clockwise relative to the atlas.
    yy, xx = np.mgrid[:560, :608]
    x = (1339-780-yy)-281
    a = abs(x)
    def spot(u, v, w, h):
        return np.exp(-((a-u)/w)**2 - ((xx-v)/h)**2)
    face = skinmap[780:1340,1440:2048]
    face += spot(70,294,39,20)[:,:,None]*[13,9,10]
    # Follow the lower lid margin in the rotated UV island. This narrow
    # contact shadow keeps the rim from catching a bright stripe of light.
    rim = 287-.012*(a-68)**2
    lid = np.exp(-((a-68)/21)**4 - ((xx-rim)/3.7)**2)
    face -= lid[:,:,None]*[51,49,42]
    face -= spot(70,255,44,16)[:,:,None]*[10,13,10]
    face -= spot(56,237,33,8)[:,:,None]*[43,38,31]
    face -= spot(99,326,45,32)[:,:,None]*[2,8,6]
    face += spot(0,422,44,24)[:,:,None]*[4,0,5]
    shadow = spot(24,384,28,13)+spot(46,403,13,15)+spot(5,514,58,25)+.45*spot(0,466,14,9)
    face -= shadow[:,:,None]*[42,30,23]
    rough[780:1340,1440:2048] -= 29*spot(0,330,42,48)+24*spot(0,424,50,24)+20*spot(0,204,85,44)
    # Irregular dimples at texel scale. V increases up the image in Blender.
    pores = np.minimum(noise(n,n)+.28*noise(n,780),-.35)
    pores[780:1340,1440:] *= 1+.45*spot(45,326,100,44)
    dy, dx = np.gradient(pores)
    write('pores.png', np.stack((128-8*dx,128+8*dy,255-.3*(dx*dx+dy*dy)),axis=2))
    # Black knit, jeans and socks entirely replace the covered portion.
    write('skin.jpg', skinmap, quality=96, subsampling=0)
    write('rough.png', np.asarray(Image.fromarray(rough.astype('float32')).resize((1024,1024))))
    eye = np.array(Image.open(WORK/'system/eyes/materials/brown_eye.png').convert('RGB'),dtype='float32')
    eye *= [.98,.94,.92]
    write('brown.png', eye)

def locks():
    # Each column is a different lock, ranging from dense underlayers to wisps.
    # Strands thin out independently. Transparent margins keep mipmaps clean.
    N = 2048
    atlas = Image.new('RGBA',(N,N),(21,18,18,0))
    draw = ImageDraw.Draw(atlas)
    for j,count in enumerate([310,245,198,148,108,76,48,22]):
        for i in range(count):
            off = rand.uniform(-1,1)
            start = rand.uniform(-.08,.06)
            end = rand.uniform(.65,.999)-abs(off)**2*rand.uniform(.02,.17)
            phase, slope = rand.random()*6, rand.uniform(-.11,.11)
            glow = rand.choice([0,1,2,5,11,17,23]) + rand.gauss(0,3)
            l = round(14+glow+4*cos(off*18))
            path=[]
            for k in range(51):
                t=k/50
                h=start+(end-start)*t
                x=off*(.72+.14*sin(t*pi)-.07*t**4)+.09*sin(phase+7*t)+slope*(t-.45)
                path.append((j*256+128+121*x,N*h))
            draw.line(path, (l+2,l,l+1,rand.randrange(160,256)),width=rand.choice([1,1,2,2,3]))
    atlas.save(WORK/'hair.png')
    pixels=np.asarray(atlas).astype('float32')
    dx=np.gradient(pixels[:,:,0]*.5+pixels[:,:,3]*.027,axis=1)
    write('strand.png', np.stack((128+dx*9,128+dx*0,254-dx**2*.36),axis=2))

def textile():
    n = 512
    y,x=np.mgrid[:n,:n]*2*pi/n
    yarn = 3*np.sin(48*x+1.7*np.sin(42*y)) + 1.6*np.sin(84*y) + 2*noise(n,n)
    dy,dx=np.gradient(yarn)
    write('knit.png', np.stack((128-4*dx,128+4*dy,254-0.09*(dx*dx+dy*dy)),axis=2))

def print_tee():
    # Original three-ink flame. Cubic paths in a 100 x 100 design square.
    n=1024
    albedo=Image.new('RGB',(n,n),(24,23,26))
    draw=ImageDraw.Draw(albedo)
    def shape(color,start,*curves):
        pts=[np.array(start)]
        for curve in curves:
            a=pts[-1]
            b,c,d=np.reshape(curve,(3,2))
            for t in np.linspace(0,1,40):
                pts.append((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d)
        draw.polygon([tuple(p*(n/100)) for p in pts],color)
    ember=(189,49,35)
    orange=(246,107,40)
    gold=(255,197,101)
    shape(ember,(47,94),(22,88,3,71,14,46),(15,58,26,60,22,48),
          (17,33,30,26,28,19),(42,28,28,39,39,44),
          (48,34,32,20,54,4),(48,22,71,24,61,41),(76,36,69,22,77,17),
          (73,34,93,37,80,56),(87,55,88,47,92,46),(92,70,78,88,55,93),
          (79,78,51,77,59,63),(36,76,56,86,47,94))
    shape(orange,(41,88),(18,78,32,65,20,57),(26,56,28,61,32,62),
          (35,55,24,48,29,37),(32,49,48,46,43,58),(58,47,40,42,49,24),
          (47,36,63,41,55,53),(68,48,62,40,74,35),(68,45,85,48,69,65),
          (75,65,78,60,81,58),(77,73,73,77,66,81),(77,64,54,65,64,53),
          (48,60,46,68,45,76),(42,71,41,66,43,63),(32,69,34,81,41,88))
    shape(gold,(41,80),(32,65,53,64,50,49),(61,59,37,67,41,80))
    shape(gold,(70,71),(65,64,59,67,71,48),(68,57,78,56,70,71))
    for x,y,k in [(15,32,1.2),(62,11,.87),(35,14,.62),(85,31,.75),(16,79,.6),(79,82,.55)]:
        shape(orange,(x,y),(x+6*k,y+6*k,x,y+8*k,x,y+11*k),(x-5*k,y+4*k,x+2*k,y+4*k,x,y))
    data=np.array(albedo,dtype='float32')
    flecks=noise(n,n)+noise(n,225)*.72+noise(n,65)*.38
    data[flecks>2.08]=[26,24,28]
    data+=flecks[:,:,None]*1.35
    write('flame.jpg',data,quality=94)

if __name__=='__main__':
    complexion()
    locks()
    textile()
    print_tee()
