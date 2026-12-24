import { AlwaysStencilFunc, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ReplaceStencilOp, Scene, ShaderMaterial, Vector2, Vector3 } from 'three'
import { local, opening } from './link.js'

// Draws the space on the other side of an opening into the part of the
// screen where the opening shows, after the current space has been drawn:
// 1. mark the opening's pixels in the stencil buffer, where nothing in
//    front of it hides it; 2. draw the other space only there, from the
//    camera carried through the opening, cut at the far end of it, with a
//    view narrowed to the opening's on-screen rectangle so nothing outside
//    it is even considered.
export function createPortalRenderer(renderer) {
  const maskScene = new Scene()
  // A tilted doorway can straddle the near plane. Keep its whole silhouette
  // and test the original depth per pixel so the door and player still occlude it.
  const mask = new Mesh(new PlaneGeometry(opening.width, opening.height), new ShaderMaterial({
    vertexShader: `
      varying float clipZ;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        clipZ = gl_Position.z;
        gl_Position.z = 0.0;
      }`,
    fragmentShader: `
      varying float clipZ;
      void main() {
        gl_FragDepth = clamp(0.5 + 0.5 * clipZ * gl_FragCoord.w, 0.0, 1.0);
        gl_FragColor = vec4(0.0);
      }`,
    colorWrite: false, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
  }))
  mask.matrixAutoUpdate = false
  maskScene.add(mask)
  const through = new PerspectiveCamera()
  through.matrixAutoUpdate = false
  through.matrixWorldAutoUpdate = false
  const corner = new Vector3(), size = new Vector2()
  const frameMatrix = new Matrix4()

  function placeMask(frame, ahead) {
    // The plane faces +Z; turn it to face out of the opening's front.
    frameMatrix.makeRotationY(frame.yaw + Math.PI).setPosition(frame.x, opening.height / 2, frame.z)
    // Avoid a zero-area projection if a frame lands exactly on the threshold.
    if (ahead < 1e-5) {
      frameMatrix.elements[12] += Math.sin(frame.yaw) * (1e-5 - ahead)
      frameMatrix.elements[14] += Math.cos(frame.yaw) * (1e-5 - ahead)
    }
    mask.matrix.copy(frameMatrix)
    mask.matrixWorld.copy(frameMatrix)
  }

  // The opening's rectangle on screen in CSS pixels, or null when part of it
  // is behind the camera (then the whole screen is used), or false when it
  // cannot be seen at all.
  function screenRect(view) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, behind = 0
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set(x * opening.width / 2, y * opening.height / 2, 0).applyMatrix4(mask.matrixWorld)
      corner.applyMatrix4(view.matrixWorldInverse)
      if (corner.z >= 0) { behind++; continue }
      corner.applyMatrix4(view.projectionMatrix)
      left = Math.min(left, corner.x); right = Math.max(right, corner.x)
      bottom = Math.min(bottom, corner.y); top = Math.max(top, corner.y)
    }
    if (behind === 4) return false
    if (behind) return null
    if (right < -1 || left > 1 || top < -1 || bottom > 1) return false
    renderer.getSize(size)
    const x0 = Math.floor((Math.max(-1, left) + 1) / 2 * size.x), x1 = Math.ceil((Math.min(1, right) + 1) / 2 * size.x)
    const y0 = Math.floor((1 - Math.min(1, top)) / 2 * size.y), y1 = Math.ceil((1 - Math.max(-1, bottom)) / 2 * size.y)
    if (x1 - x0 < 1 || y1 - y0 < 1) return false
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, width: size.x, height: size.y }
  }

  // view: the camera just used. frame: this side's end of the opening.
  // other: the scene beyond. carry: Matrix4 from here to there. cut: the
  // Plane at the far end, facing into the space to show. far: how far to see.
  // around(enter): called with true before and false after drawing the
  // other side, to put Cipe's body there while he stands in the doorway.
  // Returns whether anything was drawn.
  function draw({ view, frame, other, carry, cut, far, around }) {
    const { ahead } = local(frame, view.position)
    if (ahead < 0) return false
    placeMask(frame, ahead)
    view.updateMatrixWorld()
    const rect = screenRect(view)
    if (rect === false) return false
    const autoClear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearStencil()
    renderer.render(maskScene, view)
    renderer.clearDepth()
    const gl = renderer.getContext()
    const stencil = renderer.state.buffers.stencil
    stencil.setTest(true)
    stencil.setFunc(gl.EQUAL, 1, 0xff)
    stencil.setOp(gl.KEEP, gl.KEEP, gl.KEEP)
    stencil.setLocked(true)

    through.fov = view.fov
    through.zoom = view.zoom
    through.aspect = view.aspect
    through.near = view.near
    through.far = far
    through.layers.mask = view.layers.mask
    if (rect) through.setViewOffset(rect.width, rect.height, rect.x, rect.y, rect.w, rect.h)
    else through.clearViewOffset()
    through.updateProjectionMatrix()
    through.matrixWorld.multiplyMatrices(carry, view.matrixWorld)
    through.matrixWorldInverse.copy(through.matrixWorld).invert()
    if (rect) {
      renderer.setViewport(rect.x, rect.height - rect.y - rect.h, rect.w, rect.h)
      renderer.setScissor(rect.x, rect.height - rect.y - rect.h, rect.w, rect.h)
      renderer.setScissorTest(true)
    }
    renderer.clippingPlanes = [cut]
    around?.(true)
    renderer.render(other, through)
    around?.(false)
    renderer.clippingPlanes = []
    if (rect) {
      renderer.setViewport(0, 0, rect.width, rect.height)
      renderer.setScissorTest(false)
    }
    stencil.setLocked(false)
    stencil.setTest(false)
    renderer.autoClear = autoClear
    return true
  }

  return { draw, camera: through }
}
