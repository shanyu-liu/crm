import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  copyAssignment,
  listInactiveAssignments,
  retainedUserIds,
  validateAssignment,
  validateAssignmentRowsUsers,
  validateAssignmentUsers
} from './regionAssignmentDraft'

test('抽屉副本保留人员顺序并与表格数据隔离', () => {
  const saved = { regionPaths: [['江苏省', '南京市']], userIds: [5, 3] }
  const draft = copyAssignment(saved)
  draft.regionPaths[0][1] = '苏州市'
  assert.deepEqual(draft.userIds, [5, 3])
  assert.deepEqual(saved.regionPaths, [['江苏省', '南京市']])
})

test('新增或编辑地域时拒绝缺项和省市重叠', () => {
  assert.match(validateAssignment({ regionPaths: [], userIds: [] }, []) ?? '', /请选择/)
  assert.match(
    validateAssignment({ regionPaths: [['广东省', '广州市']], userIds: [3] }, [['广东省']]) ?? '',
    /重叠/
  )
  assert.match(
    validateAssignment({ regionPaths: [['广东省'], ['广东省', '广州市']], userIds: [3] }, []) ?? '',
    /重叠/
  )
  assert.equal(
    validateAssignment({ regionPaths: [['广东省', '广州市']], userIds: [5, 3] }, [['江苏省']]),
    null
  )
})

test('保存校验拒绝停用或已删除的人员', () => {
  const users = [
    { id: 3, name: '李四', username: 'lisi', code: 'GH-003', status: 1 },
    { id: 4, name: '王五', username: 'wangwu', code: 'GH-004', status: 0 }
  ]
  assert.equal(validateAssignmentUsers([3], users), null)
  assert.match(validateAssignmentUsers([3, 4], users) ?? '', /王五.*停用/)
  assert.match(validateAssignmentUsers([9], users) ?? '', /ID 9.*不存在/)
})

const users = [
  { id: 3, name: '李四', username: 'lisi', code: 'GH-003', status: 1 },
  { id: 7, name: '周八', username: 'zhouba', code: 'GH-007', status: 0 }
]
const check = (
  row: { regionPaths: string[][]; userIds: number[] },
  saved: (typeof row)[],
  label = ''
) => validateAssignmentUsers(row.userIds, users, retainedUserIds(row, saved), label)

test('原有停用人员放行，新加入的停用人员拒绝，报错写明地域与人员', () => {
  const saved = [{ regionPaths: [['北京市']], userIds: [3, 7] }]
  // 同一地域组原有周八：放行
  assert.equal(check({ regionPaths: [['北京市']], userIds: [3, 7] }, saved, '北京市'), null)
  // 挪到别的地域组：视为新加入，拒绝
  assert.match(
    check({ regionPaths: [['甘肃省']], userIds: [7] }, saved, '甘肃省') ?? '',
    /甘肃省.*周八.*已停用.*新加入/
  )
})

test('按路径覆盖放行：缩小范围放行，扩大范围、分两次挪人、并组都拒绝', () => {
  const saved = [{ regionPaths: [['北京市']], userIds: [3, 7] }]
  // 省缩到市：原地域覆盖新地域，放行
  const narrowed = [{ regionPaths: [['江苏省']], userIds: [3, 7] }]
  assert.equal(check({ regionPaths: [['江苏省', '南京市']], userIds: [3, 7] }, narrowed), null)
  // 扩大范围：新加的天津市原本不归周八，拒绝
  assert.match(
    check({ regionPaths: [['北京市'], ['天津市']], userIds: [7, 3] }, saved) ?? '',
    /周八.*已停用/
  )
  // 分两次挪人：第一步扩大已被拒，就算绕过，第二步只剩甘肃省也拒绝
  assert.match(check({ regionPaths: [['甘肃省']], userIds: [3, 7] }, saved) ?? '', /周八/)
  // 并组：B 组的停用人员带不进 A 组的地域
  const two = [
    { regionPaths: [['北京市']], userIds: [3] },
    { regionPaths: [['天津市']], userIds: [7] }
  ]
  assert.match(check({ regionPaths: [['北京市'], ['天津市']], userIds: [3, 7] }, two) ?? '', /周八/)
  // 市扩到省：上级地域不被下级覆盖，拒绝
  const city = [{ regionPaths: [['江苏省', '南京市']], userIds: [7] }]
  assert.match(check({ regionPaths: [['江苏省']], userIds: [7] }, city) ?? '', /周八/)
})

test('导入提交逐组校验：已保存配置含原有停用人员时，导入无关行放行；原位覆盖放行；新加入拒绝', () => {
  const saved = [
    { regionPaths: [['北京市']], userIds: [3, 7] },
    { regionPaths: [['江苏省']], userIds: [3] }
  ]
  // 导入无关的甘肃省行：合并后整份 rows 仍含北京组的周八，应放行
  const withUnrelated = [...saved, { regionPaths: [['甘肃省']], userIds: [3] }]
  assert.equal(validateAssignmentRowsUsers(withUnrelated, users, saved), null)
  // 按相同地域原位覆盖北京组（周八仍在）：放行
  const overwrite = [{ regionPaths: [['北京市']], userIds: [7, 3] }, saved[1]]
  assert.equal(validateAssignmentRowsUsers(overwrite, users, saved), null)
  // 导入行把周八新加到江苏组：拒绝，报错写明地域
  const moved = [saved[0], { regionPaths: [['江苏省']], userIds: [3, 7] }]
  assert.match(validateAssignmentRowsUsers(moved, users, saved) ?? '', /江苏省.*周八.*已停用/)
})

test('分两次挪人：第一步扩大被拒后已保存状态不变，第二步基于原状态仍被拒', () => {
  const saved = [{ regionPaths: [['北京市']], userIds: [3, 7] }]
  // 第一步：扩大到天津市，被拒，已保存配置保持不变
  const step1 = [{ regionPaths: [['北京市'], ['天津市']], userIds: [3, 7] }]
  assert.match(validateAssignmentRowsUsers(step1, users, saved) ?? '', /周八/)
  // 第二步：去掉北京市只留天津市，仍按未变的已保存状态校验，拒绝
  const step2 = [{ regionPaths: [['天津市']], userIds: [3, 7] }]
  assert.match(validateAssignmentRowsUsers(step2, users, saved) ?? '', /天津市.*周八/)
})

test('原有但已删除的人员放行，新加入的不存在人员拒绝', () => {
  const saved = [{ regionPaths: [['北京市']], userIds: [3, 9] }]
  assert.equal(check({ regionPaths: [['北京市']], userIds: [3, 9] }, saved), null)
  assert.match(check({ regionPaths: [['甘肃省']], userIds: [9] }, saved) ?? '', /ID 9.*不存在/)
})

test('保存前汇总：逐个地域列出停用或已删除人员，并标出已无可用人员的组', () => {
  assert.deepEqual(
    listInactiveAssignments(
      [
        { regionPaths: [['北京市']], userIds: [3, 7] },
        { regionPaths: [['江苏省']], userIds: [3] },
        { regionPaths: [['江苏省', '南京市']], userIds: [7, 9] }
      ],
      users
    ),
    [
      { region: '北京市', names: ['周八'], noActive: false },
      { region: '江苏省 / 南京市', names: ['周八', '人员档案编号 9（已删除）'], noActive: true }
    ]
  )
})
