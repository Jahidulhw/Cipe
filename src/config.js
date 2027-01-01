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
  // Running: from a jog at `from` m/s to a full sprint at `to`. Longer, quicker,
  // higher steps, a forward lean, bent pumping arms, and the hips held up so
  // both feet leave the ground between steps.
  run: { from: 2.2, to: 6, stride: 1.2, rate: 11, lift: 0.16, lean: 0.2, arms: 2.6, bend: 1.1, drop: 0.05 },
  // A jump: tucked feet while in the air.
  tuck: 0.16,
  // On his knees: how high his ankles are, how far behind his hips, how far
  // his toes point back, and how far he bends over.
  kneel: { ahead: 0.21, ankle: 0.105, heel: 0.1, toes: 2.35, lean: 0.24 },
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
  jump: { speed: 3.6, gravity: 17 }, // a smaller hop under the bedroom ceiling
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

// The glitch that interrupts his YouTube video in the opening. All in seconds.
export const opening = {
  playing: 6, // starts after this much of the video has actually played
  clicked: 10, // fallback from the click if the video is still loading or stalled
  flickers: [2, 0.8], // tiny warning flickers, this long before it starts
  flicker: 0.12, // how long each one shows
  glitch: 3, // how long it lasts. Pip's hum starts as it ends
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

// Throwing a carried item. It may only come to rest on the floor or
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

// Pip's flower sits in a dedicated slot between story interactions.
export const keepsake = {
  height: 0.25, daylight: 0.32, hold: [-0.022, -0.066, -0.02], palm: [-0.034, -0.069, 0.014],
  curl: [1.47, 1.05], thumb: [0.34, 0.37, -0.68],
  tilt: 0.38, halo: 0.45, sparks: 7, sparkSize: 0.028, rise: 0.44,
  // How bright it is: before she dies, after, and once the clown has been
  // stopped from taking it, or not.
  glow: { given: 1, dim: 0.22, saved: 1.7, missed: 0.06 },
  // With the clown this far and this near, how low and how high it flickers.
  flicker: { far: 26, near: 9, low: 0.02, high: 0.9 },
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

export const morning = {
  alarmVolume: 0.38,
  riseAt: 2.05, riseTime: 1.1, blink: 0.23, // seconds
  camera: [-0.86, 1.86, 0.94], focus: [-1.1, 0.84, -0.53], fov: 53,
  stand: [-1.27, player.eyeHeight, 0.29],
  switchView: [-1.38, door.switchHeight - 0.01, 0.2], pullBack: 0.38,
  // The morning tasks: how close the mirror must be (m), and how long the
  // check mark and his line stay up (seconds).
  mirrorReach: 2.4, checked: 1.8, line: 3.6,
}

export const multiplayer = {
  path: '/rooms',
  alphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', codeLength: 6,
  nameLength: 16, timeout: 12000, heartbeat: 25000,
  frequency: 15, smoothing: 20, packetLimit: 768, rateLimit: 45, queueLimit: 65536,
  // Bedroom x, z and yaw. Each spot faces the others across the open floor.
  spots: [[-1.3, 0.43, -Math.PI / 2], [0.25, 0.51, Math.PI / 2],
    [-0.53, 0.98, 0], [0.27, -0.52, 2.34]],
  tagHeight: 0.28, hideNear: 0.35, layer: 3,
}

// Sitting in the desk chair with E, facing the main monitor.
export const seat = {
  reach: 2, // m from the eyes to the chair in view
  eye: 0.778 * avatar.scale, // seated eye height above the cushion
  back: 0.05, // eyes this far behind the middle of the seat, over the hips
  look: [1.9, 1.15, 0.15], // the middle of the main monitor
}

// Trips through the bedroom door. Metres, seconds, m/s.
export const journey = {
  hold: 0.6, // seconds of holding E on the bedroom door before it swings open
  fade: 0.45, // seconds to fade to black when waking up in bed
  quiet: 15, // seconds before the first monsters
  intermission: 6,
  waves: [
    ['runner', 'runner', 'brute', 'runner'],
    ['brute', 'runner', 'runner', 'brute', 'runner', 'runner'],
    ['runner', 'brute', 'runner', 'runner', 'brute', 'runner', 'brute', 'runner', 'runner'],
  ],
  // Each door after the first: shorter quiet time, more monster health and
  // speed, more frequent spawns.
  harder: { quiet: -1, minQuiet: 10, health: 0.08, speed: 0.035, spawn: 0.95, cap: 8 },
  // Waking up in bed: standing beside it first, so getting up lands here.
  wake: { x: -0.55, z: 0.35, yaw: Math.PI / 2 },
}

// First trip back from Eco. Times in seconds, distances in metres.
export const escape = {
  headline: 2.4, compassTop: 54,
  scare: {
    duration: 1, approach: 7.5, facing: .4, behind: -.45, // cosines relative to the door
    fov: 60, belowEyes: .075, depth: [.59, .45], lunge: .19, tilt: [-.1, .16],
  },
}

export const world = {
  size: 200,
  cell: 1.6, // navigation grid
  clear: 6, // open ground around the door
  arrive: 4.5, // arriving this far in front of the door, clear of the camera boom
  // The same opening as the bedroom doorway, which it shows.
  waypoint: { lift: 0.18, hide: 1.6, approach: 4, inset: 96, top: 114, bottom: 146, offset: 46 },
  door: { width: door.width, height: door.height, frame: 0.16, glow: '#c397ff', halo: 0.32,
    seal: '#ff483a', depth: 0.16, clearance: 1.1 },
  far: 430, // includes the skyline across the bay
  walk: 3.6, sprint: 6.4, crouch: 1.8,
  jump: { speed: 4.8, gravity: 17 }, // about 0.68 m high, 0.56 s in the air
  camera: { back: 3.4, lift: 0.55, shoulder: 0.55, ease: 14, margin: 0.25 },
  // It drifts closer and further aside while someone small talks to him, so
  // he doesn't hide her.
  scene: { back: 2.5, lift: 0.4, shoulder: 1.05, ease: 1.5 },
  // And nearer still while he kneels.
  kneel: { back: 2.05, lift: 0.3, shoulder: 0.5 },
  // Face to face with someone, it comes round to see them both from the side:
  // turned this far, around a point this far ahead of him.
  side: { back: 2.35, lift: 0.12, shoulder: 0, turn: 0.95, ahead: 0.6, ease: 2.8 },
}

export const bay = {
  name: 'Aero Bay',
  entrance: { x: 0, z: 46, yaw: 0 },
  sea: -9, shallows: 5, wadingSpeed: 0.52, pathWidth: 4.5,
  plaza: { name: 'Orbit Garden', x: -16, z: 5, radius: 12, y: -4.45 },
  garden: { name: 'Sunleaf Terraces', x: -40, z: -13, radius: 9, y: -5.8 },
  hall: { name: 'Tide Hall', x: 24, z: -9, w: 16, d: 14, height: 6, entry: 5, y: -6.45 },
  wind: { name: 'Windward Point', x: 55, z: -23 },
  domes: [[-60, -43, 10], [-77, -36, 7], [-73, -53, 6]],
  get turbines() { return [[this.wind.x, this.wind.z, 25], [73, -36, 21], [81, -13, 17], [-77, 28, 24]] },
  rim: 94, terrainStep: 0.625, terrainSize: 240,
  skylineSeed: 1384, plantSeed: 17112, skySeed: 182,
  trees: 113, palms: 26, grassRange: 34, grassCount: 97000,
  crowns: [0x65c632, 0x45bd44, 0x82ce30, 0x36b953],
  breeze: { reach: 0.095, speed: 1.24 },
  low: { grassRange: 21, grassCount: 28000, pixelRatio: 1, terrainStep: 1 },
  music: {
    day: { url: '/bay/day.mp3', volume: 0.46 },
    // Skip the wood crack after the first pass. Loop on the same chase beat.
    hunt: { url: '/bay/hunt.mp3', volume: 0.36, loopStart: 4.015292, loopEnd: 47 },
  },
  corruption: {
    cut: 0.18, interference: 0.72, ambient: 0.98, key: 1.45,
    gloom: 0.17, // how grey it gets under a cloud, before the turn
    fog: { color: 0x707070, near: 9, far: 72 },
    fractureSeed: 5032, collapseSpread: 3.2, gravity: 9.81,
    skylineFall: 5.4, ash: 1250, lowAsh: 460, ashRange: 16, mistBanks: 68,
    // When it rains blood, in seconds from the turn, and how far around him.
    // In her story the colours drain slowly, and the sky takes this long to
    // break.
    rain: [1.6, 9.5], drops: 2600, lowDrops: 800, rainRange: 12,
    slow: 3.4, breaks: 2.2,
  },
  sun: [0.54, 0.52, -0.84],
  skyline: { x: -8, z: -145, height: 82, radius: 10, towers: 52 },
  // Along Pip's tour, past the globe. The low wall follows the shoreline,
  // this far inland. Its top is above the ground in the middle, and feet
  // climb it over a ramp on both sides.
  seawall: { from: -35.4, to: -4.8, inland: 10.2, width: 0.56, top: 0.78, ramp: 0.62, step: 1.7 },
  // yaw is the way it faces, like the camera's: 0 looks down -Z.
  bench: { x: 36, z: -26.4, yaw: 0.88, width: 1.9, depth: 0.5, seat: 0.42 },
  // Flat stones for skipping, by the water.
  pebbles: { x: -21.6, z: -25.1 },
  // Jets from a ring in the plaza floor up onto the globe's stand.
  fountain: { jets: 14, from: 4.55, to: 3.05, height: 1.75, thick: 0.045 },
  // A curved wall on the plaza's far rim, facing the path home. Its middle is
  // at this angle from +X towards +Z.
  mural: { angle: 2.62, radius: 12.5, arc: 1.04, height: 2.8, thick: 0.34, words: 'HE SEES YOU' },
  // Pip's favorite spot, where she lives.
  cottage: { x: 57, z: -35.4, radius: 2.3, lamps: 5, flowers: 74, spread: 5.4 },
  // Where Pip and Cipe stop on the way there.
  tour: { loss: { x: 47.6, z: -20 } },
  dirt: 0.5, // how far the bare patch reaches where he loses her
  // No trees within r of these lines: [x, z, x, z, r].
  clearings: [
    [-12, 0, -21, -29, 5], [-21, -26, 24, -20, 3], [24, -20, 36, -27, 4], [36, -26.4, 6, -27, 2.6],
    [36, -26, 37, -9, 3.4], [37, -9, 50, -20, 4], [46, -14, 57, -36, 5.5], [57, -35.4, 57, -42, 6], [27, 12, 30, 15, 3],
  ],
}

// The street gate opens onto the courts. The running lanes and infield
// share one footprint, reserved for walking all the way across.
export const yard = {
  name: 'Schoolyard', size: 80, cell: 0.8,
  entrance: { x: -1.5, z: 35, yaw: 0 },
  west: -29, east: 23, north: -34, south: 37,
  fence: 32, gateWidth: 4.6,
  track: { x: -14.5, z: 8, w: 20, d: 36, radius: 4.8, lane: 0.86, lanes: 3 },
  court: { x: 4, z: 14, w: 14, d: 26, half: 11, gap: 3 },
  wall: { x: -17, z: -26.5, w: 16, d: 0.46, h: 5.2 },
  plaza: { x: 12, z: -22, radius: 7.7 },
  lamps: [[-26,28], [-26,-12], [-4,-15], [14,26], [14,0], [2,-27]],
  trees: [[18,20,1.02], [18,11,0.93], [18,2,1.08], [18,-7,0.88], [-26,-23,1.1], [-22,30,0.97], [15,30,1.06]],
  benches: [[17,16], [17,6], [17,-3], [17,-11]],
  // The street around the park: the middle of the lane on each side, how wide
  // the road is there, and how round the corners are.
  street: { west: -36, east: 39.5, north: -47, south: 40.7, wide: 7, corner: 6 },
  sun: [-0.91, 0.94, 0.46], artSeed: 7629,
  paintSize: 4096, shadowSize: 4096, duskSeconds: 3.4,
  low: { pixelRatio: 1, paintSize: 2048, shadowSize: 2048 },
}

// The three blackouts between deliveries. All times are in seconds.
export const clownHunt = {
  duration: 25, warning: 3, message: 4,
  breaks: [
    { id: 'hunt', title: 'HE GOT OUT' },
    { id: 'statues', title: 'MUSICAL STATUES', dim: 2.4, restore: 2 },
    { id: 'voices', title: 'TWO VOICES', dim: 1.6, restore: 2.5 },
  ],
  transition: {
    dim: 8, grace: 3, restore: 4, darkAt: 6.8, giggleAt: 6.9, lampRise: .19,
    roll: 1.6, street: 5.8, empty: 1.45, cabLight: .7, sign: 3.4,
    windDown: 5.7, pitch: .19, reprise: .75, distant: 470, soundEase: .08,
    firstLamp: 1.1, lastLamp: 5.35, sputter: 1.05, extinguish: .64, lampDip: .74, unlit: .16,
    lampFall: 1.5, toyFade: .85, hands: .075,
  },
  voices: {
    range: [15, 22], reach: 1.6, height: 1.25, echo: 1.15, glimpse: 2.4,
    voice: { hum: .9, near: 5, fade: .7 },
    focus: 5, dim: .13, bright: 1.8, rest: .54, light: 0x75eaff, radius: 6, power: .8,
    hand: .45, forward: .5,
  },
  statues: {
    types: ['balloon', 'rabbit', 'puppet', 'jack', 'rabbit'], range: [13, 18],
    stops: 4, silence: 2.3, react: .5, lead: 2.5, tail: 1, jitter: 1.15,
    turn: 13, rush: 8, burst: .7, touch: 1.25, damage: 10, stride: 1,
    sky: 0x400309, moon: 0xff202d, key: 0xff3023, ambient: 0xff5a51, intensity: 1.4,
  },
  approach: {
    radius: 10, cut: .5, fade: .18, behind: 2.8, side: .7, margin: .18,
    emerge: .85, vanish: .85, shade: .048, eyes: .17, rush: 10.5,
    closing: .24, retreatSpeed: 1.8, edge: .76, retry: .35, clearance: .95, extra: 3, watch: 4,
  },
  strays: { types: ['puppet', 'rabbit'], spawn: [8, 14], roam: [4, 10], notice: 4,
    speed: 1.05, health: 8, damage: 4, windup: .85 },
  caught: { loss: .2, floor: 1, grace: .38, scream: .76 },
  close: { near: 10, touch: 1.5, lean: .68, sniff: 1.15, leave: 2.35, retreat: 4,
    crouch: .48, dim: .55, flicker: 7, beat: [.91, .48], breath: 2.55, ease: .09, silence: 2 },
  audio: {
    giggle: [.48, 6, .42], click: [.28, 1, 1],
    boot: [.38, 5, .55], heartbeat: [.44, 1, 1], breath: [.29, 2, .65], sniff: [.4, 2, .7],
  },
  synth: {
    giggle: 2, giggleSpeed: .76, click: { length: .13, gap: .047, high: 1630, low: 750, decay: .009 },
    seed: 123, peak: .8, pulse: .46, beats: [[0, 63, 1], [.155, 79, .68]], decay: .07,
    breath: [[0, .87, 730, 1130], [1, 1.22, 610, 310]],
    sniff: [[0, .21, 920, 2080], [.3, .29, 1300, 2300]], resonance: 1.45,
  },
  call: { first: 6, interval: 14, near: 6, fade: .48, volume: 1.4,
    line: { says: 'Cipe? Over here...', mood: 'shy' } },
  spawn: [22, 30], radius: .38, edge: 2.5, tries: 96, turn: 7,
  search: [1.55, 2.25, 3.2], chase: [3.6, 5.3, 7.1], keepAway: 13,
  searchArea: [3, 12], wander: [9, 24], arrive: .65, rethink: 7, memory: 9, hearing: 34,
  moving: .08, lamp: { range: 29, inner: .965, outer: .875, power: 1.1, lampPower: 65, color: 0xffebcd },
  pullPast: 2.1, reverse: 2.8,
  sky: 0x030512, night: 0x424c70, ambient: .33, key: .18,
}

// Only the truck's passengers. Speed and damage scale the clown's two
// body types, before the usual door and elapsed-time speed multipliers.
export const truckChase = {
  outside: { volume: .26, rise: 1.1, speed: .92, fade: .35, depth: .4 },
  speed: 1.12, damage: 1.15,
  extra: ['puppet', 'balloon', 'rabbit'], // before the last jack on every lap
  extraEyes: [[-0.32, 1.68, 0.48], [0.32, 1.28, 0.58], [0.64, 1.55, 0.35]],
  // Signed sideways steering in open ground, capped in metres.
  flanks: [-1, 1, 0, -0.65, 0.65, 0], spread: 4, separation: 1.2,
  // Only the first toy out of each delivery. Arc is a half-angle in radians.
  leaders: {
    balloon: { tell: 'Dive · Sidestep', range: 4, arc: .32, windup: 1.1, travel: .68, rise: .35, tint: 0xff658c },
    rabbit: { tell: 'Pounce · Move', range: 4.5, landing: 1.4, windup: 1.25, travel: .35, rise: 1.15, tint: 0xa3ff80 },
    puppet: { tell: 'Sweep · Get behind', range: 2.2, arc: 1.6, windup: .95, tint: 0x68cbff },
    jack: { tell: 'Slam · Jump', range: 2.9, jump: .22, windup: 1.4, tint: 0xffb23e },
  },
  leaderPause: 1.35, leaderGlow: .14,
  attackers: 2, windup: { small: 0.6, jack: 0.85 },
  warning: { color: 0xffa000, glow: 0.55, peak: 1.2 },
  regen: { delay: 3, perSecond: 1 }, deaths: 2, retry: 0.9,
}

// The one return from the truck. Times in seconds, positions in room space.
export const homecoming = {
  quiet: 2.3, walk: 1.55, stand: [.08, player.eyeHeight, .26],
  feed: {
    seconds: 5.4, move: 1.3, distance: .52, fov: 46, size: [960, 441],
    eye: [-1.72, 1.68, -.9], aim: [-.55, 1.43, .38], angle: 57,
    corner: [-1.51, 1.02], scale: .76, layer: 4, lift: .25, glance: .45,
  },
  mirror: {
    gaze: .2, step: 1.4, lean: 2.15, layer: 5, fov: 37,
    besideChair: [.18, player.eyeHeight, -.56],
    stand: [1.03, player.eyeHeight, -.56], aim: [1.16, 1.52, -1.32],
    behind: [1.46, .24], yaw: Math.PI + .18, scale: .74, bend: .9, kneel: .34, tilt: -.28,
  },
  dark: 2,
  balloon: { string: .58, wind: .12, gap: .18, reveal: 2.1, stand: [-.02, player.eyeHeight, .52], aim: [-2, 1.36, .47] },
}

export const stamina = {
  max: 100,
  regen: 28, // per second, after the delay
  delay: 0.7,
  sprint: 24, // per second while sprinting
  dodge: 32, // per dodge
  dodgeTime: 0.32, dodgeSpeed: 12, dodgeCooldown: 0.45,
  safe: 0.28, // seconds of a dodge where monsters cannot hurt
}

export const combat = {
  health: 100,
  lowHealth: 0.3,
  hurtSafe: 1, // seconds without damage after being hit
  playerPush: 4, // m/s knockback on the player when hit
  // Slot 1: bare fists, left and right in turn. Close range, quick, always free.
  punch: { time: 0.34, hitAt: 0.1, cooldown: 0.36, range: 1.7, arc: 90, damage: 18, push: 5 },
  flash: 0.12, // seconds a hit monster glows
  pushDecay: 7, // how fast knockback fades
}

// Camera-local wrist poses, from guard to full extension.
export const fistView = {
  guard: { x: 0.19, y: -0.14, z: -0.36, pitch: -0.44, yaw: 2.19, roll: 0.65 },
  jab: { x: 0.021, y: -0.018, z: -0.58, pitch: -1.03, yaw: 0.28, roll: 0.45 },
  hold: { x: 0.15, y: -0.02, z: -0.6, pitch: -0.9, yaw: 0.9, roll: 1.2 }, // both hands around something
  bob: 0.003, frequency: 3.8,
}

export const monsters = {
  max: 12,
  spawn: { every: [2.6, 1.45], distance: [16, 32], tries: 48, retry: 0.3, fallback: 2, rise: 0.7 },
  ramp: 105,
  rampSpeed: 0.2,
  path: 0.25, // seconds between path updates
  separation: 0.9,
  // The final enemy enters alone. Its slam reaches beyond its contact radius.
  types: {
    runner: { share: 0.65, health: 30, speed: 3.4, radius: 0.4, height: 1.15, damage: 9,
      cooldown: 0.85, windup: 0.24, reach: 0.43, stride: 1.9, color: '#773e46' },
    brute: { share: 0.35, health: 108, speed: 1.9, radius: 0.68, height: 2.32, damage: 19,
      cooldown: 1.5, windup: 0.57, reach: 0.6, stride: 2.4, color: '#45415a' },
    boss: { name: 'The Thorn Regent', share: 0, health: 630, speed: 2.65, radius: 1.28, height: 6.9,
      damage: 29, cooldown: 2, windup: 1.18, reach: 2, stride: 5.6, color: '#562d42',
      slam: 4.8, enrage: 0.5, frenzy: 1.25, recovery: 0.78 },
  },
}

// The bedroom doorway and the world's door are two ends of one opening.
export const portal = {
  plane: -room.width / 2 - door.wall, // the outer face of the bedroom wall at the doorway
  shut: 0.9, // metres back into the room before the door shuts behind him
  // The open door leaves a narrow way past it: he turns his shoulders,
  // taking up this radius instead within this distance of the doorway.
  squeeze: 0.2, squeezeZone: 1.0,
  body: 1.6, // closer than this to the doorway, Cipe is drawn on both sides
  keepOut: 1.0, // monsters stay this far in front of the world's door
  rattle: 0.5, // seconds the handle rattles when the next world isn't ready
}

export const coins = {
  kill: { runner: 8, brute: 20, boss: 100, balloon: 8, puppet: 8, rabbit: 8, jack: 20 },
  installDelay: 10, // seconds at home after Eco
  starterGuns: ['summit', 'vale'], // fund both plus a full pack each
  rewardSeconds: 1.4,
  storageKey: 'cipe.save',
}

// The armory's guns beyond the door. Models, magazine, fire rate and reload
// come from src/firearms/catalog.js; price, damage per pellet, range in
// meters, knockback and ammo packs are here. Start ammo is three magazines.
export const guns = {
  kestrel: { price: 550, damage: 16, range: 70, push: 0.8, ammo: { price: 24, rounds: 90 } },
  vale: { price: 60, damage: 20, range: 50, push: 1.2, ammo: { price: 8, rounds: 30 } },
  rook: { price: 150, damage: 42, range: 55, push: 2.5, ammo: { price: 12, rounds: 18 } },
  swift: { price: 280, damage: 10, range: 40, push: 0.5, ammo: { price: 18, rounds: 72 } },
  moraine: { price: 340, damage: 10, range: 22, push: 1.2, ammo: { price: 18, rounds: 18 } },
  osprey: { price: 650, damage: 22, range: 75, push: 1, ammo: { price: 24, rounds: 81 } },
  mesa: { price: 420, damage: 55, range: 70, push: 3, ammo: { price: 16, rounds: 24 } },
  summit: { price: 800, damage: 120, range: 120, push: 5, ammo: { price: 25, rounds: 15 } },
}
// Handling beyond the door, from the catalog: spread in degrees per unit of
// the catalog's spread, how much aiming tightens it, and camera kick.
export const gunHandling = { spread: 60, aim: 0.3, aimPellets: 0.8, recoil: 0.3, burstPause: 0.33 }
// Guns bought from the old Gun Shop, refunded once at these prices.
export const retiredGuns = { pistol: 100, shotgun: 300, smg: 500, rifle: 900 }

// Right click: a narrower view and, in third person, a closer camera.
export const aiming = { zoom: 0.62, back: 1.7, shoulder: 0.7, ease: 14 }

// Her tour waits for Cipe, until everything goes quiet at the end of it. She
// stops when he is this many metres away, and goes on once he is this near.
// While she waits she changes what she does every few seconds, sits down after
// a while, and calls once, then now and then. She waves when he looks at her:
// within so many radians of the middle of his view, for how long, and how
// long until she may wave again. A marker shows where she is from this far
// off, or when something hides her.
export const guideWait = {
  stop: 8, back: 4,
  habit: 4, sit: 20,
  call: 10, again: 25,
  wave: { within: 0.2, time: 2, again: 8 },
  marker: 8,
}

// The tour guide has her own settings file. Her model reads its numbers here.
export { pip } from './guide/settings.js'
