// @ts-nocheck
/**
 * 合同主体 Mock 数据
 * 字段：id/subjectName/registerPlace/dataCode/status/financeCode/remark/extAttr
 *      /creatorName/creatorId/createTime/updaterName/updateTime
 * - creatorId：创建人档案编号（D82），非人员创建人为 null
 * - status：1 启用 0 停用
 * - 列表统一返回 { list, pagination }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { currentUser } from './currentUser'
import { backfillPersonIdsByUniqueName } from './organization'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { seedCreatorName } from './seedCreators'

// 注册合同主体审计字段中文名（含启用/停用状态枚举）
registerEntityFields(
  'contractSubject',
  {
    subjectName: '合同主体',
    registerPlace: '注册地',
    dataCode: '数据项代码',
    status: '启用状态',
    financeCode: '财务编码',
    remark: '备注',
    extAttr: '扩展属性'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

const mockContractSubjects = [
  {
    id: 5013405,
    subjectName: '杭州佐依',
    registerPlace: '浙江省杭州市',
    dataCode: '杭州佐依',
    status: 1,
    financeCode: '',
    remark: '杭州佐依网络科技有限公司',
    extAttr: '0',
    // 演示种子创建人取档案内启用的唯一姓名人员（D88，见 seedCreators.ts）
    creatorName: '王建国',
    createTime: '2026-08-05 12:25:34',
    updaterName: '王建国',
    updateTime: '2026-08-05 12:25:34'
  },
  {
    id: 5013387,
    subjectName: '人才浙江淮安',
    registerPlace: '江苏省淮安市',
    dataCode: '人才浙江淮安',
    status: 1,
    financeCode: '',
    remark: '中工经联人才服务有限公司',
    extAttr: '0',
    creatorName: '李慧敏',
    createTime: '2026-07-31 17:55:57',
    updaterName: '李慧敏',
    updateTime: '2026-07-31 17:56:16'
  },
  {
    id: 5013386,
    subjectName: '人才浙江连云港',
    registerPlace: '江苏省连云港市',
    dataCode: '人才浙江连云港',
    status: 1,
    financeCode: '',
    remark: '中工经联人才服务有限公司',
    extAttr: '0',
    creatorName: '陈杰',
    createTime: '2026-07-31 17:54:01',
    updaterName: '陈杰',
    updateTime: '2026-07-31 17:54:01'
  },
  {
    id: 5013385,
    subjectName: '人才浙江无锡',
    registerPlace: '江苏省无锡市',
    dataCode: '人才浙江无锡',
    status: 1,
    financeCode: '',
    remark: '中工经联人才服务有限公司',
    extAttr: '0',
    creatorName: '王建国',
    createTime: '2026-07-31 17:52:20',
    updaterName: '王建国',
    updateTime: '2026-07-31 17:52:20'
  },
  {
    id: 5013383,
    subjectName: '中城工联成都',
    registerPlace: '四川省成都市',
    dataCode: '中城工联成都',
    status: 1,
    financeCode: '',
    remark: '中城工联信息技术有限公司',
    extAttr: '0',
    creatorName: '李慧敏',
    createTime: '2026-07-31 16:40:38',
    updaterName: '李慧敏',
    updateTime: '2026-07-31 16:40:38'
  },
  {
    id: 5013382,
    subjectName: '中城工联重庆第二分公司',
    registerPlace: '重庆市重庆市',
    dataCode: '中城工联重庆第二分公司',
    status: 1,
    financeCode: '',
    remark: '中城工联信息技术有限公司',
    extAttr: '0',
    creatorName: '陈杰',
    createTime: '2026-07-31 16:39:45',
    updaterName: '陈杰',
    updateTime: '2026-07-31 16:39:45'
  },
  {
    id: 5013381,
    subjectName: '中城工联上海',
    registerPlace: '上海市上海市',
    dataCode: '中城工联上海',
    status: 1,
    financeCode: '',
    remark: '中城工联信息技术有限公司',
    extAttr: '0',
    creatorName: '王建国',
    createTime: '2026-07-31 16:06:53',
    updaterName: '王建国',
    updateTime: '2026-07-31 16:06:53'
  },
  {
    id: 5013376,
    subjectName: '中城工联佛山',
    registerPlace: '广东省佛山市',
    dataCode: '中城工联佛山',
    status: 1,
    financeCode: '',
    remark: '中城工联信息技术有限公司',
    extAttr: '0',
    creatorName: '李慧敏',
    createTime: '2026-07-31 13:35:49',
    updaterName: '李慧敏',
    updateTime: '2026-07-31 13:35:49'
  },
  {
    id: 5013375,
    subjectName: '人才浙江徐州',
    registerPlace: '江苏省徐州市',
    dataCode: '人才浙江徐州',
    status: 1,
    financeCode: '',
    remark: '中工经联人才服务有限公司',
    extAttr: '0',
    creatorName: '陈杰',
    createTime: '2026-07-31 08:50:21',
    updaterName: '陈杰',
    updateTime: '2026-07-31 08:50:21'
  },
  {
    id: 5013363,
    subjectName: '人才浙江克拉玛依',
    registerPlace: '新疆维吾尔自治区克拉玛依市',
    dataCode: '人才浙江克拉玛依',
    status: 1,
    financeCode: '',
    remark: '中工经联人才服务有限公司',
    extAttr: '0',
    creatorName: '王建国',
    createTime: '2026-07-29 15:23:56',
    updaterName: '王建国',
    updateTime: '2026-07-29 15:23:56'
  }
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
    financeCode: '',
    remark,
    extAttr: '0',
    // 演示种子创建人轮流取档案内启用的唯一姓名人员（D88）
    creatorName: seedCreatorName(index),
    createTime: `2026-07-${String(28 - index).padStart(2, '0')} 10:00:00`,
    updaterName: seedCreatorName(index),
    updateTime: `2026-07-${String(28 - index).padStart(2, '0')} 10:00:00`
  }))
)

// 财务编码：对接财务系统的核算主体编码，种子全为空串。演示数据按序号生成 CW+四位数字的编码（含停用主体）
mockContractSubjects.forEach((s, i) => {
  if (!s.financeCode) s.financeCode = `CW${String(1001 + i)}`
})

// 业务编号补齐（ZT-年月-流水-校验位）
stampBizCode(mockContractSubjects, 'subject')
// 创建人档案编号（D82/D85/D88）：种子只记姓名，按唯一姓名回填；重名或不在档案中的姓名保持 null
backfillPersonIdsByUniqueName(mockContractSubjects, [['creatorId', 'creatorName']])

/**
 * 按主体 ID 取业务编号（供合同「我方合同主体」配套展示编号）
 * 查不到返回空串，与同组名称字段空值口径一致
 */
