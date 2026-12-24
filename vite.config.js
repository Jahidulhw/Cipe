import { spawnSync } from 'node:child_process'

export default function config({ command, isPreview }) {
  if (command !== 'serve' || isPreview) return {}

  // Keep the bedroom shortcut local to this branch, even after a merge.
  const { stdout } = spawnSync('git', ['branch', '--show-current'], {
    cwd: import.meta.dirname, encoding: 'utf8', windowsHide: true,
  })
  return { define: { 'import.meta.env.ENDING_PREVIEW': stdout?.trim() === 'ending' } }
}
