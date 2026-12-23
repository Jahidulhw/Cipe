// Metres, with the origin on the floor. +X faces the window, -Z faces the back.
// Fitted to the stream footage of the real room.
export const room = {
  width: 4.2,
  depth: 2.8,
  height: 2.7,
  creamBand: 0.4,
  baseHeight: 0.115,
  baseDepth: 0.022,
  panelMargin: 0.085,
  parquetSquare: 0.25,
  paint: '#b4b4dc',
  band: '#fff1db',
  ceiling: '#fff9ee',
  woodwork: '#fff8ea',
}

// On the -X wall in the +Z corner.
export const door = {
  width: 0.9,
  thickness: 0.05,
  height: 2,
  casing: 0.09,
  casingDepth: 0.058,
  knobHeight: 0.96,
  knobInset: 0.075,
  knobDepth: 0.095,
  hingeDepth: 0.042, // hinge pins in front of the wall, on the corner side
  // Opening into the room stops before the coats meet the corner wall.
  open: 1.0, // radians
  swing: 1.6, // radians per second
  reach: 1.8, // m from the eyes to the door in view
  wall: 0.12, // thickness of the wall at the doorway
  // The hall behind the door: depth away from the room, length along the wall.
  hall: { depth: 1.1, length: 2.6, height: 2.5, paint: '#b9b0a3', floor: '#6b4f38' },
  // Between the door and the bed, just under the door end of the shelves,
  // with an outlet below it.
  switchZ: 0.006,
  switchHeight: 1.135,
  outletZ: 0.06,
  outletHeight: 0.385,
}
// Along the -X wall from the +Z corner: a short strip of wall, the door and
// its trim, a gap with the switch, then the bed in the -Z corner.
door.gap = 0.3 // trim to bed
const bedWidth = 1.25
door.corner = room.depth - door.width - 2 * door.casing - door.gap - bedWidth
door.z = room.depth / 2 - door.corner - door.casing - door.width / 2
// Outer edge of the trim on the bed side.
door.trim = door.z - door.width / 2 - door.casing

export const windowCover = {
  z: 0.15, // behind the desk
  width: 1.4,
  overlap: 0.105, // fabric overhang on either side of the window
  top: 2.105,
  bottom: 0.022,
  // Raise the existing drape as a unit so its hem clears the desktop.
  lift: 0.79,
  heightScale: 0.82,
  rodDepth: 0.08,
  foldDepth: 0.046,
  foldsPerSide: 7,
  fabric: '#514844',
}

export const lighting = {
  exposure: 0.95,
  indirect: 1.12,
  overhead: 3.5,
  warm: 0xffecd7,
  daylight: 0xd9eeff,
  windowFill: 0.78,
  reflection: 1,
  // Share of the baked and reflected light left with the ceiling light off.
  // The curtain and the desk glow still light the room a little.
  dark: 0.2,
}

// Caged ceiling fan. The ring is the main light and the wall switch turns it off.
export const fan = {
  drop: 0.3, // ceiling to ring
  ring: 0.65, // outer diameter
  tube: 0.02,
  glow: 4.5,
  blades: 3,
  bladeWidth: 0.11,
  spokes: 4,
  speed: 1.6, // radians per second
  reach: 1.1, // how close the player must be to use the switch
}

// Cipe faces local +Z. The standing GLB measures 1.7654 m from the floor
// to the crown in his relaxed pose, excluding hair and headset.
export const avatar = {
  height: 1.6256, // 5 ft 4 in
  get scale() { return this.height / 1.7654 },
  eyeHeight: 1.6453, eyeForward: 0.135, // unscaled rig
  slouch: 0.115, // upper back pitch in radians
  headPitch: 0.66, headTurn: 1.25,
  turnSpeed: 10, armEase: 12, breathe: 3.7, blink: 4.1,
  stride: 0.43, crouchStride: 0.29, stepHeight: 0.06, crouchBack: 0.15,
  camera: {
    back: 1.35, shoulder: 0.62, lift: 0.3, focus: 1.25,
    margin: 0.075, minLift: 0.43, bedHeight: 2.1, ease: 18, corner: 0.32,
  },
}

