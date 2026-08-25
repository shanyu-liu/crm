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

import { recordAudit, recordUpdate } from './auditLog'
import { stampBizCode, nextBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { getUserNameByIdMock } from './organization'
import {
  getAssignConfigMock,
  addOpportunityMock,
  addFollowMock,
  getOpportunityCode
} from './opportunity'
// 爬虫线索专属分配规则匹配器（独立于商机/手工线索共用规则，仅用于审核标记有效路径）
import { matchCrawlerClueOwner } from './crawlerAssign'

// 注册线索审计字段中文名
registerEntityFields(
  'clue',
  {
    customerName: '客户名称',
    customerUnitName: '客户单位',
    region: '地区',
    detail: '线索详情',
    source: '线索来源',
    assignStatus: '分配状态',
    validStatus: '有效性状态',
    ownerName: '负责人'
  },
  {
    enumMaps: {
      assignStatus: { 1: '待分配', 2: '已分配' },
      validStatus: { 1: '有效', 2: '无效' }
    }
  }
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
  },
  {
    // 手工录入后标记无效的线索：已分配负责人，因信息不全作废，保留在列表可恢复
    id: 8,
    customerName: '西安高新数据服务有限公司',
    regionPath: ['陕西省', '西安市'],
    detail: '展会收集名片，客户仅表达初步兴趣，联系方式与预算信息均缺失，暂无法推进。',
    source: '手工录入',
    sourceType: 2,
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    // 有效性状态标记为无效（2），无效原因 4 信息不全
    validStatus: 2,
    invalidReason: 4,
    invalidReasonDesc: '联系方式与预算缺失，无法继续跟进',
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-08 11:20:00',
    updateTime: '2026-08-09 09:10:00'
  },
  {
    // 投标未中标衍生线索后标记无效：项目已结束无跟进价值，作废保留可恢复
    id: 9,
    customerName: '中国华电集团湖北公司',
    regionPath: ['湖北省', '武汉市'],
    detail:
      '客户「中国华电集团湖北公司」的招投标项目《华电湖北水电站群集中监控系统》未中标，系统自动生成跟进线索',
    source: '投标未中标',
    // 溯源指向真实存在的未中标项目 bidding#16，名称须与该项目一致（编号快照由 bidding.ts 回填）
    sourceType: 4,
    sourceRefId: 16,
    sourceRefName: '华电湖北水电站群集中监控系统',
    // 已分配负责人（列表恒为已分配），后被标记无效保留在列表可恢复
    ownerId: 5,
    ownerName: '',
    assignStatus: 2,
    // 有效性状态标记为无效（2），无效原因 5 已结束
    validStatus: 2,
    invalidReason: 5,
    invalidReasonDesc: '项目已结束，无二次合作机会',
    creatorId: null,
    creatorName: '系统',
    createTime: '2026-08-08 15:30:00',
    updateTime: '2026-08-08 16:00:00'
  },
  {
    // 手工录入后标记无效：与已有线索重复录入，作废保留可恢复
    id: 10,
    customerName: '合肥智能网联汽车产业园',
    regionPath: ['安徽省', '合肥市'],
    detail: '产业园区车联网数据平台建设意向，经核查与市场部同事已录线索为同一项目。',
    source: '手工录入',
    sourceType: 2,
    ownerId: 4,
    ownerName: '',
    assignStatus: 2,
    // 有效性状态标记为无效（2），无效原因 1 重复商机
    validStatus: 2,
    invalidReason: 1,
    invalidReasonDesc: '与线索「合肥车联网数据平台」重复，保留先录入的一条',
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-10 09:20:00',
    updateTime: '2026-08-11 14:30:00'
  },
  {
    // 手工录入后标记无效：客户所属行业非目标行业，作废保留可恢复
    id: 11,
    customerName: '济南明德文化传媒有限公司',
    regionPath: ['山东省', '济南市'],
    detail: '客户咨询短视频内容管理系统开发，属文化传媒行业，不在公司承接范围内。',
    source: '手工录入',
    sourceType: 2,
    // 已分配负责人后才被标记无效（主列表恒为已分配，待分配的在公海页且公海排除无效线索）
    ownerId: 5,
    ownerName: '',
    assignStatus: 2,
    // 有效性状态标记为无效（2），无效原因 2 非目标行业
    validStatus: 2,
    invalidReason: 2,
    invalidReasonDesc: '文化传媒行业非目标客户群，不予跟进',
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-11 10:40:00',
    updateTime: '2026-08-12 09:15:00'
  },
  {
    // 爬虫线索审核通过后标记无效：预算低于承接门槛，作废保留可恢复
    // 注意：sourceType=1 的审核态与无效原因由 SEED_CLUE_CRAWLER_STATE 统一覆盖，须在该表登记 id
    id: 12,
    customerName: '洛阳市涧西区政务服务中心',
    regionPath: ['河南省', '洛阳市'],
    detail: '政务服务大厅排队叫号系统升级采购，公告预算 18 万元。',
    source: '中国政府采购网',
    sourceType: 1,
    // 审核有效后已分配负责人，再被标记无效（实际值由 SEED_CLUE_CRAWLER_STATE 覆盖）
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    // 有效性状态标记为无效（2），无效原因 3 预算不符（原因值实际取自爬虫状态表）
    validStatus: 2,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-12 08:00:00',
    updateTime: '2026-08-13 11:20:00'
  },
  {
    // 手工录入有效线索：已关联客户档案（customerId 见 SEED_CLUE_CUSTOMER_IDS），已分配负责人
    id: 13,
    customerName: '杭州智联信息服务有限公司',
    regionPath: ['浙江省', '杭州市'],
    detail: '客户计划升级人力资源共享服务平台，已明确年度预算约 120 万元，需在四季度完成选型。',
    source: '手工录入',
    sourceType: 2,
    ownerId: 5,
    ownerName: '',
    assignStatus: 2,
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-13 09:40:00',
    updateTime: '2026-08-17 15:20:00'
  },
  {
    // 手工录入有效线索：未关联客户档案（转商机时补选客户单位）
    id: 14,
    customerName: '青岛港航数据服务中心',
    regionPath: ['山东省', '青岛市'],
    detail: '港区调度数据中台建设意向，客户信息化负责人已确认将于下季度启动招标准备。',
    source: '手工录入',
    sourceType: 2,
    ownerId: 4,
    ownerName: '',
    assignStatus: 2,
    creatorId: 1,
    creatorName: '超级管理员',
    createTime: '2026-08-14 11:05:00',
    updateTime: '2026-08-18 10:30:00'
  },
  {
    // 爬虫线索审核通过并已分配（审核态与分配态实际取自 SEED_CLUE_CRAWLER_STATE）
    id: 15,
    customerName: '长沙市轨道交通集团',
    regionPath: ['湖南省', '长沙市'],
    detail: '招标公告：轨道交通线网运营监测平台建设，预算约 560 万元，投标截止 2026-09-18。',
    source: '中国招标投标公共服务平台',
    sourceType: 1,
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-15 08:00:00',
    updateTime: '2026-08-18 09:10:00'
  },
  {
    // 爬虫线索审核通过并已分配（审核态与分配态实际取自 SEED_CLUE_CRAWLER_STATE）
    id: 16,
    customerName: '福州市大数据发展管理委员会',
    regionPath: ['福建省', '福州市'],
    detail: '政务数据共享交换平台扩容采购，公告预算 340 万元，要求具备省级政务云项目业绩。',
    source: '中国政府采购网',
    sourceType: 1,
    ownerId: 7,
    ownerName: '',
    assignStatus: 2,
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: '2026-08-17 08:00:00',
    updateTime: '2026-08-19 14:25:00'
  }
]

