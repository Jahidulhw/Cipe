import { createServer } from 'node:http'
import sirv from 'sirv'
import { attachRooms } from './rooms.js'

const server = createServer(sirv('dist', { etag: true }))
attachRooms(server)
const port = Number(process.env.PORT || 3000)
server.listen(port, () => console.log('Cipe’s Room at http://localhost:' + port))
