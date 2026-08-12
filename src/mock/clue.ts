// @ts-nocheck
/**
 * 线索管理 Mock 数据
 * 字段：id/customerName/regionPath/detail/source/sourceType/ownerId/ownerName
 *   /assignStatus/creatorId/creatorName/createTime/updateTime
 * - sourceType：1爬虫抓取 2手工录入；source 为展示文案（平台名 / "手工录入"）
 * - assignStatus：1待分配 2已分配
 * - 自动分配复用商机分配规则配置（getAssignConfigMock 的 regionAssignments），
 *   命中地域规则 → 已分配；未命中/无地区 → 待分配（等待管理员手动分配）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { getUserNameByIdMock } from './organization'
import { getAssignConfigMock, addOpportunityMock, addFollowMock } from './opportunity'
// 爬虫线索专属分配规则匹配器（独立于商机/手工线索共用规则，仅用于审核标记有效路径）
import { matchCrawlerClueOwner } from './crawlerAssign'

// 注册线索审计字段中文名
registerEntityFields(
  'clue',
  {
    customerName: '客户名称',
    region: '地区',
    detail: '线索详情',
    source: '线索来源',
    assignStatus: '分配状态',
    ownerName: '负责人'
  },
  { enumMaps: { assignStatus: { 1: '待分配', 2: '已分配' } } }
)

// 注册线索跟进记录审计字段中文名
registerEntityFields('clueFollow', {
  followType: '跟进方式',
  content: '跟进内容',
  nextPlan: '下次计划',
  nextFollowTime: '下次跟进时间'
})

// 线索跟进记录：clueId 关联所属线索
export const mockClueFollows = [
  {
    id: 1,
    clueId: 1,
    followType: '电话',
    content: '已致电客户确认招标需求，对方计划下月启动智慧园区平台招标，需持续关注公告。',
    nextPlan: '跟踪招标公告发布',
    nextFollowTime: '2026-08-15 10:00:00',
    operator: '超级管理员',
    createTime: '2026-08-06 14:20:00'
  }
]

// 线索跟进记录自增 ID
let nextClueFollowId = 100

// 线索种子数据：混合爬虫抓取（sourceType=1）与手工录入（sourceType=2）
export const mockClues = [
  {
    id: 1,
    customerName: '南京智慧城市建设有限公司',
    regionPath: ['江苏省', '南京市'],
    detail: '招标公告：智慧园区数字化平台建设项目，预算约 800 万元，投标截止 2026-08-20。',
    source: '中国招标投标公共服务平台',
    sourceType: 1,
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-01 08:00:00',
    updateTime: '2026-08-01 08:00:00'
  },
  {
    id: 2,
    customerName: '广州能源科技集团',
    regionPath: ['广东省', '广州市'],
    detail: '充电桩运营平台采购项目，涉及全市 200 个站点的运营系统对接。',
    source: '中国政府采购网',
    sourceType: 1,
    ownerId: 5,
    ownerName: '',
    assignStatus: 2,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-02 08:00:00',
    updateTime: '2026-08-02 08:00:00'
  },
  {
    id: 3,
    customerName: '成都工业园区管委会',
    regionPath: ['四川省', '成都市'],
    detail: '园区能耗监测系统建设需求，目前处于前期调研阶段，尚无明确招标时间。',
    source: '中国招标投标公共服务平台',
    sourceType: 1,
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-03 08:00:00',
    updateTime: '2026-08-03 08:00:00'
  },
  {
    id: 4,
    customerName: '北京数字政务服务中心',
    regionPath: ['北京市'],
    detail: '线下展会接触，客户有政务云平台升级意向，需进一步跟进确认预算。',
    source: '手工录入',
    sourceType: 2,
    ownerId: 6,
    ownerName: '',
    assignStatus: 2,
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-04 09:30:00',
    updateTime: '2026-08-04 09:30:00'
  },
  {
    id: 5,
    customerName: '武汉光谷软件园',
    regionPath: ['湖北省', '武汉市'],
    detail: '客户转介绍，园区物业管理系统换代需求，联系人待补充。',
    source: '手工录入',
    sourceType: 2,
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-05 10:15:00',
    updateTime: '2026-08-05 10:15:00'
  },
  {
    // 合同到期衍生线索：溯源合同 id=9（已到期），可点击「关联合同」跳转合同详情
    id: 6,
    customerName: '国投电力控股股份有限公司',
    regionPath: ['甘肃省', '兰州市'],
    detail: '客户「国投电力控股股份有限公司」的合同《国投电力甘肃新能源数据平台运维订单合同》已到期，系统自动生成跟进线索',
    source: '合同到期',
    sourceType: 3,
    sourceRefId: 9,
    sourceRefName: '国投电力甘肃新能源数据平台运维订单合同',
    // 地区甘肃省不在地域分配规则内，按 matchClueOwner 真实结果为待分配、无负责人
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    creatorId: null,
    creatorName: '系统',
    createTime: '2026-08-06 07:30:00',
    updateTime: '2026-08-06 07:30:00'
  },
  {
    // 投标未中标衍生线索：溯源招投标项目 id=6（未中标），可点击「关联招投标项目」跳转项目详情
    id: 7,
    customerName: '无锡市公共资源交易中心',
    regionPath: ['江苏省', '南京市'],
    detail: '客户「无锡市公共资源交易中心」的招投标项目《无锡市国土空间规划一张图平台》未中标，系统自动生成跟进线索',
    source: '投标未中标',
    sourceType: 4,
    sourceRefId: 6,
    sourceRefName: '无锡市国土空间规划一张图平台',
    // 地区江苏省命中地域分配规则(userIds[3,4])，按 matchClueOwner 真实结果为已分配，负责人取首位 id=3；ownerName 由后处理反查补齐
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    creatorId: null,
    creatorName: '系统',
    createTime: '2026-08-07 16:40:00',
    updateTime: '2026-08-07 16:40:00'
  }
]

// 种子线索 → 关联客户档案 ID 映射（对齐客户模块 mock 的客户单位 ID）
const SEED_CLUE_CUSTOMER_IDS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }

// 爬虫线索种子审核态与分配态覆盖：审核走「待审核→有效(进公海)/无效」双轨，覆盖各状态示例
// id1 待审核 / id2 有效(公海无主) / id3 无效
const SEED_CLUE_CRAWLER_STATE = {
  1: { auditStatus: 1, ownerId: null, ownerName: '', assignStatus: 1 },
  2: { auditStatus: 2, ownerId: null, ownerName: '', assignStatus: 1 },
  3: { auditStatus: 3, ownerId: null, ownerName: '', assignStatus: 1, invalidReason: 5, invalidReasonDesc: '项目已结束' }
}

// 补齐种子数据：客户关联 ID、审核/无效字段、转化状态默认值
mockClues.forEach((c) => {
  c.customerId = SEED_CLUE_CUSTOMER_IDS[c.id] ?? null
  c.converted = false
  c.convertedOpportunityId = null
  // 溯源实体字段：合同到期/未中标线索种子已写死，其余来源（爬虫/手工）补 null 保持字段一致
  c.sourceRefId = c.sourceRefId ?? null
  c.sourceRefName = c.sourceRefName ?? ''
  // 爬虫线索(sourceType=1)走审核流程，按种子状态覆盖；手工线索无需审核
  if (c.sourceType === 1) {
    const state = SEED_CLUE_CRAWLER_STATE[c.id] || { auditStatus: 1, ownerId: null, ownerName: '', assignStatus: 1 }
    c.auditStatus = state.auditStatus
    c.ownerId = state.ownerId
    c.ownerName = state.ownerName
    c.assignStatus = state.assignStatus
    c.invalidReason = state.invalidReason ?? null
    c.invalidReasonDesc = state.invalidReasonDesc || ''
  } else {
    c.auditStatus = null
    c.invalidReason = null
    c.invalidReasonDesc = ''
  }
  // 负责人姓名按 ownerId 反查补齐
  if (c.ownerId && !c.ownerName) c.ownerName = getUserNameByIdMock(c.ownerId) || ''
})

// 种子自洽：线索 id=4 已转化为商机(对应商机 mock 中 source=5 的 id=68)，标记已转化
const convertedSeed = mockClues.find((c) => c.id === 4)
if (convertedSeed) {
  convertedSeed.converted = true
  convertedSeed.convertedOpportunityId = 68
}

// 线索自增 ID
let nextClueId = 100

// 按地域轮流分配的计数器：key 为命中地域串，value 为已分配次数
const clueRegionRotationCounter = {}

/**
 * 按地域匹配分配配置，返回命中的负责人
 * 规则：配置行 regionPaths 中任一路径是线索地区的前缀即命中（省级配置命中该省任意市，市级需精确到市）；
 * 命中条目多人时按轮流计数器取一人。复用商机分配规则配置（getAssignConfigMock）。
 * @param {string[]} regionPath 线索地区路径
 * @returns {{ownerId:number, ownerName:string}|null} 命中返回负责人，否则 null
 */
