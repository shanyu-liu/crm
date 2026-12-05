// @ts-nocheck
/** 投标单位主体 Mock 数据：独立于合同主体，供招投标项目选择。 */
import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'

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
  creatorName: '系统管理员',
  createTime: now(),
  updaterName: '系统管理员',
  updateTime: now()
}))

const operatorName = () => '系统管理员'

function filterList(params = {}) {
  const {
    biddingSubjectId,
    biddingSubjectName,
    dataCode,
    status,
    financeCode,
    creatorName,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params
  let filtered = [...mockBiddingUnitSubjects]
  if (biddingSubjectId)
    filtered = filtered.filter((item) => String(item.id).includes(String(biddingSubjectId)))
  if (biddingSubjectName)
    filtered = filtered.filter((item) => item.subjectName.includes(biddingSubjectName))
  if (dataCode) filtered = filtered.filter((item) => item.dataCode.includes(dataCode))
  if (status !== undefined && status !== null && status !== '') {
    const value = typeof status === 'string' ? Number(status) : status
    filtered = filtered.filter((item) => item.status === value)
  }
  if (financeCode) filtered = filtered.filter((item) => item.financeCode.includes(financeCode))
  if (creatorName) filtered = filtered.filter((item) => item.creatorName.includes(creatorName))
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
  if (!subjectName) throw new Error('请输入投标主体名称')
  if (mockBiddingUnitSubjects.some((item) => item.subjectName === subjectName))
    throw new Error('投标主体名称已存在')
  const time = now()
  const created = {
    id: nextId++,
    subjectName,
    dataCode: data.dataCode || subjectName,
    status: data.status ?? 1,
    financeCode: data.financeCode || '',
    remark: data.remark || '',
    extAttr: data.extAttr || '',
    creatorName: operatorName(),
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
  const { id: _id, creatorName, createTime, ...editable } = data
  const before = { ...mockBiddingUnitSubjects[index] }
  const subjectName =
    editable.subjectName == null ? before.subjectName : String(editable.subjectName).trim()
  if (!subjectName) throw new Error('请输入投标主体名称')
  if (
    mockBiddingUnitSubjects.some(
      (item, rowIndex) => rowIndex !== index && item.subjectName === subjectName
    )
  ) {
    throw new Error('投标主体名称已存在')
  }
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
