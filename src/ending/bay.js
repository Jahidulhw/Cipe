import { EqualStencilFunc, FramebufferTexture, ReplaceStencilOp, ShaderMaterial, Vector2 } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { bay } from '../config.js'

// Start after the last collapse and the rain. The usual hunt grade preserves
// red and cyan everywhere. Here only Pip's flower can keep its colour.
export function breakBay(built, renderer, garden) {
  const { look, scene } = built
  // Keep the daylight state local to this visit. The ordinary map only
  // transitions one way, including retiring the fallen foliage batches.
  const fog = scene.fog.clone(), lights = new Map(), visible = new Set()
  scene.traverse(node => {
    if (node.isHemisphereLight || node.isDirectionalLight) lights.set(node, node.intensity)
    if (node.material?.visible) visible.add(node.material)
  })
  look.corrupt()
  look.uniforms.elapsed.value = bay.corruption.rain[1] + bay.corruption.skylineFall
  look.uniforms.cracked.value = 1
  look.update(0)
  const fallen = [...visible].filter(material => !material.visible)
  visible.clear()
  // During the bedroom preview the doorway owns stencil 1. Only start
  // marking the flower with that value once Cipe is on the other side.
  garden.visible = false
  garden.traverse(({ material }) => {
    if (!material) return
    material.stencilWrite = true
    material.stencilRef = 1
    material.stencilZPass = ReplaceStencilOp
    if (material.transparent) material.alphaTest = 0.01
  })
  const size = new Vector2(), frame = { value: null }
  const material = new ShaderMaterial({
    uniforms: { frame, flower: { value: false } }, toneMapped: false, depthTest: false, depthWrite: false,
    stencilWrite: true, stencilFunc: EqualStencilFunc, stencilRef: 0,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame;
      uniform bool flower;
      void main() {
        vec3 rgb = texture2D(frame, st).rgb;
        float light = dot(rgb, vec3(.24, .66, .10));
        float edge = smoothstep(.08, .54, dot(st-.5, st-.5));
        vec3 grey = vec3((.014 + light * (.72 + .23 * light)) * (1. - .46 * edge));
        // Transparent sparks mark the scenery behind them too. Keep just
        // the blue-green light there, even if a first-person hand overlaps.
        float lightOfPetals = smoothstep(.012, .14, min(rgb.b, rgb.g) - rgb.r);
        gl_FragColor = vec4(flower ? mix(grey, rgb, lightOfPetals) : grey, 1.);
      }`,
  })
  const quad = new FullScreenQuad(material)
  function grade(preview) {
    renderer.getDrawingBufferSize(size)
    if (frame.value?.image.width !== size.x || frame.value.image.height !== size.y) {
      frame.value?.dispose()
      frame.value = new FramebufferTexture(size.x, size.y)
    }
    renderer.copyFramebufferToTexture(frame.value)
    const auto = renderer.autoClear
    renderer.autoClear = false
    try {
      // In the room draw only inside the opening. Leave the bedroom lit.
      for (const layer of preview ? [1] : [0, 1]) {
        material.stencilRef = layer
        material.uniforms.flower.value = !preview && layer === 1
        material.uniformsNeedUpdate = true
        quad.render(renderer)
      }
    } finally { renderer.autoClear = auto }
  }
  built.finishFrame = () => grade(false)
  return {
    preview: () => grade(true),
    restore() {
      built.finishFrame = look.finishFrame
      const { elapsed, storm, cracked } = look.uniforms
      elapsed.value = -1
      storm.value = cracked.value = 0
      scene.fog = fog
      for (const [light, intensity] of lights) light.intensity = intensity
      for (const material of fallen) material.visible = true
      look.update(0)
      garden.traverse(({ material }) => {
        if (material) {
          material.stencilWrite = false
          material.alphaTest = 0
        }
      })
    },
    dispose() {
      frame.value?.dispose()
      quad.dispose()
      material.dispose()
    },
  }
}
