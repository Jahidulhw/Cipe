// For testing, in development only: J lists the parts of her story, and the
// key beside one plays it from there. home is the first time back in the room
// without her, grab and plant are parts of the last visit, later is any trip
// there after the credits, and boss is how that ends.
export const parts = [
  { key: '1', id: 'start', name: 'She says hello' },
  { key: '2', id: 'globe', name: 'The globe' },
  { key: '3', id: 'ledge', name: 'Over the sea wall' },
  { key: '4', id: 'stones', name: 'Skipping stones' },
  { key: '5', id: 'bench', name: 'The nap bench' },
  { key: '6', id: 'flower', name: 'Her flower' },
  { key: '7', id: 'quiet', name: 'The quiet' },
  { key: '8', id: 'loss', name: 'The loss' },
  { key: '9', id: 'turn', name: 'The turn' },
  { key: '0', id: 'home', name: 'Home without her' },
  { key: 'G', id: 'grab', name: 'He grabs for her flower' },
  { key: 'P', id: 'plant', name: 'Planting her flower' },
  { key: 'L', id: 'later', name: 'After the credits' },
  { key: 'B', id: 'boss', name: 'Its boss' },
  { key: 'F', id: 'finish', name: 'The boss, nearly beaten' },
]
const codeOf = ({ key }) => (/\d/.test(key) ? 'Digit' : 'Key') + key

// active is whether he is playing, and play starts a part.
export function createReplay({ active, play, root = document.body }) {
  const row = ({ key, name }) => `<span><kbd>${key}</kbd>${name}</span>`
  const list = document.createElement('div')
  list.id = 'replay'
  list.innerHTML = '<b>Play from</b>' + parts.map(row).join('')
  root.append(list)
  const hint = document.createElement('span')
  hint.className = 'hint'
  hint.innerHTML = '<kbd>J</kbd> Replay her story'
  root.querySelector('#controls')?.append(hint)
  let open = false
  const show = on => list.classList.toggle('shown', open = on)

  // Before the hotbar hears the numbers.
  window.addEventListener('keydown', event => {
    if (event.repeat || !active()) return
    if (event.code === 'KeyJ') return show(!open)
    if (!open) return
    if (event.code === 'Escape') return show(false)
    const part = parts.find(part => codeOf(part) === event.code)
    if (!part) return
    event.preventDefault()
    event.stopImmediatePropagation()
    show(false)
    play(part.id)
  }, true)
}
