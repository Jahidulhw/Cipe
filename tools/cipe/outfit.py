"""Tailoring for the standing rest shape. Each longitudinal seam has
matching weights on both sides so it stays joined when the joint moves.
"""
from mesh import *
from base import DATA

def torso(p):
    z=p[2]
    for a,b,level in [('root','spine05',.956),('spine05','spine04',1.036),
                      ('spine04','spine03',1.114),('spine03','spine02',1.185),
                      ('spine02','spine01',1.302)]:
        if z<level+.04:
            return blend({a:1},{b:1},smooth((z-level+.04)/.08))
    return {'spine01':1}

def ring(a,x,y,z,c=0):
    return Vector((sin(a)*x,c-cos(a)*y,z))

def shirt(rig):
    tee=Part('Flame tee',material('Ember print',(0,0,0),.83,albedo='flame.jpg'))
    neck=Part('Rib neckline',material('Tee binding',(29,28,32),.8))
    def point(u,v):
        a=(u-.5)*tau
        front=max(cos(a),0)**3
        z=.918+v*(.584-.098*front*v**7)+(.007*sin(a*4+.9)+.003*sin(9*a))*(1-v)**6
        w,d,c=profile([(.91,.185,.128,-.031),(1.09,.177,.122,-.033),
                       (1.3,.199,.133,-.03),(1.39,.196,.114,-.018),(1.51,.142,.07,-.012)],z)
        t=smooth((v-.861)/.139)
        w=mix(w,.078,t)
        d=mix(d,.067+.023*front,t)
        c=mix(c,-.019,t)
        crease=(.003*cos(9*a+v*3)+.0035*sin(17*a+v*4))*(1-.74*front)
        crease+=.008*(1-v)**3*sin(56*v+3*cos(2*a+.2))+.002*sin(v*33+2*sin(a*4))
        p=ring(a,w+crease,d+crease,z,c)
        # Place the ink on the front only, in metres, independent of back length.
        uv=(.5+p.x/.231,.5+(z-1.228)/.252) if abs(a)<1.45 else (.01,.01)
        return p,tuple(min(.99,max(.01,t)) for t in uv),torso(p)
    tee.grid(40,32,point,True)
    for t,r in [(1,.0038),(.981,.0015)]:
        neck.tube([point(i/56,t)[0] for i in range(56)],r,6,torso,True)
    tee.finish(rig)
    neck.finish(rig)
    chain=Part('Chain',material('Silver',(186,175,159),.32,.89))
    path=[]
    for i in range(90):
        a=tau*i/90
        f=max(0,cos(a))
        path.append(ring(a,.071,.065+.042*f**4,1.51-.073*f**2,-.017))
    chain.tube(path,.00155,6,{'neck01':.28,'spine01':.72},True)
    chain.finish(rig)

