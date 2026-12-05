import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSortPayload,
  columnProps,
  diffColumns,
  findForeignColumns,
  findGoneColumns,
  hasColumnChanges,
  matchServerIds
} from './columnDraft'

/** 构造一列（只填比对用到的字段） */
function col(id: number, dictCode: string, extra: Record<string, unknown> = {}) {
  return { id, dictCode, dictName: dictCode, nodeType: 'column', ...extra } as any
}

test('草稿与快照一致时没有改动；缺省值与默认值视为相同', () => {
  const original = [col(1, 'name'), col(2, 'amount', { columnAlign: 'center', visible: 1 })]
  const draft = [col(1, 'name', { columnLabel: '', columnFormat: 'text' }), col(2, 'amount')]
  const diff = diffColumns(original, draft)
  assert.equal(hasColumnChanges(diff), false)
  assert.deepEqual(columnProps({}), {
    columnLabel: '',
    columnWidth: null,
    columnAlign: 'center',
    columnFormat: 'text',
    visible: 1
  })
})

test('删除、新增、改属性、排序分别识别，改属性只带变化的字段', () => {
  const original = [col(1, 'name'), col(2, 'amount'), col(3, 'status')]
  const draft = [
    col(3, 'status'),
    col(1, 'name', { columnLabel: '客户名称', visible: 0 }),
    col(-1, 'owner')
  ]
  const diff = diffColumns(original, draft)
  assert.deepEqual(diff.removed, [2])
  assert.deepEqual(
    diff.added.map((c) => c.dictCode),
    ['owner']
  )
  assert.deepEqual(diff.updated, [{ id: 1, columnLabel: '客户名称', visible: 0 }])
  assert.equal(diff.orderChanged, true)
  assert.equal(hasColumnChanges(diff), true)
})

test('只删除列不算顺序变化；只调整顺序算改动', () => {
  const original = [col(1, 'name'), col(2, 'amount'), col(3, 'status')]
  const removedOnly = diffColumns(original, [col(1, 'name'), col(3, 'status')])
  assert.equal(removedOnly.orderChanged, false)
  assert.deepEqual(removedOnly.removed, [2])

  const sortedOnly = diffColumns(original, [col(2, 'amount'), col(1, 'name'), col(3, 'status')])
  assert.equal(sortedOnly.orderChanged, true)
  assert.equal(hasColumnChanges(sortedOnly), true)
})

test('删掉又拖回来：删除失败时临时列不认领旧列，重试仍是「删除 + 新增」', () => {
  const original = [col(5, 'A'), col(6, 'B')]
  const draft = [col(-1, 'A'), col(6, 'B')]
  const knownIds = new Set(original.map((c) => c.id))
  // 删除 5 失败：服务端仍是旧列，临时列 -1 不应被认成 5
  const mapping = matchServerIds(draft, original, knownIds)
  assert.equal(mapping.size, 0)
  const retry = diffColumns(original, draft)
  assert.deepEqual(retry.removed, [5])
  assert.deepEqual(
    retry.added.map((c) => c.id),
    [-1]
  )
  // 正常成功路径：先删 5 再新增出 9，临时列认领 9
  const ok = matchServerIds(draft, [col(6, 'B'), col(9, 'A')], knownIds)
  assert.equal(ok.get(-1), 9)
})

test('新增成功、排序失败后重试：临时列换成真实 id，只剩排序差异，不重复新增', () => {
  const original = [col(1, 'name'), col(2, 'amount')]
  const draft = [col(-1, 'status'), col(1, 'name'), col(2, 'amount')]
  const knownIds = new Set(original.map((c) => c.id))
  // 新增已落库（id=7，排在末尾），排序请求失败
  const server = [col(1, 'name'), col(2, 'amount'), col(7, 'status')]
  const mapping = matchServerIds(draft, server, knownIds)
  assert.equal(mapping.get(-1), 7)
  const adopted = draft.map((c) => (mapping.has(c.id) ? { ...c, id: mapping.get(c.id) } : c))
  const retry = diffColumns(server, adopted)
  assert.equal(retry.added.length, 0)
  assert.equal(retry.removed.length, 0)
  assert.equal(retry.updated.length, 0)
  assert.equal(retry.orderChanged, true)
})

