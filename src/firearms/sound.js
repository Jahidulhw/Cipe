// Synthesized transients, low body and a short reflected noise tail. No samples.
export function createSound() {
  let ctx, noise
  function enable() {
    if (!window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
  }
  function sound(frequency, volume, duration, delay, tone = false) {
    if (!ctx) return
    const start = ctx.currentTime + delay
    const source = tone ? ctx.createOscillator() : ctx.createBufferSource()
    const gain = ctx.createGain()
    if (tone) {
      source.frequency.setValueAtTime(frequency, start)
      source.frequency.exponentialRampToValueAtTime(frequency * 0.32, start + duration)
      source.connect(gain)
    } else {
      source.buffer = noise
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = frequency
      source.connect(filter).connect(gain)
    }
    gain.connect(ctx.destination)
    gain.gain.setValueAtTime(volume, start)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    source.start(start, tone ? 0 : Math.random() * 0.4)
    source.stop(start + duration)
  }
  function click() {
    sound(6800, 0.12, 0.046, 0)
    sound(2300, 0.095, 0.062, 0.021)
  }
  function fire(spec) {
    const weight = spec.kick * 4
    sound(5900 - weight * 3400, 0.36, 0.11, 0)
    sound(185 - weight * 78, 0.24, 0.14 + weight * 0.2, 0, true)
    sound(1230, 0.23, 0.27 + weight * 0.3, 0.008)
    sound(2400, 0.097, 0.26, 0.043)
  }
  return { enable, click, fire }
}
