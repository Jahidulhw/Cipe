"""Tailoring for the standing rest shape. Each longitudinal seam has
matching weights on both sides so it stays joined when the joint moves.
"""
from mesh import *
from base import DATA

def torso(p):
    z=p[2]
    # Share the trousers' hip bend on both layers and their trim. Blend
    # between the legs along the centre back so the hem stays continuous.
    if z<.996:
        left=smooth(.5+p.x/.18)
        hips=blend({'upperleg01.L':left,'upperleg01.R':1-left},{'root':1},smooth((z-.85)/.131))
        return blend(hips,{'spine05':1},smooth((z-.916)/.08))
    for a,b,level in [('spine05','spine04',1.036),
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
        w,d,c=profile([(.91,.19,.14,-.034),(1.09,.173,.133,-.033),
                       (1.26,.162,.125,-.027),(1.38,.169,.117,-.021),(1.51,.131,.086,-.012)],z)
        t=smooth((v-.906)/.094)
        w=mix(w,.079,t)
        d=mix(d,.079+.016*front,t)
        c=mix(c,-.019,t)
        crease=(.003*cos(9*a+v*3)+.0035*sin(17*a+v*4))*(1-.74*front)
        crease+=.005*(1-v)**3*sin(49*v+3*cos(2*a+.2))+.002*sin(v*33+2*sin(a*4))
        p=ring(a,w+crease,d+crease,z,c)
        # Place the ink on the front only, in metres, independent of back length.
        uv=(.5+p.x/.225 if abs(a)<1.45 else .01,.5+(z-1.233)/.252)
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
        path.append(ring(a,.071,.071+.036*f**4,1.51-.073*f**2,-.017))
    chain.tube(path,lambda t:.0011+.00034*cos(89*pi*t),6,{'spine01':1},True)
    chain.finish(rig)

def cardigan(rig):
    yarn=material('Raven knit',(40,39,44),.82,normal='knit.png')
    binding=material('Folded shawl collar',(47,46,52),.83,normal='knit.png')
    seam=Part('Knitted borders',material('Edging',(33,32,36),.88))
    coat=Part('Open cardigan',yarn)
    collar=Part('Shawl collar',binding)
    # Cross sections from thigh to neck. The front opening narrows towards the neck.
    hem=.78
    sections=[(hem,.212,.166,-.029,.445),(.91,.205,.17,-.03,.53),(1.09,.19,.159,-.032,.538),
              (1.25,.184,.149,-.027,.49),(1.36,.196,.142,-.02,.45),
              (1.42,.201,.127,-.014,.44),(1.46,.198,.11,-.01,.46),
              (1.48,.176,.103,-.01,.5),(1.505,.11,.089,-.012,.69),(1.525,.082,.076,-.013,.86)]
    def pattern(u,v):
        z=mix(hem,1.525,v)
        w,d,c,gap=profile(sections,z)
        a=mix(gap,tau-gap,u)+.019*sin(7*v+.7)*(1-v)
        z-=max(cos(a),0)*(.033*(1-v)**4+.028*v**7)
        z-=.006*abs(sin(a))**3*bell((v-.92)/.073)
        z+=(.008*sin(4*a)+.004*sin(7*a+1))*(1-v)**4
        slope=.6*sin(a*2)+.48*sin(a*5+.3)
        fold=(.007*cos(12*a+2*v+slope)+.004*sin(18*a-3*v)+.004*sin(7*a+3*v))*(1-.7*v)
        # Cloth hangs in long flutes. Shorter tension folds from the armholes.
        fold+=.005*sin(5*a+15*v)*bell((v-.78)/.16)+.003*sin(21*a+5*v+2*sin(4*a))
        for h in [.63,.72,.86]:
            k=(v-h+.08*cos(a*2+.18))/.033
            fold+=.009*(bell(k)-.9*bell(k+1.2))*abs(sin(a))**3
        fold*=1-.8*smooth((v-.91)/.09)
        fold*=1-.7*abs(sin(a))**4
        p=ring(a,w+fold,d+fold,z,c)
        return p,(u*4.4,v*3.6),torso(p)
    # Round the sides of two 12 x 10 openings in the panel grid. Sample
    # these same 44 edges for the sleeve caps, including the spine weights.
    # Centre the opening high enough that the shoulder runs out along
    # the clavicle before it rounds over the top of the arm.
    row=39
    def panel(u,v):
        centre=13 if u<.5 else 47
        x,y=(u*60-centre)/6,(v*47-row)/5
        r=max(abs(x),abs(y))
        if 0<r<1.6:
            k=mix(r/sqrt(x*x+y*y),1,smooth((r-1)/.6))
            u,v=(centre+6*x*k)/60,(row+5*y*k)/47
        return pattern(u,v)
    def armhole(i,j):
        return row-5<=j<row+5 and (7<=i<19 or 41<=i<53)
    coat.grid(60,47,panel,omit=armhole)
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
        # Shorten the return at the front to clear the tee binding.
        front=smooth((cos(a)+.15)/.6)
        fold=.007*sin(v*pi)+.004*v*front
        p+=ring(a,fold,fold,.002-(.018-.011*front)*v+.005*sin(pi*v))
        return p,(u*2,v*.22),g
    collar.grid(60,5,neckline)
    for v in [0,.028]:
        seam.tube([pattern(i/68,v)[0] for i in range(69)],.003,5,torso)
    coat.finish(rig)
    collar.finish(rig)
    sleeves=Part('Sleeves',yarn)
    cuffs=Part('Cuffs',binding)
    # Walk the edge of the panel from the front, over the shoulder
    # and down the back. Mirror the winding on the other arm.
    top,bottom=row+5,row-5
    edge=[(7,j) for j in range(row,top)]+[(i,top) for i in range(7,19)]
    edge+=[(19,j) for j in range(top,bottom,-1)]+[(i,bottom) for i in range(19,7,-1)]
    edge+=[(7,j) for j in range(bottom,row)]
    for s,side in [(1,'.L'),(-1,'.R')]:
        def rim(i):
            x,y=edge[(s*i)%len(edge)]
            return panel(x/60 if s==1 else 1-x/60,y/47)
        rim_points=[rim(i) for i in range(len(edge))]
        def arm(p):
            z=p[2]
            def b(name):return {name+side:1}
            # Spread the two half bends over the elbow, easing into the
            # straight parts of the sleeve on either side.
            if z<1.274:
                t=min(1,abs(z-1.144)/.13)
                limb=b('lowerarm02' if z<1.144 else 'upperarm02')
                return blend(b('lowerarm01'),limb,mix(t,smooth(t),.15))
            return blend(b('upperarm02'),b('upperarm01'),smooth((z-1.274)/.08))
        def sleeve(u,v):
            a=u*tau
            z=.887+.51*v
            cx,cy,w,d=profile([(.887,.243,-.094,.036,.047),(.935,.244,-.082,.038,.048),
              (.96,.245,-.074,.041,.052),(1.084,.244,-.037,.047,.055),
              (1.144,.243,-.018,.047,.053),(1.22,.24,-.024,.051,.059)],z)
            cy+=s*.009*(1-v)**2
            d1=.003*cos(6*a+v*7+s)+.003*sin(4*a-4*v)
            for j,(h,tilt) in enumerate([(.153,.017),(.225,-.023),(.31,.052),(.415,.056),
                                         (.47,-.064),(.565,.07),(.68,.08),(.812,.064)]):
                k=(v-h+tilt*sin(a+j*.89+s*.6)+.015*sin(2*a+j))/.029
                d1+=.008*(bell(k)-.8*bell(k+.99))*(.54+.46*cos(a*2+j))
            d1*=.57*smooth((v-.093)/.057)*smooth((1-v)/.092)
            z+=.006*cos(a+.35)*(1-v)**5
            p=ring(a,w+d1,d+d1,z,cy)
            p.x+=s*cx
            end,_,g=rim_points[round(u*len(edge))%len(edge)]
            if v>.62:
                t=(v-.62)/.38
                # Roll the outer cap gently down from the shoulder seam.
                # The underside finishes much sooner, at the armpit.
                outside=(1+s*sin(a))*.5
                p.x-=s*.014*t*outside
                p.y-=.021*t*cos(a)
                k=mix(t*t,t**4.5,outside)
                p=p.lerp(end,k)
                # Clear the side panel on the way up to the underarm seam.
                p.x+=s*.035*t*t*(1-t)*(1-outside)**2
                p.z=mix(.887+.51*.62,end.z,t+outside*.33*t*t*(1-t))
            # Follow the actual distance to the seam, so the short inner
            # rows need not take the entire turn when reaching for the PC.
            weights=blend(arm(p),g,smooth((p.z-1.17)/(end.z-1.17)))
            return p,(u*2,v*3),weights
        sleeves.grid(len(edge),50,sleeve,True)
        def cuff(u,v):
            p,t,g=sleeve(u,v*.107)
            return p+ring(u*tau,.002,.002,0),(u*4,v*.2),g
        cuffs.grid(len(edge),4,cuff,True)
        for v in [0,1]:
            seam.tube([cuff(i/len(edge),v)[0] for i in range(len(edge))],.0024,5,arm,True)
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
                # Tuck the hidden sock leg inside the tapered trouser cuff.
                p[1]*=1-.3*smooth((p[2]-.062)/.045)
                mapping[i]=socks.vertex(p,weights[i])
        socks.face([mapping[i] for i in face],[(points[i][0]*7,(points[i][2]-points[i][1])*7) for i in face])
    subdivide(socks.finish(rig))
    legs=Part('Trousers',material('Cotton twill',(37,36,41),.78,normal='knit.png'))
    hems=Part('Trouser seams',material('Welt',(33,32,36),.87))
    for s,side in [(1,'.L'),(-1,'.R')]:
        def leg(p):
            z=p[2]
            def b(name):return {name+side:1}
            if z<.2:return blend(b('foot'),b('lowerleg02'),smooth((z-.049)/.133))
            if z<.43:return blend(b('lowerleg02'),b('lowerleg01'),smooth((z-.2)/.2))
            if z<.65:return blend(b('lowerleg01'),b('upperleg02'),smooth((z-.455)/.105))
            if z<.85:return blend(b('upperleg02'),b('upperleg01'),smooth((z-.712)/.11))
            return blend(b('upperleg01'),{'root':1},smooth((z-.85)/.131))
        def point(u,v):
            a=tau*u
            z=mix(.094,1.002,v)
            cx,cy,w,d=profile([(.094,.15,-.009,.055,.063),(.165,.148,-.009,.06,.069),
                (.36,.136,-.004,.069,.079),(.51,.13,-.02,.071,.078),(.63,.12,-.027,.08,.09),
                (.76,.102,-.033,.091,.107),(.845,.089,-.024,.099,.117),
                (.947,.083,-.01,.098,.112),(1.002,.08,-.01,.09,.107)],z)
            f=.0035*sin(7*a+6*v+s)+.002*cos(4*a-2*v)
            for i,h in enumerate([.047,.104,.174,.32,.394,.44,.486,.544,.704,.782]):
                shift=.016+.022*min(1,h*5)
                t=(v-h+shift*sin(a+.84*i+.21*s)+.007*sin(3*a+2*i))/.024
                f+=.009*(bell(t)-.64*bell(t+1.15))*(.59+.41*cos(2*a+i+.3*s))
            p=ring(a,w+f,d+f,z+.009*cos(a)*(1-v)**5,cy)
            p.x+=s*cx
            # Leave room under the knit at the hip crease when sitting.
            p.x-=s*.011*bell((z-.834)/.068)*max(0,sin(a)*s)**2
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
