"""Blender 5.2, background. The four orders on the Wind-Up Ices menu."""
import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mesh import Toy

ink, wine, red, pink = '1b132b', '711d3c', 'e32c46', 'ff86af'
blue, plum, mint, pool = '304f9f', '733892', '61e2ca', '14868c'
ivory, cream, gold, brass = 'fff0ca', 'e6cbaa', 'ffba32', 'ab6230'
white, sky, lime = 'fffaf1', '8cfaff', 'dbff70'
sides = [(-1, 'L'), (1, 'R')]


def key(toy, parent, x, y, z, size):
    part = toy.part('key', (x, y, z), parent)
    part.pipe([(x, y, z), (x, y, z-size*.27)], size*.11, brass, 8)
    for s, _ in sides:
        part.pipe([(x+size*(s*.42+.39*cos(a*pi/6)), y+size*.38*sin(a*pi/6), z-size*.28)
                   for a in range(13)], size*.11, gold)
    return part


def ruff(part, y, r, count=14):
    for i in range(count):
        a = tau*i/count
        part.oval((r*sin(a), y+.012*cos(3*a), r*cos(a)), (r*.43, r*.32, r*.43),
                  ivory if i % 2 else gold, sides=8, rings=4)


def face(toy, head, y, r, d, glow, nose, z=0):
    """Inky eye cups and the running greasepaint from the front of the van."""
    eyes = toy.part('eyes', (0, y, z+d), head)
    for s, _ in sides:
        x = s*r*.41
        head.oval((x, y, z+d*.865), (r*.283, r*(.33 if s<0 else .38), r*.125), ink, -s*.24)
        head.pipe([(x, y-.16*r, z+.91*d), (x*1.07, y-.43*r, z+.87*d),
                   (x*1.3, y-.6*r, z+.71*d)], [.018, .012, .003], ink)
        head.pipe([(s*r*.16, y+r*.37, z+.93*d), (x, y+r*(.46 if s>0 else .53), z+.80*d),
                   (x*1.57, y+r*.45, z+.65*d)], [.01, .024, .006], wine)
        eyes.oval((x*.9, y, z+d*.867+r*.125), (r*.092, r*.135, r*.064), glow)
        eyes.oval((x*.9-.012, y+.015, z+d*.87+r*.175), .009, white, sides=6, rings=4)
        head.oval((s*r*.72, y-r*.3, z+.64*d), (r*.16, r*.145, r*.07), pink)
    head.oval((0, y-.19*r, z+d), r*.245, nose, sides=14)
    head.oval((-.088*r, y-.095*r, z+d+.207*r), (r*.065, r*.035, r*.025), white, .4)


def smile(head, y, radius, z, count=9):
    """A curved opening with individually set, slightly uneven teeth."""
    def arc(i, depth=0):
        a = i/count*2-1
        return (a*radius, y+radius*.49*a*a, z-radius*.32*a*a+depth)
    path = [arc(i) for i in range(count+1)]
    for color, width, dz in [(wine, .34, 0), (ink, .255, .026)]:
        head.pipe([(x, h, d+dz) for x, h, d in path],
                  [radius*width*(.25+.75*sin(i*pi/count)**.45) for i in range(count+1)], color, 8)
    for i in range(1, count-1):
        x, h, d = arc(i+.5, radius*.28+.026)
        head.block((x, h+.007, d), (radius*1.7/count, radius*(.21+.13*(i%2)), .032),
                   ivory if i%3 else gold, .005, (i/count-.5)*1.48)


def cap(part, x, y, r, high, lean):
    # Faded stripes on the paper party cone.
    for i, color in enumerate([blue, ivory, red, ivory, blue]):
        a, b = i/5, (i+1)/5
        part.loft([(x+lean*t, y+high*t, 0, r*(1-t), r*(1-t)) for t in (a, b)], color)
    part.oval((x+lean, y+high, 0), r*.32, red)


