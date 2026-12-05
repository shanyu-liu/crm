import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ReviewTab.vue', import.meta.url), 'utf8')

test('复盘记录使用与开标结果一致的卡片式紧凑详情表格', () => {
  assert.match(source, /<DetailDescriptions[^>]*presentation="table"[^>]*size="small"/)
  assert.match(source, /\.review-item[\s\S]*?padding:\s*12px/)
  assert.match(source, /\.review-item[\s\S]*?border:\s*1px solid var\(--el-border-color-lighter\)/)
  assert.match(source, /\.review-item[\s\S]*?border-radius:\s*6px/)
})

test('复盘标题和详情字段字号规则与开标结果保持一致', () => {
  const resultSource = readFileSync(new URL('./ResultItemDetail.vue', import.meta.url), 'utf8')
  assert.match(source, /\.review-name[\s\S]*?font-size:\s*15px/)
  assert.match(source, /\.review-item[\s\S]*?\.el-descriptions__cell[\s\S]*?line-height:\s*20px/)
  assert.match(resultSource, /\.result-item__title\s*\{\s*font-size:\s*15px/)
  assert.match(resultSource, /\.el-descriptions__cell[\s\S]*?line-height:\s*20px/)
  assert.match(source, /size="small"/)
  assert.doesNotMatch(source, /\.el-descriptions__label\s*\{[^}]*font-size:/)
  assert.doesNotMatch(source, /\.el-descriptions__content\s*\{[^}]*font-size:/)
})
