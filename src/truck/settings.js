import { clown } from '../clown/settings.js'
import { truckChase } from '../config.js'

const first = ['balloon', 'puppet', 'rabbit', 'puppet', 'balloon', ...truckChase.extra, 'jack']
const passenger = (base, windup) => ({
  ...base, share: 0, speed: base.speed * truckChase.speed, damage: base.damage * truckChase.damage,
  windup, separation: truckChase.separation, spread: truckChase.spread,
})
const small = passenger(clown.monsters.runner, truckChase.windup.small)
const large = passenger(clown.monsters.brute, truckChase.windup.jack)

// Add a delivery under a map's id to send the truck there. Metres, seconds,
// radians. The loop starts on the east side and parks along the south side.
export const deliveries = {
  schoolyard: {
    boxes: truckChase.boxes,
    street: { west: -36, east: 39.5, north: -47, south: 40.7, corner: 6 },
    start: { z: 5, after: 2.2 },
    // Leave the loop at x = from, pull past the stop, reverse to unload,
    // then rejoin at off.to. Stops are [x, z, yaw], pull sets the curve.
    park: {
      from: 1.5,
      past: { to: [-9.4, 41.9, -1.18], pull: [5, 3], speed: 7.5 },
      back: { to: [-5.35, 39.2, -0.52], pull: [1.7, 1.7], speed: 1.65 },
      off: { to: -19, pull: [4, 7], speed: 5.5 },
      rests: 0.55,
    },
    // Safe landing points [x, z], in order of preference.
    spots: [[-4.5, 34.6], [-3, 33.7], [-5.9, 35.4], [-3.1, 35.9], [-5.6, 33.8], [-4.4, 35.9], [-2.6, 34.7], [-6.3, 34.5]],
    cues: {
      start: 'Pip’s tune… Watch the gate', lap: 'He’s circling the yard',
      return: 'He’s coming back to the gate', parked: 'The truck has stopped at the gate.',
    },
  },
}