function matchClueOwner(regionPath) {
  const config = getAssignConfigMock()
  // 仅在启用且规则为按地域(2)时参与自动分配，与商机口径一致
  if (!config || !config.enabled || config.ruleType !== 2) return null
  const region = Array.isArray(regionPath) ? regionPath : []
  if (!region.length) return null
  const assignments = config.regionAssignments || []
  for (const rule of assignments) {
    const rulePaths = rule.regionPaths || []
    if (rulePaths.length === 0 || !rule.userIds || rule.userIds.length === 0) continue
    // 该行配置的任一地域路径是 region 的前缀即命中
    for (const rulePath of rulePaths) {
      if (!rulePath || rulePath.length === 0) continue
      const isPrefix = rulePath.length <= region.length && rulePath.every((v, i) => v === region[i])
      if (isPrefix) {
        // 同地域多人时轮流分配，计数按命中的具体地域路径
        const key = rulePath.join('/')
        const idx = (clueRegionRotationCounter[key] || 0) % rule.userIds.length
        clueRegionRotationCounter[key] = (clueRegionRotationCounter[key] || 0) + 1
        const ownerId = Number(rule.userIds[idx])
        return { ownerId, ownerName: getUserNameByIdMock(ownerId) || '负责人' }
      }
    }
  }
  return null
}

