import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const filePath = resolve(dirname(fileURLToPath(import.meta.url)), 'ContractCreateDialog.vue')

test('uses a yellow warning card for the delivery initiation notice', () => {
  const source = readFileSync(filePath, 'utf8')

  assert.match(source, /type="warning"/)
  assert.match(source, /background-color:\s*var\(--el-color-warning-light-9\)/)
  assert.match(source, /color:\s*var\(--el-color-warning-dark-2\)/)
})
