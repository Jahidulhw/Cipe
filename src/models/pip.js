import { Group, MathUtils } from 'three'
import { pip } from '../config.js'
import { group } from '../forms.js'
import { createFace } from '../guide/face.js'
import { createHair } from '../guide/hair.js'
import { createArm, createLeg, createOutfit } from '../guide/wardrobe.js'

const { smoothstep } = MathUtils
const sides = [-1, 1]
const poses = {
  // Head pitch, turn, tilt and how close the cuffs are to the chin.
  Wonder: [-0.13,-0.10,-0.16,1],
  Happy: [-0.06,0.12,0.12,0.73],
  Shy: [0.14,-0.25,0.1,0.99],
  Giggle: [-0.16,0.05,-0.1,0.95],
  Scared: [0.08,0.17,-0.07,1],
  Sleepy: [0.18,0.03,0.19,0.36],
  Hurt: [0.12,-0.07,-0.12,0.74],
  Peaceful: [0.01,-0.06,0.14,0.57],
}

// The foot stays on its mark for the whole support phase. Half steps
// bookend the walk so it can start and stop with the boots together.
export function footstep(step, side) {
  const at = MathUtils.clamp(step, 0, pip.steps)
  const n = Math.min(Math.floor(at), pip.steps - 1)
  const phase = at - n
  const swinging = (n % 2 ? 1 : -1) === side
  const reach = pip.stride / 2
  const start = n === 0 ? 0 : -reach
  const end = n === pip.steps-1 ? 0 : reach
  const forward = swinging ? MathUtils.lerp(start, end + reach, smoothstep(phase,0,1)) - reach*phase
    : (n ? reach : 0) - reach*phase
  const lift = swinging ? Math.sin(phase*Math.PI)**2 : 0
  return { forward, lift: lift*pip.lift, pitch: 0.48*lift*Math.cos(phase*Math.PI) }
}

export function createPip() {
  const model = new Group()
  model.name = 'Pip'
  const rig = group(model)
  rig.scale.setScalar(pip.height/700)
  const body = group(rig)
  const head = group(body,0,528,7)
  const changeFace = createFace(head)
  const tails = createHair(head)
  const { tie, pleats } = createOutfit(body)
  const arms = sides.map(side => createArm(body,side))
  const legs = sides.map(side => createLeg(rig,side))

  // Absolute time lets the same animation be paused, replayed or sampled
  // at a fixed frame rate without integrating a second version of the gait.
  function pose({ time, face, step = 0, walking = 0, blend = 1, from = face, blink = true }) {
    const [pitch,yaw,tilt,raise] = poses[face].map((target,i) => MathUtils.lerp(poses[from][i],target,blend))
    const beat = step*Math.PI
    const wave = Math.sin(time*2.6)
    const laugh = face === 'Giggle' ? Math.sin(time*18) : 0
    const flinch = face === 'Scared' ? Math.sin(29*time) : 0
    const stride = walking*Math.sin(beat)
    const dip = -8*walking*Math.cos(beat)**2
    const blinkPhase = (time + 0.6) % pip.blinkEvery
    const blinkAmount = blink && blinkPhase < pip.blinkTime ? Math.sin(Math.PI*blinkPhase/pip.blinkTime) : 0
    changeFace(face,Math.round(blinkAmount*4)/4)
    body.position.set(stride*7, dip + 2*wave + 2.8*laugh, 0)
    body.rotation.y = -0.1*walking*Math.cos(beat)
    head.rotation.set(pitch+0.019*wave+0.02*laugh+0.015*flinch+0.04*walking,
      yaw+0.028*Math.sin(1.8*time)-body.rotation.y*0.8,
      tilt*(1-walking*0.6)+0.017*wave+0.024*stride,'YXZ')
    tie.rotation.set(-0.08-0.14*walking*(1+Math.sin(2*beat)),0,0.03*wave+0.15*stride)
    pleats.rotation.set(-0.04*walking,0.1*stride,0.035*stride)
    sides.forEach((side,i) => {
      const { forward,lift,pitch } = footstep(step,side)
      legs[i].pose(dip,forward,lift,pitch)
      arms[i]((raise + 0.012*wave + 0.012*flinch)*(1-walking), -side*walking*Math.cos(beat))
      // Keep the roots attached and let the lengths trail behind the head.
      tails[i].rotation.set(-head.rotation.x*0.9 + 0.04*wave + walking*(0.27 + 0.07*Math.cos(2*beat-0.8)),
        -head.rotation.y*0.48, -head.rotation.z*0.85 + side*(0.04 + 0.028*wave) + 0.087*stride)
    })
  }
  pose({ time: 0, face: 'Wonder' })
  return { model, pose, boots: legs.map(leg => leg.foot) }
}
