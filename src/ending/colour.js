import { DepthTexture, MathUtils, PerspectiveCamera, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { world } from '../config.js'

const { lerp, smoothstep } = MathUtils
export const spreadTime = 13

// One live view of the rebuilt bay. Reconstruct each surface from its depth
// so the advancing rim stays on the ground as the camera climbs. Even the
// distant shore has its own arrival time. The sky clears from the horizon up.
export function createColour(scene, renderer, origin) {
  const camera = new PerspectiveCamera(48, 1, 0.1, world.far)
  const size = new Vector2()
  const target = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) })
  const radius = { value: 0 }
  const material = new ShaderMaterial({
    uniforms: {
      frame: { value: target.texture }, depth: { value: target.depthTexture },
      centre: { value: new Vector3().copy(origin) }, radius,
      inverseLens: { value: camera.projectionMatrixInverse }, toWorld: { value: camera.matrixWorld },
    },
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame, depth;
      uniform mat4 inverseLens, toWorld;
      uniform float radius;
      uniform vec3 centre;
      void main() {
        vec3 rgb = texture2D(frame, st).rgb;
        float z = texture2D(depth, st).r;
        vec4 point = toWorld * inverseLens * vec4(vec3(st, z) * 2. - 1., 1.);
        vec3 p = point.xyz / point.w;
        float d = distance(p, centre);
        if (z >= 1.) d = 105. + 115. * smoothstep(0., .52, normalize(p - centre).y);
        float width = .9 + .085 * d;
        float inside = smoothstep(d - width, d + width, radius);
        float light = dot(rgb, vec3(.24, .66, .10));
        vec3 grey = vec3(.035 + .44 * light);
        vec3 glow = vec3(.64, .95, 1.) * inside * (1. - inside);
        gl_FragColor = vec4(mix(grey, rgb, inside) + glow, 1.);
      }`,
  })
  const quad = new FullScreenQuad(material)
  return {
    draw(time, aspect) {
      const u = Math.min(1, time / spreadTime)
      const lift = smoothstep(u, 0.015, 0.84)
      const { x, y, z } = origin
      camera.aspect = aspect
      // Pull back along the tour clearing, out of the random tree crowns.
      camera.position.set(x + lerp(0.45, -6, lift), y + lerp(0.72, 11, lift), z + lerp(1.3, 10, lift))
      const pan = smoothstep(u, 0.4, 1)
      camera.lookAt(x - 5 * lift - 8 * pan, y + pan, z - 7 * lift - 15 * pan)
      camera.updateProjectionMatrix()
      // Slow over the petals, then across the inlet, and finally out to sea.
      radius.value = 0.3 + 9 * u + 290 * u ** 3 + 200 * u ** 12
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try { renderer.render(scene, camera) } finally { renderer.setRenderTarget(previous) }
      quad.render(renderer)
    },
    dispose() {
      target.dispose()
      quad.dispose()
      material.dispose()
    },
  }
}
