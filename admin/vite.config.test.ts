import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { loadConfigFromFile } from 'vite'

test('all installed Element Plus component CSS entries are prebundled', async () => {
  const root = process.cwd()
  const componentsPath = path.resolve(root, 'node_modules/element-plus/es/components')
  const expected = readdirSync(componentsPath, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(path.join(componentsPath, entry.name, 'style/css.mjs'))
    )
    .map((entry) => `element-plus/es/components/${entry.name}/style/css`)
  const loaded = await loadConfigFromFile(
    { command: 'serve', mode: 'development' },
    path.resolve(root, 'vite.config.ts'),
    root
  )
  const included = new Set(loaded?.config.optimizeDeps?.include ?? [])

  assert.ok(expected.length > 0)
  assert.deepEqual(
    expected.filter((dependency) => !included.has(dependency)),
    []
  )
})