/** 按查询条件过滤线索列表 */
function filterClues(params = {}) {
  const { customerName, source, sourceType, assignStatus, ownerId, creatorName } = params
  return mockClues.filter((c) => {
    if (customerName && !c.customerName.includes(customerName)) return false
    if (source && c.source !== source) return false
    // 来源类型筛选：按 sourceType 枚举匹配（爬虫线索不细分平台）
    if (sourceType != null && c.sourceType !== Number(sourceType)) return false
    if (assignStatus != null && c.assignStatus !== Number(assignStatus)) return false
    if (ownerId != null && c.ownerId !== Number(ownerId)) return false
    // 创建人筛选：按创建人名称精确匹配（含「系统爬虫」「系统」等非人员账户）
    if (creatorName && c.creatorName !== creatorName) return false
    return true
  })
}

/** 通用分页 */
function paginate(list, page = 1, pageSize = 20) {
  const total = list.length
  const start = (page - 1) * pageSize
  return { list: list.slice(start, start + pageSize), pagination: { page, pageSize, total } }
}

/**
 * 获取线索列表（分页，按创建时间倒序）
 * 排除待审核(auditStatus=1)与无效(auditStatus=3)的爬虫线索——这两类在爬虫线索审核页处理
 */
export function getClueListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterClues(params)
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3)
    .sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/**
 * 获取线索创建人去重选项（供列表筛选下拉）
 * 与主列表口径一致（排除待审核/无效爬虫线索），按创建人名称去重，含「系统爬虫」「系统」等非人员账户
 * @returns {string[]} 去重后的创建人名称数组
 */
