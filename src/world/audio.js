// Share the gesture-unlocked context between effects and map soundtracks.
export function createSounds() {
  let context = null
  let noise = null
  function ready() {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return null
      context = new Context()
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (context.state === 'suspended') context.resume()
    return context
  }
  // Browsers only allow sound after the player has clicked or pressed a key.
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, ready, { passive: true })

  function envelope(gain, at, attack, length, peak) {
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  }
  function tone({ type = 'sine', from, to = from, length = 0.15, peak = 0.3, delay = 0 }) {
    const ctx = ready()
    if (!ctx) return
    const at = ctx.currentTime + delay
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + length)
    envelope(gain, at, 0.005, length, peak)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }
  function hiss({ from, to = from, length = 0.15, peak = 0.3, q = 1, delay = 0 }) {
    const ctx = ready()
    if (!ctx) return
    const at = ctx.currentTime + delay
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    source.buffer = noise
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, at)
    filter.frequency.exponentialRampToValueAtTime(to, at + length)
    envelope(gain, at, 0.01, length, peak)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(at, Math.random() * 0.5)
    source.stop(at + length + 0.02)
  }

  return {
    ready, tone, hiss,
    swing: () => hiss({ from: 500, to: 2400, length: 0.18, peak: 0.25, q: 2 }),
    tossStone: () => hiss({ from: 1200, to: 400, length: 0.14, peak: 0.18, q: 3 }),
    hit() {
      tone({ type: 'triangle', from: 180, to: 60, length: 0.16, peak: 0.6 })
      hiss({ from: 2500, to: 900, length: 0.06, peak: 0.35, q: 1 })
    },
    clank: () => tone({ type: 'square', from: 1400, to: 900, length: 0.08, peak: 0.08 }),
    kill() {
      tone({ type: 'sawtooth', from: 320, to: 50, length: 0.35, peak: 0.22 })
      hiss({ from: 800, to: 150, length: 0.3, peak: 0.25, q: 0.7 })
    },
    hurt() {
      tone({ type: 'square', from: 140, to: 70, length: 0.22, peak: 0.25 })
      hiss({ from: 400, to: 200, length: 0.15, peak: 0.3, q: 0.8 })
    },
    dodge: () => hiss({ from: 300, to: 1200, length: 0.2, peak: 0.15, q: 1.5 }),
    door() {
      for (const [i, f] of [330, 415, 494, 659].entries()) tone({ from: f, length: 0.5, peak: 0.12, delay: i * 0.06 })
    },
    // Shut again, close by.
    shut() {
      tone({ from: 96, to: 42, length: 0.24, peak: 0.34 })
      hiss({ from: 430, to: 110, length: 0.17, peak: 0.17, q: 0.8 })
      tone({ type: 'square', from: 1500, to: 900, length: 0.025, peak: 0.045, delay: 0.1 })
    },
    warn() {
      tone({ type: 'sawtooth', from: 90, to: 70, length: 0.9, peak: 0.25 })
      tone({ type: 'sawtooth', from: 135, to: 100, length: 0.9, peak: 0.15, delay: 0.1 })
    },
    tick: () => tone({ type: 'square', from: 1000, length: 0.05, peak: 0.06 }),
    pickup() {
      for (const [i, f] of [660, 880, 1320].entries()) tone({ type: 'triangle', from: f, length: 0.25, peak: 0.18, delay: i * 0.07 })
    },
    // A shot, heavier for guns that kick harder: kick is the catalog's, 0.04 to 0.2.
    shot(kick, crack = false) {
      const big = Math.min(1, Math.max(0.3, kick * 5))
      hiss({ from: 2400, to: 300, length: 0.08 + 0.22 * big, peak: 0.35 + 0.3 * big, q: 0.6 })
      tone({ type: 'triangle', from: 160 - 60 * big, to: 40, length: 0.1 + 0.2 * big, peak: 0.4 + 0.3 * big })
      if (crack) hiss({ from: 5000, to: 2000, length: 0.05, peak: 0.3, q: 2 })
    },
    empty: () => tone({ type: 'square', from: 2200, to: 1800, length: 0.03, peak: 0.08 }),
    reload() {
      tone({ type: 'square', from: 900, to: 700, length: 0.05, peak: 0.08 })
      tone({ type: 'square', from: 1300, to: 1100, length: 0.05, peak: 0.08, delay: 0.25 })
    },
    loaded: () => tone({ type: 'square', from: 1600, to: 1500, length: 0.05, peak: 0.1 }),
    rattle() {
      for (let i = 0; i < 6; i++) tone({ type: 'square', from: 300 + (i % 2) * 90, to: 250, length: 0.04, peak: 0.12, delay: i * 0.075 })
    },
    coin: () => tone({ type: 'triangle', from: 1500, to: 2100, length: 0.09, peak: 0.12 }),
    tired: () => tone({ type: 'sine', from: 220, to: 180, length: 0.12, peak: 0.12 }),
  }
}
