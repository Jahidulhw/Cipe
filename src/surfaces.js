import {
  Color, CubeCamera, Float32BufferAttribute, HalfFloatType, ImageLoader, RepeatWrapping, ShaderChunk,
  SRGBColorSpace, TextureLoader, Vector3, WebGLCubeRenderTarget,
} from 'three'
import { fan, lighting, posters, posterWall, room, windowCover } from './config.js'
import { ceilingGlow } from './lights.js'
import { printed } from './models/kit.js'
import { hangPoster } from './models/posters.js'
import { furnish } from './models/furnish.js'
import { loadBed } from './models/bed.js'
import { projectionFor, views } from './projections.js'

const loader = new TextureLoader()
const probeCenter = new Vector3(0, room.height / 2, 0)
const extents = new Vector3(room.width / 2, room.height / 2, room.depth / 2)

async function texture(file, color = false) {
  const map = await loader.loadAsync('/materials/' + file + '.jpg')
  if (color) map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 8
  return map
}

function project(mesh, view, scale) {
  const g = mesh.geometry
  const positions = g.attributes.position
  const uv = new Float32BufferAttribute(new Float32Array(positions.count * 2), 2)
  const center = new Vector3(...view.center)
  const right = new Vector3(...view.right)
  const up = new Vector3(...view.up)
  const p = new Vector3()
  const tiled = scale ? uv.clone() : null
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).sub(center)
    const x = p.dot(right)
    const y = p.dot(up)
    uv.setXY(i, x / view.width + 0.5, y / view.height + 0.5)
    if (tiled) tiled.setXY(i, x / scale, y / scale)
  }
  g.setAttribute('uv1', uv)
  if (tiled) g.setAttribute('uv', tiled)
}

// A reflection ray should hit the actual wall, even when the camera is near
// the floor. Correct the direction sampled from the room's central cube probe.
function roomReflections(shader) {
  shader.uniforms.roomCenter = { value: probeCenter }
  shader.uniforms.roomHalf = { value: extents }
  const env = ShaderChunk.envmap_physical_pars_fragment.replace(
    'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
    `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
    vec3 pos = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz - roomCenter;
    vec3 hit = (roomHalf - sign(reflectVec) * pos) / max(abs(reflectVec), vec3(1e-6));
    float t = min(hit.x, min(hit.y, hit.z));
    reflectVec = normalize(pos + max(t, 0.) * reflectVec);`,
  )
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <envmap_physical_pars_fragment>',
    'uniform vec3 roomCenter;\nuniform vec3 roomHalf;\n' + env,
  )

  // Cycles already computed the diffuse bounce for lightmapped surfaces.
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_fragment_maps>',
    ShaderChunk.lights_fragment_maps.replace(
      'iblIrradiance += getIBLIrradiance( geometryNormal );',
      '#ifndef USE_LIGHTMAP\niblIrradiance += getIBLIrradiance( geometryNormal );\n#endif',
    ),
  )
}

function paintedPlaster(shader) {
  roomReflections(shader)
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `float grain = dot(texture2D(map, vMapUv).rgb, vec3(.21, .72, .07));
    diffuseColor.rgb *= .87 + .52 * grain;`,
  )
}

// Soft light spilling from the fan's glowing ring onto the ceiling above it.
function ceilingFinish(shader) {
  paintedPlaster(shader)
  shader.uniforms.ringGlow = ceilingGlow
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `vec2 offset = cameraPosition.xz - (vec4(vViewPosition, 0.) * viewMatrix).xz;
    float rim = length(offset) - ${(fan.ring / 2).toFixed(3)};
    totalEmissiveRadiance += ringGlow * vec3(.5, .38, .24) * exp(-rim * rim * 22.0);`,
  ).replace('void main() {', 'uniform float ringGlow;\nvoid main() {')
}

