// @ts-nocheck
/**
 * 商机管理 Mock 数据（商机主表 + 跟进记录 + 成本测算）
 * - 商机：id/name/customerId/customerName/contactName/contactPhone/contactAddress
 *   /businessRegion/industryLine/relatedTenderUrl/stage/source/leadLevel/leadObtainDate
 *   /ownerId/ownerName/deptId/deptName/budget/nextFollowTime/auditStatus/voidReason
 *   /crawlerPlatform/crawlerKeywords/costEstimation/createTime
 * - 跟进记录：id/opportunityId/followType/content/stage/nextPlan/nextFollowTime/operator/createTime
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import {
  addReminderMock,
  hasPendingReminderMock,
  registerReminderCustomerResolver,
  registerReminderScanner,
  relativeDateTime,
  resolveRemindersMock
} from './reminder'
// planReminder 只 import reminder/organization，引入无循环
import { bindPlanReminder, fulfillPlanReminderMock } from './planReminder'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { recordAudit, recordUpdate, getAuditOperator } from './auditLog'
import { registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
// 所在区域筛选与线索、区域市场人员映射共用同一套省市字典
import { matchRegionPath } from '@/utils/constants/chinaRegion'
// 列表组内按创建时间倒序，与线索列表共用同一比较器
import { compareCreateTimeDesc } from './listSort'
import {
  getUserNameByIdMock,
  getUserCodeByIdMock,
  getUserDepartmentMock,
  getDepartmentNameByIdMock,
  isUserActiveMock,
  alignPersonIdsByName
} from './organization'
// 当前登录人与人员启用校验（方案 A / E）：只在函数体内调用，不在模块顶层求值
import { currentUser, assertActiveUser, isSuperAdmin, SUPER_ADMIN_NAME } from './currentUser'
import { getNodeApprover } from './approverConfig'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
// 唯一性查重只依赖字典/编排数据，不反向 import 业务模块；只在函数体内调用
import { assertUniqueFields } from './dict/uniqueCheck'

/** 商机基本信息表单位置（唯一性查重按该位置的字段配置） */
const OPP_FORM_LOC = { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' }
import {
  assertOpportunityConvertUnlocked,
  isBiddingAssignEligible,
  resolveOpportunityOwnerOnCreate,
  opportunityConvertStateOf,
  isOpportunityDuplicateMatch,
  normalizeOpportunityDuplicateContact,
  getLatestOpportunityFollow,
  hasOpportunityFollowPlan
} from './opportunityDomain'
import {
  registerOpportunityConvertTarget,
  submitOpportunityConvertMock,
  getConvertApprovedTimeMock,
  isOpportunityConvertLocked
} from './opportunityConvertApproval'
// 按地域取负责人：与线索规则共用，取最精确行、跳过停用人员（系统配置第 2 条）
// 三者都反向 import 本模块，构成循环依赖。这些函数只在 withOpportunityRefCodes 内按需调用
// （非模块顶层），届时各自的种子数组已初始化完毕，故循环安全
// 客户编号只在 withOpportunityRefCodes 中按需查找
import {
  customerExistsByIdMock,
  getCustomerCodeByIdMock,
  getCustomerGradeByIdMock,
  getCustomerNameByIdMock
} from './customer'
import { EXTRA_CLUE_CUSTOMER_IDS } from './clue.seed'
// clue.ts 与本模块互相 import：本模块 import 它，故它的模块体先于本模块执行完。
// getClueCodeByIdMock 只在 withOpportunityRefCodes 内按需调用（非模块顶层）；
// backfillClueConvertedOppCodes 反过来由本模块在编号补齐后回填它的种子快照。
import { getClueCodeByIdMock, backfillClueConvertedOppCodes, mockClues } from './clue'
// bidding.ts 同为互相 import：它的模块体先于本模块执行完。getBiddingCodeByIdMock 只在
// withOpportunityRefCodes 内按需调用；所属客户由本模块在数组就绪后回填给它。
// getBiddingRowsForSeedAlign 只在本模块末尾的种子对齐里调用一次（此时 bidding 模块体已执行完），
// 它不派生客户字段，不会碰到 customer 模块的 mockCustomers
import {
  getBiddingCodeByIdMock,
  getBiddingRowsForSeedAlign,
  backfillBiddingCustomers,
  syncBiddingDraftOwnerMock
} from './bidding'
import { getLatestFollowTime, matchesFollowTimeRange } from '@/utils/recentFollow'
import { scanStaleOpportunitiesMock } from './staleLeadRelease'
// 系统定时检查入口：只依赖 reminder 与 mock 注册表，无循环
import { registerScheduledCheck } from './scheduledChecks'
import { matchBiddingAssignReceiverMock } from './biddingAssignReceiver'
import { opportunityViewScope } from './regionViewScope'
// 作废恢复的负责人去向与线索共用（D52～D56）；零依赖纯函数模块，引入无循环
import { resolveRestoreOwner, applyRestoreOwner, restoreOwnerSummary } from './restoreOwner'
// 公海与超时退回共用的状态范围（D59），零依赖常量模块
import { isOpportunitySeaPoolStage } from '@/utils/opportunitySeaPool'

// 注册商机跟进记录的审计字段中文名（商机字段标签内置于 auditFieldLabels.ts）
registerEntityFields('opportunityFollow', {
  followType: '跟进方式',
  content: '跟进内容',
  nextPlan: '下次计划',
  nextFollowTime: '下次跟进时间',
  operator: '跟进人'
})

// 否则这些动作的日志只有一句摘要、出不了前后值。auditStatus 中文名取 api/opportunity.ts 字段注释
registerEntityFields(
  'opportunity',
  {
    assignStatus: '分配状态',
    biddingAssigneeName: '投标负责人',
    biddingAssignStatus: '立项分配状态',
    biddingName: '立项名称',
    auditStatus: '审核状态'
  },
  {
    enumMaps: {
      assignStatus: { 1: '待分配', 2: '已分配' },
      auditStatus: { 1: '待审核', 2: '有效', 3: '无效' }
    }
  }
)

/**
 * 商机来源 → 创建方式（新增埋点与基线派生共用）：
 * 来源=线索转化(5) 只能由线索转商机生成（见 pickEditablePatch），其余为表单手工新增
 */
function opportunityCreateMethod(o) {
  return Number(o?.source) === 5 ? '线索转化' : '手工新增'
}

// 注册商机成本测算的审计字段中文名（按版本留档测算文件）
registerEntityFields('opportunityCost', {
  version: '测算版本',
  fileName: '文件名称',
  fileSize: '文件大小(KB)',
  remark: '备注',
  uploader: '上传人',
  uploadTime: '上传时间'
})

// stage：1待跟进 2跟进中 3谈判中 4转招投标 5已赢单 6已输单 7已终止 8作废
// source（商机来源）：1客户转介绍 3线下展会 4其他（2招投标平台已废弃；5线索转化为系统生成）
// leadLevel（商机等级）：A高价值 / B中价值 / C低价值
// auditStatus：1待审核 2有效 3无效（爬虫商机专用）

// 阶段值→文案，供状态调整留痕拼接文案使用
const STAGE_LABELS = {
  1: '待跟进',
  2: '跟进中',
  3: '谈判中',
  4: '转招投标',
  5: '已赢单',
  6: '已输单',
  7: '已终止',
  8: '作废'
}
const stageLabel = (stage) => STAGE_LABELS[stage] || '未知'
const mockOpportunities = [
  {
    id: 1,
    name: '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    customerId: 2,
    customerName: '中石化华东分公司',
    stage: 3,
    convertApprovalStatus: '审批中',
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 850,
    businessTypes: [1],
    supportFields: {
      laborServiceTypes: [1, 2],
      servicePostTypes: [2, 6],
      staffScale: 30,
      arrivalPeriod: '签约后 15 个工作日内到岗',
      serviceContractPeriod: '1 年，可续签',
      socialSecurityReq: '按当地社平工资基数足额缴纳五险一金',
      salaryStandard: '基本工资 + 绩效 + 项目补贴',
      salaryStandardFile: '薪酬福利标准表.xlsx',
      staffMgmtReq: '统一考勤，月度考核，支持退换人',
      staffMgmtFile: '',
      serviceLocations: [['江苏省', '南京市'], ['上海市']],
      stationedStaffCount: '南京驻点 20 人'
    },
    compactFields: null,
    nextFollowTime: '2026-07-10 10:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 320,
      hardware: 180,
      other: 50,
      total: 550,
      remark: '按12个月人力估算',
      status: 2
    },
    createTime: '2026-05-10 10:00:00',
    updateTime: '2026-06-20 15:00:00'
  },
  {
    id: 2,
    name: '国家电网江苏电力公司-紧密型项目-营销系统升级开发',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 2,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
    businessTypes: [2],
    supportFields: null,
    compactFields: {
      subcontractTypes: [2],
      projectLocations: [['江苏省', '苏州市']],
      totalDuration: '180 个日历天',
      engineeringListFile: '核心工程量清单.xlsx',
      qualityStandard: '符合国家电力工程验收规范 GB 50168',
      qualityStandardFile: '质量验收标准.pdf',
      economicResponsibility: 2
    },
    nextFollowTime: '2026-07-05 14:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-01 09:30:00',
    updateTime: '2026-06-25 11:00:00'
  },
  {
    id: 3,
    name: '苏州工业园区科技有限公司-支撑型项目-智慧园区平台运维驻场',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
    nextFollowTime: '2026-07-02 09:00:00',
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧园区,数字化平台',
    costEstimation: null,
    createTime: '2026-06-18 08:45:00',
    updateTime: '2026-06-18 08:45:00'
  },
  {
    id: 4,
    name: '华能集团山东发电公司-紧密型项目-火电厂智能运维系统建设',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 480,
    nextFollowTime: '2026-07-12 10:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-20 09:00:00',
    updateTime: '2026-06-22 10:00:00'
  },
  {
    id: 5,
    name: '大唐新能源甘肃分公司-紧密型项目-风光储一体化管控系统',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    stage: 1,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 720,
    nextFollowTime: '2026-07-15 14:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-21 10:30:00',
    updateTime: '2026-06-23 09:00:00'
  },
  {
    id: 6,
    name: '北京中科软件技术股份有限公司-支撑型项目-项目管理平台开发人力外包',
    customerId: 13,
    customerName: '北京中科软件技术股份有限公司',
    stage: 2,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 260,
    nextFollowTime: '2026-07-11 09:30:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-05 09:00:00',
    updateTime: '2026-06-24 15:00:00'
  },
  {
    id: 7,
    name: '工商银行江苏省分行-紧密型项目-数据中台一期建设',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 980,
    nextFollowTime: '2026-07-14 10:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 520,
      hardware: 200,
      other: 80,
      total: 800,
      remark: '按15个月投入估算',
      status: 1
    },
    createTime: '2026-06-06 09:30:00',
    updateTime: '2026-06-26 11:00:00'
  },
  {
    id: 8,
    name: '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    stage: 3,
    convertApprovalStatus: null,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1350,
    nextFollowTime: '2026-07-13 14:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 600,
      hardware: 420,
      other: 120,
      total: 1140,
      remark: '含硬件采集设备',
      status: 2
    },
    createTime: '2026-05-20 09:00:00',
    updateTime: '2026-06-27 16:00:00'
  },
  {
    id: 9,
    name: '中建三局集团有限公司-紧密型项目-智慧工地平台二期',
    customerId: 25,
    customerName: '中建三局集团有限公司',
    stage: 3,
    convertApprovalStatus: '已驳回',
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 560,
    nextFollowTime: '2026-07-16 09:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 300,
      hardware: 120,
      other: 40,
      total: 460,
      remark: '二期扩展预算',
      status: 3
    },
    createTime: '2026-05-25 10:00:00',
    updateTime: '2026-06-28 14:00:00'
  },
  {
    id: 10,
    name: '中石化胜利油田分公司-紧密型项目-油田生产数字化改造',
    customerId: 6,
    customerName: '中石化胜利油田分公司',
    stage: 4,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1680,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 780,
      hardware: 500,
      other: 150,
      total: 1430,
      remark: '已通过审批，转招投标',
      status: 2
    },
    createTime: '2026-04-10 09:00:00',
    updateTime: '2026-06-15 15:00:00'
  },
  {
    id: 11,
    name: '南方电网广东电网公司-紧密型项目-设备远程运维平台',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    stage: 4,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 920,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 450,
      hardware: 280,
      other: 90,
      total: 820,
      remark: '审批通过',
      status: 2
    },
    // 立项演示：已由超级管理员创建招投标项目(种子 #21)，处于「已立项」态并关联项目，供待立项页展示已立项行+跳转
    biddingAssigneeId: 1,
    biddingAssigneeName: '超级管理员',
    biddingAssignStatus: '已立项',
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    createTime: '2026-04-15 10:00:00',
    updateTime: '2026-06-16 11:00:00'
  },
  {
    id: 12,
    name: '国家电网浙江电力公司-紧密型项目-配电自动化系统改造',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    stage: 5,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1120,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 560,
      hardware: 360,
      other: 100,
      total: 1020,
      remark: '已赢单，项目实施中',
      status: 2
    },
    createTime: '2026-03-10 09:00:00',
    updateTime: '2026-06-30 17:00:00'
  },
  {
    id: 13,
    name: '华能集团山东发电公司-紧密型项目-云计算资源采购',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    stage: 5,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 340,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 120,
      hardware: 180,
      other: 20,
      total: 320,
      remark: '已成交',
      status: 2
    },
    createTime: '2026-02-01 09:00:00',
    updateTime: '2026-05-20 16:00:00'
  },
  {
    id: 14,
    name: '平安科技深圳研发中心-支撑型项目-风控平台优化技术外包',
    customerId: 20,
    customerName: '平安科技深圳研发中心',
    stage: 6,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 430,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 260,
      hardware: 60,
      other: 30,
      total: 350,
      remark: '竞标失利，已输单',
      status: 2
    },
    createTime: '2026-03-05 09:00:00',
    updateTime: '2026-06-10 16:00:00'
  },
  {
    id: 15,
    name: '中国中车株洲电力机车研究所-紧密型项目-港口调度系统建设',
    customerId: 16,
    customerName: '中国中车株洲电力机车研究所',
    stage: 6,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 380,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 200,
      hardware: 90,
      other: 20,
      total: 310,
      remark: '价格未达预期，输单',
      status: 2
    },
    createTime: '2026-02-20 09:00:00',
    updateTime: '2026-05-30 16:00:00'
  },
  {
    id: 16,
    name: '深圳前海数科信息服务有限公司-支撑型项目-数据服务合作驻场',
    customerId: 15,
    customerName: '深圳前海数科信息服务有限公司',
    stage: 7,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 150,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-01-15 09:00:00',
    updateTime: '2026-04-30 16:00:00'
  },
  {
    id: 17,
    name: '兰州石化催化剂厂-紧密型项目-生产信息化系统建设',
    customerId: 29,
    customerName: '兰州石化催化剂厂',
    stage: 7,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 200,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2025-12-20 09:00:00',
    updateTime: '2026-03-31 16:00:00'
  },
  {
    id: 18,
    name: '青岛特锐德电气股份有限公司-紧密型项目-充电桩运营平台建设',
    customerId: 31,
    customerName: '青岛特锐德电气股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 400,
    nextFollowTime: '2026-07-08 09:00:00',
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '充电桩,运营平台',
    costEstimation: null,
    createTime: '2026-06-19 08:30:00',
    updateTime: '2026-06-19 08:30:00'
  },
  {
    id: 19,
    name: '潍柴动力股份有限公司-紧密型项目-能耗监测系统采购',
    customerId: 23,
    customerName: '潍柴动力股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 280,
    nextFollowTime: '2026-07-06 09:00:00',
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '能耗监测,工厂',
    costEstimation: null,
    createTime: '2026-06-20 08:40:00',
    updateTime: '2026-06-20 08:40:00'
  },
  {
    id: 20,
    name: '合肥智慧交通科技有限公司-紧密型项目-交通信号优化系统',
    customerId: 30,
    customerName: '合肥智慧交通科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 180,
    nextFollowTime: '2026-07-07 09:00:00',
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧交通,信号优化',
    costEstimation: null,
    createTime: '2026-06-21 08:20:00',
    updateTime: '2026-06-21 08:20:00'
  },
  {
    id: 21,
    name: '宁波海天精工机械有限公司-紧密型项目-设备联网改造',
    customerId: 24,
    customerName: '宁波海天精工机械有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 220,
    nextFollowTime: '2026-07-09 09:00:00',
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '设备联网,数据采集',
    costEstimation: null,
    createTime: '2026-06-22 08:10:00',
    updateTime: '2026-06-22 08:10:00'
  },
  {
    id: 22,
    name: '中海油天津化工研究院-支撑型项目-科研信息化技术支持',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 320,
    nextFollowTime: null,
    // 公海无主：待分配（normalize 已按有无负责人兜底，这里显式写出防兜底口径再变）
    assignStatus: 1,
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '化工,数据管理',
    costEstimation: null,
    createTime: '2026-06-15 08:00:00',
    updateTime: '2026-06-24 10:00:00'
  },
  {
    id: 23,
    name: '广铁集团物流信息中心-紧密型项目-货运信息化平台建设',
    customerId: 17,
    customerName: '广铁集团物流信息中心',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 460,
    nextFollowTime: null,
    assignStatus: 1,
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '货运,信息化',
    costEstimation: null,
    createTime: '2026-06-16 08:00:00',
    updateTime: '2026-06-25 10:00:00'
  },
  {
    id: 24,
    name: '杭州联合农商银行-紧密型项目-核心业务系统升级',
    customerId: 21,
    customerName: '杭州联合农商银行',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 1500,
    nextFollowTime: null,
    assignStatus: 1,
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '核心系统,银行',
    costEstimation: null,
    createTime: '2026-06-17 08:00:00',
    updateTime: '2026-06-26 10:00:00'
  },
  {
    id: 25,
    name: '苏州建工市政设计院-紧密型项目-设计协同平台建设',
    customerId: 27,
    customerName: '苏州建工市政设计院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 130,
    nextFollowTime: null,
    assignStatus: 1,
    auditStatus: 2,
    voidReason: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '市政设计,协同',
    costEstimation: null,
    createTime: '2026-06-18 08:00:00',
    updateTime: '2026-06-27 10:00:00'
  },
  {
    id: 26,
    name: '苏州工业园区科技有限公司-支撑型项目-智慧园区平台运维驻场（重复）',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '重复商机：与商机#3内容重复',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧园区',
    costEstimation: null,
    createTime: '2026-06-18 08:50:00',
    updateTime: '2026-06-28 09:00:00'
  },
  {
    id: 27,
    name: '味多多餐饮连锁-支撑型项目-点餐系统开发运维外包',
    customerId: null,
    customerName: '味多多餐饮连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 60,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '非目标行业：餐饮行业非目标客户',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '点餐系统',
    costEstimation: null,
    createTime: '2026-06-19 09:10:00',
    updateTime: '2026-06-29 09:00:00'
  },
  {
    id: 28,
    name: '临江镇政府-紧密型项目-乡镇视频监控采购',
    customerId: null,
    customerName: '临江镇政府',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 15,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '预算不符：预算15万，低于承接门槛',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '监控采购',
    costEstimation: null,
    createTime: '2026-06-20 09:20:00',
    updateTime: '2026-06-30 09:00:00'
  },
  {
    id: 29,
    name: '育才中学-紧密型项目-校园网络升级改造',
    customerId: null,
    customerName: '育才中学',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 25,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '预算不符：预算不足以覆盖实施成本',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '校园网络',
    costEstimation: null,
    createTime: '2026-06-21 09:30:00',
    updateTime: '2026-06-30 10:00:00'
  },
  {
    id: 30,
    name: '未知招标单位-紧密型项目-系统集成需求（信息缺失）',
    customerId: null,
    customerName: '未知招标单位',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '信息不全：缺少招标单位及预算信息',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '系统集成',
    costEstimation: null,
    createTime: '2026-06-22 09:40:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 31,
    name: '信息不详-支撑型项目-平台开发需求（描述残缺）',
    customerId: null,
    customerName: '信息不详',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '信息不全：联系方式与需求描述缺失',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '平台开发',
    costEstimation: null,
    createTime: '2026-06-23 09:50:00',
    updateTime: '2026-07-01 10:00:00'
  },
  {
    id: 32,
    name: '安居物业管理公司-紧密型项目-老旧小区智能化改造（已结束）',
    customerId: null,
    customerName: '安居物业管理公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 90,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '已结束：招标已于5月截止',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '老旧改造',
    costEstimation: null,
    createTime: '2026-06-24 10:00:00',
    updateTime: '2026-07-02 09:00:00'
  },
  {
    id: 33,
    name: '滨海科技园管委会-紧密型项目-园区安防监控建设（已定标）',
    customerId: null,
    customerName: '滨海科技园管委会',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 210,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '已结束：项目已定标结束',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '园区安防',
    costEstimation: null,
    createTime: '2026-06-25 10:10:00',
    updateTime: '2026-07-02 10:00:00'
  },
  {
    id: 34,
    name: '国家电网江苏电力公司-紧密型项目-营销系统升级开发（重复抓取）',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '重复商机：与商机#2重复',
    // 作废前处于转招投标(stage=4)，显式写待分配：否则初始化补字段会按 stage=8 补成空串，恢复后进不了立项分配列表
    biddingAssignStatus: '待分配',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '营销系统',
    costEstimation: null,
    createTime: '2026-06-26 10:20:00',
    updateTime: '2026-07-03 09:00:00'
  },
  {
    id: 35,
    name: '雅美美容连锁-支撑型项目-会员管理系统开发外包',
    customerId: null,
    customerName: '雅美美容连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 45,
    nextFollowTime: null,
    auditStatus: 3,
    voidReason: '非目标行业：美容连锁非目标行业',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '会员系统',
    costEstimation: null,
    createTime: '2026-06-27 10:30:00',
    updateTime: '2026-07-03 10:00:00'
  },
  {
    id: 36,
    name: '中石化销售华南分公司-紧密型项目-加油站智慧运营平台建设',
    customerId: 34,
    customerName: '中石化销售华南分公司',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 540,
    nextFollowTime: '2026-07-17 10:00:00',
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-19 09:00:00',
    updateTime: '2026-06-29 15:00:00'
  }
]

