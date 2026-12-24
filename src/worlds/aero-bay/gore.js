import { bay } from '../../config.js'
import { coast } from './terrain.js'

// What the bay turns into once the day has broken: blood, or black water if
// blood is turned off. Everything here works in display colours, after the
// storm has taken the others away. elapsed is the seconds since it broke,
// source where it started, and gore how much blood there is, 0 to 1.
export const goreCommon = `
  uniform float gore, cracked;
  uniform vec3 source, crackAt;
  uniform sampler2D writing;
  varying float below;
  // Thin blood is brighter, thick is nearly black, and far away is mist.
  vec3 blood(float thick, float d) {
    vec3 c = mix(vec3(.37,.017,.02),vec3(.115,.003,.006),thick);
    return mix(c,vec3(.19,.034,.038),(1.-exp(-d*.0085))*.8);
  }
  // It runs down from the top of something. u is metres along it, and below
  // metres from its top. x is how much there is, and y how thick it is.
  vec2 runs(float u, float below, float size) {
    vec2 most = vec2(0.);
    for (int i=0;i<3;i++) {
      float k = float(i), lane = size*(i==0 ? .95 : i==1 ? .43 : .2);
      float at = u/lane + k*5.3, id = floor(at);
      float a = hash(vec2(id,k*3.7+1.3)), b = hash(vec2(id+.5,k*9.1+4.));
      float len = size*mix(.9,12.,a*a)*(1.-exp(-max(0.,elapsed-.5-2.8*b)*.36));
      float bend = .34*(texture2D(detail,vec2(id*.173+k*.31,below*.034/size)).r-.5);
      float off = abs(at-id-.5-bend)*2.;
      float wide = mix(.3,.74,b)*mix(1.,.52,clamp(below/max(len,.001),0.,1.));
      // A heavy drop hangs at the end of each.
      wide += .2*smoothstep(.42*size,0.,abs(len-below-.16*size));
      float on = step(.24+.1*k,a)*smoothstep(wide,wide*.7,off)*smoothstep(len,len-.1*size,below);
      most = max(most,vec2(on,on*smoothstep(wide,0.,off)));
    }
    float brim = smoothstep(.62*size,.3*size,below+.55*size*texture2D(detail,vec2(u*.09/size,.3)).r)*smoothstep(.2,1.8,elapsed);
    return max(most,vec2(brim,brim*.55));
  }
`
const when = body => `if (gore > 0. && elapsed >= 0.) { ${body} }`

// Down the towers across the water, the domes and the terraces.
export const glassRuns = when(`
  vec2 run = runs(abs(n.x) > abs(n.z) ? P.z : P.x,below,P.z < -108. ? 5.2 : 1.25);
  run.x = max(run.x,smoothstep(.55,.9,n.y)*smoothstep(.34,.52,texture2D(detail,P.xz*.075).r));
  vec3 wet = vec3(.5,.34,.34)*(.4*rim + .5*pow(max(0.,dot(refl,sun)),46.));
  gl_FragColor.rgb = mix(gl_FragColor.rgb,blood(run.y,d)+wet,run.x*gore);
`)
// Down the glass of the Tide Hall, from the ridge of its roof.
export const hallRuns = when(`
  vec2 run = runs(abs(n.x) > abs(n.z) ? P.z : P.x,${(bay.hall.y + bay.hall.height + 4.4).toFixed(2)}-P.y,1.05);
  gl_FragColor.rgb = mix(gl_FragColor.rgb,blood(run.y,d)+.2*rim,run.x*gore);
  gl_FragColor.a = max(gl_FragColor.a,run.x*gore*.93);
`)