def puppet():
    toy = Toy('puppet')
    body = toy.part('body', (0, .42, 0))
    body.loft([(0, .36, 0, .13, .115), (0, .44, 0, .178, .145),
               (0, .64, 0, .146, .119), (0, .73, 0, .19, .13), (0, .78, 0, .105, .1)],
              [blue, blue, gold, gold], 20)
    body.oval((0, .438, 0), (.18, .044, .152), wine)
    for y in (.5, .61, .708):
        body.oval((0, y, .14), .037, red)
        body.oval((0, y+.008, .167), .011, gold)
    ruff(body, .795, .17)
    key(toy, body, 0, .685, -.16, .22)
    head = toy.part('head', (0, .86, 0), body)
    head.oval((0, 1.024, 0), (.245, .231, .211), ivory, sides=20, rings=12)
    face(toy, head, 1.052, .245, .211, sky, red)
    cap(head, -.035, 1.19, .123, .24, -.085)
    # Chipped mask, and a brass-hinged lower lip.
    head.pipe([(-.06, 1.228, .09), (-.025, 1.18, .153), (-.052, 1.162, .167),
               (-.013, 1.128, .19)], [.006, .006, .005, .002], wine)
    head.oval((0, .931, .175), (.164, .076, .044), wine)
    head.oval((0, .925, .188), (.148, .06, .044), ink)
    jaw = toy.part('jaw', (0, .929, .04), head)
    jaw.oval((0, .866, .145), (.149, .052, .091), red)
    for i in range(-3, 4):
        head.block((i*.035, .949+.002*i*i, .231-.003*i*i), (.03, .041, .023), ivory, .004)
        jaw.block((i*.035, .902+.002*i*i, .229-.003*i*i), (.03, .026, .023), gold if i==-2 else ivory, .004)
    for s, suffix in sides:
        jaw.pipe([(s*.191, .94, .047), (s*.135, .872, .149)], .025, brass)
        head.oval((s*.207, .94, .047), .035, gold)
        for i in range(5):
            a = i*1.15
            head.oval((s*(.237+.044*cos(a)), 1.099+.087*sin(a), -.04+.03*i),
                      (.071, .081, .085), [red, wine, red, pink, red][i])
        arm = toy.part('arm'+suffix, (s*.195, .709, 0), body)
        arm.oval((s*.206, .705, 0), .086, red)
        arm.pipe([(s*.212, .692, 0), (s*.291, .505, .023)], [.053, .041], cream, 10)
        arm.oval((s*.291, .505, .023), .056, brass)
        fore = toy.part('fore'+suffix, (s*.291, .505, .023), arm)
        fore.pipe([(s*.291, .505, .023), (s*.335, .382, .075)], [.037, .055], blue, 10)
        fore.oval((s*.335, .39, .075), (.077, .03, .07), gold)
        fore.oval((s*.346, .336, .097), (.078, .082, .075), ivory)
        for i in range(3):
            fore.oval((s*(.313+.033*i), .302, .131), (.021, .037, .037), cream, -.2*s, 7, 4)
        leg = toy.part('leg'+suffix, (s*.102, .398, 0), body)
        leg.oval((s*.108, .333, 0), (.092, .104, .1), blue)
        leg.pipe([(s*.109, .31, 0), (s*.125, .115, 0)], .052, cream, 10)
        leg.oval((s*.12, .223, .004), .061, brass)
        leg.oval((s*.125, .135, 0), (.081, .03, .072), ivory)
        leg.oval((s*.131, .078, .035), (.106, .078, .157), red)
        leg.oval((s*.131, .036, .045), (.109, .036, .161), ink)
    toy.export()