const opportunityRegions = ['华北', '华东', '华南', '西南', '西北', '东北', '华中']

const primaryOpportunityScenarios = Array.from({ length: 19 }, (_, index) => ({
  ...mockOpportunities[index % 12],
  id: index + 37,
  name: `${opportunityRegions[index % opportunityRegions.length]}区域数字化建设项目${String(index + 1).padStart(2, '0')}`,
  stage: (index % 7) + 1,
  source: index % 3 === 0 ? 3 : 2,
  ownerId: (index % 5) + 1,
  ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
  auditStatus: index % 3 === 0 ? 2 : null,
  voidReason: '',
  budget: 180 + index * 35,
  nextFollowTime:
    index % 4 === 0 ? null : `2026-07-${String(11 + (index % 18)).padStart(2, '0')} 10:00:00`,
  createTime: `2026-0${(index % 6) + 1}-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`,
  updateTime: '2026-07-10 09:00:00'
}))

const crawlerAuditScenarios = Array.from({ length: 5 }, (_, index) => ({
  ...mockOpportunities[index],
  id: index + 56,
  name: `公共资源交易平台待审核项目${index + 1}`,
  stage: 1,
  source: 1,
  ownerId: null,
  ownerName: '',
  // 公海无主：显式待分配，展开的基础商机自带 assignStatus 时不能沿用
  assignStatus: 1,
  // 商机侧爬虫审核页已下线（审核迁至线索），待审核态再无出口，种子直接落「已通过」进公海
  auditStatus: 2,
  crawlerPlatform: ['全国公共资源交易平台', '中国政府采购网'][index % 2],
  crawlerKeywords: ['数字政府', '智慧园区', '数据治理'][index % 3],
  voidReason: '',
  createTime: `2026-07-${String(index + 5).padStart(2, '0')} 08:30:00`,
  updateTime: '2026-07-10 09:00:00'
}))

const seaPoolScenarios = Array.from({ length: 6 }, (_, index) => ({
  ...mockOpportunities[index + 5],
  id: index + 61,
  name: `公开认领商机场景${index + 1}`,
  stage: 1,
  source: index % 2 === 0 ? 1 : 3,
  ownerId: null,
  ownerName: '',
  // 公海无主：显式待分配，展开的基础商机自带 assignStatus 时不能沿用
  assignStatus: 1,
  auditStatus: 2,
  voidReason: '',
  createTime: `2026-06-${String(index + 20).padStart(2, '0')} 10:00:00`,
  updateTime: '2026-07-10 09:00:00'
}))

mockOpportunities.push(
  ...primaryOpportunityScenarios,
  ...crawlerAuditScenarios,
  ...seaPoolScenarios
)

// 中石化集团（customerId=1）集团级商机，供客户详情"关联商机"展示
mockOpportunities.push({
  id: 67,
  name: '中石化集团有限公司-紧密型项目-数字化转型总体平台建设',
  customerId: 1,
  customerName: '中石化集团有限公司',
  stage: 2,
  source: 1,
  ownerId: 1,
  ownerName: '超级管理员',
  budget: 2600,
  nextFollowTime: '2026-07-20 10:00:00',
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimation: {
    labor: 1200,
    hardware: 600,
    other: 200,
    total: 2000,
    remark: '按18个月人力估算',
    status: 2
  },
  createTime: '2026-06-28 10:00:00',
  updateTime: '2026-07-10 15:00:00'
})

// 线索转化而来的商机（source=5），供商机列表按「线索转化」筛选演示，可追溯来源线索
mockOpportunities.push({
  id: 68,
  name: '北京数字政务服务中心-紧密型项目-政务服务平台建设（线索转化）',
  customerId: 4,
  customerName: '北京数字政务服务中心',
  businessRegion: '北京市',
  stage: 1,
  source: 5,
  // 追溯来源线索（对应线索 mock 中 id=4 的手工线索）
  sourceClueId: 4,
  sourceClueName: '北京数字政务服务中心',
  ownerId: 6,
  ownerName: '',
  budget: 180,
  nextFollowTime: '2026-08-12 10:00:00',
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimation: null,
  createTime: '2026-08-06 09:30:00',
  updateTime: '2026-08-06 09:30:00'
})

// 判重审批演示数据：同一客户单位 + 联系人姓名覆盖进行中与已结束阶段。
// 只有 901、902 会出现在判重结果中，903-906 用于验证已赢单/已输单/已终止/已作废会被排除。
mockOpportunities.push(
  {
    id: 901,
    name: '判重演示-进行中商机A',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    contactPhone: '13800009001',
    stage: 2,
    source: 1,
    ownerId: 2,
    ownerName: '张伟',
    deptId: 3,
    deptName: '华东大区',
    budget: 680,
    createTime: '2026-10-09 09:30:00',
    updateTime: '2026-11-01 15:20:00'
  },
  {
    id: 902,
    name: '判重演示-进行中商机B',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    contactPhone: '13800009001',
    stage: 3,
    source: 3,
    ownerId: 3,
    ownerName: '陈杰',
    deptId: 21,
    deptName: '华东销售部',
    budget: 920,
    createTime: '2026-10-12 10:10:00',
    updateTime: '2026-11-03 11:00:00'
  },
  {
    id: 903,
    name: '判重演示-已赢单',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    stage: 5,
    source: 1,
    ownerId: 4,
    ownerName: '李慧敏',
    deptId: 3,
    deptName: '华东大区',
    budget: 1000,
    createTime: '2026-08-01 09:00:00',
    updateTime: '2026-09-30 18:00:00'
  },
  {
    id: 904,
    name: '判重演示-已输单',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    stage: 6,
    source: 4,
    ownerId: 5,
    ownerName: '王强',
    deptId: 3,
    deptName: '华东大区',
    budget: 510,
    createTime: '2026-08-08 09:00:00',
    updateTime: '2026-09-18 17:30:00'
  },
  {
    id: 905,
    name: '判重演示-已终止',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    stage: 7,
    source: 3,
    ownerId: 6,
    ownerName: '赵丽华',
    deptId: 3,
    deptName: '华东大区',
    budget: 430,
    createTime: '2026-08-15 09:00:00',
    updateTime: '2026-09-12 17:30:00'
  },
  {
    id: 906,
    name: '判重演示-已作废',
    customerId: 2,
    customerName: '中石化华东分公司',
    contactName: '判重演示联系人',
    stage: 8,
    source: 4,
    ownerId: 7,
    ownerName: '孙国庆',
    deptId: 3,
    deptName: '华东大区',
    budget: 360,
    createTime: '2026-08-20 09:00:00',
    updateTime: '2026-09-05 17:30:00'
  }
)

// 额外判重场景：用于测试不同客户、不同联系人、多条命中及线索转化来源。
function appendDuplicateDemoRows(customerId, customerName, contactName, rows) {
  rows.forEach((row) => {
    mockOpportunities.push({
      id: row.id,
      name: row.name,
      customerId,
      customerName,
      contactName,
      contactPhone: row.contactPhone || `1380000${String(row.id).slice(-4)}`,
      stage: row.stage,
      source: row.source || 1,
      // 线索转化商机必须保留来源线索快照，详情与编辑态才能展示可追溯来源。
      sourceClueId: row.sourceClueId ?? null,
      sourceClueName: row.sourceClueName || '',
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      deptId: row.deptId || 3,
      deptName: row.deptName || '华东大区',
      budget: row.budget || 500,
      createTime: row.createTime || '2026-10-20 09:00:00',
      updateTime: row.updateTime || '2026-11-05 16:00:00'
    })
  })
}

appendDuplicateDemoRows(4, '北京数字政务服务中心', '线索判重联系人', [
  {
    id: 907,
    name: '线索判重-平台建设项目',
    stage: 1,
    source: 5,
    sourceClueId: 4,
    sourceClueName: '北京数字政务服务中心',
    ownerId: 6,
    ownerName: '赵丽华',
    deptName: '华北大区',
    budget: 780
  },
  {
    id: 908,
    name: '线索判重-政务数据项目',
    stage: 4,
    source: 5,
    sourceClueId: 4,
    sourceClueName: '北京数字政务服务中心',
    ownerId: 5,
    ownerName: '王强',
    deptName: '华北大区',
    budget: 1280
  },
  {
    id: 909,
    name: '线索判重-已输单历史项目',
    stage: 6,
    source: 1,
    ownerId: 4,
    ownerName: '李慧敏',
    deptName: '华北大区',
    budget: 420
  }
])

appendDuplicateDemoRows(22, '三一重工股份有限公司', '多条命中联系人', [
  {
    id: 910,
    name: '多条命中-产线采集项目',
    stage: 1,
    source: 1,
    ownerId: 2,
    ownerName: '张伟',
    deptName: '华东大区',
    budget: 620
  },
  {
    id: 911,
    name: '多条命中-设备联网项目',
    stage: 2,
    source: 3,
    ownerId: 3,
    ownerName: '陈杰',
    deptName: '华东销售部',
    budget: 950
  },
  {
    id: 912,
    name: '多条命中-智能制造项目',
    stage: 3,
    source: 4,
    ownerId: 7,
    ownerName: '孙国庆',
    deptName: '华东大区',
    budget: 1500
  }
])

appendDuplicateDemoRows(1, '中石化集团有限公司', '审批演示联系人', [
  {
    id: 913,
    name: '审批演示-能源管理项目',
    stage: 2,
    source: 4,
    ownerId: 1,
    ownerName: '超级管理员',
    deptName: '总部',
    budget: 880
  },
  {
    id: 914,
    name: '审批演示-已作废历史项目',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    deptName: '总部',
    budget: 300
  }
])

// 成本测算文件版本自增 ID
let nextCostFileId = 1

/**
 * 归一化成本测算数据：将旧的数值测算对象(costEstimation)转换为文件版本数组(costEstimations)。
 * 原型数据历史遗留为单个数值对象，统一转成一个初始文件版本，保证与新数据结构一致。
 */
// 为扩充客户档案补充商机引用，确保客户详情的关联商机、状态与列表数据一致。
for (let i = 0; i < 20; i++) {
  const id = 300 + i
  const customerId = 100 + i
  mockOpportunities.push({
    ...mockOpportunities[i % mockOpportunities.length],
    id,
    customerId,
    name: ['园区运维服务项目', '港口设备智能化项目', '人才服务平台项目', '新能源运营支持项目'][
      i % 4
    ],
    stage: (i % 7) + 1,
    auditStatus: null,
    convertApprovalStatus: null,
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 10:00:00`,
    updateTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 10:00:00`
  })
}

mockOpportunities.forEach((opp) => {
  const legacy = opp.costEstimation
  if (legacy && typeof legacy === 'object') {
    opp.costEstimations = [
      {
        id: nextCostFileId++,
        version: 1,
        fileName: `${opp.name}-成本测算V1.xlsx`,
        fileSize: 260 + (opp.id % 40) * 8,
        remark: legacy.remark || '',
        uploader: opp.ownerName || '超级管理员',
        uploadTime: opp.updateTime || opp.createTime
      }
    ]
  } else {
    opp.costEstimations = []
  }
  delete opp.costEstimation
  // 负责人姓名按 ownerId 反查补齐（覆盖只填 ownerId 留空 ownerName 的种子，如线索转化商机）。
  // 必须先于创建人兜底：创建人回填取的是负责人姓名，顺序反了会把空姓名抄进创建人
  if (opp.ownerId && !opp.ownerName) opp.ownerName = getUserNameByIdMock(opp.ownerId) || ''
  // 补齐创建人与分配状态：历史数据统一视为「已分配」，创建人回填为负责人；
  // 无负责人的（公海/爬虫待审核）按新增接口的同一缺省记为超级管理员录入，创建人恒不为空
  if (opp.creatorId === undefined) opp.creatorId = opp.ownerId ?? 1
  // 有负责人的沿用负责人姓名，不按 id 反查：此时 id 尚未按姓名对齐（alignPersonIdsByName 在后），
  // 生成器的 ownerId 与 ownerName 各写一条，按 id 取会拿到另一个人，对齐后创建人≠负责人
  if (!opp.creatorName)
    opp.creatorName =
      (opp.creatorId === opp.ownerId && opp.ownerName) ||
      getUserNameByIdMock(opp.creatorId) ||
      '超级管理员'
  // 分配状态兜底按有无负责人判：无负责人（公海/待分配）一律兜成待分配(1)，
  // 一刀切兜成已分配(2)会让公海商机同时通过主列表 assignStatus!==1 的过滤，两边重复出现
  if (opp.assignStatus === undefined) opp.assignStatus = opp.ownerId ? 2 : 1
  // 补齐招投标立项分配字段：已转招投标(stage=4)的历史数据默认「待分配」，其余留空
  if (opp.biddingAssigneeId === undefined) opp.biddingAssigneeId = null
  if (opp.biddingAssigneeName === undefined) opp.biddingAssigneeName = ''
  if (opp.biddingAssignStatus === undefined) {
    opp.biddingAssignStatus = opp.stage === 4 ? '待分配' : ''
  }
  // 转化时间（转招投标审批通过时刻）：种子值由 backfillBiddingConvertTime 按审批单补齐
  if (opp.biddingConvertTime === undefined) opp.biddingConvertTime = null
  // 转化出的招投标项目 ID：立项后回写，历史数据默认未关联
  if (opp.biddingId === undefined) opp.biddingId = null
  if (opp.biddingName === undefined) opp.biddingName = null
  // 补齐商机基础新增字段：联系人/区域/行业线/招标公示/商机等级/分配部门/线索获取日期
  if (opp.contactName === undefined) opp.contactName = ''
  if (opp.contactPhone === undefined) opp.contactPhone = ''
  if (opp.contactAddress === undefined) opp.contactAddress = ''
  if (opp.businessRegion === undefined) opp.businessRegion = ''
  if (opp.industryLine === undefined) opp.industryLine = ''
  if (opp.relatedTenderUrl === undefined) opp.relatedTenderUrl = ''
  // 商机等级：历史数据按 id 轮流给 A/B/C，保证列表演示有分布
  if (opp.leadLevel === undefined) opp.leadLevel = ['A', 'B', 'C'][opp.id % 3]
  if (opp.deptId === undefined) opp.deptId = null
  if (opp.deptName === undefined) opp.deptName = ''
  // 线索获取日期：历史数据缺省取创建时间的日期部分
  if (opp.leadObtainDate === undefined) {
    opp.leadObtainDate = (opp.createTime || '').slice(0, 10)
  }
  // 商机来源兜底：合法录入值 1客户转介绍/3线下展会/4其他，5线索转化为系统生成来源；
  // 已废弃的 2招投标平台、空值、越界值统一兜底为「其他(4)」
  const VALID_SOURCES = [1, 3, 4, 5]
  if (!VALID_SOURCES.includes(opp.source)) {
    opp.source = 4
  }
})