// 种子线索 → 关联客户档案 ID 映射（对齐客户模块 mock 的客户单位 ID）
const SEED_CLUE_CUSTOMER_IDS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 13: 5 }

// 爬虫线索种子审核态与分配态覆盖：审核走「待审核→有效(进公海)/无效」双轨，覆盖各状态示例
// id1 待审核 / id2 有效(公海无主) / id3 无效 / id12 审核有效但被标记无效性(validStatus=2)
const SEED_CLUE_CRAWLER_STATE = {
  1: { auditStatus: 1, ownerId: null, ownerName: '', assignStatus: 1 },
  2: { auditStatus: 2, ownerId: null, ownerName: '', assignStatus: 1 },
  3: { auditStatus: 3, ownerId: null, ownerName: '', assignStatus: 1, invalidReason: 5, invalidReasonDesc: '项目已结束' },
  12: {
    auditStatus: 2,
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    invalidReason: 3,
    invalidReasonDesc: '预算 18 万元，低于承接门槛'
  },
  // id15/16 审核有效且已分配，作为主列表的有效爬虫线索样本
  15: { auditStatus: 2, ownerId: 3, ownerName: '', assignStatus: 2 },
  16: { auditStatus: 2, ownerId: 7, ownerName: '', assignStatus: 2 }
}

