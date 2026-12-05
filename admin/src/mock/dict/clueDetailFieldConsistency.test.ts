import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { mockFieldPlacements } from './fieldPlacements'

test('线索详情的业务字段顺序与录入编辑字段一致', async () => {
  const source = await readFile(new URL('./fieldPlacements.ts', import.meta.url), 'utf8')
  const detail = source.slice(source.indexOf('// 线索详情（单列'))
  const order = ['regionPath', 'contactName', 'contactPhone', 'contactAddress', 'detail']
  const positions = order.map((code) => detail.indexOf(`'${code}'`))

  assert.ok(positions.every((position) => position >= 0))
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions
  )
})

test('线索详情包含主列表展示的只读字段', () => {
  const mainListCodes = mockFieldPlacements
    .filter(
      (field) =>
        field.menu === 'clue' && field.subPage === 'clue_list' && field.subModule === 'list_column'
    )
    .map((field) => field.dictCode)
  const detailCodes = new Set(
    mockFieldPlacements
      .filter(
        (field) =>
          field.menu === 'clue' &&
          field.subPage === 'clue_list' &&
          field.subModule === 'clue_detail'
      )
      .map((field) => field.dictCode)
  )

  // 详情用 customerId 显示档案名，列表对应字段名为 customerUnitName。
  const missing = mainListCodes.filter(
    (code) => code !== 'customerUnitName' && !detailCodes.has(code)
  )
  assert.deepEqual(missing, [])
})
