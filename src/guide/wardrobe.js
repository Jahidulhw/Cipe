import { Color, Vector3 } from 'three'
import { block, group, oval, paint, wire } from '../models/kit.js'
import { profile, rings } from './sculpt.js'

const aqua = '#25d9c6', black = '#242337', white = '#f8f4f0'
const up = new Vector3(0,1,0)

function skirt(parent) {
  const rows = [
    [166,98,80,black], [168,102,83,black], [170,102,83,aqua], [173,102,83,aqua],
    [174,102,83,black], [181,101,82,'#313047'], [230,79,64,'#29273b'], [250,63,54,'#171627'],
  ]
  const garment = group(parent,0,250,0)
  rings(garment, paint(white, { vertexColors: true }), rows.length - 1, 16*6, (_, a, i) => {
    const [y,w,d,color] = rows[i]
    const fold = (Math.cos(a*16) + 0.35*Math.sin(a*32)) * (250-y)/17
    return [(w+fold)*Math.sin(a), y-250 + Math.cos(a*4)*1.8, (d+fold)*Math.cos(a),
      new Color(color).multiplyScalar(0.92 + fold*0.045)]
  })
  oval(garment,black,0,-73,0,197,21,160,32)
  return garment
}

export function createOutfit(parent) {
  const pleats = skirt(parent)
  const coat = paint('#e5e2ed', { vertexColors: true })
  // A flared, sleeveless vest. The front splits into two long points.
  const seams = [[206,95,84,aqua],[211,95,84,aqua],[212,95,84,white],[232,84,71,white],
    [265,71,58,'#dddce6'],[301,70,56,white],[346,81,60,white],[372,81,58,'#deddec'],
    [393,62,46,'#cac9d6'],[401,32,32,white]]
  function jacket(i,a) {
    const [y,x,z,col] = seams[i]
    const emphasis = Math.max(0,(255-y)/49)
    const angle = Math.acos(Math.cos(a))
    const split = emphasis * (48*Math.max(0,1-angle/0.69) - 13*Math.exp(-(((angle-0.69)/0.4)**2)))
    return [x*Math.sin(a), y+split, z*Math.cos(a), new Color(col)]
  }
  rings(parent,coat,seams.length-1,80,(_,a,i) => jacket(i,a))
  for (const s of [-1,1]) {
    const seam = seams.map((_,i) => jacket(i,s*0.66).slice(0,3).map((v,k) => k === 1 ? v : v*1.009))
    wire(parent,'#9d9baa',0.85,seam)
    wire(parent,black,2.7,[[0,248,84],[s*27,220,81],[s*59,193,67]])
    const collar = block(parent,'#47465a',s*27,381,49,50,42,8,3)
    collar.rotation.set(-0.25,0.4*s,-0.66*s)
    wire(parent,aqua,2,[[s*12,366,59],[s*27,350,61],[s*51,381,45]])
    for (let i=0;i<3;i++) block(parent, i===1 ? '#e26092' : aqua, s*(43+i*4),324,43,2,6+i*3,3,0.5)
  }
  profile(parent,paint('#ffddc9'),[[380,32,34],[437,35,37]])
  const tie = group(parent,0,373,68)
  profile(tie,paint('#19c9bc',{roughness:0.48}),[
    [-152,1,1,27],[-137,28,5,24],[-132,29,6,23],[-80,18,6,8],[-19,11,5,0],[1,10,6,0],
  ], 14)
  block(tie,aqua,0,0,0,30,28,19,6).rotation.z = Math.PI/4
  block(tie,black,-19,-119,25,19,6,4,1).rotation.z = 0.22
  return { tie, pleats }
}

