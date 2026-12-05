import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PROJECT_TYPE_OPTIONS } from './constants'

test('招投标项目下拉包含支撑型、自营型和紧密型的全部业务类型', () => {
  assert.deepEqual(PROJECT_TYPE_OPTIONS, [
    '服务外包（支撑型）',
    '服务外包（全风险）',
    '服务外包（灵活用工）',
    '服务外包（岗位外包）',
    '服务外包（业务外包）',
    '派遣服务（人事派遣）',
    '现代服务（人事服务）',
    '进销类业务',
    '业务分包（划小模式）',
    '业务分包（分包模式）',
    '硬转服（结算）'
  ])
})

test('招投标项目新增默认留空，编辑时回显已保存的项目类型', () => {
  const form = readFileSync(new URL('./components/BiddingInfoEdit.vue', import.meta.url), 'utf8')

  assert.match(form, /projectType: PROJECT_TYPE_OPTIONS/)
  assert.match(form, /projectType: '',/)
  assert.match(form, /projectType: d\.projectType \?\? '',/)
})
