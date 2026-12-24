// Everything about the tour guide is in this one file: who she is, how she
// looks, sounds and moves, what she says and where she walks. The tour reads
// it all from here. Distances are metres and times are seconds.

const size = 1.04 // from her boots to the top of her head

export const guide = {
  name: 'Pip',
  size,

  // The character. To use another one, point this at its file. It needs a
  // function like createPip that returns { model, pose } and knows the face
  // names below. Whatever else the tour can't find on it, it leaves alone.
  model: async () => (await import('../models/pip.js')).createPip,
  // Where the mouth is painted on her face, in the model's own units, so it
  // can move when she talks.
  mouth: { y: -77, width: 46, height: 46 },

  // The tour's moods, and the model's face for each.
  faces: {
    happy: 'Happy', shy: 'Shy', laugh: 'Giggle', wow: 'Wonder',
    scared: 'Scared', sleepy: 'Sleepy', hurt: 'Hurt', calm: 'Peaceful',
  },

  animations: {
    face: 0.32, // to ease from one head pose to the next
    turn: 7, // how quickly she turns around
    // Steps a second at a speed: strolling, walking, hurrying.
    steps: [[0.5, 3], [2, 4.4], [3.2, 5.8]],
    lift: 0.05, // how high her boots come up
    bounce: 0.016, // and how much she bobs with them
    // Her head follows what he looks at, within these angles.
    look: { turn: 1.15, up: 0.5, down: 0.55, speed: 6 },
    // Peeking out: how far she leans past the door, and how fast.
    peek: { lean: 0.34, speed: 3.2 },
    wave: { swing: 0.5, speed: 10 },
    // The fall: down, lying there, back up, and dusting herself off.
    trip: { fall: 0.46, lie: 1.15, rise: 0.5, dust: 1.1, hop: 0.16 },
    hair: { stiffness: 46, damping: 6.5 }, // how her hair swings after her
  },
}

// Read by the character's own file, through src/config.js. The tour walks her
// itself, so step, stride, lift and steps only affect the studio preview.
export const pip = {
  height: size,
  step: 0.4, stride: 108, lift: 31, steps: 9,
  faceTime: 1.85, turnTime: 7, settle: 0.65,
  blinkEvery: 3.35, blinkTime: 0.17,
  faces: Object.values(guide.faces),
  studio: {
    key: 2.12, fill: 1.83, edge: 3.4, bounce: 0.8,
    portrait: 0.69, full: 1.23, elevation: 0.135,
  },
}
