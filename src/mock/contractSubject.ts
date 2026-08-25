// @ts-nocheck
/**
 * 合同主体 Mock 数据
 * 字段：id/subjectName/registerPlace/dataCode/status/orderNum/financeCode/remark/extAttr
 *      /creatorName/createTime/updaterName/updateTime
 * - status：1 启用 0 停用
 * - 列表统一返回 { list, pagination }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'

// 注册合同主体审计字段中文名（含启用/停用状态枚举）
registerEntityFields(
  'contractSubject',
  {
    subjectName: '合同主体',
    registerPlace: '注册地',
    dataCode: '数据项代码',
    status: '启用状态',
    orderNum: '排序标识',
    financeCode: '财务编码',
    remark: '备注',
    extAttr: '扩展属性'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

const mockContractSubjects = [
  { id: 5013405, subjectName: '杭州佐依', registerPlace: '浙江省杭州市', dataCode: '杭州佐依', status: 1, orderNum: 0, financeCode: '', remark: '杭州佐依网络科技有限公司', extAttr: '0', creatorName: '系统管理员4', createTime: '2026-08-05 12:25:34', updaterName: '系统管理员4', updateTime: '2026-08-05 12:25:34' },
  { id: 5013387, subjectName: '人才浙江淮安', registerPlace: '江苏省淮安市', dataCode: '人才浙江淮安', status: 1, orderNum: 0, financeCode: '', remark: '中工经联人才服务有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 17:55:57', updaterName: '系统管理员9995', updateTime: '2026-07-31 17:56:16' },
  { id: 5013386, subjectName: '人才浙江连云港', registerPlace: '江苏省连云港市', dataCode: '人才浙江连云港', status: 1, orderNum: 0, financeCode: '', remark: '中工经联人才服务有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 17:54:01', updaterName: '系统管理员9995', updateTime: '2026-07-31 17:54:01' },
  { id: 5013385, subjectName: '人才浙江无锡', registerPlace: '江苏省无锡市', dataCode: '人才浙江无锡', status: 1, orderNum: 0, financeCode: '', remark: '中工经联人才服务有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 17:52:20', updaterName: '系统管理员9995', updateTime: '2026-07-31 17:52:20' },
  { id: 5013383, subjectName: '中城工联成都', registerPlace: '四川省成都市', dataCode: '中城工联成都', status: 1, orderNum: 0, financeCode: '', remark: '中城工联信息技术有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 16:40:38', updaterName: '系统管理员9995', updateTime: '2026-07-31 16:40:38' },
  { id: 5013382, subjectName: '中城工联重庆第二分公司', registerPlace: '重庆市重庆市', dataCode: '中城工联重庆第二分公司', status: 1, orderNum: 0, financeCode: '', remark: '中城工联信息技术有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 16:39:45', updaterName: '系统管理员9995', updateTime: '2026-07-31 16:39:45' },
  { id: 5013381, subjectName: '中城工联上海', registerPlace: '上海市上海市', dataCode: '中城工联上海', status: 1, orderNum: 0, financeCode: '', remark: '中城工联信息技术有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 16:06:53', updaterName: '系统管理员9995', updateTime: '2026-07-31 16:06:53' },
  { id: 5013376, subjectName: '中城工联佛山', registerPlace: '广东省佛山市', dataCode: '中城工联佛山', status: 1, orderNum: 0, financeCode: '', remark: '中城工联信息技术有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 13:35:49', updaterName: '系统管理员9995', updateTime: '2026-07-31 13:35:49' },
  { id: 5013375, subjectName: '人才浙江徐州', registerPlace: '江苏省徐州市', dataCode: '人才浙江徐州', status: 1, orderNum: 0, financeCode: '', remark: '中工经联人才服务有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-31 08:50:21', updaterName: '系统管理员9995', updateTime: '2026-07-31 08:50:21' },
  { id: 5013363, subjectName: '人才浙江克拉玛依', registerPlace: '新疆维吾尔自治区克拉玛依市', dataCode: '人才浙江克拉玛依', status: 1, orderNum: 0, financeCode: '', remark: '中工经联人才服务有限公司', extAttr: '0', creatorName: '系统管理员9995', createTime: '2026-07-29 15:23:56', updaterName: '系统管理员9995', updateTime: '2026-07-29 15:23:56' }
]
// 批量演示数据：撑起分页效果（真实系统共数百条），派生自主体名称模板
const subjectScenarios = [
  ['人才浙江南京', '江苏省南京市', '中工经联人才服务有限公司'],
  ['人才浙江苏州', '江苏省苏州市', '中工经联人才服务有限公司'],
  ['人才浙江宁波', '浙江省宁波市', '中工经联人才服务有限公司'],
  ['人才浙江温州', '浙江省温州市', '中工经联人才服务有限公司'],
  ['中城工联广州', '广东省广州市', '中城工联信息技术有限公司'],
  ['中城工联深圳', '广东省深圳市', '中城工联信息技术有限公司'],
  ['中城工联武汉', '湖北省武汉市', '中城工联信息技术有限公司'],
  ['中城工联西安', '陕西省西安市', '中城工联信息技术有限公司'],
  ['中城工联北京', '北京市北京市', '中城工联信息技术有限公司'],
  ['中城工联天津', '天津市天津市', '中城工联信息技术有限公司'],
  ['人才浙江合肥', '安徽省合肥市', '中工经联人才服务有限公司'],
  ['人才浙江郑州', '河南省郑州市', '中工经联人才服务有限公司'],
  ['中城工联长沙', '湖南省长沙市', '中城工联信息技术有限公司'],
  ['中城工联南昌', '江西省南昌市', '中城工联信息技术有限公司'],
  ['中城工联福州', '福建省福州市', '中城工联信息技术有限公司']
]

mockContractSubjects.push(
  ...subjectScenarios.map(([subjectName, registerPlace, remark], index) => ({
    id: 5013300 - index,
    subjectName,
    registerPlace,
    dataCode: subjectName,
    status: index % 5 === 0 ? 0 : 1,
    orderNum: 0,
    financeCode: '',
    remark,
    extAttr: '0',
    creatorName: '系统管理员9995',
    createTime: `2026-07-${String(28 - index).padStart(2, '0')} 10:00:00`,
    updaterName: '系统管理员9995',
    updateTime: `2026-07-${String(28 - index).padStart(2, '0')} 10:00:00`
  }))
)

// 业务编号补齐（ZT-年月-流水-校验位）
stampBizCode(mockContractSubjects, 'subject')

// 新增主体 ID 自增起点（避开演示数据 ID 段，取当前最大值 +1）
let nextSubjectId = 5013406

const now = () => new Date().toLocaleString('zh-CN')

// ==================== Mock 函数 ====================

/** 获取合同主体列表（分页，支持主体编号/名称/状态筛选） */
export function getContractSubjectListMock(params = {}) {
  const {
    code,
    subjectName,
    status,
    registerPlace,
    dataCode,
    financeCode,
    creatorName,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params || {}
  let filtered = [...mockContractSubjects]
  // 主体编号模糊匹配（列表展示编号，数字 id 不再对外暴露）
  if (code) {
    filtered = filtered.filter((s) => matchBizCode(s.code, code))
  }
  if (subjectName) {
    filtered = filtered.filter((s) => s.subjectName.includes(subjectName))
  }
  if (status !== undefined && status !== null && status !== '') {
    const statusValue = typeof status === 'string' ? parseInt(status) : status
    filtered = filtered.filter((s) => s.status === statusValue)
  }
  if (registerPlace) {
    filtered = filtered.filter((s) => (s.registerPlace || '').includes(registerPlace))
  }
  if (dataCode) {
    filtered = filtered.filter((s) => (s.dataCode || '').includes(dataCode))
  }
  if (financeCode) {
    filtered = filtered.filter((s) => (s.financeCode || '').includes(financeCode))
  }
  if (creatorName) {
    filtered = filtered.filter((s) => (s.creatorName || '').includes(creatorName))
  }
  if (startTime) {
    filtered = filtered.filter((s) => s.createTime >= startTime)
  }
  if (endTime) {
    const end = endTime + ' 23:59:59'
    filtered = filtered.filter((s) => s.createTime <= end)
  }
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 新增合同主体 */
export function addContractSubjectMock(data) {
  const time = now()
  const subjectId = nextSubjectId++
  const newSubject = {
    id: subjectId,
    code: nextBizCode('subject', subjectId, time),
    subjectName: data.subjectName || '',
    registerPlace: data.registerPlace || '',
    dataCode: data.dataCode || '',
    status: data.status ?? 1,
    orderNum: data.orderNum ?? 0,
    financeCode: data.financeCode || '',
    remark: data.remark || '',
    extAttr: data.extAttr || '',
    creatorName: '当前用户',
    createTime: time,
    updaterName: '当前用户',
    updateTime: time
  }
  mockContractSubjects.unshift(newSubject)
  recordAudit({
    entityType: 'contractSubject',
    entityId: newSubject.id,
    entityName: newSubject.subjectName,
    action: 'create',
    summary: `新增合同主体「${newSubject.subjectName}」`
  })
  return newSubject
}

/** 更新合同主体 */
export function updateContractSubjectMock(id, data) {
  const index = mockContractSubjects.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('合同主体不存在')
  const { id: _ignore, creatorName, createTime, ...editable } = data || {}
  const before = { ...mockContractSubjects[index] }
  const merged = {
    ...mockContractSubjects[index],
    ...editable,
    updaterName: '当前用户',
    updateTime: now()
  }
  mockContractSubjects[index] = merged
  recordUpdate('contractSubject', id, merged.subjectName, before, editable)
  return merged
}

/** 启用/停用合同主体 */
export function updateContractSubjectStatusMock(id, status) {
  const index = mockContractSubjects.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('合同主体不存在')
  const newStatus = typeof status === 'string' ? parseInt(status) : status
  mockContractSubjects[index].status = newStatus
  mockContractSubjects[index].updateTime = now()
  recordAudit({
    entityType: 'contractSubject',
    entityId: id,
    entityName: mockContractSubjects[index].subjectName,
    action: 'status',
    summary: `合同主体状态变更为「${newStatus === 1 ? '启用' : '停用'}」`
  })
  return true
}

/** 删除合同主体 */
export function deleteContractSubjectMock(id) {
  const index = mockContractSubjects.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('合同主体不存在')
  const removed = mockContractSubjects[index]
  mockContractSubjects.splice(index, 1)
  recordAudit({
    entityType: 'contractSubject',
    entityId: id,
    entityName: removed.subjectName,
    action: 'delete',
    summary: `删除合同主体「${removed.subjectName}」`
  })
  return true
}


