import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const pageSource = readFileSync(join(here, 'index.vue'), 'utf8')
// 表单字段来自「投标单位主体信息」编排，扩展属性是否可编辑看编排定义
const fieldsSource = readFileSync(
  join(here, '../../../mock/dict/fields/biddingUnitSubject.ts'),
  'utf8'
)

test('投标单位主体新增和编辑表单按编排渲染并支持编辑扩展属性', () => {
  assert.match(pageSource, /<DynamicFormRuntime[\s\S]*?sub-module="subject_basic"/)
  assert.match(fieldsSource, /formField\(\d+, 'extAttr'/)
})

test('投标单位主体操作列使用编辑文案', () => {
  assert.match(pageSource, /@click="handleEdit\(row as BiddingUnitSubject\)"\s*>\s*编辑</)
  assert.doesNotMatch(pageSource, /@click="handleEdit\(row as BiddingUnitSubject\)"\s*>\s*修改</)
})
