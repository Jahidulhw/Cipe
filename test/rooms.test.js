import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { attachRooms } from '../server/rooms.js'
import { multiplayer } from '../src/config.js'

async function setup(t) {
  const server = createServer()
  const wss = attachRooms(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    for (const socket of wss.clients) socket.terminate()
    server.close()
  })
  return async request => {
    const socket = new WebSocket('ws://127.0.0.1:' + server.address().port + multiplayer.path)
    const messages = on(socket, 'message')
    const closed = once(socket, 'close')
    const send = packet => socket.send(JSON.stringify(packet))
    async function next(type) {
      const message = JSON.parse((await messages.next()).value[0])
      assert.equal(message.type, type)
      return message
    }
    await once(socket, 'open')
    send(request)
    return { next, send, closed, leave: () => socket.close() }
  }
}

test('a code shares the bedroom, player poses and switches only with its members', { timeout: 6000 }, async t => {
  const connect = await setup(t)
  const host = await connect({ type: 'create', name: 'Host' })
  const { code, id } = await host.next('welcome')
  assert.equal(code.length, multiplayer.codeLength)
  await host.next('roster')
  const other = await connect({ type: 'create' })
  assert.notEqual((await other.next('welcome')).code, code)
  await other.next('roster')
  host.send({ type: 'light' })
  assert.equal((await host.next('light')).value, false)
  const guest = await connect({ type: 'join', code, name: 'Guest' })
  const welcome = await guest.next('welcome')
  assert.equal(welcome.light, false)
  assert.notEqual(welcome.id, id)
  const members = (await host.next('roster')).members
  assert.deepEqual(members.map(m => m.name), ['Host', 'Guest'])
  assert.deepEqual((await guest.next('roster')).members, members)
  const pose = [0.4, 1.5, 0.4, 1, 0, 0, 0, 0]
  guest.send({ type: 'pose', pose: [99, ...pose.slice(1)] })
  guest.send({ type: 'pose', pose, id })
  assert.deepEqual(await host.next('pose'), { type: 'pose', pose, id: welcome.id })
  guest.send({ type: 'door' })
  assert.equal((await host.next('door')).value, true)
  assert.equal((await guest.next('door')).value, true)
  other.send({ type: 'light' })
  assert.equal((await other.next('light')).value, false)
  host.leave()
  assert.equal((await guest.next('roster')).members.length, 1)
  guest.leave()
  await guest.closed
  const expired = await connect({ type: 'join', code })
  assert.equal((await expired.closed)[0], 4001)
})

test('a full room refuses a fifth connection and reuses a vacated slot', { timeout: 6000 }, async t => {
  const connect = await setup(t)
  const host = await connect({ type: 'create' })
  const { code } = await host.next('welcome')
  await host.next('roster')
  const guests = []
  for (let i = 1; i < multiplayer.spots.length; i++) {
    const guest = await connect({ type: 'join', code })
    guests.push(guest)
    assert.equal((await guest.next('welcome')).id, i)
    assert.equal((await host.next('roster')).members.length, i + 1)
  }
  const extra = await connect({ type: 'join', code })
  assert.equal((await extra.closed)[0], 4002)
  guests[0].leave()
  await host.next('roster')
  const replacement = await connect({ type: 'join', code })
  assert.equal((await replacement.next('welcome')).id, 1)
})
