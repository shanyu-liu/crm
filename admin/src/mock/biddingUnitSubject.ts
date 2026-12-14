// @ts-nocheck
/** 投标单位主体 Mock 数据：独立于合同主体，供招投标项目选择。 */
import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { currentUser } from './currentUser'
import { backfillPersonIdsByUniqueName } from './organization'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { seedCreatorName } from './seedCreators'

registerEntityFields(
  'biddingUnitSubject',
  {
    subjectName: '投标主体名称',
    dataCode: '数据项代码',
    status: '启用状态',
    financeCode: '财务编码',
    remark: '备注',
    extAttr: '扩展属性'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

const now = () => nowDateTime()
let nextId = 6010001

const mockBiddingUnitSubjects = [
  ['杭州佐依', 'CW1001', '杭州佐依网络科技有限公司'],
  ['人才浙江淮安', 'CW1002', '中工经联人才服务有限公司'],
  ['人才浙江连云港', 'CW1003', '中工经联人才服务有限公司'],
  ['人才浙江无锡', 'CW1004', '中工经联人才服务有限公司'],
  ['中城工联成都', 'CW1005', '中城工联信息技术有限公司']
].map(([subjectName, financeCode, remark], index) => ({
  id: nextId++,
  subjectName,
  dataCode: subjectName,
  status: 1,
  financeCode,
  remark,
  extAttr: '',
  // 演示种子创建人轮流取档案内启用的唯一姓名人员（D88）
  creatorName: seedCreatorName(index),
  createTime: now(),
  updaterName: seedCreatorName(index),
  updateTime: now()
}))

// 业务编号补齐：与合同主体同属「主体」，前缀 ZT（前缀-年月-流水-校验位）；
// 两档案主键段不同（501xxxx / 601xxxx），编号不会撞号
stampBizCode(mockBiddingUnitSubjects, 'subject')
// 创建人档案编号（D82/D85/D88）：种子只记姓名，按唯一姓名回填；重名或不在档案中的姓名保持 null
backfillPersonIdsByUniqueName(mockBiddingUnitSubjects, [['creatorId', 'creatorName']])

// 操作人取实际登录人（新增的创建人/修改人、编辑与启停的修改人）
const operatorName = () => currentUser().name

// ==================== 引用计数 ====================
// 招投标项目按名称引用本档案（投标单位存主体名称），但本模块不能 import bidding（会反转 mock 的
// ESM 求值顺序致 TDZ），改由 mock/index.ts 在全部模块就绪后注册计数器
const usageCounters = []

/**
 * 注册投标单位主体引用计数器
 * @param label 引用方名称，如「个招投标项目」
 * @param counter 入参主体记录，返回按名称引用的条数
 */
export function registerBiddingUnitUsageCounter(label, counter) {
  usageCounters.push({ label, counter })
}

/** 主体被引用情况：返回「N 个招投标项目」形式的描述，无引用返回空串 */
function describeUsage(subject) {
  return usageCounters
    .map(({ label, counter }) => ({ label, n: Number(counter(subject)) || 0 }))
    .filter((x) => x.n > 0)
    .map((x) => `${x.n} ${x.label}`)
    .join('、')
}

/**
 * 名称服务端校验（新增、编辑、批量导入共用）：必填、2-100 字符、全系统唯一
 * @param subjectName 已去首尾空格的名称
 * @param selfId 编辑时排除自身
 */
function assertSubjectName(subjectName, selfId = null) {
  if (!subjectName) throw new Error('请输入投标主体名称')
  if (subjectName.length < 2 || subjectName.length > 100)
    throw new Error('投标主体名称长度为2-100个字符')
  if (
    mockBiddingUnitSubjects.some((item) => item.id !== selfId && item.subjectName === subjectName)
  )
    throw new Error('投标主体名称已存在')
}

function filterList(params = {}) {
  const {
    code,
    biddingSubjectName,
    dataCode,
    status,
    financeCode,
    creatorId,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params
  let filtered = [...mockBiddingUnitSubjects]
  // 投标主体编号按业务编号模糊匹配（数字主键不再对外展示）
  if (code) filtered = filtered.filter((item) => matchBizCode(item.code, code))
  if (biddingSubjectName)
    filtered = filtered.filter((item) => item.subjectName.includes(biddingSubjectName))
  if (dataCode) filtered = filtered.filter((item) => item.dataCode.includes(dataCode))
  if (status !== undefined && status !== null && status !== '') {
    const value = typeof status === 'string' ? Number(status) : status
    filtered = filtered.filter((item) => item.status === value)
  }
  if (financeCode) filtered = filtered.filter((item) => item.financeCode.includes(financeCode))
  // 创建人按档案编号精确匹配（D82），同名两人可区分；非法编号按未选处理，编号为空的记录不命中
  const wantedCreator = parsePersonIdParam(creatorId)
  if (wantedCreator != null) {
    filtered = filtered.filter((item) => samePersonId(item.creatorId, wantedCreator))
  }
  if (startTime) filtered = filtered.filter((item) => item.createTime >= startTime)
  if (endTime) filtered = filtered.filter((item) => item.createTime <= `${endTime} 23:59:59`)
  const start = (Number(page) - 1) * Number(pageSize)
  return {
    list: filtered.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

export function getBiddingUnitSubjectListMock(params = {}) {
  return filterList(params)
}

export function addBiddingUnitSubjectMock(data = {}) {
  const subjectName = String(data.subjectName || '').trim()
  assertSubjectName(subjectName)
  const time = now()
  const id = nextId++
  const created = {
    id,
    code: nextBizCode('subject', id, time),
    subjectName,
    dataCode: String(data.dataCode ?? '').trim() || subjectName,
    status: data.status ?? 1,
    financeCode: data.financeCode || '',
    remark: data.remark || '',
    extAttr: data.extAttr || '',
    creatorName: operatorName(),
    creatorId: currentUser().id,
    createTime: time,
    updaterName: operatorName(),
    updateTime: time
  }
  mockBiddingUnitSubjects.unshift(created)
  recordAudit({
    entityType: 'biddingUnitSubject',
    entityId: created.id,
    entityName: created.subjectName,
    action: 'create',
    summary: `新增投标单位主体「${created.subjectName}」`,
    data: created
  })
  return created
}

export function updateBiddingUnitSubjectMock(id, data = {}) {
  const index = mockBiddingUnitSubjects.findIndex((item) => item.id === Number(id))
  if (index === -1) throw new Error('投标单位主体不存在')
  // 创建人（含档案编号）不随编辑改变
  const { id: _id, code: _code, creatorName, creatorId, createTime, ...editable } = data
  const before = { ...mockBiddingUnitSubjects[index] }
  const subjectName =
    editable.subjectName == null ? before.subjectName : String(editable.subjectName).trim()
  assertSubjectName(subjectName, before.id)
  // 改名保护：招投标按名称存投标单位，被引用时改名会让项目上的名称与档案对不上
  if (subjectName !== before.subjectName) {
    const usage = describeUsage(before)
    if (usage) throw new Error(`该投标单位主体已被 ${usage}引用，不可改名`)
  }
  // 回写去空格后的值（日志 diff 按 editable 计算）；数据项代码清空时保存为主体名称
  if ('subjectName' in editable) editable.subjectName = subjectName
  if ('dataCode' in editable)
    editable.dataCode = String(editable.dataCode ?? '').trim() || subjectName
  const merged = {
    ...before,
    ...editable,
    subjectName,
    updaterName: operatorName(),
    updateTime: now()
  }
  mockBiddingUnitSubjects[index] = merged
  recordUpdate('biddingUnitSubject', id, merged.subjectName, before, editable)
  return merged
}

export function updateBiddingUnitSubjectStatusMock(id, status) {
  const item = mockBiddingUnitSubjects.find((entry) => entry.id === Number(id))
  if (!item) throw new Error('投标单位主体不存在')
  const before = { ...item }
  item.status = typeof status === 'string' ? Number(status) : status
  item.updaterName = operatorName()
  item.updateTime = now()
  recordAudit({
    entityType: 'biddingUnitSubject',
    entityId: item.id,
    entityName: item.subjectName,
    action: 'status',
    summary: `投标单位主体「${item.subjectName}」状态变更为「${item.status === 1 ? '启用' : '停用'}」`,
    before,
    after: item
  })
  return true
}

export function deleteBiddingUnitSubjectMock(id) {
  const index = mockBiddingUnitSubjects.findIndex((item) => item.id === Number(id))
  if (index === -1) throw new Error('投标单位主体不存在')
  const removed = mockBiddingUnitSubjects[index]
  // 删除保护：被招投标项目引用（含已作废）时只能停用
  const usage = describeUsage(removed)
  if (usage) throw new Error(`该投标单位主体已被 ${usage}引用，仅可停用`)
  mockBiddingUnitSubjects.splice(index, 1)
  recordAudit({
    entityType: 'biddingUnitSubject',
    entityId: removed.id,
    entityName: removed.subjectName,
    action: 'delete',
    summary: `删除投标单位主体「${removed.subjectName}」`,
    data: removed
  })
  return true
}

registerAuditBaseline('biddingUnitSubject', {
  records: () => mockBiddingUnitSubjects,
  id: (item) => item.id,
  name: (item) => item.subjectName,
  operator: (item) => item.creatorName,
  time: (item) => item.createTime
})