// 补齐种子数据：客户关联 ID、审核/无效字段、转化状态默认值
mockClues.forEach((c) => {
  c.customerId = SEED_CLUE_CUSTOMER_IDS[c.id] ?? null
  // 有效性状态：默认有效（1），种子已显式声明无效（2）的保留其声明值，独立于爬虫审核 auditStatus
  c.validStatus = c.validStatus ?? 1
  // 客户单位档案名：仅关联了客户单位(customerId 有值)的线索才带出档案名，
  // 种子 customerName 本为档案名，直接迁移；未关联(如合同到期/未中标衍生线索)留空，转商机时补选
  c.customerUnitName = c.customerId != null ? c.customerName : ''
  c.converted = false
  c.convertedOpportunityId = null
  // 转化商机编号快照：与 id 成对维护，导出/展示取编号，id 仅内部跳转用
  c.convertedOpportunityCode = null
  // 溯源实体字段：合同到期/未中标线索种子已写死，其余来源（爬虫/手工）补 null 保持字段一致
  c.sourceRefId = c.sourceRefId ?? null
  c.sourceRefName = c.sourceRefName ?? ''
  // 溯源实体编号快照：由上游模块(合同/招投标)在自身编号补齐后回填，见 backfillClueSourceRefCodes
  c.sourceRefCode = c.sourceRefCode ?? ''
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
    // 手工/系统衍生线索无需审核；无效原因保留种子声明值（标记无效的线索有值，其余为空）
    c.auditStatus = null
    c.invalidReason = c.invalidReason ?? null
    c.invalidReasonDesc = c.invalidReasonDesc || ''
  }
  // 负责人姓名按 ownerId 反查补齐
  if (c.ownerId && !c.ownerName) c.ownerName = getUserNameByIdMock(c.ownerId) || ''
})

// 种子自洽：线索 id=4 已转化为商机(对应商机 mock 中 source=5 的 id=68)，标记已转化
const convertedSeed = mockClues.find((c) => c.id === 4)
if (convertedSeed) {
  convertedSeed.converted = true
  convertedSeed.convertedOpportunityId = 68
  // 编号快照从商机主表实时取：opportunity.ts 的模块体先于本文件执行完，此时 code 已 stamp 完毕
  convertedSeed.convertedOpportunityCode = getOpportunityCode(68)
}

// 业务编号补齐（XS-年月-流水-校验位）
stampBizCode(mockClues, 'clue')

/**
 * 回填种子线索的溯源实体编号快照
 * 由上游模块（合同/招投标）在自身编号补齐后调用：本模块被上游 import，模块体先于上游执行，
 * 此时上游编号尚未生成，故不能在此反查；反向 import 上游还会形成循环依赖。
 * @param sourceType 线索来源类型（3=合同到期 4=投标未中标）
 * @param resolveCode 按溯源实体主键取其业务编号，取不到返回空串
 */