def cardigan(rig):
    yarn=material('Raven knit',(40,39,44),.82,normal='knit.png')
    binding=material('Folded shawl collar',(47,46,52),.83,normal='knit.png')
    seam=Part('Knitted borders',material('Edging',(33,32,36),.88))
    coat=Part('Open cardigan',yarn)
    collar=Part('Shawl collar',binding)
    # Cross sections from thigh to neck. The front opening narrows towards the neck.
    sections=[(.735,.222,.16,-.031,.445),(.91,.221,.16,-.03,.53),(1.09,.211,.151,-.032,.538),
              (1.292,.222,.169,-.031,.49),(1.38,.24,.151,-.02,.418),
              (1.446,.235,.117,-.01,.412),(1.475,.189,.103,-.009,.46),
              (1.5,.112,.091,-.012,.69),(1.525,.084,.079,-.013,.96)]
    def pattern(u,v):
        z=.735+.79*v
        w,d,c,gap=profile(sections,z)
        a=mix(gap,tau-gap,u)+.019*sin(7*v+.7)*(1-v)
        z-=max(cos(a),0)*(.033*(1-v)**4+.02*v**7)
        z+=(.008*sin(4*a)+.004*sin(7*a+1))*(1-v)**4
        slope=.6*sin(a*2)+.48*sin(a*5+.3)
        fold=(.007*cos(12*a+2*v+slope)+.004*sin(18*a-3*v)+.004*sin(7*a+3*v))*(1-.7*v)
        # Cloth hangs in long flutes. Shorter tension folds from the armholes.
        fold+=.005*sin(5*a+15*v)*bell((v-.78)/.16)
        for h in [.63,.72,.86]:
            k=(v-h+.08*cos(a*2+.18))/.033
            fold+=.009*(bell(k)-.9*bell(k+1.2))*abs(sin(a))**3
        p=ring(a,w+fold,d+fold,z,c)
        return p,(u*4.4,v*3.6),torso(p)
    coat.grid(60,47,pattern)
    for s in (1,-1):
        def lapel(u,v):
            t=u if s==1 else 1-u
            roll=smooth((v-.394)/.48)
            width=.018+.046*roll
            p,_,g=pattern((0 if s==1 else 1)+s*t*width/1.06,v)
            p.y-=(.004+.017*roll+.017*sin(pi*t)*roll+.003*sin(pi*t))
            p.x-=s*(.004+.018*roll)*(1-t)
            p.z+=.008*t*roll
            return p,(t*.45,v*4),g
        collar.grid(8,38,lapel)
        for t in [0,1]:
            seam.tube([lapel(t,i/44)[0] for i in range(45)],.0023,5,torso)
        seam.tube([pattern((.075 if s==1 else .925)+s*.052*i/20,.203+.105*i/20)[0]
                   for i in range(21)],.006,7,torso)
    for v in [0,.028,1]:
        seam.tube([pattern(i/68,v)[0] for i in range(69)],.003,5,torso)
    coat.finish(rig)
    collar.finish(rig)
    sleeves=Part('Sleeves',yarn)
    cuffs=Part('Cuffs',binding)
    for s,side in [(1,'.L'),(-1,'.R')]:
        def arm(p):
            z=p[2]
            def b(name):return {name+side:1}
            if z<1.04:return b('lowerarm02')
            if z<1.14:return blend(b('lowerarm02'),b('lowerarm01'),smooth((z-1.04)/.1))
            if z<1.222:return blend(b('lowerarm01'),b('upperarm02'),smooth((z-1.14)/.082))
            if z<1.362:return blend(b('upperarm02'),b('upperarm01'),smooth((z-1.222)/.14))
            return blend(b('upperarm01'),b('clavicle'),smooth((z-1.362)/.11)*.79)
        def sleeve(u,v):
            a=u*tau
            z=.887+.585*v
            cx,cy,w,d=profile([(.887,.279,-.091,.043,.049),(.947,.28,-.079,.05,.052),
              (.975,.282,-.068,.062,.068),(1.084,.28,-.034,.07,.075),
              (1.165,.274,-.003,.074,.082),(1.26,.254,-.009,.073,.084),
              (1.35,.221,-.015,.085,.091),(1.416,.201,-.015,.078,.085),
              (1.457,.193,-.009,.058,.066),(1.472,.179,-.008,.013,.02)],z)
            d1=.003*cos(6*a+v*7+s)+.003*sin(4*a-4*v)
            for j,(h,tilt) in enumerate([(.139,.014),(.19,-.014),(.27,.034),(.394,.041),
                                         (.46,-.049),(.5,.063),(.605,.07),(.778,.063)]):
                k=(v-h+tilt*sin(a+j*.65+s*.36)+.012*sin(2*a+j))/.023
                d1+=.012*(bell(k)-.77*bell(k+.99))*(.6+.4*cos(a*2+j))
            d1*=smooth((v-.093)/.057)*smooth((1-v)/.092)
            z+=.006*cos(a+.35)*(1-v)**5
            p=ring(a,w+d1,d+d1,z,cy)
            p.x+=s*cx
            return p,(u*2,v*3),arm(p)
        sleeves.grid(24,40,sleeve,True)
        def cuff(u,v):
            p,t,g=sleeve(u,v*.107)
            return p+ring(u*tau,.002,.002,0),(u*4,v*.2),g
        cuffs.grid(28,4,cuff,True)
        for v in [0,1]:
            seam.tube([cuff(i/28,v)[0] for i in range(28)],.0024,5,arm,True)
    sleeves.finish(rig)
    cuffs.finish(rig)
    seam.finish(rig)