export const truck = {
  // Speeds on straights, corners and the hidden east side, acceleration,
  // braking and the fraction of speed lost per flat tire.
  drive: { speed: 7.5, corner: 4.6, hidden: 9.5, faster: 2.3, slower: 4.4, flat: 0.1 },
  // The springs it stands on: how stiff, how much they are damped, how far it
  // leans in a corner and dips when it brakes, and how far a corner of it
  // sinks onto a flat tire. most is how hard it can be thrown about: over to a
  // side, forwards, and up.
  ride: { stiff: 62, damp: 5.2, lean: 0.017, dip: 0.011, sinks: 0.075, bumps: 0.35, most: { roll: 0.9, pitch: 0.45, lift: 1.4 } },
  doors: { open: 2.15, stiff: 34, damp: 3.4, slam: 0.17 },
  key: { turn: 1.9, winds: 9 }, // how fast it turns, and when he winds it up again

  // The clown in the cab: how far he leans out of the window when Cipe is far
  // away and right there, how far he turns towards him, and where his arm
  // goes over the edge of the door, how far out and how high. stained is how
  // much of her blood is still on his gloves and his grin.
  seat: { out: [0.08, 0.27], turn: 0.2, sill: [1.07, 1.47], stained: 0.9 },
  // He waves when Cipe is this near, for this long, and not again for a while.
  waves: { near: 24, lasts: 2.6, again: 9 },

  // What happens where it stops, each this long after the one before it: the
  // tune runs down, it is quiet, something bumps inside, he bangs on the
  // side, and the doors fly open on eyes in the dark. They hop out one by
  // one, and the last one gets stuck.
  stop: {
    runs: 1.9, quiet: 0.9, bumps: [0, 0.62, 1.12, 1.36, 1.56], still: 0.75, bangs: 0.75,
    eyes: { after: 0.6, every: 0.27 }, first: 0.55, every: 0.55, last: 0.75, stuck: 1.5,
    // It goes once only this many of them are left, or after this long.
    left: 2, waits: 16,
    winds: 1.15, // he winds it up, and it drives off
  },
  // Only the opening lap passes the stop before circling back. On later
  // trips he picks up speed on the straights. Gaps are seconds after each
  // passenger, with the normal stop timing wherever no override is given.
  crew: first,
  laps: [
    { crew: first, drive: 1 },
    {
      crew: ['rabbit', 'rabbit', 'balloon', 'puppet', 'rabbit', 'puppet', ...truckChase.extra, 'jack'],
      drive: 1.18, gaps: [.32, .88, .32, .88, .32, .55],
      memory: 'Pip used to hum that tune on the walk to Mirror Beach.',
    },
    {
      crew: ['puppet', 'balloon', 'jack', 'rabbit', 'balloon', 'rabbit', 'puppet', ...truckChase.extra, 'jack'],
      drive: 1.32, gaps: [.45, .45, 2.6, .35, .35, .35, .45],
      memory: '“I’ll go on ahead… just follow my humming!”  — Pip',
    },
    {
      crew: ['jack', 'balloon', 'rabbit', 'puppet', 'jack', 'rabbit', 'puppet', 'balloon', ...truckChase.extra, 'jack'],
      drive: 1.45, gaps: [2.6, .32, .32, .5, 2.6, .32, .32, .5],
      memory: 'One last lap. Then I’m taking her flower back.',
    },
  ],
  // How they get out: steps up to the edge, crouches, and jumps this far up
  // over this long. Then it finds its feet.
  hop: { steps: 0.3, crouch: 0.16, high: 0.55, flies: 0.52, lands: 0.3, apart: 1.05, clear: 1.5, floor: 0.66 },
  // Eye positions in the van and where the passengers step out, in van space.
  dens: [
    [0.36, 1.62, -0.45], [-0.42, 1.3, -0.2], [0.05, 1.86, 0.15],
    [-0.62, 1.74, 0.3], [0.62, 1.2, 0.1], [-0.06, 2.12, 0.75],
    [0.03, 1.14, -0.32], [0.57, 1.97, 0.25], [-0.46, 2.08, 0.13],
    ...truckChase.extraEyes,
    ...truckChase.boxes.eyes,
  ],
  exit: { inside: -0.15, edge: -1.02, stuck: -0.8 },

  // How much a hit counts, on top of what a gun does. blunt is for fists.
  hits: {
    blunt: 9,
    // Lamps and tires are a little bigger than they look, more so from far.
    lamp: { r: 1.3, far: 0.006 }, bulb: { r: 0.055, far: 0.0035 }, tire: { r: 0.4, wide: 0.17, health: 30 }, nose: 0.17, key: 0.34,
    // How long the clown takes to look back up after he is hit in the head.
    head: 0.9,
  },
  // Dents: at most this many. Then how big one is and how much of it is a
  // hole, for a shot, and for a fist. cools is how long a hole glows.
  dents: { most: 40, shot: [0.13, 0.2], hole: [0.13, 0.2], blunt: [0.2, 0.3], cools: 1.1 },
  // Smoke: how hurt it is when there is some, when it is grey and when it is
  // black, and how many puffs a second then.
  smoke: { most: 90, white: 110, grey: 420, black: 900, puffs: [5, 15], exhaust: 2.6 },
  bits: { most: 130, gravity: 9.8, life: 1.5 },

  // Each sound: how loud, how near it is at full volume, and how fast it
  // fades past that.
  sounds: {
    hum: truckChase.boxes.hum,
    tune: [0.6, 11, 0.42], note: [0.7, 9, 0.5], engine: [0.3, 5, 0.7], brake: [0.34, 7, 0.6], beep: [0.32, 7, 0.5], horn: [0.75, 10, 0.4],
    knock: [0.85, 8, 0.4], bang: [0.9, 9, 0.4], burst: [1, 11, 0.35], slam: [0.9, 9, 0.4], creak: [0.4, 6, 0.6],
    clang: [0.6, 7, 0.4], punch: [0.75, 5, 0.5], smash: [0.7, 8, 0.4], tink: [0.5, 7, 0.4], blowout: [1, 12, 0.35], flap: [0.5, 5, 0.6], splat: [0.6, 5, 0.6],
    cork: [0.95, 9, 0.4], strain: [0.6, 7, 0.5], land: [0.6, 5, 0.6], hiss: [0.3, 4, 0.8],
    squeak: [0.6, 5, 0.6], squeal: clown.sounds.squeal, ratchet: [0.8, 8, 0.4], pop: [0.8, 9, 0.4], whoosh: clown.sounds.whoosh,
  },
  // The guide's tune on its chime: seconds a beat, how many beats it waits
  // before it starts again, and how far off each note can be, in semitones.
  // drift is how far its motor wanders, in semitones too. Behind the school
  // only what is under wall Hz is left of it, and open Hz everywhere else.
  tune: { beat: 0.76, rests: 2, off: 0.42, drift: 0.55, wall: 640, open: 9500 },

  // Match the sizes of the GLBs. No passengers in the random spawn pool.
  monsters: {
    balloon: { ...small, name: 'Lost Balloon', height: 1.57, eyes: [1, .95, .82] },
    puppet: { ...small, name: 'Cold Nose', height: 1.47, eyes: [.87, .93, 1] },
    rabbit: { ...small, name: 'Loose Tooth', height: 1.42, eyes: [.95, .96, .76] },
    jack: { ...large, name: 'Last Scoop', height: 2.14, eyes: [1, .95, .82] },
  },
}
