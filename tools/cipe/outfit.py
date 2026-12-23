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
        w,d,c=profile([(.91,.202,.14,-.034),(1.09,.193,.134,-.033),
                       (1.3,.199,.133,-.03),(1.39,.196,.126,-.022),(1.51,.142,.086,-.012)],z)
        t=smooth((v-.906)/.094)
        w=mix(w,.079,t)
        d=mix(d,.079+.016*front,t)
        c=mix(c,-.019,t)
        crease=(.003*cos(9*a+v*3)+.0035*sin(17*a+v*4))*(1-.74*front)
        crease+=.005*(1-v)**3*sin(49*v+3*cos(2*a+.2))+.002*sin(v*33+2*sin(a*4))
        p=ring(a,w+crease,d+crease,z,c)
        # Place the ink on the front only, in metres, independent of back length.
        uv=(.5+p.x/.225,.5+(z-1.233)/.252) if abs(a)<1.45 else (.01,.01)
        return p,tuple(min(.99,max(.01,t)) for t in uv),torso(p)
    tee.grid(40,32,point,True)
    for t,r in [(1,.0038),(.981,.0015)]:
        neck.tube([point(i/56,t)[0] for i in range(56)],r,6,torso,True)
    tee.finish(rig)
    neck.finish(rig)
    chain=Part('Chain',material('Silver',(206,197,181),.26,.91))
    path=[]
    for i in range(90):
        a=tau*i/90
        f=max(0,cos(a))
        path.append(ring(a,.071,.065+.042*f**4,1.51-.073*f**2,-.017))
    chain.tube(path,lambda t:.0011+.00034*cos(89*pi*t),6,{'neck01':.28,'spine01':.72},True)
    chain.finish(rig)

