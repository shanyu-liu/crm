// @ts-nocheck
/**
 * 线索管理 Mock 数据
 * 字段：id/customerName/regionPath/detail/source/sourceType/ownerId/ownerName
 *   /assignStatus/creatorId/creatorName/createTime/updateTime
 * - sourceType：1爬虫抓取 2手工录入；source 为展示文案（平台名 / "手工录入"）
 * - assignStatus：1待分配 2已分配
 * - 手工录入线索的负责人取当前登录人；系统衍生线索按优先负责人/地域规则分配，
 *   爬虫线索按审核流程分配。所属部门、人员编号按负责人档案动态派生。
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate, SYSTEM_OPERATOR } from './auditLog'
import { registerAuditReadGuard, getDeletedAuditRecord } from './auditLog'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
import { registerAuditBaseline } from './auditBaseline'
// 唯一性查重只依赖字典/编排数据，不反向 import 业务模块；只在函数体内调用
import { assertUniqueFields } from './dict/uniqueCheck'

/** 线索录入表单位置（唯一性查重按该位置的字段配置） */
const CLUE_FORM_LOC = { menu: 'clue', subPage: 'clue_list', subModule: 'clue_basic' }
// planReminder 只 import reminder/organization，引入无循环
import { bindPlanReminder, fulfillPlanReminderMock } from './planReminder'
import { registerReminderCustomerResolver } from './reminder'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
// 所在区域筛选与线索录入、区域市场人员映射共用同一套省市字典
import { matchRegionPath } from '@/utils/constants/chinaRegion'
// 列表组内按创建时间倒序，与商机列表共用同一比较器
import { compareCreateTimeDesc } from './listSort'
import {
  getUserNameByIdMock,
  getUserCodeByIdMock,
  getUserDepartmentMock,
  isUserActiveMock,
  resolveActiveSuperiorMock
} from './organization'
import {
  addOpportunityMock,
  addSystemFollowMock,
  getOpportunityName,
  findOpportunityDuplicatesMock
} from './opportunity'
// 线索分配规则匹配器（系统衍生线索与审核有效的爬虫线索共用，仅按地域）
import { matchClueRegionOwner, previewClueRegionOwner, isClueSeedRuleOwner } from './clueAssign'
// customer.ts 反向 import 本模块（getCluesByCustomerMock）构成循环，但此函数只在
// withConvertedOpportunity 内按需调用（非模块顶层），届时 mockCustomers 已初始化完毕
import {
  getCustomerCodeByIdMock,
  getCustomerOptionsMock,
  getCustomerGradeByIdMock,
  getCustomerNameByIdMock
} from './customer'
// 当前登录人与人员启用校验（只在函数体内调用，不在顶层求值）
import { currentUser, assertActiveUser, isSuperAdmin } from './currentUser'
import { clueViewScope } from './regionViewScope'
// 作废恢复的负责人去向与商机共用（D52～D58）；零依赖纯函数模块，引入无循环
import { resolveRestoreOwner, applyRestoreOwner, restoreOwnerSummary } from './restoreOwner'
// 转商机审批：申请单模块不 import 本模块（本模块末尾注册适配器），无循环
import {
  registerClueConvertTarget,
  seedClueConvertApprovals,
  isClueConvertLocked,
  canSubmitClueConvert
} from './clueConvertApproval'
import {
  CLUE_FIELD_LIMITS,
  CLUE_CONTACT_PHONE_PATTERN,
  CLUE_FOLLOW_TYPES,
  CLUE_FOLLOW_CONTENT_RANGE,
  validateRegionPath,
  // 公海口径与前端详情共用（列表、详情、跟进记录查看、编辑拦截）
  isClueInSeaPool
} from '@/api/clue'

const CLUE_CONTACT_PHONE_RE = new RegExp(CLUE_CONTACT_PHONE_PATTERN)
// 扩充种子（纯字面量零 import，不引入新的循环依赖）
import {
  EXTRA_CLUES,
  EXTRA_CLUE_CRAWLER_STATE,
  EXTRA_CLUE_CUSTOMER_IDS,
  EXPANSION_CLUE_CUSTOMER_IDS,
  seedClueContact
} from './clue.seed'
import { EXTRA_CLUE_FOLLOWS } from './clueFollow.seed'
import { getLatestFollowTime, matchesFollowTimeRange } from '@/utils/recentFollow'
import { scanStaleCluesMock } from './staleLeadRelease'
// 系统定时检查入口：只依赖 reminder 与 mock 注册表，无循环
import { registerScheduledCheck } from './scheduledChecks'
import { normalizeClueAttachments } from '@/utils/clueAttachments'
// 爬虫平台：crawlerConfig 不 import 本模块（线索数计数器由本模块反向注入），无循环
import {
  bindCrawlerClueCounter,
  getCrawlerPlatformByIdMock,
  getCrawlerPlatformIdByNameMock,
  getCrawlerPlatformKeywordsMock,
  matchCrawlerKeywordsMock
} from './crawlerConfig'

// 注册线索审计字段中文名
registerEntityFields(
  'clue',
  {
    customerName: '所属客户',
    customerUnitName: '所属客户',
    region: '区域',
    detail: '线索详情',
    source: '线索来源',
    assignStatus: '分配状态',
    validStatus: '有效性状态',
    ownerName: '负责人',
    sourceType: '来源类型',
    sourceRefName: '溯源记录',
    sourceRefCode: '溯源编号',
    invalidReason: '无效原因',
    creatorName: '创建人',
    // 审核/转化动作的前后值载体（中文名取 api/clue.ts 字段注释与爬虫审核页筛选项 label）
    auditStatus: '审核状态',
    converted: '是否已转商机',
    convertApprovalStatus: '转商机审批状态',
    convertedOpportunityCode: '转化商机编号'
  },
  {
    // invalidReason 已改自由填写，不再登记枚举映射（否则日志把用户填的原文当枚举 key 查不到）
    enumMaps: {
      assignStatus: { 1: '待分配', 2: '已分配' },
      validStatus: { 1: '有效', 2: '无效' },
      auditStatus: { 1: '待审核', 2: '有效', 3: '无效' },
      converted: { true: '是', false: '否' },
      sourceType: { 1: '爬虫线索', 2: '手工录入', 3: '合同到期', 4: '投标未中标' }
    }
  }
)

/**
 * 线索来源类型 → 创建方式（新增日志与基线派生共用一套口径）
 * 手工录入是用户在表单里新增；其余三类是系统按规则自动生成，按来源细分以便日志看得出是哪条规则
 */
const CLUE_CREATE_METHODS = {
  1: '系统自动生成（爬虫抓取）',
  2: '手工新增',
  3: '系统自动生成（合同到期）',
  4: '系统自动生成（投标未中标）'
}
function clueCreateMethod(c) {
  return CLUE_CREATE_METHODS[Number(c?.sourceType)] || '手工新增'
}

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
  },
  ...EXTRA_CLUE_FOLLOWS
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
    detail:
      '客户「国投电力控股股份有限公司」的合同《国投电力甘肃新能源数据平台运维订单合同》已到期，系统自动生成跟进线索',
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
    detail:
      '客户「无锡市公共资源交易中心」的招投标项目《无锡市国土空间规划一张图平台》未中标，系统自动生成跟进线索',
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
    // 有效性状态标记为无效（2），无效原因自由填写
    validStatus: 2,
    invalidReason: '信息不全：联系方式与预算缺失，无法继续跟进',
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
    // 有效性状态标记为无效（2），无效原因自由填写
    validStatus: 2,
    invalidReason: '项目已结束，无二次合作机会',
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
    // 有效性状态标记为无效（2），无效原因自由填写
    validStatus: 2,
    invalidReason: '与线索「合肥车联网数据平台」重复，保留先录入的一条',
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
    // 有效性状态标记为无效（2），无效原因自由填写
    validStatus: 2,
    invalidReason: '文化传媒行业非目标客户群，不予跟进',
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
    // 有效性状态标记为无效（2），无效原因实际取自爬虫状态表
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
  },
  // 扩充演示数据 id 17-56，见 clue.seed.ts
  ...EXTRA_CLUES
]

// 合同到期转化链路演示线索：与商机 mock id=213 的来源线索一一对应。
// 该关联不能只靠商机 source=5 推断，否则详情页只能显示“线索来源”而无法定位具体线索。
mockClues.push({
  id: 60,
  customerName: '国家电网安徽电力公司',
  regionPath: ['安徽省', '合肥市'],
  detail: '合同《国网安徽电力老旧计量装置改造框架合同》到期，客户重新招标，系统生成跟进线索',
  source: '合同到期',
  sourceType: 3,
  sourceRefId: 29,
  sourceRefName: '国网安徽电力老旧计量装置改造框架合同',
  sourceRefCode: 'CT2024088',
  ownerId: 1,
  ownerName: '超级管理员',
  assignStatus: 2,
  creatorId: null,
  creatorName: '系统',
  createTime: '2026-08-20 08:00:00',
  updateTime: '2026-08-20 08:00:00'
})

// 种子线索 → 关联客户档案 ID 映射（对齐客户模块 mock 的客户单位 ID）
const SEED_CLUE_CUSTOMER_IDS = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  13: 5,
  // 扩充线索 500-519 与客户档案扩充数据 100-119 一一对应；
  // 不在此登记会在下面的统一补齐阶段被覆盖成 null，转商机时客户及等级都会丢失。
  ...EXPANSION_CLUE_CUSTOMER_IDS,
  ...EXTRA_CLUE_CUSTOMER_IDS
}

// 爬虫线索种子审核态与分配态覆盖：审核走「待审核→有效(进公海)/无效」双轨，覆盖各状态示例
// id1 待审核 / id2 有效(公海无主) / id3 无效 / id12 审核有效但被标记无效性(validStatus=2)
const SEED_CLUE_CRAWLER_STATE = {
  1: { auditStatus: 1, ownerId: null, ownerName: '', assignStatus: 1 },
  2: { auditStatus: 2, ownerId: null, ownerName: '', assignStatus: 1 },
  3: {
    auditStatus: 3,
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    invalidReason: '项目已结束，公告已终止采购'
  },
  12: {
    auditStatus: 2,
    ownerId: 3,
    ownerName: '',
    assignStatus: 2,
    invalidReason: '预算 18 万元，低于承接门槛'
  },
  // id15/16 审核有效且已分配，作为主列表的有效爬虫线索样本
  15: { auditStatus: 2, ownerId: 3, ownerName: '', assignStatus: 2 },
  16: { auditStatus: 2, ownerId: 7, ownerName: '', assignStatus: 2 },
  ...EXTRA_CLUE_CRAWLER_STATE
}

// 补齐种子数据：客户关联 ID、审核/无效字段、转化状态默认值
// 与扩充客户/商机配套的线索样本：每条均指向真实客户，状态字段完整。
for (let i = 0; i < 20; i++) {
  const id = 500 + i
  const customerId = 100 + i
  mockClues.push({
    ...mockClues[i % mockClues.length],
    id,
    customerId,
    customerName: [
      '杭州云栖数据服务有限公司',
      '宁波港航智能装备有限公司',
      '合肥科创园运营管理有限公司',
      '嘉兴禾城绿色能源有限公司',
      '苏州工业园区智造科技有限公司',
      '无锡锡山城市服务有限公司',
      '常州科教城数字运营有限公司',
      '南通江海供应链管理有限公司',
      '扬州运河文旅发展有限公司',
      '镇江新材料产业发展有限公司',
      '泰州医药高新区建设发展有限公司',
      '盐城沿海智慧能源有限公司',
      '徐州淮海工程技术有限公司',
      '连云港海州智慧交通有限公司',
      '金华婺城产业投资有限公司',
      '绍兴柯桥纺织科技有限公司',
      '湖州南太湖环境服务有限公司',
      '温州瓯江数字经济有限公司',
      '台州湾新区产业服务有限公司',
      '南京江宁软件园运营有限公司'
    ][i],
    name: [
      '园区运维服务采购需求',
      '港口设备智能化改造线索',
      '人才服务平台建设线索',
      '新能源运营支持需求'
    ][i % 4],
    auditStatus: null,
    validStatus: 1,
    assignStatus: i % 2 ? 2 : 1,
    ownerId: i % 2 ? 1 : null,
    ownerName: i % 2 ? '超级管理员' : '',
    converted: false,
    createTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 08:30:00`,
    updateTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 08:30:00`
  })
}

