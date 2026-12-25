import { AdditiveBlending, CatmullRomCurve3, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three'
import { guide } from '../guide/settings.js'
import { glowTexture } from '../models/flower.js'

const { tour } = guide
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Only the next memory speaks. Doubling back never repeats a line, and
// sprinting from the wall to the shore doesn't cut the first one short.
export function createMemories(place, voice) {
  const stops = [
    [place.wall(tour.ledge.x), 'The sea wall', 'ledge-ask'],
    [place.pebbles, 'Mirror Beach', 'skip-some'],
    [place.bench, 'The nap bench', 'doze'],
    [place.loss, 'Where I lost her', null],
  ].map(([p, name, line]) => ({ x: p.x, y: place.elevation(p.x, p.z) + guide.size, z: p.z, name, line }))
  const pending = []
  let next = 0, source = null
  return {
    get next() { return stops[next] },
    get last() { return stops.at(-1) },
    get ready() { return !stops[next].line && !pending.length && !voice.speaking },
    prepare: pause => voice.prepare(pause, [...stops.slice(0, -1).map(p => p.line), 'giggle-1']),
    update(dt, cipe, yaw) {
      const stop = stops[next]
      if (stop.line && distance(cipe, stop) < tour.close.far) {
        pending.push(stop)
        next++
      }
      if (pending.length && !voice.speaking) {
        source = pending.shift()
        voice.say(source.line)
      }
      if (source) voice.update(dt, source, cipe, yaw)
    },
  }
}

// A few white pinpricks just above Pip's actual footprints. The twists at
// Tide Hall and the shortcut over the wall are easy to lose in the fog.
export function tracePath(scene, place) {
  const { ledge, stones, bench, flower, spot } = tour.paths
  const wall = place.wall(tour.ledge.x), seat = place.bench.at(tour.nap.across, 0.9)
  const path = [...tour.route, ...ledge, [wall.x, wall.z], ...stones, ...bench, [seat.x, seat.z], ...flower, ...spot.slice(0, -1)]
  const curve = new CatmullRomCurve3(path.map(([x, z]) => new Vector3(x, 0, z)))
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.65))
  const geometry = new BufferGeometry().setFromPoints(points.map(p => {
    p.y = Math.max(place.sea, place.elevation(p.x, p.z)) + 0.22
    return p
  }))
  geometry.setAttribute('step', new Float32BufferAttribute(points.map((_, i) => i), 1))
  const time = { value: 0 }
  const material = new ShaderMaterial({
    uniforms: { time, glow: { value: glowTexture() } },
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    vertexShader: `
      uniform float time;
      attribute float step;
      varying float light;
      void main() {
        vec3 p = position;
        p.y += .06 * sin(time * 1.7 + step);
        vec4 eye = viewMatrix * vec4(p, 1.);
        light = (.41 + .48 * pow(.5 + .5*cos(step * .46 - time * 2.5), 4.))
          * (1. - smoothstep(12., 30., -eye.z));
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(110. / -eye.z, 6., 24.);
      }`,
    fragmentShader: `
      varying float light;
      uniform sampler2D glow;
      void main() { gl_FragColor = vec4(vec3(1.), light * texture2D(glow, gl_PointCoord).a); }`,
  })
  const pathLights = new Points(geometry, material)
  scene.add(pathLights)
  return {
    update(dt) { time.value += dt },
    hide() { pathLights.visible = false },
    dispose() {
      pathLights.removeFromParent()
      material.dispose()
      geometry.dispose()
    },
  }
}
