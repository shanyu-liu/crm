import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mockDictDefinitions, updateDictDefinitionMock } from '../dictionary'
import { mockFieldPlacements } from './fieldPlacements'
import { isOwnLocation, placementsUsing } from './definitionLocationGuard'

// 注意：finally 只还原 required 与临时编排。updateDictDefinitionMock 会整体替换定义对象，
// 并写入 updateTime、追加审计日志，这些副作用不还原（仅影响本测试进程的内存数据）。
// 以后在本文件里对审计日志条数或 updateTime 断言前，需先自行快照或隔离

/** 是否为落在定义所属位置上的字段节点编排（同步对象） */
function isOwnField(p: Record<string, any>, def: Record<string, any>) {
  return (p.nodeType || 'field') === 'field' && isOwnLocation(p, def)
}

// 取一个在所属位置有字段编排的定义作为样本（真实种子数据，避免合成数据与解析规则脱节）
function pickSample() {
  const def = mockDictDefinitions.find((d) =>
    placementsUsing(d, mockDictDefinitions).some((p) => isOwnField(p, d))
  )
  assert.ok(def, '种子数据中应存在已在所属位置编排的字段定义')
  const own = placementsUsing(def, mockDictDefinitions).filter((p) => isOwnField(p, def))
  return { def, own }
}

test('定义改是否必填后同步到所属位置的字段编排', () => {
  const { def, own } = pickSample()
  const originals = own.map((p) => p.required)
  const cur = Number(def.required ?? 0)
  const next = cur === 1 ? 0 : 1
  try {
    // 先把编排对齐成定义当前值：种子里样本编排可能已等于 next，不对齐则断言形同虚设
    own.forEach((p) => {
      p.required = cur
    })
    updateDictDefinitionMock(def.id, { required: next })
    own.forEach((p) => assert.equal(p.required, next))
  } finally {
    // 还原定义会再次触发同步，之后按原值直接写回编排，保持种子原状
    updateDictDefinitionMock(def.id, { required: cur })
    own.forEach((p, i) => {
      p.required = originals[i]
    })
  }
})

test('定义必填值未变化时不覆盖编排里按位置单独调整的必填', () => {
  const { def, own } = pickSample()
  const target = own[0]
  const original = target.required
  const opposite = Number(def.required ?? 0) === 1 ? 0 : 1
  try {
    // 编排单独调成与定义相反的值
    target.required = opposite
    updateDictDefinitionMock(def.id, { required: def.required, remark: def.remark })
    assert.equal(target.required, opposite)
  } finally {
    target.required = original
  }
})

test('所属位置上的列表列等非字段节点编排不随定义同步', () => {
  const { def, own } = pickSample()
  const ownOriginals = own.map((p) => p.required)
  const cur = Number(def.required ?? 0)
  const next = cur === 1 ? 0 : 1
  // 临时放一条所属位置上的同编码列表列编排，保证被检查集合非空
  const column = {
    id: -9002,
    dictCode: def.dictCode,
    menu: def.menu,
    subPage: def.subPage,
    subModule: def.subModule,
    nodeType: 'column',
    required: cur
  }
  mockFieldPlacements.push(column)
  try {
    // 只取解析到本定义、但不属于同步对象的编排，避免混入别的定义的同编码编排
    const untouched = placementsUsing(def, mockDictDefinitions).filter((p) => !isOwnField(p, def))
    assert.ok(untouched.includes(column), '临时列表列编排应解析到本定义')
    const snapshot = untouched.map((p) => p.required)
    updateDictDefinitionMock(def.id, { required: next })
    untouched.forEach((p, i) => assert.equal(p.required, snapshot[i]))
  } finally {
    // 还原定义会再次同步所属位置编排，之后按原值写回，保持种子原状
    updateDictDefinitionMock(def.id, { required: cur })
    own.forEach((p, i) => {
      p.required = ownOriginals[i]
    })
    mockFieldPlacements.splice(mockFieldPlacements.indexOf(column), 1)
  }
})

test('其他位置降级借用本定义的字段编排不随定义同步', () => {
  // 降级解析取首个同编码定义，故样本须是同编码里的第一条，借用编排才会解析到它
  const def = mockDictDefinitions.find(
    (d) => d.dictCode && mockDictDefinitions.find((x) => x.dictCode === d.dictCode) === d
  )
  assert.ok(def, '种子数据中应存在可被降级借用的字段定义')
  const cur = Number(def.required ?? 0)
  const next = cur === 1 ? 0 : 1
  // 临时放一条同编码、落在无同编码定义位置上的字段编排，模拟其他位置借用
  const borrowed = {
    id: -9001,
    dictCode: def.dictCode,
    menu: '__borrow_menu__',
    subPage: '__borrow_page__',
    subModule: '__borrow_module__',
    nodeType: 'field',
    required: cur
  }
  mockFieldPlacements.push(borrowed)
  const own = placementsUsing(def, mockDictDefinitions).filter((p) => isOwnField(p, def))
  const ownOriginals = own.map((p) => p.required)
  try {
    // 先确认借用编排确实解析到本定义，否则断言形同虚设
    assert.ok(placementsUsing(def, mockDictDefinitions).includes(borrowed))
    updateDictDefinitionMock(def.id, { required: next })
    assert.equal(borrowed.required, cur)
  } finally {
    updateDictDefinitionMock(def.id, { required: cur })
    own.forEach((p, i) => {
      p.required = ownOriginals[i]
    })
    mockFieldPlacements.splice(mockFieldPlacements.indexOf(borrowed), 1)
  }
})
