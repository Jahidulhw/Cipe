import { grimeTexture } from '../clown/paint.js'

// Cover a lit material in blood. where is GLSL for how much of it there is at
// p, the point at rest, from 0 to 1. scale turns p into metres. soaked is
// shared: { value }, from 0, clean, to 1. Returns the same material.
export function soak(material, soaked, where, scale = 1) {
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
        float soakWet = 0.;
        if (soaked > 0.) {
          vec3 p = vSoak, q = p*${scale.toFixed(5)};
          float reach = clamp(${where},0.,1.)*soaked;
          float soft = texture2D(grime,q.xy*3.1+q.z*vec2(1.7,2.3)).r, fine = texture2D(grime,q.zy*8.3+q.x*vec2(5.1,3.)).r;
          float run = texture2D(grime,vec2(q.x*13.+q.z*11.,q.y*1.7)).r;
          float cover = reach*1.3-.3-.66*mix(soft*.55+fine*.45,run,.42);
          soakWet = smoothstep(-.02,.05,cover)*step(.001,reach);
          float thick = smoothstep(.02,.4,cover);
          vec3 gore = mix(vec3(.1,.002,.0035),vec3(.02,.0004,.001),smoothstep(.25,.75,fine*.6+run*.4));
          diffuseColor.rgb = mix(diffuseColor.rgb,mix(diffuseColor.rgb*vec3(.42,.03,.025)+vec3(.018,0.,0.),gore,thick),soakWet);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,.24,soakWet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.-.93*soakWet;')
  }
  const key = material.customProgramCacheKey?.() ?? ''
  material.customProgramCacheKey = () => `${key} soak ${where} ${scale}`
  return material
}

// Blood on what someone wears: named meshes swap to a bloody copy of their
// material, and back. Clean, they are exactly as they were. parts are
// [mesh, where, scale].
export function createStainable(parts) {
  const soaked = { value: 0 }
  const skins = parts.map(([mesh, where, scale]) => ({ mesh, clean: mesh.material, bloody: soak(mesh.material.clone(), soaked, where, scale) }))
  const wear = on => { for (const { mesh, clean, bloody } of skins) mesh.material = on ? bloody : clean }
  return {
    get level() { return soaked.value },
    set level(to) {
      if ((to > 0) !== (soaked.value > 0)) wear(to > 0)
      soaked.value = to
    },
    // Wear it for a moment, to have its shaders made.
    try(during) {
      wear(true)
      try { return during() } finally { wear(soaked.value > 0) }
    },
  }
}

// His own hands and sleeves, blood running up from his fingers.
export const cipeParts = model => [
  ['Hands', '1.'], ['Cuffs', '1.'], ['Sleeves', 'smoothstep(1.2,.93,p.y)'],
].map(([name, where]) => [model.getObjectByName(name), where, 1]).filter(([mesh]) => mesh)