// 演示数据：为前 5 条商机补齐联系人/区域/行业线/分配部门等，保证详情页有内容展示
const oppoDemoBasics = [
  {
    contactName: '刘建国',
    contactPhone: '13805100001',
    contactAddress: '上海市浦东新区世纪大道100号',
    businessRegion: '上海市',
    industryLine: '能源石化',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: 'https://www.chinabidding.com/notice/2026-hd-001'
  },
  {
    contactName: '陈晓芳',
    contactPhone: '13805100002',
    contactAddress: '江苏省南京市玄武区中山路8号',
    businessRegion: '江苏省/南京市',
    industryLine: '电信',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: ''
  },
  {
    contactName: '王志明',
    contactPhone: '13805100003',
    contactAddress: '江苏省苏州市工业园区星湖街',
    businessRegion: '江苏省/苏州市',
    industryLine: '移动',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: 'https://ggzy.suzhou.gov.cn/notice/2026-sz-018'
  },
  {
    contactName: '赵丽华',
    contactPhone: '13805100004',
    contactAddress: '山东省济南市历下区经十路',
    businessRegion: '山东省/济南市',
    industryLine: '能源石化',
    source: 3,
    deptId: 2,
    deptName: '华北大区',
    relatedTenderUrl: ''
  },
  {
    contactName: '孙国庆',
    contactPhone: '13805100005',
    contactAddress: '甘肃省兰州市城关区南昌路',
    businessRegion: '甘肃省/兰州市',
    industryLine: '联通',
    source: 4,
    deptId: 4,
    deptName: '西北大区',
    relatedTenderUrl: ''
  }
]
oppoDemoBasics.forEach((demo, i) => {
  const opp = mockOpportunities[i]
  if (opp) Object.assign(opp, demo)
})

// 演示数据补全：其余商机的基础信息按 id 轮换补齐，只填空值不覆盖已有值。
// 分配部门取组织架构里真实存在的节点、名称由 id 反查（原演示写死「华东大区」等名称与部门树对不上）；
// 行业线写字面量轮换而非按客户档案反查——customer.ts 与本模块互相 import，模块顶层调用会撞 TDZ
const OPP_FILL_CONTACTS = [
  ['周文斌', '江苏省南京市建邺区江东中路'],
  ['吴海燕', '广东省广州市天河区珠江新城'],
  ['郑立新', '北京市海淀区中关村南大街'],
  ['冯雅琴', '浙江省杭州市西湖区文三路'],
  ['蒋思远', '四川省成都市高新区天府大道'],
  ['韩晓东', '山东省青岛市市南区香港中路'],
  ['沈丽娟', '湖北省武汉市洪山区光谷大道']
]
// 业务区域与上方联系人地址按下标一一对应，取「省/市」文本（与省市字典 CHINA_REGIONS 同源），所在区域筛选可命中
const OPP_FILL_REGIONS = [
  '江苏省/南京市',
  '广东省/广州市',
  '北京市',
  '浙江省/杭州市',
  '四川省/成都市',
  '山东省/青岛市',
  '湖北省/武汉市'
]
const OPP_FILL_INDUSTRY = ['能源石化', '电信', '金融保险', '交通运输', '移动', '中小聚类', '联通']
const OPP_FILL_DETAIL_TAILS = [
  '客户已完成初步预算申报，计划下季度启动采购。',
  '已与客户信息中心完成两轮技术交流，待确认实施范围。',
  '客户关注交付周期与驻场人员配置，需提供服务方案。',
  '现有系统将于年底到期，客户有续签与扩容意向。',
  '客户需要完成项目立项审批后再开展招标。',
  '竞争对手已介入，需尽快安排高层拜访。',
  '客户希望先做试点，试点通过后再全面推广。'
]
const OPP_FILL_DEPT_IDS = [21, 22, 31, 33, 41, 24]
// 项目类型专属字段的演示模板：取种子 #1（支撑型）/#2（紧密型）的完整填写，详情专属字段组不留白
const OPP_SUPPORT_TEMPLATE = mockOpportunities.find((o) => o.id === 1)?.supportFields
const OPP_COMPACT_TEMPLATE = mockOpportunities.find((o) => o.id === 2)?.compactFields
// 声明为函数、在全部 push 完成后调用（见待分配场景 push 之后）：下方还有立项/待分配两批种子晚于此处入列
function fillOpportunityDemoBasics(opp) {
  const k = opp.id % 7
  // 晚于归一化入列的待分配种子没走上方 leadLevel 兜底，同口径补齐
  if (!opp.leadLevel) opp.leadLevel = ['A', 'B', 'C'][opp.id % 3]
  if (!opp.contactName) {
    opp.contactName = OPP_FILL_CONTACTS[k][0]
    opp.contactPhone = `1390510${String(opp.id).padStart(4, '0')}`
    opp.contactAddress = OPP_FILL_CONTACTS[k][1]
  }
  if (!opp.businessRegion) opp.businessRegion = OPP_FILL_REGIONS[k]
  if (!opp.industryLine) opp.industryLine = OPP_FILL_INDUSTRY[k]
  if (!opp.detail) {
    opp.detail = `${opp.customerName || '客户'}提出「${opp.name || '项目'}」建设需求，${OPP_FILL_DETAIL_TAILS[k]}`
  }
  if (!Array.isArray(opp.attachments) || !opp.attachments.length) {
    opp.attachments = [
      { name: `${opp.name || '商机'}-需求说明.pdf`, size: 204800 + (opp.id % 9) * 51200 }
    ]
  }
  if (!opp.relatedTenderUrl)
    opp.relatedTenderUrl = `https://www.ccgp.gov.cn/notice/2026-${String(opp.id).padStart(4, '0')}`
  // 公海 / 爬虫待审核 / 待分配商机尚未分配到部门，保持空
  if (opp.deptId == null && opp.ownerId && opp.assignStatus !== 1)
    opp.deptId = OPP_FILL_DEPT_IDS[opp.id % OPP_FILL_DEPT_IDS.length]
  if (opp.deptId != null) opp.deptName = getDepartmentNameByIdMock(opp.deptId) || opp.deptName
  // 项目类型：名称里写明了类型的按名称取，否则按 id 奇偶轮换
  if (!Array.isArray(opp.businessTypes) || !opp.businessTypes.length) {
    const name = String(opp.name || '')
    opp.businessTypes = name.includes('支撑型')
      ? [1]
      : name.includes('紧密型')
        ? [2]
        : [opp.id % 2 ? 1 : 2]
  }
  if (opp.businessTypes.includes(1) && !opp.supportFields && OPP_SUPPORT_TEMPLATE)
    opp.supportFields = JSON.parse(JSON.stringify(OPP_SUPPORT_TEMPLATE))
  if (opp.businessTypes.includes(2) && !opp.compactFields && OPP_COMPACT_TEMPLATE)
    opp.compactFields = JSON.parse(JSON.stringify(OPP_COMPACT_TEMPLATE))
}

// 立项分配演示：部分已转招投标商机预置为「已分配」，保证列表两种状态都有内容
const mockBiddingAssignRecords = []
let nextBiddingAssignRecordId = 1
// 已分配演示：分批归属两名投标负责人（超级管理员 id=1 / 张伟 id=2），
// 保证默认登录人(admin,id=1)在「招投标待立项」页开箱即有专属任务
const biddingAssigneeRotation = [
  { id: 1, name: '超级管理员' },
  { id: 2, name: '张伟' }
]
let assignedSeq = 0
mockOpportunities
  .filter((o) => o.stage === 4)
  .forEach((o, index) => {
    if (index % 3 === 0) {
      const assignee = biddingAssigneeRotation[assignedSeq % biddingAssigneeRotation.length]
      assignedSeq++
      o.biddingAssigneeId = assignee.id
      o.biddingAssigneeName = assignee.name
      o.biddingAssignStatus = '已分配'
      // 清掉批量生成器带来的项目关联：primaryOpportunityScenarios 用 mockOpportunities[index%12]
      // 展开种子，命中 id=11（已立项、biddingId=21）时会把它的项目 ID/名称一并复制过来。
      // 置回「已分配」却留着关联，会让列表的「立项名称」列显示一个不属于自己的项目（id=47 曾指向 #21）
      o.biddingId = null
      o.biddingName = null
      mockBiddingAssignRecords.push({
        id: nextBiddingAssignRecordId++,
        opportunityId: o.id,
        assigneeId: assignee.id,
        assigneeName: assignee.name,
        remark: '按行业归口分配立项',
        operator: '超级管理员',
        createTime: '2026-07-06 10:00:00'
      })
    }
  })

// 待立项演示数据：显式指派给登录人(超级管理员 id=1)的「已分配」立项任务。
// 不依赖上方按 index % 3 的轮换分支：轮换结果会随商机被作废(stage 变 8)，
// 或轮到别的负责人(id=47 归张伟)而变化，导致登录人的待立项页只剩「已立项」一行，
// 所以这里单独写死几条。
const pendingInitScenarios = [
  {
    name: '三一重工股份有限公司-紧密型项目-工程机械产线数据采集平台',
    customerId: 22,
    customerName: '三一重工股份有限公司',
    budget: 1260,
    industryLine: '中小聚类',
    businessRegion: '湖南省/长沙市',
    contactName: '周建国',
    contactPhone: '13800138021',
    contactAddress: '湖南省长沙市经济技术开发区三一路',
    deptId: 33,
    deptName: '销售部',
    createTime: '2026-07-20 09:30:00',
    updateTime: '2026-08-26 10:15:00'
  },
  {
    name: '南方电网广东电网公司-紧密型项目-配网设备状态感知系统',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    budget: 2080,
    industryLine: '能源石化',
    businessRegion: '广东省/广州市',
    contactName: '梁美玲',
    contactPhone: '13800138022',
    contactAddress: '广东省广州市越秀区东风中路',
    deptId: 4,
    deptName: '广州分公司',
    createTime: '2026-08-03 14:00:00',
    updateTime: '2026-08-28 16:40:00'
  },
  {
    name: '工商银行江苏省分行-支撑型项目-营业网点智能运维驻场服务',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    budget: 760,
    industryLine: '金融保险',
    businessRegion: '江苏省/南京市',
    contactName: '陆志明',
    contactPhone: '13800138023',
    contactAddress: '江苏省南京市鼓楼区中山北路',
    deptId: 3,
    deptName: '上海分公司',
    createTime: '2026-08-12 10:20:00',
    updateTime: '2026-09-01 09:05:00'
  }
].map((item, index) => ({
  id: 210 + index,
  name: item.name,
  customerId: item.customerId,
  customerName: item.customerName,
  // 已转招投标：立项分配的前置状态，缺此值不进两个立项页的过滤
  stage: 4,
  // 来源取「线下展会(3)」，避开爬虫来源(1)的归档字段补齐分支
  source: 3,
  ownerId: 1,
  ownerName: '超级管理员',
  creatorId: 1,
  creatorName: '超级管理员',
  assignStatus: 2,
  budget: item.budget,
  businessTypes: [2],
  supportFields: null,
  compactFields: null,
  contactName: item.contactName,
  contactPhone: item.contactPhone,
  contactAddress: item.contactAddress,
  businessRegion: item.businessRegion,
  industryLine: item.industryLine,
  relatedTenderUrl: '',
  leadLevel: ['A', 'B', 'C'][index % 3],
  leadObtainDate: item.createTime.slice(0, 10),
  deptId: item.deptId,
  deptName: item.deptName,
  nextFollowTime: null,
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  // 保留旧版商机测算文件，供关联招投标项目迁移历史版本。
  costEstimations: [
    {
      id: 900 + index,
      version: 1,
      fileName: `${item.name}-成本测算V1.xlsx`,
      fileSize: 280 + index * 12,
      remark: '已通过审批，具备转招投标条件',
      uploader: '超级管理员',
      uploadTime: item.updateTime
    }
  ],
  // 立项分配已完成、项目尚未创建：待立项页据此显示「创建招投标项目」按钮
  biddingAssigneeId: 1,
  biddingAssigneeName: '超级管理员',
  biddingAssignStatus: '已分配',
  biddingId: null,
  biddingName: null,
  createTime: item.createTime,
  updateTime: item.updateTime
}))
mockOpportunities.push(...pendingInitScenarios)
// 待指定投标负责人演示：已转招投标、立项状态「待分配」、负责人为超管，供待办 #22 指向。
// 放在 index%3 轮换之后入列并显式写「待分配」，不会被轮换成「已分配」，也没有招投标项目指向它，
// 兜底对账不会关掉对应待办
mockOpportunities.push({
  id: 215,
  name: '华能集团山东发电公司-紧密型项目-发电机组远程诊断平台',
  customerId: 11,
  customerName: '华能集团山东发电公司',
  stage: 4,
  source: 3,
  ownerId: 1,
  ownerName: '超级管理员',
  creatorId: 1,
  creatorName: '超级管理员',
  assignStatus: 2,
  budget: 640,
  businessTypes: [2],
  supportFields: null,
  compactFields: null,
  // 该商机在上方通用字段补齐循环之后才入列，补齐不会作用到它，这里按同一缺省值显式写出
  contactName: '',
  contactPhone: '',
  contactAddress: '',
  businessRegion: '',
  industryLine: '',
  relatedTenderUrl: '',
  leadLevel: 'C',
  leadObtainDate: '2026-08-18',
  deptId: null,
  deptName: '',
  nextFollowTime: null,
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimations: [],
  biddingAssigneeId: null,
  biddingAssigneeName: '',
  biddingAssignStatus: '待分配',
  biddingId: null,
  biddingName: null,
  createTime: '2026-08-18 09:00:00',
  updateTime: '2026-08-18 09:00:00'
})
// 已立项演示行(id=11)的分配记录：它的状态写在种子字面量里、没走上方轮换分支，
// 也就没进这张表，导出「立项分配说明」明细页时该行是空的。按其立项时间补一条
mockBiddingAssignRecords.push({
  id: nextBiddingAssignRecordId++,
  opportunityId: 11,
  assigneeId: 1,
  assigneeName: '超级管理员',
  remark: '按行业归口分配立项',
  operator: '超级管理员',
  createTime: '2026-06-16 11:00:00'
})
/**
 * 续标预填演示行：由「合同到期」线索转化而来的商机，sourceRefType=3 指向到期合同 29
 *
 * 有这一条，待立项页点「创建招投标项目」才跑得到续标自动预填分支
 * （buildBiddingPrefill 按 sourceRefType=3 把标的性质预填为「续标」并带出原合同）。
 * 挑合同 29 是因为它的顺延申请已被驳回后到期（见 contractFlow 记录 id=9），
 * 「顺延没批下来 → 合同到期 → 客户重新走招标」正好是续标的完整链路。
 * customerId 指向客户档案 51「国家电网安徽电力公司」（customer.ts 显式建档）：
 * 列表的客户名称/等级/编号均按 customerId 读取时反查档案，留空会三列全空
 */
mockOpportunities.push({
  id: 213,
  name: '国网安徽电力老旧计量装置改造框架项目（二期重新招标）',
  customerId: 51,
  customerName: '国家电网安徽电力公司',
  stage: 4,
  // 来源为线索转化，与溯源字段成对
  source: 5,
  sourceClueId: 60,
  sourceClueName: '国家电网安徽电力公司',
  // 溯源到期合同：3=合同到期，sourceRefId 为合同主键
  sourceRefType: 3,
  sourceRefId: 29,
  sourceRefName: '国网安徽电力老旧计量装置改造框架合同',
  ownerId: 1,
  ownerName: '超级管理员',
  creatorId: 1,
  creatorName: '超级管理员',
  assignStatus: 2,
  budget: 380,
  businessTypes: [2],
  supportFields: null,
  compactFields: null,
  contactName: '汪敏',
  contactPhone: '13800138024',
  contactAddress: '安徽省合肥市庐阳区濉溪路',
  businessRegion: '安徽省/合肥市',
  industryLine: '能源石化',
  relatedTenderUrl: '',
  leadLevel: 'A',
  leadObtainDate: '2026-08-20',
  deptId: 1,
  deptName: '总部',
  nextFollowTime: null,
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  // 保留旧版测算文件，不再作为转招投标的前置条件。
  costEstimations: [
    {
      id: 913,
      version: 1,
      fileName: '国网安徽电力老旧计量装置改造框架项目-成本测算V1.xlsx',
      fileSize: 316,
      remark: '已通过审批，具备转招投标条件',
      uploader: '超级管理员',
      uploadTime: '2026-08-25 15:00:00'
    }
  ],
  // 立项分配已完成、项目尚未创建：待立项页据此显示「创建招投标项目」按钮
  biddingAssigneeId: 1,
  biddingAssigneeName: '超级管理员',
  biddingAssignStatus: '已分配',
  biddingId: null,
  biddingName: null,
  createTime: '2026-08-20 10:00:00',
  updateTime: '2026-08-25 15:00:00'
})
// 与商机转招投标审批已通过种子对应的第六条业务记录。
const approvedConvertScenario = mockOpportunities.find((opportunity) => opportunity.id === 213)
if (approvedConvertScenario) {
  mockOpportunities.push({
    ...approvedConvertScenario,
    id: 214,
    name: '华东区域综合能源数字化升级项目',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    stage: 4,
    source: 3,
    sourceClueId: null,
    sourceClueName: '',
    sourceRefType: null,
    sourceRefId: null,
    sourceRefName: '',
    createTime: '2026-08-22 09:30:00',
    updateTime: '2026-08-29 15:00:00'
  })
}
mockBiddingAssignRecords.push({
  id: nextBiddingAssignRecordId++,
  opportunityId: 213,
  assigneeId: 1,
  assigneeName: '超级管理员',
  remark: '原合同到期后客户重新招标，按行业归口分配立项',
  operator: '超级管理员',
  createTime: '2026-08-25 15:00:00'
})
// 配套分配记录：待立项页与立项分配页的导出明细页(立项分配说明)读这张表，缺记录会导出空明细
pendingInitScenarios.forEach((opp) => {
  mockBiddingAssignRecords.push({
    id: nextBiddingAssignRecordId++,
    opportunityId: opp.id,
    assigneeId: opp.biddingAssigneeId,
    assigneeName: opp.biddingAssigneeName,
    remark: '按行业归口分配立项',
    operator: '超级管理员',
    createTime: opp.updateTime
  })
})

