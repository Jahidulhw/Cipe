import {
  BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry,
  AdditiveBlending, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight, Scene, SphereGeometry, TorusGeometry,
} from 'three'
import { world } from '../config.js'
export { createMonsterBody } from './creatures/body.js'
import { lowGraphics } from '../worlds/index.js'

const shadowGeometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2)
const shadowMaterial = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })

// A soft dark disc on the floor that grounds a moving shape without shadow maps.
export function blobShadow(radius) {
  const blob = new Mesh(shadowGeometry, shadowMaterial)
  blob.scale.setScalar(radius)
  blob.position.y = 0.01
  blob.renderOrder = -1
  return blob
}

// The Three.js scene for a layout. dispose() frees everything it made.
export async function buildWorld(layout, renderer, pause) {
  const scene = new Scene()
  scene.name = 'world'
  const { map } = layout
  const { buildLook } = await map.loadLook()
  const look = await buildLook(scene, layout, renderer, pause, lowGraphics)
  const door = createWorldDoor(layout.door)
  scene.add(door.root)

  function animate(dt) {
    look.update(dt)
  }

  let time = 0
  return {
    scene, door, animate, finishFrame: look.finishFrame, look,
    turn(sounds, how) { map.turn({ look, sounds }, how) },
    update(dt, locked) {
      time += dt
      animate(dt)
      door.update(time, locked, look.doorPower)
    },
    dispose() {
      look.dispose()
      scene.traverse(node => {
        if (node.isInstancedMesh) node.dispose()
        if (node.geometry && !shared.has(node.geometry)) node.geometry.dispose()
        if (node.material && !sharedMaterials.has(node.material)) node.material.dispose()
      })
      scene.clear()
    },
  }
}

// Geometry shared by every world stays loaded when one is unloaded.
const shared = new Set([shadowGeometry])
const sharedMaterials = new Set([shadowMaterial])

// Feather the light outwards from the open frame, leaving the portal clear.
function frameGlow(width, height, glow, halo) {
  const root = new Group()
  const paint = new MeshBasicMaterial({ color: glow, vertexColors: true, transparent: true,
    depthWrite: false, blending: AdditiveBlending, toneMapped: false })
  function strip(length, x, y, turn) {
    const plane = new PlaneGeometry(length, halo, 16, 8)
    const colors = []
    for (let row = 0; row <= 8; row++) for (let col = 0; col <= 16; col++) {
      const fade = Math.min(1, col / 2, (16-col) / 2)
      colors.push(1, 1, 1, fade * (row/8) ** 3)
    }
    plane.setAttribute('color', new Float32BufferAttribute(colors, 4))
    const mesh = new Mesh(plane, paint)
    mesh.rotation.set(0, Math.PI, turn)
    mesh.position.set(x, y, -0.14)
    root.add(mesh)
  }
  for (const s of [-1,1]) strip(height + halo, s*(width+halo)/2, height/2, s*Math.PI/2)
  strip(width+halo, 0, height+halo/2, 0)
  return { root, paint }
}

function createWorldDoor({ x, z, yaw }) {
  const { width, height, frame: thick, glow, halo } = world.door
  const root = new Group()
  root.name = 'worldDoor'
  root.position.set(x, 0, z)
  root.rotation.y = yaw
  const frameMaterial = new MeshLambertMaterial({ color: '#2c2238' })
  const post = new BoxGeometry(thick, height + thick, 0.24)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(post, frameMaterial)
    mesh.position.set(side * (width + thick) / 2, (height + thick) / 2, 0)
    root.add(mesh)
  }
  const lintel = new Mesh(new BoxGeometry(width + 2 * thick, thick, 0.24), frameMaterial)
  lintel.position.y = height + thick / 2
  root.add(lintel)
  // A glowing strip around the opening on the front.
  const glowMaterial = new MeshBasicMaterial({ color: glow, fog: false })
  const strips = [[0.03, height, -(width / 2 + 0.015), height / 2], [0.03, height, width / 2 + 0.015, height / 2],
    [width + 0.06, 0.03, 0, height + 0.015]]
  for (const [w, h, sx, sy] of strips) {
    const strip = new Mesh(new BoxGeometry(w, h, 0.02), glowMaterial)
    strip.position.set(sx, sy, -0.125)
    root.add(strip)
  }
  // Seen from behind, the opening is closed.
  const backing = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ color: '#1b1522' }))
  backing.position.set(0, height / 2, 0.02)
  root.add(backing)
  const aura = frameGlow(width, height, glow, halo)
  root.add(aura.root)
  const light = new PointLight(glow, 20, 12, 1.6)
  light.position.set(0, height * 0.6, -0.6)
  root.add(light)
  const seal = new Group()
  seal.name = 'doorSeal'
  seal.visible = false
  root.add(seal)
  const panel = new Mesh(new BoxGeometry(width, height, world.door.depth), frameMaterial)
  panel.position.y = height / 2
  seal.add(panel)
  for (const sign of [-1, 1]) {
    const strip = new Mesh(new BoxGeometry(0.034, height, 0.016), glowMaterial)
    strip.position.set(0, height / 2, -0.09)
    strip.rotation.z = sign * Math.atan(width / height)
    seal.add(strip)
  }
  const disk = new Mesh(new CylinderGeometry(0.23, 0.23, 0.06, 8), frameMaterial)
  disk.rotation.x = Math.PI / 2
  disk.position.set(0, height / 2, -0.13)
  const lock = new Mesh(new BoxGeometry(0.19, 0.14, 0.03), glowMaterial)
  lock.position.set(0, height / 2 - 0.04, -0.17)
  const shackle = new Mesh(new TorusGeometry(0.062, 0.017, 8, 18, Math.PI), glowMaterial)
  shackle.position.set(0, height / 2 + 0.03, -0.17)
  seal.add(disk, lock, shackle)

  return {
    root,
    update(time, locked, power = 1) {
      const pulse = 0.85 + 0.15 * Math.sin(time * 3)
      seal.visible = locked
      // Keep the point light in the scene. Removing it changes shader
      // variants on every lit material mid-frame.
      glowMaterial.color.set(locked ? world.door.seal : glow).multiplyScalar(pulse * power)
      aura.root.visible = !locked
      aura.paint.opacity = pulse * 0.72
      light.color.copy(glowMaterial.color)
      light.intensity = locked ? 4 : 20
    },
  }
}
