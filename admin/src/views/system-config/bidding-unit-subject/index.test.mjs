import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const pagePath = join(dirname(fileURLToPath(import.meta.url)), 'index.vue')
const pageSource = readFileSync(pagePath, 'utf8')

test('投标单位主体新增和编辑表单支持编辑扩展属性', () => {
  assert.match(pageSource, /<ElFormItem label="扩展属性"[^>]*>/)
  assert.match(pageSource, /v-model="form\.extAttr"/)
})

test('投标单位主体操作列使用编辑文案', () => {
  assert.match(pageSource, /@click="handleEdit\(row as BiddingUnitSubject\)"\s*>\s*编辑</)
  assert.doesNotMatch(pageSource, /@click="handleEdit\(row as BiddingUnitSubject\)"\s*>\s*修改</)
})