// 待分配演示数据：尚无负责人，等管理员在商机分配页手动分配，保证待分配菜单有内容
const pendingAssignScenarios = [
  {
    name: '交付反馈：某市政集团智慧水务平台商机',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    budget: 360,
    creatorId: 2,
    creatorName: '张伟'
  },
  {
    name: '交付反馈：某能源集团设备监测系统商机',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    budget: 520,
    creatorId: 3,
    creatorName: '李娜'
  },
  {
    name: '交付反馈：某银行数据治理二期商机',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    budget: 780,
    creatorId: 2,
    creatorName: '张伟'
  }
].map((item, index) => ({
  id: 200 + index,
  name: item.name,
  customerId: item.customerId,
  customerName: item.customerName,
  stage: 1,
  source: 1,
  // 待分配(assignStatus=1)就是还没有负责人：带负责人会让分配弹窗预填、详情显示有负责人
  ownerId: null,
  ownerName: '',
  creatorId: item.creatorId,
  creatorName: item.creatorName,
  assignStatus: 1,
  budget: item.budget,
  nextFollowTime: null,
  auditStatus: null,
  voidReason: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimations: [],
  createTime: '2026-07-15 09:00:00',
  updateTime: '2026-07-15 09:00:00'
}))
mockOpportunities.push(...pendingAssignScenarios)

// 线索转商机审批通过演示商机：与 clue.ts 中的已通过申请单一一对应，供详情审批流程回溯。
// 第 4 项为审批通过时间，须与 clue.ts 已通过申请单的 handleTime 一致：商机在审批通过时生成，
// 创建时间不能早于提交与审批；首条「线索转化」跟进的时间也取自这里的 createTime
const approvedClueConversionScenarios = [
  [220, 17, '国家电网江苏电力公司-配网设备状态监测平台', '2026-08-21 09:10:00'],
  [222, 21, '南方电网广东电网公司-输电线路无人机巡检', '2026-08-24 16:20:00'],
  [223, 23, '北京中科软件技术股份有限公司-研发效能度量平台', '2026-08-25 15:40:00'],
  [224, 25, '成都天府云计算有限公司-数据中心扩容', '2026-08-27 14:10:00'],
  [225, 28, '中国中车株洲所-设备预测性维护平台', '2026-08-28 10:00:00'],
  [226, 30, '工商银行江苏省分行-智能运营看板', '2026-08-29 11:20:00'],
  [227, 56, '国家电网江苏电力公司-苏州供电视频巡检平台', '2026-09-16 10:00:00']
]
mockOpportunities.push(
  ...approvedClueConversionScenarios.map(([id, sourceClueId, name, approvedTime], index) => ({
    id,
    name,
    // 客户与来源线索关联的客户档案一致；商机客户名称读取时按 customerId 反查，留空会显示为空
    customerId: EXTRA_CLUE_CUSTOMER_IDS[sourceClueId] ?? null,
    customerName: name.split('-')[0],
    stage: 2,
    source: 5,
    sourceClueId,
    sourceClueName: name.split('-')[0],
    ownerId: 1,
    ownerName: '超级管理员',
    creatorId: 1,
    creatorName: '超级管理员',
    assignStatus: 2,
    budget: 480 + index * 80,
    businessTypes: [2],
    supportFields: null,
    compactFields: null,
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    // 保留一条大区旧值样例：解析不出省市，选了所在区域时不命中，不选时正常显示
    businessRegion: '华东',
    industryLine: '政府事业',
    relatedTenderUrl: '',
    leadLevel: ['A', 'B', 'C'][index % 3],
    leadObtainDate: `2026-08-${String(20 + index).padStart(2, '0')}`,
    deptId: 1,
    deptName: '总部',
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimations: [],
    createTime: approvedTime,
    updateTime: approvedTime
  }))
)

// 基础信息演示补全：放在最后一批种子入列之后，覆盖全部商机
mockOpportunities.forEach(fillOpportunityDemoBasics)

// 已作废商机(stage=8)的作废前阶段种子：id → 作废前 stage
// 无此留存时「恢复」会一律回落到「待跟进」，补齐后恢复演示可还原到真实的作废前阶段
const PRE_VOID_STAGE_SEEDS = {
  26: 2,
  27: 1,
  28: 2,
  29: 3,
  30: 1,
  31: 2,
  32: 3,
  33: 1,
  34: 4,
  35: 2
}

// 补齐作废前阶段：仅作废态(stage=8)且命中种子的写入，其余统一给 null 保持字段一致
mockOpportunities.forEach((opp) => {
  opp.preVoidStage = opp.stage === 8 ? (PRE_VOID_STAGE_SEEDS[opp.id] ?? null) : null
})

/**
 * 演示数据对齐（立项分配第 10 条，方案 G）：招投标里标为「商机转化」且未作废的项目，
 * 对应商机改为已立项并记上项目编号，否则商机还停在谈判中、还能再立出第二个项目。
 * 只读招投标种子、不改它：投标负责人取项目负责人；项目已中标的商机置已赢单，其余置转招投标。
 * 已作废项目不算（招投标侧重复立项校验同样排除已作废项目），对应商机保持原状。
 * 必须在上方 index%3 轮换之后：轮换会把 stage=4 的商机改回「已分配」并清掉项目关联。
 * 推迟到微任务执行，取数走 getBiddingRowsForSeedAlign：它不派生客户字段，不碰 customer 模块的
 * mockCustomers。全量单测曾在借列表接口取数时报 mockCustomers TDZ（实测，列表接口会派生客户名）；
 * 推测原因是 Vite SSR 把 import 改写成异步加载，微任务早于 customer 模块求值（推断，未验证）。
 * 不管原因是什么，这里不再借列表接口取数就能规避。
 * 取数不受当前用户数据范围影响，与列表接口一样排除已合并项目，并手动排除已作废项目。
 * 人员编号已由各自模块对齐，本函数取到的是档案编号，无需再对齐
 */
function alignBiddingConvertedOpportunities() {
  const biddings = getBiddingRowsForSeedAlign().filter((b) => !b.voided)
  biddings
    .filter((b) => b.createType === '商机转化' && b.opportunityId != null)
    .forEach((b) => {
      const opp = mockOpportunities.find((o) => o.id === Number(b.opportunityId))
      if (!opp || opp.stage === 8) return
      opp.stage = b.bidResult === '已中标' ? 5 : 4
      topUpSeedFollows(opp)
      opp.biddingAssignStatus = '已立项'
      opp.biddingId = b.id
      opp.biddingName = b.name
      if (opp.biddingAssigneeId == null) {
        opp.biddingAssigneeId = b.ownerId ?? null
        opp.biddingAssigneeName = b.ownerName || ''
      }
      // 配套分配记录：导出「立项分配说明」明细页读这张表，缺记录会导出空明细
      if (!mockBiddingAssignRecords.some((r) => r.opportunityId === opp.id)) {
        mockBiddingAssignRecords.push({
          id: nextBiddingAssignRecordId++,
          opportunityId: opp.id,
          assigneeId: opp.biddingAssigneeId,
          assigneeName: opp.biddingAssigneeName,
          remark: '按行业归口分配立项',
          operator: opp.ownerName || '超级管理员',
          createTime: b.createTime || opp.updateTime
        })
      }
    })
}
queueMicrotask(alignBiddingConvertedOpportunities)

/**
 * 种子补齐转化时间：已转招投标、或已立项后中标的商机，取最近一次转招投标审批通过时刻；
 * 无审批单的历史种子取「最近更新时间」与最早分配记录时间中较早者（转化必然早于指定负责人）。
 * 排在 alignBiddingConvertedOpportunities 之后的微任务里：它会把部分商机改为转招投标/已赢单
 */
function backfillBiddingConvertTime() {
  mockOpportunities.forEach((opp) => {
    if (opp.biddingConvertTime) return
    if (opp.stage !== 4 && !isBiddingAssignEligible(opp)) return
    const assignTimes = mockBiddingAssignRecords
      .filter((r) => r.opportunityId === opp.id && r.createTime)
      .map((r) => r.createTime)
    const fallback = [opp.updateTime || opp.createTime, ...assignTimes].filter(Boolean).sort()[0]
    opp.biddingConvertTime = getConvertApprovedTimeMock(opp.id) || fallback || null
  })
}
queueMicrotask(backfillBiddingConvertTime)

// 人员 ID 按姓名对齐真实用户档案：种子里 ID 与姓名是两条独立写法（批量生成器用
// `(index % 5) + 1` 配一张固定姓名数组），不对齐会让负责人/创建人工号列显示他人工号
alignPersonIdsByName(mockOpportunities, [
  ['ownerId', 'ownerName'],
  ['creatorId', 'creatorName'],
  ['biddingAssigneeId', 'biddingAssigneeName']
])
// 立项分配记录同批对齐：它与商机的 biddingAssigneeId 写自同一张轮换表，
// 只对齐商机侧会让两边指向不同的人（记录里的对接人与商机上的对接人对不上）
alignPersonIdsByName(mockBiddingAssignRecords, [['assigneeId', 'assigneeName']])

// 判重演示商机的部门取负责人档案部门：判重提示按「负责人（部门）」展示，须在负责人 ID 对齐之后执行
mockOpportunities.forEach((opp) => {
  if (opp.id < 901 || opp.id > 913) return
  const dept = getUserDepartmentMock(opp.ownerId)
  if (!dept) return
  opp.deptId = dept.id
  opp.deptName = dept.name
})

{
  let nextId = Math.max(...mockOpportunities.map((opportunity) => opportunity.id)) + 1
  for (const stage of [1, 2, 3, 4, 5, 6, 7]) {
    const matching = mockOpportunities.filter((opportunity) => opportunity.stage === stage)
    const minimum = stage === 6 ? 11 : 10
    for (let index = matching.length; index < minimum; index++) {
      const source = matching[0]
      mockOpportunities.push({
        ...source,
        id: nextId++,
        name: `${source.name}（阶段样本${index + 1}）`,
        stage,
        biddingId: null,
        biddingName: '',
        biddingAssignStatus: null,
        biddingAssigneeId: null,
        biddingAssigneeName: '',
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`
      })
    }
  }
  for (const sourceValue of [1, 3, 4, 5]) {
    const matching = mockOpportunities.filter((opportunity) => opportunity.source === sourceValue)
    for (let index = matching.length; index < 10; index++) {
      const source = mockOpportunities.find((opportunity) => opportunity.source === 1)
      mockOpportunities.push({
        ...source,
        id: nextId++,
        name: `${source.name}（来源${sourceValue}样本${index + 1}）`,
        source: sourceValue,
        sourceClueId: null,
        sourceClueName: '',
        sourceRefType: null,
        sourceRefId: null,
        sourceRefName: '',
        biddingId: null,
        biddingName: '',
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 11:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 11:00:00`
      })
    }
  }
}

// 业务编号补齐（SJ-年月-流水-校验位），须在全部 push 之后执行
stampBizCode(mockOpportunities, 'opportunity')

// 回填线索种子的转化商机编号快照：clue.ts 顶层拿不到本模块的数组（TDZ），故倒过来由本模块推给它
backfillClueConvertedOppCodes(
  (id) => mockOpportunities.find((o) => o.id === Number(id))?.code || ''
)

// 同因回填招投标项目的所属客户（bidding.ts 顶层同样撞 mockOpportunities 的 TDZ）
backfillBiddingCustomers((id) => mockOpportunities.find((o) => o.id === id)?.customerId ?? null)

// 作废原因里引用的重复商机改用业务编号：原文案写死「与商机#3内容重复」这类裸数字，
// 与列表不再展示数字主键的口径冲突。id → 编号在 stamp 之后回源，编号规则变更时文案自动跟随
// 作废商机 id → [被重复的商机 id, 原措辞后缀]，措辞按各条原文保留差异，不做归一
const DUP_OPP_REF_SEEDS = { 26: [3, '内容重复'], 34: [2, '重复'] }
mockOpportunities.forEach((opp) => {
  const seed = DUP_OPP_REF_SEEDS[opp.id]
  if (!seed) return
  const dup = mockOpportunities.find((o) => o.id === seed[0])
  if (dup) opp.voidReason = `重复商机：与商机 ${dup.code} ${seed[1]}`
})

/**
 * 按 id 取商机业务编号（供线索转化快照等跨模块引用，避免别处拼裸数字主键）
 * 记录不存在时返回空串，由调用方决定降级
 */
export function getOpportunityCode(id) {
  return mockOpportunities.find((o) => o.id === Number(id))?.code || ''
}

/**
 * 按 id 取商机名称（供线索转化的操作日志摘要引用，避免跨模块直接暴露 mockOpportunities）
 * 记录不存在时返回空串，由调用方决定降级
 */
export function getOpportunityName(id) {
  return mockOpportunities.find((o) => o.id === Number(id))?.name || ''
}

let nextOpportunityId = 69

// 跟进记录数据
const mockFollows = [
  {
    id: 1,
    opportunityId: 1,
    followType: '面谈',
    content: '与客户技术负责人深入沟通需求，确认平台核心功能范围，客户对方案认可度高',
    stage: 3,
    nextPlan: '准备详细技术方案和报价',
    nextFollowTime: '2026-07-10 10:00:00',
    operator: '超级管理员',
    createTime: '2026-06-20 15:00:00',
    updateTime: '2026-06-20 15:00:00'
  },
  {
    id: 2,
    opportunityId: 1,
    followType: '电话',
    content: '首次电话沟通，了解客户初步预算和采购时间线',
    stage: 2,
    nextPlan: '安排上门拜访',
    nextFollowTime: '2026-06-20 10:00:00',
    operator: '超级管理员',
    createTime: '2026-05-15 09:00:00',
    updateTime: '2026-05-15 09:00:00'
  },
  {
    id: 3,
    opportunityId: 8,
    followType: '面谈',
    content: '与南网技术部确认监测点位与硬件选型，客户认可整体方案',
    stage: 3,
    nextPlan: '提交正式报价并推进合同评审',
    nextFollowTime: '2026-07-13 14:00:00',
    operator: '超级管理员',
    createTime: '2026-06-27 16:00:00',
    updateTime: '2026-06-27 16:00:00'
  },
  {
    id: 4,
    opportunityId: 8,
    followType: '电话',
    content: '电话回访客户，确认预算已获内部批复',
    stage: 3,
    nextPlan: '安排面谈敲定细节',
    nextFollowTime: '2026-06-27 14:00:00',
    operator: '超级管理员',
    createTime: '2026-06-15 10:00:00',
    updateTime: '2026-06-15 10:00:00'
  },
  {
    id: 5,
    opportunityId: 6,
    followType: '微信',
    content: '微信沟通项目管理平台的角色权限需求',
    stage: 2,
    nextPlan: '整理需求清单发客户确认',
    nextFollowTime: '2026-07-11 09:30:00',
    operator: '超级管理员',
    createTime: '2026-06-24 15:00:00',
    updateTime: '2026-06-24 15:00:00'
  },
  {
    id: 6,
    opportunityId: 7,
    followType: '邮件',
    content: '邮件发送数据中台一期建设方案与成本测算说明',
    stage: 2,
    nextPlan: '等待客户立项审批反馈',
    nextFollowTime: '2026-07-14 10:00:00',
    operator: '超级管理员',
    createTime: '2026-06-26 11:00:00',
    updateTime: '2026-06-26 11:00:00'
  },
  {
    id: 7,
    opportunityId: 10,
    followType: '面谈',
    content: '现场确认数字化改造范围与投标意向，后续转招投标项目后提交成本测算审批',
    stage: 4,
    nextPlan: '推进招投标立项',
    nextFollowTime: null,
    operator: '超级管理员',
    createTime: '2026-06-15 15:00:00',
    updateTime: '2026-06-15 15:00:00'
  }
]

// 演示数据补全：已进入跟进的商机（阶段 2-7 且有负责人）若无跟进记录，按阶段生成 3-5 条
// （跟进中 3 条、谈判中 4 条、转招投标及结果态 5 条）。
// 待跟进(1)本就没有跟进、作废(8)不展示，均不补；操作人取负责人，与「谁跟进谁记录」口径一致。
// id 从 100 起与人工新增（nextFollowId 自增）错开
const FOLLOW_SEED_STEPS = [
  ['电话', '电话沟通初步需求，确认对接人与采购节奏', '安排上门交流'],
  ['面谈', '上门交流业务痛点，客户认可整体服务方案方向', '输出详细方案与报价'],
  ['邮件', '发送服务方案与报价说明，客户反馈需内部评审', '跟进评审结论'],
  ['微信', '客户反馈评审意见，商务条款仍需进一步协商', '准备商务谈判材料'],
  ['电话', '电话确认客户内部立项进度，预算额度已初步落实', '约客户分管领导交流'],
  ['面谈', '与客户分管领导会面，明确服务范围、人员配置与考核要求', '修订服务方案'],
  ['邮件', '发送修订后的方案与报价明细，补充同类项目案例材料', '跟进客户比选结果'],
  ['微信', '客户对接人反馈价格仍偏高，希望在付款周期上给予支持', '内部评估商务让步空间']
]
/** 补全种子条数：跟进中 3 条、谈判中 4 条、转招投标及结果态 5 条 */
function seedFollowCountOf(stage) {
  return stage === 2 ? 3 : stage === 3 ? 4 : 5
}