export function getClueCreatorOptionsMock() {
  const names = mockClues
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3 && c.creatorName)
    .map((c) => c.creatorName)
  return Array.from(new Set(names))
}

/** 获取线索详情 */
export function getClueDetailMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  return { ...clue }
}


/**
 * 手工录入线索
 * 来源固定为「手工录入」(sourceType=2)；按地域规则自动分配负责人：
 * 命中 → assignStatus=2 已分配；未命中/无地区 → assignStatus=1 待分配
 */
export function addClueMock(data) {
  const creatorId = data.creatorId ?? 1
  const creatorName = data.creatorName || '超级管理员'
  const regionPath = Array.isArray(data.regionPath) ? data.regionPath : []
  // 按地域自动分配判定
  const matched = matchClueOwner(regionPath)
  const now = new Date().toLocaleString('zh-CN')
  const newClue = {
    id: nextClueId++,
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    regionPath,
    detail: data.detail || '',
    source: '手工录入',
    sourceType: 2,
    ownerId: matched ? matched.ownerId : null,
    ownerName: matched ? matched.ownerName : '',
    assignStatus: matched ? 2 : 1,
    // 手工录入线索无需审核
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    converted: false,
    convertedOpportunityId: null,
    creatorId,
    creatorName,
    createTime: now,
    updateTime: now
  }
  mockClues.unshift(newClue)
  // 记录新增操作日志
  recordAudit({
    entityType: 'clue',
    entityId: newClue.id,
    entityName: newClue.customerName,
    action: 'create',
    summary: `新增线索「${newClue.customerName}」${matched ? `，自动分配给${newClue.ownerName}` : '，未命中地域规则进入待分配'}`
  })
  return newClue
}

/**
 * 系统衍生线索入口（合同到期 sourceType=3 / 投标未中标 sourceType=4 等自动生成）
 * 与手工录入共用地域自动分配：命中→已分配；未命中/无地区→待分配。
 * @param {Object} data 已由字段转换引擎组装好的线索字段（customerName/regionPath/detail）
 * @param {Object} meta { source 来源文案, sourceType 来源类型码(3合同到期/4投标未中标), sourceTypeText 日志用来源说明 }
 * @returns {Object} 新生成的线索
 */
export function addSystemClueMock(data, meta = {}) {
  const regionPath = Array.isArray(data.regionPath) ? data.regionPath : []
  const matched = matchClueOwner(regionPath)
  const now = new Date().toLocaleString('zh-CN')
  const newClue = {
    id: nextClueId++,
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    regionPath,
    detail: data.detail || '',
    source: meta.source || data.source || '系统衍生',
    sourceType: meta.sourceType || 3,
    // 溯源实体：合同到期=合同ID/名称，投标未中标=招投标项目ID/名称
    sourceRefId: meta.sourceRefId ?? null,
    sourceRefName: meta.sourceRefName || '',
    ownerId: matched ? matched.ownerId : null,
    ownerName: matched ? matched.ownerName : '',
    assignStatus: matched ? 2 : 1,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    converted: false,
    convertedOpportunityId: null,
    creatorId: 1,
    creatorName: '系统',
    createTime: now,
    updateTime: now
  }
  mockClues.unshift(newClue)
  recordAudit({
    entityType: 'clue',
    entityId: newClue.id,
    entityName: newClue.customerName,
    action: 'create',
    summary: `${meta.sourceTypeText || '系统'}生成线索「${newClue.customerName}」${matched ? `，自动分配给${newClue.ownerName}` : '，未命中地域规则进入待分配'}`
  })
  return newClue
}

/** 删除线索 */
export function deleteClueMock(id) {
  const index = mockClues.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('线索不存在')
  const removed = mockClues[index]
  mockClues.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: removed.customerName,
    action: 'delete',
    summary: `删除线索「${removed.customerName}」`
  })
  return true
}