export function getSubjectCodeByIdMock(id) {
  if (id == null) return ''
  const subject = mockContractSubjects.find((s) => s.id === Number(id))
  return subject ? subject.code || '' : ''
}

/** 按主体 ID 实时反查主体名称（主体可改名，引用方不落快照），查不到返回空串 */
export function getSubjectNameByIdMock(id) {
  if (id == null) return ''
  const subject = mockContractSubjects.find((s) => s.id === Number(id))
  return subject ? subject.subjectName || '' : ''
}

// 新增主体 ID 自增起点（避开演示数据 ID 段，取当前最大值 +1）
let nextSubjectId = 5013406

// 当前时间：YYYY-MM-DD HH:mm:ss，与种子格式一致
const now = () => nowDateTime()

// ==================== Mock 函数 ====================

/** 获取合同主体列表（分页，支持合同主体编号/名称/合同主体模糊查询/状态筛选） */
export function getContractSubjectListMock(params = {}) {
  const {
    code,
    subjectName,
    contractSubject,
    status,
    registerPlace,
    dataCode,
    financeCode,
    creatorId,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params || {}
  let filtered = [...mockContractSubjects]
  // 合同主体编号模糊匹配（列表展示编号，数字 id 不再对外暴露）
  if (code) {
    filtered = filtered.filter((s) => matchBizCode(s.code, code))
  }
  if (subjectName) {
    filtered = filtered.filter((s) => s.subjectName.includes(subjectName))
  }
  if (contractSubject) {
    filtered = filtered.filter((s) => s.subjectName.includes(contractSubject))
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
  // 创建人按档案编号精确匹配（D82），同名两人可区分；非法编号按未选处理，编号为空的记录不命中
  const wantedCreator = parsePersonIdParam(creatorId)
  if (wantedCreator != null) {
    filtered = filtered.filter((s) => samePersonId(s.creatorId, wantedCreator))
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

/**
 * 名称与注册地服务端校验（新增、编辑、批量导入共用，与页面表单规则同口径）
 * - 名称必填、2-100 字符、全系统唯一（收入合同批量导入按名称匹配主体，重名会匹配歧义）
 * - 注册地必填
 * @param subjectName 已去首尾空格的名称
 * @param registerPlace 注册地
 * @param selfId 编辑时排除自身
 */
function assertSubjectFields(subjectName, registerPlace, selfId = null) {
  if (!subjectName) throw new Error('请输入合同主体名称')
  if (subjectName.length < 2 || subjectName.length > 100)
    throw new Error('合同主体名称长度为2-100个字符')
  if (!String(registerPlace ?? '').trim()) throw new Error('请输入注册地')
  if (mockContractSubjects.some((s) => s.id !== selfId && s.subjectName === subjectName))
    throw new Error('合同主体名称已存在')
}

/** 新增合同主体 */
export function addContractSubjectMock(data = {}) {
  const subjectName = String(data.subjectName ?? '').trim()
  assertSubjectFields(subjectName, data.registerPlace)
  const time = now()
  const subjectId = nextSubjectId++
  // 创建人/修改人记实际操作人
  const operator = currentUser().name
  const newSubject = {
    id: subjectId,
    code: nextBizCode('subject', subjectId, time),
    subjectName,
    registerPlace: String(data.registerPlace).trim(),
    // 数据项代码不填时保存为主体名称：表单与批量导入同口径
    dataCode: String(data.dataCode ?? '').trim() || subjectName,
    status: data.status ?? 1,
    financeCode: data.financeCode || '',
    remark: data.remark || '',
    extAttr: data.extAttr || '',
    creatorName: operator,
    creatorId: currentUser().id,
    createTime: time,
    updaterName: operator,
    updateTime: time
  }
  mockContractSubjects.unshift(newSubject)
  recordAudit({
    entityType: 'contractSubject',
    entityId: newSubject.id,
    entityName: newSubject.subjectName,
    action: 'create',
    summary: `新增合同主体「${newSubject.subjectName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newSubject
  })
  return newSubject
}

/** 更新合同主体 */
export function updateContractSubjectMock(id, data) {
  const index = mockContractSubjects.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('合同主体不存在')
  // 创建人（含档案编号）不随编辑改变
  const { id: _ignore, creatorName, creatorId, createTime, code: _code, ...editable } = data || {}
  const before = { ...mockContractSubjects[index] }
  const subjectName =
    'subjectName' in editable ? String(editable.subjectName ?? '').trim() : before.subjectName
  const registerPlace = 'registerPlace' in editable ? editable.registerPlace : before.registerPlace
  assertSubjectFields(subjectName, registerPlace, before.id)
  // 改名保护：只有按名称引用主体的引用方（byName）才拦改名；
  // 收入合同按主体 ID 引用，改名不断开引用，故不拦
  if (subjectName !== String(before.subjectName ?? '').trim()) {
    subjectUsageCounters
      .filter((c) => c.byName)
      .forEach(({ label, counter }) => {
        const count = Number(counter(before)) || 0
        if (count > 0) throw new Error(`该主体已被 ${count} ${label}按名称引用，不可改名`)
      })
  }
  // 回写去空格后的值：日志 diff 按 editable 计算，未去空格会记出假变化
  if ('subjectName' in editable) editable.subjectName = subjectName
  if ('registerPlace' in editable) editable.registerPlace = String(registerPlace).trim()
  // 数据项代码清空时保存为主体名称，与新增同口径
  if ('dataCode' in editable)
    editable.dataCode = String(editable.dataCode ?? '').trim() || subjectName
  const merged = {
    ...mockContractSubjects[index],
    ...editable,
    subjectName,
    updaterName: currentUser().name,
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
  // 改写前拷贝，供日志出启用状态前后值
  const before = { ...mockContractSubjects[index] }
  mockContractSubjects[index].status = newStatus
  mockContractSubjects[index].updateTime = now()
  // 修改人记实际登录人，与投标单位主体启停同口径
  mockContractSubjects[index].updaterName = currentUser().name
  recordAudit({
    entityType: 'contractSubject',
    entityId: id,
    entityName: mockContractSubjects[index].subjectName,
    action: 'status',
    summary: `合同主体状态变更为「${newStatus === 1 ? '启用' : '停用'}」`,
    before,
    after: mockContractSubjects[index]
  })
  return true
}

// ==================== 引用计数 ====================
// 合同/招投标引用主体，但本模块不能 import 它们（会反转 mock 的 ESM 求值顺序致 TDZ），
// 改由 mock/index.ts 在全部模块就绪后注册计数器
const subjectUsageCounters = []

/**
 * 注册合同主体引用计数器
 * @param label 引用方名称，如「合同」
 * @param counter 入参主体记录，返回引用条数
 * @param byName 引用方是否按主体名称（而非编号）引用：是则被引用时禁止改名
 */
export function registerSubjectUsageCounter(label, counter, byName = false) {
  subjectUsageCounters.push({ label, counter, byName })
}

/** 主体被引用情况：返回「N 份合同、M 个招投标项目」形式的描述，无引用返回空串 */
function describeSubjectUsage(subject) {
  return subjectUsageCounters
    .map(({ label, counter }) => ({ label, n: Number(counter(subject)) || 0 }))
    .filter((x) => x.n > 0)
    .map((x) => `${x.n} ${x.label}`)
    .join('、')
}

/** 删除合同主体（被合同或招投标引用的禁止删除，只能停用） */
export function deleteContractSubjectMock(id) {
  const index = mockContractSubjects.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('合同主体不存在')
  const removed = mockContractSubjects[index]
  const usage = describeSubjectUsage(removed)
  if (usage) throw new Error(`该合同主体已被 ${usage}引用，仅可停用`)
  mockContractSubjects.splice(index, 1)
  recordAudit({
    entityType: 'contractSubject',
    entityId: id,
    entityName: removed.subjectName,
    action: 'delete',
    summary: `删除合同主体「${removed.subjectName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 操作日志基线登记 ====================
registerAuditBaseline('contractSubject', {
  records: () => mockContractSubjects,
  id: (s) => s.id,
  name: (s) => s.subjectName,
  operator: (s) => s.creatorName,
  time: (s) => s.createTime
})
