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
    skinmap *= [.924, .869, .846]
    skinmap += grain[:, :, None]
    rough = 139 + 3.2*grain + 10*noise(n,76)
    # The face UV island is rotated clockwise relative to the atlas.
    yy, xx = np.mgrid[:560, :608]
    x = (1339-780-yy)-281
    a = abs(x)
    def spot(u, v, w, h):
        return np.exp(-((a-u)/w)**2 - ((xx-v)/h)**2)
    face = skinmap[780:1340,1440:2048]
    face -= (spot(72,281,49,28)+spot(70,255,44,16))[:,:,None]*[10,13,10]
    face -= spot(99,326,45,32)[:,:,None]*[2,9,6]
    face += spot(0,422,44,24)[:,:,None]*[4,0,5]
    shadow = spot(24,384,28,13)+spot(46,403,13,15)+spot(5,514,58,25)+.45*spot(0,466,14,9)
    face -= shadow[:,:,None]*[34,25,18]
    rough[780:1340,1440:2048] -= 34*spot(0,330,42,48)+24*spot(0,424,50,24)+20*spot(0,204,85,44)
    # Irregular dimples at texel scale. V increases up the image in Blender.
    pores = np.minimum(noise(n,n)+.28*noise(n,780),-.35)
    pores[780:1340,1440:] *= 1+.45*spot(45,326,100,44)
    dy, dx = np.gradient(pores)
    write('pores.png', np.stack((128-8*dx,128+8*dy,255-.3*(dx*dx+dy*dy)),axis=2))
    # Black knit, jeans and socks entirely replace the covered portion.
    write('skin.jpg', skinmap, quality=96, subsampling=0)
    write('rough.png', rough)
    eye = np.array(Image.open(WORK/'system/eyes/materials/brown_eye.png').convert('RGB'),dtype='float32')
    eye *= [.88,.855,.87]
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
    # Three nested, hand-shaped tongues with a ripped ink halftone.
    n=2048
    y,x=np.mgrid[:n,:n]/n
    u=(x-.5)*2
    data=np.empty((n,n,3),dtype='float32')
    data[:]=[24,23,26]
    flecks=noise(n,n)+noise(n,310)*.9+noise(n,90)*.45
    mask=np.zeros_like(u)
    for layer,color in enumerate([[154,42,23],[232,83,29],[255,170,64],[255,217,142]]):
        edge=.055*layer
        field=np.zeros_like(u)-1
        for i,(px,top,width) in enumerate([(-.75,.31,.14),(-.52,.12,.21),(-.27,.23,.14),(-.09,.028,.23),(.18,.19,.17),(.42,.10,.19),(.70,.26,.15)]):
            t=(y-top-edge*1.55)/(.72-top)
            shift=(.05+.03*sin(i*15))*np.sin(t*7+i*13+layer*.36)*np.maximum(0,1-t)
            w=width*(.91-.12*layer)*(np.clip(t,0,1)**.55)*(.94+.25*np.sin(9*t+i))
            field=np.maximum(field, np.minimum(t, w-abs(u-px*(1-.4*t**2)+shift)))
        field=np.minimum(field, .91-y-u*u*.54-.045*np.sin(16*u+1.4*layer)-edge)
        field=np.minimum(field, y-.025)
        ink=(field+.009*flecks>0)&(flecks<2.12)&(y<.94)
        data[ink]=color
    data+=flecks[:,:,None]*1.25
    write('flame.jpg',data,quality=95)

if __name__=='__main__':
    complexion()
    locks()
    textile()
    print_tee()
