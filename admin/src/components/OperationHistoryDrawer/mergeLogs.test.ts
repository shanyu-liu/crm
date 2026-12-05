import assert from 'node:assert/strict'
import test from 'node:test'
import { mergeSortLogs, parseLogTime } from './mergeLogs'
import type { AuditLog } from '@/api/auditLog'

/** 造一条最小日志：只有排序会读到的字段是真值 */
function log(id: number, entityType: string, createTime: string): AuditLog {
  return {
    id,
    entityType,
    entityId: 1,
    entityName: '测试',
    action: 'update',
    actionLabel: '编辑',
    operator: '超级管理员',
    changes: [],
    summary: '',
    createTime
  }
}

test('parseLogTime 两种 mock 时间格式都能解析', () => {
  assert.equal(parseLogTime('2026-08-01 08:00:00'), parseLogTime('2026/8/1 08:00:00'))
  assert.ok(Number.isNaN(parseLogTime('')))
})

test('跨格式时间按真实先后排序，而非字符串序', () => {
  // 字符串序会把 "2026/8/1"（"/" 码位大于 "-"）排到 "2026-12-01" 之后，与事实相反
  const sorted = mergeSortLogs([
    log(1, 'bidDocMaking', '2026-12-01 10:00:00'),
    log(2, 'bidDocReview', '2026/8/1 10:00:00')
  ])
  assert.deepEqual(
    sorted.map((l) => l.id),
    [1, 2]
  )
})

test('两条日志流按时间交错合并，不按实体分块', () => {
  const sorted = mergeSortLogs([
    log(10, 'bidDocMaking', '2026-07-02 10:00:00'),
    log(11, 'bidDocMaking', '2026-07-08 15:00:00'),
    log(20, 'bidDocReview', '2026-07-05 09:00:00'),
    log(21, 'bidDocReview', '2026-07-10 09:00:00')
  ])
  assert.deepEqual(
    sorted.map((l) => l.id),
    [21, 11, 20, 10]
  )
})

test('时间相同时回退比 id，基线负 id 落在末尾', () => {
  // 基线 id 为负、代表「创建」，同一时刻下必须排在运行时日志之后
  const sorted = mergeSortLogs([
    log(-1_000_000, 'bidDocMaking', '2026-07-02 10:00:00'),
    log(5, 'bidDocReview', '2026-07-02 10:00:00')
  ])
  assert.deepEqual(
    sorted.map((l) => l.id),
    [5, -1_000_000]
  )
})

test('时间解析不出时不吞记录，回退比 id', () => {
  const sorted = mergeSortLogs([
    log(1, 'bidDocMaking', ''),
    log(9, 'bidDocReview', 'not-a-date'),
    log(5, 'bidDocMaking', '2026-07-02 10:00:00')
  ])
  assert.equal(sorted.length, 3)
  // 有效时间与无效时间比较时走 id 回退，三条都还在
  assert.deepEqual(
    sorted.map((l) => l.id).sort((a, b) => a - b),
    [1, 5, 9]
  )
})

test('不改动入参数组', () => {
  const input = [
    log(1, 'bidDocMaking', '2026-07-02 10:00:00'),
    log(2, 'bidDocReview', '2026-07-10 10:00:00')
  ]
  const before = input.map((l) => l.id)
  mergeSortLogs(input)
  assert.deepEqual(
    input.map((l) => l.id),
    before
  )
})
