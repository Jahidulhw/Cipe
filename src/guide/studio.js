import {
  CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, NoToneMapping,
  OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3,
} from 'three'
import { pip } from '../config.js'
import { createPip } from '../models/pip.js'

function gradient(draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = draw(ctx)
  ctx.fillRect(0,0,512,512)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function createStudio(renderer) {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1,1,1,-1,0.1,20)
  const { studio } = pip
  const pipRig = createPip()
  const { model, boots } = pipRig
  scene.add(model, new HemisphereLight('#fff6f2','#e3defb',studio.fill))
  function light(color, strength, x,y,z) {
    const source = new DirectionalLight(color,strength)
    source.position.set(x,y,z)
    scene.add(source)
    return source
  }
  const key = light('#fff1e0',studio.key,-3,5,4)
  key.target.position.set(0,0.52,0)
  scene.add(key.target)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left:-1, right:1, top:1, bottom:-1, near:3, far:10 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1024,1024)
  key.shadow.radius = 10
  key.shadow.intensity = 0.58
  key.shadow.normalBias = 0.003
  model.traverse(obj => { if (obj.isMesh) obj.castShadow = obj.receiveShadow = true })
  light('#c7faff',studio.edge,2,3,-4)
  light('#ffdef4',studio.bounce,4,0,2)
  scene.background = gradient(ctx => {
    const g = ctx.createRadialGradient(229,215,45,237,264,372)
    g.addColorStop(0,'#fffdf9')
    g.addColorStop(0.62,'#eff2f9')
    g.addColorStop(1,'#dddff2')
    return g
  })
  const blur = gradient(ctx => {
    const g = ctx.createRadialGradient(256,256,0,256,256,256)
    g.addColorStop(0,'#32305b')
    g.addColorStop(0.52,'#39346464')
    g.addColorStop(1,'#39346400')
    return g
  })
  function shadow(w,d,opacity) {
    const material = new MeshBasicMaterial({map:blur, transparent:true, opacity, depthWrite:false})
    const mesh = new Mesh(new PlaneGeometry(w,d),material)
    mesh.rotation.x = -Math.PI/2
    scene.add(mesh)
    return mesh
  }
  const broad = shadow(1.07,0.74,0.22)
  const contact = boots.map(() => shadow(0.19,0.34,0.65))
  const at = new Vector3()
  function draw({ angle=0, x=0, frame=studio.full, center=0.51, elevation=studio.elevation, ...pose }) {
    pipRig.pose(pose)
    model.rotation.y = angle
    model.position.x = x
    broad.position.set(x+0.04,0,-0.06)
    boots.forEach((boot,i) => {
      at.set(0,-22,16)
      boot.localToWorld(at)
      const mesh = contact[i]
      mesh.position.set(at.x,0,at.z)
      mesh.rotation.set(-Math.PI/2,angle,0,'YXZ')
      mesh.material.opacity = 0.68*Math.exp(-Math.max(0,at.y)*34)
    })
    const { width,height } = renderer.domElement
    const aspect = width/height
    camera.top = frame/2
    camera.bottom = -camera.top
    camera.right = camera.top*aspect
    camera.left = -camera.right
    camera.position.set(0,center+5*Math.sin(elevation),5*Math.cos(elevation))
    camera.lookAt(0,center,0)
    camera.updateProjectionMatrix()
    const previous = renderer.toneMapping
    renderer.toneMapping = NoToneMapping
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene,camera)
    renderer.toneMapping = previous
  }
  function dispose() {
    key.shadow.dispose()
    const resources = new Set([scene.background])
    scene.traverse(obj => {
      if (obj.isMesh) {
        resources.add(obj.geometry)
        resources.add(obj.material)
        if (obj.material.map) resources.add(obj.material.map)
      }
    })
    for (const resource of resources) resource.dispose()
  }
  return { draw, dispose }
}