/** 补全种子第 n 条（从 0 起）的跟进时间：商机创建后每 6 天一条 */
function seedFollowTimeOf(opp, n) {
  const base = Date.parse(String(opp.createTime || '2026-06-01 09:00:00').replace(' ', 'T'))
  const at = new Date(base + (n + 1) * 6 * 86400000)
  const pad = (v) => String(v).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} 10:00:00`
}

/** 生成补全种子第 n 条跟进（共 count 条） */
function buildSeedFollow(opp, n, count, id) {
  const [followType, content, nextPlan] = FOLLOW_SEED_STEPS[(opp.id + n) % FOLLOW_SEED_STEPS.length]
  const time = seedFollowTimeOf(opp, n)
  const last = n === count - 1
  return {
    id,
    opportunityId: opp.id,
    followType,
    content,
    // 前半记在跟进中、后半记在谈判中（均不超过当前阶段），末条记在当前阶段，时间线的阶段推进才连贯
    stage: last ? opp.stage : Math.min(n < count / 2 ? 2 : 3, opp.stage),
    nextPlan,
    // 中间记录的下次跟进时间即下一条记录的时间；末条仅跟进中/谈判中预设下一次计划（仍在跟进，
    // 工作台据此出跟进提醒），转招投标及结果态不预设。此处不能引用下方的 FOLLOW_ACTIVE_STAGES（声明在后，会 TDZ）
    nextFollowTime: last && opp.stage > 3 ? null : seedFollowTimeOf(opp, n + 1),
    operator: opp.ownerName,
    createTime: time,
    updateTime: time
  }
}

{
  let seedFollowId = 100
  mockOpportunities.forEach((opp) => {
    if (opp.stage < 2 || opp.stage > 7 || !opp.ownerName) return
    if (mockFollows.some((f) => f.opportunityId === opp.id)) return
    const count = seedFollowCountOf(opp.stage)
    let lastFollow = null
    for (let n = 0; n < count; n++) {
      lastFollow = buildSeedFollow(opp, n, count, seedFollowId++)
      mockFollows.push(lastFollow)
    }
    // 主表计划时间与最新一条跟进保持一致，下方孤立时间清理才不会把它清掉
    opp.nextFollowTime = lastFollow?.nextFollowTime ?? null
  })
}

// 自增起点取现有最大 id 之后：补全种子占用了 100 起的号段，写死起点会与之撞号
let nextFollowId = Math.max(0, ...mockFollows.map((f) => f.id)) + 1

// 种子里直接标成已转化的线索没走审批流程，转出的商机缺「线索转化」首条跟进，这里按真实流程补上。
// 须在上方补全种子之后：补全种子会跳过已有跟进的商机，先插会让这些商机生成不出补全跟进。
// 须在下方计划时间清理之前：清理按全部跟进记录核对计划时间，首条跟进要先入列再参与核对。
// 内容取线索详情；跟进人取转商机审批人（真实流程由审批人通过时写入）；
// 时间取商机创建时间（即审批通过生成商机的时刻）；阶段记待跟进（转化生成商机时的阶段）
{
  const approverName = getNodeApprover('clueConvert', '线索转化审批')?.name || SUPER_ADMIN_NAME
  mockOpportunities
    .filter((o) => Number(o.source) === 5 && o.sourceClueId != null)
    .forEach((opp) => {
      if (mockFollows.some((f) => f.opportunityId === opp.id && f.followType === '线索转化')) return
      const clue = mockClues.find((c) => c.id === Number(opp.sourceClueId))
      if (!clue?.converted || clue.convertedOpportunityId !== opp.id || !clue.detail) return
      mockFollows.push({
        id: nextFollowId++,
        opportunityId: opp.id,
        followType: '线索转化',
        content: clue.detail,
        stage: 1,
        nextPlan: '',
        nextFollowTime: null,
        operator: approverName,
        createTime: opp.createTime,
        updateTime: opp.createTime
      })
    })
}

// 商机主表的计划时间必须能追溯到实际跟进记录；清理历史种子中没有明细支撑的孤立时间。
mockOpportunities.forEach((opp) => {
  if (opp.nextFollowTime && !hasOpportunityFollowPlan(opp.id, opp.nextFollowTime, mockFollows)) {
    opp.nextFollowTime = null
  }
})

/**
 * 种子商机阶段被改写后（按招投标对齐为转招投标/已赢单），补全种子仍是按旧阶段生成的：
 * 条数不够的沿原时间线续上缺的几条，够的只把末条改记到新阶段；
 * 只处理全部为补全种子（id≥100）的商机，手写跟进不动
 */
function topUpSeedFollows(opp) {
  // 状态调整留痕、线索转化首条跟进都不属于补全种子，不计入条数
  const own = mockFollows.filter(
    (f) => f.opportunityId === opp.id && f.followType !== '状态调整' && f.followType !== '线索转化'
  )
  if (!own.length || own.some((f) => f.id < 100)) return
  // 调用方只会把阶段改成转招投标/已赢单，均不再跟进：主表计划时间随之清空，与新末条不预设计划一致
  opp.nextFollowTime = null
  const count = seedFollowCountOf(opp.stage)
  const prevLast = own.reduce((a, b) => (b.createTime > a.createTime ? b : a))
  // 条数已够（原阶段同为 5 条档）：只把末条改记到新阶段，时间线停在当前阶段
  if (own.length >= count) {
    prevLast.stage = opp.stage
    prevLast.nextFollowTime = null
    return
  }
  prevLast.nextFollowTime = seedFollowTimeOf(opp, own.length)
  for (let n = own.length; n < count; n++) {
    mockFollows.push(buildSeedFollow(opp, n, count, nextFollowId++))
  }
}

/** 商机跟进提醒的待办来源类型（与二次分配待办的 'opportunity' 区分，按它对账与关闭） */
const FOLLOW_REMINDER_SOURCE = 'opportunityFollow'
registerReminderCustomerResolver(['opportunity', FOLLOW_REMINDER_SOURCE], (reminder) => {
  const opportunity = mockOpportunities.find((item) => item.id === Number(reminder.sourceId))
  return opportunity?.customerId != null ? getCustomerNameByIdMock(opportunity.customerId) : ''
})
/** 还需跟进的阶段：待跟进/跟进中/谈判中；转招投标后由招投标接手，结果态与作废不再跟进 */
const FOLLOW_ACTIVE_STAGES = [1, 2, 3]

// 跟进提醒：商机填了下次跟进时间就派给负责人，截止时间即下次跟进时间
bindPlanReminder({
  sourceType: FOLLOW_REMINDER_SOURCE,
  type: '跟进提醒',
  records: () => mockOpportunities,
  spec: (opp) => {
    if (!FOLLOW_ACTIVE_STAGES.includes(opp.stage)) return null
    // 转招投标审批中不能写跟进（addFollowMock 会拒绝），也就不派跟进提醒
    if (isOpportunityConvertLocked(opp)) return null
    if (!opp.nextFollowTime || !opp.ownerId) return null
    // 仅由最近一次实际跟进支撑当前计划，旧记录里的已兑现计划不能再次生成提醒
    const hasPlan = hasOpportunityFollowPlan(opp.id, opp.nextFollowTime, mockFollows)
    if (!hasPlan) return null
    const plan = getLatestOpportunityFollow(opp.id, mockFollows)?.nextPlan
    return {
      deadline: opp.nextFollowTime,
      assigneeId: opp.ownerId,
      assigneeName: opp.ownerName || '',
      content: `商机「${opp.name}」需跟进${plan ? `：${plan}` : ''}`,
      project: opp.name,
      path: '/opportunity/list'
    }
  }
})

// ==================== 商机 Mock 函数 ====================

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

/** 通用列表筛选（供商机列表/公海池/作废池/审核复用） */
/**
 * 商机通用筛选
 * @param params 查询条件
 * @param options.skipOwnerScope 为 true 时不按负责人数据范围过滤，由调用方自行控制可见范围：
 *   公海池（公海商机无负责人，与线索公海池口径一致）、商机分配页（D69：按商机分配查看范围过滤，与线索分配页口径一致）
 */
function filterOpportunities(params = {}, { skipOwnerScope = false } = {}) {
  const {
    code,
    name,
    customerName,
    regionPath,
    stage,
    source,
    leadLevel,
    ownerId,
    ownerIds,
    creatorId,
    auditStatus,
    assignStatus,
    convertStatus,
    businessType,
    keywords,
    startTime,
    endTime,
    recentFollowStartTime,
    recentFollowEndTime
  } = params || {}
  let list = skipOwnerScope
    ? [...mockOpportunities]
    : mockOpportunities.filter((o) => currentUserCanAccessData(o.ownerId))
  if (code) list = list.filter((o) => matchBizCode(o.code, code))
  if (name) list = list.filter((o) => o.name.includes(name))
  // 按 customerId 实时派生的档案名比对，与列表展示同口径（客户改名后旧快照名不再参与匹配）
  if (customerName)
    list = list.filter((o) => getCustomerNameByIdMock(o.customerId).includes(customerName))
  // 所在区域：业务区域「省/市」文本按省市字典解析后做路径前缀匹配；旧值（如「华东」）解析不出省份则不命中
  list = list.filter((o) => matchRegionPath(o.businessRegion, regionPath))
  if (stage) list = list.filter((o) => o.stage === Number(stage))
  if (source) list = list.filter((o) => o.source === Number(source))
  if (leadLevel) list = list.filter((o) => o.leadLevel === leadLevel)
  // 项目类型：单值命中商机 businessTypes 多值数组即匹配
  if (businessType)
    list = list.filter(
      (o) => Array.isArray(o.businessTypes) && o.businessTypes.includes(Number(businessType))
    )
  if (ownerId) list = list.filter((o) => o.ownerId === Number(ownerId))
  // 负责人多选：命中任一人即匹配；空数组不过滤（与 ownerId 同时传时取交集）
  if (Array.isArray(ownerIds) && ownerIds.length) {
    const ids = ownerIds.map(Number)
    list = list.filter((o) => o.ownerId != null && ids.includes(o.ownerId))
  }
  if (creatorId) list = list.filter((o) => o.creatorId === Number(creatorId))
  if (auditStatus) list = list.filter((o) => o.auditStatus === Number(auditStatus))
  if (assignStatus) list = list.filter((o) => o.assignStatus === Number(assignStatus))
  if (convertStatus) {
    list = list.filter((o) => opportunityConvertStateOf(o) === String(convertStatus))
  }
  if (keywords) list = list.filter((o) => (o.crawlerKeywords || '').includes(keywords))
  if (startTime) list = list.filter((o) => toDateKey(o.createTime) >= toDateKey(startTime))
  if (endTime) list = list.filter((o) => toDateKey(o.createTime) <= toDateKey(endTime))
  if (recentFollowStartTime || recentFollowEndTime) {
    list = list.filter((o) =>
      matchesFollowTimeRange(
        getLatestFollowTime(mockFollows.filter((f) => f.opportunityId === o.id)),
        recentFollowStartTime,
        recentFollowEndTime
      )
    )
  }
  return list
}

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 已结束阶段：已赢单 5 / 已输单 6 / 已终止 7，转化状态虽为未发起，但不再需要处理 */
const OPPORTUNITY_CLOSED_STAGES = [5, 6, 7]

/** 转化状态排序分组：未发起/已撤回 → 已驳回 → 审批中 → 已转招投标 */
const OPPORTUNITY_CONVERT_SORT_RANK = {
  none: 0,
  withdrawn: 0,
  rejected: 1,
  pending: 2,
  converted: 3
}

/**
 * 商机列表排序分组值：已结束阶段统一沉底（4），其余按 opportunityConvertStateOf 口径分组
 * @param opp 商机记录
 */
function opportunityListSortRank(opp) {
  if (OPPORTUNITY_CLOSED_STAGES.includes(opp.stage)) return 4
  return OPPORTUNITY_CONVERT_SORT_RANK[opportunityConvertStateOf(opp)] ?? 0
}

/**
 * 商机列表比较器：先按分组，组内按创建时间倒序，同一时间再按 id 倒序兜底
 * 不直接用 id 排：新建商机 id 从 69 起，小于多数种子 id，按 id 会沉到组底
 */
function compareOpportunityForList(a, b) {
  return opportunityListSortRank(a) - opportunityListSortRank(b) || compareCreateTimeDesc(a, b)
}

/**
 * 商机列表（排除作废、纯待审核爬虫商机、待分配商机）
 * 排序：未提交 → 已驳回 → 审批中 → 已转招投标 → 已结束，组内按创建时间倒序
 */
export function getOpportunityListMock(params = {}) {
  // 超时释放改由系统定时检查统一入口执行（scheduledChecks），列表读取前已跑过
  const { page = 1, pageSize = 20 } = params || {}
  // 追加排除无负责人记录：与公海池（无负责人）互斥，不单靠 assignStatus 兜底值
  const list = filterOpportunities(params)
    .filter((o) => o.stage !== 8 && o.auditStatus !== 1 && o.assignStatus !== 1 && o.ownerId)
    // 排序须在分页前完成，否则只能排当前页
    .sort(compareOpportunityForList)
  // 关联编号只对当页记录派生：放 paginate 之后避免整表反查
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

/** 覆盖审计读取全量种子，不触发列表扫描或分页副作用。 */
export function getOpportunityRowsForMockAudit() {
  return mockOpportunities.map(withOpportunityRefCodes)
}

/**
 * 给商机补关联实体业务编号：客户 / 转化出的招投标项目 / 来源线索
 *
 * 读取时派生而非落种子快照：customer.ts 与 clue.ts 都与本模块互相 import，
 * 在模块顶层反查会因执行顺序拿到空值，而 mock 挂 @ts-nocheck 四种静态检查都查不出。
 * 返回浅拷贝，不把派生字段写回 mockOpportunities 种子。
 */
function withOpportunityRefCodes(opp) {
  if (!opp) return opp
  return {
    ...opp,
    customerName: getCustomerNameByIdMock(opp.customerId),
    recentFollowTime: getLatestFollowTime(mockFollows.filter((f) => f.opportunityId === opp.id)),
    // 审批中心与列表统一读取派生转化状态，避免把“审批中”误当成阶段变化
    convertStatus: opportunityConvertStateOf(opp),
    customerCode: getCustomerCodeByIdMock(opp.customerId),
    // 客户等级按所属客户的档案等级带出，不在商机上单独维护（3.5.4.1-1）。
    // 只要客户档案存在就以档案为准，未定级显示为空；仅客户查不到（如已删除）时才用快照兜底，
    // 否则换了所属客户、新客户又未定级时，会把旧客户的等级显示在新客户名下
    customerGrade: customerExistsByIdMock(opp.customerId)
      ? getCustomerGradeByIdMock(opp.customerId)
      : opp.customerGrade || '',
    biddingCode: getBiddingCodeByIdMock(opp.biddingId),
    sourceClueCode: getClueCodeByIdMock(opp.sourceClueId),
    // 人员编号：工号(GH-)，与各自的姓名列成对
    ownerCode: getUserCodeByIdMock(opp.ownerId),
    ownerDeptName: getUserDepartmentMock(opp.ownerId)?.name || '',
    creatorCode: getUserCodeByIdMock(opp.creatorId),
    biddingAssigneeCode: getUserCodeByIdMock(opp.biddingAssigneeId)
  }
}

/** 作废商机列表（仅 stage=8 作废商机，供列表页「已作废」Tab 承载） */
export function getVoidOpportunityListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter((o) => o.stage === 8)

  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

/**
 * 恢复作废商机：stage=8 还原到作废前阶段（无留存则回待跟进 1），清空作废原因。
 * 还原到「转招投标」且仍待分配时，补派作废时被对账关掉的「待指定投标负责人」待办。
 * 已知缺口：还原时若状态为「已分配」，作废时被关掉的「请创建招投标项目」待办不会补回。
 * 目前 stage=4 的商机不允许作废，触发不到；日后放开作废 stage=4 时需一并补派。
 */
export function restoreOpportunityMock(id) {
  const opp = mockOpportunities.find((o) => o.id === Number(id))
  if (!opp) throw new Error('商机不存在')
  // 数据范围：只能恢复本人及下属负责的商机（超管放行），与作废同口径
  // 先于状态校验，范围外的请求只得到「无权访问」，不泄露商机状态
  assertCurrentUserCanAccessData(opp.ownerId, '商机')
  if (opp.stage !== 8) throw new Error('该商机非作废状态，无需恢复')
  const target = opp.preVoidStage || 1
  // 改写前拷贝，供日志出「商机状态 / 作废原因」前后值
  const before = { ...opp }
  opp.stage = target
  opp.preVoidStage = null
  opp.voidReason = ''
  // 修复既有缺陷：原实现只清 stage 未复位 auditStatus，
  // 恢复后同步还原审核状态，避免有效商机仍被识别为失效
  if (opp.auditStatus === 3) opp.auditStatus = 2
  opp.updateTime = nowDateTime()
  // 负责人去向看作废那一刻有没有负责人（D54～D56，与线索同一套判定）：
  // 有且恢复时仍启用 → 归还并从恢复时间重新计时；没有或已停用 → 直接进公海池和待分配页
  // 终态商机（已赢单/已输单/已终止）恢复后没有负责人的，只进待分配页，不进公海（D70）
  // 作废不清负责人，演示种子没有 voidOwnerId 时以当前负责人为作废时负责人
  const ownerDecision = resolveRestoreOwner({
    ownerIdAtVoid: 'voidOwnerId' in opp ? opp.voidOwnerId : opp.ownerId,
    isUserActive: isUserActiveMock,
    getUserName: getUserNameByIdMock
  })
  applyRestoreOwner(opp, ownerDecision, opp.updateTime)
  opp.voidOwnerId = null
  // 记录恢复操作日志：无负责人去向按恢复后的实际公海判定写（须在 applyRestoreOwner 之后，负责人已清空），
  // 在公海写「公海池」，终态等不进公海的只写「待分配」（D70）
  const poolLabel = isInSeaPool(opp) ? '公海池' : '待分配'
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'status',
    summary: `恢复作废商机，状态还原为「${stageLabel(target)}」${restoreOwnerSummary(ownerDecision, { poolLabel })}`,
    before,
    after: opp
  })
  // 作废时立项待办已被对账关闭，恢复后仍待分配就得补派，否则负责人没有提醒入口
  if (opp.stage === 4 && opp.biddingAssignStatus === '待分配') dispatchBiddingAssignReminder(opp)
  return opp
}

/**
 * 当前登录人是否该商机立项任务的投标负责人（与招投标待立项列表同一准入口径，认人只按档案编号）
 * 只用于读放行：投标负责人可只读查看本人立项任务所属商机的详情与跟进记录，不受商机负责人数据范围限制
 */
function isCurrentBiddingAssignee(opp) {
  const me = currentUser().id
  if (me == null || opp.biddingAssigneeId == null) return false
  if (Number(opp.biddingAssigneeId) !== Number(me)) return false
  return (
    isBiddingAssignEligible(opp) &&
    (opp.biddingAssignStatus === '已分配' || opp.biddingAssignStatus === '已立项')
  )
}

/**
 * 商机读权限：公海商机任何人可看（便于认领）；其余按商机负责人数据范围；
 * 另放行本人立项任务的投标负责人，以及商机在本人分配查看范围内、且列在商机分配页的查看人（D75），
 * 这两种只读，写操作仍按原规则校验
 * @returns 'scope' 数据范围内可读写 / 'assignee' 仅投标负责人只读 /
 *   'assignViewer' 仅分配查看人只读 / '' 无权
 */
function opportunityReadAccess(opp) {
  if (isInSeaPool(opp) || currentUserCanAccessData(opp.ownerId)) return 'scope'
  if (isCurrentBiddingAssignee(opp)) return 'assignee'
  return isPendingAssignListed(opp) && opportunityViewScope.canView(opp.businessRegion)
    ? 'assignViewer'
    : ''
}

export function getOpportunityDetailMock(id) {
  const opp = mockOpportunities.find((o) => o.id === Number(id))
  if (!opp) throw new Error('商机不存在')
  const access = opportunityReadAccess(opp)
  if (!access) throw new Error('无权访问该商机')
  // readOnlyAccess：仅凭投标负责人或分配查看人（D75）身份可看，详情页据此隐藏编辑、添加跟进等写入口
  const readOnlyAccess = access === 'assignee' || access === 'assignViewer'
  return { ...withOpportunityRefCodes(opp), readOnlyAccess }
}

/** 内部数据迁移读取：招投标历史测算初始化需从关联商机复制文件，不能受当前登录人的数据范围影响。 */
export function getOpportunityCostEstimationsForBiddingMigrationMock(id) {
  const opp = mockOpportunities.find((o) => o.id === Number(id))
  if (!opp) throw new Error('商机不存在')
  return (Array.isArray(opp.costEstimations) ? opp.costEstimations : []).map((file) => ({
    ...file
  }))
}

/** 按客户 ID 获取商机（供客户详情聚合使用） */
export function getOpportunitiesByCustomerMock(customerId) {
  return mockOpportunities.filter((o) => o.customerId === customerId).map(withOpportunityRefCodes)
}

/** 新增商机负责人：线索转化沿用线索负责人，普通新建固定归创建人。 */
function resolveOwnerOnCreate(data, creatorId, creatorName) {
  // 线索转商机审批通过后沿用线索负责人；普通商机始终归属当前创建人。
  if (Number(data?.source) === 5 && data.ownerId != null && data.ownerId !== '') {
    const ownerId = Number(data.ownerId)
    return { ownerId, ownerName: assertActiveUser(ownerId, '负责人'), assignStatus: 2 }
  }
  return resolveOpportunityOwnerOnCreate(data, creatorId, creatorName)
}

// 手工录入可选的商机来源：5线索转化只能由线索转商机写入（与表单 SOURCE_OPTIONS 一致）
const MANUAL_SOURCES = [1, 3, 4]
const LEAD_LEVELS = ['A', 'B', 'C']
// 联系人电话格式：与字段定义 validation.regexCustom、导入校验同一条正则
const CONTACT_PHONE_RE = /^[\d\-+() ]{6,20}$/

/** 文本字段必填 + 长度校验（与字段定义 validation 同口径），不通过抛错 */
function assertText(value, label, { required = false, min = 0, max = 0 } = {}) {
  const s = String(value ?? '').trim()
  if (!s) {
    if (required) throw new Error(`请填写${label}`)
    return
  }
  if (min && s.length < min) throw new Error(`${label}至少 ${min} 个字`)
  if (max && s.length > max) throw new Error(`${label}不能超过 ${max} 个字`)
}

/**
 * 手工新增商机的服务端校验（通用方案 B）：与「商机详情/基本信息」编排必填项及字段校验同口径，
 * 页面新增与批量导入都经此入口；不通过抛错，不再静默兜默认值
 */
function assertOpportunityForm(data) {
  assertText(data.name, '商机名称', { required: true, min: 2, max: 100 })
  if (data.customerId == null || data.customerId === '') throw new Error('请选择所属客户')
  assertText(data.contactName, '联系人姓名', { required: true, max: 50 })
  const phone = String(data.contactPhone ?? '').trim()
  if (!phone) throw new Error('请填写联系人电话')
  if (!CONTACT_PHONE_RE.test(phone)) throw new Error('联系人电话格式不正确')
  assertText(data.contactAddress, '联系地址', { max: 200 })
  // 业务区域：页面、导入均必填（编排 required=1），服务端同口径
  assertText(data.businessRegion, '业务区域', { required: true, max: 50 })
  // 行业线不属于商机录入项，不校验（用户 2026-12-09 确认）
  const budget = Number(data.budget)
  if (data.budget == null || data.budget === '' || Number.isNaN(budget)) {
    throw new Error('请填写商机金额')
  }
  if (budget < 0) throw new Error('商机金额不能小于 0')
  if (!Array.isArray(data.businessTypes) || data.businessTypes.length === 0) {
    throw new Error('请选择项目类型')
  }
  if (data.source == null || data.source === '') throw new Error('请选择商机来源')
  if (Number(data.source) === 5)
    throw new Error('「线索转化」来源只能由线索转商机生成，不能手工选择')
  if (!MANUAL_SOURCES.includes(Number(data.source))) throw new Error('商机来源不合法')
  if (!LEAD_LEVELS.includes(data.leadLevel)) throw new Error('请选择商机等级')
}

/**
 * POST /admin/crm/opportunity/add：页面新增 / 批量导入入口，先做同口径校验再落库
 * 线索转商机不走这里，直接调 addOpportunityMock（来源固定为线索转化）
 */
export function findOpportunityDuplicatesMock(data = {}) {
  const customerId =
    data.customerId == null || data.customerId === '' ? null : Number(data.customerId)
  const contactName = normalizeOpportunityDuplicateContact(data.contactName)
  if (customerId == null || !contactName) return []
  return mockOpportunities
    .filter((opportunity) => isOpportunityDuplicateMatch(opportunity, { customerId, contactName }))
    .map((opportunity) => ({
      id: opportunity.id,
      code: opportunity.code || '',
      name: opportunity.name || '',
      ownerName: opportunity.ownerName || '公海池',
      deptName: opportunity.deptName || '未分配部门'
    }))
}

export function addOpportunityFormMock(data = {}) {
  assertOpportunityForm(data)
  if (findOpportunityDuplicatesMock(data).length) {
    throw new Error('存在重复商机，请确认后提交审批')
  }
  // 手工新增不支持指定负责人：负责人始终为当前创建人；负责人后续可在商机分配页手动调整。
  // 招投标项目不在页面新增和导入里录入（3.5.4.1-2），入参带了也不采信
  const {
    ownerId: _ownerId,
    ownerName: _ownerName,
    relatedTenderUrl: _relatedTenderUrl,
    ...rest
  } = data
  return addOpportunityMock({ ...rest, source: Number(data.source) })
}

/**
 * 新增商机（全员录入）
 * 负责人归属见 resolveOwnerOnCreate；创建人取当前登录人（方案 A），不采信请求里的创建人
 */
export function addOpportunityMock(data) {
  // 字典页开启唯一性的字段：提交时对已有商机查重（线索转化、重复审批通过也走这里）
  assertUniqueFields(OPP_FORM_LOC, data, mockOpportunities)
  const me = currentUser()
  const creatorId = me.id
  const creatorName = me.name
  // 负责人归属判定（三分支，详见 resolveOwnerOnCreate）
  const { ownerId, ownerName, assignStatus } = resolveOwnerOnCreate(data, creatorId, creatorName)
  const opportunityId = nextOpportunityId++
  const createdAt = nowDateTime()
  const newOpp = {
    id: opportunityId,
    code: nextBizCode('opportunity', opportunityId, createdAt),
    name: data.name || '',
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    // 客户等级不采信入参，按所属客户的档案等级带出（3.5.4.1-1）
    customerGrade: getCustomerGradeByIdMock(data.customerId) || '',
    // 联系人/区域/行业线/招标公示：透传表单入参，缺省为空
    contactName: data.contactName || '',
    contactPhone: data.contactPhone || '',
    contactAddress: data.contactAddress || '',
    detail: data.detail || '',
    attachments: Array.isArray(data.attachments)
      ? data.attachments.map((file) => ({ ...file }))
      : [],
    businessRegion: data.businessRegion || '',
    industryLine: data.industryLine || '',
    relatedTenderUrl: data.relatedTenderUrl || '',
    stage: 1,
    // 商机来源 / 商机等级由表单或线索转化流程提供；获取日期已取消
    source: data.source,
    leadLevel: data.leadLevel || '',
    leadObtainDate: '',
    ownerId,
    ownerName,
    // 所属部门已从商机基本信息移除，历史数据字段仅作兼容保留
    deptId: null,
    deptName: '',
    creatorId,
    creatorName,
    assignStatus,
    convertApprovalStatus: null,
    budget: data.budget ?? 0,
    // 项目类型（多选）与支撑型/紧密型专属字段组，透传表单入参，缺省为空
    businessTypes: Array.isArray(data.businessTypes) ? data.businessTypes : [],
    supportFields: data.supportFields ?? null,
    compactFields: data.compactFields ?? null,
    nextFollowTime: null,
    auditStatus: null,
    voidReason: '',
    // 来源线索追溯（线索转化而来时透传，普通新增为空）
    sourceClueId: data.sourceClueId ?? null,
    sourceClueName: data.sourceClueName || '',
    // 溯源实体追溯（合同到期/投标未中标线索转化时透传，供追溯原始招投标项目/合同）
    sourceRefType: data.sourceRefType ?? null,
    sourceRefId: data.sourceRefId ?? null,
    sourceRefName: data.sourceRefName || '',
    // 溯源实体编号快照：由线索转化时带入（商机不自建溯源关系，故无种子回填需求）
    sourceRefCode: data.sourceRefCode || '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimations: [],
    createTime: createdAt,
    updateTime: createdAt
  }
  mockOpportunities.unshift(newOpp)
  // 记录新增操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: newOpp.id,
    entityName: newOpp.name,
    action: 'create',
    summary: `新增商机「${newOpp.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newOpp,
    // 来源=线索转化(5) 只能由线索转商机生成（见 pickEditablePatch），按来源判定创建方式
    createMethod: opportunityCreateMethod(newOpp)
  })
  return newOpp
}

