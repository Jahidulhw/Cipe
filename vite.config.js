import { attachRooms } from './server/rooms.js'

function rooms({ httpServer }) {
  if (httpServer) attachRooms(httpServer)
}

export default {
  optimizeDeps: { include: ['three/addons/utils/SkeletonUtils.js'] },
  plugins: [{ name: 'bedroom-multiplayer', configureServer: rooms, configurePreviewServer: rooms }],
}
