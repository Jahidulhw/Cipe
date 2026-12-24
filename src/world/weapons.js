import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial, PointLight } from 'three'
import { thumbnail } from '../firearms/thumbnails.js'

// The hotbar's pictures: a fist drawn here, the guns rendered from their
// armory models.
const fistArt = `
    <g transform="rotate(-16 36 36)" stroke-linejoin="round" stroke-linecap="round">
      <path fill="#383248" stroke="#f8dfbf" stroke-width="3" d="M15 33V17Q16 7 28 10Q34 2 42 9Q52 7 55 15Q64 15 64 25V37Q63 46 55 53V65H21V53Q7 40 9 36Z"/>
      <g stroke="#673829" stroke-width="2.4">
        <path fill="#e68f5e" d="M23 56V50L14 34L24 17L61 25V37Q61 45 53 51V56Z"/>
        <path fill="#ffcb95" d="M17 31V18Q17 10 29 12Q34 5 42 11Q51 9 54 17Q62 16 62 25V32Q61 39 52 36Q46 40 40 35Q35 39 29 34L24 36Z"/>
        <path fill="none" d="M29 12V25M42 11V30Q42 34 40 35M54 17V31Q54 35 52 36"/>
        <path fill="#ffb478" d="M22 50Q9 43 12 34L18 26L38 27Q43 36 34 39L27 40Q34 42 34 48"/>
      </g>
      <path fill="none" stroke="#ffe6bd" stroke-width="3.5" d="M22 17H25M33 14H38M46 16H49M20 31H34"/>
      <path fill="none" stroke="#9e89cb" stroke-width="3" d="M26 60H50"/>
    </g>`

export function gunPicture(id) {
  if (id === 'fist') return `<svg viewBox="0 0 74 74" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${fistArt}</svg>`
  const src = thumbnail(id)
  return src ? `<img alt="" src="${src}">` : ''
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