def trousers(rig,points,weights):
    # The MakeHuman clothing helper supplies the toe box, heel and instep.
    socks=Part('Socks',material('Sock yarn',(44,43,48),.9,normal='knit.png'))
    mapping={}
    for row in (DATA/'3dobjs/base.obj').read_text().splitlines():
        if row.startswith('g '):group=row.split()[1]
        if not row.startswith('f ') or group!='helper-tights':continue
        face=[int(v.split('/')[0])-1 for v in row.split()[1:]]
        if min(points[i][2] for i in face)>.213:continue
        for i in face:
            if i not in mapping:
                p=points[i].copy()
                p[2]=max(0,p[2]+.0049)
                mapping[i]=socks.vertex(p,weights[i])
        socks.face([mapping[i] for i in face],[(points[i][0]*7,(points[i][2]-points[i][1])*7) for i in face])
    sock=socks.finish(rig)
    sub=sock.modifiers.new('Heel rounding','SUBSURF')
    sub.levels=sub.render_levels=1
    bpy.context.view_layer.objects.active=sock
    bpy.ops.object.modifier_move_up(modifier=sub.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)
    legs=Part('Trousers',material('Cotton twill',(29,29,34),.78,normal='knit.png'))
    hems=Part('Trouser seams',material('Welt',(33,32,36),.87))
    for s,side in [(1,'.L'),(-1,'.R')]:
        def leg(p):
            z=p[2]
            def b(name):return {name+side:1}
            if z<.43:return blend(b('lowerleg02'),b('lowerleg01'),smooth((z-.2)/.2))
            if z<.65:return blend(b('lowerleg01'),b('upperleg02'),smooth((z-.455)/.105))
            if z<.85:return blend(b('upperleg02'),b('upperleg01'),smooth((z-.712)/.11))
            return blend(b('upperleg01'),{'root':1},smooth((z-.85)/.131))
        def point(u,v):
            a=tau*u
            z=.105+.897*v
            cx,cy,w,d=profile([(.105,.15,-.015,.057,.059),(.165,.148,-.009,.067,.073),
                (.36,.136,-.004,.076,.082),(.51,.13,-.02,.074,.082),(.63,.12,-.027,.081,.093),
                (.76,.104,-.033,.094,.112),(.845,.092,-.024,.105,.124),
                (.947,.083,-.018,.107,.13),(1.002,.08,-.018,.09,.112)],z)
            f=.0035*sin(7*a+6*v+s)+.002*cos(4*a-2*v)
            for i,h in enumerate([.047,.104,.174,.32,.394,.44,.486,.544,.704,.782]):
                shift=.016+.022*min(1,h*5)
                t=(v-h+shift*sin(a+.84*i+.21*s)+.007*sin(3*a+2*i))/.024
                f+=.011*(bell(t)-.64*bell(t+1.15))*(.59+.41*cos(2*a+i+.3*s))
            p=ring(a,w+f,d+f,z+.009*cos(a)*(1-v)**5,cy)
            p.x+=s*cx
            return p,(u*2.4,v*4.2),leg(p)
        legs.grid(26,51,point,True)
        for v in [0,.017]:
            hems.tube([point(i/30,v)[0] for i in range(30)],.0026,6,leg,True)
        hems.tube([point(.25*s,i/50)[0] for i in range(51)],.0019,5,leg)
    legs.finish(rig)
    hems.finish(rig)
