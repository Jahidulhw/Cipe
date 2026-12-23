import { ExtrudeGeometry, Mesh, Shape } from 'three'
import { furniture } from '../config.js'
import { block, fabric, group, oval, place, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { addBedding } from './bedding.js'

// A shaped end panel in walnut with a projecting cherry cap. t runs across
// the bed from the open side (0) to the wall side (1). At the foot (end -1)
// the panel faces the room; at the head (end 1) it stands against the wall.
function endboard(bed, wood, end, crest) {
  const { w, d } = furniture.bed
  const bevel = 0.006
  const span = d - 0.04 - 2*bevel
  const top = t => crest(t) - bevel
  function piece(material, thickness, upper, lower) {
    const outline = new Shape()
    outline.moveTo(-span/2, upper(0))
    for (let i=1; i<=40; i++) outline.lineTo(span*(i/40-0.5), upper(i/40))
    for (let i=40; i>=0; i--) outline.lineTo(span*(i/40-0.5), lower(i/40))
    outline.closePath()
    const geometry = new ExtrudeGeometry(outline, {
      depth: thickness, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
    })
    const panel = new Mesh(geometry, material)
    place(bed, panel, end*(w/2-0.033)+thickness/2, 0, 0)
    panel.rotation.y = -Math.PI/2
  }
  piece(wood.espresso, 0.042, t => top(t)-0.039, () => 0.046)
  piece(wood.cherry, 0.054, top, t => top(t)-0.034)
}

function drawers(bed, wood, lift) {
  // Two drawers under the side rail on the open side of the bed.
  const { w, d } = furniture.bed
  const face = -(d/2 - 0.03)
  const low = 0.045, high = 0.128 + lift - 0.01
  const height = high - low
  const width = (w - 0.2) / 2
  block(bed,'#24150f',0,(low+high)/2,face+0.03,w-0.16,height,0.02)
  for (const s of [-1,1]) {
    const x = s*(width/2 + 0.005)
    board(bed,wood.espresso,x,(low+high)/2,face,width-0.01,height,0.024,0.006)
    board(bed,wood.cherry,x,(low+high)/2,face-0.013,width-0.07,height-0.05,0.006,0.003)
    for (const k of [-1,1]) oval(bed,'#3b2419',x+k*width/4,(low+high)/2,face-0.024,0.03,0.03,0.022,12)
  }
}

const mattressInset = 0.067
const mattressRadius = 0.064

export function addBed(root, wood) {
  const { x,z,w,h,d } = furniture.bed
  const bed = group(root,x,0,z)
  bed.rotation.y = furniture.bed.yaw
  const frame = wood.espresso
  // The model was drawn for a 0.55 m mattress. Lengthen the legs and
  // headboard and lift everything that rests on the frame.
  const lift = h - 0.55
  contact(bed,0,0.002,0,w,d,0.72)
  for (const side of [-1,1]) {
    board(bed,frame,0,0.245+lift,side*(d/2-0.045),w-0.06,0.234,0.046)
    for (const end of [-1,1]) board(bed,frame,end*(w/2-0.057),(0.22+lift)/2,side*(d/2-0.086),0.064,0.22+lift,0.064)
  }
  board(bed,wood.cherry,0,0.334+lift,0,w-0.05,0.06,d-0.04)
  const { footLow, footHigh, headHeight } = furniture.bed
  endboard(bed, wood, -1, t => footLow + (footHigh-footLow)*t**1.7)
  endboard(bed, wood, 1, t => headHeight - 0.1*(2*t-1)**2)
  drawers(bed, wood, lift)

  const mattress=fabric('#eee8de')
  const edge=fabric('#e2d8ce')
  block(bed,mattress,0,h-0.106,0,w-2*mattressInset,0.212,d-0.076,mattressRadius)
  for (const y of [h-.17,h-.042]) {
    wire(bed,edge,.004,[[-.903,y,-.554],[-.876,y,-.584],[0,y,-.589],[.876,y,-.584],[.903,y,-.554]],84,6)
  }
  addBedding(bed,wood.weave)
}
