// How much blood there is, and how it lies. Distances are metres and times
// are seconds. It is only ever seen beyond the door.
export const blood = {
  standard: 'extreme',
  // The setting. amount is how much of everything there is, big how large the
  // marks are next to Extreme, and bay how much of the bay turns to it.
  levels: {
    off: { label: 'Off', amount: 0, big: 0, bay: 0 },
    normal: { label: 'Normal', amount: 0.5, big: 0.7, bay: 0.8 },
    extreme: { label: 'Extreme', amount: 1, big: 1, bay: 1 },
  },
  // Marks on the ground and on walls, used again and again. The oldest fade
  // once there are nearly this many, or after so long.
  marks: { most: 150, spare: 14, life: 150, fade: 2.6 },
  // The map they are painted into: how much ground it covers around Cipe, how
  // many pixels wide it is, and how far he walks before it moves with him.
  map: { size: 44, pixels: 2048, low: 1024, move: 3 },
  // Drops and pieces in the air, at most this many. leaves is how many of the
  // drops leave a mark, and tones the pieces' colours with how common each is.
  spray: {
    drops: 340, chunks: 40, gravity: 10.5, leaves: 0.13, life: 2.4, rest: 7,
    size: [0.007, 0.034], piece: [0.022, 0.085], color: 0x4b0407,
    tones: [[0x4a0508, 0.62], [0x2b0205, 0.2], [0x7d6d62, 0.09], [0x3b2f14, 0.09]], china: 0xcfc6b2,
  },
  // The mist when something bursts: at most this many puffs, how long each
  // lasts, how big it starts, how much it grows and how thick it is.
  mist: { most: 14, life: [0.4, 0.85], size: [0.26, 0.46], grows: 2, thick: 0.66 },
  // How far it reaches to land on a wall, and how far down one it runs, next
  // to the size of the mark.
  walls: { reach: 3.2, low: 2.1, size: [0.26, 0.62] },
  // On the screen: at most this many, and how near a hit must be to get there.
  lens: { most: 10, near: 2.3, each: 4, life: [1.6, 3.8] },
  // Cipe's boots: how much he must step in, how far apart prints are, how much
  // is left after each one, and how big his soles are.
  boots: { wet: 0.25, stride: [0.74, 1.15], apart: 0.1, keeps: 0.83, least: 0.1, wide: 0.062, long: 0.155 },
}
