import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ResultForm.vue', import.meta.url), 'utf8')

test('项目周期范围选择器位于结果信息中', () => {
  const resultSection = source.match(/<section class="result-section">[\s\S]*?<\/section>/)?.[0]
  assert.ok(resultSection)
  assert.match(resultSection, /<ElDatePicker[\s\S]*?type="daterange"/)
  assert.match(resultSection, /项目周期/)
  assert.doesNotMatch(source, /<h3>项目周期<\/h3>/)
  assert.doesNotMatch(source, /type="date"/)
})

test('项目周期范围仍分别回填和提交开始、结束时间', () => {
  assert.match(source, /projectStartTime: or\?\.projectStartTime \|\| ''/)
  assert.match(source, /projectEndTime: or\?\.projectEndTime \|\| ''/)
  assert.match(source, /projectStartTime: form\.projectStartTime \|\| ''/)
  assert.match(source, /projectEndTime: form\.projectEndTime \|\| ''/)
})

test('registration and edit use the same result fields without amount fields', () => {
  assert.doesNotMatch(source, /\u4e2d\u6807\u91d1\u989d（\u4e07\u5143）/)
  assert.doesNotMatch(source, /\u5b9e\u9645\u4e2d\u6807\u91d1\u989d（\u4e07\u5143）/)
  assert.doesNotMatch(source, /form\.winAmount/)
  assert.doesNotMatch(source, /form\.actualWinAmount/)
  assert.doesNotMatch(source, /winAmount: or\?\./)
  assert.doesNotMatch(source, /actualWinAmount: or\?\./)
})
