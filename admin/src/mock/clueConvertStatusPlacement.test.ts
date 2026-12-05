import assert from 'node:assert/strict'
import test from 'node:test'

import { mockFieldPlacements } from './dict/fieldPlacements'
import { excludedCodesFor, toPlacementKey } from '../config/fieldPool'

test('线索分配列表的转化状态使用派生状态字段', () => {
  const placement = mockFieldPlacements.find(
    (item) =>
      item.menu === 'clue' &&
      item.subPage === 'clue_pending' &&
      item.subModule === 'list_column' &&
      item.columnLabel === '转化状态'
  )

  assert.ok(placement, '线索分配列表应配置转化状态列')
  assert.equal(placement.dictCode, 'convertStatus')
})

test('主线索列表不提供分配状态和爬虫审核状态候选列，专用列表保持各自状态列', () => {
  const clueListKey = toPlacementKey('clue', 'clue_list', 'list_column')
  const cluePendingKey = toPlacementKey('clue', 'clue_pending', 'list_column')
  const clueCrawlerAuditKey = toPlacementKey('clue', 'clue_crawler_audit', 'list_column')

  const mainListExcluded = excludedCodesFor(clueListKey)
  assert.ok(mainListExcluded.has('assignStatus'))
  assert.ok(mainListExcluded.has('auditStatus'))

  const pendingExcluded = excludedCodesFor(cluePendingKey)
  assert.ok(!pendingExcluded.has('assignStatus'))
  const crawlerAuditExcluded = excludedCodesFor(clueCrawlerAuditKey)
  assert.ok(!crawlerAuditExcluded.has('auditStatus'))

  const mainListCodes = mockFieldPlacements
    .filter(
      (item) =>
        item.menu === 'clue' && item.subPage === 'clue_list' && item.subModule === 'list_column'
    )
    .map((item) => item.dictCode)
  assert.ok(!mainListCodes.includes('assignStatus'))
  assert.ok(!mainListCodes.includes('auditStatus'))
})

test('所有线索列表均配置联系人字段列，主列表默认展示', () => {
  const contactCodes = ['contactName', 'contactPhone', 'contactAddress']
  const listPages = ['clue_list', 'clue_pending', 'clue_sea', 'clue_crawler_audit']

  for (const subPage of listPages) {
    const columns = mockFieldPlacements.filter(
      (item) => item.menu === 'clue' && item.subPage === subPage && item.subModule === 'list_column'
    )
    for (const code of contactCodes) {
      assert.ok(
        columns.some((item) => item.dictCode === code),
        `${subPage} 应配置 ${code} 列`
      )
    }
  }
})

test('线索编辑表单与详情编排均包含三个非必填联系人字段', () => {
  const basic = mockFieldPlacements.filter(
    (item) =>
      item.menu === 'clue' && item.subPage === 'clue_list' && item.subModule === 'clue_basic'
  )
  const detail = mockFieldPlacements.filter(
    (item) =>
      item.menu === 'clue' && item.subPage === 'clue_list' && item.subModule === 'clue_detail'
  )
  for (const code of ['contactName', 'contactPhone', 'contactAddress']) {
    assert.equal(basic.find((item) => item.dictCode === code)?.required, 0)
    assert.ok(detail.some((item) => item.dictCode === code))
  }
})