// The water, spreading from the shore below her home. It uses what the
// bay's own shader has worked out about its waves.
export const bloodWater = `
  if (elapsed >= 0.) {
    float reach = elapsed*25. - length(P.xz-source.xz) + 30.*(a.r-.5);
    float swell = .1*net + .52*small.b + .34*a.r + .3*ripple.x;
    float shine = .52*rim*env.g + .42*pow(sunDot,60.) + .1*smoothstep(.62,.9,small.b+ripple.y*.3);
    vec3 ink = vec3(.011,.012,.015) + .05*swell + shine*vec3(.3,.32,.36);
    vec3 red = mix(vec3(.062,.002,.004),vec3(.2,.007,.01),smoothstep(.28,.72,swell)) + shine*vec3(.37,.07,.075) + .5*pow(sunDot,340.);
    red += (1.-smoothstep(0.,.5,wash))*vec3(.17,.024,.028);
    red += (1.-smoothstep(0.,5.,abs(reach-3.)))*vec3(.2,.014,.014);
    vec3 deepest = mix(ink,red,gore);
    deepest = mix(deepest,mix(vec3(.15),vec3(.17,.03,.034),gore),(1.-exp(-d*.0075))*.8);
    gl_FragColor.rgb = mix(gl_FragColor.rgb,deepest,smoothstep(0.,12.,reach)*storm);
  }
`
// The fountain pumps it. run is how the water flows there.
export const bloodJets = `
  if (elapsed >= 0.) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb,mix(vec3(.02)+.12*run,blood(.85-.8*run,d)+.13*rim,gore),storm);
    gl_FragColor.a = mix(gl_FragColor.a,.95,storm*gore);
  }
`
// And it spreads over the plaza floor around it.
export const bloodPool = when(`
  vec2 from = P.xz-vec2(${bay.plaza.x.toFixed(1)},${bay.plaza.z.toFixed(1)});
  float rough = texture2D(detail,P.xz*.11).r*2.3 + texture2D(detail,P.xz*.47).b*.6;
  float pool = smoothstep(0.,.14,2.1+6.8*(1.-exp(-elapsed*.085))-length(from)+rough);
  gl_FragColor.rgb = mix(gl_FragColor.rgb,blood(.8,d)+vec3(.5,.36,.36)*(.42*rim+.35*pow(max(dot(refl,sun),0.),40.)),pool*gore*.97);
`)
// The same pool, and the water's edge, for his boots.
export function pooled(x, z, elapsed) {
  if (elapsed < 0) return 0
  if (z < coast(x)+0.4 && elapsed > 6) return 1
  return Math.hypot(x-bay.plaza.x,z-bay.plaza.z) < 3+6.8*(1-Math.exp(-elapsed*.085)) ? 1 : 0
}
// What the rain leaves in the paths and between the grass.
export const puddles = when(`
  float low = texture2D(detail,P.xz*.083).r*.55 + texture2D(detail,P.xz*.31+.3).b*.33 + texture2D(detail,P.xz*1.3).r*.12;
  float left = (low-.63+.055*smoothstep(3.,10.,elapsed))*smoothstep(.82,.97,n.y)*smoothstep(1.8,4.,elapsed);
  gl_FragColor.rgb = mix(gl_FragColor.rgb,blood(.25+.7*smoothstep(.01,.05,left),d)+vec3(.5,.36,.36)*(.34*rim+.25*pow(max(dot(refl,sun),0.),50.)),smoothstep(0.,.022,left)*gore*(.72+.24*smoothstep(.01,.04,left)));
`)
// Words smeared on the plaza's wall, one letter after another. u and h run
// along it and up it.
export const smeared = `
  if (elapsed >= 0. && inside > 0.) {
    vec3 mark = texture2D(writing,vec2(.5+u,h)).rgb;
    float order = mark.g/max(mark.r,.02);
    float on = smoothstep(.26,.4,mark.r)*smoothstep(order-.02,order+.05,(elapsed-2.4)*.17)*inside;
    vec3 paint = mix(vec3(.013),blood(.12+.75*mark.b,d*.35),gore);
    gl_FragColor.rgb = mix(gl_FragColor.rgb,paint,on*.96);
  }
`

