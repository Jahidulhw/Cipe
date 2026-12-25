// The whole page goes full screen, so the menus, the HUD and the PC come too.
// A browser that blocks it or can't do it just stays in its window.
export function createFullscreen({ doc = document, keyboard = globalThis.navigator?.keyboard } = {}) {
  const root = doc.documentElement
  function attempt(request) {
    try { request()?.catch?.(() => {}) } catch { /* Stay as it is. */ }
  }
  // Where the browser allows it, Esc comes to the game instead of leaving full
  // screen. A video's own full screen keeps its usual Esc.
  doc.addEventListener('fullscreenchange', () => attempt(() =>
    doc.fullscreenElement === root ? keyboard?.lock?.(['Escape']) : keyboard?.unlock?.()))
  return {
    get supported() { return Boolean(doc.fullscreenEnabled && root.requestFullscreen) },
    get on() { return Boolean(doc.fullscreenElement) },
    // Call this right inside a click or key press, or the browser blocks it.
    enter() { if (this.supported && !this.on) attempt(() => root.requestFullscreen()) },
    leave() { if (this.on) attempt(() => doc.exitFullscreen()) },
  }
}
