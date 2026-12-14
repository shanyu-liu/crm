// @ts-nocheck
/**
 * 客户关键人信息 Mock 数据
 * - 关键人与客户是一对多关系，按 customerId 归集
 * - 字段：id/customerId/name/category/department/title/phone/attitude
 *   /personality/hobby/birthday/creatorName/creatorDept/status/createTime/updateTime
 * - status：1 启用 / 0 停用
 * - 列表接口按 customerId 过滤后直接返回数组（子列表数据量小，不分页）
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditReadGuard, getDeletedAuditRecord, canReadAuditRecord } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { mockContracts } from './contract'
import { mockBusinessUnits, mockUnitDeliveryProjects } from './customerBusinessUnit.seed'
import { currentUser } from './currentUser'
// 只在函数体内调用，不在模块顶层求值
import { getPersonDepartmentNameMock } from './organization'
import { assertUniqueFields } from './dict/uniqueCheck'

/** 关键人表单位置（唯一性查重按该位置的字段配置） */
const KEY_PERSON_FORM_LOC = {
  menu: 'customer',
  subPage: 'customer_detail',
  subModule: 'key_person'
}
// 补全演示关键人时取客户档案列表；customer.ts 不反向 import 本模块，无循环依赖
import {
  getCustomerListMock,
  getCustomerDetailMock,
  registerCustomerDeleteCascade
} from './customer'
import {
  registerApprovalTarget,
  takeApprover,
  submitCreateApproval,
  withApprovalMeta,
  assertNoPendingApproval,
  seedCustomerApprovals
} from './customerApproval'