export function createArm(parent, side) {
  const shoulder = group(parent)
  const socket = new Vector3(side*77,370,0)
  const elbow = group(parent)
  const sleeve = paint(white,{vertexColors:true})
  profile(shoulder,sleeve,[
    [0,13,16,0,'#494458'],[5,29,29,0,black],[10,31,30,0,black],[12,31,31,0,aqua],
    [14,31,31,0,aqua],[15,31,31,0,'#d8d5e3'],[46,29,28,0,'#ffdecb'],[48,30,29,0,'#ffdecb'],
    [50,34,33,0,black],[54,35,34,0,black],[56,36,34,0,'#e4e2ed'],[85,33,32,0,white],
    [101,26,25,0,'#eceaf7'],[110,16,15,0,'#e2deeb'],[113,0,0,0,'#d7d5de'],
  ])
  for (let i=0;i<3;i++) block(shoulder,i===0 ? '#f46d93' : aqua,side*35,65+i*5,0,2,3,14,0.5)
  // Puff the loose fabric above the elbow, then cinch it at the cuff.
  profile(elbow,sleeve,[
    [-22,0,0,0,black],[-18,19,19,0,black],[-7,30,32,0,'#38374b'],[14,34,34,0,'#302f44'],
    [33,34,33,0,black],[39,32,31,0,'#302e43'],[55,36,36,0,'#38374b'],
    [86,38,38,0,'#39384a'],[96,36,36,0,'#302e40'],[99,33,33,0,black],
    [102,32,32,0,aqua],[110,32,32,0,aqua],[111,30,30,0,'#159789'],[112,0,0,0,black],
  ])
  for (let i=0;i<4;i++) block(elbow,i===2 ? '#ffb359' : aqua,side*37,63+i*7,0,2,3,15-i*2,0.7)
  const hand = group(elbow,0,104,0)
  oval(hand,'#ffd5c0',0,5,0,45,34,40,24)
  for (let i=0;i<4;i++) oval(hand,'#ffdeca',side*(i*9-13),13-Math.abs(i-1)*1.7,7,14,19,25)
  oval(hand,'#ffc7b1',-17*side,6,10,17,18,22)
  const direction = new Vector3()
  return (raise, swing) => {
    const a = raise*1.1 + swing*0.44
    elbow.position.set(side*(101-raise*14),370-103*Math.cos(a),103*Math.sin(a))
    shoulder.position.copy(elbow.position)
    direction.subVectors(socket,elbow.position)
    shoulder.quaternion.setFromUnitVectors(up,direction.normalize())
    elbow.rotation.set(2.92 - raise*2.7 - swing*0.46,0,side*(0.16 + raise*0.28),'ZXY')
  }
}

export function createLeg(parent, side) {
  const hip = group(parent,side*43,218,0)
  const knee = group(hip,0,-98,0)
  const foot = group(knee,0,-98,0)
  profile(hip,paint('#ffdac6'),[[-106,25,25],[-78,29,29],[0,32,32]])
  profile(knee,paint('#ffffff',{vertexColors:true}),[
    [-101,22,22,0,black],[-80,22,22,0,black],[-45,28,29,0,'#373648'],[-12,29,29,0,black],
    [3,30,30,0,'#282739'],[4,30,30,0,aqua],[8,30,30,0,aqua],[9,30,30,0,black],[10,0,0,0,black],
  ])
  oval(knee,black,0,-6,0,57,32,57,24)
  const boot = group(foot)
  boot.rotation.y = -side*0.1
  profile(boot,paint(white,{vertexColors:true}),[
    [-22,0,0,16,black],[-22,24,42,16,'#141523'],[-19,27,46,16,'#131524'],
    [-16,27,46,16,'#1fcbbb'],[-13,27,46,16,'#22cfbd'],[-12,27,46,16,black],
    [-7,27,46,16,'#262637'],[0,26,44,16,'#343348'],[6,24,39,14,'#343348'],
    [10,23,30,5,black],[20,22,24,0,black],[23,20,20,0,black],
  ])
  block(boot,'#299b9e',0,6,34,24,4,6,2).rotation.x = 0.33
  block(boot,'#5de3d0',side*24,1,-4,3,10,8,1)
  // Two equal links between the hip and a specified ankle centre.
  return { foot, pose(y,z,lift,pitch) {
    hip.position.y = 218+y
    const drop = hip.position.y - 22 - lift
    const bend = Math.acos(Math.min(1,Math.hypot(drop,z)/196))
    hip.rotation.x = -Math.atan2(z,drop)-bend
    knee.rotation.x = 2*bend
    foot.rotation.x = pitch - hip.rotation.x - knee.rotation.x
  } }
}