export function backfillClueSourceRefCodes(sourceType, resolveCode) {
  mockClues.forEach((c) => {
    if (c.sourceType !== sourceType || c.sourceRefId == null) return
    c.sourceRefCode = resolveCode(c.sourceRefId) || ''
  })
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
  const {
    customerName,
    source,
    sourceType,
    assignStatus,
    validStatus,
    ownerId,
    creatorName,
    regionKeyword,
    startTime,
    endTime
  } = params
  return mockClues.filter((c) => {
    if (customerName && !c.customerName.includes(customerName)) return false
    if (source && c.source !== source) return false
    // 来源类型筛选：按 sourceType 枚举匹配（爬虫线索不细分平台）
    if (sourceType != null && c.sourceType !== Number(sourceType)) return false
    if (assignStatus != null && c.assignStatus !== Number(assignStatus)) return false
    // 有效性状态筛选：1有效 2无效
    if (validStatus != null && c.validStatus !== Number(validStatus)) return false
    if (ownerId != null && c.ownerId !== Number(ownerId)) return false
    // 创建人筛选：按创建人名称精确匹配（含「系统爬虫」「系统」等非人员账户）
    if (creatorName && c.creatorName !== creatorName) return false
    // 地区关键词筛选：按省市路径拼接文本模糊匹配
    if (regionKeyword && !(c.regionPath || []).join('/').includes(regionKeyword)) return false
    // 创建时间范围筛选（含止日全天）
    if (startTime && c.createTime < startTime) return false
    if (endTime && c.createTime > endTime + ' 23:59:59') return false
    return true
  })
}

/**
 * 按客户 ID 查询关联线索（供客户详情聚合展示）
 * 按创建时间倒序，不做审核状态过滤（客户视角下所有关联线索均可见）
 * @param {number} customerId 客户档案 ID
 */
export function getCluesByCustomerMock(customerId) {
  return mockClues.filter((c) => c.customerId === customerId).sort((a, b) => b.id - a.id)
}

/** 通用分页 */
function paginate(list, page = 1, pageSize = 20) {
  const total = list.length
  const start = (page - 1) * pageSize
  return { list: list.slice(start, start + pageSize), pagination: { page, pageSize, total } }
}

/**
 * 获取线索列表（分页，按创建时间倒序）
 * 口径与商机列表一致：仅展示已分配(assignStatus=2、有负责人)的线索；
 * 待分配线索(assignStatus=1)走「待分配线索」页处理，此处不展示。
 * 同时排除待审核(auditStatus=1)与无效(auditStatus=3)的爬虫线索——这两类在爬虫线索审核页处理。
 */
export function getClueListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterClues(params)
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3)
    // 仅已分配线索进入主列表，待分配的在「待分配线索」页手动分配
    .filter((c) => c.assignStatus === 2)
    .sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/**
 * 获取线索创建人去重选项（供列表筛选下拉）
 * 默认口径与主列表一致（仅已分配、排除待审核/无效爬虫线索）；
 * scope==='sea' 时取公海池口径（有效 auditStatus===2 且无主、非无效），供公海页筛选。
 * 按创建人名称去重，含「系统爬虫」「系统」等非人员账户
 * @param {object} params 查询参数，含 scope
 * @returns {string[]} 去重后的创建人名称数组
 */