{
  let nextId = Math.max(...mockClues.map((clue) => clue.id)) + 1
  for (const sourceType of [3, 4]) {
    const existing = mockClues.filter((clue) => clue.sourceType === sourceType).length
    const sourceRefId = sourceType === 3 ? 9 : 6
    const sourceRefName =
      sourceType === 3 ? '国投电力甘肃新能源数据平台运维订单合同' : '无锡市国土空间规划一张图平台'
    for (let index = existing; index < 10; index++) {
      mockClues.push({
        ...mockClues.find((clue) => clue.sourceType === sourceType),
        id: nextId++,
        name: `${sourceType === 3 ? '合同到期' : '投标未中标'}跟进线索${index + 1}`,
        detail: `系统根据${sourceType === 3 ? '合同到期' : '投标未中标'}事件生成的跟进线索，需联系客户确认后续需求。`,
        sourceRefId,
        sourceRefName,
        createTime: `2026-09-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`,
        updateTime: `2026-09-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`
      })
    }
  }
  for (const auditStatus of [1, 2, 3]) {
    const existing = mockClues.filter(
      (clue) =>
        clue.sourceType === 1 && SEED_CLUE_CRAWLER_STATE[clue.id]?.auditStatus === auditStatus
    ).length
    for (let index = existing; index < 10; index++) {
      const id = nextId++
      mockClues.push({
        ...mockClues.find((clue) => clue.sourceType === 1),
        id,
        name: `公开招标公告线索${auditStatus}-${index + 1}`,
        detail: `公开采购公告线索，审核状态 ${auditStatus}，预算、建设内容及跟进计划已登记。`,
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`
      })
      SEED_CLUE_CRAWLER_STATE[id] = {
        auditStatus,
        ownerId: auditStatus === 2 ? 3 : null,
        ownerName: '',
        assignStatus: auditStatus === 2 ? 2 : 1,
        invalidReason: auditStatus === 3 ? '采购公告已终止' : ''
      }
    }
  }
}

mockClues.forEach((c) => {
  const seedContact = seedClueContact(c.id, c.regionPath)
  c.contactName = c.contactName || seedContact.contactName
  c.contactPhone = c.contactPhone || seedContact.contactPhone
  c.contactAddress = c.contactAddress || seedContact.contactAddress
  if (!Array.isArray(c.attachments) || !c.attachments.length) {
    c.attachments = [
      { name: `${c.customerName || '线索'}-线索资料.pdf`, size: 102400 + (c.id % 7) * 20480 }
    ]
  }
  c.customerId = c.customerId ?? SEED_CLUE_CUSTOMER_IDS[c.id] ?? null
  // 有效性状态：默认有效（1），种子已显式声明无效（2）的保留其声明值，独立于爬虫审核 auditStatus
  c.validStatus = c.validStatus ?? 1
  c.customerUnitName = c.customerId != null ? c.customerName : ''
  c.converted = false
  // 转商机审批状态：空=未发起，审批中/已驳回由 clueConvertApproval 申请单写入（种子见文件末尾）
  c.convertApprovalStatus = null
  c.convertedOpportunityId = null
  // 转化商机编号快照：与 id 成对维护，导出/展示取编号，id 仅内部跳转用
  c.convertedOpportunityCode = null
  // 转化商机名称：不落快照，读取时由 withConvertedOpportunity 按 id 实时反查（商机可改名）
  c.convertedOpportunityName = null
  // 溯源实体字段：合同到期/未中标线索种子已写死，其余来源（爬虫/手工）补 null 保持字段一致
  c.sourceRefId = c.sourceRefId ?? null
  c.sourceRefName = c.sourceRefName ?? ''
  // 溯源实体编号快照：由上游模块(合同/招投标)在自身编号补齐后回填，见 backfillClueSourceRefCodes
  c.sourceRefCode = c.sourceRefCode ?? ''
  // 来源平台编号：爬虫线索按种子的平台名补齐（平台数线索、停用拒收都按编号认），其余来源为 null
  c.sourcePlatformId =
    c.sourceType === 1 ? (c.sourcePlatformId ?? getCrawlerPlatformIdByNameMock(c.source)) : null
  // 演示种子：公告内容没有提到来源平台任何采集关键词的，按编号轮换补一句关键词，
  // 保证「命中关键词」筛选有数据可演示（只改种子，运行时入库的线索不补）
  if (c.sourceType === 1 && !matchCrawlerKeywordsMock(c.sourcePlatformId, c.detail).length) {
    const kws = getCrawlerPlatformKeywordsMock(c.sourcePlatformId)
    if (kws.length) c.detail = `${c.detail || ''}涉及${kws[c.id % kws.length]}相关建设内容。`
  }
  // 爬虫线索(sourceType=1)走审核流程，按种子状态覆盖；手工线索无需审核
  if (c.sourceType === 1) {
    const state = SEED_CLUE_CRAWLER_STATE[c.id] || {
      auditStatus: 1,
      ownerId: null,
      ownerName: '',
      assignStatus: 1
    }
    c.auditStatus = state.auditStatus
    c.ownerId = state.ownerId
    c.ownerName = state.ownerName
    c.assignStatus = state.assignStatus
    c.invalidReason = state.invalidReason || ''
  } else {
    // 手工/系统衍生线索无需审核；无效原因保留种子声明值（标记无效的线索有值，其余为空）
    c.auditStatus = null
    c.invalidReason = c.invalidReason || ''
  }
  // 负责人姓名按 ownerId 反查补齐
  if (c.ownerId && !c.ownerName) c.ownerName = getUserNameByIdMock(c.ownerId) || ''
  // 创建人姓名同理按 creatorId 反查（扩充种子只写 id，避免 id 与姓名错配）
  if (c.creatorId && !c.creatorName) c.creatorName = getUserNameByIdMock(c.creatorId) || ''
})

// 种子自洽：线索 id=4 已转化为商机(对应商机 mock 中 source=5 的 id=68)，标记已转化
// 编号快照不在此处反查：opportunity.ts 反向 import 本模块，本模块的模块体先于它执行，
// 此时 mockOpportunities 还在 TDZ 里（顶层调 getOpportunityCode 会抛 ReferenceError）。
// 改由 opportunity.ts 在自身 stampBizCode 之后调 backfillClueConvertedOppCodes 回填。
const CONVERTED_CLUE_SEEDS = {
  4: 68,
  17: 220,
  21: 222,
  23: 223,
  25: 224,
  28: 225,
  30: 226,
  56: 227
}
mockClues.forEach((c) => {
  const oppId = CONVERTED_CLUE_SEEDS[c.id]
  if (oppId == null) return
  c.converted = true
  c.convertedOpportunityId = oppId
})

// 业务编号补齐（XS-年月-流水-校验位）
stampBizCode(mockClues, 'clue')

// 演示数据补全：已分配、有效、未转化的线索若无跟进记录，补 2-3 条负责人的跟进。
// 待分配/公海（无负责人）、无效、已转化（跟进已转到商机侧）不补。
// id 取 50 起；运行时自增起点在本块之后按现有最大 id 推算，不与人工新增撞号
{
  const STEPS = [
    [
      '电话',
      '电话联系客户确认需求真实性，客户表示有采购计划，待进一步沟通预算。',
      '约访客户业务负责人'
    ],
    [
      '微信',
      '添加客户对接人微信，获取项目背景资料，需求范围初步明确。',
      '整理需求要点并评估可行性'
    ],
    [
      '面谈',
      '上门拜访客户，了解现有服务商情况与切换意向，客户愿意接受方案比选。',
      '准备初步服务方案'
    ],
    [
      '电话',
      '回访客户业务负责人，确认预算已列入年度计划，采购方式待内部确定。',
      '跟进采购方式与时间节点'
    ],
    [
      '邮件',
      '向客户发送公司资质与同类项目案例，客户表示会转交采购部门参考。',
      '确认客户是否进入供应商比选'
    ]
  ]
  let seedId = 50
  const pad = (v) => String(v).padStart(2, '0')
  const timeOf = (base, n) => {
    const at = new Date(base + (n + 1) * 3 * 86400000)
    return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} 15:00:00`
  }
  mockClues.forEach((c) => {
    if (!c.ownerId || !c.ownerName || c.validStatus === 2 || c.converted) return
    if (mockClueFollows.some((f) => f.clueId === c.id)) return
    const base = Date.parse(String(c.createTime || '2026-08-01 09:00:00').replace(' ', 'T'))
    const count = 2 + (c.id % 2)
    for (let n = 0; n < count; n++) {
      const [followType, content, nextPlan] = STEPS[(c.id + n) % STEPS.length]
      const last = n === count - 1
      mockClueFollows.push({
        id: seedId++,
        clueId: c.id,
        followType,
        content,
        nextPlan,
        // 中间记录的下次跟进时间即下一条记录的时间；末条不预设
        nextFollowTime: last ? null : timeOf(base, n + 1),
        operator: c.ownerName,
        createTime: timeOf(base, n)
      })
    }
  })
}
// 自增起点取现有最大 id 之后：补全种子从 50 起，条数增多后可能越过 100，写死起点会撞号
nextClueFollowId = Math.max(nextClueFollowId, ...mockClueFollows.map((f) => f.id + 1))

/** 线索跟进提醒的待办来源类型 */
const CLUE_FOLLOW_REMINDER_SOURCE = 'clueFollow'
registerReminderCustomerResolver([CLUE_FOLLOW_REMINDER_SOURCE], (reminder) => {
  const clue = mockClues.find(
    (item) => item.id === Number(reminder.sourceTodoId ?? reminder.sourceId)
  )
  return clue?.customerId != null ? getCustomerNameByIdMock(clue.customerId) : ''
})

/** 线索最新一条跟进记录（按跟进时间；种子与新增记录的数组顺序不一致，不能取首条） */
function latestClueFollowOf(clueId) {
  return mockClueFollows
    .filter((f) => f.clueId === clueId)
    .reduce((latest, f) => (!latest || f.createTime > latest.createTime ? f : latest), null)
}

// 跟进提醒：线索的下次跟进时间记在最新一条跟进记录上，填了就派给负责人；
// 作废、已转商机、无负责人的不提醒（转商机后由商机跟进接手）
bindPlanReminder({
  sourceType: CLUE_FOLLOW_REMINDER_SOURCE,
  type: '跟进提醒',
  records: () => mockClues,
  spec: (clue) => {
    if (clue.validStatus === 2 || clue.converted || !clue.ownerId) return null
    // 转商机审批中不能写跟进（addClueFollowMock 会拒绝），也就不派跟进提醒；已派的待办由对账自动关闭
    if (isClueConvertLocked(clue)) return null
    const follow = latestClueFollowOf(clue.id)
    if (!follow?.nextFollowTime) return null
    return {
      deadline: follow.nextFollowTime,
      assigneeId: clue.ownerId,
      assigneeName: clue.ownerName || '',
      content: `线索「${clue.customerName}」需跟进${follow.nextPlan ? `：${follow.nextPlan}` : ''}`,
      project: clue.customerName,
      path: '/clue/list'
    }
  }
})

/**
 * 按线索 ID 取业务编号（供商机「来源线索」配套展示线索编号）
 * 查不到返回空串，与同组 sourceClueName 空值口径一致
 */
export function getClueCodeByIdMock(id) {
  if (id == null) return ''
  const clue = mockClues.find((c) => c.id === Number(id))
  return clue ? clue.code || '' : ''
}

/**
 * 回填种子线索的溯源实体编号快照
 * 由上游模块（合同/招投标）在自身编号补齐后调用：本模块被上游 import，模块体先于上游执行，
 * 此时上游编号尚未生成，故不能在此反查；反向 import 上游还会形成循环依赖。
 * @param sourceType 线索来源类型（3=合同到期 4=投标未中标）
 * @param resolveSource 按溯源实体主键取得编号及客户关联
 */
export function backfillClueSourceRefCodes(sourceType, resolveSource) {
  mockClues.forEach((c) => {
    if (c.sourceType !== sourceType || c.sourceRefId == null) return
    const source = resolveSource(c.sourceRefId)
    c.sourceRefCode = source?.code || ''
    c.customerId ??= source?.customerId ?? null
  })
}

export function backfillClueCustomers(resolveCustomer) {
  for (const clue of mockClues) {
    if (clue.sourceType !== 2 && clue.sourceType !== 1) {
      // 系统衍生线索的 customerId 由 backfillClueSourceRefCodes 从溯源实体回填，彼时客户档案未就绪，
      // 客户单位名快照留空；此处客户档案已就绪，按 customerId 补齐，避免日志/转化读到空名
      if (clue.customerId != null) clue.customerUnitName = getCustomerNameByIdMock(clue.customerId)
      continue
    }
    const customer = resolveCustomer(clue)
    clue.customerId = customer.id
    clue.customerUnitName = customer.name
  }
}

function customerUnitNameOf(clue) {
  return getCustomerNameByIdMock(clue.customerId)
}

/**
 * 回填种子线索的转化商机编号快照
 * 与 backfillClueSourceRefCodes 同因：opportunity.ts 反向 import 本模块，本模块模块体先执行，
 * 顶层反查商机编号会撞上 mockOpportunities 的 TDZ。由 opportunity.ts 在自身编号补齐后调用。
 * 商机编号不可编辑，故落快照不会过期（商机名称可改，走 withConvertedOpportunity 实时派生）。
 * @param resolveCode 按商机主键取其业务编号，取不到返回空串
 */
export function backfillClueConvertedOppCodes(resolveCode) {
  mockClues.forEach((c) => {
    if (c.convertedOpportunityId == null) return
    c.convertedOpportunityCode = resolveCode(c.convertedOpportunityId) || ''
  })
}

// 线索自增 ID：起点取种子最大 id 之后（与 nextClueFollowId 同一处理）
// 种子含 #500-#519 扩充段及其后按最大 id 续号的补样本，写死 100 起，新增约 400 条后会与种子撞号
// 此处之前已完成全部种子并入，之后只有新增接口 unshift
let nextClueId = Math.max(...mockClues.map((c) => c.id)) + 1

/**
 * 按线索分配规则（仅按地域）匹配负责人；客户单位不参与判定
 * @param {string[]} regionPath 线索地区路径
 * @returns {{ownerId:number, ownerName:string}|null} 命中返回负责人，否则 null
 */
function matchClueOwner(regionPath) {
  return matchClueRegionOwner(regionPath)
}

/** 线索负责人去向日志片段的称呼：未命中写法与系统衍生线索日志（addSystemClueMock）一致 */
const CLUE_OWNER_LABELS = { ruleLabel: '地域规则', poolLabel: '公海池' }

/**
 * 作废（标记无效）后恢复、以及首次审核有效时落负责人：判定、写入与日志片段复用 restoreOwner，
 * 与商机 restoreOpportunityMock 同一套调用（D52～D58）。
 * 作废时有负责人且仍启用 → 归还并从此刻重新计时；没有或已停用 → 查线索分配规则，未命中进公海池与待分配。
 * 作废不清负责人，演示种子没有 voidOwnerId 时以当前负责人为作废时负责人
 * @param clue 线索（updateTime 须已刷新为本次操作时间）
 * @returns 日志中的负责人去向片段，如「，归还原负责人张三」
 */
function settleClueRestoreOwner(clue) {
  const decision = resolveRestoreOwner({
    ownerIdAtVoid: 'voidOwnerId' in clue ? clue.voidOwnerId : clue.ownerId,
    isUserActive: isUserActiveMock,
    getUserName: getUserNameByIdMock,
    matchRule: () => matchClueOwner(clue.regionPath)
  })
  applyRestoreOwner(clue, decision, clue.updateTime)
  clue.voidOwnerId = null
  return restoreOwnerSummary(decision, CLUE_OWNER_LABELS)
}

/**
 * 尚未审核有效的爬虫线索（待审核、审核无效）：负责人在审核标记有效时才按规则落定（D74）
 * @param clue 线索
 * @returns 是爬虫线索且审核状态为待审核或审核无效时返回 true
 */
function isCrawlerClueUnaudited(clue) {
  return clue.sourceType === 1 && (clue.auditStatus === 1 || clue.auditStatus === 3)
}

/**
 * 恢复时保持无负责人、待分配（D74）：不查分配规则、不推进轮流计数、不写计时重置时间
 * @param clue 线索
 * @returns 日志中的负责人去向片段，固定为空串（不拼负责人去向）
 */
function keepClueUnassigned(clue) {
  clue.ownerId = null
  clue.ownerName = ''
  clue.assignStatus = 1
  clue.voidOwnerId = null
  return ''
}

/**
 * 把时间文本归一成 YYYY-MM-DD 供日期范围比较
 * 存量数据里混有 toLocaleString 产出的「2026/1/5 09:03:05」，与「2026-07-10 16:00:00」按字符串比会错位
 * @param {string} v 时间文本
 * @returns {string} 归一后的日期键，无法解析返回空串
 */
function toDateKey(v) {
  const m = String(v || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 按查询条件过滤线索列表 */
/** 线索转化状态键：none 未转化 / pending 审批中 / rejected 已驳回 / converted 已转商机 */
function clueConvertStateKey(c) {
  if (c.converted) return 'converted'
  if (isClueConvertLocked(c)) return 'pending'
  if (c.convertApprovalStatus === '已驳回') return 'rejected'
  return 'none'
}

/**
 * 线索列表排序分组：未提交转化的优先处理，其次被驳回待重提，再是审批中，已转商机沉底
 * 与列表「转化状态」列、筛选同用 clueConvertStateKey 口径
 */
const CLUE_CONVERT_SORT_RANK = { none: 0, rejected: 1, pending: 2, converted: 3 }

/**
 * 线索列表比较器：先按转化状态分组，组内按创建时间倒序，同一时间再按 id 倒序兜底
 * 不直接用 id 排：新建线索 id 不一定大于种子 id，按 id 会沉到组底
 */
function compareClueForList(a, b) {
  const rankDiff =
    CLUE_CONVERT_SORT_RANK[clueConvertStateKey(a)] - CLUE_CONVERT_SORT_RANK[clueConvertStateKey(b)]
  return rankDiff || compareCreateTimeDesc(a, b)
}

function filterClues(params = {}) {
  const {
    code,
    customerName,
    customerUnitName,
    contactName,
    contactPhone,
    contactAddress,
    source,
    sourceType,
    assignStatus,
    validStatus,
    ownerId,
    ownerIds,
    creatorName,
    convertState,
    regionPath,
    startTime,
    endTime,
    recentFollowStartTime,
    recentFollowEndTime
  } = params
  return mockClues.filter((c) => {
    // 转化状态筛选：与 clueConvertStateOf 同口径（已转化优先于审批状态）
    if (convertState && clueConvertStateKey(c) !== convertState) return false
    if (code && !matchBizCode(c.code, code)) return false
    if (customerName && !c.customerName.includes(customerName)) return false
    // 所属客户只按客户档案名匹配，与列表「所属客户」列同源；不再兜底线索上的客户名称，
    // 否则未匹配档案的爬虫线索能筛出、列表却显示「-」
    if (customerUnitName && !(customerUnitNameOf(c) || '').includes(customerUnitName)) return false
    if (contactName && !(c.contactName || '').includes(contactName)) return false
    if (contactPhone && !(c.contactPhone || '').includes(contactPhone)) return false
    if (contactAddress && !(c.contactAddress || '').includes(contactAddress)) return false
    if (source && c.source !== source) return false
    // 来源类型筛选：按 sourceType 枚举匹配（爬虫线索不细分平台）
    if (sourceType != null && c.sourceType !== Number(sourceType)) return false
    if (assignStatus != null && c.assignStatus !== Number(assignStatus)) return false
    // 有效性状态筛选：1有效 2无效
    if (validStatus != null && c.validStatus !== Number(validStatus)) return false
    if (ownerId != null && c.ownerId !== Number(ownerId)) return false
    // 负责人多选：命中任一人即匹配；空数组不过滤（与 ownerId 同时传时取交集）
    if (Array.isArray(ownerIds) && ownerIds.length && !ownerIds.map(Number).includes(c.ownerId))
      return false
    // 创建人筛选：按创建人名称精确匹配（含「系统爬虫」「系统」等非人员账户）
    if (creatorName && c.creatorName !== creatorName) return false
    // 所在区域：省市路径前缀匹配（只选省命中全省，选到市精确到市）
    if (!matchRegionPath(c.regionPath, regionPath)) return false
    // 创建时间范围筛选（含止日全天）
    if (startTime && toDateKey(c.createTime) < toDateKey(startTime)) return false
    if (endTime && toDateKey(c.createTime) > toDateKey(endTime)) return false
    const recentFollowTime = getLatestFollowTime(mockClueFollows.filter((f) => f.clueId === c.id))
    if (!matchesFollowTimeRange(recentFollowTime, recentFollowStartTime, recentFollowEndTime))
      return false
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

/**
 * 按客户 ID 查询关联线索，并补齐与线索列表同口径的派生字段（最近跟进时间、客户单位名称、转化状态等）
 * 供客户详情聚合使用：移动端关联线索卡片与线索列表卡片同款，需要这些派生字段
 * @param {number} customerId 客户档案 ID
 */
export function getCluesByCustomerWithDerivedMock(customerId) {
  return getCluesByCustomerMock(customerId).map(withConvertedOpportunity)
}

/**
 * 补齐线索的转化商机名称、客户单位编号与人员工号（实时派生，不落快照）
 * 商机名称可在商机详情编辑，落快照会在改名后静默过期，故每次读取按 id 反查现值；
 * 商机被删/查不到时 getOpportunityName 返回空串，这里归一到 null 与同组空值口径一致。
 * 客户单位编号同样按 customerId 反查——虽然编号不可改（快照不会过期），但走同一处派生
 * 可避开「本模块被 customer.ts 间接引用」的模块执行顺序问题，且无需改动种子字面量。
 * 负责人/创建人工号按 ownerId/creatorId 反查：分配与转移会改 ownerId，落快照会静默过期；
 * 系统爬虫等非人员账户无 ownerId/creatorId，反查得空串，与其姓名列的兜底口径一致。
 * 返回浅拷贝，避免把派生字段写回 mockClues 种子（种子只存 id + 编号快照）。
 * @param {object} clue 线索记录
 */
function withConvertedOpportunity(clue) {
  if (!clue) return clue
  return {
    ...clue,
    // 线索列表转化状态列：未转化 / 转商机审批中 / 转商机已驳回 / 已转商机
    convertStatus: clueConvertStateKey(clue),
    recentFollowTime: getLatestFollowTime(mockClueFollows.filter((f) => f.clueId === clue.id)),
    convertedOpportunityName: clue.convertedOpportunityId
      ? getOpportunityName(clue.convertedOpportunityId) || null
      : null,
    customerUnitCode: getCustomerCodeByIdMock(clue.customerId),
    customerUnitName: customerUnitNameOf(clue),
    customerGrade: getCustomerGradeByIdMock(clue.customerId),
    ownerCode: getUserCodeByIdMock(clue.ownerId),
    ownerDeptName: getUserDepartmentMock(clue.ownerId)?.name || '',
    creatorCode: getUserCodeByIdMock(clue.creatorId),
    // 当前查看人能否提交转商机审批（线索负责人本人或超管），与提交守卫同口径
    convertSubmittable: canSubmitClueConvert(clue),
    hitKeywords: hitKeywordsOf(clue)
  }
}

/**
 * 命中关键词（读取时派生，不落快照）：爬虫线索按来源平台当前配置的采集关键词匹配线索详情。
 * 详情可编辑、平台关键词可改，读取时现算才能与筛选下拉的选项保持一致；非爬虫线索为空数组
 */
function hitKeywordsOf(clue) {
  return clue.sourceType === 1 ? matchCrawlerKeywordsMock(clue.sourcePlatformId, clue.detail) : []
}

/** 通用分页 */
function paginate(list, page = 1, pageSize = 20) {
  const total = list.length
  const start = (page - 1) * pageSize
  return { list: list.slice(start, start + pageSize), pagination: { page, pageSize, total } }
}

/**
 * 获取线索列表（分页，按转化状态分组：未转化 → 已驳回 → 审批中 → 已转商机，组内按创建时间倒序）
 * 口径与商机列表一致：仅展示已分配(assignStatus=2、有负责人)的线索；
 * 待分配线索(assignStatus=1)走「待分配线索」页处理，此处不展示。
 * 同时排除待审核(auditStatus=1)与无效(auditStatus=3)的爬虫线索——这两类在爬虫线索审核页处理。
 */
export function getClueListMock(params = {}) {
  // 超时释放改由系统定时检查统一入口执行（scheduledChecks），列表读取前已跑过
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterClues(params)
    .filter((c) => c.ownerId != null && currentUserCanAccessData(c.ownerId))
    .filter((c) => c.auditStatus !== 1 && c.auditStatus !== 3)
    // 仅已分配线索进入主列表，待分配的在「待分配线索」页手动分配
    .filter((c) => c.assignStatus === 2)
    // 排序须在分页前完成，否则只能排当前页
    .sort(compareClueForList)
  const paged = paginate(list, page, pageSize)
  // 转化商机名称按当页记录实时派生（放分页之后，只反查本页 20 条而非全表）
  return { ...paged, list: paged.list.map(withConvertedOpportunity) }
}

/**
 * 获取线索创建人去重选项（供列表筛选下拉）
 * 默认口径与主列表一致（仅已分配、排除待审核/无效爬虫线索）；
 * scope==='sea' 时取公海池口径（有效 auditStatus===2 且无主、非无效、未转化），供公海页筛选；
 * scope==='pending' 时取线索分配页口径（与 getCluePendingListMock 同一组排除条件）。
 * 按创建人名称去重，含「系统爬虫」「系统」等非人员账户
 * @param {object} params 查询参数，含 scope
 * @returns {string[]} 去重后的创建人名称数组
 */
export function getClueCreatorOptionsMock(params = {}) {
  const { scope } = params || {}
  const notAudited = (c) => c.auditStatus !== 1 && c.auditStatus !== 3
  let source
  if (scope === 'sea') {
    // 与公海页列表共用公海口径
    source = mockClues.filter(isClueInSeaPool)
  } else if (scope === 'pending') {
    // 与线索分配列表共用口径：含转商机审批中排除、只取当前登录人查看范围内的线索
    source = mockClues.filter(isClueOnAssignPage)
  } else {
    source = mockClues.filter((c) => notAudited(c) && c.assignStatus === 2)
  }
  const names = source.filter((c) => c.creatorName).map((c) => c.creatorName)
  return Array.from(new Set(names))
}

/**
 * 线索是否在线索分配页列表内（getCluePendingListMock 与创建人选项 pending 口径共用）：
 * 排除待审核/无效爬虫线索、作废、已转化（负责人已交由商机管理）、转商机审批中（锁定不可分配）；
 * 只取当前登录人分配查看范围内的地区（系统配置 > 线索分配查看范围），超管看全部
 * @param {object} c 线索
 * @returns {boolean} 在分配页列表内返回 true
 */
function isClueOnAssignPage(c) {
  return (
    c.auditStatus !== 1 &&
    c.auditStatus !== 3 &&
    c.validStatus !== 2 &&
    !c.converted &&
    !isClueConvertLocked(c) &&
    clueViewScope.canView(c.regionPath)
  )
}

/**
 * 线索详情 / 跟进记录的读取判定（D75）
 * 公海线索任何人可查看以便认领；负责人在数据范围内可读写；
 * 否则线索在当前登录人的分配页列表内时只读放行；其余抛「无权访问该{label}」
 * @param {object} clue 线索
 * @param {string} label 无权提示中的对象名
 * @returns {boolean} 只读放行返回 true，可读写返回 false
 */
function resolveClueReadOnlyAccess(clue, label) {
  if (isClueInSeaPool(clue) || currentUserCanAccessData(clue.ownerId)) return false
  if (isClueOnAssignPage(clue)) return true
  assertCurrentUserCanAccessData(clue.ownerId, label)
  return false
}

/** 获取线索详情：readOnlyAccess 为 true 表示仅凭分配查看范围只读查看，写操作仍由各接口按负责人校验 */
export function getClueDetailMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  const readOnlyAccess = resolveClueReadOnlyAccess(clue, '线索')
  return { ...withConvertedOpportunity(clue), readOnlyAccess }
}

/**
 * 新增/编辑线索的服务端校验（与录入页编排同口径：客户单位、地区、线索详情必填）
 * 客户单位按编号查档案，只接受审批通过的客户，档案名取档案侧，不采用前端传入的名称。
 * customerName 保留为空字段以兼容历史数据和列表接口，但不再作为线索录入字段。
 * @param {object} data 表单提交值
 * @returns {{customerName, customerId, customerUnitName, regionPath, detail}} 归一后的字段
 */
function validateClueInput(data = {}) {
  // 客户名称已从手工录入字段移除，仅保留空兼容键供历史接口/数据结构使用。
  const customerName = ''
  const regionError = validateRegionPath(data.regionPath)
  if (regionError) throw new Error(regionError)
  const detail = String(data.detail ?? '').trim()
  if (!detail) throw new Error('请输入线索详情')
  if (detail.length > CLUE_FIELD_LIMITS.detail)
    throw new Error(`线索详情不能超过${CLUE_FIELD_LIMITS.detail}个字`)
  let customerId = null
  let customerUnitName = ''
  if (data.customerId == null || data.customerId === '') throw new Error('请选择所属客户')
  const unit = getCustomerOptionsMock().find((c) => c.id === Number(data.customerId))
  if (!unit) throw new Error('所属客户不存在或未审批通过')
  customerId = unit.id
  customerUnitName = unit.name
  const contactName = String(data.contactName ?? '').trim()
  const contactPhone = String(data.contactPhone ?? '').trim()
  const contactAddress = String(data.contactAddress ?? '').trim()
  const attachments = Array.isArray(data.attachments)
    ? normalizeClueAttachments(data.attachments)
    : []
  // 与商机同规则（字段定义 2301/2302、商机 CONTACT_PHONE_RE）；线索里两项仍为选填
  if (contactName.length > CLUE_FIELD_LIMITS.contactName) {
    throw new Error(`联系人姓名不能超过${CLUE_FIELD_LIMITS.contactName}个字`)
  }
  if (contactPhone && !CLUE_CONTACT_PHONE_RE.test(contactPhone)) {
    throw new Error('联系人电话格式不正确')
  }
  if (contactAddress.length > 200) throw new Error('联系人地址不能超过200个字')
  return {
    customerName,
    customerId,
    customerUnitName,
    contactName,
    contactPhone,
    contactAddress,
    attachments,
    regionPath: [...data.regionPath],
    detail
  }
}

/**
 * 手工录入线索
 * 来源固定为「手工录入」(sourceType=2)；负责人和创建人均取当前登录人，
 * 负责人所属部门通过 ownerId 从人员组织架构实时派生。
 */
export function addClueMock(data) {
  // 校验全部先行，不通过不占用编号、不触发分配轮转
  const input = validateClueInput(data)
  // 字典页开启唯一性的字段：提交时对已有线索查重
  assertUniqueFields(CLUE_FORM_LOC, { ...data, ...input }, mockClues)
  const me = currentUser()
  const regionPath = input.regionPath
  const now = nowDateTime()
  const clueId = nextClueId++
  const newClue = {
    id: clueId,
    code: nextBizCode('clue', clueId, now),
    customerId: input.customerId,
    // 手工录入不再保存客户名称，客户单位档案名是唯一客户标识。
    customerName: '',
    // 客户单位档案名：按客户编号取档案名（客户单位录入必填）
    customerUnitName: input.customerUnitName,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    contactAddress: input.contactAddress,
    attachments: input.attachments,
    regionPath,
    detail: input.detail,
    source: '手工录入',
    sourceType: 2,
    // 非爬虫来源不关联爬虫平台
    sourcePlatformId: null,
    ownerId: me.id,
    ownerName: me.id != null ? me.name : '',
    assignStatus: me.id != null ? 2 : 1,
    // 手工录入线索无需审核
    auditStatus: null,
    invalidReason: '',
    // 新录入线索默认有效
    validStatus: 1,
    converted: false,
    convertedOpportunityId: null,
    convertedOpportunityCode: null,
    // 创建人取当前登录人（通用方案 A），不采用前端传值
    creatorId: me.id,
    creatorName: me.name,
    createTime: now,
    updateTime: now
  }
  mockClues.unshift(newClue)
  // 记录新增操作日志
  recordAudit({
    entityType: 'clue',
    entityId: newClue.id,
    entityName: newClue.customerUnitName,
    action: 'create',
    summary: `新增线索「${newClue.customerUnitName}」，负责人为当前登录人「${newClue.ownerName || '待关联人员'}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newClue,
    createMethod: clueCreateMethod(newClue)
  })
  return newClue
}

/**
 * 爬虫抓取线索入库（爬虫服务回传抓取结果时调用）
 * 来源平台须存在且已启用：停用平台不再接收线索。入库为待审核（auditStatus=1）、未分配，
 * 来源文案取平台名称，创建人为「系统爬虫」；公告客户名称唯一匹配已生效档案时关联客户单位。
 * @param data { platformId, customerName, regionPath?, detail }
 */
export function ingestCrawlerClueMock(data = {}) {
  const platform = getCrawlerPlatformByIdMock(data.platformId)
  if (!platform) throw new Error('来源平台不存在')
  if (platform.status !== 1) throw new Error(`平台「${platform.name}」已停用，不再接收线索`)
  const customerName = String(data.customerName ?? '').trim()
  if (!customerName) throw new Error('请填写客户名称')
  const customers = getCustomerOptionsMock().filter((customer) => customer.name === customerName)
  const customerId = customers.length === 1 ? customers[0].id : null
  const now = nowDateTime()
  const clueId = nextClueId++
  const newClue = {
    id: clueId,
    code: nextBizCode('clue', clueId, now),
    customerId,
    customerName,
    customerUnitName: getCustomerNameByIdMock(customerId),
    regionPath: Array.isArray(data.regionPath) ? [...data.regionPath] : [],
    detail: String(data.detail ?? ''),
    source: platform.name,
    sourceType: 1,
    sourcePlatformId: platform.id,
    // 爬虫回传的公告文件/页面截图随线索一并留存，供详情页预览或下载
    attachments: normalizeClueAttachments(data.attachments),
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    // 爬虫线索先进审核页，审核有效后才按线索分配规则分配
    auditStatus: 1,
    invalidReason: '',
    validStatus: 1,
    converted: false,
    convertedOpportunityId: null,
    convertedOpportunityCode: null,
    convertedOpportunityName: null,
    sourceRefId: null,
    sourceRefName: '',
    sourceRefCode: '',
    creatorId: null,
    creatorName: '系统爬虫',
    createTime: now,
    updateTime: now
  }
  mockClues.unshift(newClue)
  recordAudit({
    entityType: 'clue',
    entityId: newClue.id,
    entityName: newClue.customerName,
    action: 'create',
    summary: `爬虫抓取线索「${newClue.customerName}」（来源平台：${platform.name}）`,
    data: newClue,
    // 爬虫服务回传触发，不是当时恰好登录的人操作的
    createMethod: clueCreateMethod(newClue),
    operator: SYSTEM_OPERATOR
  })
  return withConvertedOpportunity(newClue)
}

// 系统定时检查：线索超时释放（读取待办与线索/商机等相关列表前统一执行，不依赖打开某个页面）
registerScheduledCheck(() => scanStaleCluesMock(mockClues, mockClueFollows))

// 平台列表的线索数：按来源平台编号统计（含待审核、无效、已转化，口径为「该平台抓取过的线索」）
bindCrawlerClueCounter(
  (platformId) => mockClues.filter((c) => c.sourcePlatformId === platformId).length
)

/**
 * 编辑线索基本信息
 * 仅更新客户单位/地区/线索详情 4 个基本字段，
 * 不触发地域自动分配、不改动负责人/来源/分配状态/审核状态；
 * 已转商机的线索不可编辑；公海池中的线索仅超级管理员可编辑。按字段级 diff 记录编辑操作日志。
 * @param {number} id 线索 ID
 * @param {Object} data 待更新的基本字段
 * @returns {Object} 更新后的线索
 */
export function updateClueMock(id, data = {}) {
  // 统一按数值编号查找一次，避免字符串编号误报「线索不存在」
  const clue = mockClues.find((c) => c.id === Number(id))
  if (!clue) throw new Error('线索不存在')
  // 公海线索：超管可直接编辑，其他人认领后才能编辑；旁路请求同样拒绝
  if (isClueInSeaPool(clue) && !isSuperAdmin()) throw new Error('该线索在公海池中，认领后才能编辑')
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  if (clue.converted) throw new Error('该线索已转化为商机，不可编辑')
  if (isClueConvertLocked(clue)) throw new Error('该线索转商机审批中，不可编辑')
  if (clue.validStatus === 2) throw new Error('该线索已作废，不可编辑')
  // 未改动客户单位时沿用已关联档案（关联后客户又进入变更审批不影响线索编辑）
  const keepUnit =
    data.customerId != null &&
    clue.customerId != null &&
    Number(data.customerId) === clue.customerId
  // 客户单位现在是必填；编辑时如果表单沿用原档案，仍把原编号送入统一校验。
  const input = validateClueInput(keepUnit ? { ...data, customerId: clue.customerId } : data)
  if (keepUnit) {
    input.customerId = clue.customerId
    input.customerUnitName = customerUnitNameOf(clue)
  }
  // 字典页开启唯一性的字段：按合并后的记录对已有线索查重（排除自身）
  assertUniqueFields(CLUE_FORM_LOC, { ...clue, ...data, ...input }, mockClues, clue.id)
  const regionPath = input.regionPath
  // 变更前快照（仅取参与 diff 的字段，region 用数组值供格式化器顿号拼接）
  const before = {
    customerName: clue.customerName,
    customerUnitName: clue.customerUnitName,
    contactName: clue.contactName || '',
    contactPhone: clue.contactPhone || '',
    contactAddress: clue.contactAddress || '',
    attachments: clue.attachments || [],
    region: clue.regionPath,
    detail: clue.detail
  }
  // 落库更新（客户单位始终来自已审批客户档案）
  clue.customerId = input.customerId
  clue.customerName = ''
  clue.customerUnitName = input.customerUnitName
  clue.contactName = input.contactName
  clue.contactPhone = input.contactPhone
  clue.contactAddress = input.contactAddress
  clue.attachments = input.attachments
  clue.regionPath = regionPath
  clue.detail = input.detail
  clue.updateTime = nowDateTime()
  // 字段级 diff 操作日志（无变化则不记录）
  recordUpdate('clue', clue.id, clue.customerUnitName, before, {
    customerName: clue.customerName,
    customerUnitName: clue.customerUnitName,
    contactName: clue.contactName,
    contactPhone: clue.contactPhone,
    contactAddress: clue.contactAddress,
    attachments: clue.attachments || [],
    region: clue.regionPath,
    detail: clue.detail
  })
  return { ...clue }
}

/**
 * 按优先负责人分配：本人在职给本人；已离职（账号禁用）按部门负责人逐级上溯取在职上级
 * @param {number|null} userId 优先负责人 ID，未传返回 null
 * @param {string} label 日志里对该人员的称呼（如「市场人员」）
 * @returns {{ownerId:number, ownerName:string, note:string}|null} 整条链无在职人员返回 null
 */
function resolvePreferredOwner(userId, label = '负责人') {
  if (userId == null) return null
  if (isUserActiveMock(userId)) {
    return { ownerId: Number(userId), ownerName: getUserNameByIdMock(userId), note: '' }
  }
  const superior = resolveActiveSuperiorMock(userId)
  if (!superior) return null
  const name = getUserNameByIdMock(userId)
  return { ...superior, note: `（原${label}${name}已停用，转其上级）` }
}

/**
 * 系统衍生线索入口（合同到期 sourceType=3 / 投标未中标 sourceType=4 等自动生成）
 * 传了 meta.preferOwnerId 先按人分配（离职转上级），否则或整条链无在职人员时走地域自动分配：
 * 命中→已分配；未命中/无地区→待分配（转入公海池，同时出现在线索分配中，
 * 由该地区的分配查看人（未匹配时为默认查看人）或超级管理员指派）。
 * @param {Object} data 已由字段转换引擎组装好的线索字段（customerName/regionPath/detail）
 * @param {Object} meta { source 来源文案, sourceType 来源类型码(3合同到期/4投标未中标), sourceTypeText 日志用来源说明,
 *   preferOwnerId 优先负责人 ID, preferOwnerLabel 优先负责人称呼 }
 * @returns {Object} 新生成的线索
 */
export function addSystemClueMock(data, meta = {}) {
  const regionPath = Array.isArray(data.regionPath) ? data.regionPath : []
  const customer =
    data.customerId != null
      ? getCustomerOptionsMock().find((item) => item.id === Number(data.customerId))
      : null
  const customerName = data.customerName || customer?.name || ''
  // 指定了优先负责人（如合同到期取市场人员）先按人分配，找不到在职人员才退回地域规则
  const preferred = resolvePreferredOwner(meta.preferOwnerId, meta.preferOwnerLabel)
  const matched = preferred || matchClueOwner(regionPath)
  const now = nowDateTime()
  const clueId = nextClueId++
  const newClue = {
    id: clueId,
    code: nextBizCode('clue', clueId, now),
    customerId: data.customerId ?? null,
    customerName,
    // 客户单位档案名：合同到期/投标未中标衍生线索传了 customerId(customerName 即档案名)则带出，
    // 来源项目无所属客户则留空，转商机时补选
    customerUnitName: data.customerId != null ? customerName : '',
    contactName: data.contactName || '',
    contactPhone: data.contactPhone || '',
    contactAddress: data.contactAddress || '',
    regionPath,
    detail: data.detail || '',
    source: meta.source || data.source || '系统衍生',
    sourceType: meta.sourceType || 3,
    // 非爬虫来源不关联爬虫平台
    sourcePlatformId: null,
    // 溯源实体：合同到期=合同ID/名称，投标未中标=招投标项目ID/名称
    sourceRefId: meta.sourceRefId ?? null,
    sourceRefName: meta.sourceRefName || '',
    // 编号快照由上游创建时一并传入（上游此刻已有自身 code，无需反查）
    sourceRefCode: meta.sourceRefCode || '',
    ownerId: matched ? matched.ownerId : null,
    ownerName: matched ? matched.ownerName : '',
    assignStatus: matched ? 2 : 1,
    // 自动分到人时从分配时间重新计时（D57，与手动分配、认领同一 claimTime 机制）
    claimTime: matched ? now : null,
    auditStatus: null,
    invalidReason: '',
    // 系统衍生线索默认有效
    validStatus: 1,
    converted: false,
    convertedOpportunityId: null,
    convertedOpportunityCode: null,
    // 系统衍生线索无创建人：creatorId 置空与另三条系统衍生种子口径一致。
    // 原写 creatorId: 1 会让创建人显示「系统」却携带 id=1（超级管理员）的工号，
    // 姓名与工号分属两个主体；「系统」不是人员，本就没有工号
    creatorId: null,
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
    summary: `${meta.sourceTypeText || '系统'}生成线索「${newClue.customerName}」${matched ? `，自动分配给${newClue.ownerName}${matched.note || ''}` : '，未命中地域规则转入公海池'}`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newClue,
    // 合同到期扫描 / 未中标归因按规则自动生成，操作人记系统
    createMethod: clueCreateMethod(newClue),
    operator: SYSTEM_OPERATOR
  })
  return newClue
}

/**
 * 标记线索无效（替代删除的作废操作）
 * 线索保留在列表并置 validStatus=2 + 无效原因；已转商机的线索不可作废。
 * @param {number} id 线索 ID
 * @param {Object} data { invalidReason 作废原因(必填，自由填写) }
 */
export function voidClueMock(id, data = {}) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 与编辑同口径：按线索负责人做数据范围校验
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  if (clue.converted) throw new Error('该线索已转化为商机，不可作废')
  if (isClueConvertLocked(clue)) throw new Error('该线索转商机审批中，不可作废')
  if (clue.validStatus === 2) throw new Error('该线索已是无效状态')
  const reason = (data.invalidReason || '').trim()
  if (!reason) throw new Error('请填写作废原因')
  const before = { ...clue }
  clue.validStatus = 2
  clue.invalidReason = reason
  // 留存作废那一刻的负责人：恢复时据此判断归还原负责人还是按分配规则处理（D58，与商机同名字段）
  clue.voidOwnerId = clue.ownerId ?? null
  clue.updateTime = nowDateTime()
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `作废线索（${reason}）`,
    before,
    after: clue
  })
  return true
}

/**
 * 关闭某合同尚未转化的到期线索（合同顺延审批通过时由系统调用）
 * 只处理来源为「合同到期」且指向该合同、未转化、不在转商机审批中、仍有效的线索。
 * @param {number} contractId 合同 ID
 * @param {string} reason 无效原因
 * @returns {number} 关闭条数
 */
export function closeContractExpiryCluesMock(contractId, reason) {
  const targets = mockClues.filter(
    (c) =>
      c.sourceType === 3 &&
      c.sourceRefId === contractId &&
      !c.converted &&
      !isClueConvertLocked(c) &&
      c.validStatus !== 2
  )
  for (const clue of targets) {
    const before = { ...clue }
    clue.validStatus = 2
    clue.invalidReason = reason
    // 留存关闭那一刻的负责人，恢复有效时据此判定去向（D58）
    clue.voidOwnerId = clue.ownerId ?? null
    clue.updateTime = nowDateTime()
    recordAudit({
      entityType: 'clue',
      entityId: clue.id,
      entityName: clue.customerUnitName || clue.customerName || '',
      action: 'action',
      summary: `作废线索（${reason}）`,
      before,
      after: clue,
      operator: SYSTEM_OPERATOR
    })
  }
  return targets.length
}

/** 恢复线索有效（无效线索 → 有效，清空无效原因） */
export function restoreClueMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 与编辑同口径：按线索负责人做数据范围校验
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  if (clue.validStatus !== 2) throw new Error('该线索非无效状态，无需恢复')
  const before = { ...clue }
  clue.validStatus = 1
  clue.invalidReason = ''
  clue.updateTime = nowDateTime()
  // 负责人去向按作废时留存的负责人判定（D58）：仍启用则归还并重新计时，否则走线索分配规则。
  // 尚未审核有效的爬虫线索（待审核、审核无效）不落负责人（D74）：保持无负责人、待分配，
  // 不推进轮流计数，等审核有效时再按规则分配；日志不拼负责人去向
  const ownerPart = isCrawlerClueUnaudited(clue)
    ? keepClueUnassigned(clue)
    : settleClueRestoreOwner(clue)
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `恢复线索有效${ownerPart}`,
    before,
    after: clue
  })
  return true
}

/**
 * 线索分配列表（显示全量参与分配的线索，分页）
 * 含已分配与待分配线索，供管理员统一调整负责人；可选按 assignStatus 筛选。
 * 排除：待审核(auditStatus=1)、无效(auditStatus=3)、无效性(validStatus=2)、
 * 已转化(converted=true)、转商机审批中的线索——这些不参与分配。已转化线索的负责人已与商机脱钩，
 * 与 updateClueMock/voidClueMock 的 converted 锁定口径保持一致。
 */
export function getCluePendingListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  // 透传 assignStatus 做可选筛选（不传则含已分配+待分配全量）
  const list = filterClues(params)
    .filter(isClueOnAssignPage)
    .sort((a, b) => b.id - a.id)
  // 客户单位编号派生：本页列表列虽未编排该列，但导出与主列表共用 clueRefCodeColumns，
  // 不派生会让导出的「客户单位编号」整列空白
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withConvertedOpportunity)
  return paged
}

/**
 * 线索是否可参与分配（与线索分配列表同口径）：审核有效（非爬虫线索无审核态）、未转化、未作废
 * @returns 不可分配的原因，可分配返回空串
 */
function assignBlockReason(clue) {
  if (clue.converted) return '该线索已转化为商机，不可分配'
  if (isClueConvertLocked(clue)) return '该线索转商机审批中，不可分配'
  if (clue.validStatus === 2) return '该线索已作废，不可分配'
  if (clue.auditStatus === 1) return '该爬虫线索尚未审核，不可分配'
  if (clue.auditStatus === 3) return '该爬虫线索审核无效，不可分配'
  return ''
}

/**
 * 越权分配提示（D60、D76）：只显示线索编号，不向越权人透露客户名称
 * @param clue 线索
 * @returns 提示文案
 */
function clueAssignOutOfScopeMessage(clue) {
  return `线索「${clue.code}」不在您的分配查看范围内，不可分配`
}

/**
 * 手动分配线索负责人
 * 负责人须存在且已启用，姓名取档案（不采用前端传入的 ownerName）
 */
export function assignClueMock(id, ownerId, _ownerName) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 查看范围校验（D60）：只能分配当前登录人在「线索分配查看范围」内能看到的线索，超管不受限；
  // 绕过列表直接请求的越权分配在此拒绝，先于状态校验，不向越权人透露线索状态和名称
  if (!clueViewScope.canView(clue.regionPath)) {
    // 带 outOfScope 标记：批量失败明细据此只显示线索编号（D76）
    throw Object.assign(new Error(clueAssignOutOfScopeMessage(clue)), { outOfScope: true })
  }
  const blocked = assignBlockReason(clue)
  if (blocked) throw new Error(blocked)
  // 调整负责人不能选回原负责人：负责人没变化不记分配日志、不刷新更新时间
  if (clue.ownerId != null && Number(clue.ownerId) === Number(ownerId)) {
    throw new Error('新负责人不能与原负责人相同')
  }
  const name = assertActiveUser(ownerId, '负责人')
  const before = { ...clue }
  clue.ownerId = Number(ownerId)
  clue.ownerName = name
  clue.assignStatus = 2
  clue.updateTime = nowDateTime()
  // 分配、调整负责人从分配时间重新计时（D57，与认领同一 claimTime 机制）
  clue.claimTime = clue.updateTime
  // 记录手动分配操作日志（操作类型「分配」，与商机分配/认领同口径，系统操作日志页按「分配」可筛出）
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'assign',
    summary: `手动分配线索给${clue.ownerName}`,
    before,
    after: clue
  })
  return true
}

/**
 * 批量逐条执行：单条失败不中断、不回滚已成功的，结束后汇总「成功 N 条、失败 M 条及原因」
 * @param {number[]} ids 线索 ID 列表
 * @param {(id:number)=>void} fn 单条动作，失败抛错
 * @returns {{count:number, failCount:number, failures:{id,name,reason}[]}}
 */
function runBatch(ids, fn) {
  const failures = []
  let count = 0
  for (const id of Array.isArray(ids) ? ids : []) {
    try {
      fn(id)
      count++
    } catch (e) {
      // 失败明细名称取所属客户（客户档案当前名称），与列表、确认框同口径；未关联档案时取线索编号。
      // 越权分配失败只取线索编号，不向越权人透露客户名称（D76）
      const clue = mockClues.find((c) => c.id === id)
      const label = clue && (e?.outOfScope ? clue.code : customerUnitNameOf(clue) || clue.code)
      const name = label || `线索${id}`
      failures.push({ id, name, reason: e?.message || '操作失败' })
    }
  }
  return { count, failCount: failures.length, failures }
}

/** 批量分配线索负责人（逐条走 assignClueMock，同样校验查看范围、重新计时；返回成功/失败明细） */
export function batchAssignClueMock(ids = [], ownerId, ownerName) {
  // 负责人不可用时整批都会失败，先行拦截给出一条明确提示
  assertActiveUser(ownerId, '负责人')
  // 负责人已是所选人员、且本可分配的线索跳过（无需改动，不算失败、不记日志），其余逐条分配。
  // 不可分配的（越权、已转商机、审批中、作废、未审核）仍走分配并报出原因，不能被当成「无需改动」吞掉
  const list = Array.isArray(ids) ? ids : []
  const unchanged = list.filter((id) => {
    const clue = mockClues.find((c) => c.id === id)
    return (
      !!clue &&
      clueViewScope.canView(clue.regionPath) &&
      !assignBlockReason(clue) &&
      clue.ownerId != null &&
      Number(clue.ownerId) === Number(ownerId)
    )
  })
  const result = runBatch(
    list.filter((id) => !unchanged.includes(id)),
    (id) => assignClueMock(id, ownerId, ownerName)
  )
  return { ...result, skipped: unchanged.length }
}

/**
 * 按分配规则推荐负责人（线索分配页单条分配时预填）
 * 与自动分配同一匹配口径（取最精确的一行、跳过停用人员），但走只读预览：不推进轮流计数，
 * 否则每打开一次分配抽屉，后续自动分配的轮次就往后挪一位。
 * 爬虫线索与其余线索统一走线索分配规则。
 * @param {number} id 线索 ID
 * @returns {{ownerId:number, ownerName:string}|null} 未命中返回 null
 */
export function recommendClueOwnerMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  return previewClueRegionOwner(clue.regionPath) || null
}

/** 获取线索跟进记录（按创建时间倒序） */
export function getClueFollowListMock(clueId) {
  const clue = mockClues.find((c) => c.id === Number(clueId))
  if (!clue) throw new Error('线索不存在')
  // 与详情同口径放行查看（公海、数据范围内、分配页只读）；添加跟进仍按负责人校验
  resolveClueReadOnlyAccess(clue, '线索跟进记录')
  return mockClueFollows
    .filter((f) => f.clueId === clueId)
    .sort((a, b) => (a.createTime < b.createTime ? 1 : -1))
}

/** 添加线索跟进记录 */
export function addClueFollowMock(data) {
  const clue = mockClues.find((c) => c.id === data.clueId)
  if (!clue) throw new Error('线索不存在')
  assertCurrentUserCanAccessData(clue.ownerId, '线索')
  // 转商机审批在途锁定：不可添加跟进，与详情页隐藏「添加跟进记录」同一口径
  if (isClueConvertLocked(clue)) throw new Error('该线索转商机审批中，不可添加跟进记录')
  // 与跟进弹窗同口径：跟进方式必选且在可选值内，内容 10-1000 字
  const followType = String(data.followType ?? '').trim()
  if (!followType) throw new Error('请选择跟进方式')
  if (!CLUE_FOLLOW_TYPES.includes(followType)) throw new Error(`跟进方式「${followType}」不合法`)
  const content = String(data.content ?? '')
  if (!content.trim()) throw new Error('请输入跟进内容')
  const { min, max } = CLUE_FOLLOW_CONTENT_RANGE
  if (content.length < min || content.length > max) throw new Error(`跟进内容长度为${min}-${max}字`)
  const now = nowDateTime()
  const newFollow = {
    id: nextClueFollowId++,
    clueId: data.clueId,
    followType,
    content,
    nextPlan: data.nextPlan || '',
    nextFollowTime: data.nextFollowTime || null,
    // 跟进人取当前登录人（通用方案 A）
    operator: currentUser().name,
    createTime: now
  }
  // 本次跟进兑现了上一次的跟进计划：关闭旧跟进提醒；填了新的下次跟进时间，下次对账按新时间重派
  fulfillPlanReminderMock(CLUE_FOLLOW_REMINDER_SOURCE, clue.id, data.nextFollowTime)
  mockClueFollows.unshift(newFollow)
  clue.updateTime = now
  // 记录跟进操作日志（截断过长内容，仅留摘要）
  const brief =
    newFollow.content.length > 30 ? `${newFollow.content.slice(0, 30)}…` : newFollow.content
  recordAudit({
    entityType: 'clueFollow',
    entityId: clue.id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `${newFollow.followType}跟进：${brief}`,
    // 跟进内容快照：摘要截断后，明细里仍可见完整的跟进方式/内容/下次计划
    data: newFollow
  })
  return newFollow
}

/**
 * 执行线索转商机（转商机审批通过时由 clueConvertApproval 经适配器调用，无独立端点）
 * 生成商机并带出客户/地区/负责人，来源标记为「线索转化」(source=5) 并追溯来源线索；
 * 线索详情写入商机首条跟进记录留存；线索标记为已转化，不可重复转化。
 * 转化动作的日志由审批处理统一记一条，这里不另记
 * @param clue 线索本体引用
 * @param unit 申请单定格的客户单位 { customerId, customerUnitName }（已按档案校验）
 * @returns {{opportunityId:number, opportunityName:string}}
 */
function executeClueConvert(clue, { customerId, customerUnitName, opportunityFields = {} }) {
  // 在途期间线索已锁定，此处兜底复核一次（负责人停用等由 addOpportunityMock 的负责人校验拦下）
  if (clue.converted) throw new Error('该线索已转化为商机，不可重复转化')
  if (clue.validStatus === 2) throw new Error('该线索已作废，不可转商机')
  if (!clue.ownerId) throw new Error('该线索尚未分配负责人，不可转商机')
  // 复用商机新增逻辑：指定负责人（沿用线索负责人）走「指定优先」分支，不再按商机规则重新分配；
  // 线索列表只收已分配线索（assignStatus=2），故可转商机的线索必有负责人
  // 商机字段以审批申请单快照为准；客户档案、来源线索和负责人由系统强制回写。
  const opp = addOpportunityMock({
    ...opportunityFields,
    name: opportunityFields.name || `${customerUnitName || clue.customerUnitName}（线索转化）`,
    customerId,
    customerName: customerUnitName || clue.customerUnitName || clue.customerName,
    source: 5,
    sourceClueId: clue.id,
    sourceClueName: clue.customerUnitName || clue.customerName || '',
    // 溯源实体随线索带到商机：合同到期(3)→关联合同、投标未中标(4)→关联招投标项目，供商机追溯原始实体
    sourceRefType: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceType : null,
    sourceRefId: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefId : null,
    sourceRefName: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefName : '',
    // 溯源编号快照随线索一并带入商机，商机详情展示编号而非裸主键
    sourceRefCode: clue.sourceType === 3 || clue.sourceType === 4 ? clue.sourceRefCode : '',
    ownerId: clue.ownerId,
    ownerName: clue.ownerName
  })
  // 商机已建成：先回写线索并标记已转化——此后再抛错会让审批单停在审批中，重点通过会重复建商机
  clue.customerId = customerId
  clue.customerUnitName = customerUnitName
  clue.converted = true
  clue.convertedOpportunityId = opp.id
  clue.convertedOpportunityCode = opp.code
  // 线索详情写入商机首条跟进记录（附带信息，写入失败不阻断转化，详情仍留在线索上）
  // 走系统写入：不按审批人的数据范围校验，否则审批人看不到线索负责人数据时首条跟进会被悄悄丢掉
  if (clue.detail) {
    try {
      addSystemFollowMock({
        opportunityId: opp.id,
        followType: '线索转化',
        content: clue.detail,
        nextPlan: '',
        nextFollowTime: null
      })
    } catch {
      /* 商机阶段或转招投标审批锁不允许写跟进时跳过，不影响已生成的商机 */
    }
  }
  return { opportunityId: opp.id, opportunityName: opp.name }
}

// 注册转商机审批适配器：审批通过时回调 executeClueConvert；客户单位按档案校验（仅审批通过的客户）
registerClueConvertTarget({
  find: (id) => mockClues.find((c) => c.id === Number(id)),
  convert: executeClueConvert,
  findDuplicates: (customerId, contactName) =>
    findOpportunityDuplicatesMock({ customerId, contactName }),
  customerUnitOf: (customerId) =>
    getCustomerOptionsMock().find((c) => c.id === Number(customerId)) || null
})

/** 已有专属种子申请单（已转化 / 审批中 / 已驳回）的线索，在途种子不再重复生成 */
const CONVERT_SEED_EXCLUDED_CLUE_IDS = [4, 13, 17, 19, 21, 23, 25, 28, 30, 56, 58, 59, 61, 65]

/** 在途申请单种子候选：已关联客户、有负责人、有效、非爬虫待审/无效、尚未发起过转商机 */
function isInflightConvertSeedCandidate(clue) {
  return (
    clue.customerId != null &&
    !!clue.ownerId &&
    clue.validStatus !== 2 &&
    clue.auditStatus !== 1 &&
    clue.auditStatus !== 3 &&
    !clue.converted &&
    clue.convertApprovalStatus == null &&
    !CONVERT_SEED_EXCLUDED_CLUE_IDS.includes(clue.id)
  )
}

// 演示种子：超管名下 1 条审批中（#13）、1 条已驳回（#19），提交人取线索负责人；
// 已转化线索（CONVERTED_CLUE_SEEDS）各配一张已通过申请单，审批时间取生成商机的创建时间
seedClueConvertApprovals([
  {
    clueId: 4,
    submitter: getUserNameByIdMock(mockClues.find((c) => c.id === 4)?.ownerId),
    submitTime: '2026-08-05 16:40:00',
    customerId: 4,
    customerUnitName: mockClues.find((c) => c.id === 4)?.customerUnitName || '',
    approve: { comment: '需求明确，同意转商机', time: '2026-08-06 09:30:00', opportunityId: 68 }
  },
  {
    clueId: 13,
    submitter: getUserNameByIdMock(5),
    submitTime: '2026-11-03 10:20:00',
    customerId: 5,
    customerUnitName: mockClues.find((c) => c.id === 13)?.customerUnitName || ''
  },
  {
    clueId: 19,
    submitter: getUserNameByIdMock(mockClues.find((c) => c.id === 19)?.ownerId),
    submitTime: '2026-11-02 14:05:00',
    customerId: 9,
    customerUnitName: mockClues.find((c) => c.id === 19)?.customerUnitName || '',
    reject: { comment: '客户需求尚未确认预算来源，请补充跟进后再提交', time: '2026-11-02 17:30:00' }
  },
  // 超管「我的线索」转商机已驳回样本 #58 #59 #61（客户见 clue.seed.ts 的 EXTRA_CLUE_CUSTOMER_IDS）
  ...[
    [58, '2026-10-28 10:10:00', '2026-10-28 16:30:00', '集团预算尚未批复，请确认资金来源后再提交'],
    [
      59,
      '2026-10-30 14:20:00',
      '2026-10-31 09:40:00',
      '改造范围与现有系统边界不清，请补充需求调研后再提交'
    ],
    [
      61,
      '2026-11-04 09:30:00',
      '2026-11-04 15:50:00',
      '各项目部数据口径未统一，客户决策人尚未明确，请继续跟进'
    ]
  ].map(([clueId, submitTime, rejectTime, comment]) => {
    const clue = mockClues.find((item) => item.id === clueId)
    return {
      clueId,
      submitter: getUserNameByIdMock(clue?.ownerId),
      submitTime,
      customerId: clue?.customerId,
      customerUnitName: clue?.customerUnitName || '',
      reject: { comment, time: rejectTime }
    }
  }),
  ...[
    [17, 220, '2026-08-20 10:20:00', '2026-08-21 09:10:00'],
    [21, 222, '2026-08-23 10:00:00', '2026-08-24 16:20:00'],
    [23, 223, '2026-08-24 11:10:00', '2026-08-25 15:40:00'],
    [25, 224, '2026-08-26 09:20:00', '2026-08-27 14:10:00'],
    [28, 225, '2026-08-27 13:30:00', '2026-08-28 10:00:00'],
    [30, 226, '2026-08-28 15:00:00', '2026-08-29 11:20:00'],
    [56, 227, '2026-09-15 13:40:00', '2026-09-16 10:00:00']
  ].map(([clueId, opportunityId, submitTime, handleTime]) => {
    const clue = mockClues.find((item) => item.id === clueId)
    return {
      clueId,
      submitter: getUserNameByIdMock(clue?.ownerId),
      submitTime,
      customerId: clue?.customerId,
      customerUnitName: clue?.customerUnitName || '',
      approve: { comment: '客户需求和预算已确认，同意转商机', time: handleTime, opportunityId }
    }
  }),
  ...buildInflightConvertSeeds(9)
])

/**
 * 生成在途（审批中）申请单种子规格：按线索顺序取前 limit 条候选，提交时间自 startDay 日起逐日前移
 * @param limit 最多生成条数
 * @param startDay 首条的提交日（2026-11-DD）
 * @param liveUnitName 为 true 时按 customerId 实时查客户名，并只保留客户已审批通过的线索
 *   （审批通过时 customerUnitOf 只认已通过客户，否则演示点「通过」会报错）；
 *   仅可在 customer.ts 初始化完成后使用，模块加载期调用会撞 customer ↔ clue 循环的 TDZ；
 *   否则取线索上的快照名、不校验客户状态
 */
function buildInflightConvertSeeds(limit, startDay = 9, liveUnitName = false) {
  const approvedCustomerIds = liveUnitName
    ? new Set(getCustomerOptionsMock().map((c) => c.id))
    : null
  return mockClues
    .filter(isInflightConvertSeedCandidate)
    .filter((clue) => !approvedCustomerIds || approvedCustomerIds.has(Number(clue.customerId)))
    .slice(0, limit)
    .map((clue, index) => ({
      clueId: clue.id,
      submitter: getUserNameByIdMock(clue.ownerId),
      submitTime: `2026-11-${String(startDay - index).padStart(2, '0')} 09:30:00`,
      customerId: clue.customerId,
      // 合同到期/投标未中标线索的 customerId 由回填补上，快照名可能为空，补种时改查实时客户名
      customerUnitName:
        (liveUnitName ? customerUnitNameOf(clue) : '') || clue.customerUnitName || ''
    }))
}

let inflightSeeded = false

/**
 * 补种在途转商机申请单：须在 customer.ts 的 backfillClueCustomers 之后调用，
 * 此时爬虫/手工线索的 customerId 才补齐，候选池才完整；已发起过的线索由候选条件自动排除。
 * 只执行一次，重复调用直接返回，避免在途单越积越多
 */
export function seedInflightClueConvertApprovalsMock() {
  if (inflightSeeded) return
  inflightSeeded = true
  seedClueConvertApprovals(buildInflightConvertSeeds(9, 18, true))
}

// ==================== 爬虫线索审核 / 公海池 ====================

/** 爬虫线索审核列表（分页，仅爬虫抓取 sourceType===1 的线索） */
export function getClueCrawlerAuditListMock(params = {}) {
  const {
    page = 1,
    pageSize = 20,
    code,
    customerName,
    customerUnitName,
    contactName,
    contactPhone,
    contactAddress,
    keywords,
    auditStatus,
    regionPath,
    startTime,
    endTime
  } = params || {}
  let list = mockClues.filter((c) => c.sourceType === 1)
  if (code) list = list.filter((c) => matchBizCode(c.code, code))
  if (customerName) list = list.filter((c) => c.customerName.includes(customerName))
  if (customerUnitName) list = list.filter((c) => customerUnitNameOf(c).includes(customerUnitName))
  if (contactName) list = list.filter((c) => (c.contactName || '').includes(contactName))
  if (contactPhone) list = list.filter((c) => (c.contactPhone || '').includes(contactPhone))
  if (contactAddress) list = list.filter((c) => (c.contactAddress || '').includes(contactAddress))
  // 命中关键词：按来源平台采集关键词派生的命中关键词精确匹配（与列表展示同口径）
  if (keywords) list = list.filter((c) => hitKeywordsOf(c).includes(String(keywords).trim()))
  if (auditStatus != null) list = list.filter((c) => c.auditStatus === Number(auditStatus))
  // 所在区域：与 filterClues 同口径（只选省命中全省，选到市精确到市）
  list = list.filter((c) => matchRegionPath(c.regionPath, regionPath))
  if (startTime) list = list.filter((c) => toDateKey(c.createTime) >= toDateKey(startTime))
  if (endTime) list = list.filter((c) => toDateKey(c.createTime) <= toDateKey(endTime))
  list = list.sort((a, b) => b.id - a.id)
  // 与待分配页同因：导出复用主列表的关联编号列，须派生否则该列全空
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withConvertedOpportunity)
  return paged
}

/**
 * 标记有效：审核通过后按线索分配规则的地域配置自动分配，可精确到市（复用 regionAssignments）
 * 命中地域规则 → 分配给对应负责人（已分配）；未命中/无地区 → 转入公海池待认领
 */
export function markClueValidMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 只有待审核的爬虫线索可标记有效；已有效的直接拒绝，不重跑分配（否则已认领的会被退回公海）
  assertCrawlerAudit(clue, 1, '标记有效')
  const before = { ...clue }
  clue.auditStatus = 2
  clue.invalidReason = ''
  clue.updateTime = nowDateTime()
  // 待审核线索没有负责人，判定结果恒为按线索分配规则（共用轮流计数）：命中配人，未命中进公海池
  const ownerPart = settleClueRestoreOwner(clue)
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `审核标记为有效${ownerPart}`,
    before,
    after: clue
  })
  return true
}

/** 标记无效（审核状态改为「无效」，仍在爬虫线索审核页按审核状态查看） */
export function markClueInvalidMock(id, data) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 只有待审核的可标记无效：已分配/已转商机的不能再改审核结论，如需作废走「作废」
  assertCrawlerAudit(clue, 1, '标记无效')
  // 校验全部先行再动数据：批量审核无事务，中途抛错会留下半改记录
  const reason = (data?.invalidReason || '').trim()
  if (!reason) throw new Error('请填写无效原因')
  const before = { ...clue }
  clue.auditStatus = 3
  clue.invalidReason = reason
  // 留存标记无效那一刻的负责人，重新标记有效时据此判定去向（D58）
  clue.voidOwnerId = clue.ownerId ?? null
  clue.updateTime = nowDateTime()
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `审核标记为无效状态（${reason}）`,
    before,
    after: clue
  })
  return true
}

/**
 * 审核动作的状态前置校验（通用方案 C）：仅爬虫线索、未作废、未转化，且当前审核态须为 expected
 * @param clue 线索
 * @param expected 允许的审核态（1待审核 / 3审核无效）
 * @param action 动作名，用于报错
 */
function assertCrawlerAudit(clue, expected, action) {
  if (clue.sourceType !== 1) throw new Error(`仅爬虫线索可${action}`)
  if (clue.converted) throw new Error(`该线索已转化为商机，不可${action}`)
  if (clue.validStatus === 2) throw new Error(`该线索已作废，不可${action}`)
  if (clue.auditStatus !== expected) {
    const label = { 1: '待审核', 2: '审核有效', 3: '审核无效' }[clue.auditStatus] || '未知'
    throw new Error(`该线索当前为「${label}」，不可${action}`)
  }
}

/** 批量审核爬虫线索（逐条执行，返回成功/失败明细） */
export function batchClueAuditMock(ids = [], action, data) {
  if (action !== 'valid' && action !== 'invalid') throw new Error('审核动作不合法')
  // 无效原因整批共用：为空时每条都会失败，先行拦截
  if (action === 'invalid' && !(data?.invalidReason || '').trim()) throw new Error('请填写无效原因')
  return runBatch(ids, (id) =>
    action === 'valid' ? markClueValidMock(id) : markClueInvalidMock(id, data)
  )
}

/** 重新标记有效（审核无效线索 → 按线索分配规则的地域配置自动分配，可精确到市，未命中转入公海池） */
export function remarkClueValidMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  // 只有审核无效的可重新标记有效
  assertCrawlerAudit(clue, 3, '重新标记有效')
  const before = { ...clue }
  clue.auditStatus = 2
  clue.invalidReason = ''
  clue.updateTime = nowDateTime()
  // 按标记无效时留存的负责人判定去向（D58，与恢复有效同一路径），不再保留人工指派负责人（D20）
  const ownerPart = settleClueRestoreOwner(clue)
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'action',
    summary: `重新标记为有效${ownerPart}`,
    before,
    after: clue
  })
  return true
}

/** 线索公海池列表（有效 auditStatus===2 且无负责人，分页） */
export function getClueSeaPoolListMock(params = {}) {
  // 超时释放改由系统定时检查统一入口执行（scheduledChecks），列表读取前已跑过
  const { page = 1, pageSize = 20 } = params || {}
  // 无效线索不进入公海池；已转化线索负责人已交由商机管理，不再进入公海待认领
  const list = filterClues(params)
    .filter(isClueInSeaPool)
    .sort((a, b) => b.id - a.id)
  // 与待分配页同因：导出复用主列表的关联编号列，须派生否则该列全空
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withConvertedOpportunity)
  return paged
}

// ==================== 操作日志基线登记 ====================

/**
 * 按线索的状态字段反推创建之后的历史动作链。
 *
 * 只反推字段真实支撑的结论，摘要文案与本文件各 recordAudit 保持一致，
 * 让派生日志与真实操作留痕在界面上读起来是同一套话术。
 *
 * @param c 线索记录
 * @returns 按时间先后排列的历史动作
 */
function deriveClueHistory(c) {
  const acts = []
  // 操作人口径：爬虫只负责抓取，抓取之后的审核/标记/转化都是人做的，
  // 不能一律继承 creatorName（否则「审核标记为有效」的操作人会显示成「系统爬虫」）。
  // 爬虫线索审核页由管理员操作，与运行时埋点的默认操作人一致
  const AUDITOR = '超级管理员'
  // 线索归属人做的动作（标记无效/转商机）落负责人，无负责人时回落管理员
  const owner = c.ownerName || AUDITOR
  // 负责人能否由种子规则推出：推不出的视为未命中规则后人工指派（取代已删除的 manualAssigned 标记）
  const ruleAssigned = Boolean(c.ownerName) && isClueSeedRuleOwner(c.regionPath, c.ownerId)
  // 1. 爬虫线索的审核环节（auditStatus: 1 待审核 / 2 有效 / 3 无效）
  if (c.sourceType === 1) {
    if (c.auditStatus === 2) {
      // 日志片段与 markClueValidMock 运行时埋点同源（restoreOwnerSummary），种子线索无作废前负责人
      const matched = ruleAssigned ? { ownerId: c.ownerId, ownerName: c.ownerName } : null
      const ownerPart = restoreOwnerSummary(
        { mode: 'rule', matched, deactivatedOwnerName: '' },
        CLUE_OWNER_LABELS
      )
      acts.push({ action: 'action', operator: AUDITOR, summary: `审核标记为有效${ownerPart}` })
    } else if (c.auditStatus === 3) {
      acts.push({
        action: 'action',
        operator: AUDITOR,
        summary: `审核标记为无效状态${c.invalidReason ? `（${c.invalidReason}）` : ''}`
      })
    }
  }
  // 2. 非爬虫线索走地域自动分配/待分配（爬虫的分配已并入上面的审核摘要，不重复记）
  //    自动分配由地域规则触发，操作人是系统而非某个人
  if (c.sourceType !== 1 && c.assignStatus === 2 && ruleAssigned) {
    acts.push({ action: 'assign', operator: '系统', summary: `分配线索给${c.ownerName}` })
  }
  // 人工指派（未命中规则后管理员手动分配），文案与 assignClueMock 埋点一致
  if (c.assignStatus === 2 && c.ownerName && !ruleAssigned) {
    acts.push({ action: 'assign', operator: AUDITOR, summary: `手动分配线索给${c.ownerName}` })
  }
  // 3. 标记无效（validStatus 独立于爬虫审核 auditStatus，两者可同时成立）
  if (c.validStatus === 2) {
    acts.push({
      action: 'status',
      operator: owner,
      summary: `作废线索${c.invalidReason ? `（${c.invalidReason}）` : ''}`
    })
  }
  // 4. 转商机（converted 为 true 时必然发生过，带出目标商机名便于追溯）
  if (c.converted) {
    const oppName = getOpportunityName(c.convertedOpportunityId)
    acts.push({
      action: 'action',
      operator: owner,
      summary: oppName ? `线索转商机，生成商机「${oppName}」` : '线索转商机'
    })
  }
  return acts
}

// 每条线索都带 createTime + creatorName，据此派生「新增」日志，
// 使未被手写种子覆盖的线索点开操作日志也能看到是谁在何时创建的。
registerAuditBaseline('clue', {
  records: () => mockClues,
  id: (c) => c.id,
  // entityName 口径与全模块埋点一致：取 customerName（见本文件各 recordAudit 调用）
  name: (c) => c.customerName,
  operator: (c) => c.creatorName,
  time: (c) => c.createTime,
  // 爬虫抓取的线索无人工创建者，落「系统爬虫」与列表「创建人」列口径一致
  fallbackOperator: '系统爬虫',
  summary: (c, name) => (c.sourceType === 1 ? `爬虫抓取线索「${name}」` : `新增线索「${name}」`),
  // 演示数据的状态是写死的终态（如 id=12 既审核有效又被标记无效），
  // 那些转移必然发生过却无日志，按状态字段反推补齐，与真实埋点的摘要文案对齐
  derive: (c) => deriveClueHistory(c),
  // 创建方式按来源类型映射，与运行时新增埋点同口径
  createMethod: (c) => clueCreateMethod(c),
  // 这些字段的变迁全由 derive 的审核/分配/标记无效/转商机动作承载，
  // 写进创建快照会与紧随其后的动作自相矛盾（如快照「已分配给张伟」+ 下一条「分配线索给张伟」）
  snapshotExclude: [
    'assignStatus',
    'validStatus',
    'invalidReason',
    'ownerName',
    'auditStatus',
    'converted',
    'convertedOpportunityCode'
  ]
})

// 线索跟进记录的 entityId 是所属线索 id（与埋点一致），故按 clueId 聚合派生
registerAuditBaseline('clueFollow', {
  records: () => mockClueFollows,
  id: (f) => f.clueId,
  name: (f) => mockClues.find((c) => c.id === f.clueId)?.customerName || '',
  operator: (f) => f.operator,
  time: (f) => f.createTime,
  summary: (f) => `${f.followType}跟进：${String(f.content || '').slice(0, 30)}`,
  yieldOnAnyLog: true
})

/** 认领公海线索 */
export function claimClueMock(id) {
  const clue = mockClues.find((c) => c.id === id)
  if (!clue) throw new Error('线索不存在')
  if (clue.ownerId) throw new Error('该线索已被他人认领')
  // 与公海池列表同口径：审核有效、无负责人、未转化、未作废；旁路请求也不能认领
  if (clue.converted) throw new Error('该线索已转化为商机，不可认领')
  if (clue.validStatus === 2) throw new Error('该线索已作废，不可认领')
  if (isClueConvertLocked(clue)) throw new Error('该线索转商机审批中，不可认领')
  if (clue.auditStatus === 1 || clue.auditStatus === 3)
    throw new Error('该线索不在公海池，不可认领')
  // 负责人取认领人（通用方案 A）；档案里没有此人时无法落负责人编号，拒绝认领
  const me = currentUser()
  if (me.id == null) throw new Error(`当前登录人「${me.name}」未建人员档案，不能认领线索`)
  // 先校验后写入：认领人须启用，姓名取档案（与商机认领同口径）
  const ownerName = assertActiveUser(me.id, '认领人', '认领')
  const before = { ...clue }
  clue.ownerId = me.id
  clue.ownerName = ownerName
  clue.assignStatus = 2
  clue.updateTime = nowDateTime()
  // 认领重置超时未跟进的计时起点（staleLeadRelease 取跟进/创建时间与认领时间中较晚者）
  clue.claimTime = clue.updateTime
  recordAudit({
    entityType: 'clue',
    entityId: id,
    entityName: clue.customerUnitName || clue.customerName || '',
    action: 'assign',
    summary: `认领线索，负责人为${ownerName}`,
    before,
    after: clue
  })
  return true
}

// 操作日志读取守卫（3.5.1 通用规则）：看得到线索才看得到它及跟进记录的日志。
// 与各页列表同口径取并集：线索列表按负责人数据范围；爬虫线索审核、线索分配、公海池对全部人员可见
// （见 3.4 权限矩阵），这些页面的行内「操作日志」同样可见
function canReadClueAudit(id) {
  const clue = mockClues.find((c) => c.id === Number(id))
  if (!clue) {
    const removed = getDeletedAuditRecord('clue', id)
    return !!removed && (!removed.ownerId || currentUserCanAccessData(removed.ownerId))
  }
  if (clue.ownerId != null && currentUserCanAccessData(clue.ownerId)) return true
  if (clue.sourceType === 1) return true
  return (
    clue.auditStatus !== 1 &&
    clue.auditStatus !== 3 &&
    clue.validStatus !== 2 &&
    !clue.converted &&
    !isClueConvertLocked(clue)
  )
}
registerAuditReadGuard('clue', canReadClueAudit)
registerAuditReadGuard('clueFollow', canReadClueAudit)