test('服务端有同编码的旧重复列：临时列只认领本次新增出来的列', () => {
  const original = [col(3, 'A'), col(4, 'B')]
  const knownIds = new Set(original.map((c) => c.id))
  const server = [col(3, 'A'), col(4, 'B'), col(8, 'A')]
  const mapping = matchServerIds([col(-1, 'A'), col(4, 'B')], server, knownIds)
  assert.equal(mapping.get(-1), 8)
  // 已落库列（正 id）不参与认领
  assert.equal(matchServerIds([col(3, 'A')], server, knownIds).size, 0)
})

test('排序：他人同时新增的列排到末尾一起编号，orderNum 连续不重复', () => {
  const draft = [col(2, 'amount'), col(1, 'name')]
  const server = [col(1, 'name'), col(9, 'other'), col(2, 'amount')]
  const { items, extraIds } = buildSortPayload(draft, server)
  assert.deepEqual(extraIds, [9])
  assert.deepEqual(items, [
    { id: 2, orderNum: 1 },
    { id: 1, orderNum: 2 },
    { id: 9, orderNum: 3 }
  ])
  // 没有他人新增的列：只按草稿顺序编号
  const plain = buildSortPayload(draft, [col(1, 'name'), col(2, 'amount')])
  assert.deepEqual(plain.extraIds, [])
  assert.equal(plain.items.length, 2)
})

test('刷新快照：他人同时新增的列并进草稿，不会在下次保存时被当成删除', () => {
  // 旧快照 1、2、5；用户删了 5（删除失败，服务端仍在），新增的 status 已落库为 7 且已认领
  const prevOriginal = [col(1, 'name'), col(2, 'amount'), col(5, 'old')]
  const draft = [col(1, 'name'), col(2, 'amount'), col(7, 'status')]
  // 服务端：他人新增了 9
  const server = [
    col(1, 'name'),
    col(2, 'amount'),
    col(5, 'old'),
    col(7, 'status'),
    col(9, 'other')
  ]
  const foreign = findForeignColumns(prevOriginal, server, draft)
  assert.deepEqual(
    foreign.map((c) => c.id),
    [9]
  )
  // 并进草稿后再比对：只删用户删掉的 5，他人的 9 保留
  const retry = diffColumns(server, [...draft, ...foreign])
  assert.deepEqual(retry.removed, [5])
  assert.equal(retry.added.length, 0)
  // 没有他人新增的列时为空
  assert.equal(findForeignColumns(prevOriginal, server.slice(0, 4), draft).length, 0)
})

test('刷新快照：必须先认领再找外来列，否则本次新增成功的列会被误判成他人新增', () => {
  const prevOriginal = [col(1, 'name')]
  const knownIds = new Set(prevOriginal.map((c) => c.id))
  const draft = [col(1, 'name'), col(-1, 'status')]
  const server = [col(1, 'name'), col(7, 'status')]
  // 顺序反了：7 被误判为外来列
  assert.deepEqual(
    findForeignColumns(prevOriginal, server, draft).map((c) => c.id),
    [7]
  )
  // 正确顺序：先认领，-1 换成 7，再找外来列为空
  const mapping = matchServerIds(draft, server, knownIds)
  const adopted = draft.map((c) => (mapping.has(c.id) ? { ...c, id: mapping.get(c.id) } : c))
  assert.equal(findForeignColumns(prevOriginal, server, adopted).length, 0)
})

test('他人同时删掉的列：从草稿剔除，排序请求也不带不存在的 id', () => {
  const prevOriginal = [col(1, 'name'), col(5, 'old')]
  const draft = [col(5, 'old', { columnLabel: '改过' }), col(1, 'name'), col(-1, 'new')]
  const server = [col(1, 'name')]
  // 只剔除已落库、旧快照有、服务端没有的列；临时列不算
  assert.deepEqual(
    findGoneColumns(prevOriginal, server, draft).map((c) => c.id),
    [5]
  )
  const { items } = buildSortPayload([col(5, 'old'), col(1, 'name')], server)
  assert.deepEqual(items, [{ id: 1, orderNum: 1 }])
})