export const player = {
  startInset: 0.63,
  yaw: -1.12,
  pitch: -0.15,
  fov: 69,
  eyeHeight: avatar.eyeHeight * avatar.scale,
  crouchHeight: 0.967 * avatar.scale,
  crouchEase: 13,
  speed: 1.7,
  crouchSpeed: 0.95,
  sensitivity: 0.002,
  keyboardLookSpeed: 1.9, // radians per second
  radius: 0.295,
  maxStepSeconds: 0.05,
}

// World centres, with width and depth in the model's local axes.
// The desktop depth clears the curtain. Its contents use real metres.
// A scale shrinks a whole piece, contents included.
const wallX = room.width / 2, wallZ = room.depth / 2
export const furniture = {
  // In the -X/-Z corner, head at the -X wall. h is the top of the mattress.
  // The footboard is low on the open side and curves up towards the wall.
  bed: {
    x: -wallX + 1, z: -wallZ + bedWidth / 2, w: 2, d: bedWidth, h: 0.68,
    headHeight: 1.0, footLow: 0.98, footHigh: 1.15, yaw: Math.PI,
    // The hanging quilt projects into the aisle only along the foot half.
    drape: { start: 0.85, end: 1.9, overhang: 0.07 },
    drawerInset: 0.077, pullDepth: 0.013, pullInset: 0.216, pullRadius: 0.019,
  },
  // From the door trim to the -Z corner.
  shelves: {
    x: -wallX + 0.141, z: (door.trim - wallZ) / 2, w: door.trim + wallZ, d: 0.282,
    bottom: 1.2, top: 2.165, yaw: Math.PI / 2,
    board: 0.019, cap: 0.059, middleWidth: 0.766,
  },
  desk: {
    x: wallX - 0.35, z: 0.15, w: 1.5, d: 0.7, h: 0.75, yaw: -Math.PI / 2, depthScale: 0.82,
    monitorHeight: 0.68,
    // Local X runs left to right when seated. Positive Z points towards the chair.
    tray: { x: 0.012, w: 0.858, d: 0.312, drop: 0.113, extension: 0.214 },
    shelf: { x: -0.024, z: -0.103, w: 0.986, d: 0.201, height: 0.555 },
    side: { x: -0.616, z: -0.073, w: 0.246, d: 0.242, height: 0.303 },
    tea: { x: -0.122, z: 0.218 },
    controller: { x: 0.218, z: 0.19 },
    screenGlow: 0.105, keyGlow: 0.013,
  },
  chair: { x: wallX - 1.25, z: 0.15, w: 0.7, d: 0.7, h: 1.3, yaw: Math.PI / 2 },
  basket: { x: wallX - 0.2, z: wallZ - 0.17, w: 0.284, d: 0.284 },
  // One dressing table on the -Z wall. The mirror rises from the back of the top.
  dresser: {
    x: wallX - 0.9, z: -wallZ + 0.248, w: 1.28, d: 0.43, h: 0.84, yaw: 0,
    decoy: { x: -0.474, z: 0.146, yaw: 0.22 },
    books: { x: -0.245, z: 0.004, w: 0.32, d: 0.29, h: 0.31, yaw: -0.055 },
    mirror: {
      w: 1.134, h: 1.11, d: 0.034, rise: 0.115, rim: 0.021, z: -0.174,
      glassDepth: 0.008, bevel: 0.005, resolutionScale: 0.5, bodyLayer: 1, glassLayer: 2,
    },
  },
  // From the door towards the desk, beside the bed.
  rug: { x: -wallX + 0.95, z: door.trim - door.gap + 0.015 + 0.425, w: 1.7, d: 0.85 },
  // On the floor by the +Z wall near the door.
  hardCase: { x: -wallX + 0.8, z: wallZ - 0.09, w: 0.46, h: 0.33, d: 0.13 },
  lockbox: { x: -wallX + 1.2, z: wallZ - 0.15, w: 0.24, h: 0.1, d: 0.17, yaw: 0.25 },
}

// 'desk' is the original lightmap name for the +Z poster wall.
export const posterWall = { name: 'desk', offset: 0.01 }
export const posters = [
  // Spaced from the +X corner, as before.
  { design: 'sunset', x: room.width / 2 - 0.65, y: 1.65, w: 0.90, h: 0.60 },
  { design: 'duo', x: room.width / 2 - 1.5, y: 1.55, w: 0.60, h: 0.90 },
  { design: 'rider', x: room.width / 2 - 2.15, y: 1.50, w: 0.35, h: 0.28 },
]