/**
 * 待分配线索列表（assignStatus===1，分页）
 * 包含手工录入未命中地域的线索，以及审核有效但未命中省份分配规则的爬虫线索
 *（后者同时出现在公海池，二者并存）；被认领或手动分配后 assignStatus 置 2，两处同步消失。
 * 仅排除待审核(auditStatus=1)与无效(auditStatus=3)。
 */
export function getCluePendingListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterClues({ ...params, assignStatus: 1 })
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3)
    .sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/** 手动分配线索负责人 */
export function assignClueMock(id, ownerId, ownerName) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  clue.ownerId = Number(ownerId)
  clue.ownerName = ownerName || getUserNameByIdMock(Number(ownerId)) || ''
  clue.assignStatus = 2
  clue.updateTime = new Date().toLocaleString('zh-CN')
  // 记录手动分配操作日志
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: `手动分配线索给${clue.ownerName}`
  })
  return true
}

/** 批量分配待分配线索负责人 */
export function batchAssignClueMock(ids = [], ownerId, ownerName) {
  ids.forEach((id) => assignClueMock(id, ownerId, ownerName))
  return { count: ids.length }
}

/** 获取线索跟进记录（按创建时间倒序） */
export function getClueFollowListMock(clueId) {
  return mockClueFollows
    .filter((f) => f.clueId === clueId)
    .sort((a, b) => (a.createTime < b.createTime ? 1 : -1))
}

/** 添加线索跟进记录 */
export function addClueFollowMock(data) {
  const clue = mockClues.find((c) => c.id === data.clueId)
  if (!clue) throw new Error('线索不存在')
  const now = new Date().toLocaleString('zh-CN')
  const newFollow = {
    id: nextClueFollowId++,
    clueId: data.clueId,
    followType: data.followType || '',
    content: data.content || '',
    nextPlan: data.nextPlan || '',
    nextFollowTime: data.nextFollowTime || null,
    operator: '超级管理员',
    createTime: now
  }
  mockClueFollows.unshift(newFollow)
  clue.updateTime = now
  // 记录跟进操作日志（截断过长内容，仅留摘要）
  const brief = newFollow.content.length > 30 ? `${newFollow.content.slice(0, 30)}…` : newFollow.content
  recordAudit({
    entityType: 'clueFollow',
    entityId: clue.id,
    entityName: clue.customerName,
    action: 'action',
    summary: `${newFollow.followType}跟进：${brief}`
  })
  return newFollow
}

/**
 * 线索转商机
 * 生成商机并带出客户/地区/负责人，来源标记为「线索转化」(source=5) 并追溯来源线索；
 * 线索详情写入商机首条跟进记录留存；线索标记为已转化，不可重复转化。
 * @returns {{opportunityId:number}} 新生成的商机 ID
 */
export function convertClueToOpportunityMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.converted) throw new Error('该线索已转化为商机，不可重复转化')
  // 复用商机新增逻辑：指定负责人（沿用线索负责人）走「指定优先」分支
  const opp = addOpportunityMock({
    name: `${clue.customerName}（线索转化）`,
    customerId: clue.customerId,
    customerName: clue.customerName,
    businessRegion: (clue.regionPath || []).join('/'),
    source: 5,
    sourceClueId: clue.id,
    sourceClueName: clue.customerName,
    ownerId: clue.ownerId,
    ownerName: clue.ownerName
  })
  // 线索详情写入商机首条跟进记录，避免转化后信息丢失
  if (clue.detail) {
    addFollowMock({
      opportunityId: opp.id,
      followType: '线索转化',
      content: clue.detail,
      nextPlan: '',
      nextFollowTime: null
    })
  }
  // 线索标记为已转化
  clue.converted = true
  clue.convertedOpportunityId = opp.id
  clue.updateTime = new Date().toLocaleString('zh-CN')
  // 记录转化操作日志
  recordAudit({
    entityType: 'clue',
    entityId: clue.id,
    entityName: clue.customerName,
    action: 'action',
    summary: `线索转商机，生成商机「${opp.name}」`
  })
  return { opportunityId: opp.id }
}

