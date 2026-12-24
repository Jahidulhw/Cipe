import { BufferAttribute, BufferGeometry, Color, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhongMaterial, Vector2, Vector3 } from 'three'
import { clown } from './settings.js'

const { cos, max, sin, PI } = Math
const links = 9 // pieces of string

// One red balloon on a string. It hangs above the hand that holds it, or
// drifts off on its own once nobody does.
export function createBalloon({ radius, string, lift, drag, wind, color } = clown.balloon) {
  const object = new Group()
  object.name = 'balloon'
  // Round on top, drawn in to a knot below.
  const profile = []
  for (let i = 0; i <= 18; i++) {
    const a = -PI / 2 + PI * i / 18, low = max(0, -sin(a))
    profile.push(new Vector2(max(0.0001, radius * cos(a) * (1 - 0.2 * low ** 1.5)), radius * sin(a) * (1 + 0.36 * low ** 2)))
  }
  profile.unshift(new Vector2(0.001, -1.55 * radius), new Vector2(0.13 * radius, -1.53 * radius), new Vector2(0.05 * radius, -1.42 * radius))
  const skin = new MeshPhongMaterial({ color, specular: 0x9a7f7f, shininess: 70, emissive: new Color(color).multiplyScalar(0.16), toneMapped: false })
  const ball = new Mesh(new LatheGeometry(profile, 22), skin)
  // The string, three-sided, bent again every frame.
  const cord = new BufferGeometry(), points = new Float32Array((links + 1) * 9), index = []
  for (let i = 0; i < links; i++) for (let k = 0; k < 3; k++) {
    const a = i * 3 + k, b = i * 3 + (k + 1) % 3
    index.push(a, b, a + 3, b, b + 3, a + 3)
  }
  cord.setIndex(index)
  cord.setAttribute('position', new BufferAttribute(points, 3))
  const thread = new Mesh(cord, new MeshBasicMaterial({ color: 0xcfc6b4, toneMapped: false }))
  thread.frustumCulled = false
  object.add(ball, thread)

  const at = new Vector3(), speed = new Vector3(), pull = new Vector3(), knot = new Vector3(), end = new Vector3(), up = new Vector3(0, 1, 0), lean = new Vector3()
  let time = Math.random() * 20, ready = false
  function draw(hand) {
    lean.copy(up).multiplyScalar(2.2).add(pull.subVectors(at, hand).normalize()).normalize()
    ball.quaternion.setFromUnitVectors(up, lean)
    ball.position.copy(at)
    knot.copy(lean).multiplyScalar(-1.55 * radius).add(at)
    // Slack string hangs in a curve.
    const slack = max(0, string - knot.distanceTo(hand)) * 0.6
    for (let i = 0; i <= links; i++) {
      const u = i / links, sag = 4 * u * (1 - u)
      const x = hand.x + (knot.x - hand.x) * u + 0.02 * sag * sin(time * 1.9 + u * 7), y = hand.y + (knot.y - hand.y) * u - slack * sag, z = hand.z + (knot.z - hand.z) * u + 0.02 * sag * cos(time * 1.6 + u * 6)
      for (let k = 0; k < 3; k++) points.set([x + 0.0035 * cos(k * 2 * PI / 3), y, z + 0.0035 * sin(k * 2 * PI / 3)], (i * 3 + k) * 3)
    }
    cord.attributes.position.needsUpdate = true
  }
  return {
    object, position: at,
    // Put it somewhere at once, hanging still.
    place(x, y, z) {
      at.set(x, y, z)
      speed.set(0, 0, 0)
      ready = true
    },
    // hand is where its string is held, or null. Loose, it drifts along with
    // flow, an x, y and z speed.
    update(dt, hand, flow = null) {
      time += dt
      if (hand && !ready) this.place(hand.x, hand.y + string + radius, hand.z)
      const gust = wind * (0.6 + 0.4 * sin(time * 0.7))
      if (!hand) {
        speed.x += ((flow?.x ?? 0) - speed.x) * Math.min(1, 1.2 * dt)
        speed.y += ((flow?.y ?? 0.25) + 0.07 * sin(time * 1.4) - speed.y) * Math.min(1, 1.2 * dt)
        speed.z += ((flow?.z ?? 0) - speed.z) * Math.min(1, 1.2 * dt)
        at.addScaledVector(speed, dt)
        draw(end.set(at.x - speed.x * 0.35, at.y - string - radius, at.z - speed.z * 0.35))
        return
      }
      speed.x += (gust * sin(time * 0.53 + 1) - drag * speed.x) * dt
      speed.z += (gust * cos(time * 0.41) - drag * speed.z) * dt
      speed.y += (lift - drag * speed.y) * dt
      at.addScaledVector(speed, dt)
      // The string only pulls when it is tight.
      pull.subVectors(at, hand)
      const far = pull.length(), reach = string + 1.5 * radius
      if (far > reach) {
        pull.divideScalar(far)
        at.copy(hand).addScaledVector(pull, reach)
        const away = speed.dot(pull)
        if (away > 0) speed.addScaledVector(pull, -away)
      }
      draw(hand)
    },
    dispose() {
      object.removeFromParent()
      ball.geometry.dispose()
      skin.dispose()
      cord.dispose()
      thread.material.dispose()
    },
  }
}