export const computer = {
  reach: 2, ease: 0.52, distance: 0.52, // metres, seconds, metres from the panel centre
  frame: 0.95, // fraction of the viewport occupied by the glass
  quiet: 0.15, // fraction of the chosen volume while walking around
  loadTimeout: 15000,
}

// Carrying props: reach, the hotbar and the pose of an item in the player's hands.
export const hands = {
  reach: 2, // metres from the eye to pick up or set down
  slots: 5,
  size: 0.42, // longest side of a held item
  // Lower right, as fractions of the half screen from the centre, and the distance in front.
  offset: [0.6, -0.68, 0.6],
  tilt: 0.45, // radians: the most a landed item leans as a whole; its soft underside does the rest
  sag: 0.45, // how far a soft item's underside can bend down onto what is below it
  squash: 0.04, // how much a soft item flattens under its own weight when it lies down
  round: 0.03, // how far up its rounded underside a soft item still settles onto what is below
  grain: 0.01, // spacing of the points a soft item bends at
  smoothing: 0, // passes that round off how it bends over sharp edges
  mapStep: 0.005, // height map spacing under a landing (GPU, or software in the tests)
  messageTime: 1.6,
}

// Throwing a carried item with Q. It may only come to rest on the floor or
// the bed: it bounces off walls and everything else, and is knocked off the
// top of any other furniture onto the floor.
export const throwing = {
  speed: 3.2, // m/s along the view
  lift: 1.2, // m/s upwards on top of that
  gravity: 9.8,
  bounce: 0.35, // share of speed kept off a wall or furniture
  radius: 0.09, // the tumbling item, for collisions in flight
  bedTop: 0.75, // the bedding catches it from above at about this height
  bedSide: 0.45, // and from the side above the frame
  margin: 0.05, // kept clear of walls, furniture and the bed's edges
  // Tops of the furniture it bounces off, above their floor footprints.
  tops: { desk: 1.15, chair: 1.3, basket: 0.32, dresser: furniture.dresser.h + 0.23, hardCase: 0.4, lockbox: 0.15 },
}

// The printed body pillow, at 75% of its exported size, lying flat along the
// wall side of the bed. Its home is where it settles when dropped on its spot,
// its underside bending onto the bolster, checked by test/items.test.js.
export const bodyPillow = {
  scale: 0.75,
  roll: -33 * Math.PI / 180, // about X, from its exported lean to flat, print up
  spot: { x: -1.103, z: -1.25, yaw: 0, on: 'bed' }, // pushed out from the wall as far as it fits
  // In the hands: print towards the player, top tipped up and to the left.
  turn: [Math.PI / 2 - 0.25, 0.3, -1.25, 'ZYX'],
}

export const game = {
  duration: 240,
  strikes: 3,
  work: [6, 14],
  warning: 1,
  look: [1.5, 3],
  turn: 0.55,
  grace: 0.25,
  fov: 100,
  range: 3.35,
  blackout: 10,
  snitchCooldown: 30,
}

// Lying on the bed with E. The head goes towards the headboard on the open
// side, clear of the body pillow along the wall, looking straight up.
export const sleep = {
  reach: 2, // m from the eye to the bedding in view
  along: 0.4, // head from the headboard end of the bed
  out: 0.22, // and from the middle of the bed towards the open side
  headroom: 0.14, // eye above the highest bedding or pillow around the head
  around: 0.14, // how far around the head that is measured
  turn: Math.PI / 2, // radians the head turns to either side, down to the pillow beside it
  chin: 1.2, // radians the head lifts to look towards the feet
  ease: 0.55, // seconds to lie down or get up
}

// Sitting in the desk chair with E, facing the main monitor.
export const seat = {
  reach: 2, // m from the eyes to the chair in view
  eye: 0.778 * avatar.scale, // seated eye height above the cushion
  back: 0.05, // eyes this far behind the middle of the seat, over the hips
  look: [1.9, 1.15, 0.15], // the middle of the main monitor
}