def cardigan(rig):
    yarn=material('Raven knit',(40,39,44),.82,normal='knit.png')
    binding=material('Folded shawl collar',(47,46,52),.83,normal='knit.png')
    seam=Part('Knitted borders',material('Edging',(33,32,36),.88))
    coat=Part('Open cardigan',yarn)
    collar=Part('Shawl collar',binding)
    # Cross sections from thigh to neck. The front opening narrows towards the neck.
    sections=[(.735,.231,.169,-.031,.445),(.91,.227,.17,-.03,.53),(1.09,.221,.166,-.032,.538),
              (1.292,.217,.159,-.031,.49),(1.38,.239,.15,-.02,.418),
              (1.42,.235,.132,-.014,.41),(1.462,.189,.114,-.01,.46),
              (1.496,.127,.095,-.012,.64),(1.525,.082,.076,-.013,.86)]
    def pattern(u,v):
        z=.735+.79*v
        w,d,c,gap=profile(sections,z)
        a=mix(gap,tau-gap,u)+.019*sin(7*v+.7)*(1-v)
        z-=max(cos(a),0)*(.033*(1-v)**4+.028*v**7)
        z-=.010*abs(sin(a))**3*bell((v-.92)/.073)
        z+=(.008*sin(4*a)+.004*sin(7*a+1))*(1-v)**4
        slope=.6*sin(a*2)+.48*sin(a*5+.3)
        fold=(.007*cos(12*a+2*v+slope)+.004*sin(18*a-3*v)+.004*sin(7*a+3*v))*(1-.7*v)
        # Cloth hangs in long flutes. Shorter tension folds from the armholes.
        fold+=.005*sin(5*a+15*v)*bell((v-.78)/.16)+.003*sin(21*a+5*v+2*sin(4*a))
        fold+=.005*bell((v-.955)/.05)
        for h in [.63,.72,.86]:
            k=(v-h+.08*cos(a*2+.18))/.033
            fold+=.009*(bell(k)-.9*bell(k+1.2))*abs(sin(a))**3
        fold*=1-.8*smooth((v-.91)/.09)
        p=ring(a,w+fold,d+fold,z,c)
        return p,(u*4.4,v*3.6),torso(p)
    coat.grid(60,47,pattern)
    for s in (1,-1):
        def lapel(u,v):
            t=u if s==1 else 1-u
            roll=smooth((v-.394)/.48)
            turn=smooth((v-.856)/.144)
            width=.018+.046*roll+.023*turn
            p,_,g=pattern((0 if s==1 else 1)+s*t*width/1.06,v)
            p.y-=(.004+.017*roll+.017*sin(pi*t)*roll+.003*sin(pi*t))*(1-.86*turn)
            p.x-=s*(.004+.018*roll)*(1-t)*(1-turn)
            p.x+=s*.012*turn*sin(pi*t)
            p.z+=.008*t*roll+.006*turn*sin(pi*t)
            return p,(t*.45,v*4),g
        collar.grid(9,47,lapel)
        for t in [0,1]:
            seam.tube([lapel(t,i/44)[0] for i in range(45)],.0023,5,torso)
        seam.tube([pattern((.075 if s==1 else .925)+s*.052*i/20,.203+.105*i/20)[0]
                   for i in range(21)],.006,7,torso)
    def neckline(u,v):
        # Fold the top edge over and ease it into the inside of the collar.
        p,_,g=pattern(u,1)
        a=.86+(tau-1.72)*u
        fold=.007*sin(v*pi)
        p+=ring(a,fold,fold,.002-.018*v+.005*sin(pi*v))
        return p,(u*2,v*.22),g
    collar.grid(60,5,neckline)
    for v in [0,.028]:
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
            z=.887+.558*v
            cx,cy,w,d=profile([(.887,.276,-.084,.042,.048),(.947,.278,-.077,.047,.052),
              (.975,.279,-.065,.06,.064),(1.084,.28,-.034,.064,.072),
              (1.165,.269,-.003,.07,.08),(1.26,.248,-.009,.069,.079),
              (1.35,.229,-.015,.075,.083),(1.397,.206,-.015,.073,.082),
              (1.428,.185,-.009,.052,.06),(1.445,.156,-.008,.018,.027)],z)
            cy+=s*.009*(1-v)**2
            d1=.003*cos(6*a+v*7+s)+.003*sin(4*a-4*v)
            for j,(h,tilt) in enumerate([(.153,.017),(.225,-.023),(.31,.052),(.415,.056),
                                         (.47,-.064),(.565,.07),(.68,.08),(.812,.064)]):
                k=(v-h+tilt*sin(a+j*.89+s*.6)+.015*sin(2*a+j))/.029
                d1+=.008*(bell(k)-.8*bell(k+.99))*(.54+.46*cos(a*2+j))
            d1*=smooth((v-.093)/.057)*smooth((1-v)/.092)
            z+=.006*cos(a+.35)*(1-v)**5
            p=ring(a,w+d1,d+d1,z,cy)
            p.x+=s*cx
            return p,(u*2,v*3),arm(p)
        sleeves.grid(28,56,sleeve,True)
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
    subdivide(socks.finish(rig))
    legs=Part('Trousers',material('Cotton twill',(37,36,41),.78,normal='knit.png'))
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
                (.947,.083,-.01,.098,.112),(1.002,.08,-.01,.09,.107)],z)
            f=.0035*sin(7*a+6*v+s)+.002*cos(4*a-2*v)
            for i,h in enumerate([.047,.104,.174,.32,.394,.44,.486,.544,.704,.782]):
                shift=.016+.022*min(1,h*5)
                t=(v-h+shift*sin(a+.84*i+.21*s)+.007*sin(3*a+2*i))/.024
                f+=.009*(bell(t)-.64*bell(t+1.15))*(.59+.41*cos(2*a+i+.3*s))
            p=ring(a,w+f,d+f,z+.009*cos(a)*(1-v)**5,cy)
            p.x+=s*cx
            # Taper the covered waist away from the back of the tee.
            waist=smooth((z-.858)/.059)
            p.x*=1-.08*waist
            p.y-=.033*waist*smooth((p.y+.015)/.055)
            return p,(u*2.4,v*4.2),leg(p)
        legs.grid(26,51,point,True)
        for v in [0,.017]:
            hems.tube([point(i/30,v)[0] for i in range(30)],.0026,6,leg,True)
        hems.tube([point(.25*s,i/50)[0] for i in range(51)],.0019,5,leg)
    legs.finish(rig)
    hems.finish(rig)
