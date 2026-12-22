// Metres, with the origin on the floor. +X faces the window, -Z faces the back.
export const room = {
  width: 4.4,
  depth: 3.8,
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

export const door = {
  z: 0.3,
  width: 0.92,
  thickness: 0.05,
  height: 2,
  casing: 0.105,
  casingDepth: 0.058,
  knobHeight: 0.96,
  knobInset: 0.075,
  knobDepth: 0.095,
  switchZ: 0.95,
  switchHeight: 1.16,
}

export const windowCover = {
  z: -0.1,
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
  startInset: 0.54,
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
export const furniture = {
  // h is the top of the mattress.
  bed: { x: -1.08, z: -1.15, w: 2.1, d: 1.4, h: 0.75, footHeight: 1.1, yaw: Math.PI },
  // The door end of the shelves meets the outer edge of the door trim.
  shelves: { x: -2.047, z: door.z - door.width / 2 - door.casing - 0.73, w: 1.46, d: 0.282, bottom: 1.35, top: 2.165, yaw: Math.PI / 2 },
  desk: { x: 1.85, z: -0.1, w: 1.5, d: 0.7, h: 0.75, yaw: -Math.PI / 2, depthScale: 0.82 },
  chair: { x: 0.95, z: -0.1, w: 0.7, d: 0.7, h: 1.3, yaw: Math.PI / 2 },
  basket: { x: 1.94, z: 0.88, w: 0.284, d: 0.284 },
  dresser: { x: 0.6, z: 1.62, w: 1.1, d: 0.5, h: 1.1, yaw: Math.PI },
  vanity: { x: 1.7, z: 1.62, w: 0.9, d: 0.5, h: 0.9, yaw: Math.PI },
  rug: { x: -1.25, z: 0.15, w: 1.5, d: 1.3 },
}

// 'desk' is the original lightmap name for the +Z poster wall.
export const posterWall = { name: 'desk', offset: 0.01 }
export const posters = [
  { design: 'sunset', x: 0.60, y: 1.65, w: 0.90, h: 0.60 },
  { design: 'duo', x: -0.50, y: 1.55, w: 0.60, h: 0.90 },
  { design: 'rider', x: -1.10, y: 1.50, w: 0.35, h: 0.28 },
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
