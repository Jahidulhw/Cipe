// Everything about the tour guide is in this one file: who she is, how she
// looks, sounds and moves, what she says and where she walks. The tour reads
// it all from here. Distances are metres and times are seconds.

const name = 'Pip'
const size = 1.04 // from her boots to the top of her head

export const guide = {
  name,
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

  // Her voice. Every line and sound below can be a recording: a file with its
  // name in this folder, such as public/voice/guide/hello.mp3. Without one
  // she babbles softly in the same rhythm.
  voice: {
    folder: '/voice/guide/', type: '.mp3',
    volume: 0.9,
    hum: 0.55, // how loud she hums next to talking
    near: 2.5, fade: 1.3, // full volume this close, then quieter with distance
    hold: 0.9, // the subtitle stays this long after the words
    // The music's volume while she talks and hums, and the time to get there.
    music: { talking: 0.35, humming: 0.5, ease: 0.16 },
    // The babble in each mood: its pitch in Hz, how much the melody of her
    // speech moves, how fast she talks, how breathy she is, and a tremble.
    moods: {
      happy: { pitch: 330, lively: 1.25, speed: 1.06, breath: 0.4, shake: 0 },
      shy: { pitch: 305, lively: 0.7, speed: 0.9, breath: 0.65, shake: 0.05 },
      laugh: { pitch: 335, lively: 1.3, speed: 1.08, breath: 0.45, shake: 0 },
      wow: { pitch: 335, lively: 1.35, speed: 0.92, breath: 0.6, shake: 0 },
      scared: { pitch: 350, lively: 1.1, speed: 1.1, breath: 0.7, shake: 0.35 },
      sleepy: { pitch: 262, lively: 0.6, speed: 0.75, breath: 0.7, shake: 0 },
      hurt: { pitch: 300, lively: 0.8, speed: 0.85, breath: 0.6, shake: 0.2 },
      calm: { pitch: 290, lively: 0.75, speed: 0.9, breath: 0.5, shake: 0 },
      scream: { pitch: 450, lively: 1.45, speed: 0.6, breath: 0.25, shake: 0.12 },
      fading: { pitch: 285, lively: 0.55, speed: 0.62, breath: 0.85, shake: 0.3 },
    },
  },

  // What she says. The name of a line is also the name of its file.
  lines: {
    psst: { says: 'Psst… over here…', mood: 'shy' },
    behind: { says: 'Um… behind you…', mood: 'shy' },
    hello: { says: 'Oh! Um… hi, Cipe.', mood: 'shy' },
    name: { says: `I'm ${name}!`, mood: 'happy' },
    follow: { says: "Come on… I'll show you my favorite spot!", mood: 'happy' },

    come: { says: 'Come, come!', mood: 'happy' },
    'wait-1': { says: 'Cipe? This way!', mood: 'happy' },
    'wait-2': { says: "It's okay… I'll wait for you.", mood: 'calm' },
    'wait-3': { says: 'Mm… are you coming?', mood: 'sleepy' },
    'wait-4': { says: "Take your time… I'm right here.", mood: 'calm' },
    'wait-5': { says: 'I saved you a spot next to me!', mood: 'happy' },
    found: { says: 'There you are!', mood: 'happy' },

    wah: { says: 'Wa—wah!', mood: 'scared' },
    trip: { says: '…What? I was just looking at the ground.', mood: 'calm' },

    'look-me': { says: 'W-what? Is it my hair?', mood: 'shy' },
    'look-tower': { says: "Whoa… it's taller every time.", mood: 'wow' },
    'look-wind': { says: 'They spin all day… hehe, so dizzy.', mood: 'laugh' },
    'look-garden': { says: "All those leaves! It's like a cake.", mood: 'happy' },
    'look-hall': { says: "It's all glass… so don't run in there.", mood: 'wow' },
    'look-sea': { says: "Mm… listen. The water's breathing.", mood: 'calm' },
    'look-sky': { says: 'The clouds make me sleepy…', mood: 'sleepy' },
    'look-door': { says: "Your door's still there. I checked.", mood: 'happy' },
    'look-spot': { says: "Ah— don't peek! That one's for last!", mood: 'shy' },

    tada: { says: 'Ta-da! This is the Orbit Garden!', mood: 'happy' },
    quiet: { says: "When it's quiet, you can almost hear it spin.", mood: 'calm' },

    'last-1': { says: "There's one more spot… but I'm saving it for last.", mood: 'happy' },
    shortcut: { says: 'The beach is this way. I know a shortcut!', mood: 'happy' },
    'ledge-try': { says: 'Nn… was it always this tall?', mood: 'shy' },
    'ledge-ask': { says: 'Um… Cipe? Could you lift me over?', mood: 'shy' },
    'ledge-up': { says: "Wah— hehe… you're strong!", mood: 'laugh' },
    'ledge-way': { says: 'The beach is that way, you know…', mood: 'happy' },
    'ledge-down': { says: "Thank you… I'll stay close to you, okay?", mood: 'shy' },

    stones: { says: 'This is Mirror Beach! Can you skip stones?', mood: 'happy' },
    'stones-how': { says: 'Pick a flat one… and throw it nice and low.', mood: 'happy' },
    'skip-none': { says: 'Plop! …That was a really good plop!', mood: 'laugh' },
    'skip-none-2': { says: 'The water liked that one. I can tell.', mood: 'happy' },
    'skip-sand': { says: "It stayed on the beach… so it's safe!", mood: 'laugh' },
    'skip-some': { says: 'It hopped! Did you see it hop?', mood: 'wow' },
    'skip-many': { says: "So many! Cipe, you're amazing!", mood: 'wow' },
    'my-turn': { says: "My turn! Um… don't laugh, okay?", mood: 'shy' },
    practice: { says: '…I come here by myself a lot.', mood: 'calm' },
    'last-2': { says: "Next one! Not my favorite, though. That's still last.", mood: 'happy' },
    nicer: { says: "It's nicer with two, you know?", mood: 'shy' },
    hall: { says: "That's the Tide Hall. It hums when the tide comes in.", mood: 'calm' },

    bench: { says: 'And this is my nap bench! Sit… just for a minute.', mood: 'happy' },
    doze: { says: 'The waves go in… and… out… and…', mood: 'sleepy' },
    wake: { says: "Mm—! I wasn't sleeping! …Did I drool?", mood: 'shy' },
    'last-3': { says: "Come on! My favorite spot's not far now.", mood: 'happy' },

    'flower-wait': { says: 'Wait… um. Hold out your hand.', mood: 'shy' },
    flower: { says: "For you. Don't forget me, okay?", mood: 'shy' },
    'flower-take': { says: 'It glows more when somebody holds it.', mood: 'happy' },
    'last-4': { says: "Okay… now my favorite spot. I've never shown anyone.", mood: 'happy' },

    hear: { says: '…did you hear that?', mood: 'scared', volume: 0.8 },
    scream: { says: 'CIPE!', mood: 'scared', tone: 'scream', volume: 1.7 },
    home: { says: 'Did you… like my home?', mood: 'hurt', tone: 'fading', volume: 0.85 },
    // Her tune, very slowly. She doesn't finish it.
    'last-hum': {
      says: '(hums)', mood: 'hurt', tone: 'fading', shut: true, volume: 0.9, beat: 0.86,
      notes: [['D4', 0.5], ['G4', 1], ['A4', 0.5], ['B4', 1.5], ['G4', 0.5], ['E4', 1], [null, 0.8], ['D4', 0.5], ['G4', 0.7]],
    },
  },
  // Little sounds between the lines, never the same one twice in a row. The
  // files are giggle-1.mp3, giggle-2.mp3 and so on, in this order. volume is
  // next to talking, shut keeps her mouth closed, and face: false leaves the
  // face she already has.
  sounds: {
    giggle: [{ says: 'Hehe!' }, { says: 'Hihihi!' }, { says: 'Ehehe…' }, { says: 'Fufu…' }].map(s => ({ ...s, mood: 'laugh', volume: 0.8 })),
    gasp: [{ says: '(gasps)' }, { says: 'Ah!' }, { says: 'Oh!' }].map(s => ({ ...s, mood: 'wow', volume: 0.65 })),
    mm: [{ says: 'Mm!' }, { says: 'Mm-hm!' }, { says: 'Mm…' }].map(s => ({ ...s, mood: 'happy', volume: 0.75, face: false, shut: true })),
    yawn: [{ says: '(yawns)' }, { says: 'Fwaah…' }, { says: 'Aah… mm…' }].map(s => ({ ...s, mood: 'sleepy', volume: 0.7 })),
    snooze: [{ says: 'Zzz…' }, { says: 'Mm… zzz…' }, { says: '(a tiny snore)' }].map(s => ({ ...s, mood: 'calm', volume: 0.6, shut: true })),
    effort: [{ says: 'Hup!' }, { says: 'Nn!' }, { says: 'Eh… phew.' }].map(s => ({ ...s, mood: 'happy', volume: 0.75, face: false })),
  },
  // The tune she hums as she walks, in hum.mp3 or by the babble. A new one in
  // G, like the map's music. Each row is one breath: [note, beats], or null
  // for a rest.
  tune: {
    beat: 0.5, mood: 'happy',
    phrases: [
      [['D4', 0.5], ['G4', 1], ['A4', 0.5], ['B4', 1.5], ['G4', 0.5], ['E4', 1], ['G4', 0.5], ['D4', 2], [null, 0.5]],
      [['D4', 0.5], ['G4', 1], ['A4', 0.5], ['D5', 1], ['B4', 0.5], ['A4', 0.5], ['A4', 3], [null, 1]],
      [['B4', 0.5], ['D5', 1], ['B4', 0.5], ['A4', 1], ['G4', 0.5], ['E4', 0.5], ['G4', 1], ['A4', 0.5], ['E4', 2], [null, 0.5]],
      [['D4', 0.5], ['E4', 0.5], ['G4', 1], ['A4', 0.5], ['F#4', 1], ['E4', 0.5], ['G4', 3], [null, 1]],
    ],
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
    hop: { height: 0.07, time: 0.3 }, // when she's excited
    ground: 0.274, // how far down she goes to sit on the ground
    sway: 0.035, // side to side while she hums
    hair: { stiffness: 46, damping: 6.5 }, // how her hair swings after her
  },

  // The first time home without her nothing is said, and there is nothing on
  // the screen for this long.
  home: 9,

  // The flower she gave him, once he has planted it where she died. It hums her
  // tune, slower. How tall it is, how much bigger it gets, and its head on top
  // of that, in how many seconds, how much light it gives and takes, how far
  // that reaches, and how it moves in the wind. Its hum is this loud, up to this near, and fades
  // past that.
  after: {
    height: 0.26, size: 1.9, head: 1.4, grows: 6, light: 0.75, daylight: 0.36, glow: 2.6, sway: [0.07, 0.9],
    hum: { volume: 0.5, near: 1.8, fade: 1.2, beat: 0.64, mood: 'calm' },
  },

  // Her story. It plays on the first trip to this map, until it has been told
  // once. While developing, add ?tour to the address to see it
  // again.
  tour: {
    map: 'aero-bay',
    // Behind the door: which side she looks out from (1 is the right when you
    // face the door), how far back she stands, and how far past the door the
    // middle of her face comes. She waits before the first "psst", and calls
    // again if he doesn't find her. He has spotted her when she is this close
    // to the middle of his view, in radians.
    peek: { side: 1, back: 0.4, show: 0.05, wait: 1.3, again: 7, spotted: 0.36 },
    // Where she says hello, from the middle of the door. She stops sooner if
    // he is this near.
    greet: { across: 1.2, ahead: 0.45, distance: 1.15 },
    // From the door to the first landmark, down the white path: [x, z].
    route: [[-0.8, 43.2], [0.8, 40], [2.4, 36], [3, 32], [1.5, 28.4], [-0.9, 24.4], [-3.4, 20.3], [-7, 15.9], [-10.4, 11.8]],
    walk: 2.2, hurry: 3.2, // metres a second
    room: 0.6, // she steps aside when he is nearer than this
    // She hurries when he is near, and goes slowly when he is this far behind.
    // When she stops for him is guideWait in src/config.js. If he runs on
    // ahead she goes after him for no more than this many seconds.
    far: 7, near: 3.6, patience: 45,
    trip: { from: 15, to: 26, watching: 0.55 }, // metres along the route, when he's looking
    // What he looks at: she notices after a moment, says each line once, and
    // leaves a pause between them.
    looks: { notice: 0.6, stare: 2.2, keep: 3.6, pause: 2, sounds: 7 },
    sights: {
      garden: { mood: 'happy', sound: 'mm' },
      hall: { mood: 'wow', sound: 'gasp' },
      wind: { mood: 'laugh', sound: 'giggle' },
      tower: { mood: 'wow', sound: 'gasp' },
      sea: { mood: 'calm', sound: 'mm' },
      sky: { mood: 'sleepy', sound: 'yawn' },
      door: { mood: 'happy', sound: 'mm' },
      globe: { mood: 'happy', sound: 'mm' },
      spot: { mood: 'shy', sound: 'giggle' },
      me: { mood: 'shy', sound: 'giggle' },
    },
    arrive: 5, // how near he has to be before she shows him the landmark

    // The rest of the way, from stop to stop: [x, z]. The wall, the bench and
    // the other places themselves are part of the map, in src/config.js.
    paths: {
      ledge: [[-10.6, 7.4], [-10.9, 3], [-12.9, -2.2], [-15.4, -8], [-17.3, -13.2]],
      stones: [[-19.4, -21.4], [-20.4, -24.2]],
      bench: [[-17.4, -26.5], [-15, -26.2], [-13, -25.4], [-11, -24.2], [-8, -22.1], [-2, -18.2], [4, -16.7], [9.6, -17.8], [14, -19.8], [18, -20.6], [24, -20], [30, -22.6]],
      flower: [[34.6, -24.8], [35.5, -22], [36.5, -16], [37, -9.9]],
      spot: [[41.4, -11.7], [44.6, -13.3], [46.3, -16.2], [47.4, -19.4], [48.6, -22.4]],
    },
    close: { far: 4.8, near: 2.6 }, // after the wall she keeps nearer: far and near again
    // The wall she can't get over: how near she stands, how near he has to
    // be to lift her, and how long it takes to pick her up and put her down.
    ledge: { x: -18.3, stand: 0.72, reach: 2, lift: 0.62, over: 0.95, lost: 13 },
    // Skipping stones. He throws at this speed, from this high up. A stone
    // that meets the water flatter than steep, in radians, hops off it with
    // part of its speed, until it is slower than least.
    stones: {
      speed: 13, height: 0.72, gravity: 9.8, steep: 0.5, bounce: 0.62, keep: [0.9, 0.6], least: 3.2,
      reach: 2.4, throws: 2, extra: 9, idle: 15, many: 4, hers: 9,
    },
    // Her nap: how long it takes to doze off, and how long she sleeps.
    nap: { across: -0.45, his: 0.45, invite: 7, doze: 1.6, sleep: 8.5 },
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
