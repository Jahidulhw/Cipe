// Everything about the clown: how he is built, how he moves and sounds, and
// what he does. Distances are metres and times are seconds.
export const clown = {
  // Three builds of the same toy. leg, torso, neck and arm are lengths; head,
  // hand, foot, limb and girth are how thick or big those are.
  builds: {
    tall: { leg: 1.46, torso: 0.78, neck: 0.2, arm: 1.48, head: 1.12, hand: 1.08, foot: 1, limb: 1, girth: 1, belly: 0, shoulder: 0.2, key: 1, hat: 1 },
    small: { leg: 0.46, torso: 0.36, neck: 0.03, arm: 0.66, head: 1.2, hand: 0.74, foot: 0.66, limb: 0.74, girth: 0.88, belly: 0.03, shoulder: 0.15, key: 0.8, hat: 0.95 },
    stout: { leg: 0.58, torso: 0.88, neck: 0, arm: 1.16, head: 1.3, hand: 1.8, foot: 1.35, limb: 2, girth: 2.5, belly: 0.2, shoulder: 0.47, key: 1.5, hat: 1 },
  },

  // How he moves. step and run are the length of a step, and lift how high his
  // boots come up, for legs one metre long. planted is how much of the time a
  // boot is on the ground, walking and running. His head and arms move in
  // jumps, this many a second, like a toy's.
  walk: { speed: 1.15, step: 0.56, run: 1.3, planted: [0.62, 0.36], lift: 0.15, bob: 0.02, sway: 0.035, jumps: 9 },
  // Jerks: seconds between them, how long each lasts, and the most in a row.
  twitch: { every: [0.7, 3.4], lasts: [0.05, 0.16], most: 3 },
  // His head leans to one side, stays there, and comes back.
  tilt: { angle: 0.6, hold: [1.3, 3.6], ease: 1.7 },
  neck: { turn: 1.55, up: 0.75, down: 0.95 },
  wave: 3.1, // how fast he waves, in radians a second
  // The key in his back: clicks a second, and how far it turns with each.
  key: { clicks: 2.4, turn: 0.42 },
  // Seconds a beat: his waltz, and her tune on the piano.
  waltz: { beat: 0.8 },
  piano: { beat: 0.94 },
  // Each sound: how loud, how near it is at full volume, and how fast it
  // fades past that.
  sounds: {
    squeak: [0.5, 2.5, 1], toy: [0.9, 3, 0.7], rubber: [0.35, 2, 1], pop: [0.8, 6, 0.6], crack: [1, 40, 0.3], awful: [1, 40, 0.3],
    squeal: [0.45, 3, 0.8], patter: [0.5, 40, 0.3], birds: [0.5, 12, 0.5], waltz: [0.42, 7, 0.5], piano: [0.62, 40, 0.3],
  },
  // His balloon: how wide, how long its string is, how hard it pulls up, how
  // much air slows it, and how the wind moves it.
  balloon: { radius: 0.185, string: 1.25, lift: 5.2, drag: 2.4, wind: 0.85, color: '#8c0a10' },

  // Right before her favorite spot. She stops this far along the way, stands
  // still and listens. The toy is heard from behind Cipe, from far to near.
  // Then his balloon floats past, this high over Cipe's eyes and this far
  // beyond her. Cipe walks slower from here on.
  quiet: {
    stop: 0.86, still: 1.5, near: 2.9, pace: 0.6,
    toy: { far: [14, 4.5], time: 9, alone: 2.6 },
    balloon: { speed: 1.15, height: -0.12, past: 4.6 },
  },

  // How he takes her. The toy runs down, and it is quiet. He walks up behind
  // Cipe, this near, and she runs and shoves Cipe this far aside. His shadow
  // grows over her, reaching this much of his height, and the screen goes
  // black. Then she lies this far from Cipe, with her home behind her.
  loss: {
    down: 1.5, silence: 0.8, walk: 1.5, behind: 1.15, patience: 3.4, sees: 0.5,
    dash: 5.8, touch: 0.85, shove: 2.3, turn: 7, eyes: 1.55,
    cover: 1.15, shadow: [0.12, 0.85], black: 1.1, back: 0.3,
    apart: 2.3, balloon: { ahead: 4.4, across: 1.5, high: 2.15 },
    // He kneels when E is held this long, this near. She waits this long.
    reach: 2.4, hold: 0.8, waits: 16, before: 1.4, after: 1.1,
    // His view comes down to her over this long. From outside, it comes round
    // to the side of them: this far round, and down.
    gaze: { time: 1.5, ease: 3.2, round: 0.72, down: 0.2 },
    // Her light when he finds her, when she speaks, and at the end of her
    // tune. Then it goes out over this many seconds, and nothing makes a
    // sound for ten. He looks at her this long, and then up at her home,
    // with her still in view.
    light: [0.95, 0.7, 0.24], out: 1.3, silent: 10,
    home: { after: 3.2, time: 2.8, ease: 1.7, down: 0.36, round: 0.42, out: 0.13 },
  },

  // Who comes with him, in place of the usual monsters. The same numbers as
  // in config.js.
  monsters: {
    runner: { share: 0.65, health: 30, speed: 3.4, radius: 0.36, height: 1.38, damage: 9, cooldown: 0.85, windup: 0.26, reach: 0.5, stride: 1.9 },
    brute: { share: 0.35, health: 108, speed: 1.9, radius: 0.66, height: 2.03, damage: 19, cooldown: 1.5, windup: 0.57, reach: 0.65, stride: 2.4 },
    // Himself, on the way home. Nothing stops him, and he never runs.
    stalker: { share: 0, health: Infinity, speed: 1.15, radius: 0.36, height: 2.93, damage: 28, cooldown: 2.1, windup: 0.62, reach: 0.95, stride: 1.6, weight: 0, steady: true },
  },
  // The small ones that come after him. rise is how long they take to pop up,
  // topple to fall over, and lies how long they stay there, at most kept of
  // them. Their squeaks are heard this near, this often. stock is how many are
  // made ahead of time.
  horde: {
    rise: 0.55, topple: 0.42, lies: 16, kept: 6, spreads: 9, pool: { small: 0.62, stout: 1.05 },
    heard: 11, every: 0.16, squeak: 0.4, stock: { small: 7, stout: 3 },
  },

  // The way home. The balloon bursts this long after the silence, creaking
  // first. He appears by her home, stands for a moment and starts to walk.
  // Cipe is on his feet after rises, the door opens after opens, and Cipe can
  // fight again after calm.
  turn: {
    still: 1.1, creaks: 0.85, look: 1, appears: 0.42, from: [8.2, 0.9], stands: 1.5, rises: 1.1, down: 0.8, opens: 2.2, calm: 6.2, rains: 7.5,
    // The small ones: the first, how often after that, and how many at once.
    // ahead is how many of them wait beside his way home: this many metres
    // further along it, this far to the side, and not this near the door.
    small: { first: 3.4, every: [2.2, 3.8], most: 7, stout: 0.24, ahead: { share: 0.75, metres: [13, 26], aside: [2.2, 6], door: 9 } },
    // His waltz comes from him, and her tune from everywhere, louder nearer
    // the door.
    music: { waltz: [1, 0.55], piano: [0.35, 1], after: 3.4, rise: 5, near: 14, far: 80 },
    // Unseen for this long, he is moved this near to Cipe, nearer as time goes
    // by. ahead is how often he waits further on instead.
    stalk: { unseen: 1.15, near: [8.5, 5], closing: 45, ahead: 0.3 },
    // Balloons on the way: metres along it, how far beside it, and how near
    // Cipe comes before one bursts.
    balloons: { count: 7, along: [9, 18, 28, 38, 48, 58, 68], aside: 1.3, near: 2.3, size: 1, drops: 120 },
  },

  // During the tour he stands far away three times, and waves. For each, the
  // places he can stand, [x, z], from best to worst, and a bit of extra size
  // so he can be made out. He has been noticed when he has been on screen this
  // near its middle, in radians, for a moment. Then he waves, and is gone once
  // Cipe looks away, or blinks because he has come too near.
  hints: {
    noticed: 0.5, moment: 0.4, seen: 1.3, away: 0.12, blink: 0.1,
    hill: { places: [[19.5, 17.5], [21, 16], [18.4, 16.4]], near: 20, size: 1.16 },
    window: { places: [[24, -5.6], [21.4, -5.6], [26.6, -5.6]], near: 8, size: 1 },
    water: { places: [[-15, -31.2], [-12, -30], [-17, -32]], near: 24, size: 1.2 },
  },
}
