import { MathUtils, Vector4 } from 'three'
import { blood } from './settings.js'
import { cells, columns, rows } from './shapes.js'

const { lerp, smoothstep } = MathUtils
const { floor, min, PI, random } = Math
const { most } = blood.lens

// Blood on the screen itself. It lands, slides down a little and fades. The
// final picture of the world is drawn through it, so it bends what is behind.
export function createLens() {
  const drops = Array.from({ length: most }, () => ({ x: 0, y: 0, size: 0, cell: 0, turn: 0, strength: 0, life: 1, age: 1, slide: 0 }))
  const uniforms = {
    lens: { value: drops.map(() => new Vector4()) }, lensForm: { value: drops.map(() => new Vector4()) },
    lensCount: { value: 0 }, lensShapes: { value: null },
  }
  let next = 0
  return {
    uniforms,
    // near is how close it was, from 0 to 1.
    splash(near, level) {
      const count = Math.round(lerp(0.4, blood.lens.each, near) * level.amount + random() * 0.6)
      for (let i = 0; i < count; i++) {
        const big = random() < 0.3 + 0.35 * near, kind = big ? 'splat' : 'drop'
        // More of it towards the edges, so he can still see.
        const a = random() * 2 * PI, r = lerp(0.24, 0.56, random() ** 0.6)
        Object.assign(drops[next], {
          x: 0.5 + r * Math.cos(a), y: 0.5 + r * Math.sin(a), size: level.big * (big ? lerp(0.1, 0.24, random()) : lerp(0.018, 0.05, random())),
          cell: cells[kind][floor(random() * cells[kind].length)], turn: random() * 2 * PI, strength: lerp(0.8, 1, near), life: lerp(...blood.lens.life, random()), age: 0, slide: big ? 0.006 : 0.03 * random(),
        })
        next = (next + 1) % most
      }
    },
    update(dt) {
      let n = 0
      for (const drop of drops) {
        if (drop.age >= drop.life) continue
        drop.age += dt
        drop.y -= drop.slide * dt
        const left = 1 - smoothstep(drop.age / drop.life, 0.35, 1), land = min(1, drop.age / 0.05)
        uniforms.lens.value[n].set(drop.x, drop.y, drop.size * lerp(0.8, 1, land), drop.strength * left)
        uniforms.lensForm.value[n++].set(drop.cell, Math.sin(drop.turn), Math.cos(drop.turn), 0)
      }
      uniforms.lensCount.value = n
    },
    clear() {
      for (const drop of drops) drop.age = drop.life
      uniforms.lensCount.value = 0
    },
  }
}

// For the last pass over the picture. st is the place on the screen and frame
// the picture. Gives wetLens, how much is there, and lensBend, how far to
// look aside.
export const lensPaint = {
  declare: `
    uniform vec4 lens[${most}], lensForm[${most}];
    uniform int lensCount;
    uniform sampler2D lensShapes;
    uniform float aspect;
    float onLens(vec2 at) {
      float level = 0.;
      for (int i=0;i<${most};i++) {
        if (i >= lensCount) break;
        vec2 q = (at-lens[i].xy)*vec2(aspect,1.)/lens[i].z;
        if (max(abs(q.x),abs(q.y)) > .98) continue;
        q = vec2(lensForm[i].z*q.x-lensForm[i].y*q.y,lensForm[i].y*q.x+lensForm[i].z*q.y);
        if (max(abs(q.x),abs(q.y)) > .98) continue;
        level = max(level,texture2D(lensShapes,(vec2(mod(lensForm[i].x,${columns}.),floor(lensForm[i].x/${columns}.))+q*.5+.5)/vec2(${columns}.,${rows}.)).r*lens[i].w);
      }
      return level;
    }
  `,
  look: `
    float wetLens = lensCount > 0 ? onLens(st) : 0.;
    vec2 lensBend = vec2(dFdx(wetLens),dFdy(wetLens))*.35;
  `,
  // c is the finished colour.
  over: `
    if (wetLens > .01) {
      float cover = smoothstep(.2,.42,wetLens), thick = smoothstep(.34,.95,wetLens);
      vec3 film = c*vec3(.55,.05,.05)+vec3(.1,.003,.005);
      vec3 pool = vec3(.085,.002,.004)+c*vec3(.06,.004,.004);
      c = mix(c,mix(film,pool,thick),cover*.96);
      c += vec3(.5,.36,.36)*smoothstep(.02,.16,lensBend.y-lensBend.x*.6)*cover*.55;
    }
  `,
}
