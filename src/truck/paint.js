import { AdditiveBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three'
import { grimeTexture } from '../clown/paint.js'
import { stuff } from './model.js'
import { truck } from './settings.js'
import { signs } from './signs.js'

const { most } = truck.dents
const is = Object.entries(stuff).map(([name, n]) => `#define ${name.toUpperCase()} ${n}`).join('\n')

const vertexShader = `
  #include <clipping_planes_pars_vertex>
  attribute vec3 rest;
  attribute vec2 tag;
  varying vec3 P, M, Q, tint;
  varying vec2 st, what;
  varying mat3 turned;
  #ifdef WHEELS
    attribute vec4 roll; // how far it has turned, and how flat it is
  #endif
  void main() {
    vec3 p = position, n = normal;
    mat4 m = modelMatrix;
    Q = rest;
    #ifdef WHEELS
      float s = sin(roll.x), c = cos(roll.x);
      mat2 spin = mat2(c,s,-s,c);
      p.yz = spin*p.yz;
      n.yz = spin*n.yz;
      // A flat one spreads out where it touches the road.
      float low = smoothstep(-.1,-.36,p.y)*roll.y;
      p.y = mix(p.y,max(p.y,-.36+.115*roll.y),smoothstep(0.,.02,roll.y));
      p.x *= 1.+.55*low;
      m *= instanceMatrix;
      Q = vec3(instanceMatrix[3].x,.36,instanceMatrix[3].z)+p;
    #endif
    P = (m*vec4(p,1.)).xyz;
    M = n;
    turned = mat3(m);
    tint = pow(color,vec3(1./2.2));
    st = uv;
    what = tag;
    vec4 mvPosition = viewMatrix*vec4(P,1.);
    gl_Position = projectionMatrix*mvPosition;
    #include <clipping_planes_vertex>
  }`

// Keep the original sky in the glass, even on a map without a sky texture
// or a baked shadow. Only sample a shadow if the host supplies one.
const daylight = `
  uniform vec3 sun;
  uniform float dusk, texel, blackout;
  uniform vec3 moon;
  uniform sampler2D noise;
  #ifdef STREET_SHADOW
  uniform highp sampler2DShadow shadow;
  uniform mat4 lightView;

  float lightAt(vec3 p) {
    vec3 q = (lightView * vec4(p, 1.)).xyz * .5 + .5;
    if (max(abs(q.x-.5),abs(q.y-.5)) > .499) return 1.;
    q.z -= .00009;
    vec2 s = texel * vec2(.78,.36);
    return .25 * (texture(shadow,q+vec3(s,0.)) + texture(shadow,q-vec3(s,0.))
                + texture(shadow,q+vec3(-s.y,s.x,0.)) + texture(shadow,q+vec3(s.y,-s.x,0.)));
  }
  #else
  float lightAt(vec3 p) { return 1.; }
  #endif
  vec3 skyColor(vec3 v) {
    float h = max(v.y, .001);
    vec3 clear = mix(vec3(.96,.955,.94), vec3(.31,.565,.88), pow(smoothstep(-.08,.79,h),.46));
    vec2 q = v.xz / (h+.08) * vec2(.075,.14);
    float air = texture2D(noise,q).g + texture2D(noise, q*2.21).g*.42 + texture2D(noise, q*6.3).g*.17;
    clear = mix(clear,vec3(1.,.993,.971), smoothstep(.78,1.21,air)*.69);
    float a = length(v-sun);
    clear += vec3(1.,.78,.48)*(.5*exp(-4.*a)+1.1*exp(-27.*a)+1.-smoothstep(.012,.016,a));
    return mix(clear, mix(vec3(.77,.43,.36),vec3(.088,.147,.295),smoothstep(-.1,.38,h))
      + .15*(air-.6), dusk);
  }
  vec3 hazed(vec3 color, vec3 v, float dist) {
    vec3 haze = mix(vec3(.78,.835,.91),vec3(.24,.25,.41),dusk);
    color = mix(color,haze,1.-exp(-dist*dist*(.000035+.000045*dusk)));
    return mix(color,color*moon,blackout) + vec3(.96,.74,.51) * (.22*pow(max(0.,dot(-v,sun)),7.)) * (1.-dusk);
  }
`

// Q is the point and M the way it faces, on the truck itself, so the paint and
// the dents move with it. P is the same point in the world.
const fragmentShader = `
  ${is}
  #include <clipping_planes_pars_fragment>
  varying vec3 P, M, Q, tint;
  varying vec2 st, what;
  varying mat3 turned;
  uniform sampler2D grime, signs;
  uniform vec4 dents[${most}], kicks[${most}];
  uniform int dentCount;
  uniform float lamp[4], bulbs[24], cabin;
  ${daylight}

  // His face paint, cracked, over stripes like his trousers.
  vec3 shell(vec3 m, vec4 soft, vec4 fine, vec2 w) {
    vec4 flake = texture2D(grime,w*.46+.17);
    float width = .02+.075*smoothstep(.35,.7,soft.r);
    float gap = 1.-smoothstep(width*.35,width,flake.b), chip = step(flake.a,.05)*step(.47,soft.r);
    vec3 white = vec3(.885,.86,.785)*(.84+.24*soft.r+.06*(fine.g-.5));
    white = mix(white,vec3(.33,.27,.22),gap*.8);
    white = mix(white,vec3(.43,.27,.18)*(.6+.7*fine.r),chip);
    float s = abs(fract(Q.z*2.05-Q.y*.5)-.5);
    vec3 stripes = mix(vec3(.80,.61,.19),vec3(.21,.35,.54),smoothstep(.243,.257,s))*(.8+.3*soft.r);
    stripes = mix(stripes,vec3(.45,.36,.26),chip*.9+gap*.35);
    // They end in a ruffle where his face begins.
    float edge = 3.52+.05*abs(sin(Q.y*13.));
    vec3 c = mix(white,stripes,(1.-smoothstep(1.262,1.27,Q.y))*(1.-smoothstep(edge,edge+.012,Q.z)));
    c *= mix(1.,.55,(1.-smoothstep(.0,.05,abs(Q.z-edge-.02)))*step(Q.y,1.27)*step(Q.z,3.8));
    if (Q.z > 3.7) {
      // Greasepaint around his eyes. It has run down his cheeks.
      vec2 e = vec2(abs(Q.x)-.565,Q.y-1.13);
      float socket = 1.-smoothstep(.25,.36,length(e*vec2(1.,.88)+vec2(0.,.015))+.16*(soft.r-.5)+.04*(fine.g-.5));
      float run = texture2D(grime,vec2(Q.x*2.6+.4,Q.y*.1)).r;
      socket = max(socket,smoothstep(.49,.58,run)*step(e.y,0.)*smoothstep(.15,.08,abs(e.x))*smoothstep(-.44,-.12,e.y)*.9);
      c = mix(c,vec3(.075,.085,.12),.94*socket);
      // Brows drawn far too high on his forehead, one of them crooked.
      float s = sign(Q.x), a = (abs(Q.x)-.54-.03*s)/.25, arch = 4.-.03*s-.13*a*a+.06*(1.-s)*a+.02*(fine.r-.5);
      c = mix(c,vec3(.05,.05,.07),(1.-smoothstep(.0,.014,abs(Q.z-arch)-.034*(1.-a*a)))*step(abs(a),1.)*step(1.2,Q.y));
      // And red, smeared far past his lips.
      float grin = Q.y-(.72+.27*pow(abs(Q.x)/.84,2.3));
      float smear = (1.-smoothstep(.1,.2,abs(grin)+.17*(soft.r-.5)+.05*(fine.r-.5)))*smoothstep(1.,.86,abs(Q.x));
      c = mix(c,vec3(.45,.075,.07)*(.8+.4*fine.r),smear*.92);
    }
    // Melted icing on the roof.
    return mix(c,vec3(.86,.61,.58)*(.86+.2*soft.r),smoothstep(2.47,2.5,Q.y+.03*(soft.r-.5)));
  }

  // The dents. Bends the way m faces, and gives how deep the holes are, how
  // much bare metal shows and how hot it still is.
  vec3 beaten(inout vec3 m) {
    vec3 worst = vec3(0.);
    vec3 bend = vec3(0.);
    for (int i=0; i<${most}; i++) {
      if (i >= dentCount) break;
      vec3 off = Q-dents[i].xyz;
      float r = length(off)/dents[i].w;
      if (r >= 1.) continue;
      vec3 way = off-m*dot(off,m);
      float far = length(way);
      way = far > .0001 ? way/far : way;
      float rough = texture2D(grime,(off.xy+off.yz)*4.+float(i)*.37).r-.5;
      bend -= way*r*(1.-r*r)*(1.-r)*4.6*(1.+rough);
      float hole = kicks[i].x*dents[i].w, at = far+rough*hole*.8;
      if (hole > 0.) {
        worst.x = max(worst.x,1.-smoothstep(hole*.82,hole,at));
        worst.y = max(worst.y,1.-smoothstep(hole*1.5,hole*2.6,at));
        // Torn metal curls up around it.
        bend += way*(smoothstep(hole*.8,hole*1.2,at)-smoothstep(hole*1.3,hole*2.,at))*1.3;
      } else worst.y = max(worst.y,(1.-smoothstep(.1,.5,r+rough))*.4);
      worst.z = max(worst.z,kicks[i].y*(1.-smoothstep(hole*1.2,hole*3.5+.02,at)));
    }
    m = normalize(m+bend);
    return worst;
  }

  void main() {
    #include <clipping_planes_fragment>
    vec3 eye = cameraPosition-P;
    float dist = length(eye);
    vec3 v = eye/dist, m = normalize(M);
    #ifdef GLASS
      vec3 n = normalize(turned*m);
      if (dot(n,v) < 0.) n = -n;
      vec3 seen = reflect(-v,n);
      float edge = pow(1.-abs(dot(n,v)),4.);
      vec3 sky = seen.y > 0. ? skyColor(seen) : mix(vec3(.4),vec3(.1,.11,.17),dusk);
      float cover = .16+.6*edge, crack = 0.;
      for (int i=0; i<${most}; i++) {
        if (i >= dentCount) break;
        // A star of cracks around every hole.
        vec2 off = (Q-dents[i].xyz).xy;
        float far = length(off);
        if (far > .42 || abs(Q.z-dents[i].z) > .3) continue;
        float turn = atan(off.y,off.x), id = floor(turn*2.2), ray = abs(fract(turn*2.2+.12*sin(far*40.+id))-.5);
        crack = max(crack,(1.-smoothstep(.0,.035/max(.08,far*4.),ray))*(1.-smoothstep(.1+.28*fract(sin(id*7.1+float(i))*43.),.42,far)));
        crack = max(crack,1.-smoothstep(.012,.022,abs(far-.09-.02*sin(turn*5.))));
        crack = max(crack,(1.-smoothstep(.025,.04,far)));
      }
      gl_FragColor = vec4(hazed(mix(sky,mix(vec3(.93),vec3(.42,.45,.55),dusk),crack),v,dist),max(cover,crack*.85));
    #else
    if (!gl_FrontFacing) m = -m;
    int kind = int(what.x+.5), id = int(what.y+.5);
    #ifndef WHEELS
      if (kind == INSIDE && gl_FrontFacing) discard;
    #endif
    vec3 side = abs(m);
    vec2 w = side.x > .6 ? Q.zy : side.y > .6 ? Q.xz : Q.xy;
    vec4 soft = texture2D(grime,w*.33+.07), fine = texture2D(grime,w*1.9+.31);
    vec3 base = tint, glow = vec3(0.);
    float shiny = .05, sheen = .45; // how much of the sky it shows, straight on and at the edge
    float lit = 0.; // how much it gives light itself
    vec3 worst = vec3(0.);
    #ifndef WHEELS
      worst = kind == LAMP || kind == BULB || kind == INSIDE || kind == TOOTH ? vec3(0.) : beaten(m);
    #endif

    if (kind == SHELL) base = shell(M,soft,fine,w);
    else if (kind == PAINT) base *= .8+.34*soft.r+.1*(fine.r-.5);
    else if (kind == GLOSS) { base *= .8+.3*soft.r; shiny = .1; sheen = .8; }
    else if (kind == METAL) { base *= .55+.6*soft.r; base = mix(base,vec3(.38,.23,.14),smoothstep(.56,.72,soft.r*.7+fine.r*.3)*.8); shiny = .42; sheen = .9; }
    else if (kind == BRASS) { base *= .75+.6*soft.r; shiny = .3; sheen = .8; }
    else if (kind == RUBBER) {
      base *= 1.-.5*step(abs(st.y-.5),.2)*step(.5,fract(st.x*34.+.5*step(.5,st.y)));
      base = mix(base,vec3(.32,.28,.24),.5*smoothstep(.45,.7,soft.r));
      shiny = .02; sheen = .12;
    }
    else if (kind == SWIRL) {
      vec2 q = st*2.-1.;
      float r = length(q), a = fract(atan(q.y,q.x)/6.2832*3.+r*.85);
      base = mix(vec3(.84,.8,.72),vec3(.56,.1,.09),smoothstep(.47,.5,a)*smoothstep(1.,.97,a))*(.75+.35*soft.r);
      base = mix(base,vec3(.55,.56,.57),smoothstep(.86,.9,r)+1.-smoothstep(.13,.17,r));
      base = mix(base,vec3(.3,.22,.16),.6*smoothstep(.5,.68,fine.r*.4+soft.r*.6));
      shiny = .12; sheen = .7;
    }
    else if (kind == CLOTH) {
      // Red and white, and the sun comes through it.
      float s = abs(fract(st.x*4.5+.25)-.5);
      base = mix(vec3(.86,.82,.73),vec3(.62,.13,.11),smoothstep(.243,.257,s))*(.7+.4*soft.r);
      base = mix(base,vec3(.36,.29,.22),.55*smoothstep(.5,.68,fine.r*.35+soft.r*.65));
      shiny = 0.; sheen = .08;
      if (worst.x > .5) discard; // daylight comes through the holes
      worst.y = 0.;
    }
    else if (kind == SIGN) {
      base = texture2D(signs,st).rgb*(.8+.3*soft.r);
      vec4 flake = texture2D(grime,w*.71+.4);
      base = mix(base,vec3(.4,.34,.28),(1.-smoothstep(.02,.06,flake.b))*.55+step(flake.a,.05)*step(.5,soft.r)*.8);
      sheen = .3;
    }
    else if (kind == ICING) {
      // Strawberry, with syrup running through it.
      float syrup = smoothstep(.55,.6,texture2D(grime,vec2(w.x*.83+.2,.31)).r);
      base = mix(vec3(.9,.65,.62),vec3(.38,.045,.05),syrup*step(Q.y,2.62))*(.5+.62*tint.g);
      shiny = .07; sheen = .55;
      worst.y = 0.; // no metal under it
    }
    else if (kind == WAFFLE) {
      vec2 q = vec2(st.x*13.+st.y*4.,st.x*13.-st.y*4.);
      vec2 line = abs(fract(q)-.5);
      base *= mix(1.12,.62,smoothstep(.36,.46,max(line.x,line.y)))*(.8+.3*soft.r);
      worst.y = 0.;
    }
    else if (kind == TOOTH) {
      base *= .72+.4*fine.r;
      base = mix(base,vec3(.34,.12,.08),.35*smoothstep(.5,.66,soft.r));
      shiny = .08; sheen = .5;
    }
    else if (kind == LAMP) {
      vec2 q = st*2.-1.;
      float r = length(q), on = lamp[id];
      shiny = .12; sheen = .9;
      if (on < 0.) {
        // Only teeth of glass are left around the rim.
        float turn = atan(q.y,q.x), tooth = .62+.3*abs(fract(turn*2.1+.3*sin(turn*3.))-.5)+.12*sin(turn*7.+float(id));
        float left = step(tooth,r);
        base = mix(vec3(.035,.03,.03)+.05*fine.r,tint*.75,left);
        shiny *= left; sheen *= left;
      } else {
        // Ribbed glass, with a small bright pupil when it is on.
        base = tint*(.72+.2*step(.5,fract(q.x*5.)))*(.9+.2*soft.r);
        float pupil = 1.-smoothstep(.12,.34,r);
        lit = on*(.4+.6*pupil+.35*(1.-r));
        glow = id < 2 ? mix(vec3(1.,.8,.48),vec3(1.,.985,.92),pupil) : vec3(1.,.13,.08);
      }
    }
    else if (kind == BULB) {
      float on = bulbs[id];
      if (on < 0.) discard;
      base = vec3(.93,.86,.7);
      lit = on;
      glow = mix(vec3(1.,.55,.2),vec3(1.,.95,.76),on);
    }
    else if (kind == INSIDE) base = vec3(.24,.17,.13)*(.6+.7*soft.r);

    bool painted = kind == SHELL || kind == PAINT || kind == SIGN || kind == CLOTH || kind == METAL || kind == ICING || kind == GLOSS;
    if (painted) {
      // Dirt from the road, dark runs from the roof, and rust along the bottom.
      float dirt = smoothstep(1.05,.42,Q.y+.42*(soft.r-.5));
      base = mix(base,vec3(.27,.225,.18)*(.7+.6*fine.r),dirt*.66);
      base = mix(base,vec3(.35,.18,.09)*(.6+.8*fine.r),smoothstep(.56,.68,soft.r*.55+fine.r*.45)*smoothstep(1.5,.5,Q.y)*.75);
      if (Q.y < 2.45) base *= 1.-.32*smoothstep(.5,.7,texture2D(grime,vec2(w.x*1.7,w.y*.13)).r)*smoothstep(1.1,2.4,Q.y);
      // Something ran out from between his teeth, and under the doors, long ago.
      float run = texture2D(grime,vec2(Q.x*3.1+.2,Q.y*.24)).r, from = Q.z > 0. ? .7+.27*pow(min(1.,abs(Q.x)/.84),2.3) : .7;
      float spill = smoothstep(.46,.58,run+.1*(fine.r-.5))*smoothstep(from+.02,from-.06,Q.y)*smoothstep(from-.5,from-.2,Q.y+.3*run)*(step(4.,Q.z)+step(Q.z,-1.2));
      base = mix(base,vec3(.2,.03,.025)*(.7+.6*fine.r),spill*.9);
    }
    // Bare metal around the holes, dark inside them, and hot when they are new.
    base = mix(base,vec3(.6,.6,.62)*(.7+.5*fine.g),worst.y);
    base = mix(base,vec3(.02,.018,.02),worst.x);
    shiny = mix(shiny,.3,worst.y*(1.-worst.x));
    sheen *= 1.-worst.x;
    lit = max(lit,worst.z);
    glow = mix(glow,mix(vec3(1.,.4,.08),vec3(1.,.93,.7),worst.z),step(.01,worst.z));

    vec3 n = normalize(turned*m);
    float open = lightAt(P+n*(texel*109.))*max(0.,dot(n,sun));
    // Under the awning, and near the road, there is less light.
    float shade = mix(.52,1.,smoothstep(.2,1.05,Q.y));
    shade *= 1.-.42*smoothstep(-1.7,-1.55,Q.x)*smoothstep(-.98,-1.02,Q.x)*step(Q.y,2.1)*smoothstep(1.,2.,Q.y)*smoothstep(.4,.6,Q.z)*smoothstep(2.2,2.,Q.z);
    if (kind == CLOTH) open = lightAt(P)*(.45+.55*abs(dot(n,sun)));
    vec3 day = base*(vec3(.51,.583,.708)+.08*n.y+vec3(.782,.685,.532)*open)*shade;
    vec3 evening = base*(vec3(.30,.385,.61)+.12*open)*shade;
    #ifndef WHEELS
      // Its own bulbs, on the roof and down the side that faces the park.
      float beam = 0.;
      for (int i=0; i<6; i++) beam += max(0.,bulbs[i*4+1])/6.;
      evening += base*vec3(1.,.63,.3)*beam*(.75*smoothstep(1.6,3.,Q.y)*step(-1.03,Q.x)+.5*smoothstep(.5,2.8,Q.y)*step(Q.x,-1.))*max(.25,m.y+.6*side.x);
      if (Q.z > -1.24 && Q.z < 2.92 && abs(Q.x) < .977 && Q.y > .61 && Q.y < 2.52) {
        // Inside there is what comes in at the hatch, or one bare bulb.
        float in_ = exp(-1.5*length((Q-vec3(-1.,1.75,1.3))*vec3(.6,1.,.75)));
        day = base*vec3(.75,.78,.85)*(.05+.8*in_);
        evening = base*(vec3(.3,.36,.55)*in_*.6+cabin*vec3(1.35,.8,.36)*exp(-1.1*length(Q-vec3(.2,2.35,1.3))));
        shiny *= .2; sheen *= .2;
      }
      float red = max(0.,lamp[2])+max(0.,lamp[3]);
      evening += base*vec3(1.,.1,.06)*red*.35*exp(-2.6*length(vec2(abs(Q.x)-.9,Q.y-.99)))*step(Q.z,-1.2);
    #endif
    vec3 color = mix(day,evening,dusk);
    vec3 seen = reflect(-v,n);
    vec3 sky = seen.y > 0. ? skyColor(seen) : mix(vec3(.42,.41,.4),vec3(.12,.13,.2),dusk);
    sky = mix(sky,mix(vec3(.42,.41,.4),vec3(.12,.13,.2),dusk),smoothstep(.12,-.05,seen.y));
    color = mix(color,sky,min(1.,shiny+(1.-shiny)*sheen*pow(1.-max(0.,dot(n,v)),5.)));
    color = mix(color,glow,min(1.,lit)*mix(.6,1.,max(dusk,worst.z)));
    gl_FragColor = vec4(hazed(color,v,dist),1.);
    #endif
  }`

export function createPaint(light = {}) {
  const shadow = light.shadow?.value?.compareFunction && light.lightView && light.texel
  const uniforms = {
    sun: light.sun ?? { value: new Vector3(-.6, .7, .3).normalize() },
    blackout: light.blackout ?? { value: 0 }, moon: light.moon ?? { value: new Vector3(1, 1, 1) },
    dusk: light.dusk ?? { value: 0 }, noise: light.noise ?? { value: grimeTexture() },
    texel: light.texel ?? { value: 0 },
    ...(shadow && { shadow: light.shadow, lightView: light.lightView }),
    grime: { value: grimeTexture() }, signs: { value: signs() },
    dents: { value: Array.from({ length: most }, () => new Vector4()) }, kicks: { value: Array.from({ length: most }, () => new Vector4()) }, dentCount: { value: 0 },
    lamp: { value: new Float32Array(4).fill(1) }, bulbs: { value: new Float32Array(24).fill(1) }, cabin: { value: 1 },
  }
  const make = (defines, more = {}) => new ShaderMaterial({
    defines: shadow ? { ...defines, STREET_SHADOW: 1 } : defines, uniforms, vertexShader, fragmentShader,
    side: DoubleSide, toneMapped: false, clipping: true, vertexColors: true, ...more,
  })
  const body = make({}), wheels = make({ WHEELS: 1 }), glass = make({ GLASS: 1 }, { transparent: true, depthWrite: false })
  return {
    uniforms, body, wheels, glass,
    dispose() {
      uniforms.signs.value.dispose()
      for (const material of [body, wheels, glass]) material.dispose()
    },
  }
}

// Soft lights around lamps, bulbs and eyes in the dark. Each spot is
// { at, size, color, on }, at a place on the truck.
export function createGlows(spots) {
  const geometry = new InstancedBufferGeometry(), sheet = new PlaneGeometry(2, 2)
  geometry.setIndex(sheet.index)
  geometry.setAttribute('position', sheet.attributes.position)
  const place = new InstancedBufferAttribute(new Float32Array(spots.length * 4), 4), shine = new InstancedBufferAttribute(new Float32Array(spots.length * 4), 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('place', place)
  geometry.setAttribute('shine', shine)
  const paint = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, clipping: true, blending: AdditiveBlending,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec4 place, shine;
      varying vec2 at;
      varying vec4 light;
      void main() {
        at = position.xy;
        light = shine;
        vec4 mvPosition = modelViewMatrix*vec4(place.xyz,1.);
        // Towards the eye, so it doesn't cut into what it sits on.
        mvPosition.xyz *= 1.-min(.5,.09/length(mvPosition.xyz));
        mvPosition.xy += at*place.w;
        gl_Position = projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec2 at;
      varying vec4 light;
      void main() {
        #include <clipping_planes_fragment>
        float r = length(at);
        if (r > 1. || light.a <= 0.) discard;
        float soft = (1.-r)*(1.-r);
        gl_FragColor = vec4((light.rgb*soft*soft*.8+vec3(1.)*.55*exp(-r*r*60.))*light.a,1.);
      }`,
  })
  const mesh = new Mesh(geometry, paint)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  mesh.name = 'glows'
  function update() {
    spots.forEach(({ at, size, color, on }, i) => {
      place.setXYZW(i, at.x, at.y, at.z, size)
      shine.setXYZW(i, color[0], color[1], color[2], on)
    })
    place.needsUpdate = shine.needsUpdate = true
  }
  update()
  return {
    mesh, spots, update,
    dispose() {
      geometry.dispose()
      sheet.dispose()
      paint.dispose()
    },
  }
}