/**
 * 编辑不可改的键（通用方案 D）：状态只能「调整状态」、负责人只能分配/认领、
 * 立项分配标记只能由各自动作写；读取时派生的编号字段也不收，防回写成快照。
 * 用剔除而非白名单：基本信息区由字段编排配置驱动，管理员新增的自定义字段也要能保存
 */
const OPP_PROTECTED_KEYS = [
  'id',
  'code',
  'stage',
  'preVoidStage',
  'voidReason',
  'ownerId',
  'ownerName',
  'assignStatus',
  // 作废时负责人只能由作废动作写、计时重置时间只能由认领/分配/恢复写（D57、D58）
  'voidOwnerId',
  'claimTime',
  'assigner',
  'creatorId',
  'creatorName',
  'auditStatus',
  'nextFollowTime',
  'costEstimations',
  'convertApprovalStatus',
  'biddingAssigneeId',
  'biddingAssigneeName',
  'biddingAssignStatus',
  'biddingId',
  'biddingName',
  'biddingConvertTime',
  'sourceClueId',
  'sourceClueName',
  'sourceRefType',
  'sourceRefId',
  'sourceRefName',
  'sourceRefCode',
  'crawlerPlatform',
  'crawlerKeywords',
  'createTime',
  'updateTime',
  'customerCode',
  'biddingCode',
  'sourceClueCode',
  'ownerCode',
  'creatorCode',
  'biddingAssigneeCode',
  // 客户等级按所属客户带出、招投标项目不可录入（3.5.4.1-1/2），编辑时都不收
  'customerGrade',
  'relatedTenderUrl',
  // 详情读取时派生的只读标记，不落库
  'readOnlyAccess'
]

/**
 * 只保留编辑表单可改的键，并校验商机来源：
 * 线索转化(5)来源只读保留原值（第 13 条），手工来源之间可改，但不能改成线索转化
 */
function pickEditablePatch(current, data) {
  const patch = { ...(data || {}) }
  OPP_PROTECTED_KEYS.forEach((k) => delete patch[k])
  if ('source' in patch) {
    if (current.source === 5) delete patch.source
    else if (!MANUAL_SOURCES.includes(Number(patch.source))) {
      throw new Error('「线索转化」来源只能由线索转商机生成，不能手工选择')
    } else patch.source = Number(patch.source)
  }
  return patch
}

/** 更新商机（只合并基本信息可编辑字段，见 pickEditablePatch） */
export function updateOpportunityMock(id, data) {
  const index = mockOpportunities.findIndex((o) => o.id === id)
  if (index === -1) throw new Error('商机不存在')
  // 公海商机：超管可直接编辑，其他人认领后才能编辑；旁路请求同样拒绝（与线索同口径）
  // 公海对所有人可见，先判公海不泄露信息；须在数据范围之前，否则无负责人的公海商机超管以外都报无权
  if (isInSeaPool(mockOpportunities[index]) && !isSuperAdmin()) {
    throw new Error('该商机在公海池中，认领后才能编辑')
  }
  // 数据范围：只能编辑本人及下属负责的商机（超管放行），与写跟进同口径；投标负责人只读身份不放行
  // 先于状态校验，范围外的请求只得到「无权访问」，不泄露审批锁、转招投标、作废等状态
  assertCurrentUserCanAccessData(mockOpportunities[index].ownerId, '商机')
  assertOpportunityConvertUnlocked(mockOpportunities[index], '编辑')
  if (mockOpportunities[index].stage === 4) throw new Error('商机已转招投标，无法修改')
  // 已作废为终态（不可恢复），与详情页隐藏编辑入口同一口径
  if (mockOpportunities[index].stage === 8) throw new Error('商机已作废，无法修改')
  const patch = pickEditablePatch(mockOpportunities[index], data)
  if ('name' in patch) assertText(patch.name, '商机名称', { required: true, min: 2, max: 100 })
  // 编辑提交了业务区域时与新增同口径必填，防止绕过页面清空（未提交的键不改原值）
  if ('businessRegion' in patch) {
    assertText(patch.businessRegion, '业务区域', { required: true, max: 50 })
  }
  // 字典页开启唯一性的字段：按合并后的记录对已有商机查重（排除自身）
  assertUniqueFields(
    OPP_FORM_LOC,
    { ...mockOpportunities[index], ...patch },
    mockOpportunities,
    mockOpportunities[index].id
  )
  // 变更前快照，用于计算字段级差异
  const before = { ...mockOpportunities[index] }
  mockOpportunities[index] = {
    ...mockOpportunities[index],
    ...patch,
    updateTime: nowDateTime()
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('opportunity', id, mockOpportunities[index].name, before, patch)
  return true
}

// ==================== 跟进记录 Mock 函数 ====================

/**
 * 获取商机跟进记录（按时间倒序）

 */
export function getFollowListMock(opportunityId) {
  const id = Number(opportunityId)
  const opportunity = mockOpportunities.find((o) => o.id === id)
  if (!opportunity) throw new Error('商机不存在')
  // 读权限与商机详情同口径（含投标负责人、分配查看人只读放行）；添加跟进仍按负责人数据范围
  if (!opportunityReadAccess(opportunity)) throw new Error('无权访问该商机跟进记录')
  // 只返回本商机的跟进记录
  const own = mockFollows.filter((f) => f.opportunityId === id)
  return own.sort((a, b) => (a.createTime < b.createTime ? 1 : -1))
}

/** 添加跟进记录（不再调整商机阶段，仅同步下次跟进时间） */
export function addFollowMock(data) {
  const opp = mockOpportunities.find((o) => o.id === data.opportunityId)
  if (!opp) throw new Error('商机不存在')
  // 公海商机未认领不能写跟进，超管除外；旁路请求同样拒绝（与编辑同口径）
  if (isInSeaPool(opp) && !isSuperAdmin()) {
    throw new Error('该商机在公海池中，认领后才能写跟进')
  }
  assertCurrentUserCanAccessData(opp.ownerId, '商机')
  return appendFollow(opp, data)
}

/**
 * 系统写入商机跟进：线索转商机审批通过时带入首条跟进
 * 不按当前登录人数据范围校验——审批人可能看不到线索负责人的数据，而转化本身已经过审批授权；
 * 商机阶段和转招投标审批锁的口径与 addFollowMock 一致。
 * 仅限已经过审批授权的系统流程调用，不得挂 HTTP 路由
 * @param data { opportunityId, followType, content, nextPlan, nextFollowTime }
 */
export function addSystemFollowMock(data) {
  const opp = mockOpportunities.find((o) => o.id === data.opportunityId)
  if (!opp) throw new Error('商机不存在')
  return appendFollow(opp, data)
}

/** 跟进写入公共部分：校验商机可写跟进，落库并同步下次跟进时间、关闭旧提醒、记操作日志 */
function appendFollow(opp, data) {
  // 与跟进提醒同口径：只有待跟进/跟进中/谈判中且不在转招投标审批中的商机能写跟进，防止绕过前端入口
  assertOpportunityConvertUnlocked(opp, '写跟进')
  if (!FOLLOW_ACTIVE_STAGES.includes(opp.stage)) {
    throw new Error('商机已转招投标、已出结果或已作废，不能写跟进')
  }
  const newFollow = {
    id: nextFollowId++,
    opportunityId: data.opportunityId,
    followType: data.followType || '',
    content: data.content || '',
    // 记录沿用商机当前阶段，仅用于时间轴展示，不做变更
    stage: opp.stage,
    nextPlan: data.nextPlan || '',
    nextFollowTime: data.nextFollowTime || null,
    // 跟进人取当前登录人（方案 A）
    operator: currentUser().name,
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  }
  mockFollows.unshift(newFollow)
  // 仅同步下次跟进时间，不改变商机阶段
  if (opp) {
    // 本次跟进兑现了上一次的跟进计划：关闭旧跟进提醒；填了新的下次跟进时间，下次对账按新时间重派
    fulfillPlanReminderMock(FOLLOW_REMINDER_SOURCE, opp.id, data.nextFollowTime)
    opp.nextFollowTime = newFollow.nextFollowTime
    opp.updateTime = nowDateTime()
    // 记录跟进操作日志（截断过长内容，仅留摘要）
    const brief =
      newFollow.content.length > 30 ? `${newFollow.content.slice(0, 30)}…` : newFollow.content
    recordAudit({
      entityType: 'opportunityFollow',
      entityId: opp.id,
      entityName: opp.name,
      action: 'action',
      summary: `${newFollow.followType}跟进：${brief}`,
      data: newFollow
    })
  }
  return newFollow
}

/** 手动调整商机状态（记录调整原因，写入跟进记录留痕） */
export function adjustOpportunityStageMock(id, data) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  // 公海商机未认领不能作废或调整状态，超管除外（作废走本接口 stage=8，与前端 canVoid 同口径）
  // 公海对所有人可见，先判公海不泄露信息；须在数据范围之前，理由同 updateOpportunityMock
  if (isInSeaPool(opp) && !isSuperAdmin()) {
    throw new Error('该商机在公海池中，认领后才能作废或调整状态')
  }
  // 数据范围：只能调整/作废本人及下属负责的商机（超管放行），与写跟进同口径
  // 先于状态校验，范围外的请求只得到「无权访问」，不泄露审批锁、转招投标、作废等状态
  assertCurrentUserCanAccessData(opp.ownerId, '商机')
  assertOpportunityConvertUnlocked(opp, '调整状态')
  if (opp.stage === 4) throw new Error('商机已转招投标，无法手动调整状态')
  if (opp.stage === 8) throw new Error('作废商机不可再调整状态')
  const target = Number(data?.stage)
  // 允许调整到跟进类/结果类状态，以及置为作废(8)替代删除；禁止手动切到转招投标(4)
  if (![1, 2, 3, 5, 6, 7, 8].includes(target)) throw new Error('目标状态不合法')
  // 置作废必须填写作废原因（自由文本，服务端侧同样校验非空，防绕过前端表单）
  const voidReason = String(data?.voidReason ?? '').trim()
  if (target === 8 && !voidReason) throw new Error('请填写作废原因')
  const from = opp.stage
  const before = { ...opp }
  // 置作废时留存作废前阶段（供恢复还原）；调整为其他状态时清空
  if (target === 8) {
    opp.preVoidStage = from
    opp.voidReason = voidReason
    // 留存作废那一刻的负责人：恢复时据此判断归还原负责人还是按分配规则处理（D54～D56）
    opp.voidOwnerId = opp.ownerId ?? null
  } else {
    opp.voidReason = ''
  }
  opp.stage = target
  opp.updateTime = nowDateTime()
  // 记录状态调整操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'status',
    summary:
      target === 8
        ? `状态由「${stageLabel(from)}」调整为「作废」，作废原因：${voidReason}`
        : `状态由「${stageLabel(from)}」调整为「${stageLabel(target)}」${data?.remark ? `，调整原因：${data.remark}` : ''}`,
    before,
    after: opp
  })
  // 写入一条跟进记录，保留状态变更轨迹与调整原因
  mockFollows.unshift({
    id: nextFollowId++,
    opportunityId: id,
    followType: '状态调整',
    content:
      target === 8
        ? `状态由「${stageLabel(from)}」调整为「作废」。作废原因：${voidReason}`
        : `状态由「${stageLabel(from)}」调整为「${stageLabel(target)}」。调整原因：${data?.remark || '未填写'}`,
    stage: target,
    nextPlan: '',
    nextFollowTime: null,
    // 自动生成的状态调整记录，操作人取实际调整人（方案 A）
    operator: currentUser().name,
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  })
  return true
}

