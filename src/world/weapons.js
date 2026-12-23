import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Line,
  LineBasicMaterial, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, PointLight,
} from 'three'
import { guns } from '../config.js'

// Side views of the made-up guns, for the shop and the hotbar. The
// barrel points right. Static markup built only from config colours.
const art = {
  pistol: ({ color, accent }) => `
    <rect x="18" y="22" width="54" height="13" rx="3" fill="${color}"/>
    <rect x="20" y="25" width="36" height="3" fill="${accent}"/>
    <path d="M24 35h16l-4 26h-14z" fill="${color}"/>
    <path d="M40 35h6v6c0 3-3 4-6 4z" fill="none" stroke="${color}" stroke-width="2.5"/>`,
  shotgun: ({ color, accent }) => `
    <rect x="34" y="24" width="60" height="6" rx="2" fill="#3a3a40"/>
    <rect x="34" y="31" width="52" height="5" rx="2" fill="#3a3a40"/>
    <rect x="52" y="34" width="20" height="7" rx="3" fill="${accent}"/>
    <path d="M4 34l30-9v14l-6 3h-14l-10 6z" fill="${color}"/>`,
  smg: ({ color, accent }) => `
    <rect x="22" y="22" width="52" height="16" rx="3" fill="${color}"/>
    <rect x="74" y="27" width="16" height="5" fill="#3a3a40"/>
    <rect x="46" y="38" width="9" height="22" rx="2" fill="#3a3a40"/>
    <path d="M28 38h11l-3 16h-10z" fill="${color}"/>
    <rect x="6" y="26" width="16" height="6" fill="${color}"/>
    <rect x="26" y="26" width="40" height="3" fill="${accent}"/>`,
  rifle: ({ color, accent }) => `
    <rect x="30" y="27" width="66" height="5" rx="2" fill="#3a3a40"/>
    <rect x="22" y="25" width="40" height="10" rx="2" fill="${color}"/>
    <rect x="34" y="16" width="24" height="6" rx="3" fill="${accent}"/>
    <rect x="44" y="21" width="4" height="4" fill="#3a3a40"/>
    <path d="M2 30l20-5v14l-6 2h-10z" fill="${color}"/>
    <path d="M30 35h8l-3 12h-7z" fill="${color}"/>`,
  keyboard: () => `
    <rect x="8" y="22" width="84" height="26" rx="4" fill="#1d1f24"/>
    <g fill="#39ff7a">${Array.from({ length: 30 }, (_, i) =>
      `<rect x="${13 + (i % 10) * 8}" y="${26 + Math.floor(i / 10) * 7}" width="6" height="5" rx="1"/>`).join('')}</g>`,
}

export function gunPicture(id) {
  return `<svg viewBox="0 0 100 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${art[id](guns[id] ?? {})}</svg>`
}

const dark = new MeshLambertMaterial({ color: '#2b2b31' })
function part(group, material, w, h, d, x, y, z) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}
function tube(group, material, radius, length, x, y, z) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, length, 10), material)
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

// A gun as plain shapes, built with the barrel along -Z and the grip at
// the origin, where the hand holds it. muzzle marks the barrel's end.
export function createGunModel(id) {
  const { color, accent } = guns[id]
  const body = new MeshLambertMaterial({ color })
  const stripe = new MeshBasicMaterial({ color: accent })
  const gun = new Group()
  gun.name = id
  let end = 0
  if (id === 'pistol') {
    part(gun, body, 0.032, 0.035, 0.19, 0, 0.055, -0.06)
    part(gun, stripe, 0.034, 0.006, 0.12, 0, 0.066, -0.06)
    part(gun, body, 0.028, 0.1, 0.04, 0, 0, 0).rotation.x = -0.25
    end = -0.16
  } else if (id === 'shotgun') {
    tube(gun, dark, 0.016, 0.62, 0, 0.06, -0.33)
    tube(gun, dark, 0.012, 0.5, 0, 0.032, -0.29)
    part(gun, stripe, 0.04, 0.035, 0.14, 0, 0.032, -0.3)
    part(gun, body, 0.04, 0.06, 0.16, 0, 0.05, -0.02)
    part(gun, body, 0.035, 0.09, 0.05, 0, -0.01, 0.02).rotation.x = -0.3
    part(gun, body, 0.04, 0.07, 0.24, 0, 0.03, 0.17).rotation.x = 0.12
    end = -0.64
  } else if (id === 'smg') {
    part(gun, body, 0.045, 0.07, 0.28, 0, 0.06, -0.08)
    part(gun, stripe, 0.047, 0.008, 0.2, 0, 0.088, -0.08)
    tube(gun, dark, 0.012, 0.1, 0, 0.07, -0.26)
    part(gun, dark, 0.03, 0.14, 0.04, 0, -0.03, -0.12)
    part(gun, body, 0.032, 0.09, 0.045, 0, 0, 0).rotation.x = -0.25
    part(gun, body, 0.02, 0.03, 0.16, 0, 0.07, 0.12)
    end = -0.31
  } else {
    tube(gun, dark, 0.012, 0.6, 0, 0.065, -0.45)
    part(gun, body, 0.045, 0.07, 0.36, 0, 0.055, -0.08)
    tube(gun, stripe, 0.022, 0.2, 0, 0.125, -0.1)
    part(gun, body, 0.032, 0.09, 0.045, 0, 0, 0).rotation.x = -0.25
    part(gun, body, 0.04, 0.09, 0.26, 0, 0.04, 0.2).rotation.x = 0.1
    end = -0.75
  }
  const muzzle = new Object3D()
  muzzle.position.set(0, id === 'pistol' ? 0.055 : 0.065, end)
  gun.add(muzzle)
  // A bright star at the muzzle for a frame or two after each shot.
  const flash = new Group()
  const flashMaterial = new MeshBasicMaterial({ color: '#ffd36b', transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })
  for (const turn of [0, Math.PI / 2]) {
    const plane = new Mesh(new PlaneGeometry(0.12, 0.12), flashMaterial)
    plane.rotation.z = turn
    plane.rotation.y = Math.PI / 4
    flash.add(plane)
  }
  const cap = new Mesh(new PlaneGeometry(0.1, 0.1), flashMaterial)
  cap.rotation.x = Math.PI / 2
  flash.add(cap)
  flash.visible = false
  muzzle.add(flash)
  return { model: gun, muzzle, flash }
}

// Bright lines from the muzzle to where each pellet landed, a flash of
// light at the muzzle, both gone in a few hundredths of a second.
export function createShotEffects(scene) {
  const tracers = []
  const material = new LineBasicMaterial({ color: '#fff1b0', transparent: true, fog: false })
  const light = new PointLight('#ffcc66', 0, 7, 1.5)
  scene.add(light)
  let lightTime = 0
  return {
    tracer(from, to) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([from.x, from.y, from.z, to.x, to.y, to.z]), 3))
      const line = new Line(geometry, material.clone())
      scene.add(line)
      tracers.push({ line, time: 0.07 })
    },
    flash(at) {
      light.position.copy(at)
      light.intensity = 25
      lightTime = 0.05
    },
    update(dt) {
      for (const tracer of [...tracers]) {
        tracer.time -= dt
        tracer.line.material.opacity = Math.max(0, tracer.time / 0.07)
        if (tracer.time <= 0) {
          tracer.line.removeFromParent()
          tracer.line.geometry.dispose()
          tracer.line.material.dispose()
          tracers.splice(tracers.indexOf(tracer), 1)
        }
      }
      if (lightTime > 0 && (lightTime -= dt) <= 0) light.intensity = 0
    },
  }
}