// The sky breaks like glass, outward from one point. crack is how much of a
// crack there is here, and shard moves what is seen in each piece.
export const shards = `
  float crack = 0., heart = 0.;
  vec3 shard = vec3(0.);
  if (cracked > 0.) {
    vec3 ray = -v, east = normalize(cross(crackAt,vec3(0.,1.,0.))), north = cross(east,crackAt);
    // Bend the lines a lot over a long way, and a little over a short one.
    vec2 q = vec2(dot(ray,east),dot(ray,north));
    q += (texture2D(detail,q*.41+.13).rb-.5)*.2*smoothstep(.04,.6,length(q)) + (texture2D(detail,q*1.7+.4).br-.5)*.05 + (texture2D(detail,q*7.3).rb-.5)*.009;
    float off = length(q), around = atan(q.y,q.x)/TAU+.5;
    if (dot(ray,crackAt) < 0.) off = 2.;
    float turn = around + .042*sin(TAU*(around*2.+.13)) + .021*sin(TAU*(around*5.+.4));
    float lane = turn*9., id = mod(floor(lane),9.), grow = cracked*1.15;
    float own1 = hash(vec2(id,3.)), reach = grow*mix(.3,1.,own1);
    float width = mix(.0062,.0011,smoothstep(0.,max(.01,reach),off))*mix(.55,1.5,hash(vec2(id,8.)));
    float line = abs(fract(lane)-.5)/9.*TAU*off;
    heart = smoothstep(width*.34,width*.05,line)*step(off,reach*.9);
    crack = smoothstep(width,width*.62,line)*step(off,reach);
    // Pieces between them, broken across.
    float piece = mod(floor(lane+.5),9.), across = fract(lane+.5)-.5;
    float ring = off*5.2 + hash(vec2(piece,7.)) + across*(hash(vec2(piece,4.))-.5)*1.7;
    float gap = abs(fract(ring)-.5)/5.2;
    crack = max(crack,smoothstep(width*.75,width*.4,gap)*step(.4,hash(vec2(piece,floor(ring)+11.)))*step(off,grow*.8)*step(.05,off));
    crack = max(crack,smoothstep(.03,.021,off)*step(.05,cracked));
    vec2 own = vec2(piece,floor(ring+.5));
    shard = (vec3(hash(own),hash(own+3.3),hash(own+7.7))-.5)*step(off,grow*.85);
  }
`
export const brokenSky = `
  if (cracked > 0.) {
    gl_FragColor.rgb *= 1.+.5*shard.x;
    gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(.006),crack*.94);
    gl_FragColor.rgb = mix(gl_FragColor.rgb,mix(vec3(.75),vec3(.4,.012,.014),gore),heart);
  }
`

// It rains for a while. seed is each drop's place in a box around him.
export const rainShape = range => ({
  declarations: 'attribute vec4 seed;',
  vertex: `
    vec3 radius = vec3(${range.toFixed(1)},${(range * 0.7).toFixed(1)},${range.toFixed(1)});
    vec3 fall = vec3(1.1,-11.-4.*seed.w,.5);
    vec3 offset = mod(seed.xyz*radius*2.+time*fall-cameraPosition+radius,radius*2.)-radius;
    vec3 along = normalize(fall), side = normalize(cross(along,offset+vec3(0.,.001,0.)));
    P = cameraPosition + offset + side*position.x*(.009+.011*seed.w) - along*position.y*(.3+.4*seed.w);
  `,
})
export const rainPaint = range => `
  float fade = smoothstep(.4,1.3,d)*(1.-smoothstep(${(range * 0.55).toFixed(1)},${range.toFixed(1)},d));
  float shower = smoothstep(${bay.corruption.rain[0].toFixed(1)},${(bay.corruption.rain[0] + 1).toFixed(1)},elapsed)*(1.-smoothstep(${(bay.corruption.rain[1] - 2).toFixed(1)},${bay.corruption.rain[1].toFixed(1)},elapsed));
  gl_FragColor = vec4(vec3(.27,.009,.012),fade*shower*gore*.95*smoothstep(.5,.2,abs(st.x-.5))*smoothstep(0.,.3,st.y));
`