/**
 * 将关联商机标记为已赢单（供招投标中标后回写调用）
 * 仅对已转招投标(stage=4)的商机生效，避免误改其他状态
 */
export function markOpportunityWonMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  if (opp.stage !== 4) return false
  const before = { ...opp }
  opp.stage = 5
  opp.updateTime = nowDateTime()
  // 记录赢单状态变更操作日志（由招投标中标结果回写触发）
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'status',
    summary: '关联招投标项目中标，状态由「转招投标」调整为「已赢单」',
    before,
    after: opp
  })
  return true
}

/**
 * 撤销已赢单回退到转招投标（供招投标结果由中标改为非中标时调用）
 * 关联商机只要是已赢单(stage=5)就回退，不区分赢单是中标自动置入还是人工调整（与需求一致）
 */
export function revertOpportunityWonMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  if (opp.stage !== 5) return false
  const before = { ...opp }
  opp.stage = 4
  opp.updateTime = nowDateTime()
  // 记录赢单回退状态变更操作日志（由招投标结果改为非中标触发）
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'status',
    summary: '关联招投标项目结果调整为非中标，状态由「已赢单」回退为「转招投标」',
    before,
    after: opp
  })
  return true
}

/**
 * 转招投标（前置：谈判中，提交后进入转招投标审批）
 * 成本测算归属招投标项目，不再作为商机转化的前置条件。
 */
export function convertToBiddingMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage !== 3) throw new Error('仅谈判中的商机可转招投标')
  return submitOpportunityConvertMock(id)
}

/** 审批通过后的唯一转化落库动作：进入招投标立项分配列表。 */
function finalizeOpportunityBidding(opp) {
  if (opp.stage === 4) return
  if (opp.stage !== 3) throw new Error('仅谈判中的商机可转招投标')
  const before = { ...opp }
  opp.stage = 4
  opp.convertApprovalStatus = null
  opp.biddingAssignStatus = '待分配'
  opp.biddingAssigneeId = null
  opp.biddingAssigneeName = ''
  opp.updateTime = nowDateTime()
  // 转化时间只在转招投标审批通过时写入，指定/改派/立项都不改它（立项分配列表「转化时间」列）
  opp.biddingConvertTime = opp.updateTime
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    summary: '转为招投标项目，进入待分配列表',
    before,
    after: opp
  })
  dispatchBiddingAssignReminder(opp)
}

// 立项流程两类待办的文案关键字：派发文案、事件联动关闭、兜底对账共用，改文案只改这里
const REMINDER_KEYWORD_ASSIGN_OWNER = '待指定投标负责人'
const REMINDER_KEYWORD_CREATE_BIDDING = '请创建招投标项目'
/** 立项流程两类待办的处理期限：派发当天往后第 3 天（today+3）18:00，避免派出即逾期 */
const ASSIGN_REMINDER_DUE_DAYS = 3

/** 立项流程待办截止时间：派发当天往后第 ASSIGN_REMINDER_DUE_DAYS 天（today+3）18:00 */
function assignReminderDeadline() {
  return relativeDateTime(ASSIGN_REMINDER_DUE_DAYS)
}

/**
 * 按商机业务区域给立项分配接收人派发「待指定投标负责人」待办；已有同一商机的待处理待办时不重复派
 * 接收人匹配：市级 → 省级 → 默认接收人（系统配置「招投标立项分配接收人」），都匹配不到不派
 * 转招投标审批通过与作废商机恢复两处共用
 */
function dispatchBiddingAssignReminder(opp) {
  const exists = hasPendingReminderMock(
    (r) =>
      r.type === '二次分配' &&
      r.sourceType === 'opportunity' &&
      Number(r.sourceId) === opp.id &&
      r.content.includes(REMINDER_KEYWORD_ASSIGN_OWNER)
  )
  if (exists) return
  const receiver = matchBiddingAssignReceiverMock(opp.businessRegion)
  if (!receiver) return
  addReminderMock({
    type: '二次分配',
    content: `「${opp.name}」商机已转招投标，${REMINDER_KEYWORD_ASSIGN_OWNER}`,
    project: opp.name,
    deadline: assignReminderDeadline(),
    assigner: '系统提醒',
    assigneeId: receiver.id,
    assigneeName: receiver.name,
    priority: 'high',
    path: '/bidding/assign-owner',
    sourceType: 'opportunity',
    sourceId: opp.id
  })
}

/**
 * 关闭某商机的立项流程待办：按来源商机 ID 匹配（同名商机互不影响），关键字区分同一商机的两类待办
 * @param keyword 须与 dispatchBiddingAssignReminder / applyBiddingAssign 生成的待办文案一致
 */
function resolveOpportunityReminders(opportunityId, keyword) {
  resolveRemindersMock(
    (r) =>
      r.type === '二次分配' &&
      r.sourceType === 'opportunity' &&
      Number(r.sourceId) === opportunityId &&
      r.content.includes(keyword)
  )
}

/**
 * 判定一条商机立项待办是否该被对账关闭，返回关闭原因（审计摘要），不该关返回空串。
 * 只关明确走完或走不下去的情形，不按「阶段不是转招投标」一刀切，避免误关演示待办
 */
function reminderCloseReason(r) {
  if (r.type !== '二次分配' || r.sourceType !== 'opportunity') return ''
  // 没有来源商机的待办不归这里管，不能当成「商机不存在」关掉
  if (r.sourceId == null) return ''
  const opp = mockOpportunities.find((o) => o.id === Number(r.sourceId))
  // 商机不存在或已作废：立项流程不会再往下走
  if (!opp) return '来源商机不存在，待办自动关闭为「已完成」'
  if (opp.stage === 8) return '来源商机已作废，待办自动关闭为「已完成」'
  // 「待指定投标负责人」：商机已分配或已立项，说明这一步已经完成
  if (r.content.includes(REMINDER_KEYWORD_ASSIGN_OWNER)) {
    return opp.biddingAssignStatus === '已分配' || opp.biddingAssignStatus === '已立项'
      ? '商机已指定投标负责人或已立项，待办自动关闭为「已完成」'
      : ''
  }
  // 「请创建招投标项目」：项目已创建，商机已立项
  if (r.content.includes(REMINDER_KEYWORD_CREATE_BIDDING)) {
    return opp.biddingAssignStatus === '已立项'
      ? '商机已创建招投标项目并立项，待办自动关闭为「已完成」'
      : ''
  }
  return ''
}

/**
 * 兜底对账：读待办列表前统一扫描，关闭前提已不成立的商机立项待办。
 * 事件联动只覆盖「指定负责人 / 创建项目」两条路径，商机被作废或数据被清掉时待办会悬空，
 * 而这类待办靠业务反馈关闭，不允许手动完成，悬空后没有出口。
 */
function reconcileOpportunityReminders() {
  resolveRemindersMock((r) => !!reminderCloseReason(r), undefined, reminderCloseReason)
}
registerReminderScanner(reconcileOpportunityReminders)
// 系统定时检查：商机超时释放（读取待办与线索/商机等相关列表前统一执行，不依赖打开某个页面）
registerScheduledCheck(() => scanStaleOpportunitiesMock(mockOpportunities, mockFollows))

// ==================== 招投标立项分配 ====================

/** 招投标立项分配列表：已转招投标(stage=4)、待分配 / 已分配 / 已立项三态的商机（含已立项） */
export function getBiddingAssignListMock(params = {}) {
  const { code, name, customerName, biddingAssignStatus, page = 1, pageSize = 20 } = params || {}
  // 含三态：待分配/已分配 + 已立项（已立项行保留，供商机负责人查看下属立项结果及跳转项目）
  let list = mockOpportunities.filter((o) => isBiddingAssignEligible(o))
  if (code) list = list.filter((o) => matchBizCode(o.code, code))
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName)
    list = list.filter((o) => getCustomerNameByIdMock(o.customerId).includes(customerName))
  if (biddingAssignStatus) {
    list = list.filter((o) => o.biddingAssignStatus === biddingAssignStatus)
  }
  // 关联编号派生：本页有客户名称与立项名称两列，须配套客户编号与招投标项目编号；只对当页记录派生，避免整表反查
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

/**
 * 招投标待立项列表：已转招投标(stage=4)、归属指定投标负责人、「已分配 + 已立项」两态的商机
 * 与立项分配列表数据同源但维度不同：本函数含已立项态（立项后仍保留，供专员看本人任务全景），
 * 只返回当前登录人的任务，超级管理员返回全部待立项任务
 * 当前人由服务端从会话取（currentUser().id），请求里的 assigneeId 一律不采信，防越权查看他人立项任务；
 * 登录人在人员档案里没有对应记录时返回空
 */
export function getBiddingPendingInitListMock(params = {}) {
  const { code, name, customerName, biddingAssignStatus, page = 1, pageSize = 20 } = params || {}
  const meId = currentUser().id
  if (meId == null) return paginate([], page, pageSize)
  // 超级管理员可查看全部待立项任务（与创建入口 bidding.ts 放行超管同口径），其余人只看本人任务
  const seeAll = isSuperAdmin()
  // 与立项分配列表同一准入口径：已立项的商机在关联项目中标（已赢单）后仍保留
  let list = mockOpportunities.filter(
    (o) =>
      isBiddingAssignEligible(o) &&
      (o.biddingAssignStatus === '已分配' || o.biddingAssignStatus === '已立项') &&
      (seeAll || Number(o.biddingAssigneeId) === Number(meId))
  )
  if (code) list = list.filter((o) => matchBizCode(o.code, code))
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName)
    list = list.filter((o) => getCustomerNameByIdMock(o.customerId).includes(customerName))
  if (biddingAssignStatus) {
    list = list.filter((o) => o.biddingAssignStatus === biddingAssignStatus)
  }
  // 与立项分配页同源，同样需要客户编号与招投标项目编号两列；只对当页记录派生，避免整表反查
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

// 分配说明字数上限：与立项分配页 ElInput maxlength 一致
const BIDDING_ASSIGN_REMARK_MAX = 500

/**
 * 单条 / 批量立项分配共用的商机校验（立项分配第 2 条）：须已转招投标、尚未立项
 * @returns 校验通过的商机
 */
function assertBiddingAssignable(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === Number(opportunityId))
  if (!opp) throw new Error('商机不存在')
  // 先判已立项：已立项商机中标后为已赢单(stage=5)，仍在列表内，须报「已立项」而非「未转招投标」
  if (opp.biddingAssignStatus === '已立项') throw new Error(`「${opp.name}」已立项，不能再指定`)
  if (opp.stage !== 4) throw new Error(`「${opp.name}」未转招投标，不能指定投标负责人`)
  return opp
}

/**
 * 改派不能选当前投标负责人：同一人会重复写分配历史、重派待办
 * @param prefix 批量时带商机名定位命中的那一条，单条为空
 */
function assertAssigneeChanged(opp, assigneeId, prefix = '') {
  if (opp.biddingAssignStatus === '已分配' && Number(opp.biddingAssigneeId) === assigneeId) {
    throw new Error(`${prefix}新投标负责人不能与当前投标负责人相同`)
  }
}

/**
 * 投标负责人与分配说明校验（立项分配第 4 条，方案 B / E）：负责人必填且启用、说明不超过 500 字
 * @returns {{ assigneeId:number, assigneeName:string, remark:string }} 姓名取档案，不采信前端传入
 */
function assertBiddingAssignee(data) {
  const assigneeName = assertActiveUser(data?.assigneeId, '投标负责人')
  const remark = String(data?.remark ?? '').trim()
  if (remark.length > BIDDING_ASSIGN_REMARK_MAX) {
    throw new Error(`分配说明不能超过 ${BIDDING_ASSIGN_REMARK_MAX} 个字`)
  }
  return { assigneeId: Number(data.assigneeId), assigneeName, remark }
}

/** 指定/改派投标负责人（记录历史，生成下属立项待办） */
export function assignBiddingOwnerMock(data) {
  const opp = assertBiddingAssignable(data?.opportunityId)
  const { assigneeId, assigneeName, remark } = assertBiddingAssignee(data)
  assertAssigneeChanged(opp, assigneeId)
  // 分配操作人、待办派发人取实际操作人（立项分配第 14 条，方案 A）
  const operator = currentUser().name
  applyBiddingAssign(opp, { assigneeId, assigneeName, remark, operator })
  return true
}

/** 落地一条立项分配：改商机、关旧待办、写历史与日志、给新负责人派待办（调用方已完成校验） */
function applyBiddingAssign(opp, { assigneeId, assigneeName, remark, operator }) {
  const before = { ...opp }
  opp.biddingAssigneeId = assigneeId
  opp.biddingAssigneeName = assigneeName
  opp.biddingAssignStatus = '已分配'
  opp.updateTime = nowDateTime()
  // 关闭该商机「待指定投标负责人」待办，避免完成分配后仍残留
  resolveOpportunityReminders(opp.id, REMINDER_KEYWORD_ASSIGN_OWNER)
  // 改派场景：关闭原投标负责人「请创建招投标项目」旧待办，避免其仍可代建
  resolveOpportunityReminders(opp.id, REMINDER_KEYWORD_CREATE_BIDDING)
  mockBiddingAssignRecords.unshift({
    id: nextBiddingAssignRecordId++,
    opportunityId: opp.id,
    assigneeId,
    assigneeName,
    remark,
    operator,
    createTime: nowDateTime()
  })
  // 记录操作日志：立项分配动作纳入商机通用操作日志，与全系统口径一致（分配说明并入摘要）
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'assign',
    summary: `指定投标负责人：${assigneeName}${remark ? `（分配说明：${remark}）` : ''}`,
    before,
    after: opp
  })
  // 已保存草稿未提交：草稿项目投标负责人随商机改派，否则新负责人按数据范围打不开草稿、也不能另建
  if (opp.biddingId != null) syncBiddingDraftOwnerMock(opp.biddingId, opp.id, assigneeId)
  // 生成待办给被指派的投标负责人，跳转招投标列表并携带商机 ID 预填新建表单
  addReminderMock({
    type: '二次分配',
    content: `你已被指派为「${opp.name}」的投标负责人，${REMINDER_KEYWORD_CREATE_BIDDING}并推进`,
    project: opp.name,
    deadline: assignReminderDeadline(),
    assigner: operator,
    assigneeId,
    assigneeName,
    priority: 'high',
    path: `/bidding/list?opportunityId=${opp.id}`,
    sourceType: 'opportunity',
    sourceId: opp.id
  })
}

/** 批量指定/改派投标负责人：先整体校验再逐条落地（与单条共用校验与落地函数），任一不合规则整批不执行 */
export function batchAssignBiddingOwnerMock(data) {
  const ids = Array.isArray(data?.opportunityIds) ? data.opportunityIds : []
  if (ids.length === 0) throw new Error('请先勾选要指定的商机')
  // 去重：同一商机传两次会写两条分配记录、派两条待办
  const opps = [...new Set(ids.map(Number))].map((id) => assertBiddingAssignable(id))
  const assignee = assertBiddingAssignee(data)
  // 任一条改派给当前投标负责人即整批不执行（与上面的商机校验同口径）
  opps.forEach((opp) => assertAssigneeChanged(opp, assignee.assigneeId, `「${opp.name}」`))
  const operator = currentUser().name
  // 待办按商机 ID 匹配，逐条处理不会误关同名商机的待办
  opps.forEach((opp) => applyBiddingAssign(opp, { ...assignee, operator }))
  return opps.length
}

/** 招投标立项分配历史 */
export function getBiddingAssignHistoryMock(opportunityId) {
  return mockBiddingAssignRecords
    .filter((r) => r.opportunityId === opportunityId)
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
}

/**
 * 供招投标保存草稿后回写：只关联招投标项目 ID/名称，立项分配状态保持「已分配」、立项待办不关闭；
 * 提交立项审批时才由 markBiddingCreatedMock 置为「已立项」
 */
export function linkBiddingDraftMock(opportunityId, biddingId, biddingName) {
  const opp = mockOpportunities.find((o) => o.id === Number(opportunityId))
  if (!opp || biddingId == null) return false
  const before = { ...opp }
  opp.biddingId = biddingId
  if (biddingName != null) opp.biddingName = biddingName
  opp.updateTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    summary: `已保存招投标项目草稿（关联项目 #${biddingId}），待提交立项审批`,
    before,
    after: opp
  })
  return true
}