// Keep the broad falloff of the wall lighting without printing the moulding's
// baked contact shadows onto the paper hanging in front of it.
function paperLighting(map, view) {
  const light = printed(Math.round(view.width * 8), Math.round(view.height * 8), (ctx, w, h) => {
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(map.image, 0, 0, w, h)
  })
  light.channel = map.channel
  return light
}

export async function applySurfaces(scene, renderer, desktop) {
  const maps = {}
  // Neutralize the blue dye in the source linen before tinting the fabric.
  const linenTint = new Color(windowCover.fabric).multiply(new Color(3.6, 2.92, 2.33))
  const [oak, relief, finish, plaster, plasterNormal, cloth, weave, artwork, walnut, shelfLight, deskLight, dresserLight] = await Promise.all([
    texture('parquet-Color', true), texture('parquet-NormalGL'), texture('parquet-Roughness'),
    texture('plaster-Diffuse', true), texture('plaster-nor_gl'),
    texture('linen-Diffuse', true), texture('linen-nor_gl'),
    new ImageLoader().loadAsync('/materials/posters.png'),
    texture('walnut', true),
    fetch('/light/shelf.bin').then(response => response.arrayBuffer()),
    fetch('/light/desk.bin').then(response => response.arrayBuffer()),
    fetch('/light/dresser.bin').then(response => response.arrayBuffer()),
    ...Object.keys(views).map(async name => {
      const map = await loader.loadAsync('/light/' + name + '.jpg')
      map.colorSpace = SRGBColorSpace
      map.channel = 1
      map.anisotropy = 8
      maps[name] = map
    }),
  ])

  const wall = scene.getObjectByName(posterWall.name)
  const paperLight = paperLighting(maps[wall.name], views[wall.name])
  for (const poster of posters) hangPoster(wall, artwork, poster)
  furnish(scene, walnut, shelfLight, await loadBed(walnut, weave), deskLight, dresserLight)
  let screen
  scene.updateMatrixWorld(true)
  scene.traverse(mesh => {
    if (mesh.material?.name === 'PC screen') {
      screen = mesh
      mesh.material.map = desktop
    }
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
    const mat = mesh.material
    mesh.receiveShadow = !mat.transparent
    mat.onBeforeCompile = roomReflections
    const id = projectionFor(mesh)
    if (!id) return
    const isPaint = mesh.name === 'plaster' || id === 'ceiling'
    const tile = id === 'floor' ? room.parquetSquare * 8 : 1.35
    const isPoster = mesh.name === 'poster'
    project(mesh, views[id], id === 'curtain' || isPoster ? null : tile)
    mat.lightMap = isPoster ? paperLight : maps[id]
    // Invert the calibrated grey reflectance used by tools/bake.py.
    mat.lightMapIntensity = lighting.indirect * Math.PI / 0.32
    if (id === 'floor') {
      mat.color.set('#e9bf8c')
      mat.map = oak
      mat.normalMap = relief
      mat.normalScale.setScalar(1.45)
      // The finish map is quite glossy. Broaden the reflections into a soft sheen.
      mat.roughness = 1.8
      mat.roughnessMap = finish
    } else if (id === 'curtain') {
      mat.map = cloth
      mat.color.copy(linenTint)
      mat.normalMap = weave
      mat.normalScale.setScalar(0.45)
    } else if (isPaint) {
      mat.map = plaster
      mat.normalMap = plasterNormal
      mat.normalScale.setScalar(0.26)
      mat.onBeforeCompile = id === 'ceiling' ? ceilingFinish : paintedPlaster
    } else if (!isPoster) {
      mat.normalMap = plasterNormal
      mat.normalScale.setScalar(0.075)
      mat.roughness = 0.5
    }
  })

  // Capture the static environment once. The probe does not see the mirror layer.
  const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType })
  const probe = new CubeCamera(0.035, 12, target)
  probe.position.copy(probeCenter)
  probe.update(renderer, scene)
  scene.environment = target.texture
  scene.environmentIntensity = lighting.reflection
  return screen
}
