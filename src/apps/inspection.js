import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// One studio renderer for all thumbnails and the turntable. The PC sleeps
// between interactions, so redraw only on selection, drag, zoom or resize.
export function inspection(canvas, locker) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  camera.position.z = 3
  const generator = new PMREMGenerator(renderer)
  const studio = new RoomEnvironment()
  const lighting = generator.fromScene(studio)
  studio.dispose()
  generator.dispose()
  scene.environment = lighting.texture
  scene.environmentIntensity = 0.68
  const key = new DirectionalLight(0xfff6df, 2.1)
  key.position.set(2, 5, 3)
  const rim = new DirectionalLight(0xd7ebff, 3)
  rim.position.set(-1, 3, -4)
  scene.add(key, rim, new HemisphereLight(0xfffbf3, 0xe7ebff, 1))
  let model, yaw, pitch, zoom, drag
  const center = new Vector3(),
    size = new Vector3()
  function draw(thumbnail = false) {
    if (!model || !canvas.clientWidth) return
    const scale = Math.min(2, window.devicePixelRatio)
    const w = thumbnail ? 204 : Math.round(canvas.clientWidth * scale)
    const h = thumbnail ? 80 : Math.round(canvas.clientHeight * scale)
    if (!h) return
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    const span = Math.max((size.x * h) / w, size.y) / (2 * zoom)
    camera.top = span
    camera.bottom = -span
    camera.right = (span * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    model.rotation.set(pitch, yaw, 0, 'YXZ')
    model.position.copy(center).negate().applyQuaternion(model.quaternion)
    renderer.render(scene, camera)
  }
  function reset(thumbnail = false) {
    yaw = thumbnail ? 0 : -0.21
    pitch = thumbnail ? 0 : 0.12
    zoom = thumbnail ? 0.93 : 0.78
    draw(thumbnail)
  }
  function select(spec, thumbnail = false) {
    model?.removeFromParent()
    model = locker.model(spec)
    scene.add(model)
    const bounds = new Box3().setFromObject(model, true)
    bounds.getCenter(center)
    bounds.getSize(size)
    reset(thumbnail)
    if (thumbnail) return canvas.toDataURL()
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = e
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    yaw += (e.clientX - drag.clientX) * 0.011
    pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.clientY) * 0.011))
    drag = e
    draw()
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom = Math.min(2.7, Math.max(0.47, zoom * Math.exp(-e.deltaY * 0.002)))
    draw()
  }
  const observer = new ResizeObserver(() => draw())
  observer.observe(canvas)
  return {
    select,
    reset: () => reset(),
    destroy() {
      observer.disconnect()
      lighting.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
