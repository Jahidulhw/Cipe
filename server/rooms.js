import { randomInt } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { multiplayer as spec, room } from '../src/config.js'

const { alphabet, codeLength, spots } = spec

function validPose(p) {
  return Array.isArray(p) && p.length === 8 && p.every(Number.isFinite) &&
    Math.abs(p[0]) <= room.width / 2 && p[1] >= 0 && p[1] <= room.height &&
    Math.abs(p[2]) <= room.depth / 2 && Math.abs(p[3]) < 10000 && Math.abs(p[4]) <= Math.PI &&
    p[5] >= 0 && p[5] <= 1 && p[6] >= -1 && p[6] <= 1 && Math.abs(p[7]) <= Math.PI
}

function send(socket, message) {
  if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < spec.queueLimit) {
    socket.send(JSON.stringify(message))
  }
}

// One in-memory room per code. No account, persistent identity or client-selected player ID.
export function attachRooms(server) {
  const rooms = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: spec.packetLimit })
  function upgrade(req, socket, head) {
    if (req.url !== spec.path) return // Vite also uses upgrades for HMR.
    const origin = req.headers.origin
    if (origin && !['https://', 'http://'].some(scheme => origin === scheme + req.headers.host)) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, connect)
  }
  server.on('upgrade', upgrade)

  function connect(socket) {
    let session, id
    let budget = spec.rateLimit
    let last = Date.now()
    socket.alive = true
    socket.on('pong', () => { socket.alive = true })
    socket.on('error', () => socket.terminate())
    const timer = setTimeout(() => socket.close(1008, 'No room requested'), spec.timeout)
    function broadcast(message, except) {
      for (const peer of session.members.values()) if (peer.socket !== except) send(peer.socket, message)
    }
    function roster() {
      broadcast({ type: 'roster', members: Array.from(session.members.values(), m =>
        ({ id: m.id, name: m.name, pose: m.pose })) })
    }
    function join({ type, code, name }) {
      if (type === 'create') {
        do {
          code = Array.from({ length: codeLength }, () => alphabet[randomInt(alphabet.length)]).join('')
        } while (rooms.has(code))
        rooms.set(code, { members: new Map(), light: true, door: false })
      } else if (type !== 'join' || !rooms.has(code)) {
        return socket.close(4001, 'Room not found. Check the code.')
      }
      const target = rooms.get(code)
      id = spots.findIndex((_, i) => !target.members.has(i))
      if (id === -1) return socket.close(4002, 'This room is full.')
      clearTimeout(timer)
      session = target
      name = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, spec.nameLength) : ''
      session.members.set(id, { id, socket, name: name || 'Cipe ' + (id + 1), pose: null })
      send(socket, { type: 'welcome', id, code, light: session.light, door: session.door })
      roster()
      socket.once('close', () => {
        session.members.delete(id)
        if (session.members.size) roster()
        else rooms.delete(code)
      })
    }

    socket.on('message', (raw, binary) => {
      if (socket.readyState !== WebSocket.OPEN) return
      const now = Date.now()
      budget = Math.min(spec.rateLimit, budget + (now - last) * spec.rateLimit / 1000)
      last = now
      if (binary || --budget < 0) return socket.close(1008)
      let msg
      try { msg = JSON.parse(raw.toString()) } catch { return socket.close(1007) }
      if (!msg || typeof msg !== 'object') return socket.close(1008)
      if (!session) return join(msg)
      if (msg.type === 'pose' && validPose(msg.pose)) {
        session.members.get(id).pose = msg.pose
        broadcast({ type: 'pose', id, pose: msg.pose }, socket)
      } else if (msg.type === 'light' || msg.type === 'door') {
        session[msg.type] = !session[msg.type]
        broadcast({ type: msg.type, value: session[msg.type] })
      }
    })
    socket.once('close', () => clearTimeout(timer))
  }

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) socket.terminate()
      else {
        socket.alive = false
        socket.ping()
      }
    }
  }, spec.heartbeat)
  heartbeat.unref()
  function dispose() {
    clearInterval(heartbeat)
    server.off('upgrade', upgrade)
    for (const socket of wss.clients) socket.terminate()
    wss.close()
  }
  server.once('close', dispose)
  return wss
}
