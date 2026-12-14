import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMarketOwnerOptions,
  createPersonLookup,
  dedupeMarketOwnerRefs,
  formatMarketOwnerLabels,
  fromMarketOwnerValues,
  getDeliveryOwnerIds,
  getMarketOwnerRefs,
  resolveDeliveryOwners,
  resolveMarketOwnerId,
  splitBiddingOwnerNames,
  toMarketOwnerValues
} from './biddingOwners.ts'

// 人员档案：两位「张三」重名（其中 12 已停用），李四、王五唯一
const archive = () =>
  createPersonLookup([
    { id: 11, name: '张三', code: 'GH-202401-0011-3' },
    { id: 12, name: '张三', code: 'GH-202401-0012-5' },
    { id: 13, name: '李四', code: 'GH-202401-0013-7' },
    { id: 14, name: '王五', code: 'GH-202401-0014-9' }
  ])

test('市场负责人名单兼容单人记录，并按保存顺序回显', () => {
  assert.deepEqual(splitBiddingOwnerNames('赵六'), ['赵六'])
  assert.deepEqual(splitBiddingOwnerNames('赵六、钱七'), ['赵六', '钱七'])
  assert.deepEqual(splitBiddingOwnerNames(''), [])
})

test('交付负责人读取旧项目的单人 ID，并尊重显式清空的多人名单', () => {
  assert.deepEqual(getDeliveryOwnerIds({ deliveryOwnerId: 6 }), [6])
  assert.deepEqual(getDeliveryOwnerIds({ deliveryOwnerId: 6, deliveryOwnerIds: [] }), [])
})

test('交付负责人保存全部 ID 和姓名，并兼容旧的首位负责人 ID', () => {
  const names = new Map([
    [6, '赵六'],
    [7, '钱七']
  ])
  const findName = (id) => names.get(id) || ''
  assert.deepEqual(resolveDeliveryOwners({ deliveryOwnerIds: [7, 6, 7] }, findName), {
    deliveryOwnerIds: [7, 6],
    deliveryOwnerId: 7,
    deliveryOwnerName: '钱七、赵六'
  })
  assert.deepEqual(resolveDeliveryOwners({ deliveryOwnerIds: [] }, findName), {
    deliveryOwnerIds: [],
    deliveryOwnerId: null,
    deliveryOwnerName: ''
  })
  assert.throws(() => resolveDeliveryOwners({ deliveryOwnerIds: [6, 99] }, findName), /不存在/)
})

test('市场负责人展示：同名人员附工号，唯一姓名只显示姓名，无编号历史项照原文', () => {
  const refs = [
    { id: 11, name: '张三' },
    { id: 13, name: '李四' },
    { id: null, name: '赵六' }
  ]
  assert.deepEqual(formatMarketOwnerLabels(refs, archive()), [
    '张三（GH-202401-0011-3）',
    '李四',
    '赵六'
  ])
})

test('历史姓名串仅姓名唯一时回填编号，重名或查无此人保留原文，并保留填写顺序', () => {
  assert.deepEqual(getMarketOwnerRefs({ marketOwner: '李四、张三、查无此人' }, archive()), [
    { id: 13, name: '李四' },
    { id: null, name: '张三' },
    { id: null, name: '查无此人' }
  ])
  // 已按编号保存的直接使用，不再按姓名回填
  const saved = [{ id: 12, name: '张三' }]
  assert.deepEqual(
    getMarketOwnerRefs({ marketOwners: saved, marketOwner: '李四' }, archive()),
    saved
  )
})

test('市场负责人条目去掉空项与重复项，保留填写顺序', () => {
  assert.deepEqual(
    dedupeMarketOwnerRefs([
      { id: 13, name: '李四' },
      { id: 13, name: '' },
      { id: null, name: '' },
      { id: null, name: '赵六' },
      { id: null, name: '赵六' }
    ]),
    [
      { id: 13, name: '李四' },
      { id: null, name: '赵六' }
    ]
  )
})

test('认人：有编号按编号，无编号仅姓名唯一时认人，重名或查无此人跳过', () => {
  const { uniqueIdOf } = archive()
  assert.equal(resolveMarketOwnerId({ id: 12, name: '张三' }, uniqueIdOf), 12)
  assert.equal(resolveMarketOwnerId({ id: null, name: '李四' }, uniqueIdOf), 13)
  assert.equal(resolveMarketOwnerId({ id: null, name: '张三' }, uniqueIdOf), null)
  assert.equal(resolveMarketOwnerId({ id: null, name: '查无此人' }, uniqueIdOf), null)
})

test('下拉值与提交条目互转：编号提交时姓名留空，由服务端按编号取档案', () => {
  assert.deepEqual(
    toMarketOwnerValues([
      { id: 12, name: '张三' },
      { id: null, name: '赵六' }
    ]),
    [12, '赵六']
  )
  assert.deepEqual(fromMarketOwnerValues([12, '赵六']), [
    { id: 12, name: '' },
    { id: null, name: '赵六' }
  ])
})

test('市场负责人下拉：启用人员同名附工号，另补当前仍选中的停用人员与历史原文', () => {
  const active = [
    { id: 11, name: '张三', code: 'GH-202401-0011-3' },
    { id: 13, name: '李四', code: 'GH-202401-0013-7' }
  ]
  const saved = [
    { id: 12, name: '张三' },
    { id: null, name: '赵六' },
    { id: null, name: '已移除' }
  ]
  assert.deepEqual(buildMarketOwnerOptions(active, archive(), saved, [12, '赵六', 13]), [
    { value: 11, label: '张三（GH-202401-0011-3）' },
    { value: 13, label: '李四' },
    { value: 12, label: '张三（GH-202401-0012-5）' },
    { value: '赵六', label: '赵六' }
  ])
})
