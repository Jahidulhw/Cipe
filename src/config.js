// Metres, with the origin on the floor. +X faces the window, -Z faces the back.
// Fitted to the stream footage of the real room.
export const room = {
  width: 3.3,
  depth: 2.4,
  height: 2.6,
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

// On the -X wall, its trim touching the +Z corner.
export const door = {
  width: 0.8,
  thickness: 0.05,
  height: 2,
  casing: 0.09,
  casingDepth: 0.058,
  knobHeight: 0.96,
  knobInset: 0.075,
  knobDepth: 0.095,
  // Between the door and the bed, just under the door end of the shelves,
  // with an outlet below it.
  switchZ: 0.13,
  switchHeight: 1.135,
  outletHeight: 0.42,
}
door.z = room.depth / 2 - door.casing - door.width / 2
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

export const player = {
  startInset: 0.63,
  yaw: -1.12,
  pitch: -0.15,
  fov: 69,
  eyeHeight: 1.57,
  crouchHeight: 0.92,
  crouchEase: 13,
  speed: 1.7,
  crouchSpeed: 0.95,
  sensitivity: 0.002,
  radius: 0.21,
  maxStepSeconds: 0.05,
}

// World centres, with width and depth in the model's local axes.
// Scale the desk in depth with its contents to clear the curtain and wall.
// A scale shrinks a whole piece, contents included.
const wallX = room.width / 2, wallZ = room.depth / 2
const bedWidth = door.trim - 0.26 + wallZ // 0.26 of wall between trim and bed
export const furniture = {
  // In the -X/-Z corner, head at the -X wall. h is the top of the mattress.
  // The footboard is low on the open side and curves up towards the wall.
  bed: {
    x: -wallX + 1, z: -wallZ + bedWidth / 2, w: 2, d: bedWidth, h: 0.68,
    headHeight: 1.0, footLow: 0.98, footHigh: 1.15, yaw: Math.PI,
  },
  // From the door trim to the -Z corner.
  shelves: {
    x: -wallX + 0.141, z: (door.trim - wallZ) / 2, w: door.trim + wallZ, d: 0.282,
    bottom: 1.2, top: 2.165, yaw: Math.PI / 2,
  },
  desk: { x: wallX - 0.35, z: 0.15, w: 1.5, d: 0.7, h: 0.75, yaw: -Math.PI / 2, depthScale: 0.82 },
  chair: { x: wallX - 1.25, z: 0.15, w: 0.7, d: 0.7, h: 1.3, yaw: Math.PI / 2 },
  basket: { x: wallX - 0.2, z: wallZ - 0.17, w: 0.284, d: 0.284 },
  // Both dressers stand past the foot of the bed on the -Z wall, out of
  // the stream camera's view.
  dresser: { x: 0.744, z: -wallZ + 0.18, w: 1.1, d: 0.5, h: 1.1, yaw: 0, scale: 0.68 },
  vanity: { x: 1.373, z: -wallZ + 0.148, w: 0.9, d: 0.5, h: 0.9, yaw: 0, scale: 0.55 },
  // From the door towards the desk, beside the bed.
  rug: { x: -0.7, z: 0.4, w: 1.7, d: 0.85 },
  // On the floor by the +Z wall near the door.
  hardCase: { x: -0.85, z: wallZ - 0.09, w: 0.46, h: 0.33, d: 0.13 },
  lockbox: { x: -0.6, z: wallZ - 0.15, w: 0.24, h: 0.1, d: 0.17, yaw: 0.25 },
}

// 'desk' is the original lightmap name for the +Z poster wall.
export const posterWall = { name: 'desk', offset: 0.01 }
export const posters = [
  { design: 'sunset', x: 1.0, y: 1.65, w: 0.90, h: 0.60 },
  { design: 'duo', x: 0.15, y: 1.55, w: 0.60, h: 0.90 },
  { design: 'rider', x: -0.5, y: 1.50, w: 0.35, h: 0.28 },
]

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
