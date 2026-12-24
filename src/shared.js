import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { multiplayer as spec, player } from './config.js'
import { angleDelta } from './gait.js'

// Eye position, yaw, pitch, jump height, signed rest weight (bed negative), head turn.
function poseOf(eye, controls) {
  const bed = controls.bedPose
  const yaw = bed ? controls.standPose.yaw : eye.rotation.y
  return [...eye.position.toArray(), angleDelta(0, yaw), bed ? -bed.chin : eye.rotation.x,
    controls.air, bed ? -controls.restWeight : controls.restWeight, bed?.turn ?? 0]
}

function guest(cipe, member, scene) {
  const avatar = cipe.spawn()
  avatar.model.name = 'guest-' + member.id
  // Guest meshes are visible in first person, but stay out of room interaction rays.
  avatar.model.traverse(node => { if (node.isMesh) node.layers.enable(spec.layer) })
  scene.add(avatar.model)
  const eye = new PerspectiveCamera()
  const target = new Vector3()
  const label = document.createElement('div')
  label.className = 'guest-name'
  label.textContent = member.name
  document.body.appendChild(label)
  const rest = {
    restWeight: 0, seated: () => rest.restWeight > 0 && !rest.bedPose,
    standPose: { position: { y: player.eyeHeight }, pitch: 0 },
  }
  let fresh = true
  return {
    update([x, y, z, yaw, pitch, air, weight, turn], dt, view) {
      const k = fresh ? 1 : 1 - Math.exp(-spec.smoothing * dt)
      fresh = false
      eye.position.lerp(target.set(x, y, z), k)
      eye.rotation.set(MathUtils.lerp(eye.rotation.x, pitch, k),
        eye.rotation.y + k * angleDelta(eye.rotation.y, yaw), 0, 'YXZ')
      rest.restWeight = Math.abs(weight)
      rest.bedPose = weight < 0 ? { chin: -pitch, turn } : null
      avatar.update(eye, rest, dt, null, { air })
      avatar.model.visible = eye.position.distanceTo(view.position) > spec.hideNear
      target.copy(eye.position)
      target.y += spec.tagHeight
      target.project(view)
      label.hidden = !avatar.model.visible || Math.abs(target.z) > 1 || Math.abs(target.x) >= 1 || Math.abs(target.y) >= 1
      if (!label.hidden) {
        label.style.left = (1 + target.x) * 50 + '%'
        label.style.top = (1 - target.y) * 50 + '%'
      }
    },
    remove() {
      label.remove()
      avatar.model.removeFromParent()
      avatar.model.traverse(node => node.skeleton?.dispose())
    },
  }
}

export function shareBedroom({ session, scene, camera, controls, cipe, ceilingLight, doorway }) {
  const [x, z, yaw] = spec.spots[session.id]
  camera.position.set(x, player.eyeHeight, z)
  camera.rotation.set(player.pitch, yaw, 0, 'YXZ')
  const guests = new Map()
  const info = document.getElementById('room-info')
  info.hidden = false
  const status = () => {
    info.textContent = session.closed ? 'Disconnected · Esc for menu'
      : 'Room ' + session.code + '  ·  ' + session.members.size + ' / ' + spec.spots.length
  }
  status()
  let untilSend = 0
  let count = session.members.size
  return {
    toggle(type) { session.send({ type }) },
    update(dt, view) {
      if (session.members.size !== count) {
        count = session.members.size
        status()
      }
      if (ceilingLight.on !== session.light) ceilingLight.set(session.light)
      if (doorway.open !== session.door) doorway.toggle()
      view.layers.enable(spec.layer)
      view.updateMatrixWorld()
      untilSend -= dt
      if (untilSend <= 0 && !session.closed) {
        session.send({ type: 'pose', pose: poseOf(camera, controls) })
        untilSend = 1 / spec.frequency
      }
      for (const [id, remote] of guests) {
        if (session.members.get(id)?.pose) continue
        remote.remove()
        guests.delete(id)
      }
      for (const member of session.members.values()) {
        if (member.id === session.id || !member.pose) continue
        if (!guests.has(member.id)) guests.set(member.id, guest(cipe, member, scene))
        guests.get(member.id).update(member.pose, dt, view)
      }
    },
  }
}
