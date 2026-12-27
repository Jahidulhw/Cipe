import {
  Box3, ExtrudeGeometry, Frustum, Matrix4, Mesh, Path, Shape, ShapeGeometry,
  SRGBColorSpace, UnsignedByteType, Vector2, Vector3,
} from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { furniture, homecoming } from '../config.js'
import { black, cylinder, group, metal, paint, place, sheet } from './kit.js'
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
  return geometry
}

// Clip the convex glass outline in local space before the perspective divide.
// At grazing angles part of the arch can be behind the eye. Projecting its
// bounding box then gives invalid bounds and can leave stale pixels on screen.
function glassBounds(geometry) {
  const outline = geometry.attributes.position
  const projection = new Matrix4()
  const frustum = new Frustum()
  const box = new Box3()
  // Clipping adds at most one vertex per plane. Reuse both buffers each frame.
  const buffer = () => Array.from({ length: outline.count + 6 }, () => new Vector3())
  let input = buffer(), output = buffer()
  return (camera, world) => {
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world)
    frustum.setFromProjectionMatrix(projection)
    let count = outline.count
    for (let i = 0; i < count; i++) input[i].fromBufferAttribute(outline, i)
    for (const plane of frustum.planes) {
      let size = 0, a = input[count - 1], da = plane.distanceToPoint(a)
      for (let i = 0; i < count; i++) {
        const b = input[i], db = plane.distanceToPoint(b)
        if ((da >= 0) !== (db >= 0)) output[size++].lerpVectors(a, b, da / (da - db))
        if (db >= 0) output[size++].copy(b)
        a = b
        da = db
      }
      if (size < 3) return null
      count = size
      const temp = input
      input = output
      output = temp
    }
    box.makeEmpty()
    for (let i = 0; i < count; i++) box.expandByPoint(input[i].applyMatrix4(projection))
    return box
  }
}

export function createMirror() {
  const mirror = new Reflector(glassShape(), {
    color: 0xb7babb, textureWidth: 1, textureHeight: 1,
    clipBias: 0.0002, multisample: 4,
  })
  mirror.name = 'dresserMirror'
  mirror.layers.set(spec.glassLayer)
  const decal = paint('#fff', { map: mirrorPrint(), transparent: true, roughness: 0.48, depthWrite: false })
  const print = place(mirror, new Mesh(mirror.geometry, decal), 0, 0, 0.0004)
  print.layers.set(spec.glassLayer)
  print.renderOrder = 1
  const render = mirror.onBeforeRender
  const target = mirror.getRenderTarget()
  // Clamp individual MSAA samples before resolving. On very small triangles
  // extrapolated vertex colours can otherwise leave dark specks in the HDR pass.
  target.texture.type = UnsignedByteType
  target.texture.colorSpace = SRGBColorSpace
  const visibleBounds = glassBounds(mirror.geometry)
  const pixels = new Vector2()

  mirror.onBeforeRender = function (renderer, scene, camera) {
    // Do not recursively draw the room into the lighting probe or item height map.
    if (!camera.isPerspectiveCamera || scene.overrideMaterial || renderer.getRenderTarget()) return

    // Only shade pixels behind the glass. The reflection camera views the same
    // slice of the screen with its horizontal direction reversed.
    const box = visibleBounds(camera, this.matrixWorld)
    if (!box) return
    const { min, max } = box
    renderer.getDrawingBufferSize(pixels)
    const scale = spec.resolutionScale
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
    reflected.layers.disable(spec.glassLayer)
    reflected.layers.enable(spec.bodyLayer)
    reflected.layers.enable(homecoming.mirror.layer)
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
  // Sloping silver lip between the recessed glass and the inside of the wood.
  const outer = arch(new Shape(), spec.rim - 0.001).getPoints(64)
  const inner = arch(new Shape(), spec.rim + spec.bevel).getPoints(64)
  const edge = paint('#cee2e0', { metalness: 0.64, roughness: 0.18 })
  sheet(frame, edge, outer.length - 1, 1, (u, v) => {
    const { x, y } = (v ? inner : outer)[Math.round(u * (outer.length - 1))]
    return [x, y, spec.glassDepth + 0.0006 + (1 - v) * 0.003]
  })
}