// 注册关键人审计字段中文名与状态枚举
registerEntityFields(
  'customerKeyPerson',
  {
    name: '姓名',
    category: '所属类别',
    department: '所在部门',
    title: '职务层级',
    phone: '联系电话',
    attitude: '认可度',
    personality: '性格类型',
    hobby: '个人爱好',
    birthday: '生日',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// ==================== 关键人数据 ====================
const mockKeyPersons = [
  {
    id: 1,
    customerId: 1,
    name: '张伟',
    category: '国企',
    department: '采购中心',
    title: '高层',
    phone: '13800138001',
    attitude: '支持',
    personality: '沉稳务实',
    hobby: '高尔夫、书法',
    birthday: '1972-05-18',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-03-01 10:10:00',
    updateTime: '2025-03-01 10:10:00'
  },
  {
    id: 2,
    customerId: 1,
    name: '李强',
    category: '国企',
    department: '信息化部',
    title: '中层',
    phone: '13800138002',
    attitude: '支持',
    personality: '开朗健谈',
    hobby: '足球',
    birthday: '1985-09-02',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-03-02 09:30:00',
    updateTime: '2025-03-02 09:30:00'
  },
  {
    id: 3,
    customerId: 3,
    name: '王芳',
    category: '国企',
    department: '规划发展部',
    title: '高层',
    phone: '13800138003',
    attitude: '不支持',
    personality: '严谨谨慎',
    hobby: '阅读',
    birthday: '1978-11-25',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-04-10 14:20:00',
    updateTime: '2025-04-10 14:20:00'
  },
  {
    id: 4,
    customerId: 6,
    name: '孙建国',
    category: '国企',
    department: '生产运营部',
    title: '中层',
    phone: '13800138006',
    attitude: '支持',
    personality: '雷厉风行',
    hobby: '钓鱼',
    birthday: '1980-03-14',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 0,
    createTime: '2025-02-12 10:40:00',
    updateTime: '2025-05-20 11:00:00'
  }
]

// 演示数据补全：关键人不足 2 位的客户补到 2 位（一高层一中层），所属类别取客户档案类别。
// 原种子只挂了 3 个客户，其余客户详情的关键人页签全空。补出的人员不挂交付项目，交付项目数为 0。
// customer.ts 不 import 本模块，模块顶层调它的列表函数不会撞 TDZ
{
  const SURNAMES = '刘陈杨黄赵吴周徐孙马朱胡郭何高'.split('')
  const GIVEN = ['建华', '志强', '秀英', '海波', '丽娟', '国栋', '晓明', '雪梅', '文军', '春燕']
  const DEPTS = ['采购中心', '信息化部', '人力资源部', '综合管理部', '生产运营部', '财务部']
  const PERSONALITY = ['沉稳务实', '开朗健谈', '严谨谨慎', '雷厉风行', '温和细致']
  const HOBBY = ['羽毛球', '阅读', '摄影', '徒步', '茶艺', '跑步']
  let seedId = 100
  // 只给已通过的客户补：列表接口不按审批状态过滤，待审批客户不该先有关键人
  const customers = (getCustomerListMock({ page: 1, pageSize: 9999 }).list || []).filter(
    (c) => (c.approvalStatus || '审批通过') === '审批通过'
  )
  customers.forEach((c, ci) => {
    const has = mockKeyPersons.filter((p) => p.customerId === c.id).length
    for (let n = has; n < 2; n++) {
      const k = ci * 2 + n
      const time = `2025-${String((k % 9) + 3).padStart(2, '0')}-${String((k % 27) + 1).padStart(2, '0')} 10:00:00`
      mockKeyPersons.push({
        id: seedId++,
        customerId: c.id,
        name: SURNAMES[k % SURNAMES.length] + GIVEN[(k * 3) % GIVEN.length],
        category: c.category || '国企',
        department: DEPTS[k % DEPTS.length],
        title: n === 0 ? '高层' : '中层',
        phone: `1371000${String(seedId).padStart(4, '0')}`,
        // 每 5 位有 1 位不支持，保留两种态度的展示
        attitude: k % 5 === 4 ? '不支持' : '支持',
        personality: PERSONALITY[k % PERSONALITY.length],
        hobby: HOBBY[k % HOBBY.length],
        birthday: `19${70 + (k % 20)}-${String((k % 12) + 1).padStart(2, '0')}-${String((k % 28) + 1).padStart(2, '0')}`,
        creatorName: c.ownerName || '超级管理员',
        creatorDept: c.departmentName || '总公司',
        // 每 8 位有 1 位停用
        status: k % 8 === 7 ? 0 : 1,
        createTime: time,
        updateTime: time
      })
    }
  })
}

// 新增审批演示关键人（500 起，避开补全号段）：审批状态由文件末尾 seedCustomerApprovals 写入
// [id, 客户, 姓名, 部门, 职级, 电话, 录入人, 录入时间]
;[
  [500, 1, '韩立新', '人力资源部', '高层', '13910005001', '李四', '2026-11-05 09:20:00'],
  [501, 3, '许文静', '采购中心', '中层', '13910005002', '王五', '2026-11-04 15:10:00'],
  [502, 9, '梁志成', '综合管理部', '中层', '13910005003', '赵六', '2026-11-02 10:35:00'],
  [503, 10, '邓海燕', '信息化部', '高层', '13910005004', '孙七', '2026-10-27 14:00:00']
].forEach(([id, customerId, name, department, title, phone, creatorName, time]) =>
  mockKeyPersons.push({
    id,
    customerId,
    name,
    category:
      getCustomerListMock({ page: 1, pageSize: 9999 }).list?.find((c) => c.id === customerId)
        ?.category || '国企',
    department,
    title,
    phone,
    attitude: '支持',
    personality: '沉稳务实',
    hobby: '阅读',
    birthday: '1983-06-12',
    creatorName,
    creatorDept: getPersonDepartmentNameMock(undefined, creatorName),
    status: 1,
    createTime: time,
    updateTime: time
  })
)

// 自增起点取现有最大 id 之后：补全种子占用了 100 起的号段
let nextKeyPersonId = Math.max(0, ...mockKeyPersons.map((p) => p.id)) + 1

{
  const customerRows = (getCustomerListMock({ page: 1, pageSize: 9999 }).list || []).filter(
    (customer) => (customer.approvalStatus || '审批通过') === '审批通过'
  )
  const categories = ['国企', '民营', '非法人']
  const titles = ['高层', '中层', '基层', '其他']
  const attitudes = ['支持', '不支持']
  const states = [1, 0]
  const fieldTargets = [
    ['category', categories],
    ['title', titles],
    ['attitude', attitudes],
    ['status', states]
  ]
  let serial = 0
  for (const [field, values] of fieldTargets) {
    for (const value of values) {
      let existing = mockKeyPersons.filter((person) => person[field] === value).length
      while (existing < 10) {
        const customer = customerRows[serial % Math.max(customerRows.length, 1)]
        if (!customer) break
        const id = nextKeyPersonId++
        const time = `2026-10-${String((serial % 28) + 1).padStart(2, '0')} 10:00:00`
        mockKeyPersons.push({
          id,
          customerId: customer.id,
          name: `演示关键人${String(id).padStart(4, '0')}`,
          category: field === 'category' ? value : customer.category || '国企',
          department: ['采购中心', '信息化部', '人力资源部', '财务部'][serial % 4],
          title: field === 'title' ? value : titles[serial % titles.length],
          phone: `136${String(10000000 + id).slice(-8)}`,
          attitude: field === 'attitude' ? value : attitudes[serial % attitudes.length],
          personality: ['沉稳务实', '开朗健谈', '严谨谨慎'][serial % 3],
          hobby: ['阅读', '徒步', '摄影'][serial % 3],
          birthday: `198${serial % 10}-${String((serial % 12) + 1).padStart(2, '0')}-${String((serial % 28) + 1).padStart(2, '0')}`,
          creatorName: customer.ownerName || '超级管理员',
          creatorDept: customer.departmentName || '总公司',
          status: field === 'status' ? value : states[serial % states.length],
          createTime: time,
          updateTime: time
        })
        existing++
        serial++
      }
    }
  }
}

// ==================== 关键人关联交付项目 ====================
// 交付项目只有经营单元下的一份（customerBusinessUnit.seed 的 mockUnitDeliveryProjects），
// 关键人这里只存「关键人 → 交付项目 id」的关联，读取时回源取项目本体，不再另存一份项目数据。
// 关联的项目必须落在关键人所属客户的经营单元下，读取时按客户再过滤一次，防止串客户。
const KEY_PERSON_PROJECT_LINKS = [
  { keyPersonId: 1, projectId: 46 },
  { keyPersonId: 1, projectId: 47 },
  { keyPersonId: 1, projectId: 48 },
  { keyPersonId: 2, projectId: 46 },
  { keyPersonId: 3, projectId: 5 }
]

/** 取指定关键人关联的交付项目（回源经营单元交付项目，合同编号/名称按 contractId 实时反查） */
function projectsOfPerson(keyPersonId) {
  const person = mockKeyPersons.find((p) => p.id === Number(keyPersonId))
  if (!person) return []
  const ids = KEY_PERSON_PROJECT_LINKS.filter((l) => l.keyPersonId === person.id).map(
    (l) => l.projectId
  )
  return mockUnitDeliveryProjects
    .filter((p) => ids.includes(p.id))
    .filter(
      (p) =>
        mockBusinessUnits.find((u) => u.id === p.businessUnitId)?.customerId === person.customerId
    )
    .map((p) => {
      const contract = mockContracts.find((c) => c.id === p.contractId)
      return {
        ...p,
        keyPersonId: person.id,
        contractCode: contract?.code ?? '',
        contractName: contract?.name ?? ''
      }
    })
}

/** 统计指定关键人关联的交付项目数量 */
function countProjectsByPerson(keyPersonId) {
  return projectsOfPerson(keyPersonId).length
}

// ==================== 关键人 Mock 函数 ====================

/** 获取指定客户的关键人列表（按 customerId 过滤，支持姓名/状态筛选，附带交付项目数量） */
export function getKeyPersonListMock(params = {}) {
  const { customerId, name, status } = params || {}
  getCustomerDetailMock(customerId)
  let filtered = mockKeyPersons.filter((p) => p.customerId === Number(customerId))
  if (name) filtered = filtered.filter((p) => p.name.includes(name))
  if (status !== undefined && status !== '') {
    filtered = filtered.filter((p) => p.status === Number(status))
  }
  // 每条关键人实时统计关联交付项目数量，避免维护冗余字段导致数据不一致
  return filtered.map((p) => ({
    ...withApprovalMeta('customerKeyPerson', p),
    deliveryProjectCount: countProjectsByPerson(p.id)
  }))
}

/** 获取指定关键人关联的交付项目明细与汇总（数据量小，直接返回全量并附汇总） */
export function getKeyPersonDeliveryProjectsMock(keyPersonId) {
  const person = mockKeyPersons.find((p) => p.id === Number(keyPersonId))
  if (!person) throw new Error('关键人不存在')
  getCustomerDetailMock(person.customerId)
  const list = projectsOfPerson(keyPersonId)
  const summary = {
    total: list.length,
    totalAmount: list.reduce((sum, p) => sum + (p.amount || 0), 0),
    inProgress: list.filter((p) => p.status === '进行中').length,
    completed: list.filter((p) => p.status === '已完成').length
  }
  return { list, summary }
}

/** 新增客户关键人 */
export function addKeyPersonMock(input) {
  // 新增须审批：先拆出审批人（必选）
  const [approver, data] = takeApprover(input)
  const now = nowDateTime()
  const me = currentUser()
  getCustomerDetailMock(data.customerId)
  // 字典页开启唯一性的字段：提交时对已有关键人查重
  assertUniqueFields(KEY_PERSON_FORM_LOC, data, mockKeyPersons)
  const newPerson = {
    id: nextKeyPersonId++,
    customerId: Number(data.customerId),
    name: data.name || '',
    category: data.category || '',
    department: data.department || '',
    title: data.title || '',
    phone: data.phone || '',
    attitude: data.attitude || '',
    personality: data.personality || '',
    hobby: data.hobby || '',
    birthday: data.birthday || '',
    // 录入人与录入部门取当前登录人，不采用前端传值
    creatorName: me.name,
    creatorDept: getPersonDepartmentNameMock(me.id ?? me.accountId, me.name),
    status: data.status ?? 1,
    createTime: now,
    updateTime: now
  }
  mockKeyPersons.push(newPerson)
  // 记录新增操作日志
  recordAudit({
    entityType: 'customerKeyPerson',
    entityId: newPerson.id,
    entityName: newPerson.name,
    action: 'create',
    summary: `新增关键人「${newPerson.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newPerson
  })
  return submitCreateApproval('customerKeyPerson', newPerson, approver)
}

/** 变更客户关键人 */
export function updateKeyPersonMock(id, data) {
  const index = mockKeyPersons.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('关键人不存在')
  const current = mockKeyPersons[index]
  getCustomerDetailMock(current.customerId)
  // 变更前快照，供字段差异比对
  const before = { ...current }
  mockKeyPersons[index] = {
    ...current,
    ...data,
    // 归属客户、录入人、录入部门不允许通过变更修改
    customerId: current.customerId,
    creatorName: current.creatorName,
    creatorDept: current.creatorDept,
    updateTime: nowDateTime()
  }
  // 记录变更操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('customerKeyPerson', id, mockKeyPersons[index].name, before, data)
  return true
}

/** 删除客户关键人 */
export function deleteKeyPersonMock(id) {
  const index = mockKeyPersons.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('关键人不存在')
  assertNoPendingApproval('customerKeyPerson', id)
  const removed = mockKeyPersons[index]
  getCustomerDetailMock(removed.customerId)
  mockKeyPersons.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'customerKeyPerson',
    entityId: removed.id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除关键人「${removed.name}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// 客户被删时级联物理删除其全部关键人（与经营单元同口径），逐条留删除日志。
// 删除前的关联保护（在途审批/下级客户/关联业务）由 deleteCustomerMock 先行把关
// 返回撤销函数：后续级联步骤失败时 deleteCustomerMock 调它恢复原关键人列表（整体回滚）
registerCustomerDeleteCascade((customerId) => {
  const cid = Number(customerId)
  const before = [...mockKeyPersons]
  const undo = () => mockKeyPersons.splice(0, mockKeyPersons.length, ...before)
  try {
    for (let i = mockKeyPersons.length - 1; i >= 0; i -= 1) {
      if (mockKeyPersons[i].customerId !== cid) continue
      const [removed] = mockKeyPersons.splice(i, 1)
      recordAudit({
        entityType: 'customerKeyPerson',
        entityId: removed.id,
        entityName: removed.name,
        action: 'delete',
        summary: `删除客户时级联删除关键人「${removed.name}」`,
        data: removed
      })
    }
  } catch (e) {
    // 删到一半失败：本步先自行复原，再交由客户删除整体回滚
    undo()
    throw e
  }
  return undo
})

// 关键人审批适配器：变更通过后写入复用 updateKeyPersonMock（保护归属客户/录入人不被改）
registerApprovalTarget('customerKeyPerson', {
  all: () => mockKeyPersons,
  find: (id) => mockKeyPersons.find((p) => p.id === id),
  customerIdOf: (p) => p.customerId,
  preview: (p, data) => ({ before: p, after: { ...p, ...data } }),
  // 提交变更时即查重，不等审批通过才报错
  validate: (p, data) =>
    assertUniqueFields(KEY_PERSON_FORM_LOC, { ...p, ...data }, mockKeyPersons, p.id),
  apply: (id, data) => updateKeyPersonMock(id, data)
})

// 审批演示种子：新增审批（500-503）+ 变更审批（存量关键人）
seedCustomerApprovals('customerKeyPerson', [
  { targetId: 500, action: 'create', submitterId: 3, submitTime: '2026-11-05 09:20:00' },
  { targetId: 501, action: 'create', submitterId: 4, submitTime: '2026-11-04 15:10:00' },
  {
    targetId: 502,
    action: 'create',
    submitterId: 5,
    submitTime: '2026-11-02 10:35:00',
    status: '已驳回',
    comment: '联系电话为空号，请核实',
    handleTime: '2026-11-02 16:00:00'
  },
  {
    targetId: 503,
    action: 'create',
    submitterId: 6,
    submitTime: '2026-10-27 14:00:00',
    status: '审批通过',
    comment: '同意',
    handleTime: '2026-10-27 17:30:00'
  },
  {
    targetId: 2,
    action: 'update',
    submitterId: 3,
    submitTime: '2026-11-06 09:05:00',
    payload: { title: '高层', department: '数字化转型办公室' }
  },
  {
    targetId: 100,
    action: 'update',
    submitterId: 5,
    submitTime: '2026-11-03 14:25:00',
    payload: { phone: '13910006100', attitude: '不支持' }
  },
  {
    targetId: 3,
    action: 'update',
    submitterId: 4,
    submitTime: '2026-10-26 10:00:00',
    status: '审批通过',
    payload: { attitude: '支持' },
    comment: '同意',
    handleTime: '2026-10-26 15:40:00'
  },
  {
    targetId: 1,
    action: 'update',
    submitterId: 8,
    submitTime: '2026-10-31 11:15:00',
    status: '已驳回',
    payload: { department: '综合管理部' },
    comment: '经核实该关键人仍在采购中心任职',
    handleTime: '2026-10-31 16:20:00'
  },
  {
    targetId: 4,
    action: 'update',
    submitterId: 6,
    submitTime: '2026-11-07 09:40:00',
    payload: { department: '供应链管理部', title: '中层' }
  },
  {
    targetId: 101,
    action: 'update',
    submitterId: 8,
    submitTime: '2026-11-06 15:25:00',
    status: '审批通过',
    payload: { attitude: '中立', phone: '13800138006' },
    comment: '信息已核实，同意更新',
    handleTime: '2026-11-07 10:15:00'
  }
])

// ==================== 操作日志基线登记 ====================
registerAuditBaseline('customerKeyPerson', {
  records: () => mockKeyPersons,
  id: (p) => p.id,
  name: (p) => p.name,
  operator: (p) => p.creatorName,
  time: (p) => p.createTime,
  summary: (p, name) => `新增关键人「${name}」`
})

// 操作日志读取守卫（3.5.1 通用规则）：关键人按所属客户判定，看得到客户才看得到其关键人日志
registerAuditReadGuard('customerKeyPerson', (id) => {
  const p =
    mockKeyPersons.find((x) => x.id === Number(id)) ||
    getDeletedAuditRecord('customerKeyPerson', id)
  return !!p && canReadAuditRecord('customer', p.customerId)
})