/**
 * 供招投标作废草稿项目后回写：商机仍为「已分配」且关联的正是该项目时，清空项目关联，
 * 待立项页该行恢复「创建招投标项目」入口；其余情况（已立项、关联别的项目）不动
 * @param opportunityId 来源商机 id
 * @param biddingId 被作废的招投标项目 id
 */
export function unlinkBiddingDraftMock(opportunityId, biddingId) {
  const opp = mockOpportunities.find((o) => o.id === Number(opportunityId))
  if (!opp || opp.biddingAssignStatus !== '已分配') return false
  if (opp.biddingId == null || Number(opp.biddingId) !== Number(biddingId)) return false
  const before = { ...opp }
  opp.biddingId = null
  opp.biddingName = null
  opp.updateTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    summary: `招投标项目草稿已作废，解除关联（项目 #${biddingId}）`,
    before,
    after: opp
  })
  return true
}

/**
 * 供招投标恢复作废项目前回写：商机仍为「已分配」且未关联项目时重新关联该草稿；
 * 已关联的正是该项目（含已立项的正式项目）不动；已立项或已关联其他未作废项目则拒绝恢复
 * @param opportunityId 来源商机 id
 * @param biddingId 待恢复的招投标项目 id
 * @param biddingName 项目名称
 * @param hasOtherActive 该商机是否另有未作废的招投标项目（由招投标侧按项目表判定）
 * @returns 重新关联时返回商机当前投标负责人编号（供招投标侧在恢复后同步草稿负责人），未重新关联返回 null
 */
export function relinkBiddingDraftMock(opportunityId, biddingId, biddingName, hasOtherActive) {
  const opp = mockOpportunities.find((o) => o.id === Number(opportunityId))
  if (!opp) return null
  if (opp.biddingId != null && Number(opp.biddingId) === Number(biddingId)) return null
  // 关联的若是已作废项目（历史数据未解除关联），不算占用，下方直接改关联到本项目
  if (opp.biddingAssignStatus === '已立项' || hasOtherActive) {
    throw new Error('来源商机已关联其他招投标项目，不能恢复')
  }
  // 未分配等其余状态：不是草稿解除关联留下的，保持原状
  if (opp.biddingAssignStatus !== '已分配') return null
  const before = { ...opp }
  opp.biddingId = biddingId
  opp.biddingName = biddingName ?? null
  opp.updateTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    summary: `招投标项目草稿已恢复，重新关联（项目 #${biddingId}）`,
    before,
    after: opp
  })
  return opp.biddingAssigneeId ?? null
}

/** 供招投标提交立项审批后回写：标记商机已立项、关联招投标项目 ID/名称、关闭下属立项待办、记录操作日志 */
export function markBiddingCreatedMock(opportunityId, biddingId, biddingName) {
  const opp = mockOpportunities.find((o) => o.id === Number(opportunityId))
  if (!opp) return false
  // 驳回后重新提交会再次回写：已立项且关联同一项目时不重复改写、不重复记日志
  if (opp.biddingAssignStatus === '已立项' && Number(opp.biddingId) === Number(biddingId)) {
    return false
  }
  const before = { ...opp }
  opp.biddingAssignStatus = '已立项'
  // 回写关联招投标项目 ID + 名称，供商机↔招投标项目双向跳转及列表「立项名称」展示
  if (biddingId != null) opp.biddingId = biddingId
  if (biddingName != null) opp.biddingName = biddingName
  opp.updateTime = nowDateTime()
  resolveOpportunityReminders(opp.id, REMINDER_KEYWORD_CREATE_BIDDING)
  // 记录操作日志：立项动作纳入商机通用操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    // 调用方为「提交立项审批」与「快捷创建」两条路径，摘要不写死其中一种
    summary: `招投标项目已提交立项审批或快捷创建，商机已立项${biddingId != null ? `（关联项目 #${biddingId}）` : ''}`,
    before,
    after: opp
  })
  return true
}

// ==================== 公海 共享函数 ====================

/**
 * 公海口径（列表与认领共用，D59）：审核有效、无负责人、状态为待跟进/跟进中/谈判中、不在转招投标审批中。
 * 状态范围与超时退回共用 isOpportunitySeaPoolStage，转招投标、已赢单、已输单、已终止、作废不进公海
 */
function isInSeaPool(o) {
  return (
    o.auditStatus !== 1 &&
    o.auditStatus !== 3 &&
    !o.ownerId &&
    isOpportunitySeaPoolStage(o.stage) &&
    !isOpportunityConvertLocked(o)
  )
}

/** 公海池列表（有效且无负责人） */
export function getSeaPoolListMock(params = {}) {
  // 超时释放改由系统定时检查统一入口执行（scheduledChecks），列表读取前已跑过
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params, { skipOwnerScope: true }).filter((o) => isInSeaPool(o))
  // 与待分配页同因：导出复用主列表的关联编号列，须派生否则那几列全空
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

/**
 * 认领公海商机：负责人取认领人（方案 A）
 * 认领前校验在公海（方案 C）：与公海池列表同口径（isInSeaPool），公海里能看到的都能认领
 */
export function claimOpportunityMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.ownerId) throw new Error('该商机已被他人认领')
  assertOpportunityConvertUnlocked(opp, '认领')
  if (!isInSeaPool(opp)) throw new Error('该商机不在公海，不能认领')
  const me = currentUser()
  if (me.id == null) throw new Error('当前登录人未关联人员档案，不能认领')
  // 先校验后写入：认领人已停用时不能留下有编号无姓名的半成品
  const ownerName = assertActiveUser(me.id, '认领人', '认领')
  const before = { ...opp }
  opp.ownerId = Number(me.id)
  opp.ownerName = ownerName
  // 认领即有主：分配状态同步改已分配，否则认领后既出了公海又进不了主列表
  opp.assignStatus = 2
  opp.updateTime = nowDateTime()
  // 认领重置超时未跟进的计时起点（staleLeadRelease 取跟进/创建时间与认领时间中较晚者，与线索认领同口径）
  opp.claimTime = opp.updateTime
  // 记录公海认领操作日志（认领即给自己指定负责人，操作类型归「分配」，与线索认领、商机分配同口径）
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'assign',
    summary: `认领商机，负责人为「${ownerName}」`,
    before,
    after: opp
  })
  return true
}

/**
 * 商机分配页列表条件（不含查看范围）：非作废、非未过审爬虫商机、不在转招投标审批中；
 * 分配列表与分配查看人只读放行（D75，opportunityReadAccess）共用
 */
function isPendingAssignListed(o) {
  return o.stage !== 8 && o.auditStatus !== 1 && !isOpportunityConvertLocked(o)
}

/**
 * 商机分配列表（分页）
 * 显示全量参与分配的商机（含已分配），供管理员统一调整负责人；可按 assignStatus 筛选。
 * 排除作废商机(stage===8，作废终态，分配无意义)与未过审爬虫商机(auditStatus===1)。
 * 支持按商机名称、客户名称、创建人筛选。
 */
export function getPendingAssignListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  // 透传 assignStatus 由 filterOpportunities 做可选筛选（不传则含已分配+待分配全量）
  // 查看范围（D69）：只按商机分配查看范围过滤（系统配置 > 商机分配查看范围），超管看全部；
  // 不叠加负责人数据范围，否则非超管看不到无负责人商机，与线索分配页 getCluePendingListMock 同口径
  const list = filterOpportunities(params, { skipOwnerScope: true }).filter(
    (o) => isPendingAssignListed(o) && opportunityViewScope.canView(o.businessRegion)
  )
  // 关联编号派生：本页导出与主列表共用关联编号列，不派生会让那几列整列空白
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withOpportunityRefCodes)
  return paged
}

/**
 * 可分配校验：与分配列表同口径，作废终态与未过审爬虫商机不可分配；
 * 查看范围（D60）：只能分配当前登录人在商机分配查看范围内的商机，超管不受限，旁路请求也拦
 */
function assertOpportunityAssignable(opp) {
  // D76：范围判断放在第一步，范围外商机一律只回越权提示（只带编号），
  // 不再暴露作废、未审核、审批中等状态和商机名称；超管 canView 恒为真，行为不变
  if (!opportunityViewScope.canView(opp.businessRegion)) {
    throw new Error(`商机「${opp.code}」不在您的分配查看范围内，不可分配`)
  }
  assertOpportunityConvertUnlocked(opp, '分配')
  if (opp.stage === 8) throw new Error(`商机「${opp.name}」已作废，不可分配`)
  if (opp.auditStatus === 1) throw new Error(`商机「${opp.name}」尚未审核，不可分配`)
}

/**
 * 手动分配商机负责人（负责人须启用，姓名按编号取档案，不采信前端传入，方案 E）
 * @param _ownerName 前端传来的姓名，仅保留参数位不再使用
 */
export function manualAssignMock(id, ownerId, _ownerName) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  assertOpportunityAssignable(opp)
  // 与线索同口径（D60）：调整负责人不能选回原负责人，负责人没变化不记分配日志、不刷新更新时间
  if (opp.ownerId != null && Number(opp.ownerId) === Number(ownerId)) {
    throw new Error('新负责人不能与原负责人相同')
  }
  const name = assertActiveUser(ownerId, '负责人')
  const before = { ...opp }
  opp.ownerId = Number(ownerId)
  opp.ownerName = name
  // 手动分配后置为已分配，商机移出待分配列表回到商机列表
  opp.assignStatus = 2
  opp.updateTime = nowDateTime()
  // 分配后从分配时间重新计时（D57），与公海认领同一字段
  opp.claimTime = opp.updateTime
  // 记录分配操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'assign',
    summary: `分配负责人为「${opp.ownerName}」`,
    before,
    after: opp
  })
  return true
}

/**
 * 批量分配商机负责人（与线索批量分配同口径）
 * 逐条执行、不整批回滚：负责人已是所选人员的跳过（不算失败、不记日志），
 * 不可分配的（不存在、已作废、未审核、转招投标审批中、不在商机分配查看范围内）逐条报出原因
 * @param {number[]} ids 商机 ID 数组
 * @param {number} ownerId 负责人 ID（须启用，姓名按编号取档案）
 * @param {string} _ownerName 前端传来的姓名，仅保留参数位不再使用
 * @returns {{count:number, failCount:number, failures:{id,name,reason}[], skipped:number}}
 */
export function batchAssignMock(ids, ownerId, _ownerName) {
  const idList = Array.isArray(ids) ? ids : []
  // 负责人不可用时整批都会失败，先行拦截给出一条明确提示
  const name = assertActiveUser(ownerId, '负责人')
  const failures = []
  let count = 0
  let skipped = 0
  idList.forEach((id) => {
    const opp = mockOpportunities.find((o) => o.id === id)
    try {
      if (!opp) throw new Error('商机不存在')
      assertOpportunityAssignable(opp)
    } catch (e) {
      // D76：范围外商机的失败明细只给编号，结果窗口按「名称：原因」拼接，名称位不能带出商机名称
      const hidden = opp && !opportunityViewScope.canView(opp.businessRegion)
      const label = hidden ? opp.code : opp?.name || `商机${id}`
      failures.push({ id, name: label, reason: e?.message || '分配失败' })
      return
    }
    // 负责人已是所选人员且本可分配：无需改动（与线索批量分配同口径，不算失败、不记日志）
    if (opp.ownerId != null && Number(opp.ownerId) === Number(ownerId)) {
      skipped += 1
      return
    }
    const before = { ...opp }
    opp.ownerId = Number(ownerId)
    opp.ownerName = name
    // 批量分配后置为已分配，商机移出待分配列表回到商机列表
    opp.assignStatus = 2
    opp.updateTime = nowDateTime()
    // 分配后从分配时间重新计时（D57），与公海认领同一字段
    opp.claimTime = opp.updateTime
    recordAudit({
      entityType: 'opportunity',
      entityId: id,
      entityName: opp.name,
      action: 'assign',
      summary: `批量分配负责人为「${opp.ownerName}」`,
      before,
      after: opp
    })
    count += 1
  })
  return { count, failCount: failures.length, failures, skipped }
}

// 招投标项目外键改指回调：由 bidding.ts 在模块加载时注册

// ==================== 操作日志基线登记 ====================

// 商机状态中文名，与 auditFieldLabels 的 opportunityStage 同源
const STAGE_NAMES = {
  1: '待跟进',
  2: '跟进中',
  3: '谈判中',
  4: '转招投标',
  5: '已赢单',
  6: '已输单',
  7: '已终止',
  8: '作废'
}

/**
 * 按商机的状态字段反推创建之后的历史动作链。
 *
 * 商机 stage 是逐级推进的（1→2→3→4→5），当前档位隐含它走过前面每一级；
 * 终态（6输单/7终止/8作废）与 5 赢单互斥，各自单独成一步。
 * 摘要文案与本文件各 recordAudit 保持一致。
 *
 * @param o 商机记录
 * @returns 按时间先后排列的历史动作
 */
function deriveOpportunityHistory(o) {
  const acts = []

  // 不能一律继承创建人。无负责人时回落管理员（与运行时埋点默认操作人一致）
  const ADMIN = '超级管理员'
  const owner = o.ownerName || ADMIN
  // 1. 分配负责人（assignStatus: 1 待分配 2 已分配）
  //    assigner 字段有值说明是负责人手动调整归属
  if (o.assignStatus === 2 && o.ownerName) {
    acts.push({
      action: 'assign',
      operator: o.assigner || '系统',
      summary: `分配负责人为「${o.ownerName}」`
    })
  }
  // 3. stage 逐级推进：作废(8)取作废前状态，其余取当前 stage
  const stage = Number(o.stage) || 1
  // 正常推进链只到 5（赢单）；6/7/8 是分支终态，不参与逐级推进
  const climbTo = stage >= 6 ? Number(o.preVoidStage) || 1 : stage
  for (let s = 2; s <= Math.min(climbTo, 5); s++) {
    // 4=转招投标 有专属动作语义，单独成一步而不是「状态变更」
    if (s === 4) {
      acts.push({ action: 'action', operator: owner, summary: '转为招投标项目' })
    } else if (s === 5) {
      acts.push({
        action: 'status',
        operator: owner,
        summary: `状态由「${STAGE_NAMES[4]}」调整为「已赢单」`
      })
    } else {
      acts.push({
        action: 'status',
        operator: owner,
        summary: `状态由「${STAGE_NAMES[s - 1]}」调整为「${STAGE_NAMES[s]}」`
      })
    }
  }
  // 4. 分支终态
  if (stage === 6) {
    acts.push({ action: 'status', operator: owner, summary: '状态调整为「已输单」' })
  }
  if (stage === 7) {
    acts.push({ action: 'status', operator: owner, summary: '状态调整为「已终止」' })
  }
  if (stage === 8) {
    acts.push({
      action: 'status',
      operator: owner,
      summary: `商机作废${o.voidReason ? `（${o.voidReason}）` : ''}`
    })
  }
  return acts
}

// creatorName 在归一化阶段已按 ownerName 兜底补齐（见上方 normalize），此处直接取
registerAuditBaseline('opportunity', {
  records: () => mockOpportunities,
  id: (o) => o.id,
  name: (o) => o.name,
  operator: (o) => o.creatorName || o.ownerName,
  time: (o) => o.createTime,
  // 演示数据的 stage/assignStatus 是写死的终态，那些转移必然发生过却无日志，按状态反推补齐
  derive: (o) => deriveOpportunityHistory(o),
  // 创建方式按商机来源映射，与运行时新增埋点同口径
  createMethod: (o) => opportunityCreateMethod(o),
  // stage/voidReason 的变迁由 derive 的状态变更日志承载；写进创建快照会与之矛盾
  // （商机 7 当前 stage=2，快照若写「跟进中」，紧跟着又来一条「由待跟进调整为跟进中」）。
  // ownerName 同理：derive 首条就是「分配负责人为 X」，创建时尚未分配。
  // 分配/审核/立项分配字段同属创建之后的动作结果，也不进创建快照
  snapshotExclude: [
    'stage',
    'voidReason',
    'ownerName',
    'assignStatus',
    'auditStatus',
    'biddingAssigneeName',
    'biddingAssignStatus',
    'biddingName'
  ]
})

// 跟进记录与成本测算的 entityId 都是所属商机 id（与埋点一致）
registerAuditBaseline('opportunityFollow', {
  records: () => mockFollows,
  id: (f) => f.opportunityId,
  name: (f) => mockOpportunities.find((o) => o.id === f.opportunityId)?.name || '',
  operator: (f) => f.operator,
  time: (f) => f.createTime,
  summary: (f) => `${f.followType}跟进：${String(f.content || '').slice(0, 30)}`,
  yieldOnAnyLog: true
})

// 成本测算文件挂在商机的 costEstimations 数组上，展开成一条条基线
registerAuditBaseline('opportunityCost', {
  records: () =>
    mockOpportunities.flatMap((o) =>
      (Array.isArray(o.costEstimations) ? o.costEstimations : []).map((f) => ({
        ...f,
        opportunityId: o.id,
        opportunityName: o.name
      }))
    ),
  id: (f) => f.opportunityId,
  name: (f) => f.opportunityName,
  operator: (f) => f.uploader || f.operator,
  time: (f) => f.uploadTime || f.createTime,
  summary: (f) => `上传成本测算文件「${f.fileName || f.name || ''}」`,
  yieldOnAnyLog: true
})

registerOpportunityConvertTarget({
  find: (id) => mockOpportunities.find((o) => o.id === Number(id)),
  all: () => mockOpportunities,
  finalize: finalizeOpportunityBidding
})

// 操作日志读取守卫（3.5.1 通用规则）：与商机详情同口径（数据范围、公海、投标负责人与分配查看人只读），
// 另含招投标立项分配页——该页对全部人员可见（3.4 权限矩阵），行内「操作日志」同样可见。
// 商机只作废不物理删除，记录总能查到
function canReadOpportunityAudit(id) {
  const opp = mockOpportunities.find((o) => o.id === Number(id))
  if (!opp) return false
  return !!opportunityReadAccess(opp) || isBiddingAssignEligible(opp)
}
registerAuditReadGuard('opportunity', canReadOpportunityAudit)
registerAuditReadGuard('opportunityFollow', canReadOpportunityAudit)
registerAuditReadGuard('opportunityCost', canReadOpportunityAudit)
