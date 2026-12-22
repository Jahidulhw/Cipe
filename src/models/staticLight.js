// Keep unbatched traversal identical for the offline bake and the game.
// The stamp guards against using lighting from an older arrangement.
export function staticParts(unit) {
  const parts = []
  let count = 0,
    stamp = 2166136261
  unit.updateWorldMatrix(true, true)
  const inverse = unit.matrixWorld.clone().invert()
  function collect(mesh, plush = false) {
    plush ||= mesh.userData.plush
    for (const child of mesh.children) collect(child, plush)
    if (!mesh.isMesh || mesh.material.transparent) return
    const matrix = inverse.clone().multiply(mesh.matrixWorld)
    parts.push({ mesh, matrix, plush })
    const { position } = mesh.geometry.attributes
    count += position.count
    for (const value of matrix.elements) stamp = Math.imul(stamp ^ Math.round(value * 1e6), 16777619)
    for (let i = 0; i < position.array.length; i++)
      stamp = Math.imul(stamp ^ Math.round(position.array[i] * 1e6), 16777619)
  }
  collect(unit)
  return { parts, count, stamp: stamp >>> 0 }
}

export function bakedVisibility({count,stamp}, bake) {
  if (bake?.byteLength !== count + 4 || new DataView(bake).getUint32(0, true) !== stamp) return null
  return new Uint8Array(bake, 4)
}
