// Two strikes of a mechanical school bell. Slightly inharmonic partials
// keep the second strike ringing over the first.
export function createSounds({ tone, hiss }) {
  return {
    hunt() {
      for (const delay of [0, 0.52]) {
        hiss({ from: 3200, to: 950, length: 0.075, peak: 0.16, delay })
        for (const [from, peak] of [[641, 0.18], [955, 0.1], [1410, 0.06], [1932, 0.04]]) {
          tone({ from, to: from * 0.994, length: 2.2, peak, delay })
        }
      }
    },
  }
}
