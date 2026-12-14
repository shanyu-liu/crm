import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { DictFieldGroup } from '../../api/dictionaryField'
import { mockDictDefinitions, updateDictDefinitionMock } from '../dictionary'
import { mockFieldPlacements } from './fieldPlacements'
import {
  buildDictFieldGroups,
  getDictFieldGroupListMock,
  getDictFieldTreeMock
} from './fieldGroups'

const groups: DictFieldGroup[] = buildDictFieldGroups(mockDictDefinitions, mockFieldPlacements, [])
const customers = groups.find((g) => g.primaryId === 103)

test('客户名称、合同编号和合同名称分别跨编码与位置归为一条字段', () => {
  assert.deepEqual(
    customers?.positions.map((p) => p.definitionId).sort((a, b) => a - b),
    [
      103, 118, 122, 321, 382, 992, 1124, 1156, 84005, 84053, 84218, 84253, 84267, 84291, 84402,
      84420, 84438, 84452, 84473, 84589
    ]
  )
  assert.equal(groups.filter((g) => g.dictName === '客户名称').length, 1)
  assert.equal(groups.filter((g) => g.dictName === '合同编号').length, 1)
  assert.equal(groups.filter((g) => g.dictName === '合同名称').length, 1)
})

test('各业务对象的状态和备注保留自己的定义', () => {
  assert.deepEqual(
    groups
      .find((g) => g.primaryId === 141)
      ?.positions.map((p) => p.definitionId)
      .sort(),
    [141, 150]
  )
  assert.equal(groups.find((g) => g.primaryId === 906)?.positions.length, 1)
  // 用户表单与用户列表的状态同属 org_user 页、同码同名，聚合为一条；不并入部门等其它对象的状态
  assert.deepEqual(
    groups
      .find((g) => g.primaryId === 927)
      ?.positions.map((p) => p.definitionId)
      .sort(),
    [84349, 927].sort()
  )
  assert.equal(groups.filter((g) => g.dictName === '备注').length > 1, true)
})

test('行业线跨页合并但不含费用的只读行，交付类别合并合同与经营单元', () => {
  const definitionIdsOf = (primaryId: number) =>
    groups
      .find((g) => g.primaryId === primaryId)
      ?.positions.map((p) => p.definitionId)
      .sort((a, b) => a - b)
  assert.deepEqual(definitionIdsOf(108), [108, 129, 330, 1129, 84019, 84035, 84254, 84273])
  assert.deepEqual(definitionIdsOf(2204), [2204])
  assert.deepEqual(definitionIdsOf(1163), [1163, 1239, 84309, 84461, 84508])
})

// 回归：字典页编辑分组时只按单条定义 id 写回，不能把主定义的改动同步到组内其它位置，类型也不可改
test('编辑交付类别主定义 1163 只改自身，组内其它位置定义不变且类型不可改', () => {
  const siblingIds = [1239, 84309, 84461, 84508]
  const findDef = (id: number) => mockDictDefinitions.find((d) => d.id === id)
  const primaryIndex = mockDictDefinitions.findIndex((d) => d.id === 1163)
  const primaryBefore = { ...mockDictDefinitions[primaryIndex] }
  const siblingsBefore = siblingIds.map((id) => structuredClone(findDef(id)))
  try {
    updateDictDefinitionMock(1163, {
      id: 1163,
      fieldType: 'text',
      placeholder: '回归用例改写的提示语',
      remark: '回归用例改写的备注'
    })
    const primaryAfter = findDef(1163)
    assert.equal(primaryAfter?.fieldType, 'select')
    assert.equal(primaryAfter?.placeholder, '回归用例改写的提示语')
    assert.deepEqual(
      siblingIds.map((id) => findDef(id)),
      siblingsBefore
    )
    const rebuilt: DictFieldGroup[] = buildDictFieldGroups(
      mockDictDefinitions,
      mockFieldPlacements,
      []
    )
    assert.deepEqual(
      rebuilt
        .find((g) => g.primaryId === 1163)
        ?.positions.map((p) => p.definitionId)
        .sort((a, b) => a - b),
      [1163, ...siblingIds]
    )
  } finally {
    // 还原主定义，避免污染同进程内的其它用例（测试以 --test-isolation=none 运行）
    mockDictDefinitions[primaryIndex] = primaryBefore
  }
})

