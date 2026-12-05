import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildRegionAssignmentExportRows,
  mergeRegionAssignment,
  resolveRegionAssignmentRow
} from './regionAssignmentExcel'

const users = [
  { id: 3, name: '李四', username: 'lisi1', code: 'GH-003', status: 1 },
  { id: 4, name: '李四', username: 'lisi2', code: 'GH-004', status: 1 },
  { id: 5, name: '王五', username: 'wangwu', code: 'GH-005', status: 1 }
]

test('导出的多地域和同名人员可以按原顺序导入', () => {
  const rows = [{ regionPaths: [['广东省', '广州市'], ['上海市']], userIds: [4, 5, 3] }]
  const [exported] = buildRegionAssignmentExportRows(rows, users)
  assert.equal(exported.regions, '广东省 / 广州市、上海市')
  assert.equal(exported.assignees, '李四（lisi2）、王五、李四（lisi1）')
  assert.equal(exported.employeeCodes, 'GH-004、GH-005、GH-003')
  assert.deepEqual(
    resolveRegionAssignmentRow(exported.regions, exported.assignees, users, exported.employeeCodes),
    rows[0]
  )
})

test('拒绝省市重叠、无效地域和无法唯一匹配的人员', () => {
  assert.throws(() => resolveRegionAssignmentRow('广东省，广东省／广州市', '王五', users), /重叠/)
  assert.throws(() => resolveRegionAssignmentRow('江苏省/广州市', '王五', users), /无效地域/)
  assert.throws(() => resolveRegionAssignmentRow('江苏省', '李四', users), /同名/)
  assert.throws(() => resolveRegionAssignmentRow('江苏省', '王五、王五', users), /重复/)
})

test('包含分隔符的人员姓名以 ID 导出并可回导', () => {
  const source = [{ regionPaths: [['上海市']], userIds: [8] }]
  const options = [...users, { id: 8, name: '陈、小明', username: 'chen', code: '', status: 1 }]
  const [exported] = buildRegionAssignmentExportRows(source, options)
  assert.equal(exported.assignees, '用户 ID 8')
  assert.deepEqual(
    resolveRegionAssignmentRow(exported.regions, exported.assignees, options),
    source[0]
  )
})

test('工号可以回导与其他人员姓名加账号相撞的记录', () => {
  const options = [
    ...users,
    { id: 8, name: '王五（wangwu）', username: 'other', code: 'GH-008', status: 1 }
  ]
  const source = { regionPaths: [['上海市']], userIds: [8] }
  const [row] = buildRegionAssignmentExportRows([source], options)
  assert.equal(row.employeeCodes, 'GH-008')
  assert.deepEqual(
    resolveRegionAssignmentRow(row.regions, row.assignees, options, row.employeeCodes),
    source
  )
  assert.throws(
    () => resolveRegionAssignmentRow(row.regions, row.assignees, options, 'GH-999'),
    /工号/
  )
})

test('新的工号列和旧版姓名列都拒绝停用人员', () => {
  const options = users.map((user) => (user.id === 5 ? { ...user, status: 0 } : user))
  assert.throws(() => resolveRegionAssignmentRow('上海市', '', options, 'GH-005'), /停用/)
  assert.throws(() => resolveRegionAssignmentRow('上海市', '王五', options), /停用/)
})

test('更新完全匹配的地域组，保留其他组并追加新组', () => {
  const existing = [
    { regionPaths: [['江苏省'], ['上海市']], userIds: [3] },
    { regionPaths: [['北京市']], userIds: [5] }
  ]
  const updated = { regionPaths: [['上海市'], ['江苏省']], userIds: [5, 4] }
  const added = { regionPaths: [['广东省', '广州市']], userIds: [4] }
  assert.deepEqual(mergeRegionAssignment(existing, updated), [updated, existing[1]])
  assert.deepEqual(mergeRegionAssignment(existing, added), [...existing, added])
  assert.throws(
    () => mergeRegionAssignment(existing, { ...added, regionPaths: [['江苏省']] }),
    /重叠/
  )
  assert.throws(
    () => mergeRegionAssignment(existing, { ...added, regionPaths: [['江苏省', '南京市']] }),
    /重叠/
  )
})
