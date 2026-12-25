import { multiplayer as spec } from './config.js'

// Keep lobby and in-game clients on the same socket so loading doesn't release a slot.
export function connectRoom(request, refresh, disconnected) {
  const url = new URL(spec.path, location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(url)
  const members = new Map()
  let left = false
  const timer = setTimeout(() => socket.close(), spec.timeout)
  function send(message) {
    if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < spec.queueLimit) {
      socket.send(JSON.stringify(message))
    }
  }
  const session = {
    members, send,
    leave() {
      left = true
      clearTimeout(timer)
      socket.close()
    },
  }
  socket.onopen = () => send(request)
  socket.onmessage = event => {
    if (left) return
    const msg = JSON.parse(event.data)
    switch (msg.type) {
      case 'welcome':
        clearTimeout(timer)
        session.id = msg.id
        session.code = msg.code
        session.light = msg.light
        session.door = msg.door
        break
      case 'roster':
        members.clear()
        for (const member of msg.members) members.set(member.id, member)
        refresh(session)
        break
      case 'pose': {
        const member = members.get(msg.id)
        if (!member) break
        const entered = !member.pose
        member.pose = msg.pose
        if (entered) refresh(session)
        break
      }
      case 'light':
      case 'door':
        session[msg.type] = msg.value
        break
    }
  }
  socket.onclose = event => {
    clearTimeout(timer)
    session.closed = true
    members.clear()
    if (!left) disconnected(event.reason || 'Connection lost. Check the room server and try again.')
  }
  return session
}