def rabbit():
    toy = Toy('rabbit')
    body = toy.part('body', (0, .32, 0))
    body.oval((0, .445, 0), (.233, .275, .217), mint, taper=-.19, sides=16, rings=10)
    body.oval((0, .423, .162), (.164, .2, .086), ivory, sides=14, rings=8)
    body.oval((0, .38, -.232), .111, ivory)
    key(toy, body, 0, .552, -.216, .23)
    # A sewn-on patch with one unravelled corner.
    body.block((0, .42, .244), (.161, .145, .024), pink, .009, -.18)
    for i in range(-2, 3):
        body.pipe([(.029*i, .473-.006*i, .257), (.029*i+.007, .5-.006*i, .257)], .004, wine)
    for s, suffix in sides:
        body.oval((s*.099, .66, .209), (.125, .083, .055), red, s*.24)
        arm = toy.part('arm'+suffix, (s*.204, .56, .018), body)
        arm.oval((s*.28, .443, .052), (.109, .215, .117), mint if s<0 else pool, .41*s)
        arm.oval((s*.331, .31, .108), (.096, .086, .086), ivory)
        arm.oval((s*.331, .31, .179), (.053, .048, .021), pink)
        leg = toy.part('leg'+suffix, (s*.139, .302, 0), body)
        leg.oval((s*.161, .214, -.025), (.139, .163, .147), pool)
        leg.oval((s*.163, .106, .101), (.139, .106, .201), mint)
        for i in range(3):
            leg.oval((s*.163+.054*(i-1), .098, .274-.018*abs(i-1)), (.035, .047, .03), pink)
    body.oval((0, .66, .236), .061, gold)
    head = toy.part('head', (0, .693, 0), body)
    head.oval((0, .91, 0), (.306, .255, .25), mint, sides=20, rings=12)
    for s, suffix in sides:
        ear = toy.part('ear'+suffix, (s*.13, 1.071, 0), head)
        # One ear bent at the seam, with the stuffing poking through.
        if s == -1:
            ear.oval((-.201, 1.225, -.032), (.087, .215, .073), mint, .43)
            ear.oval((-.201, 1.23, .015), (.045, .165, .032), pink, .43)
        else:
            ear.oval((.194, 1.21, 0), (.091, .178, .074), pool, -.52)
            ear.oval((.345, 1.234, .021), (.159, .084, .078), mint, -.45)
            ear.oval((.345, 1.237, .071), (.119, .05, .041), pink, -.45)
            for i in range(3):
                ear.oval((.296+i*.029, 1.326, .023), .044-i*.006, ivory)
        head.oval((s*.086, .852, .216), (.114, .087, .085), ivory)
    head.oval((-.139, .978, .203), (.105, .12, .041), pool, -.26)
    head.oval((-.132, .976, .234), (.084, .086, .03), ink)
    for s, _ in sides:
        head.pipe([(-.132-s*.037, .94, .264), (-.132+s*.037, 1.012, .265)], .009, pink)
    head.oval((.135, .98, .211), (.094, .104, .035), wine)
    head.oval((.135, .98, .22), (.083, .091, .04), ink)
    eye = toy.part('eyes', (.135, .98, .26), head)
    eye.oval((.129, .981, .26), (.031, .046, .015), lime)
    head.oval((0, .889, .295), (.057, .047, .042), red)
    smile(head, .765, .168, .216, 8)
    head.block((.024, .754, .313), (.063, .113, .045), white, .009, .23)
    for i in range(5):
        x = -.196-.02*i
        z = .25*sqrt(1-(x/.306)**2)
        head.pipe([(x+.02, .876+i*.022, z+.017), (x-.011, .916+i*.022, z-.008)], .006, ink)
    toy.export()


def balloon():
    toy = Toy('balloon')
    body = toy.part('body', (0, .618, 0))
    body.loft([(0, .531, 0, .074, .071), (0, .598, 0, .018, .018),
               (0, .667, 0, .092, .092)], red)
    body.oval((0, .591, 0), (.066, .032, .06), gold)
    head = toy.part('head', (0, 1.019, 0), body)
    # The pear-shaped balloon from the mirror, with a painted-on smile.
    head.oval((0, 1.02, 0), (.341, .426, .314), red, sides=24, rings=16, taper=.18)
    face(toy, head, 1.081, .341, .322, gold, blue)
    smile(head, .879, .254, .246, 12)
    head.oval((-.168, 1.312, .229), (.037, .083, .026), ivory, -.61)
    head.oval((-.229, 1.223, .236), (.019, .031, .014), pink, -.48)
    for s, suffix in sides:
        # Twisted latex ears and mitten loops made from a single long balloon.
        head.oval((s*.303, 1.344, -.047), (.094, .21, .092), blue, -.98*s)
        head.oval((s*.261, 1.367, .025), (.071, .174, .07), mint, -.54*s)
        head.oval((s*.36, 1.194, 0), (.084, .074, .087), gold)
        arm = toy.part('arm'+suffix, (s*.224, .838, 0), body)
        arm.oval((s*.346, .74, .036), (.09, .21, .094), plum, .88*s, taper=.18)
        arm.oval((s*.46, .651, .072), .08, gold)
        arm.oval((s*.487, .628, .182), (.071, .075, .162), mint)
        loop = [(s*(.486+.092*sin(i*tau/16)), .635+.115*cos(i*tau/16), .323) for i in range(17)]
        arm.pipe(loop, .046, red, 8)
        arm.oval((s*.486, .751, .325), .052, pink)
        ribbon = toy.part('ribbon'+suffix, (0, .57, 0), body)
        points = [(s*(.06+.056*sin(i*.28)+.005*i), .572-i*.019, .055*cos(.42*i))
                  for i in range(27 if s>0 else 24)]
        ribbon.pipe(points, .012, ivory if s>0 else gold)
        ribbon.block(points[-1], (.064, .084, .018), blue if s>0 else pink, .004, .43*s)
    toy.export()


