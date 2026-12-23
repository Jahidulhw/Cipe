"""Groomed, UV-mapped ribbon locks. Paths are measured in mm relative to
the 1.5 m plane, with Y negative toward the face. No solid cap.
"""
import random
from mesh import *


def spline(path, t):
    pos=t*(len(path)-1)
    i=min(int(pos),len(path)-2)
    f=pos-i
    a,b,c,d=[path[max(0,min(j,len(path)-1))] for j in range(i-1,i+3)]
    return b.lerp(c,smooth(f))+.5*f*(1-f)*((1-f)*(c-a)-f*(d-b))


def hair(rig):
    rng=random.Random(247)
    rand=rng.uniform
    mat=material('Black strands',(0,0,0),.59,albedo='hair.png',normal='strand.png',alpha=True)
    # A depth-writing cutout avoids layer sorting artifacts in glTF viewers.
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bs=nodes.get('Principled BSDF')
    bs.inputs['IOR'].default_value=1.35
    bs.inputs['Specular IOR Level'].default_value=.36
    cutoff=nodes.new('ShaderNodeMath')
    cutoff.operation='GREATER_THAN'
    cutoff.inputs[1].default_value=.32
    links.new(bs.inputs['Alpha'].links[0].from_socket,cutoff.inputs[0])
    links.new(cutoff.outputs[0],bs.inputs['Alpha'])
    hair=Part('Layered hair cards',mat)
    loose=Part('Flyaways',material('Single hairs',(34,29,27),.52))

    def lock(coords, width, col, front=0):
        path=[Vector(p) for p in coords]
        phase=rand(0,tau)
        twist=rand(-.26,.26)
        def frame(t):
            p=spline(path,t)
            d=(spline(path,min(1,t+.006))-spline(path,max(0,t-.006))).normalized()
            radial=Vector((p.x,(p.y+53)*.8,max(0,p.z-175))).normalized()
            normal=radial.lerp(Vector((0,-1,.28)),front)
            b=d.cross(normal).normalized()
            n=b.cross(d).normalized()
            angle=.16*sin(6*t+phase)+twist*t
            tangent=b*cos(angle)+n*sin(angle)
            p+=b*(2*sin(8*t+phase)+1.6*t*sin(14*t+phase))
            return p,tangent,n
        k=18 if col<5 else 14
        frames=[frame(j/k) for j in range(k+1)]
        def point(u,t):
            p,b,n=frames[round(t*k)]
            w=width*(.54+.5*sin(t*pi*.91)**.65-.18*t**6)
            s=u-.5
            offset=b*(w*s)+n*(w*(.06-.38*s*s))
            co=(p+offset)*.001+Vector((0,0,1.5))
            return co,((col+.018+.964*u)/8,1-.996*t),None
        hair.grid(3 if col<5 else 2,k,point)
        if rng.random()<.61:
            lift=rand(2,10)
            start=rand(.05,.64)
            reach=rand(.22,.63)
            side=rand(-.44,.44)
            def fly(u,v):
                t=start+v*reach
                p,b,n=frame(min(1,t))
                p+=n*(lift*sin(v*2.54)+2)+b*(width*side+sin(v*5+phase)*2)
                if t>1:p+=(path[-1]-path[-2])*(t-1)*3
                p+=b*((u-.5)*.18*(1-v*.82))
                return p*.001+Vector((0,0,1.5)),(u,v),None
            loose.grid(1,11,fly)

    # Nape. The lower layer finishes against the neck. Successively shorter
    # locks break the outline behind the ears and curl out above the collar.
    for layer,count in enumerate([23,20,17,14]):
        for i in range(count):
            a=2.95*((i+rand(.03,.97))/count-.5)
            x=sin(a)
            y=cos(a)
            h=rand(-8,13)+layer*3
            end=rand(-29,-9)+layer*25+13*abs(x)
            sweep=rand(-14,14)
            bend=rand(-13,13)
            lock([(x*32,-42+y*46,248+h*.5),
                  (x*59,-42+y*78,245+h),
                  (x*86,-41+y*103,210+h),
                  (x*97,-37+y*107,161+h),
                  (x*94+sweep*.4,-27+y*93+h*.28,112+.26*end),
                  (x*86+sweep,-21+y*77+h*.5,61+.48*end),
                  (x*103+sweep+bend,-18+y*90+rand(-13,18),end)],
                 rand(23,37),rng.randint(layer,min(7,layer+2)))
    for s in (-1,1):
        # Crown and sides. The root line runs front to back and wanders off
        # centre. The ear area is compressed under the headset pads.
        for layer,count in enumerate([16,14,12,10]):
            for i in range(count):
                q=(i+rand(.01,.99))/count
                y=-129+q*150
                a=sin(q*pi)
                h=layer*3+rand(-3,5)
                peak=259+21*a+h*.83
                x=3+3*sin(4*q)+rand(-6,4)
                top=y+rand(-6,6)
                dy=rand(-15,15)
                end=rand(17,53)+layer*21+17*(1-q)
                lock([(x,top,peak-13),
                      (s*25+x,top-4,peak+2),
                      (s*(60+rand(-5,4)),y+2,peak-15),
                      (s*(85+h*.38),y+3,220+h-9*(1-a)),
                      (s*(93+rand(-4,5)),y+dy*.4,176+h),
                      (s*(91+rand(-5,6)),y+dy,129+end*.27),
                      (s*(83+rand(-6,10)),y+dy+9,74+end*.58),
                      (s*rand(63,102),y+dy+rand(-8,28),end)],
                     rand(21,33),rng.randint(layer,min(7,layer+3)))
        # Curtains coming forward from the part, sweeping round the brow.
        # Keep a few longer pieces against the cheek on the heavy side.
        for layer,count in enumerate([13,12,9,7]):
            for i in range(count):
                q=(i+rand(.02,.98))/count
                h=layer*3.6+rand(-4,3)
                x=9+rand(-4,4)
                long=1 if s<0 else 0
                edge=rand(-8,8)
                end=138-65*q-18*long+rand(-13,15)+layer*6
                lock([(x,-129+32*q,241+11*q+h),
                      (x+s*(10+21*q),-150+27*q,234+12*q+h),
                      (x+s*(16+35*q),-165+19*q-h*.6,206+16*q+h),
                      (s*(34+36*q+edge*.32),-169+25*q-h*.63,185+14*q+h),
                      (s*(56+33*q+edge*.6),-159+34*q-h*.5,166+12*q+h),
                      (s*(65+22*q+edge),-142+41*q-h*.5,(end+167)*.5),
                      (s*(60+24*q+edge),-127+44*q+rand(-10,7),end)],
                     rand(14,27),min(7,layer+rng.randint(0,3)),.5)
        # Broken inner edge and a few fine strands across the forehead.
        for i in range(9):
            q=i/8
            h=rand(-4,9)
            x=rand(0,6)
            lock([(x,-133,244),(x+s*10,-159,239+h),
                  (x+s*(16+7*q),-174,213+h),
                  (s*(32+14*q),-175,190+h),
                  (s*(44+19*q),-166,165+h),
                  (s*(49+20*q),-155,rand(129,163))],
                 rand(6,14),rng.choice([5,6,7]),.68)
        for i in range(14):
            q=i/13
            lock([(3,-119+23*q,249),(s*24,-141+q*22,246+12*q),
                  (s*54,-144+q*35,226+22*q),(s*75,-132+q*24,197+18*q),
                  (s*86,-115+15*q,155),(s*82,-106+q*33,112),
                  (s*rand(69,88),-91+q*27,rand(39,89))],
                  rand(19,29),rng.randint(0,4))
        # Diagonal wisps over the whorl soften the change in flow direction.
        for i in range(12):
            q=i/11
            lock([(s*rand(-10,20),-58+q*45,276),
                  (s*(10+20*q),-22+q*21,282-13*q),
                  (s*(11+41*q),15,271-17*q),
                  (s*63*q,51-25*q,241),
                  (s*77*q,67-33*q,194),
                  (s*85*q,67-42*q,126+rand(-21,34))],
                 rand(20,30),rng.randint(1,6))
        for i in range(13):
            q=i/12
            x=s*(40+45*q)
            y=46-92*q
            lock([(x,y,166),(x*1.05,y+7,123),
                  (x*1.04,y+rand(1,15),70),(x*1.01,y+6,29),
                  (x*1.13,y+rand(7,20),rand(-29,6))],
                 rand(19,26),rng.randint(1,4))
        # Isolated curls, with an asymmetric sweep over the edge of the brow.
        for i in range(13):
            q=i/12
            h=rand(-6,4)
            x=rand(5,13)
            lock([(x,-145,227+h),
                  (x+s*(4+8*q),-170,209+12*q+h),
                  (x+s*(14+16*q),-179,193+9*q+h),
                  (x+s*(27+17*q),-175,179+9*q+h),
                  (x+s*(42+15*q),-165,163+15*q+h),
                  (x+s*(53+11*q),-151,rand(131,156))],
                 rand(6,11),rng.choice([4,6,7]),.72)
        # Close the roots at the crown without covering the part itself.
        for i in range(8):
            y=-116+12*i
            lock([(s*2,y,249+12*i/8),(s*15,y+6,261+13*i/8),
                  (s*40,y+9,256+11*i/8),(s*75,y,228),
                  (s*88,y-4,186),(s*91,y,144)],29,rng.choice([0,1]))
    hair.finish(rig)
    loose.finish(rig)