// ==================== 爬虫线索审核 / 公海池 ====================

/** 爬虫线索审核列表（分页，仅爬虫抓取 sourceType===1 的线索） */
export function getClueCrawlerAuditListMock(params = {}) {
  const { page = 1, pageSize = 20, customerName, keywords, auditStatus, startTime, endTime } =
    params || {}
  let list = mockClues.filter((c) => c.sourceType === 1)
  if (customerName) list = list.filter((c) => c.customerName.includes(customerName))
  // 命中关键词：按线索详情模糊匹配（爬虫线索详情含公告内容）
  if (keywords) list = list.filter((c) => (c.detail || '').includes(keywords))
  if (auditStatus != null) list = list.filter((c) => c.auditStatus === Number(auditStatus))
  if (startTime) list = list.filter((c) => c.createTime >= startTime)
  if (endTime) list = list.filter((c) => c.createTime <= endTime + ' 23:59:59')
  list = list.sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/**
 * 标记有效：审核通过后按线索地区省份自动分配（复用分配规则配置的 regionAssignments）
 * 命中省份/地域规则 → 分配给对应负责人（已分配）；未命中/无地区 → 转入公海池待认领
 */
export function markClueValidMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  clue.auditStatus = 2
  clue.invalidReason = null
  clue.invalidReasonDesc = ''
  // 按爬虫线索专属规则的地区省份匹配，命中则直接配人，未命中则进公海池
  const matched = matchCrawlerClueOwner(clue.regionPath)
  if (matched) {
    clue.ownerId = matched.ownerId
    clue.ownerName = matched.ownerName
    clue.assignStatus = 2
  } else {
    clue.ownerId = null
    clue.ownerName = ''
    clue.assignStatus = 1
  }
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: matched ? `审核标记为有效，按地域规则分配给${clue.ownerName}` : '审核标记为有效，转入公海池'
  })
  return true
}

/** 标记无效（转入无效池） */
export function markClueInvalidMock(id, data) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  clue.auditStatus = 3
  clue.invalidReason = data?.invalidReason ?? null
  clue.invalidReasonDesc = data?.invalidReasonDesc || ''
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: `审核标记为无效，转入无效池${clue.invalidReasonDesc ? `（${clue.invalidReasonDesc}）` : ''}`
  })
  return true
}

/** 批量审核爬虫线索 */
export function batchClueAuditMock(ids = [], action, data) {
  ids.forEach((id) => {
    if (action === 'valid') markClueValidMock(id)
    else markClueInvalidMock(id, data)
  })
  return { count: ids.length }
}

/** 重新标记有效（无效线索 → 按省份自动分配，未命中转入公海池） */
export function remarkClueValidMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  clue.auditStatus = 2
  clue.invalidReason = null
  clue.invalidReasonDesc = ''
  // 按爬虫线索专属规则的地区省份匹配，命中则直接配人，未命中则进公海池
  const matched = matchCrawlerClueOwner(clue.regionPath)
  if (matched) {
    clue.ownerId = matched.ownerId
    clue.ownerName = matched.ownerName
    clue.assignStatus = 2
  } else {
    clue.ownerId = null
    clue.ownerName = ''
    clue.assignStatus = 1
  }
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: matched ? `重新标记为有效，按地域规则分配给${clue.ownerName}` : '重新标记为有效，转入公海池'
  })
  return true
}

/** 线索公海池列表（有效 auditStatus===2 且无负责人，分页） */
export function getClueSeaPoolListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterClues(params)
    .filter((c) => c.auditStatus === 2 && !c.ownerId)
    .sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/** 认领公海线索 */
export function claimClueMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.ownerId) throw new Error('该线索已被他人认领')
  clue.ownerId = 1
  clue.ownerName = '超级管理员'
  clue.assignStatus = 2
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: '认领线索'
  })
  return true
}