test('全量导航和列表字段身份一致，且保留每条位置定义', () => {
  const nodes = getDictFieldTreeMock(mockDictDefinitions, mockFieldPlacements)
  assert.deepEqual(new Set(nodes.map((n) => n.groupKey)), new Set(groups.map((g) => g.groupKey)))
  assert.deepEqual(
    groups.flatMap((g) => g.positions.map((p) => p.definitionId)).sort(),
    mockDictDefinitions.map((d) => d.id).sort()
  )
})

test('使用范围按位置绑定数计，未编排的定义不计入，导航与摘要同口径', () => {
  for (const g of groups) {
    assert.equal(g.placementCount, g.positions.filter((p) => p.placementId !== null).length)
  }
  const nodes = getDictFieldTreeMock(mockDictDefinitions, mockFieldPlacements)
  const countByKey = new Map(nodes.map((n) => [n.groupKey, n.positionCount]))
  for (const g of groups) assert.equal(countByKey.get(g.groupKey), g.placementCount)
  const { summary } = getDictFieldGroupListMock(mockDictDefinitions, mockFieldPlacements, [], {
    pageSize: 100000
  })
  assert.equal(
    summary.positionCount,
    groups.reduce((s, g) => s + g.placementCount, 0)
  )
  assert.equal(summary.multiPositionCount, groups.filter((g) => g.placementCount > 1).length)
})

test('所属模块与跨模块提示只看已绑定位置，未编排字段回落到主定义模块', () => {
  const nodes = getDictFieldTreeMock(mockDictDefinitions, mockFieldPlacements)
  const menuCountByKey = new Map(nodes.map((n) => [n.groupKey, n.menuCount]))
  for (const g of groups) {
    const placed = g.positions.filter((p) => p.placementId !== null)
    const expected = placed.length
      ? [...new Map(placed.map((p) => [p.menu, p.menuName])).values()]
      : [g.menuName]
    assert.deepEqual([...g.menuNames].sort(), [...expected].sort())
    // 跨模块提示只列除基准模块外的其他已绑定模块，单模块字段不提示
    assert.equal(g.crossMenus.length, g.menuNames.length - 1)
    for (const name of g.crossMenus) assert.ok(g.menuNames.includes(name))
    assert.equal(menuCountByKey.get(g.groupKey), g.menuNames.length)
  }
})

test('字段与列绑定都能按编码和完整位置命中本位置定义，不存在孤儿绑定', () => {
  // 分组容器的编码只作显隐键（如 nonSoeGroup），本身没有字段定义，不参与比对
  const key = (x: { dictCode?: string; menu?: string; subPage?: string; subModule?: string }) =>
    `${x.dictCode ?? ''}|${x.menu ?? ''}|${x.subPage ?? ''}|${x.subModule ?? ''}`
  const defKeys = new Set(mockDictDefinitions.map(key))
  const orphans = mockFieldPlacements
    .filter((p) => p.dictCode && p.nodeType !== 'group' && !defKeys.has(key(p)))
    .map((p) => `${p.id}:${p.dictCode}@${p.menu}/${p.subPage}/${p.subModule}`)
  assert.deepEqual(orphans, [])
})

test('按位置与别名可找到统一字段，且只能由同一个位置命中位置条件', () => {
  const query = (menu: string) =>
    getDictFieldGroupListMock(mockDictDefinitions, mockFieldPlacements, [], {
      groupKey: customers?.groupKey,
      dictCode: 'customerId',
      menu,
      subPage: 'visit_record',
      subModule: 'visit_basic'
    })
  const { list, summary } = query('customer')
  assert.equal(summary.fieldCount, 1)
  assert.equal(list[0].positions.length, customers?.positions.length)
  assert.equal(query('contract').list.length, 0)
})
