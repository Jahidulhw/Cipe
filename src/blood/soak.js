import { grimeTexture } from '../clown/paint.js'

// Cover a lit material in blood. where is GLSL for how much of it there is at
// p, the point at rest, from 0 to 1. scale turns p into metres, and bright
// makes up for a dim light. soaked is shared: { value }, from 0, clean, to 1.
// Returns the same material.
export function soak(material, soaked, where, scale = 1, bright = 1) {
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer)
    Object.assign(shader.uniforms, { soaked, grime: { value: grimeTexture() } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSoak;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoak = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSoak;\nuniform float soaked;\nuniform sampler2D grime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float soakWet = 0., soakRough = .4, soakThick = 0.;
        if (soaked > 0.) {
          vec3 p = vSoak, q = p*${scale.toFixed(5)};
          float reach = clamp(${where},0.,1.)*soaked;
          // Blotches a finger wide, finer ones in them, and lines where it ran.
          float soft = texture2D(grime,q.xy*7.3+q.z*vec2(5.7,6.3)).r, fine = texture2D(grime,q.zy*23.+q.x*vec2(15.1,9.)).r;
          float run = texture2D(grime,vec2(q.x*31.+q.z*27.,q.y*4.3)).r;
          float bare = smoothstep(.27,.74,soft*.5+fine*.18+run*.32);
          float cover = reach*1.22-.22-.98*bare;
          soakWet = smoothstep(-.03,.06,cover)*step(.001,reach);
          float thick = soakThick = smoothstep(.04,.5,cover);
          // Thin, it stains what is under it. Thick, it is nearly black.
          vec3 gore = mix(vec3(.04,.0008,.0014),vec3(.0085,.0002,.0005),smoothstep(.3,.7,fine*.55+run*.45)*.6+.4*thick)*${bright.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb,mix(diffuseColor.rgb*vec3(.15,.026,.021)+vec3(.005,0.,0.),gore,thick),soakWet);
          // Tacky more than wet, so it never shines like rubber.
          soakRough = mix(.74,.46,thick)+.62*(fine-.5)+.3*(run-.5);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,clamp(soakRough,.2,1.),soakWet);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // A light behind it only comes through red.
        totalEmissiveRadiance = mix(totalEmissiveRadiance,dot(totalEmissiveRadiance,vec3(.2,.5,.3))*vec3(.34,.005,.008)*(1.-.62*soakThick),soakWet);`)
  }
  const key = material.customProgramCacheKey?.() ?? ''
  material.customProgramCacheKey = () => `${key} soak ${where} ${scale} ${bright}`
  return material
}

// Blood on what someone wears: these meshes swap to a bloody copy of their
// material, and back. Clean, they are exactly as they were. parts are
// [mesh, where, scale, bright].
export function createStainable(parts) {
  const soaked = { value: 0 }
  const skins = parts.map(([mesh, ...how]) => ({ mesh, clean: mesh.material, bloody: soak(mesh.material.clone(), soaked, ...how) }))
  const wear = on => { for (const { mesh, clean, bloody } of skins) mesh.material = on ? bloody : clean }
  return {
    get level() { return soaked.value },
    set level(to) {
      if ((to > 0) !== (soaked.value > 0)) wear(to > 0)
      soaked.value = to
    },
    // More of it, on top of what there is, and at least this much.
    add(more, least = 0) { this.level = Math.min(1, Math.max(this.level + more, least)) },
    // Wear it for a moment, to have its shaders made.
    try(during) {
      wear(true)
      try { return during() } finally { wear(soaked.value > 0) }
    },
  }
}

// His own hands and sleeves, blood running up from his fingers.
export const cipeParts = model => [
  ['Hands', '.86'], ['Cuffs', '.9'], ['Sleeves', 'smoothstep(1.2,.93,p.y)'],
].map(([name, where]) => [model.getObjectByName(name), where, 1, 3]).filter(([mesh]) => mesh)
// The hands he sees himself, in millimetres. Bare, it is on his knuckles and
// in his palms. The gloves catch it at the front.
export const fistParts = fists => fists.flatMap(({ children }) => children.map(mesh =>
  [mesh, 'max((.6+.4*smoothstep(20.,-24.,p.z))*smoothstep(-400.,-60.,p.y),smoothstep(-20.,42.,p.y))', 0.001]))
export const gloveParts = gloves => gloves.flatMap(({ children }) => children.map(mesh =>
  [mesh, 'smoothstep(-500.,-70.,p.y+.7*p.x)', 0.001]))
