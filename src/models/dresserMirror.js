import { Box3, ExtrudeGeometry, Matrix4, Mesh, Path, Shape, ShapeGeometry, Vector2 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { furniture } from '../config.js'
import { black, cylinder, group, metal, paint, place } from './kit.js'
import { mirrorPrint } from './mirrorPrint.js'

const spec = furniture.dresser.mirror

// Both edges of the bent rail and the silvered glass follow the same arch.
// Origin is the centre of the bottom rail. The glass faces local +Z.
function arch(path, inset) {
  const x = spec.w / 2 - inset
  const y = spec.h - inset - spec.rise
  path.moveTo(-x, inset)
  path.lineTo(x, inset)
  path.lineTo(x, y)
  path.quadraticCurveTo(0, y + 2 * spec.rise, -x, y)
  path.closePath()
  return path
}

function glassShape() {
  const geometry = new ShapeGeometry(arch(new Shape(), spec.rim - 0.002), 64)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / spec.w, position.getY(i) / spec.h)
  }
  geometry.computeBoundingBox()
  return geometry
}

export function createMirror() {
  const mirror = new Reflector(glassShape(), {
    color: 0xb7babb, textureWidth: spec.resolution, textureHeight: spec.resolution,
    clipBias: 0.0002, multisample: 0,
  })
  mirror.name = 'dresserMirror'
  const render = mirror.onBeforeRender
  const target = mirror.getRenderTarget()
  const projection = new Matrix4()
  const box = new Box3()
  const pixels = new Vector2()

  mirror.onBeforeRender = function (renderer, scene, camera) {
    // Do not recursively draw the room into the lighting probe or item height map.
    if (!camera.isPerspectiveCamera || scene.overrideMaterial || renderer.getRenderTarget()) return

    // Only shade pixels behind the glass. The reflection camera views the same
    // slice of the screen with its horizontal direction reversed.
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld)
    box.copy(this.geometry.boundingBox)
    const { min, max } = box
    const e = projection.elements
    const nearest = e[15] + Math.min(e[3] * min.x, e[3] * max.x) + Math.min(e[7] * min.y, e[7] * max.y)
    if (nearest > camera.near) {
      box.applyMatrix4(projection)
      if (min.x > 1 || max.x < -1 || min.y > 1 || max.y < -1) return
    } else {
      // A corner crosses the eye plane when looking sharply along the wall.
      min.set(-1, -1, 0)
      max.set(1, 1, 0)
    }
    renderer.getDrawingBufferSize(pixels)
    const scale = Math.min(1, spec.resolution / Math.max(pixels.x, pixels.y))
    const w = Math.max(1, Math.round(pixels.x * scale))
    const h = Math.max(1, Math.round(pixels.y * scale))
    target.setSize(w, h)
    const left = Math.max(0, Math.floor((1 - max.x) * w / 2) - 2)
    const right = Math.min(w, Math.ceil((1 - min.x) * w / 2) + 2)
    const bottom = Math.max(0, Math.floor((1 + min.y) * h / 2) - 2)
    const top = Math.min(h, Math.ceil((1 + max.y) * h / 2) + 2)
    target.scissorTest = true
    target.scissor.set(left, bottom, right - left, top - bottom)

    // Ordinary scene meshes reflect automatically. A first-person body can
    // also live on a layer hidden from the eye camera to avoid seeing inside it.
    const reflected = this.getReflectionCamera(camera)
    reflected.layers.mask = camera.layers.mask
    reflected.layers.enable(spec.bodyLayer)
    render.call(this, renderer, scene, camera)
  }
  return mirror
}

export function mirrorSurround(parent, wood) {
  const frame = group(parent, 0, 0, spec.z)
  const shape = arch(new Shape(), 0)
  shape.holes.push(arch(new Path(), spec.rim))
  const geometry = new ExtrudeGeometry(shape, {
    depth: spec.d - 0.004, bevelEnabled: true,
    bevelSegments: 3, bevelSize: 0.002, bevelThickness: 0.002, curveSegments: 64,
  })
  const rail = place(frame, new Mesh(geometry, wood), 0, 0, -spec.d / 2 + 0.002)
  rail.name = 'arched rail'
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    // Let the wood grain follow the arch across the crown and run vertically
    // down the long straight stiles.
    const side = y < spec.h - spec.rise && y > spec.rim
    uv.setXY(i, side ? y : x, side ? x : y + spec.rise * (2 * x / spec.w) ** 2)
  }
  const backing = new ExtrudeGeometry(arch(new Shape(), 0.007), {
    depth: 0.005, bevelEnabled: false, curveSegments: 64,
  })
  place(frame, new Mesh(backing, paint('#63391f')), 0, 0, -spec.d / 2)
  for (const side of [-1, 1]) {
    const peg = group(frame, side * spec.w / 2, 0.145, 0)
    peg.rotation.z = -side * Math.PI / 2
    cylinder(peg, metal, 0, 0.009, 0, 0.013, 0.018)
    cylinder(peg, black, 0, 0.025, 0, 0.022, 0.023, 0.021)
    cylinder(peg, metal, 0, 0.017, 0, 0.0225, 0.003)
  }
  const decal = paint('#fff', { map: mirrorPrint(), transparent: true, roughness: 0.48, depthWrite: false })
  place(frame, new Mesh(glassShape(), decal), 0, 0, 0.009)
}