export function getClueCreatorOptionsMock(params = {}) {
  const { scope } = params || {}
  const source =
    scope === 'sea'
      ? mockClues.filter((c) => c.auditStatus === 2 && !c.ownerId && c.validStatus !== 2)
      : mockClues.filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3 && c.assignStatus === 2)
  const names = source.filter((c) => c.creatorName).map((c) => c.creatorName)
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
  const clueId = nextClueId++
  const newClue = {
    id: clueId,
    code: nextBizCode('clue', clueId, now),
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    // 客户单位档案名：选了客户单位则带出，未选留空（客户单位录入选填）
    customerUnitName: data.customerUnitName || '',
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
    // 新录入线索默认有效
    validStatus: 1,
    converted: false,
    convertedOpportunityId: null,
    convertedOpportunityCode: null,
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
 * 编辑线索基本信息
 * 仅更新客户名称/客户单位/地区/线索详情 4 个基本字段，
 * 不触发地域自动分配、不改动负责人/来源/分配状态/审核状态；
 * 已转商机的线索不可编辑。按字段级 diff 记录编辑操作日志。
 * @param {number} id 线索 ID
 * @param {Object} data 待更新的基本字段
 * @returns {Object} 更新后的线索
 */
export function updateClueMock(id, data = {}) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.converted) throw new Error('该线索已转化为商机，不可编辑')
  if (clue.validStatus === 2) throw new Error('该线索已标记无效，不可编辑')
  const regionPath = Array.isArray(data.regionPath) ? data.regionPath : []
  // 变更前快照（仅取参与 diff 的字段，region 用数组值供格式化器顿号拼接）
  const before = {
    customerName: clue.customerName,
    customerUnitName: clue.customerUnitName,
    region: clue.regionPath,
    detail: clue.detail
  }
  // 落库更新（客户单位选填，未选时档案名留空）
  clue.customerId = data.customerId ?? null
  clue.customerName = data.customerName || ''
  clue.customerUnitName = data.customerUnitName || ''
  clue.regionPath = regionPath
  clue.detail = data.detail || ''
  clue.updateTime = new Date().toLocaleString('zh-CN')
  // 字段级 diff 操作日志（无变化则不记录）
  recordUpdate('clue', clue.id, clue.customerName, before, {
    customerName: clue.customerName,
    customerUnitName: clue.customerUnitName,
    region: clue.regionPath,
    detail: clue.detail
  })
  return { ...clue }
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
  const clueId = nextClueId++
  const newClue = {
    id: clueId,
    code: nextBizCode('clue', clueId, now),
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    // 客户单位档案名：合同到期衍生线索传了 customerId(customerName 即档案名)则带出，
    // 未中标衍生线索无 customerId 则留空，转商机时补选
    customerUnitName: data.customerId != null ? data.customerName || '' : '',
    regionPath,
    detail: data.detail || '',
    source: meta.source || data.source || '系统衍生',
    sourceType: meta.sourceType || 3,
    // 溯源实体：合同到期=合同ID/名称，投标未中标=招投标项目ID/名称
    sourceRefId: meta.sourceRefId ?? null,
    sourceRefName: meta.sourceRefName || '',
    // 编号快照由上游创建时一并传入（上游此刻已有自身 code，无需反查）
    sourceRefCode: meta.sourceRefCode || '',
    ownerId: matched ? matched.ownerId : null,
    ownerName: matched ? matched.ownerName : '',
    assignStatus: matched ? 2 : 1,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    // 系统衍生线索默认有效
    validStatus: 1,
    converted: false,
    convertedOpportunityId: null,
    convertedOpportunityCode: null,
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

/**
 * 标记线索无效（替代删除的作废操作）
 * 线索保留在列表并置 validStatus=2 + 无效原因；已转商机的线索不可作废。
 * @param {number} id 线索 ID
 * @param {Object} data { invalidReason 无效原因(必填), invalidReasonDesc 原因说明 }
 */
export function voidClueMock(id, data = {}) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.converted) throw new Error('该线索已转化为商机，不可标记无效')
  if (clue.validStatus === 2) throw new Error('该线索已是无效状态')
  if (data.invalidReason == null) throw new Error('请选择无效原因')
  clue.validStatus = 2
  clue.invalidReason = data.invalidReason
  clue.invalidReasonDesc = data.invalidReasonDesc || ''
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: `标记线索无效${clue.invalidReasonDesc ? `（${clue.invalidReasonDesc}）` : ''}`
  })
  return true
}

