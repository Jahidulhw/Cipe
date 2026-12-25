// The texture and the clickable buttons share one compact list. Always append
// the Armory so installing it never moves another shortcut under the cursor.
export function createShortcuts(catalog, save) {
  const armory = catalog.find(app => app.title === 'Armory')
  const apps = catalog.filter(app => app !== armory)
  if (save.armory) apps.push(armory)
  function watch(add, reveal) {
    apps.forEach(add)
    if (save.armory) return
    const unsubscribe = save.subscribe(() => {
      if (!save.armory) return
      unsubscribe()
      apps.push(armory)
      add(armory, apps.length - 1)
      reveal(armory)
    })
  }
  return { apps, watch }
}

export function installEffect(age) {
  return {
    opacity: Math.min(1, age / 1.2),
    flash: 0.55 * Math.max(0, 1 - age / 0.9),
    notice: age < 5,
  }
}