def jack():
    toy = Toy('jack')
    body = toy.part('body', (0, .18, 0))
    # A music box painted like the serving window, with a waffle cone relief.
    body.block((0, .462, 0), (.937, .71, .79), blue, .039)
    for y in (.138, .788):
        body.block((0, y, 0), (1, .097, .855), wine, .02)
        body.block((0, y+.036, 0), (1.006, .028, .861), gold, .01)
    body.block((0, .451, .396), (.772, .486, .039), gold)
    body.block((0, .45, .417), (.73, .443, .022), pool)
    for i in range(-4, 5):
        x = i*.098
        c = red if i%2 else ivory
        body.block((x, .713, .418), (.098, .092, .071), c)
        body.oval((x, .67, .429), (.049, .068, .036), c)
    for s, _ in sides:
        for z in (-.255, .255):
            body.oval((s*.375, .097, z), (.087, .097, .097), ink)
            body.oval((s*.438, .097, z), (.037, .057, .057), red)
        body.block((s*.426, .459, .391), (.055, .576, .053), brass)
        for y in (.223, .604):
            body.oval((s*.425, y, .422), .02, gold)
        for i in range(3):
            body.block((s*.47, .452, (i-1)*.22), (.026, .397, .17), red if i==1 else mint)
        body.block((s*.224, .429, .44), (.128, .128, .031), gold, .009, pi/4)
        body.block((s*.224, .429, .458), (.062, .062, .028), red, .006, pi/4)
    body.loft([(0, .251, .45, .009, .007), (0, .447, .45, .082, .058)], gold)
    body.oval((0, .489, .458), (.094, .086, .052), pink)
    body.oval((0, .573, .463), .034, red)
    crank = toy.part('crank', (.482, .448, 0), body)
    crank.pipe([(.472, .448, 0), (.53, .448, 0), (.53, .624, 0), (.587, .624, 0)], .026, gold)
    crank.oval((.598, .624, 0), .065, red)
    body.block((0, .842, 0), (.854, .02, .732), ink)
    lid = toy.part('lid', (0, .84, -.423), body)
    lid.block((0, .877, 0), (1, .079, .845), red, .022)
    lid.block((0, .833, 0), (.898, .027, .746), gold)
    lid.block((0, .82, .002), (.821, .019, .685), blue, .008)
    spring = toy.part('spring', (0, .846, 0), body)
    spring.pipe([(.164*cos(i*pi/8), .846+i*.006, .164*sin(i*pi/8)) for i in range(81)], .035, gold, 8)
    bust = toy.part('bust', (0, 1.326, 0), body)
    ruff(bust, 1.323, .253, 16)
    for s, suffix in sides:
        arm = toy.part('arm'+suffix, (s*.197, 1.314, 0), bust)
        arm.pipe([(s*(.197+.072*i), 1.313-.035*i, .062*i) for i in range(6)],
                 [.089, .12, .112, .121, .101, .125], [blue, gold, gold, red, red, ivory], 12)
        arm.oval((s*.556, 1.193, .34), (.16, .17, .168), red)
        arm.oval((s*.466, 1.15, .445), (.095, .069, .088), wine)
        arm.oval((s*.556, 1.256, .482), (.038, .028, .023), pink)
    head = toy.part('head', (0, 1.36, 0), bust)
    head.oval((0, 1.577, 0), (.324, .287, .302), ivory, sides=20, rings=12)
    face(toy, head, 1.61, .324, .302, pink, red)
    smile(head, 1.443, .235, .223)
    for s, _ in sides:
        head.oval((s*.325, 1.603, -.048), (.112, .103, .129), pool)
        head.oval((s*.396, 1.545, .008), .071, gold)
    # A strawberry scoop melting over the mask.
    head.oval((0, 1.797, -.026), (.298, .16, .263), pink, sides=18, rings=8)
    for i in range(12):
        a = tau*i/12
        head.oval((.263*sin(a), 1.774, .229*cos(a)-.017), (.065, .063+.053*(i%4==2), .067),
                  pink if i%2 else red, sides=8, rings=5)
        head.pipe([(.21*sin(a), 1.905, .193*cos(a)), (.21*sin(a+.2), 1.883, .203*cos(a+.2))],
                  .011, [mint, gold, ivory][i%3])
    head.oval((0, 1.979, 0), .083, red)
    head.pipe([(0, 2.013, 0), (.022, 2.102, -.013), (.081, 2.132, -.024)], .012, pool)
    toy.export()


for build in (puppet, rabbit, balloon, jack):
    build()