/** 恢复线索有效（无效线索 → 有效，清空无效原因） */
export function restoreClueMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.validStatus !== 2) throw new Error('该线索非无效状态，无需恢复')
  clue.validStatus = 1
  clue.invalidReason = null
  clue.invalidReasonDesc = ''
  clue.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerName,
    action: 'action',
    summary: '恢复线索有效'
  })
  return true
}

/**
 * 线索分配列表（显示全量参与分配的线索，分页）
 * 含已分配与待分配线索，供管理员统一调整负责人；可选按 assignStatus 筛选。
 * 排除：待审核(auditStatus=1)、无效(auditStatus=3)、无效性(validStatus=2)、
 * 已转化(converted=true)线索——这些不参与分配。已转化线索的负责人已与商机脱钩，
 * 与 updateClueMock/voidClueMock 的 converted 锁定口径保持一致。
 */
export function getCluePendingListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  // 透传 assignStatus 做可选筛选（不传则含已分配+待分配全量）
  const list = filterClues(params)
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3)
    // 无效线索不参与分配
    .filter((c) => c.validStatus !== 2)
    // 已转化商机的线索不再参与分配（负责人已交由商机独立管理）
    .filter((c) => !c.converted)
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
  // 打人工指派标记：此后自动分配（审核转有效等）不再覆盖其负责人
  clue.manualAssigned = true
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

/** 批量分配线索负责人（逐条走 assignClueMock，同样打人工指派标记） */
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
export function convertClueToOpportunityMock(id, data = {}) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.converted) throw new Error('该线索已转化为商机，不可重复转化')
  if (clue.validStatus === 2) throw new Error('该线索已标记无效，不可转商机')
  // 补选客户单位：线索未关联客户单位时须由调用方传入，落库到线索并作为商机客户单位
  if (data.customerId != null) {
    clue.customerId = Number(data.customerId)
    clue.customerUnitName = data.customerUnitName || ''
  }
  // 客户单位为转商机必填项：仍无关联则阻断
  if (clue.customerId == null) throw new Error('转商机前须先关联客户单位')
  // 复用商机新增逻辑：指定负责人（沿用线索负责人）走「指定优先」分支
  // 商机客户单位取档案名 customerUnitName，商机名以线索客户名称(自由填)标识
  const opp = addOpportunityMock({
    name: `${clue.customerName}（线索转化）`,
    customerId: clue.customerId,
    customerName: clue.customerUnitName || clue.customerName,
    businessRegion: (clue.regionPath || []).join('/'),
    source: 5,
    sourceClueId: clue.id,
    sourceClueName: clue.customerName,
    // 溯源实体随线索带到商机：合同到期(3)→关联合同、投标未中标(4)→关联招投标项目，供商机追溯原始实体
    sourceRefType: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceType : null,
    sourceRefId: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefId : null,
    sourceRefName: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefName : '',
    // 溯源编号快照随线索一并带入商机，商机详情展示编号而非裸主键
    sourceRefCode: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefCode : '',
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
  clue.convertedOpportunityCode = opp.code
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
  // 已被人工手动指派过的线索：自动分配不覆盖，保留现负责人
  if (clue.manualAssigned) {
    clue.updateTime = new Date().toLocaleString('zh-CN')
    recordAudit({
      entityType: 'clue',
      entityId: id,
      entityName: clue.customerName,
      action: 'action',
      summary: `审核标记为有效，保留人工指派负责人${clue.ownerName}`
    })
    return true
  }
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
  // 已被人工手动指派过的线索：自动分配不覆盖，保留现负责人
  if (clue.manualAssigned) {
    clue.updateTime = new Date().toLocaleString('zh-CN')
    recordAudit({
      entityType: 'clue',
      entityId: id,
      entityName: clue.customerName,
      action: 'action',
      summary: `重新标记为有效，保留人工指派负责人${clue.ownerName}`
    })
    return true
  }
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
    // 无效线索不进入公海池
    .filter((c) => c.validStatus !== 2)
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

