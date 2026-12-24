// How much blood there is, and how it lies. Distances are metres and times
// are seconds. It is only ever seen beyond the door.
export const blood = {
  standard: 'extreme',
  // The setting. amount is how much of everything there is, big how large the
  // marks are next to Extreme.
  levels: {
    off: { label: 'Off', amount: 0, big: 0 },
    normal: { label: 'Normal', amount: 0.5, big: 0.7 },
    extreme: { label: 'Extreme', amount: 1, big: 1 },
  },
  // Marks on the ground and on walls, used again and again. The oldest fade
  // once there are nearly this many, or after so long.
  marks: { most: 150, spare: 14, life: 150, fade: 2.6, dry: 40 },
  // The map they are painted into: how much ground it covers around Cipe, how
  // many pixels wide it is, and how far he walks before it moves with him.
  map: { size: 44, pixels: 2048, low: 1024, move: 3 },
}
