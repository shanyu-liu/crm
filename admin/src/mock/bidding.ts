// @ts-nocheck
/**
 * 招投标管理 Mock 数据（项目主表 + 招标文件 + 标书材料 + 投标文件 + 二次分配 + 投标结果 + 竞对）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import {
  markOpportunityWonMock,
  revertOpportunityWonMock,
  markBiddingCreatedMock,
  linkBiddingDraftMock,
  unlinkBiddingDraftMock,
  relinkBiddingDraftMock,
  getOpportunityDetailMock,
  getOpportunityCostEstimationsForBiddingMigrationMock
} from './opportunity'
import {
  addReminderMock,
  registerReminderCustomerResolver,
  relativeDateTime,
  resolveRemindersMock
} from './reminder'
import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditReadGuard } from './auditLog'
import { canAccessBiddingData } from './biddingEditGuard'
import { getBiddingInitApprovalFlows } from './biddingInitApproval'
import { registerAuditBaseline } from './auditBaseline'
import {
  registerBiddingCostTarget,
  ensureBiddingCostSeeds,
  assertBiddingCostSubmittable,
  submitBiddingCostApproval
} from './biddingCostApproval'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { runConversion } from './conversion/engine'
import { getEnabledConversionMock } from './entityConversion'
import { addSystemClueMock, backfillClueSourceRefCodes } from './clue'
// 所属客户名称/行业线读取时反查。customer.ts 已由上一行 clue.ts 先行求值，此边不改变求值顺序；
// 且两函数只在函数体内调用，不在模块顶层调用，不会撞 mockCustomers 的 TDZ（见 crm-mock-reverse-import-tdz）
import {
  getCustomerNameByIdMock,
  getCustomerGradeByIdMock,
  getCustomerIndustryLineByIdMock,
  getCustomerRegionPathByIdMock,
  registerCustomerRefChecker
} from './customer'
import { parseRegionPath, regionPathError } from '@/utils/constants/chinaRegion'
import { getBiddingLossClueRuleMock } from './biddingLossClue'
import { bindBiddingOpenRemindSource } from './biddingOpenRemind'
// 人员编号反查与人员 ID 对齐：organization 不 import 任何业务模块，无循环依赖
import {
  getUserCodeByIdMock,
  getUserDepartmentMock,
  getUserNameByIdMock,
  alignPersonIdsByName,
  uniqueUserIdByName
} from './organization'
import { isVoidedStatus, DEAD_STATUSES } from '@/config/contractRules'
import {
  resolveDeliveryOwners,
  splitBiddingOwnerNames,
  backfillMarketOwnerRefs,
  dedupeMarketOwnerRefs,
  formatMarketOwnerLabels,
  getMarketOwnerRefs,
  getDeliveryOwnerIds,
  resolveMarketOwnerId
} from '@/utils/biddingOwners'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { nowDateTime } from '@/utils/dataprocess/format'
// 作废项目写入守卫：叶子模块零依赖，本模块在底部注册状态查询函数（见 biddingEditGuard.ts 注释）
import {
  assertBiddingEditable,
  assertBiddingWritable,
  assertBiddingDataAccess,
  registerBiddingStateResolver,
  registerBiddingInitLockResolver,
  registerBiddingOwnerResolver,
  isBiddingHandler,
  VOID_BIDDING_IDS
} from './biddingEditGuard'
import {
  currentUser,
  isSuperAdmin,
  assertActiveUser,
  assertApprover,
  SUPER_ADMIN_ID,
  SUPER_ADMIN_NAME
} from './currentUser'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
// 唯一性查重/编辑白名单只依赖字典/编排数据，不反向 import 业务模块；只在函数体内调用
import { assertUniqueFields, getPlacementDataKeys } from './dict/uniqueCheck'

/** 招投标基本信息表单位置（唯一性查重、编辑白名单按该位置的字段配置） */
const BIDDING_FORM_LOC = { menu: 'bidding', subPage: 'bidding_detail', subModule: 'basic_info' }
// 标书审核种子：直接读零 import 的叶子种子模块，不 import bidDocReview.mock
// （后者反向依赖本模块，加这条边会反转求值顺序、撞 mockBiddings 的 TDZ，见 data/bidDocument.seed.ts 注释）
import { mockDocReviews, mockMakings } from './data/bidDocument.seed'
// 子记录作废申请（招标文件/开标结果/竞对）：零 import 叶子，approvalFlow 也读它派生审批流
import {
  mockVoidApplies,
  allocVoidApplyId,
  VOID_APPROVER,
  deriveVoidState,
  registerVoidTarget,
  getVoidTarget
} from './data/biddingVoid.store'
import {
  mockBiddingResultSubmissions,
  allocBiddingResultSubmissionId,
  RESULT_SUBMIT_APPROVER
} from './data/biddingResultApproval.store'
// 标书作废的禁作废口径：shared 只 import 零依赖种子，引入不改求值顺序
import { voidBlockReasonOf } from './bidDocument.shared'
// 立项审批：只 import auditLog 的叶子，本模块在底部注册项目适配器（见 biddingInitApproval.ts 注释）
import {
  registerInitApprovalTarget,
  seedInitApprovals,
  submitInitApproval,
  validateInitSubmit,
  assertInitEditable,
  isInitApproved,
  isInitLocked,
  getInitApprovedTimeMock,
  seedInitHistoryOf
} from './biddingInitApproval'

// 注册招投标项目审计字段中文名与状态枚举
registerEntityFields(
  'bidding',
  {
    name: '项目名称',
    // 所属客户只登记名称侧：customerId 是裸主键读不出含义，且名称侧由写入日志时现做派生成对传入
    customerName: '所属客户',
    bidderUnit: '投标单位',
    budget: '项目预算(万元)',
    targetAmount: '标的金额(万元)',
    bidDeadline: '投标截止时间',
    openTime: '开标时间',
    bidResult: '投标结果',
    // 项目状态（立项审批）：只由立项审批模块写入，变更以审批动作日志留痕
    approvalStatus: '项目状态',
    winAmount: '中标金额(万元)',
    actualWinAmount: '实际中标金额(万元)',
    winRank: '中标排名',
    score: '评标得分',
    resultRemark: '结果备注',
    projectType: '项目类型',
    region: '所属地区',
    announceTime: '招标公告发布时间',
    marketOwner: '市场负责人',
    failReason: '废标/流标原因',
    industryLine: '行业线',
    contractId: '关联合同',
    announcementInfo: '关联招标信息',
    attachments: '附件',
    ownerName: '投标负责人',
    // 交付负责人只登记名称侧：id 与姓名成对变更，id 侧是裸主键读不出含义
    deliveryOwnerName: '交付负责人',
    // 立项方式（商机转化/独立新建）与创建方式（常规/快捷）是两个维度，标签须与界面一致且互不重名
    createType: '立项方式',
    createMode: '创建方式',
    bidType: '标的性质',
    // 改续标凭据是重要变更，日志必须留痕，但只登记名称侧：
    // - originalContractId 不登记——它与名称侧成对变更，两边都登记会让一次换合同出两行日志，
    //   且 id 侧的值是裸主键（「9 → 29」）读不出业务含义。名称侧必然同步进 patch
    //   （resolveBidTypePatch 会重算快照），故删 id 侧标签不会让这条变更从两行变零行
    // - originalContractCode 不登记——读取时派生、不落存储，登记了也永远 diff 不出变化
    originalContractName: '原合同名称',
    originalContractExpiryDate: '原合同到期日'
  },
  {
    enumMaps: {}
  }
)

// 招标文件 / 竞对 / 开标结果的作废状态：读取时按作废申请派生，作废申请与审批日志据此出前后值
const VOID_FIELD_LABELS = { voidStatus: '作废状态', voidReason: '作废原因' }

// 注册招标文件的审计字段中文名（上传时快照可见文件类型/名称/说明）
registerEntityFields('biddingDocument', {
  docType: '文件类型',
  fileName: '文件名称',
  fileSize: '文件大小(KB)',
  description: '文件说明',
  uploadTime: '上传时间',
  ...VOID_FIELD_LABELS
})

// 注册投标结果的审计字段中文名（对应项目 openResult 开标结果明细）
registerEntityFields('biddingResult', {
  creatorName: '创建人',
  recordTime: '创建时间',
  winSection: '中标标段',
  projectStartTime: '项目开始时间',
  projectEndTime: '项目结束时间',
  ourQuote: '我方报价(万元)',
  score: '评标得分',
  winnerUnit: '中标单位',
  winAmount: '中标金额(万元)',
  actualWinAmount: '实际中标金额(万元)',
  resultStatus: '结果状态',
  failReason: '废标/流标原因',
  // 多条链接是纯量数组，formatAuditValue 会顿号拼接，可直接登记
  publishLinks: '公示链接/附件(自定义填写)',
  // 公示附件是 {name,size} 对象数组，直接入日志会序列化成 JSON；
  // 故登记派生的文件名字段，记录日志时由 publishAttachments 摊平成文件名数组后传入。
  // 注意：这是日志专用派生键，openResult 记录上并不存在它——只在 recordAudit 的 data 里现做。
  // 当前 biddingResult 基线是 action 型（不调 snapshotFields）故无碍；若日后改成 create 型、
  // 或有人直接对 bidding.openResult 调 snapshotFields，这一行会静默丢失且四种静态检查都查不出，
  // 届时需在 records 侧同步摊平。
  publishAttachmentNames: '公示链接/附件(附件)',
  // 开标一览表同为 {name,size} 对象数组，与公示附件同法摊平成文件名
  openSummaryAttachmentNames: '开标一览表',
  resultAttachmentNames: '附件',
  remark: '备注',
  // 以下为项目本体上的结果相关字段，由 resultLogView 现做拼进日志前后值（openResult 里没有这些键）
  bidResult: '投标结果',
  winRank: '中标排名',
  resultRemark: '结果备注',
  ...VOID_FIELD_LABELS
})

// 项目只有两类状态：立项审批状态 approvalStatus（待提交/已提交/审批中/审批通过/已驳回）
// 与投标结果 bidResult（读取时由 openResults 派生）；作废用独立布尔 voided，合并用 merged
// createType：商机转化/独立新建
// createMode：常规创建（走立项审批，从待提交起步）/快捷创建（跳过立项审批，创建即已中标）
// 开标结果条目 id：一个项目可登记多条结果（按中标标段区分），条目 id 全局递增，作废按条目 id 定位
let nextOpenResultId = 1
const CREATE_MODE_NORMAL = '常规创建'
const CREATE_MODE_QUICK = '快捷创建'
const mockBiddings = [
  {
    id: 1,
    opportunityId: null,
    name: '国网江苏电力智能巡检系统采购',
    bidUnit: '国网江苏招标有限公司',
    createType: '独立新建',
    budget: 480,
    bidDeadline: '2026-07-25 17:00:00',
    openTime: '2026-07-26 09:30:00',
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    description: '智能巡检系统建设采购项目',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-15 10:00:00',
    updateTime: '2026-06-28 14:00:00'
  },
  {
    id: 2,
    opportunityId: 1,
    name: '中石化华东智慧管网数字化项目',
    bidUnit: '中石化招标中心',
    createType: '商机转化',
    budget: 850,
    bidDeadline: '2026-08-10 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    description: '由商机转化立项',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-25 09:00:00',
    updateTime: '2026-06-25 09:00:00'
  },
  {
    id: 3,
    opportunityId: null,
    name: '苏州园区智慧安防项目',
    bidUnit: '苏州工业园区管委会',
    createType: '独立新建',
    budget: 260,
    bidDeadline: '2026-06-20 17:00:00',
    openTime: '2026-06-21 10:00:00',
    stage: 5,
    result: 1,
    winAmount: 255,
    winRank: '1',
    score: '92.5',
    resultRemark: '技术分领先，商务响应完整，一次性中标',
    description: '已中标项目',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-05-20 10:00:00',
    updateTime: '2026-06-21 16:00:00'
  },
  {
    id: 4,
    opportunityId: null,
    name: '南京地铁5号线综合监控系统集成',
    bidUnit: '江苏省设备成套招标有限公司',
    createType: '独立新建',
    budget: 1200,
    bidDeadline: '2026-07-15 17:00:00',
    openTime: '2026-07-16 14:00:00',
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已提交投标文件，待开标',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-01 09:30:00',
    updateTime: '2026-07-15 17:30:00'
  },
  {
    id: 5,
    opportunityId: 3,
    name: '省人民医院智慧病房信息化建设',
    bidUnit: '江苏医疗设备招标中心',
    createType: '商机转化',
    budget: 620,
    bidDeadline: '2026-07-30 17:00:00',
    openTime: null,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    description: '标书制作中，含护理、医嘱两大子系统',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-20 10:00:00',
    updateTime: '2026-07-05 11:00:00'
  },
  {
    id: 6,
    opportunityId: null,
    name: '无锡市国土空间规划一张图平台',
    bidUnit: '无锡市公共资源交易中心',
    createType: '独立新建',
    budget: 380,
    bidDeadline: '2026-06-10 17:00:00',
    openTime: '2026-06-11 09:00:00',
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '3',
    score: '81.5',
    resultRemark: '技术方案得分低于前两名，价格无优势',
    description: '未中标，排名第三',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-05-10 09:00:00',
    updateTime: '2026-06-11 16:30:00'
  },
  {
    id: 7,
    opportunityId: null,
    name: '常州市中小学智慧校园云平台',
    bidUnit: '常州市政府采购中心',
    createType: '独立新建',
    budget: 540,
    bidDeadline: '2026-08-20 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    description: '新立项，尚在资料准备阶段',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-07-02 15:00:00',
    updateTime: '2026-07-02 15:00:00'
  },
  {
    id: 8,
    opportunityId: 5,
    name: '扬州港智慧港口调度系统',
    bidUnit: '扬州市公共资源交易中心',
    createType: '商机转化',
    budget: 760,
    bidDeadline: '2026-05-28 17:00:00',
    openTime: '2026-05-29 10:00:00',
    stage: 5,
    result: 1,
    winAmount: 742,
    winRank: '1',
    score: '94',
    resultRemark: '综合得分第一，已进入合同签订阶段',
    description: '已中标，合同签订中',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-04-25 09:00:00',
    updateTime: '2026-05-29 17:00:00'
  },
  {
    id: 9,
    opportunityId: null,
    name: '国能江苏火电厂智能燃料管控系统',
    bidUnit: '国家能源集团招标有限公司',
    createType: '独立新建',
    budget: 920,
    bidDeadline: '2026-08-28 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '新立项，正在梳理招标需求',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-05 09:00:00',
    updateTime: '2026-07-05 09:00:00'
  },
  {
    id: 10,
    opportunityId: 7,
    name: '华能南通电厂脱硫脱硝环保改造',
    bidUnit: '华能招标（北京）有限公司',
    createType: '商机转化',
    budget: 1350,
    bidDeadline: '2026-09-05 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '商机转化立项，环保改造类项目',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-07-06 10:30:00',
    updateTime: '2026-07-06 10:30:00'
  },
  {
    id: 11,
    opportunityId: null,
    name: '江苏电网调度自动化系统升级',
    bidUnit: '江苏省电力设备招标中心',
    createType: '独立新建',
    budget: 680,
    bidDeadline: '2026-08-12 17:00:00',
    openTime: null,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '标书制作中，调度自动化升级',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-28 14:00:00',
    updateTime: '2026-07-08 11:00:00'
  },
  {
    id: 12,
    opportunityId: null,
    name: '大唐淮南电厂智慧安全管控平台',
    bidUnit: '大唐集团招标有限公司',
    createType: '独立新建',
    budget: 560,
    bidDeadline: '2026-07-18 17:00:00',
    openTime: '2026-07-19 09:30:00',
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '标书制作阶段，含风险预警子系统',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-22 09:00:00',
    updateTime: '2026-07-09 15:00:00'
  },
  {
    id: 13,
    opportunityId: 9,
    name: '国网安徽配电网自动化改造工程',
    bidUnit: '安徽电力设备招标有限公司',
    createType: '商机转化',
    budget: 1080,
    bidDeadline: '2026-07-12 17:00:00',
    openTime: '2026-07-13 14:00:00',
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已提交投标文件，等待开标',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-05 09:30:00',
    updateTime: '2026-07-12 17:30:00'
  },
  {
    id: 14,
    opportunityId: null,
    name: '浙江海上风电场智能运维平台',
    bidUnit: '浙江省招标投标中心',
    createType: '独立新建',
    budget: 1450,
    bidDeadline: '2026-06-30 17:00:00',
    openTime: '2026-07-01 10:00:00',
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已投标，等待评标结果',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-25 09:00:00',
    updateTime: '2026-07-01 12:00:00'
  },
  {
    id: 15,
    opportunityId: null,
    name: '国网山东新能源功率预测系统',
    bidUnit: '山东电力招标有限公司',
    createType: '独立新建',
    budget: 720,
    bidDeadline: '2026-06-25 17:00:00',
    openTime: '2026-06-26 09:30:00',
    stage: 4,
    result: 1,
    winAmount: 698,
    winRank: '1',
    score: '91',
    resultRemark: '技术与商务综合第一，等待发放中标通知书',
    description: '已开标，评标结果为第一名',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-05-18 09:00:00',
    updateTime: '2026-06-26 16:00:00'
  },
  {
    id: 16,
    opportunityId: null,
    name: '华电湖北水电站群集中监控系统',
    bidUnit: '华电招标有限公司',
    createType: '独立新建',
    budget: 890,
    bidDeadline: '2026-06-22 17:00:00',
    openTime: '2026-06-23 10:00:00',
    stage: 4,
    result: 2,
    winAmount: null,
    winRank: '2',
    score: '86.5',
    resultRemark: '综合排名第二，与第一名相差2分',
    description: '已开标，暂列第二名',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-15 09:00:00',
    updateTime: '2026-06-23 16:30:00'
  },
  {
    id: 17,
    opportunityId: null,
    name: '国网冀北张家口储能电站管理系统',
    bidUnit: '冀北电力招标中心',
    createType: '独立新建',
    budget: 640,
    bidDeadline: '2026-05-30 17:00:00',
    openTime: '2026-05-31 09:30:00',
    stage: 5,
    result: 1,
    winAmount: 625,
    winRank: '1',
    score: '93.5',
    resultRemark: '技术分领先，已签订合同',
    description: '已中标结束，合同已签订',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-04-28 09:00:00',
    updateTime: '2026-06-05 16:00:00'
  },
  {
    id: 18,
    opportunityId: null,
    name: '广东电网智能计量终端采购项目',
    bidUnit: '广东省招标中心',
    createType: '独立新建',
    budget: 430,
    bidDeadline: '2026-05-22 17:00:00',
    openTime: '2026-05-23 09:00:00',
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '4',
    score: '78',
    resultRemark: '价格竞争激烈，排名第四未中标',
    description: '未中标结束',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-04-20 09:00:00',
    updateTime: '2026-05-23 16:30:00'
  },
  {
    id: 19,
    opportunityId: null,
    name: '国网河南变电站智能巡视机器人采购',
    bidUnit: '河南电力招标有限公司',
    createType: '独立新建',
    budget: 510,
    bidDeadline: '2026-05-16 17:00:00',
    openTime: '2026-05-17 10:00:00',
    stage: 5,
    result: 4,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '因有效投标不足三家，招标方宣布废标',
    description: '废标项目，招标方将重新组织招标',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-04-12 09:00:00',
    updateTime: '2026-05-17 15:00:00'
  },
  {
    id: 20,
    opportunityId: null,
    name: '国网四川特高压换流站运维系统',
    bidUnit: '四川电力设备招标中心',
    createType: '独立新建',
    budget: 1620,
    bidDeadline: '2026-04-30 17:00:00',
    openTime: '2026-05-01 09:30:00',
    stage: 5,
    result: 4,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '招标文件重大修改，本轮废标后重新发标',
    description: '废标结束，等待重新招标公告',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-04-01 09:00:00',
    updateTime: '2026-05-01 15:30:00'
  },
  {
    id: 21,
    opportunityId: 11,
    name: '中广核核电站辐射监测数据平台',
    bidUnit: '中广核招标有限公司',
    createType: '商机转化',
    budget: 980,
    bidDeadline: '2026-08-18 17:00:00',
    openTime: null,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '标书制作中，含辐射数据采集子系统',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-30 10:00:00',
    updateTime: '2026-07-08 09:00:00'
  },
  {
    id: 22,
    opportunityId: null,
    name: '国网天津综合能源服务管理平台',
    bidUnit: '天津市公共资源交易中心',
    createType: '独立新建',
    budget: 750,
    bidDeadline: '2026-08-15 17:00:00',
    openTime: null,
    stage: 6,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已合并至国网天津主项目',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-18 10:00:00',
    updateTime: '2026-07-04 14:00:00'
  },
  {
    id: 23,
    opportunityId: null,
    name: '国网天津能源大数据中心一期',
    bidUnit: '天津市公共资源交易中心',
    createType: '独立新建',
    budget: 1180,
    bidDeadline: '2026-08-22 17:00:00',
    openTime: null,
    stage: 6,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已合并至国网天津主项目',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-19 10:00:00',
    updateTime: '2026-07-04 14:10:00'
  },
  {
    id: 24,
    opportunityId: 13,
    name: '国投雅砻江水风光互补调度系统',
    bidUnit: '国投招标有限公司',
    createType: '商机转化',
    budget: 1520,
    bidDeadline: '2026-09-10 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '商机转化新立项，多能互补方向',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-07 09:00:00',
    updateTime: '2026-07-07 09:00:00'
  },
  {
    id: 25,
    opportunityId: null,
    name: '国网江西电力营销稽查分析系统',
    bidUnit: '江西省公共资源交易中心',
    createType: '独立新建',
    budget: 390,
    bidDeadline: '2026-08-08 17:00:00',
    openTime: null,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '标书制作中，营销稽查分析方向',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-26 09:00:00',
    updateTime: '2026-07-07 11:00:00'
  },
  {
    id: 26,
    opportunityId: null,
    name: '国网湖南输电线路在线监测系统',
    bidUnit: '湖南省招标投标中心',
    createType: '独立新建',
    budget: 660,
    bidDeadline: '2026-07-10 17:00:00',
    openTime: '2026-07-11 09:30:00',
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '已投标，等待开标结果',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-08 09:30:00',
    updateTime: '2026-07-10 17:30:00'
  },
  {
    id: 27,
    opportunityId: null,
    name: '三峡能源陆上风电集控中心建设',
    bidUnit: '三峡集团招标有限公司',
    createType: '独立新建',
    budget: 1280,
    bidDeadline: '2026-06-18 17:00:00',
    openTime: '2026-06-19 10:00:00',
    stage: 4,
    result: 1,
    winAmount: 1245,
    winRank: '1',
    score: '95.5',
    resultRemark: '技术商务综合第一，待发中标通知书',
    description: '已开标，排名第一',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-12 09:00:00',
    updateTime: '2026-06-19 16:00:00'
  },
  {
    id: 28,
    opportunityId: null,
    name: '国电投上海分布式光伏运维平台',
    bidUnit: '国家电投招标有限公司',
    createType: '独立新建',
    budget: 470,
    bidDeadline: '2026-06-15 17:00:00',
    openTime: '2026-06-16 09:30:00',
    stage: 5,
    result: 1,
    winAmount: 458,
    winRank: '1',
    score: '90.5',
    resultRemark: '综合第一，已进入合同签订阶段',
    description: '已中标结束，转合同处理中',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-05-08 09:00:00',
    updateTime: '2026-06-16 16:30:00'
  },
  {
    id: 29,
    opportunityId: null,
    name: '国网陕西电能质量监测治理项目',
    bidUnit: '陕西省公共资源交易中心',
    createType: '独立新建',
    budget: 580,
    bidDeadline: '2026-06-08 17:00:00',
    openTime: '2026-06-09 10:00:00',
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '3',
    score: '82.5',
    resultRemark: '技术响应完整但价格无优势，排名第三',
    description: '未中标结束',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-02 09:00:00',
    updateTime: '2026-06-09 16:30:00'
  },
  {
    id: 30,
    opportunityId: 15,
    name: '中核西南院实验室能源计量系统',
    bidUnit: '中核集团招标有限公司',
    createType: '商机转化',
    budget: 340,
    bidDeadline: '2026-09-15 17:00:00',
    openTime: null,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    description: '商机转化新立项，实验室计量方向',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-08 09:00:00',
    updateTime: '2026-07-08 09:00:00'
  }
]

const biddingScenarioNames = [
  '城市运行管理服务平台采购',
  '新能源场站集中监控系统建设',
  '轨道交通智能运维平台升级',
  '政务数据共享交换平台项目',
  '制造执行系统数字化改造',
  '智慧水务生产调度系统采购',
  '园区综合能源管理平台建设'
]
const biddingRegions = ['华北', '华东', '华南', '西南', '西北', '东北', '华中']

mockBiddings.push(
  ...Array.from({ length: 17 }, (_, index) => ({
    ...mockBiddings[index % 15],
    id: index + 33,
    opportunityId: null,
    name: `${biddingScenarioNames[index % biddingScenarioNames.length]}-${String(index + 1).padStart(2, '0')}`,
    bidUnit: `${biddingRegions[index % biddingRegions.length]}公共资源交易中心`,
    createType: '独立新建',
    budget: 260 + index * 40,
    // 扩量样本保持“待投标”状态，避免已过期开标日期与中标/未中标结果相矛盾。
    stage: 2,
    result: 1,
    bidDeadline: `2026-08-${String((index % 25) + 1).padStart(2, '0')} 17:00:00`,
    openTime: `2026-08-${String((index % 25) + 2).padStart(2, '0')} 09:30:00`,
    ownerId: (index % 5) + 1,
    ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
    createTime: `2026-07-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`,
    updateTime: `2026-07-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`
  }))
)

// 立项已通过且未开标的项目，落在默认 3 天的开标提醒窗口内。
const OPEN_REMINDER_SEED_IDS = [33, 34, 35, 36, 37, 39, 40, 41, 42, 45]
OPEN_REMINDER_SEED_IDS.forEach((id, index) => {
  const project = mockBiddings.find((bidding) => bidding.id === id)
  if (!project) return
  project.stage = 3
  project.result = null
  const daysUntilOpen = index % 3
  project.bidDeadline = `${relativeDateTime(daysUntilOpen - 1, '17:00')}:00`
  project.openTime = `${relativeDateTime(daysUntilOpen, index % 2 ? '14:30' : '10:00')}:00`
})

/**
 * 演示用快捷创建项目（id 50-57）：跳过立项审批、创建即已中标
 *
 * 用全新 id 而非改造存量已中标项目：存量项目带立项审批留痕、编标/投标历史、标书与竞对记录，
 * 改成「快捷创建」会与「没走过流程」的语义矛盾。新 id 不被合同/费用/线索等任何模块引用，
 * 故开标结果明细由 normalize 按结果态统一补齐（演示「补登过结果」的形态），
 * 操作日志基线由 deriveBiddingHistory 的快捷创建分支派生（不出编标/投标步骤）。
 * 列：名称 / 招标单位 / 预算 / 中标金额 / 排名 / 得分 / 负责人 id / 负责人 / 开标时间 / 创建时间
 */
const SEED_QUICK_BIDDINGS = [
  [
    '苏州高新区政务服务外包项目',
    '苏州高新区行政审批局',
    320,
    312,
    '1',
    '91.2',
    1,
    '超级管理员',
    '2026-05-12 09:30:00',
    '2026-05-13 10:20:00'
  ],
  [
    '南京江北新区物业人员派遣项目',
    '南京江北新区管委会',
    180,
    176,
    '1',
    '88.6',
    2,
    '张伟',
    '2026-05-28 10:00:00',
    '2026-05-29 15:00:00'
  ],
  [
    '杭州城投保洁劳务外包',
    '杭州市城市建设投资集团',
    260,
    248.5,
    '1',
    '90.4',
    1,
    '超级管理员',
    '2026-06-06 14:00:00',
    '2026-06-08 09:10:00'
  ],
  [
    '广州地铁站务辅助人员服务',
    '广州地铁集团有限公司',
    540,
    530,
    '1',
    '93.0',
    2,
    '张伟',
    '2026-06-18 09:30:00',
    '2026-06-19 11:40:00'
  ],
  [
    '济南高新区园区运维服务采购',
    '济南高新区公共资源交易中心',
    150,
    147.8,
    '1',
    '86.5',
    1,
    '超级管理员',
    '2026-07-02 10:00:00',
    '2026-07-03 16:30:00'
  ],
  [
    '北京经开区客服坐席外包项目',
    '北京经济技术开发区管委会',
    420,
    405,
    '1',
    '89.9',
    2,
    '张伟',
    '2026-07-15 09:00:00',
    '2026-07-16 10:05:00'
  ],
  [
    '宁波港集团装卸辅助劳务分包',
    '宁波舟山港集团有限公司',
    680,
    662,
    '1',
    '92.1',
    1,
    '超级管理员',
    '2026-08-05 14:30:00',
    '2026-08-06 09:45:00'
  ],
  [
    '无锡市属医院后勤人员派遣',
    '无锡市卫生健康委员会',
    230,
    225,
    '1',
    '87.3',
    2,
    '张伟',
    '2026-08-20 10:00:00',
    '2026-08-21 14:15:00'
  ]
]
mockBiddings.push(
  ...SEED_QUICK_BIDDINGS.map(
    (
      [name, bidUnit, budget, winAmount, winRank, score, ownerId, ownerName, openTime, createTime],
      i
    ) => ({
      id: 50 + i,
      opportunityId: null,
      name,
      bidUnit,
      createType: '独立新建',
      createMode: CREATE_MODE_QUICK,
      // 偶数条为人力资源服务、奇数条为工程劳务分包，筛选/列表两种项目类型都有快捷样本
      projectType: i % 2 === 0 ? '人力资源服务' : '工程劳务分包',
      budget,
      bidDeadline: openTime,
      openTime,
      // stage 5 + result 1 → deriveSeedResult 落「已中标」，与快捷创建落库口径一致
      stage: 5,
      result: 1,
      winAmount,
      winRank,
      score,
      resultRemark: '快捷创建：线下已确认中标，补录系统',
      ownerId,
      ownerName,
      createTime,
      updateTime: createTime
    })
  )
)

/**
 * 由旧双字段 stage(1-6)+result(1-4) 推导种子的投标结果（只在种子归一化期使用，不落存储）
 * - stage 3 及以上且 result 为 1/2/4 → 已中标/未中标/已废标
 * - 其余（立项、编标、已投标未出结果、result=3 待定）→ 空，即未出结果
 * 已合并(stage=6)由 merged 布尔承载
 */
function deriveSeedResult(stage, result) {
  if (stage <= 2) return ''
  return { 1: '已中标', 2: '未中标', 4: '已废标' }[result] || ''
}

// 招标单位关键词 → 地区（演示用，供未中标线索按地域自动分配命中）
const BID_UNIT_REGION_RULES = [
  { kw: ['江苏', '苏州', '南京', '无锡', '常州'], region: '江苏省南京市' },
  { kw: ['广东', '广州', '深圳'], region: '广东省广州市' },
  { kw: ['北京'], region: '北京市' },
  { kw: ['浙江', '杭州', '宁波'], region: '浙江省杭州市' },
  { kw: ['山东', '济南', '青岛'], region: '山东省济南市' }
]

// 投标单位演示样本（我方签约主体）：取自合同主体档案中 status=1 的启用项名称，
// 与 contractSubject.ts 的种子保持一致，使编辑表单下拉能回显命中。
// 不 import 该模块是为了不新增 import 边（见 normalize 处注释）
const BIDDER_UNIT_SAMPLES = [
  '中城工联上海',
  '人才浙江徐州',
  '中城工联成都',
  '杭州佐依',
  '人才浙江无锡'
]

/** 公告发布日期演示值：投标截止前 20 天（YYYY-MM-DD，与上传招标文件表单的日期格式一致），无截止时间返回 null */
function deriveAnnounceDate(bidDeadline) {
  const t = Date.parse(String(bidDeadline || '').replace(' ', 'T'))
  if (Number.isNaN(t)) return null
  const d = new Date(t - 20 * 86400000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 从招标单位名称推导地区文本，无匹配返回空串 */
function deriveRegionFromBidUnit(bidUnit) {
  const name = String(bidUnit || '')
  for (const rule of BID_UNIT_REGION_RULES) {
    if (rule.kw.some((k) => name.includes(k))) return rule.region
  }
  return ''
}

// 一次性归一化：旧种子数据 → 新数据模型（补齐新增字段、剥离已废弃字段）
// 演示用作废项目 id 集合（在 normalize 阶段统一置 voided=true）
// 选型约束：避开被合同 biddingId 回指、被线索 sourceRefId 溯源、以及已合并(stage=6)的项目
// VOID_BIDDING_IDS 定义在 biddingEditGuard.ts（叶子模块），其它种子模块共用同一份

/**
 * 演示用立项审批未通过的项目：项目状态按此表铺开五态样本，均无投标结果
 * （「审批通过」样本由其余存量项目承载）。
 * 选型约束：均为未出结果、无标书制作与审核轮次、未被合同 biddingId 或线索溯源引用，
 * 回退到立项未通过不会让下游关联读出矛盾（扫描结论见 crm-bidding-init-approval 记忆）。
 * 已提交/审批中/已驳回 的申请单由文件末尾 seedInitApprovals 铺出，申请单是唯一写入方。
 */
const SEED_INIT_PENDING = {
  38: '待提交',
  43: '已提交',
  49: '已提交',
  48: '审批中',
  44: '已驳回',
  300: '已提交',
  301: '已提交',
  302: '已提交',
  303: '已提交',
  304: '已提交',
  305: '已提交'
}

/**
 * 演示用续标项目：招投标 id → 原合同 id
 *
 * 选型约束（逐条都验过，改动前请照同样口径复核）：
 * - 招标单位与原合同的客户必须是同一主体，否则「续标」在演示数据里读不通
 *   （与人员工号错配同一类问题：关联两个实体前必须先确认它们指向同一现实主体）
 * - 避开 VOID_BIDDING_IDS 与已合并(stage=6)项目——作废/合并项目在默认列表里看不到，白搭
 * - 原合同须 parentId=null 且 biddingId=null，避开「本项目产出的合同」造成环形引用
 *   （如合同 5 由招投标 15 产出、合同 14 又是它的子合同，拿 14 当 15 的原合同就成环）
 *
 * 三条样本覆盖两种时序形态：
 * - 12 → 4：原合同 2026-12-31 到期，2026-07-18 截标，到期前 5 个月投（正常续标）
 * - 24 → 9 / 30 → 21：原合同 2025-12-31 已到期，次年 9 月截标，断档 9 个月（窗口内）
 */
const SEED_RENEWAL_BIDDINGS = {
  12: 4,
  24: 9,
  30: 21
}

/**
 * 演示用所属客户：招投标 id → 客户 id（客户档案种子 1-35 均为存量已审批）
 *
 * 选型口径按优先级：
 * 1. 被收入合同 biddingId 回指的项目 → 取该合同的客户（中标即签约，两侧客户必须是同一主体）
 * 2. 续标项目 → 取原合同的客户（12 同时被合同 3 回指，两者客户一致）
 * 3. 其余无来源商机的 → 按项目名称挑同行业客户
 * 有来源商机的项目（含 21/24/30/33）一律以来源商机的客户为准：backfillBiddingCustomers 会用商机客户
 * 覆盖本表取值；21/24/30 的来源商机 11/13/15 已按回指合同 12/13/23 的客户对齐（10/11/16）
 */
const SEED_BIDDING_CUSTOMERS = {
  1: 3,
  3: 22,
  4: 17,
  6: 15,
  7: 25,
  9: 9,
  11: 28,
  12: 4,
  14: 12,
  15: 6,
  16: 11,
  17: 3,
  18: 7,
  19: 9,
  20: 16,
  21: 10,
  22: 8,
  23: 8,
  24: 11,
  25: 13,
  26: 22,
  27: 12,
  28: 32,
  29: 7,
  30: 16,
  33: 19
}

/** 批量生成的无来源商机项目按 id 轮换的客户（均取自已审批存量客户） */
const GENERATED_CUSTOMER_POOL = [3, 9, 10, 13, 20, 26, 30, 31]

/**
 * 演示用「已流标」样本：旧双字段 result=3 是「待定」（推导为已投标），推不出流标，故按 id 显式指定
 * 47 选型：批量生成的已投标项目，不被标书审核/合同/费用/往来款等模块引用
 */
const SEED_FAILED_BIDDINGS = { 47: '有效投标人不足三家，本次招标流标' }

// 扩充招投标项目样本：关联扩充客户/商机，状态字段沿用现有枚举。
for (let i = 0; i < 20; i++) {
  const base = mockBiddings[i % mockBiddings.length]
  mockBiddings.push({
    ...base,
    id: 300 + i,
    customerId: GENERATED_CUSTOMER_POOL[i % GENERATED_CUSTOMER_POOL.length],
    opportunityId: null,
    createType: '独立新建',
    name: [
      '园区运维服务采购项目',
      '港口设备智能化改造项目',
      '人才服务平台建设项目',
      '新能源运营支持项目'
    ][i % 4],
    createTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 12:00:00`,
    updateTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 12:00:00`,
    // 投标结果按「未出结果 / 未出结果 / 已中标」轮换，经 stage/result 交给下方 deriveSeedResult 推导，
    // 使中标金额补齐、开标结果条目、立项审批样本等按正常顺序生效
    stage: [1, 2, 3][i % 3],
    result: [null, null, 1][i % 3]
  })
}

mockBiddings.forEach((b) => {
  // 种子投标结果：只用于铺开标结果条目，项目上不落存储（读取时由 openResults 派生）
  let seedResultStatus = deriveSeedResult(b.stage, b.result)
  if (SEED_FAILED_BIDDINGS[b.id]) {
    seedResultStatus = '已流标'
    b.resultRemark = SEED_FAILED_BIDDINGS[b.id]
  }
  // 中标必须有中标金额：批量生成的已中标项目（37/41/45）继承模板时没带金额，按预算的 96% 补齐
  if (seedResultStatus === '已中标' && b.winAmount == null && b.budget != null) {
    b.winAmount = Math.round(b.budget * 0.96 * 100) / 100
  }
  b.merged = b.stage === 6
  // 废标/流标原因沿用原结果说明；未中标的原因由归因承载，不落失败原因（与登记开标结果同口径）
  b.failReason = ['已废标', '已流标'].includes(seedResultStatus) ? b.resultRemark || '' : ''
  // 所属客户：只存 customerId，名称与行业线读取时按客户档案反查（客户可改名/改行业线）。
  // 有来源商机且未在 SEED_BIDDING_CUSTOMERS 指定的，留空由 backfillBiddingCustomers 从商机带出
  b.customerId =
    b.customerId ??
    SEED_BIDDING_CUSTOMERS[b.id] ??
    (b.opportunityId == null
      ? GENERATED_CUSTOMER_POOL[b.id % GENERATED_CUSTOMER_POOL.length]
      : null)
  // 名称/行业线是派生值，存储里不留（防与档案现值并存两份真相）
  delete b.customerName
  delete b.industryLine
  delete b.customerCategory
  // 剥离已废弃的项目描述字段（截图无此字段，全链路移除）
  delete b.description
  // 基础信息新增字段默认值
  b.announcementId = b.announcementId ?? null
  b.projectType = b.projectType ?? '其他'
  // region 演示数据：从招标单位名称推导地区（供未中标→线索按地域自动分配命中）；
  // 招标单位名不含关键词的按 id 轮换同一组地区，避免近七成项目所属地区空白。
  // 所属地区存省市数组，存量文本在此解析，对不上省市数据的清空
  b.region = parseRegionPath(
    b.region ||
      deriveRegionFromBidUnit(b.bidUnit) ||
      BID_UNIT_REGION_RULES[b.id % BID_UNIT_REGION_RULES.length].region
  )
  // 公告发布时间：演示数据取投标截止前 20 天（公告在前、截止在后，与上传招标文件时的录入口径一致）
  b.announceTime = b.announceTime ?? deriveAnnounceDate(b.bidDeadline)
  // 市场负责人改按人员编号存 marketOwners，存量姓名串在下方演示数据补齐时统一回填
  // 交付负责人：存量项目未指定，留空
  b.deliveryOwnerId = b.deliveryOwnerId ?? null
  b.deliveryOwnerName = b.deliveryOwnerName ?? ''
  b.contractId = b.contractId ?? null
  // 投标单位（我方签约主体）：演示数据按 id 轮换。
  // 刻意不 import contractSubject 取名——本项目在 mock 的 ESM 求值顺序上翻过车
  // （见 crm-mock-reverse-import-tdz：新增 import 边会反转求值顺序），
  // 故这里写与合同主体档案一致的名称字面量。数组内 5 个名称均取自档案中 status=1 的启用项，
  // 保证详情页展示的值在编辑表单的下拉候选里能回显命中
  b.bidderUnit =
    b.bidderUnit ??
    BIDDER_UNIT_SAMPLES[(b.id - 1 + BIDDER_UNIT_SAMPLES.length) % BIDDER_UNIT_SAMPLES.length]
  // 标的金额：招标标的合同额，演示数据取项目预算的 1.05 倍（标的额通常略高于我方内部预算）
  b.targetAmount =
    b.targetAmount ?? (b.budget != null ? Math.round(b.budget * 1.05 * 100) / 100 : null)
  // 关联招标信息：手填文本字段，演示数据按项目名与公告日期拼一句公告摘要
  b.announcementInfo =
    b.announcementInfo ||
    (b.announceTime ? `${b.announceTime} 发布招标公告：${b.name}，详见招标文件` : '')
  // 项目附件：演示数据每个项目给 1 份投标报名表
  b.attachments =
    Array.isArray(b.attachments) && b.attachments.length
      ? b.attachments
      : [{ name: `${b.name}-投标报名表.pdf`, size: 150 }]
  // 标的性质：历史种子无此字段，默认「新标」——续标是要关联原合同作为凭据的少数形态，
  // 不给凭据的一律算新标（只认系统内合同的口径），故默认值取新标而非留空
  const seedOriginalContractId = SEED_RENEWAL_BIDDINGS[b.id]
  b.bidType = b.bidType ?? (seedOriginalContractId ? '续标' : '新标')
  b.originalContractId = b.originalContractId ?? seedOriginalContractId ?? null
  // 原合同名称与到期日快照：本模块不能 import contract.ts（contract.ts 已 import 本模块，
  // 反向加边会形成循环、撞 mockBiddings 的 TDZ 使整个 mock 注册失效），
  // 故这里只置空位，由 contract.ts 在自身种子就绪后调 backfillBiddingOriginalContracts 回填
  b.originalContractName = b.originalContractName ?? null
  b.originalContractExpiryDate = b.originalContractExpiryDate ?? null
  // 实际中标金额：仅已中标项目有值。演示数据刻意与公示中标金额拉开差异——
  // 部分项目签约时按核减后金额落定（取 97%），部分尚未落定（留 null），
  // 使「公示金额 = 实际金额」「不一致」「未落定」三种形态都有样本
  if (b.actualWinAmount === undefined) {
    b.actualWinAmount =
      seedResultStatus === '已中标' && b.winAmount != null && b.id % 3 !== 2
        ? b.id % 3 === 0
          ? Math.round(b.winAmount * 0.97 * 100) / 100
          : b.winAmount
        : null
  }
  // 创建方式：历史种子都是走立项流程建的，默认「常规创建」
  b.createMode = b.createMode ?? CREATE_MODE_NORMAL
  // 项目状态（立项审批）：存量项目均已立项，视为审批通过；演示样本回到草稿。
  // 在途态先置「待提交」，由文件末尾的申请单种子推进到真实状态；立项未通过的项目不可能已有投标结果
  if (SEED_INIT_PENDING[b.id]) {
    seedResultStatus = ''
    b.approvalStatus = '待提交'
  } else {
    b.approvalStatus = b.approvalStatus ?? '审批通过'
  }
  // 项目作废：独立布尔，与立项审批状态、投标结果互不覆盖。
  // 演示作废项目选型均为未出结果的项目（避开被合同、线索溯源引用的项目），不铺结果条目
  b.voided = VOID_BIDDING_IDS.includes(b.id)
  if (b.voided) seedResultStatus = ''
  // 已有投标结果的项目补齐开标结果模块明细种子
  const seedResult = seedResultStatus
    ? {
        id: nextOpenResultId++,
        biddingId: b.id,
        winSection: '',
        winRank: b.winRank ?? null,
        // 项目周期：以开标日为项目起点；未中标项目结束期压在近 30 天内，便于演示「结束天数」生成门槛
        projectStartTime: b.openTime ? String(b.openTime).slice(0, 10) : null,
        projectEndTime: b.openTime
          ? seedResultStatus === '未中标'
            ? '2026-08-25'
            : `2027-${String((b.id % 12) + 1).padStart(2, '0')}-15`
          : null,
        ourQuote: b.budget != null ? Math.round(b.budget * 0.95 * 100) / 100 : null,
        score: b.score ?? null,
        winnerUnit: seedResultStatus === '已中标' ? '我方' : '其他单位',
        winAmount: b.winAmount ?? null,
        actualWinAmount: b.actualWinAmount ?? null,
        resultStatus: seedResultStatus,
        failReason: b.failReason || '',
        // 公示链接与公示附件各自独立选填、且都支持多条：按 id 取模铺开四种形态
        // （多链接+多附件 / 仅多附件 / 仅单链接 / 单链接+单附件），
        // 使详情页「同时展示」「只展示一侧」「单条」「多条」的渲染形态都有演示样本
        publishLinks:
          b.id % 4 === 1
            ? []
            : b.id % 4 === 0
              ? [
                  `https://ggzy.example.gov.cn/notice/${b.id}`,
                  `https://ggzy.example.gov.cn/notice/${b.id}/candidate`
                ]
              : [`https://ggzy.example.gov.cn/notice/${b.id}`],
        publishAttachments:
          b.id % 4 === 2
            ? []
            : b.id % 4 === 0 || b.id % 4 === 1
              ? [
                  { name: '开标结果公示.pdf', size: 486 },
                  { name: '中标候选人公示.pdf', size: 312 }
                ]
              : [{ name: '开标结果公示.pdf', size: 486 }],
        // 开标一览表中标/未中标必填：这两类种子一律带一份，否则存量结果一编辑就被必填拦住；
        // 流标/废标选填，按 id 奇偶留空/带值，覆盖「选填未传」与「选填已传」两种展示
        openSummaryAttachments:
          seedResultStatus === '已中标' || seedResultStatus === '未中标' || b.id % 2 === 0
            ? [{ name: '开标一览表.xlsx', size: 58 }]
            : [],
        // 附件选填可多个：按 id 取模铺开「无 / 单个 / 多个」三种展示
        resultAttachments:
          b.id % 3 === 0
            ? []
            : b.id % 3 === 1
              ? [{ name: '开标记录.pdf', size: 236 }]
              : [
                  { name: '开标记录.pdf', size: 236 },
                  { name: '评标报告.pdf', size: 642 }
                ],
        recordTime: b.updateTime || b.createTime || null,
        creatorName: b.ownerName || '超级管理员',
        updateTime: b.updateTime || b.createTime || null,
        remark: b.resultRemark || ''
      }
    : null
  // openResults 是唯一存储；openResult 指向主结果条目，供只认单条结果的读取方（提醒/线索/工作台）沿用
  b.openResults = seedResult ? [seedResult] : []
  b.openResult = seedResult
  // 剥离已废弃字段。招标单位已由所属客户取代，种子字面量只留作上方推导地区的演示素材
  delete b.bidUnit
  delete b.stage
  delete b.result
  delete b.bondAmount
  delete b.agentFee
  delete b.bidRequirement
  delete b.scoreRule
})

// 投标负责人 ID 按姓名对齐真实用户档案：种子里 ownerId 与 ownerName 是两条独立写法
// （批量生成器用 `(index % 5) + 1` 配一张固定姓名数组），不对齐会让负责人工号列显示他人工号
alignPersonIdsByName(mockBiddings, [['ownerId', 'ownerName']])

// 多标段演示：首个已中标项目再挂一条未中标标段。追加的是非中标条目，
// 项目聚合状态（任一中标即已中标）与中标金额（中标条目求和）都不变，无需重算
{
  const multi = mockBiddings.find(
    (b) => b.openResults.length === 1 && b.openResults[0].resultStatus === '已中标'
  )
  if (multi) {
    const first = multi.openResults[0]
    first.winSection = '标段一'
    multi.openResults.push({
      ...first,
      id: nextOpenResultId++,
      winSection: '标段二',
      winRank: '第3名',
      score: null,
      winnerUnit: '其他单位',
      winAmount: null,
      actualWinAmount: null,
      resultStatus: '未中标',
      failReason: '',
      publishLinks: [...first.publishLinks],
      publishAttachments: [...first.publishAttachments],
      openSummaryAttachments: [...first.openSummaryAttachments],
      resultAttachments: [...first.resultAttachments],
      remark: '标段二报价偏高'
    })
  }
}

// 演示数据：交付负责人按用户档案 id 轮换（姓名由 id 反查，保证 id/姓名同指一人），
// 市场负责人按人员编号存，未填的按同一轮换表补编号（姓名由 id 反查）
const DEMO_DELIVERY_OWNER_IDS = [4, 5, 6, 7, 8, 9]
const DEMO_MARKET_OWNER_IDS = [10, 11, 12, 13, 14]
// 扩充招投标项目样本：关联扩充客户/商机，状态字段沿用现有枚举。
for (let i = 0; i < 20; i++) {
  const bidding = mockBiddings.find((item) => item.id === 300 + i)
  if (!bidding) continue
  bidding.code = `BID-EXP-${String(i + 1).padStart(3, '0')}`
  // 状态已在生成处经 stage/result 推导，此处不再覆盖 status（事后覆盖会绕过金额补齐与结果条目生成）
}

/**
 * 演示克隆样本：在种子项目之后按组追加，id 从当前最大 id + 1 起连续分配（320–389，共 70 条）。
 * 数量与模板沿用旧版铺数结果，顺序、数量、模板都不可改动，否则 id 会错位、下游引用漂移：
 * - templateId：克隆模板（客户、负责人、来源商机、截止/开标时间等字段照抄模板）
 * - count：本组追加条数
 * - result：投标结果；非空时给每条克隆铺一条已生效的开标结果条目
 * - voided：是否作废；initPending：立项审批待提交
 * - docReview：标书审核轮次形态，供下方补齐审核轮次（inFlight=在途、passed=已通过）
 */
// start：组内首条的序号偏移，决定创建时间（2026-10-(序号%20+1)），沿用旧版口径
const DEMO_CLONE_GROUPS = [
  { templateId: 38, count: 1, start: 11, result: '', initPending: true },
  { templateId: 9, count: 4, start: 8, result: '' },
  { templateId: 5, count: 2, start: 10, result: '' },
  { templateId: 1, count: 14, start: 0, result: '', docReview: 'inFlight' },
  { templateId: 1, count: 14, start: 0, result: '', docReview: 'passed' },
  { templateId: 6, count: 8, start: 4, result: '未中标' },
  { templateId: 47, count: 11, start: 1, result: '已流标' },
  { templateId: 19, count: 10, start: 2, result: '已废标' },
  { templateId: 1, count: 6, start: 6, result: '', voided: true }
]

/** 标书审核轮次形态 → 克隆项目 id（只在下方补齐审核轮次时读，不落项目存储） */
const DEMO_DOC_REVIEW_CLONE_IDS = { inFlight: [], passed: [] }

/**
 * 为结果类克隆铺一条已生效的开标结果条目：照抄模板同结果的条目（格式与种子一致），
 * 归属改为克隆项目本身；中标补中标金额，流标/废标补原因
 */
function buildCloneOpenResult(clone, template, result) {
  const src = (template.openResults || []).find((r) => r.resultStatus === result) || {}
  const isWin = result === '已中标'
  const budgetWin = clone.budget != null ? Math.round(clone.budget * 0.96 * 100) / 100 : null
  const winAmount = isWin ? (src.winAmount ?? budgetWin) : (src.winAmount ?? null)
  const defaultReason = result === '已流标' ? '有效投标人不足三家，本次招标流标' : '招标方宣布废标'
  const failReason = ['已流标', '已废标'].includes(result) ? src.failReason || defaultReason : ''
  return {
    ...src,
    id: nextOpenResultId++,
    biddingId: clone.id,
    winSection: '',
    winnerUnit: isWin ? '我方' : src.winnerUnit || '其他单位',
    winAmount,
    resultStatus: result,
    failReason,
    publishLinks: [...(src.publishLinks || [])],
    publishAttachments: [...(src.publishAttachments || [])],
    openSummaryAttachments: [...(src.openSummaryAttachments || [])],
    resultAttachments: [...(src.resultAttachments || [])],
    recordTime: clone.createTime,
    creatorName: clone.ownerName || '超级管理员',
    updateTime: clone.createTime
  }
}

{
  let nextId = Math.max(...mockBiddings.map((bidding) => bidding.id)) + 1
  for (const group of DEMO_CLONE_GROUPS) {
    const template = mockBiddings.find((b) => b.id === group.templateId) || mockBiddings[0]
    for (let n = 0; n < group.count; n++) {
      const id = nextId++
      const seq = group.start + n
      const createTime = `2026-10-${String((seq % 20) + 1).padStart(2, '0')} 13:00:00`
      const clone = {
        ...template,
        id,
        code: '',
        // 名称只带中性后缀，不再把状态词写进名称（状态以项目状态、投标结果两列为准）
        name: `${template.name}（演示样本${id}）`,
        merged: false,
        voided: Boolean(group.voided),
        approvalStatus: group.initPending ? '待提交' : '审批通过',
        attachments: (template.attachments || []).map((file) => ({ ...file })),
        createTime,
        updateTime: createTime
      }
      clone.openResults = group.result ? [buildCloneOpenResult(clone, template, group.result)] : []
      clone.openResult = clone.openResults[0] || null
      if (group.result === '已中标') clone.winAmount = clone.openResult.winAmount
      clone.failReason = clone.openResult?.failReason || ''
      if (group.docReview) DEMO_DOC_REVIEW_CLONE_IDS[group.docReview].push(id)
      mockBiddings.push(clone)
    }
  }
}

{
  let nextReviewId = Math.max(0, ...mockDocReviews.map((review) => Number(review.id) || 0)) + 1
  // 给两组克隆补标书审核轮次：inFlight 组补在途轮次、passed 组补已通过轮次，各补满 10 条
  const reviewTemplates = {
    inFlight: mockDocReviews.find((review) => ['待审核', '审核中'].includes(review.reviewStatus)),
    passed: mockDocReviews.find((review) => review.reviewStatus === '已通过')
  }
  const matchesShape = (review, shape) =>
    shape === 'inFlight'
      ? ['待审核', '审核中'].includes(review.reviewStatus)
      : review.reviewStatus === '已通过'
  for (const shape of ['inFlight', 'passed']) {
    const ids = DEMO_DOC_REVIEW_CLONE_IDS[shape]
    const biddingRows = mockBiddings.filter((bidding) => ids.includes(bidding.id))
    let existing = biddingRows.filter((bidding) =>
      mockDocReviews.some(
        (review) => Number(review.biddingId) === Number(bidding.id) && matchesShape(review, shape)
      )
    ).length
    while (existing < 10) {
      const bidding = biddingRows.find(
        (item) =>
          !mockDocReviews.some(
            (review) => Number(review.biddingId) === Number(item.id) && matchesShape(review, shape)
          )
      )
      if (!bidding) break
      const template = reviewTemplates[shape]
      if (!template) break
      const seedDate = bidding.createTime.slice(0, 10)
      const docName = `${bidding.name}投标文件`
      const makingOwner = template.applicant || '超级管理员'
      const makingFileName = `${docName}V1.pdf`
      // 补齐的审核记录必须挂着制作记录：审核详情的「标书信息」块按 makingId 反查，
      // makingId 为空会整块渲染为空。制作记录 id 取当前最大值加 1，避免和运行时新建的撞号
      const makingId = Math.max(0, ...mockMakings.map((making) => Number(making.id) || 0)) + 1
      mockMakings.push({
        id: makingId,
        biddingId: bidding.id,
        biddingName: bidding.name,
        docName,
        version: 1,
        // 审核记录模板上没有 sections / collaborators，这里按申请人补齐，避免标书信息块的章节负责人、协同人为空
        sections: [
          { name: '商务标', owner: makingOwner },
          { name: '技术标', owner: makingOwner }
        ],
        collaborators: [makingOwner],
        startDate: seedDate,
        planDate: seedDate,
        actualDate: seedDate,
        fileName: makingFileName,
        // 制作记录的附件是投标文件本身，与 fileName 保持一致（审核意见书附件只属于审核记录）
        attachments: [{ name: makingFileName, size: 4096 }],
        owner: makingOwner,
        creatorName: makingOwner,
        remark: '',
        createTime: `${seedDate} 13:00:00`,
        updateTime: `${seedDate} 13:00:00`
      })
      // 已处理节点的处理时间平移到提交日之后（提交时间固定 13:00:00），避免出现处理早于提交
      const reviewFlow = (template.reviewFlow || []).map((node, nodeIndex) => ({
        ...node,
        handledAt: node.handledAt
          ? `${seedDate} ${String(Math.min(14 + nodeIndex, 23)).padStart(2, '0')}:00:00`
          : node.handledAt
      }))
      // 更新时间不能早于最后一个处理节点：取最后一个已处理节点的处理时间，没有则回落到提交时间
      const handledTimes = reviewFlow.map((node) => node.handledAt).filter((time) => time)
      const lastHandledAt = handledTimes.length
        ? handledTimes[handledTimes.length - 1]
        : `${seedDate} 13:00:00`
      mockDocReviews.push({
        ...template,
        id: nextReviewId++,
        biddingId: bidding.id,
        biddingName: bidding.name,
        makingId,
        docName,
        reviewVersion: 1,
        // 补齐的是首轮审核：模板可能来自重审轮次，重审次数与计划/实际日期要重置，和制作记录、提交时间对齐
        reReviewCount: 0,
        planDate: seedDate,
        // 实际日期只属于已出结论的审核：审核中/待审核没有实际完成日期（种子口径为 null）
        actualDate: shape === 'passed' ? seedDate : null,
        reviewFlow,
        // 模板备注描述的是模板自身的状态（如「待制作完成后提交审核」），带出会与补齐数据矛盾
        remark: '',
        // 补齐的是 V1 轮次：附件名里的版本号跟着对齐，其余字段原样复制
        attachments: (template.attachments || []).map((attachment) => ({
          ...attachment,
          name: String(attachment.name).replace(/V\d+(?=\.[^.]+$)/, 'V1')
        })),
        submitTime: `${seedDate} 13:00:00`,
        createTime: `${seedDate} 13:00:00`,
        updateTime: lastHandledAt
      })
      existing++
    }
  }
}

// 种子审核轮次补申请人编号（种子只写了姓名）：撤回、我发起的只按编号认人，撤回还要过项目数据范围。
// 在途轮次申请人改为项目投标负责人（编号与姓名成对）；已结束轮次只在姓名唯一时补编号，重名或无档案保持 null
mockDocReviews.forEach((review) => {
  if (review.applicantId != null) return
  const inFlight = review.reviewStatus === '待审核' || review.reviewStatus === '审核中'
  const owner = mockBiddings.find((b) => b.id === Number(review.biddingId))
  const ownerName = owner?.ownerId != null ? getUserNameByIdMock(owner.ownerId) : ''
  if (inFlight && ownerName) {
    review.applicant = ownerName
    review.applicantId = Number(owner.ownerId)
  } else {
    review.applicantId = uniqueUserIdByName(review.applicant)
  }
})

mockBiddings.forEach((b, i) => {
  if (b.deliveryOwnerId == null) {
    const id = DEMO_DELIVERY_OWNER_IDS[i % DEMO_DELIVERY_OWNER_IDS.length]
    const name = getUserNameByIdMock(id)
    if (name) {
      b.deliveryOwnerId = id
      b.deliveryOwnerName = name
    }
  }
  // 存量只存姓名串的：仅姓名在档案中唯一时回填编号，重名或查无此人保留原文；旧姓名串不再落存储
  b.marketOwners = dedupeMarketOwnerRefs(getMarketOwnerRefs(b, marketOwnerLookup()))
  delete b.marketOwner
  if (!b.marketOwners.length) {
    const id = DEMO_MARKET_OWNER_IDS[i % DEMO_MARKET_OWNER_IDS.length]
    const name = getUserNameByIdMock(id)
    if (name) b.marketOwners = [{ id, name }]
  }
})

// 业务编号补齐（ZB-年月-流水-校验位）
stampBizCode(mockBiddings, 'bidding')

registerReminderCustomerResolver(
  ['biddingOpen', 'biddingChallenge', 'biddingReviewImprovement', 'bidDocMaking', 'bidDocReview'],
  (reminder) => {
    const bidding = mockBiddings.find((item) => item.id === Number(reminder.sourceId))
    return bidding?.customerId != null ? getCustomerNameByIdMock(bidding.customerId) : ''
  }
)

/**
 * 回填招投标项目的所属客户：种子未指定时从来源商机的客户带出
 * 由 opportunity.ts 在 mockOpportunities 就绪后调用——本模块被它 import，模块体先执行，
 * 顶层反查商机会撞上 mockOpportunities 的 TDZ（ReferenceError）。
 * @param resolve 按商机主键取其客户 id，取不到返回 null
 */
export function backfillBiddingCustomers(resolve) {
  mockBiddings.forEach((b) => {
    if (b.opportunityId == null) return
    // 转化项目的客户以来源商机为唯一事实源，修正历史种子中客户快照与商机不一致的问题。
    b.customerId = resolve(b.opportunityId) ?? b.customerId ?? null
  })
  backfillClueSourceRefCodes(4, (id) => mockBiddings.find((b) => b.id === id))
}

/**
 * 所属客户派生字段：名称与行业线均按 customerId 实时反查客户档案
 * 不落快照——客户名称、行业线都是客户档案的可编辑字段，落快照会在改名/改行业线后静默过期
 */
function deriveCustomerFields(b) {
  return {
    customerName: getCustomerNameByIdMock(b.customerId),
    customerGrade: getCustomerGradeByIdMock(b.customerId),
    industryLine: getCustomerIndustryLineByIdMock(b.customerId)
  }
}

/**
 * 所属地区选填；有值则须为省市数组且省市合法（与线索区域同口径），防旁路请求写入自由文本
 * @param region 所属地区
 */
function assertRegionValid(region) {
  // 控件清空可能回传空串，与 null / [] 同视为未填
  if (region == null || region === '' || (Array.isArray(region) && region.length === 0)) return
  const tip = '所属地区格式不正确，应为「省/市」或「省」'
  if (!Array.isArray(region)) throw new Error(tip)
  const reason = regionPathError(region.map(String))
  if (reason) throw new Error(`${tip}：${reason}`)
}

/** 所属客户允许留空（草稿）；有值则必须是档案中存在的客户，防旁路请求写入悬空 id */
function assertCustomerSelectable(customerId) {
  if (customerId == null || customerId === '') return
  if (!getCustomerNameByIdMock(customerId)) throw new Error('所选客户不存在，请重新选择所属客户')
}

// 种子最大 id 为快捷创建样本的 57
let nextBiddingId = 58

// 招标文件数据（docType：招标公告/招标文件/补充文件/答疑文件）
const mockDocuments = [
  {
    id: 1,
    biddingId: 1,
    docType: '招标文件',
    fileName: '国网江苏智能巡检招标文件.pdf',
    fileSize: 2048,
    description: '正式招标文件',
    uploadTime: '2026-06-16 10:00:00'
  },
  {
    id: 2,
    biddingId: 1,
    docType: '招标公告',
    fileName: '国网江苏智能巡检招标公告.pdf',
    fileSize: 512,
    description: '公开招标公告',
    uploadTime: '2026-06-15 14:00:00'
  },
  {
    id: 3,
    biddingId: 1,
    docType: '补充文件',
    fileName: '国网江苏智能巡检补充文件.pdf',
    fileSize: 768,
    description: '资质要求补充说明',
    uploadTime: '2026-06-20 11:00:00'
  },
  {
    id: 4,
    biddingId: 1,
    docType: '答疑文件',
    fileName: '国网江苏智能巡检答疑纪要.pdf',
    fileSize: 640,
    description: '投标人问题答疑汇总',
    uploadTime: '2026-06-24 16:00:00'
  },
  {
    id: 5,
    biddingId: 5,
    docType: '招标文件',
    fileName: '省人民医院智慧病房招标文件.pdf',
    fileSize: 2560,
    description: '正式招标文件',
    uploadTime: '2026-06-21 10:00:00'
  },
  {
    id: 6,
    biddingId: 5,
    docType: '招标公告',
    fileName: '省人民医院智慧病房招标公告.pdf',
    fileSize: 480,
    description: '公开招标公告',
    uploadTime: '2026-06-20 09:00:00'
  },
  {
    id: 7,
    biddingId: 11,
    docType: '招标文件',
    fileName: '江苏调度自动化升级招标文件.pdf',
    fileSize: 3072,
    description: '正式招标文件',
    uploadTime: '2026-06-29 10:00:00'
  },
  {
    id: 8,
    biddingId: 11,
    docType: '答疑文件',
    fileName: '江苏调度自动化升级答疑.pdf',
    fileSize: 560,
    description: '技术参数澄清',
    uploadTime: '2026-07-04 15:00:00'
  },
  {
    id: 9,
    biddingId: 12,
    docType: '招标文件',
    fileName: '大唐淮南安全管控招标文件.pdf',
    fileSize: 2200,
    description: '正式招标文件',
    uploadTime: '2026-06-23 10:00:00'
  },
  {
    id: 10,
    biddingId: 12,
    docType: '补充文件',
    fileName: '大唐淮南安全管控补充文件.pdf',
    fileSize: 700,
    description: '评分办法调整说明',
    uploadTime: '2026-06-28 14:00:00'
  },
  {
    id: 11,
    biddingId: 21,
    docType: '招标公告',
    fileName: '中广核辐射监测招标公告.pdf',
    fileSize: 520,
    description: '公开招标公告',
    uploadTime: '2026-06-30 11:00:00'
  },
  {
    id: 12,
    biddingId: 21,
    docType: '招标文件',
    fileName: '中广核辐射监测招标文件.pdf',
    fileSize: 2800,
    description: '正式招标文件',
    uploadTime: '2026-07-01 10:00:00'
  },
  {
    id: 13,
    biddingId: 21,
    docType: '答疑文件',
    fileName: '中广核辐射监测答疑纪要.pdf',
    fileSize: 610,
    description: '核安全资质答疑',
    uploadTime: '2026-07-06 16:00:00'
  },
  {
    id: 14,
    biddingId: 25,
    docType: '招标文件',
    fileName: '江西营销稽查招标文件.pdf',
    fileSize: 1900,
    description: '正式招标文件',
    uploadTime: '2026-06-27 10:00:00'
  },
  {
    id: 15,
    biddingId: 25,
    docType: '补充文件',
    fileName: '江西营销稽查补充文件.pdf',
    fileSize: 540,
    description: '数据接口要求补充',
    uploadTime: '2026-06-30 14:00:00'
  },
  {
    id: 16,
    biddingId: 2,
    docType: '招标公告',
    fileName: '中石化华东智慧管网招标公告.pdf',
    fileSize: 496,
    description: '公开招标公告',
    uploadTime: '2026-06-26 09:30:00'
  },
  {
    id: 17,
    biddingId: 2,
    docType: '招标文件',
    fileName: '中石化华东智慧管网招标文件.pdf',
    fileSize: 3320,
    description: '正式招标文件',
    uploadTime: '2026-06-27 10:00:00'
  },
  {
    id: 18,
    biddingId: 4,
    docType: '招标文件',
    fileName: '南京地铁5号线综合监控招标文件.pdf',
    fileSize: 4200,
    description: '正式招标文件，含技术规格书',
    uploadTime: '2026-06-02 10:00:00'
  },
  {
    id: 19,
    biddingId: 4,
    docType: '答疑文件',
    fileName: '南京地铁5号线综合监控答疑纪要.pdf',
    fileSize: 720,
    description: '弱电集成资质答疑',
    uploadTime: '2026-06-30 15:00:00'
  },
  {
    id: 20,
    biddingId: 3,
    docType: '招标文件',
    fileName: '苏州园区智慧安防招标文件.pdf',
    fileSize: 1860,
    description: '正式招标文件',
    uploadTime: '2026-05-21 10:00:00'
  },
  {
    id: 21,
    biddingId: 8,
    docType: '招标文件',
    fileName: '扬州港智慧港口调度招标文件.pdf',
    fileSize: 2680,
    description: '正式招标文件',
    uploadTime: '2026-04-26 10:00:00'
  },
  {
    id: 22,
    biddingId: 8,
    docType: '补充文件',
    fileName: '扬州港智慧港口调度补充文件.pdf',
    fileSize: 640,
    description: '港口自动化业绩要求补充',
    uploadTime: '2026-05-02 14:00:00'
  },
  {
    id: 23,
    biddingId: 9,
    docType: '招标公告',
    fileName: '国能江苏智能燃料管控招标公告.pdf',
    fileSize: 520,
    description: '公开招标公告',
    uploadTime: '2026-07-06 09:00:00'
  },
  {
    id: 24,
    biddingId: 13,
    docType: '招标文件',
    fileName: '国网安徽配电网自动化招标文件.pdf',
    fileSize: 3080,
    description: '正式招标文件',
    uploadTime: '2026-06-06 10:00:00'
  },
  {
    id: 25,
    biddingId: 15,
    docType: '招标文件',
    fileName: '国网山东新能源功率预测招标文件.pdf',
    fileSize: 2240,
    description: '正式招标文件',
    uploadTime: '2026-05-19 10:00:00'
  },
  {
    id: 26,
    biddingId: 27,
    docType: '招标文件',
    fileName: '三峡能源陆上风电集控招标文件.pdf',
    fileSize: 3560,
    description: '正式招标文件',
    uploadTime: '2026-05-13 10:00:00'
  },
  {
    id: 27,
    biddingId: 27,
    docType: '答疑文件',
    fileName: '三峡能源陆上风电集控答疑纪要.pdf',
    fileSize: 680,
    description: '集控中心建设业绩答疑',
    uploadTime: '2026-05-30 16:00:00'
  }
]

// 为其余尚无文件的项目批量补充招标文件，确保多数项目选中后均有数据
const docCoveredIds = [...new Set(mockDocuments.map((d) => d.biddingId))]
const docTypesPool = ['招标公告', '招标文件', '补充文件', '答疑文件']
let docSeq = 28
mockBiddings
  .filter((b) => !b.merged && !docCoveredIds.includes(b.id))
  .slice(0, 30)
  .forEach((b, index) => {
    const typeCount = (index % 2) + 2 // 每个项目补 2~3 份文件
    for (let i = 0; i < typeCount; i++) {
      mockDocuments.push({
        id: docSeq,
        biddingId: b.id,
        docType: docTypesPool[i % docTypesPool.length],
        fileName: `${b.name}${docTypesPool[i % docTypesPool.length]}.pdf`,
        fileSize: 600 + ((docSeq * 137) % 3200),
        description: `${docTypesPool[i % docTypesPool.length]}（系统补充）`,
        uploadTime: `2026-07-${String((docSeq % 27) + 1).padStart(2, '0')} 10:00:00`
      })
      docSeq++
    }
  })

// 种子文件补齐上传人与时间快照：时间取所属项目现值，上传人取项目投标负责人。
// 放在全部种子 push 之后，保证批量补充的文件也覆盖到
mockDocuments.forEach((d) => {
  const b = mockBiddings.find((x) => x.id === d.biddingId)
  d.uploader = d.uploader || b?.ownerName || '超级管理员'
  d.bidDeadline = d.bidDeadline ?? (b?.bidDeadline || null)
  // 开标时间不进文件快照（只在项目基本信息里维护），清掉种子字面量里可能带的值
  delete d.openTime
  d.announceTime = d.announceTime ?? (b?.announceTime || null)
})

let nextDocumentId = docSeq

// 标书材料已迁出至独立知识库模块（src/mock/biddingMaterial.ts）

// 竞对信息数据
const mockCompetitors = [
  {
    id: 1,
    biddingId: 3,
    company: '某科技股份有限公司',
    quote: 268,
    score: 88,
    rank: 2,
    isWin: false,
    remark: '报价偏高'
  },
  {
    id: 2,
    biddingId: 6,
    company: '中测新图智能测绘有限公司',
    quote: 355,
    score: 89,
    rank: 1,
    isWin: true,
    remark: '技术分领先'
  },
  {
    id: 3,
    biddingId: 6,
    company: '江苏地信空间技术公司',
    quote: 362,
    score: 85,
    rank: 2,
    isWin: false,
    remark: '商务响应完整'
  },
  {
    id: 4,
    biddingId: 8,
    company: '招商局港口科技公司',
    quote: 758,
    score: 90,
    rank: 2,
    isWin: false,
    remark: '价格略高于我方'
  },
  {
    id: 5,
    biddingId: 8,
    company: '上海振华重工电气公司',
    quote: 771,
    score: 86,
    rank: 3,
    isWin: false,
    remark: '技术方案偏保守'
  },
  {
    id: 6,
    biddingId: 3,
    company: '江苏安防科技集团',
    quote: 259,
    score: 92,
    // 项目 #3 为我方中标：原种子把这家竞对记成「第 1 名、中标」，与项目结果自相矛盾。
    // 同项目另一家竞对 #1 已是第 2 名，故本条记第 3 名
    rank: 3,
    isWin: false,
    remark: '报价最低但技术分落后'
  },
  {
    id: 7,
    biddingId: 15,
    company: '山东电工电气研究院',
    quote: 705,
    score: 88,
    rank: 2,
    isWin: false,
    remark: '技术分接近，商务略逊'
  },
  {
    id: 8,
    biddingId: 15,
    company: '北京华电天仁电力控制公司',
    quote: 715,
    score: 84,
    rank: 3,
    isWin: false,
    remark: '报价偏高'
  },
  {
    id: 9,
    biddingId: 16,
    company: '长江勘测规划设计研究院',
    quote: 872,
    score: 89.5,
    rank: 1,
    isWin: true,
    remark: '本地化服务优势明显'
  },
  {
    id: 10,
    biddingId: 16,
    company: '南瑞集团水利水电分公司',
    quote: 885,
    score: 87,
    rank: 3,
    isWin: false,
    remark: '技术响应完整'
  },
  {
    id: 11,
    biddingId: 18,
    company: '深圳科陆电子科技公司',
    quote: 398,
    score: 90,
    rank: 1,
    isWin: true,
    remark: '价格与技术均占优'
  },
  {
    id: 12,
    biddingId: 18,
    company: '威胜信息技术股份公司',
    quote: 405,
    score: 85,
    rank: 2,
    isWin: false,
    remark: '技术方案良好'
  },
  {
    id: 13,
    biddingId: 18,
    company: '宁波三星医疗电气公司',
    quote: 412,
    score: 82,
    rank: 3,
    isWin: false,
    remark: '交付周期偏长'
  },
  {
    id: 14,
    biddingId: 27,
    company: '金风科技软件公司',
    quote: 1258,
    score: 93,
    rank: 2,
    isWin: false,
    remark: '我方中标，其排名第二'
  },
  {
    id: 15,
    biddingId: 27,
    company: '远景能源智能技术公司',
    quote: 1272,
    score: 90,
    rank: 3,
    isWin: false,
    remark: '技术方案先进但报价高'
  },
  {
    id: 16,
    biddingId: 29,
    company: '珠海许继电气公司',
    quote: 552,
    score: 88,
    rank: 1,
    isWin: true,
    remark: '价格优势明显'
  },
  {
    id: 17,
    biddingId: 29,
    company: '思源电气电能质量公司',
    quote: 565,
    score: 86,
    rank: 2,
    isWin: false,
    remark: '技术响应完整'
  },
  {
    id: 18,
    biddingId: 28,
    company: '阳光电源智慧能源公司',
    quote: 462,
    score: 89,
    rank: 2,
    isWin: false,
    remark: '我方中标，其排名第二'
  }
]

// 演示数据补全：已开标出结果（已中标/未中标）却无竞对记录的项目，各补 2 家竞对。
// 名次与是否中标按我方结果配对：我方中标 → 竞对排 2、3 名均未中标；
// 我方未中标 → 首家竞对第 1 名中标、次家第 3 名（我方隐含第 2）。报价围绕标的金额浮动
const COMPETITOR_POOL = [
  '神州数码信息服务股份有限公司',
  '东软集团股份有限公司',
  '中软国际科技服务有限公司',
  '浪潮软件股份有限公司',
  '科大讯飞股份有限公司',
  '用友网络科技股份有限公司'
]
{
  let seedCompetitorId = 1000
  mockBiddings.forEach((b) => {
    const result = getBiddingResult(b)
    if (!['已中标', '未中标'].includes(result)) return
    if (mockCompetitors.some((c) => c.biddingId === b.id)) return
    const won = result === '已中标'
    const base = Number(b.targetAmount ?? b.budget) || 300
    ;[0, 1].forEach((n) => {
      const firstWins = !won && n === 0
      mockCompetitors.push({
        id: seedCompetitorId++,
        biddingId: b.id,
        company: COMPETITOR_POOL[(b.id + n) % COMPETITOR_POOL.length],
        quote: Math.round(base * (firstWins ? 0.96 : 1.03 + n * 0.04) * 100) / 100,
        score: firstWins ? 91 : 86 - n * 3,
        rank: firstWins ? 1 : n + 2,
        isWin: firstWins,
        remark: firstWins ? '综合得分第一' : n ? '商务分偏低' : '报价偏高'
      })
    })
  })
}
// 旧竞对种子缺少创建元数据时，以所属项目的创建信息补全，避免页面出现空列。
mockCompetitors.forEach((competitor) => {
  const bidding = mockBiddings.find((item) => item.id === competitor.biddingId)
  competitor.creatorName ||= bidding?.ownerName || SUPER_ADMIN_NAME
  competitor.createTime ||= bidding?.createTime || nowDateTime()
})
// 自增起点取现有最大 id 之后：补全种子占用了 1000 起的号段
let nextCompetitorId = Math.max(0, ...mockCompetitors.map((c) => c.id)) + 1

// ==================== 招投标项目 Mock 函数 ====================

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 招投标项目列表（排除已合并） */
export function getBiddingListMock(params = {}) {
  const {
    code,
    name,
    customerName,
    bidderUnit,
    ownerId,
    deliveryOwnerId,
    marketOwnerId,
    voided,
    bidResult,
    approvalStatus,
    createType,
    createMode,
    bidType,
    bidDeadlineStart,
    bidDeadlineEnd,
    page = 1,
    pageSize = 20
  } = params || {}
  // 作废分区：voided=true 只看已作废，缺省只看未作废（由列表页「已作废」Tab 单独承载）
  const wantVoided = voided === true || String(voided) === 'true'
  let list = mockBiddings.filter(
    (b) => !b.merged && currentUserCanAccessData(b.ownerId) && Boolean(b.voided) === wantVoided
  )
  if (code) list = list.filter((b) => matchBizCode(b.code, code))
  if (name) list = list.filter((b) => b.name.includes(name))
  // 按客户现名匹配：名称不落存储，故过滤时同样实时反查（与列表展示同口径）
  if (customerName) {
    list = list.filter((b) => getCustomerNameByIdMock(b.customerId).includes(customerName))
  }
  if (bidderUnit) list = list.filter((b) => (b.bidderUnit || '').includes(bidderUnit))
  // 三类负责人均按所选人员的人员档案编号精确匹配（D1），不按姓名包含匹配；缺编号的历史记录不命中，非法编号按未选处理
  const wantedOwner = parsePersonIdParam(ownerId)
  if (wantedOwner != null) list = list.filter((b) => samePersonId(b.ownerId, wantedOwner))
  const wantedDelivery = parsePersonIdParam(deliveryOwnerId)
  if (wantedDelivery != null) {
    list = list.filter((b) => getDeliveryOwnerIds(b).some((id) => samePersonId(id, wantedDelivery)))
  }
  // 市场负责人取读取口径的条目（与列表列、导出同源），只比条目上的编号
  const wantedMarket = parsePersonIdParam(marketOwnerId)
  if (wantedMarket != null) {
    const lookup = marketOwnerLookup()
    list = list.filter((b) =>
      getMarketOwnerRefs(b, lookup).some((ref) => samePersonId(ref.id, wantedMarket))
    )
  }
  if (bidResult) list = list.filter((b) => getBiddingResult(b) === bidResult)
  // 项目状态（立项审批）精确匹配；存量无字段的记录已在 normalize 兜底为「审批通过」
  if (approvalStatus) list = list.filter((b) => b.approvalStatus === approvalStatus)
  if (createType) list = list.filter((b) => b.createType === createType)
  if (createMode) list = list.filter((b) => b.createMode === createMode)
  // 标的性质按存储值精确匹配（新标/续标）；历史记录已在 normalize 阶段兜底为「新标」，无空值
  if (bidType) list = list.filter((b) => b.bidType === bidType)
  // 投标截止时间区间过滤（按日期前缀比较，忽略时分秒）；设了任一端即排除截止时间为空的项目
  if (bidDeadlineStart || bidDeadlineEnd) list = list.filter((b) => !!b.bidDeadline)
  if (bidDeadlineStart) list = list.filter((b) => b.bidDeadline.slice(0, 10) >= bidDeadlineStart)
  if (bidDeadlineEnd) list = list.filter((b) => b.bidDeadline.slice(0, 10) <= bidDeadlineEnd)
  const paged = paginate(list, page, pageSize)
  // 负责人工号只对当页记录派生，避免整表反查
  paged.list = paged.list.map(withBiddingOwnerCode)
  return paged
}

/** 覆盖审计读取全量种子并派生关联名称，不触发列表过滤或分页副作用。 */
export function getBiddingRowsForMockAudit() {
  return mockBiddings.map(withBiddingOwnerCode)
}

/**
 * 种子对齐专用：返回全部未合并招投标，带派生的投标结果。
 * 仅供 mock 模块内部种子对齐使用，禁止用于页面接口 / mock handler：
 * 不做数据范围过滤，也不派生客户名称和负责人工号。
 *
 * 不派生客户字段、不按当前用户数据范围过滤、不分页。opportunity.ts 在模块求值阶段
 * 调用它做商机对齐。全量单测曾在此处报 mockCustomers TDZ（实测）；推测原因是 Vite SSR
 * 把 import 改写成异步加载，模块间让出微任务，导致微任务早于 customer 模块求值
 * （推断，未验证）。不管原因是什么，这里不碰 mockCustomers 就能规避。
 */
export function getBiddingRowsForSeedAlign() {
  // bidResult 只读 openResults，不碰客户模块
  return mockBiddings
    .filter((b) => !b.merged)
    .map((b) => ({ ...b, bidResult: getBiddingResult(b) }))
}

/**
 * 合同快照解析器：由 contract.ts 在自身种子就绪后注册
 *
 * 为什么走注册而不是 import：contract.ts 已经 import 本模块（取招投标名称/编号），
 * 本模块反向 import 会形成循环、反转 ESM 求值顺序并撞 mockBiddings 的 TDZ，
 * 整个 mock 注册会静默跑不起来（历史事故，见 crm-mock-reverse-import-tdz）。
 *
 * 入参合同 id，返回 { name, code, expiryDate, status } 或 null（合同不存在）。
 * 三处共用：种子回填、读取时派生原合同编号、写入时校验并取快照。
 */
let contractSnapshotResolver = null

/** 注册合同快照解析器（由 contract.ts 在种子就绪后调用） */
export function registerContractSnapshotResolver(resolver) {
  contractSnapshotResolver = resolver
}

/**
 * 中标合同反查解析器：由 contract.ts 在自身种子就绪后注册
 *
 * 与 contractSnapshotResolver 方向相反——那个按合同 id 取快照（续标看原合同），
 * 本解析器按**招投标项目 id** 反查「签合同时选了本项目」的那份收入合同
 * （权威关系存在合同侧的 contract.biddingId，招投标侧不落任何存储）。
 *
 * 同样走注册而非 import：本模块反向 import contract.ts 会形成循环、
 * 反转 ESM 求值顺序并撞 mockBiddings 的 TDZ（见 registerContractSnapshotResolver 注释）。
 *
 * 入参项目 id，返回该项目关联的全部收入合同 [{ id, name, code, status }]（一个项目可关联多份，
 * 未作废在前、同组 id 升序；首份为项目首份合同），无合同返回空数组。
 */
let winContractResolver = null

/** 注册中标合同反查解析器（由 contract.ts 在种子就绪后调用） */
export function registerWinContractResolver(resolver) {
  winContractResolver = resolver
}

/**
 * 回填续标项目的原合同名称与到期日快照
 *
 * 种子阶段本模块拿不到合同数据（不能 import），故由 contract.ts 就绪后推过来。
 * 只回填种子里已声明 originalContractId 的记录，不改动其余项目。
 */
export function backfillBiddingOriginalContracts() {
  if (!contractSnapshotResolver) return
  mockBiddings.forEach((b) => {
    if (b.originalContractId == null) return
    const snap = contractSnapshotResolver(b.originalContractId)
    if (!snap) return
    b.originalContractName = snap.name || null
    b.originalContractExpiryDate = snap.expiryDate || null
  })
}

/**
 * 给招投标项目补投标负责人工号与原合同编号
 *
 * 读取时派生而非落种子快照：工号/合同编号都由 (前缀,id,createTime) 纯函数派生且生成后
 * 不可改，反查恒等于现值；而二次负责人分配会改 ownerId，落快照会在改派后静默过期。
 * 返回浅拷贝，不把派生字段写回 mockBiddings 种子。
 *
 * 注意与 originalContractName / originalContractExpiryDate 的区别：那两个是**落快照**的
 * （合同名可编辑、到期日会被续签改写，反查会让「立项当时的事实」被事后改写），只有
 * 编号走反查。
 */
function withBiddingOwnerCode(b) {
  if (!b) return b
  const snap =
    b.originalContractId != null && contractSnapshotResolver
      ? contractSnapshotResolver(b.originalContractId)
      : null
  return {
    ...b,
    // 所属客户名称/行业线：置于 ...b 之后，编辑表单回传的旧值落进存储也会被现值覆盖
    ...deriveCustomerFields(b),
    // 市场负责人：条目按编号取档案现名，展示串同名附工号
    ...deriveMarketOwner(b),
    bidResult: getBiddingResult(b),
    ownerCode: getUserCodeByIdMock(b.ownerId),
    // 投标负责人部门：同工号一样按 ownerId 实时反查，改派负责人/部门改名都即时跟随
    ownerDeptName: getUserDepartmentMock(b.ownerId)?.name || '',
    originalContractCode: snap?.code || '',
    // 立项日 = 立项审批通过时间（3.5.8.7-6）；未通过为空。存量项目没有申请单、视为建档即立项，取 createTime
    initApprovedTime: isInitApproved(b) ? getInitApprovedTimeMock(b.id) || b.createTime || '' : '',
    // ★ deriveWinContract 必须保持在 ...b 之后：三键是只读派生值、不该落存储，但编辑表单
    // 提交时会把它们以 undefined 带进 patch（hiddenCodes 只屏渲染不屏 model），而
    // updateBiddingMock 无白名单、未知键直接落库。靠此处后置覆盖兜住；一旦挪到 ...b 之前，
    // 存储里的 undefined 会反过来赢，详情/导出静默显 '-'，且 mock 挂 @ts-nocheck 查不出
    ...deriveWinContract(b)
  }
}

/** 市场负责人认人的人员档案查询：同名判定范围为全部人员档案（含停用人员） */
function marketOwnerLookup() {
  return {
    nameOf: getUserNameByIdMock,
    codeOf: getUserCodeByIdMock,
    uniqueIdOf: uniqueUserIdByName
  }
}

/**
 * 读取时派生市场负责人：条目按编号取档案现名；展示串按填写顺序以顿号分隔，
 * 同名人员写成「姓名（工号）」，无编号的历史项照原文。列表列、导出、筛选与操作日志共用
 * @param b 招投标项目（存储记录）
 */
function deriveMarketOwner(b) {
  const lookup = marketOwnerLookup()
  const refs = getMarketOwnerRefs(b, lookup)
  return {
    marketOwners: refs.map((ref) =>
      ref.id == null ? ref : { id: ref.id, name: lookup.nameOf(ref.id) || ref.name }
    ),
    marketOwner: formatMarketOwnerLabels(refs, lookup).join('、')
  }
}

/**
 * 整理请求里的市场负责人：有编号的按编号取档案姓名（查无报错，不采信回传姓名）；
 * 无编号的（旧请求只传姓名串，或历史原文）仅姓名在档案中唯一时回填编号，重名或查无此人保留原文
 * @param data 新建/编辑请求体
 * @returns 去重后按填写顺序的条目
 */
function resolveMarketOwnersInput(data) {
  const lookup = marketOwnerLookup()
  const refs = Array.isArray(data.marketOwners)
    ? data.marketOwners.map((ref) => ({
        id: ref?.id == null || ref.id === '' ? null : Number(ref.id),
        name: String(ref?.name ?? '').trim()
      }))
    : splitBiddingOwnerNames(typeof data.marketOwner === 'string' ? data.marketOwner : '').map(
        (name) => ({ id: null, name })
      )
  return dedupeMarketOwnerRefs(
    refs.map((ref) => {
      if (ref.id == null) return backfillMarketOwnerRefs([ref.name], lookup)[0]
      const name = getUserNameByIdMock(ref.id)
      if (!name) throw new Error('所选市场负责人不存在，请重新选择')
      return { id: ref.id, name }
    })
  )
}

/**
 * 反写中标合同：从签订收入合同时选定本项目的那份合同取名称与编号
 *
 * 只对投标结果为「已中标」的项目派生，其余项目三键均为空——合同名称/编号是中标后的业绩凭据，
 * 挂在未中标/未出结果项目上属数据矛盾，此处不替数据兜底（矛盾数据由种子侧修正）。
 *
 * 名称与编号都实时反查、不落快照：合同名称可编辑，落快照会在改名后静默过期；
 * 编号虽由纯函数派生恒等于现值，但与名称同源反查可少维护一条回填链路。
 */
function deriveWinContract(b) {
  const empty = {
    winContracts: [],
    winContractId: null,
    winContractName: null,
    winContractCode: ''
  }
  if (getBiddingResult(b) !== '已中标' || !winContractResolver) return empty
  const list = winContractResolver(b.id) || []
  if (!list.length) return empty
  // 一个项目可关联多份收入合同：winContracts 是完整列表；winContractId 保留项目首份合同供
  // 守卫/跳转兼容，名称与编号拼成「、」分隔串，列表/导出按单元格文本直接展示全部
  return {
    winContracts: list,
    winContractId: list[0].id,
    winContractName: list.map((c) => c.name).join('、') || null,
    winContractCode: list.map((c) => c.code).join('、')
  }
}

/**
 * 服务端最终防线：校验标的性质与原合同的搭配，并解析出要落库的快照字段
 *
 * 前端已按联动规则做必填/显隐，这里兜底旁路请求。返回要合并进记录的字段补丁。
 *
 * 口径（与前端 BiddingInfoEdit 同源）：
 * - 续标必须关联原合同（只认系统内合同：无可关联的系统内合同时一律按新标算，不开人工填写例外档）
 * - 原合同必须存在且非作废态——作废合同代表这笔业绩本身被否定，不能当续标凭据
 * - 选新标时清空四个原合同字段，防止「先选续标关联了合同、再改回新标」留下脏关联
 * - 断档时间窗只在前端软提示，服务端不拦（业务上确有跨年重新招标的情形）
 *
 * @param {object} data 提交的字段（新建为全量，编辑为补丁）
 * @param {object} current 编辑态的当前记录；新建传 null
 * @returns {object} 要合并进记录的补丁
 */
function resolveBidTypePatch(data, current) {
  // 编辑态未提交 bidType 时沿用当前值，避免局部补丁把已有性质判成新标
  const bidType = data.bidType ?? current?.bidType ?? '新标'
  if (bidType !== '续标') {
    // 新标：四个原合同字段一律清空（含编辑态由续标改回新标的情形）
    return {
      bidType: '新标',
      originalContractId: null,
      originalContractName: null,
      originalContractExpiryDate: null
    }
  }
  const originalContractId = data.originalContractId ?? current?.originalContractId ?? null
  if (originalContractId == null) {
    throw new Error('续标必须关联原合同：请选择到期后重新招标的那份在手合同')
  }
  const snap = contractSnapshotResolver ? contractSnapshotResolver(originalContractId) : null
  if (!snap) throw new Error('关联的原合同不存在，请重新选择')
  if (isVoidedStatus(snap.status)) {
    throw new Error(`原合同已${snap.status}，不能作为续标凭据；如确为续标，请重新选择有效的原合同`)
  }
  // 名称与到期日取写入当时的快照：合同后续改名/续签改期都不再影响本次立项的既成事实
  return {
    bidType: '续标',
    originalContractId: Number(originalContractId),
    originalContractName: snap.name || null,
    originalContractExpiryDate: snap.expiryDate || null
  }
}

// 历史版本单独留存用于基线，运行时上传已有显式日志，不能再次派生。
const migratedCostFiles = new Map()

/**
 * 历史商机测算文件按项目首次读取时复制一次，后续版本只写项目。
 * 不能在模块初始化时读取商机，避免 bidding/opportunity 循环依赖的暂时性死区。
 */
function ensureBiddingCostEstimations(bidding) {
  if (!Array.isArray(bidding.costEstimations)) {
    let legacyFiles = []
    if (bidding.opportunityId != null) {
      try {
        legacyFiles = getOpportunityCostEstimationsForBiddingMigrationMock(
          Number(bidding.opportunityId)
        )
      } catch (error) {
        if (error?.message !== '商机不存在') throw error
      }
    }
    bidding.costEstimations = legacyFiles.map((file) => ({ ...file }))
    migratedCostFiles.set(
      bidding.id,
      legacyFiles.map((file) => ({ ...file }))
    )
  }
  return bidding.costEstimations
}

/** 获取项目成本测算历史，独立新建项目初始为空 */
export function getBiddingCostEstimationsMock(id) {
  const bidding = mockBiddings.find((item) => item.id === Number(id))
  if (!bidding) throw new Error('招投标项目不存在')
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  ensureBiddingCostSeeds()
  return ensureBiddingCostEstimations(bidding).map((file) => ({ ...file }))
}

/** 上传项目成本测算；作废及立项审批在途均禁止写入 */
export function uploadBiddingCostEstimationMock(id, data) {
  const bidding = mockBiddings.find((item) => item.id === Number(id))
  if (!bidding) throw new Error('招投标项目不存在')
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  assertBiddingWritable(bidding.id)
  assertBiddingCostSubmittable(bidding.id)
  const fileName = String(data?.fileName || '').trim()
  if (!fileName) throw new Error('请上传成本测算文件')
  if (!/\.(xlsx?|pdf|docx?)$/i.test(fileName)) throw new Error('仅支持 Excel、PDF、Word 文件')
  const fileSize = Number(data?.fileSize)
  if (!Number.isFinite(fileSize) || fileSize < 0 || fileSize > 50 * 1024) {
    throw new Error(`文件「${fileName}」超过 50MB，已移除`)
  }
  const files = ensureBiddingCostEstimations(bidding)
  const version = files.reduce((max, file) => Math.max(max, Number(file.version) || 0), 0) + 1
  const file = {
    id: files.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1,
    version,
    fileName,
    fileSize,
    remark: String(data.remark || '').slice(0, 500),
    uploader: currentUser().name,
    uploadTime: nowDateTime()
  }
  files.unshift(file)
  submitBiddingCostApproval(bidding, file)
  bidding.updateTime = file.uploadTime
  recordAudit({
    entityType: 'biddingCost',
    entityId: bidding.id,
    entityName: bidding.name,
    action: version === 1 ? 'create' : 'update',
    summary: `${version === 1 ? '发起成本测算' : '重新测算'} V${version}：${file.fileName}`,
    data: file
  })
  return { ...file }
}

/**
 * D81 最小可见要置空的键：开标结果、合同关联、中标金额类（含 withBiddingOwnerCode 的派生键）。
 * 按黑名单覆盖而非白名单，基本信息表单所需字段照常保留；每次返回新对象，避免共享数组被改写。
 * review（开标复盘）故意保留：范围外处理人本就可查看开标复盘页签
 */
function handlerOnlyBlankFields() {
  return {
    // 开标结果
    result: null,
    bidResult: '',
    openResult: null,
    openResults: [],
    resultSubmitApplications: [],
    resultVoidStatus: '正常',
    resultVoidReason: '',
    resultRemark: '',
    failReason: '',
    winRank: null,
    score: null,
    lossClueGenerated: false,
    // 归因：已下线字段，源头无默认值，统一按 null 覆盖防旧记录残留外泄
    attribution: null,
    // 中标金额
    winAmount: null,
    actualWinAmount: null,
    // 合同关联
    contractId: null,
    winContracts: [],
    winContractId: null,
    winContractName: null,
    winContractCode: '',
    originalContractId: null,
    originalContractCode: '',
    originalContractName: null,
    originalContractExpiryDate: null,
    // 成本测算
    costEstimations: []
  }
}

/** 招投标项目详情 */
export function getBiddingDetailMock(id) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  // D81：范围外的质疑审核人 / 措施负责人只读最小可见：基本信息 + 标记，关联数据置空
  if (!currentUserCanAccessData(bidding.ownerId) && isBiddingHandler(id)) {
    return {
      ...withBiddingOwnerCode(bidding),
      ...handlerOnlyBlankFields(),
      handlerOnlyAccess: true
    }
  }
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  const d = withBiddingOwnerCode(bidding)
  // 开标结果作废状态按条目读取时派生：审批中的条目前端收起编辑、露出审批入口
  const openResults = (bidding.openResults || []).map((r) => {
    const rv = deriveVoidState('result', r.id)
    const submission = latestResultSubmission(r.id)
    return {
      ...r,
      voidStatus: rv.voidStatus,
      voidReason: rv.voidReason,
      resultSubmitStatus: submission?.status,
      resultSubmitReason: submission?.comment || '',
      resultSubmitSnapshot:
        submission && ['已驳回', '已撤回'].includes(submission.status)
          ? { ...submission.snapshot }
          : undefined
    }
  })
  // 项目级汇总：任一条目作废审批中即视为审批中（归因等项目级写入据此拦截）
  const voiding = openResults.find((r) => r.voidStatus === '作废审批中')
  return {
    ...d,
    costEstimations: getBiddingCostEstimationsMock(id),
    openResults,
    resultSubmitApplications: latestNewResultSubmission(bidding.id),
    resultVoidStatus: voiding ? '作废审批中' : '正常',
    resultVoidReason: voiding?.voidReason || ''
  }
}

/** 按 ID 反查招投标项目名称（供合同等关联模块回填冗余名，查不到返回 null，不抛错） */
export function getBiddingNameByIdMock(id) {
  if (id == null) return null
  const bidding = mockBiddings.find((b) => b.id === id)
  return bidding ? bidding.name : null
}

/**
 * 按 ID 反查招投标项目类型（读取时派生：须与项目一致，项目可改类型故不落快照）。
 * 原供已下线的往来付款使用，当前无调用方
 * 查不到返回空串（消费方当文本渲染）
 */
export function getBiddingProjectTypeByIdMock(id) {
  if (id == null) return ''
  const bidding = mockBiddings.find((b) => b.id === Number(id))
  return bidding ? bidding.projectType || '' : ''
}

/**
 * 按所属客户取招投标项目（供客户详情「关联招投标」Tab）
 * 已合并项目不单独成行（与列表口径一致）；已作废项目照常列出，由项目状态列显示「项目作废」。
 * 返回浅拷贝不写回种子。
 */
export function getBiddingsByCustomerMock(customerId) {
  return mockBiddings
    .filter((b) => !b.merged && b.customerId === customerId)
    .map(withBiddingOwnerCode)
}

/**
 * 按 ID 反查招投标项目业务编号（供合同/费用/评审/标书等关联模块配套展示项目编号）
 * 空值返回空串而非 null：这些消费方把它当列表列文本渲染，null 会显示成字面「null」
 */
export function getBiddingCodeByIdMock(id) {
  if (id == null) return ''
  const bidding = mockBiddings.find((b) => b.id === Number(id))
  return bidding ? bidding.code || '' : ''
}

/**
 * 快捷创建的最小开标结果明细：只确定「我方中标」这一事实，其余待用户补登。
 * 开标时间不在结果明细里，只存项目本身（基本信息里完善）
 * @param now 创建时间（作为录入/更新时间）
 */
function buildQuickOpenResult(biddingId, now) {
  return {
    id: nextOpenResultId++,
    biddingId,
    winSection: '',
    winRank: null,
    projectStartTime: null,
    projectEndTime: null,
    ourQuote: null,
    score: null,
    winnerUnit: '我方',
    winAmount: null,
    actualWinAmount: null,
    resultStatus: '已中标',
    failReason: '',
    publishLinks: [],
    publishAttachments: [],
    // 快捷创建不走登记，开标一览表留空；快捷创建的项目不校验开标一览表，编辑结果时可不传
    openSummaryAttachments: [],
    resultAttachments: [],
    recordTime: now,
    creatorName: currentUser().name,
    updateTime: now,
    remark: '快捷创建'
  }
}

/**
 * 商机转化立项前的校验（立项分配第 1 条，通用方案 C）：防重复立项、防越权代建
 * 商机须存在、已转招投标（stage=4）、已分配给当前人（超级管理员可代建）、尚未立项
 * @param opportunityId 来源商机 id
 * @returns 来源商机：立项时投标负责人取其立项分配结果
 */
function assertOpportunityConvertible(opportunityId) {
  let opp = null
  try {
    opp = getOpportunityDetailMock(Number(opportunityId))
  } catch {
    opp = null
  }
  if (!opp) throw new Error('来源商机不存在')
  if (opp.stage !== 4) throw new Error('来源商机未转招投标，不能立项')
  const existed = mockBiddings.some((b) => Number(b.opportunityId) === Number(opp.id) && !b.voided)
  if (opp.biddingAssignStatus === '已立项' || existed) {
    throw new Error('该商机已立项，不能重复创建招投标项目')
  }
  if (opp.biddingAssignStatus !== '已分配' || opp.biddingAssigneeId == null) {
    throw new Error('该商机尚未指定投标负责人，不能立项')
  }
  const me = currentUser()
  if (Number(opp.biddingAssigneeId) !== Number(me.id) && !isSuperAdmin()) {
    throw new Error('仅该商机的投标负责人可创建招投标项目')
  }
  return opp
}

/**
 * 操作日志「创建方式」：立项方式（商机转化/独立新建）与创建模式（常规/快捷）两个维度合成，
 * 运行时新增与审计基线共用，保证同一项目两处口径一致
 * @param b 招投标项目记录
 */
function biddingCreateMethodOf(b) {
  const fromOpp = b?.createType === '商机转化'
  if (b?.createMode === CREATE_MODE_QUICK) return fromOpp ? '商机转招投标·快捷创建' : '快捷创建'
  return fromOpp ? '商机转招投标' : '手工新增'
}

/** 新增招投标项目 */
export function addBiddingMock(rawData) {
  // submitMode：draft=保存草稿（项目状态待提交）/ submit=保存并提交立项审批 /
  // quick=快捷创建（跳过立项审批，创建即已中标）；缺省按草稿处理。
  // 只是动作指令不落库，必须拆掉（下方是逐键组装，但 opportunity 转化等旁路可能整体展开 data）
  const { submitMode, ...data } = rawData || {}
  const quick = submitMode === 'quick'
  if (!String(data.name ?? '').trim()) throw new Error('请填写项目名称')
  // 携带 opportunityId 表示由商机转化立项，否则为独立新建
  const fromOpportunity = data.opportunityId != null && data.opportunityId !== ''
  // 商机转化立项：先校验商机可立项（独立新建/快捷创建不带商机，不经此校验）
  const sourceOpp = fromOpportunity ? assertOpportunityConvertible(data.opportunityId) : null
  // 先校验标的性质：不通过直接抛，不占用 nextBiddingId
  const bidTypePatch = resolveBidTypePatch(data, null)
  // 提交模式先按提交口径校验必填，不通过不入库（不留下半成品草稿）
  assertCustomerSelectable(data.customerId)
  assertRegionValid(data.region)
  const deliveryOwners = resolveDeliveryOwners(data, getUserNameByIdMock)
  const marketOwners = resolveMarketOwnersInput(data)
  // 投标负责人按 id 取档案姓名，不采信回传姓名；商机转化立项写死为立项分配指定的人
  const owner = sourceOpp
    ? resolveAssignedOwner(sourceOpp, data.ownerId)
    : resolveOwner(data.ownerId, null)
  // 快捷创建虽跳过审批，但落库即为已中标的正式项目，必填口径与提交审批一致
  if (submitMode === 'submit' || quick) {
    validateInitSubmit({ ...data, ...bidTypePatch, approvalStatus: '待提交' })
  }
  // 字典页开启唯一性的字段：提交时对已有项目查重，不通过不占用编号
  assertUniqueFields(BIDDING_FORM_LOC, data, mockBiddings)
  const biddingId = nextBiddingId++
  const createdAt = nowDateTime()
  const newBidding = {
    id: biddingId,
    code: nextBizCode('bidding', biddingId, createdAt),
    opportunityId: fromOpportunity ? Number(data.opportunityId) : null,
    name: data.name || '',
    customerId: data.customerId ?? null,
    // 投标单位为我方签约主体，与所属客户是相对两方，不可互相兜底
    bidderUnit: data.bidderUnit || '',
    createType: fromOpportunity ? '商机转化' : '独立新建',
    createMode: quick ? CREATE_MODE_QUICK : CREATE_MODE_NORMAL,
    // 标的性质与原合同快照：续标未挂合同/合同作废/合同不存在都在此抛出，不写半成品记录
    ...bidTypePatch,
    budget: data.budget ?? null,
    targetAmount: data.targetAmount ?? null,
    bidDeadline: data.bidDeadline || '',
    openTime: data.openTime || null,
    // 快捷创建的投标结果固定为已中标：由下方最小开标结果条目派生，忽略客户端传入的 bidResult
    // 项目状态：常规创建先落「待提交」，提交模式在入库后由立项审批模块推进为「已提交」；
    // 快捷创建不走立项审批，直接视为审批通过（否则 isInitApproved 为假会锁死结果登记）
    approvalStatus: quick ? '审批通过' : '待提交',
    voided: false,
    merged: false,
    winAmount: null,
    actualWinAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    // 快捷创建即已中标：落一份最小开标结果明细，守住「结果态必有 openResult」的种子口径
    // （否则开标结果 Tab 显示有结果却全空，且「登记结果」入口被隐藏），金额等由用户在详情补登
    openResults: quick ? [buildQuickOpenResult(biddingId, createdAt)] : [],
    openResult: null,
    announcementId: data.announcementId ?? null,
    projectType: data.projectType || '其他',
    region: Array.isArray(data.region) ? data.region.map(String) : [],
    announceTime: data.announceTime || null,
    marketOwners,
    failReason: '',
    contractId: data.contractId ?? null,
    announcementInfo: data.announcementInfo || '',
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    // 投标负责人：商机转化为立项分配指定的人；独立新建按 id 取档案姓名，未选时取当前登录人
    ...owner,
    // 交付负责人选填，未选留空（不兜底）
    ...deliveryOwners,
    createTime: createdAt,
    updateTime: createdAt
  }
  newBidding.openResult = newBidding.openResults[0] || null
  mockBiddings.unshift(newBidding)
  // 由商机转化立项：快捷创建视同立项完成，回写商机「已立项」并关闭立项待办；
  // 保存草稿只关联项目，商机保持「已分配」、待办不关；提交模式在下方发起审批后再回写「已立项」
  if (fromOpportunity && quick) {
    markBiddingCreatedMock(newBidding.opportunityId, newBidding.id, newBidding.name)
  } else if (fromOpportunity && submitMode !== 'submit') {
    linkBiddingDraftMock(newBidding.opportunityId, newBidding.id, newBidding.name)
  }
  // 快捷创建即中标：关联商机同步赢单（与开标结果登记中标同口径）
  if (fromOpportunity && quick) markOpportunityWonMock(newBidding.opportunityId)
  // 记录新增操作日志（创建方式按立项方式 + 创建模式两个维度写明）
  recordAudit({
    entityType: 'bidding',
    entityId: newBidding.id,
    entityName: newBidding.name,
    action: 'create',
    createMethod: biddingCreateMethodOf(newBidding),
    summary: quick
      ? `新增招投标项目「${newBidding.name}」，创建即已中标`
      : `新增招投标项目「${newBidding.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值（所属客户名称不落存储，现做派生带上）
    data: biddingAuditView(newBidding)
  })
  // 提交模式：入库后发起立项审批（就地把 approvalStatus 推进为已提交并记提交日志），再回写来源商机「已立项」
  if (submitMode === 'submit') {
    submitInitApproval(newBidding)
    markSourceOpportunityInitiated(newBidding)
  }
  return newBidding
}

/**
 * 提交立项审批后回写来源商机：置「已立项」、关闭立项待办。
 * 驳回后重新提交时商机已是已立项，markBiddingCreatedMock 内部幂等跳过
 * @param bidding 招投标项目记录
 */
function markSourceOpportunityInitiated(bidding) {
  if (bidding?.createType !== '商机转化' || bidding.opportunityId == null) return
  markBiddingCreatedMock(bidding.opportunityId, bidding.id, bidding.name)
}

/**
 * 提交（或驳回后重新提交）招投标立项审批
 * @param id 招投标项目 id
 */
export function submitBiddingInitApprovalMock(id) {
  const bidding = mockBiddings.find((b) => b.id === Number(id))
  if (!bidding) throw new Error('招投标项目不存在')
  assertBiddingEditable(bidding.id)
  const result = submitInitApproval(bidding)
  // 草稿提交立项审批：来源商机此时才置「已立项」并关闭立项待办
  markSourceOpportunityInitiated(bidding)
  return result
}

/**
 * 编辑接口不接受的系统字段（通用方案 D）：只能由各自的专门动作写入
 * - 立项审批：approvalStatus（立项审批模块）
 * - 开标结果：openResult/中标金额/排名/得分/结果备注/失败原因（登记开标结果）
 * - 未中标线索去重标记：lossClueGenerated（开标结果生效时）；attribution 为已下线的归因字段，保留剔除防旧客户端写入
 * - 来源与创建方式、作废标记、合并标记、时间戳：创建/作废/恢复时由系统写入
 * - 读取时派生的编号、工号、部门、中标合同、原合同编号、立项日、作废状态：不落存储
 */
const SYSTEM_PATCH_KEYS = [
  'bidResult',
  'id',
  'code',
  'approvalStatus',
  'submitMode',
  'openResult',
  'openResults',
  'winAmount',
  'actualWinAmount',
  'winRank',
  'score',
  'resultRemark',
  'failReason',
  'attribution',
  'lossClueGenerated',
  'review',
  'opportunityId',
  'costEstimations',
  'createType',
  'createMode',
  'voided',
  'merged',
  'createTime',
  'updateTime',
  'ownerCode',
  'ownerDeptName',
  'customerName',
  'industryLine',
  'originalContractCode',
  'initApprovedTime',
  'winContracts',
  'winContractId',
  'winContractName',
  'winContractCode',
  'resultVoidStatus',
  'resultVoidReason'
]

/**
 * 投标负责人：以 id 为准按档案取姓名（与交付负责人同口径，不采信回传姓名）
 * 新指定的人须存在且已启用；未变更的沿用原负责人（人员后来停用不影响历史项目编辑保存）
 * @param id 提交的负责人 id
 * @param current 编辑态的当前记录；新建传 null
 */
function resolveOwner(id, current) {
  if (id === null || id === undefined || id === '') {
    if (current) return { ownerId: current.ownerId, ownerName: current.ownerName }
    // 新建未选负责人：取当前登录人；档案里没有当前人时回落超级管理员，保证 id 与姓名成对
    const me = currentUser()
    return me.id != null
      ? { ownerId: me.id, ownerName: me.name }
      : { ownerId: SUPER_ADMIN_ID, ownerName: SUPER_ADMIN_NAME }
  }
  if (current && Number(id) === Number(current.ownerId)) {
    return { ownerId: current.ownerId, ownerName: getUserNameByIdMock(id) || current.ownerName }
  }
  return { ownerId: Number(id), ownerName: assertActiveUser(id, '投标负责人') }
}

/**
 * 商机转化立项的投标负责人：写死为立项分配指定的人（超级管理员代建也落到被分配人名下）
 * 表单里负责人已锁定，提交的人与分配结果不一致只可能是表单打开后商机被改派，提示刷新
 * @param opp 来源商机
 * @param submittedId 提交的负责人 id
 */
function resolveAssignedOwner(opp, submittedId) {
  const ownerId = Number(opp.biddingAssigneeId)
  const submitted = submittedId !== null && submittedId !== undefined && submittedId !== ''
  if (submitted && Number(submittedId) !== ownerId) {
    throw new Error('该商机的投标负责人已在立项分配中改派，请刷新后重新创建')
  }
  // 被分配人后来停用时不能把项目落给他（落下后无人跟进），引导到立项分配改派
  let ownerName
  try {
    ownerName = assertActiveUser(ownerId, '投标负责人')
  } catch {
    throw new Error('立项分配指定的投标负责人已停用或不存在，请先到立项分配改派')
  }
  return { ownerId, ownerName }
}

/**
 * 编辑白名单（通用方案 D）：只收基本信息编排里启用的字段（含管理员新增的自定义字段），
 * 交付负责人多选数组随 deliveryOwnerId 节点、市场负责人条目随 marketOwner 节点一起放行；
 * 作废走专用接口，不经编辑白名单
 * @param data 编辑请求体
 */
function pickBiddingEditableKeys(data) {
  const allowed = getPlacementDataKeys(BIDDING_FORM_LOC)
  const patch = {}
  Object.keys(data || {}).forEach((k) => {
    const pass =
      allowed.has(k) ||
      (k === 'deliveryOwnerIds' && allowed.has('deliveryOwnerId')) ||
      (k === 'marketOwners' && allowed.has('marketOwner'))
    if (pass) patch[k] = data[k]
  })
  return patch
}

/**
 * 整理编辑补丁：剔除系统字段，负责人/交付负责人/所属客户按档案校验与取名（通用方案 D）
 * @param data 编辑请求体
 * @param current 当前记录
 * @param trusted 系统内部回写（上传/作废招标文件带动的时间同步）：不受编排白名单约束，
 *   否则管理员停用这两个只在上传时维护的节点后，时间会静默写不进项目
 */
function sanitizeBiddingPatch(data, current, trusted = false) {
  // 表单之外的键一律丢弃；编排内的系统/派生字段再按 SYSTEM_PATCH_KEYS 剔除
  const patch = trusted ? { ...(data || {}) } : pickBiddingEditableKeys(data)
  SYSTEM_PATCH_KEYS.forEach((k) => delete patch[k])
  // 商机转化的项目投标负责人随立项分配走（改派由 syncBiddingDraftOwnerMock 同步），编辑不可换人：
  // 前端下拉已锁定，提交值不一致只可能是过期表单或旁路请求，直接丢弃，结果仍以当前负责人为准
  if (current.createType === '商机转化') delete patch.ownerId
  // 投标负责人以 id 为准；只回传姓名不带 id 的请求忽略姓名
  if ('ownerId' in patch) Object.assign(patch, resolveOwner(patch.ownerId, current))
  else delete patch.ownerName
  // 交付负责人以 id 为准，姓名按 id 反查用户档案落库，不采信回传姓名
  if ('deliveryOwnerIds' in patch || 'deliveryOwnerId' in patch) {
    Object.assign(patch, resolveDeliveryOwners(patch, getUserNameByIdMock))
  } else {
    delete patch.deliveryOwnerName
  }
  // 市场负责人以人员编号为准，姓名按编号取档案；兼容旧请求只传姓名串。展示串是派生值，不落存储
  if ('marketOwners' in patch || 'marketOwner' in patch) {
    patch.marketOwners = resolveMarketOwnersInput(patch)
  }
  delete patch.marketOwner
  if ('customerId' in patch) {
    // 下拉清空回传 undefined/空串，统一落 null
    patch.customerId = patch.customerId || null
    // 已提交过立项审批的项目所属客户是必填项：草稿/已驳回之外的项目不许清空
    if (patch.customerId == null && !['待提交', '已驳回'].includes(current.approvalStatus)) {
      throw new Error('所属客户为必填项，不能清空')
    }
    assertCustomerSelectable(patch.customerId)
  }
  if ('region' in patch) {
    assertRegionValid(patch.region)
    patch.region = Array.isArray(patch.region) ? patch.region.map(String) : []
  }
  return patch
}

/**
 * 更新招投标项目（作废与立项审批在途时拒绝写入）
 * @param auditOptions 日志选项：系统内部回写（上传文件/文件作废带动的时间同步）传 { keepEmpty: false, trusted: true }，
 *   trusted 只在模块内部传递，路由层只透传请求体、不会带上它
 */
export function updateBiddingMock(id, data, auditOptions = {}) {
  const index = mockBiddings.findIndex((b) => b.id === id)
  if (index === -1) throw new Error('招投标项目不存在')
  const current = mockBiddings[index]
  assertCurrentUserCanAccessData(current.ownerId, '招投标项目')
  // 已作废项目归档只读：连状态本身也不许改，唯一出路是「恢复」（restoreBiddingMock）
  if (current.voided) throw new Error('项目已作废，不可编辑任何信息')
  // 立项审批在途（已提交/审批中）锁定项目信息：前端已隐藏编辑与调整状态入口，这里兜底旁路请求
  assertInitEditable(current)
  const patch = sanitizeBiddingPatch(data, current, auditOptions.trusted === true)
  // 不再按投标进度冻结字段：投标截止时间、标的性质、原合同任何状态下都可修改。
  // 本次触及标的性质或原合同时，重算快照并做服务端校验
  if ('bidType' in patch || 'originalContractId' in patch) {
    Object.assign(patch, resolveBidTypePatch(patch, current))
  }
  // 作废走专用接口 voidBiddingMock，编辑接口不接收作废与状态字段；所属客户名称实时派生。
  // 字典页开启唯一性的字段：按合并后的记录对已有项目查重（排除自身）
  assertUniqueFields(BIDDING_FORM_LOC, { ...current, ...patch }, mockBiddings, current.id)
  const before = biddingAuditView(current)
  mockBiddings[index] = { ...current, ...patch, updateTime: nowDateTime() }
  const after = biddingAuditView(mockBiddings[index])
  // 记录编辑操作日志（自动计算字段差异；用户保存无变化也留一条，内部回写无变化不记）
  recordUpdate('bidding', id, mockBiddings[index].name, before, after, auditOptions)
  return true
}

/**
 * 作废招投标项目：置 voided=true，立项审批状态与投标结果原样保留
 * POST /admin/crm/bidding/void/:id
 * - 已作废不可重复作废
 * - 立项审批已驳回不可作废（须修改后重新提交审批）
 * - 立项审批在途（已提交/审批中）不可作废
 * @param id 招投标项目 id
 */
export function voidBiddingMock(id) {
  const bidding = mockBiddings.find((b) => b.id === Number(id))
  if (!bidding) throw new Error('招投标项目不存在')
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  if (bidding.voided) throw new Error('项目已作废，无需重复作废')
  if (bidding.approvalStatus === '已驳回') throw new Error('立项审批已驳回的项目不可作废')
  assertInitEditable(bidding)
  const before = biddingAuditView(bidding)
  bidding.voided = true
  bidding.updateTime = nowDateTime()
  recordAudit({
    entityType: 'bidding',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'status',
    summary: '项目作废',
    before,
    after: biddingAuditView(bidding)
  })
  // 商机转化的草稿作废：来源商机解除关联，待立项页恢复「创建招投标项目」入口（已立项商机内部不动）
  if (bidding.createType === '商机转化' && bidding.opportunityId != null) {
    unlinkBiddingDraftMock(bidding.opportunityId, bidding.id)
  }
  return true
}

/** 恢复作废项目（voided 置回 false，立项审批状态与投标结果原样保留） */
export function restoreBiddingMock(id) {
  const index = mockBiddings.findIndex((b) => b.id === id)
  if (index === -1) throw new Error('招投标项目不存在')
  const bidding = mockBiddings[index]
  if (!bidding.voided) throw new Error('该项目非作废状态，无需恢复')
  // 商机转化项目：先回写来源商机（重新关联草稿），商机已立项或已另建未作废项目时在此拒绝，项目保持作废
  let relinkedAssigneeId = null
  if (bidding.createType === '商机转化' && bidding.opportunityId != null) {
    const hasOtherActive = mockBiddings.some(
      (b) =>
        b.id !== bidding.id &&
        !b.voided &&
        Number(b.opportunityId) === Number(bidding.opportunityId)
    )
    relinkedAssigneeId = relinkBiddingDraftMock(
      bidding.opportunityId,
      bidding.id,
      bidding.name,
      hasOtherActive
    )
  }
  const before = biddingAuditView(bidding)
  bidding.voided = false
  bidding.updateTime = nowDateTime()
  recordAudit({
    entityType: 'bidding',
    entityId: id,
    entityName: bidding.name,
    action: 'status',
    summary: `恢复作废项目，项目状态还原为「${bidding.approvalStatus || '审批通过'}」`,
    before,
    after: biddingAuditView(bidding)
  })
  // 作废期间商机可能被改派（无关联时改派不会同步草稿）：重新关联后按商机当前投标负责人补一次同步，
  // 须在 voided 置回后调用，否则同步函数按已作废跳过
  if (relinkedAssigneeId != null) {
    syncBiddingDraftOwnerMock(bidding.id, bidding.opportunityId, relinkedAssigneeId)
  }
  return true
}

/**
 * 供商机改派投标负责人时回写（恢复草稿重新关联后也补调一次）：商机关联的未作废草稿项目（待提交）投标负责人同步改为新负责人，
 * 姓名取人员档案；已提交审批或已作废的项目、负责人未变时不动。调用方已校验新负责人启用
 * @param biddingId 商机关联的招投标项目 id
 * @param opportunityId 来源商机 id（防关联错位改到别的商机的项目）
 * @param ownerId 新投标负责人档案编号
 */
export function syncBiddingDraftOwnerMock(biddingId, opportunityId, ownerId) {
  const bidding = mockBiddings.find((b) => b.id === Number(biddingId))
  if (!bidding || bidding.voided || bidding.approvalStatus !== '待提交') return false
  if (Number(bidding.opportunityId) !== Number(opportunityId)) return false
  if (Number(bidding.ownerId) === Number(ownerId)) return false
  const before = biddingAuditView(bidding)
  const fromName = bidding.ownerName || '-'
  bidding.ownerId = Number(ownerId)
  bidding.ownerName = getUserNameByIdMock(ownerId) || ''
  bidding.updateTime = nowDateTime()
  recordAudit({
    entityType: 'bidding',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'assign',
    summary: `随商机改派，投标负责人由 ${fromName} 改为 ${bidding.ownerName || '-'}`,
    before,
    after: biddingAuditView(bidding)
  })
  return true
}

// ==================== 招标文件 Mock 函数 ====================

/** 招标文件列表（返回浅拷贝并带上派生作废状态，不写回种子） */
export function getDocumentListMock(biddingId) {
  assertBiddingDataAccess(biddingId)
  return mockDocuments
    .filter((d) => d.biddingId === biddingId)
    .map((d) => ({ ...d, ...deriveVoidState('document', d.id) }))
}

/**
 * 按剩余有效文件回退项目时间：取未作废文件中最新上传（id 最大）那份的时间快照。
 * 已无有效文件时保持现值不动——清空截止时间会让项目丢失唯一的截止依据。
 * 走 updateBiddingMock 继承字段级日志
 */
function latestValidDoc(biddingId) {
  return mockDocuments
    .filter(
      (d) => d.biddingId === biddingId && deriveVoidState('document', d.id).voidStatus !== '已作废'
    )
    .sort((a, b) => b.id - a.id)[0]
}

/**
 * 调用方只在「被作废的正是当前最新有效文件」时调用：
 * 动的是更早的文件时项目值本就不取自它，回退反而会覆盖掉不是来自该文件的现值
 */
function syncBiddingTimesFromDocuments(biddingId) {
  const latest = latestValidDoc(biddingId)
  if (!latest) return
  const bidding = mockBiddings.find((b) => b.id === biddingId)
  if (!bidding) return
  // 开标时间不随招标文件维护，文件作废也不回退
  const patch = {}
  ;['bidDeadline', 'announceTime'].forEach((k) => {
    const v = latest[k] ?? null
    if ((bidding[k] || null) !== v) patch[k] = k === 'bidDeadline' ? v || '' : v
  })
  if (Object.keys(patch).length) {
    updateBiddingMock(biddingId, patch, { keepEmpty: false, trusted: true })
  }
}

/**
 * 作废对象配置：定位记录、所属项目、描述快照、审计实体、通过后的业务动作
 * 本模块持有数据的四类在此登记；复盘、费用在各自模块登记（见 biddingVoid.store 注册表）
 */
const LOCAL_VOID_TARGETS = {
  document: {
    find: (id) => mockDocuments.find((d) => d.id === id),
    biddingIdOf: (r) => r.biddingId,
    labelOf: (r) => `${r.docType}「${r.fileName}」`,
    auditType: 'biddingDocument',
    notFound: '招标文件不存在',
    // 通过前判是否为最新有效文件：通过后它就不再有效，判晚了恒为 false
    beforeApprove: (r) => ({ wasLatest: latestValidDoc(r.biddingId)?.id === r.id }),
    onApproved: (r, ctx) => {
      if (ctx.wasLatest) syncBiddingTimesFromDocuments(r.biddingId)
    }
  },
  // 标书管理（标书制作记录）：有在途审核轮次的不可作废（D44），口径与卡片置灰同源
  making: {
    find: (id) => mockMakings.find((m) => m.id === id),
    biddingIdOf: (r) => r.biddingId,
    labelOf: (r) => `标书「${r.docName} V${r.version ?? 1}」`,
    auditType: 'bidDocMaking',
    notFound: '标书制作记录不存在',
    // 申请与审批两处都拦：申请后提交审核的情形在审批时同样要拦下
    guard: (r) => {
      const blocked = voidBlockReasonOf(r.id)
      if (blocked) throw new Error(blocked)
    }
  },
  // 开标结果一项目可多条，targetId 为结果条目 id
  result: {
    find: (id) => findOpenResultItem(id),
    biddingIdOf: (r) => r.biddingId,
    labelOf: (r) => openResultLabel(r),
    auditType: 'biddingResult',
    notFound: '开标结果不存在',
    // 申请与审批两处都拦：申请后才签的合同同样不能让结果作废
    // 口径与「编辑结果」改判拦截同源：作废的是项目唯一的中标条目且已签有效收入合同时拦截
    guard: (r) => {
      const bidding = mockBiddings.find((b) => b.id === r.biddingId)
      if (
        mockBiddingResultSubmissions.some(
          (a) => Number(a.resultId) === Number(r.id) && a.status === '审批中'
        )
      ) {
        throw new Error('开标结果提交审批中，暂不可申请作废')
      }
      if (bidding && isLastWinItem(bidding, r.id) && hasLiveWinContract(bidding)) {
        throw new Error('已中标且已签订收入合同，开标结果不可作废，请先作废或终止对应合同')
      }
    },
    // 审批落状态前取作废前的投标结果与日志视图（落状态后该条即不再计入投标结果）
    beforeApprove: (r) => snapshotOpenResultBeforeVoid(r),
    // 作废条目会自记一条带字段明细的日志，审批结论并入该条（见 approveVoidMock）
    logsOnApprove: true,
    onApproved: (r, ctx, approval) => voidOpenResultItem(r, ctx, approval)
  },
  competitor: {
    find: (id) => mockCompetitors.find((c) => c.id === id),
    biddingIdOf: (r) => r.biddingId,
    labelOf: (r) => `竞对「${r.company}」`,
    auditType: 'biddingCompetitor',
    notFound: '竞对信息不存在'
  }
}
Object.entries(LOCAL_VOID_TARGETS).forEach(([type, cfg]) => registerVoidTarget(type, cfg))

/** 取作废对象配置与记录，校验存在性与项目可编辑 */
function resolveVoidTarget(targetType, targetId) {
  const cfg = getVoidTarget(targetType)
  if (!cfg) throw new Error('不支持的作废对象')
  const record = cfg.find(Number(targetId))
  if (!record) throw new Error(cfg.notFound)
  const biddingId = cfg.biddingIdOf(record)
  // 统一守卫（作废 + 立项审批在途）：申请与审批都先过这里，审批在途时直接拒绝，
  // 不会走到通过后的业务动作（如招标文件回退项目时间）里才报错留下半成品
  assertBiddingWritable(biddingId)
  return { cfg, record, biddingId }
}

/** 发起作废申请（需填原因，同一对象同时至多一条审批中） */
export function applyVoidMock(data) {
  const { targetType } = data || {}
  const targetId = Number(data?.targetId)
  const { cfg, record, biddingId } = resolveVoidTarget(targetType, targetId)
  const state = deriveVoidState(targetType, targetId).voidStatus
  if (state === '已作废') throw new Error('该记录已作废')
  if (state === '作废审批中') throw new Error('已有作废申请在审批中')
  cfg.guard?.(record)
  const reason = String(data?.reason || '').trim()
  if (!reason) throw new Error('请填写作废原因')
  if (reason.length > 500) throw new Error('作废原因不能超过 500 字')
  const label = cfg.labelOf(record)
  // 作废状态读取时派生，申请前后各取一次即日志的前后值
  const before = deriveVoidState(targetType, targetId)
  // 申请人取当前登录人，ID 与姓名成对（申请部门按 ID 取，同名人员不串部门）
  const me = currentUser()
  mockVoidApplies.push({
    id: allocVoidApplyId(),
    biddingId,
    targetType,
    targetId,
    targetLabel: label,
    reason,
    applicant: me.name,
    applicantId: me.id,
    applyTime: nowDateTime(),
    approver: VOID_APPROVER,
    // 节点审批人编号：原型固定超级管理员，审批时按此校验（通用方案 F）
    approverId: SUPER_ADMIN_ID,
    handler: '',
    // 处理人人员档案编号：「我已审批」只按它认人
    handlerId: null,
    status: '审批中',
    comment: '',
    handleTime: null
  })
  recordAudit({
    ...voidAuditTarget(cfg, record, biddingId),
    action: 'action',
    summary: `申请作废${label}，原因：${reason}（审批人：${VOID_APPROVER}）`,
    before,
    after: deriveVoidState(targetType, targetId)
  })
  return true
}

/**
 * 作废日志挂载点：默认按所属项目聚合（与各子模块埋点一致）；
 * 费用等按自身 id 记日志的实体由配置 auditIdOf/auditNameOf 覆盖
 */
function voidAuditTarget(cfg, record, biddingId) {
  return {
    entityType: cfg.auditType,
    entityId: cfg.auditIdOf ? cfg.auditIdOf(record) : biddingId,
    entityName: cfg.auditNameOf
      ? cfg.auditNameOf(record)
      : mockBiddings.find((b) => b.id === biddingId)?.name || ''
  }
}

/** 审批作废申请：通过后执行对象的作废动作；驳回后对象恢复正常，可再次申请 */
export function approveVoidMock(data) {
  const { targetType } = data || {}
  const targetId = Number(data?.targetId)
  const { cfg, record, biddingId } = resolveVoidTarget(targetType, targetId)
  const apply = mockVoidApplies.find(
    (a) => a.targetType === targetType && a.targetId === targetId && a.status === '审批中'
  )
  if (!apply) throw new Error('没有审批中的作废申请')
  const pass = data?.pass === true
  const comment = String(data?.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  // 校验当前人是本节点审批人，超级管理员可代审（处理人记「代 XX」）
  const handler = assertApprover({
    id: apply.approverId ?? SUPER_ADMIN_ID,
    name: apply.approver
  })
  if (pass) cfg.guard?.(record)
  const ctx = pass ? cfg.beforeApprove?.(record) || {} : {}
  const before = deriveVoidState(targetType, targetId)
  apply.status = pass ? '已通过' : '已驳回'
  apply.comment = comment
  apply.handler = handler
  // 处理人编号取登录人档案编号（超管代审即超管本人）
  apply.handlerId = currentUser().id
  apply.handleTime = nowDateTime()
  // 本次动作的结论就是作废，日志后值按动作结论写（与通过后的派生值一致）
  const after = pass
    ? { voidStatus: '已作废', voidReason: apply.reason }
    : deriveVoidState(targetType, targetId)
  const verdict = `作废审批「${apply.targetLabel}」：${pass ? '通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`
  // 通过后由 onApproved 自记日志的对象（开标结果：条目不再计入投标结果）把审批结论并进那一条，不再另记一条
  if (!(pass && cfg.logsOnApprove)) {
    recordAudit({
      ...voidAuditTarget(cfg, record, biddingId),
      action: 'action',
      operator: handler,
      summary: verdict,
      before,
      after
    })
  }
  if (pass) cfg.onApproved?.(record, ctx, { operator: handler, verdict, before, after })
  return true
}

/** 申请人撤回仍在审批中的作废申请，恢复被申请作废对象的正常状态。 */
export function withdrawVoidMock(targetType, targetId, _operatorId) {
  const apply = mockVoidApplies.find(
    (a) => a.targetType === targetType && a.targetId === Number(targetId) && a.status === '审批中'
  )
  if (!apply) throw new Error('没有审批中的作废申请')
  const me = currentUser()
  // me 已是 mock 侧登录人，不再比对 operatorId 形参：身份只认登录人，形参比对徒增被透传请求体编号的入口
  // 只按编号认人：申请缺申请人编号时一律拒绝，按姓名比较在重名时会让同名的另一个人撤回
  if (apply.applicantId == null || me.id == null || Number(apply.applicantId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const target = resolveVoidTarget(targetType, Number(targetId))
  const before = deriveVoidState(targetType, Number(targetId))
  apply.status = '已撤回'
  apply.handler = me.name
  apply.handlerId = me.id
  apply.comment = '申请人主动撤回审批申请'
  apply.handleTime = nowDateTime()
  const after = deriveVoidState(targetType, Number(targetId))
  recordAudit({
    ...voidAuditTarget(target.cfg, target.record, target.biddingId),
    action: 'action',
    operator: me.name,
    operatorId: me.id,
    summary: `申请人撤回作废申请「${apply.targetLabel}」`,
    before,
    after
  })
  return true
}

/** 上传招标文件 */
export function uploadDocumentMock(data) {
  assertBiddingWritable(data.biddingId)
  // 投标截止/公告发布时间随招标文件填写：先回写项目再落文件记录，回写抛错时不留半成品。
  // 复用 updateBiddingMock 以继承字段级操作日志。
  // 开标时间只在基本信息里完善，上传不接收（旁路请求带了也忽略）
  const timePatch = {}
  ;['bidDeadline', 'announceTime'].forEach((k) => {
    if (k in data) timePatch[k] = data[k]
  })
  if (Object.keys(timePatch).length) {
    updateBiddingMock(data.biddingId, timePatch, { keepEmpty: false, trusted: true })
  }
  const uploadBidding = mockBiddings.find((b) => b.id === data.biddingId)
  const newDoc = {
    id: nextDocumentId++,
    biddingId: data.biddingId,
    docType: data.docType || '招标文件',
    fileName: data.fileName || '未命名文件.pdf',
    fileSize: data.fileSize ?? 0,
    description: data.description || '',
    // 上传人取当前登录人，不采信回传值
    uploader: currentUser().name,
    // 时间快照取回写后的项目值；开标时间不进文件快照
    bidDeadline: uploadBidding?.bidDeadline || null,
    announceTime: uploadBidding?.announceTime || null,
    uploadTime: nowDateTime()
  }
  mockDocuments.unshift(newDoc)
  // 记录招标文件上传操作日志（挂到所属招投标项目的招标文件模块）
  const docBidding = mockBiddings.find((b) => b.id === newDoc.biddingId)
  recordAudit({
    entityType: 'biddingDocument',
    entityId: newDoc.biddingId,
    entityName: docBidding?.name || '',
    action: 'action',
    summary: `上传${newDoc.docType}「${newDoc.fileName}」`,
    data: newDoc
  })
  return { document: newDoc }
}

// ==================== 竞对 Mock 字段注册 ====================
// 注：标书材料审计字段注册已迁至 src/mock/biddingMaterial.ts

// 注册竞对信息审计字段中文名（竞对增删按所属招投标项目聚合，entityId=biddingId）
registerEntityFields(
  'biddingCompetitor',
  {
    company: '投标公司',
    creatorName: '创建人',
    createTime: '创建时间',
    quote: '报价(万元)',
    score: '得分',
    rank: '排名',
    isWin: '是否中标',
    remark: '备注',
    ...VOID_FIELD_LABELS
  },
  // 布尔字段不登记枚举会原样落成 "true"/"false"（既有埋点 addCompetitorMock 就传整条记录），
  // 与全项目「是/否」的文案惯例不符
  { enumMaps: { isWin: { true: '是', false: '否' } } }
)

// 注：标书材料的列表/上传/删除/复用 Mock 已迁至 src/mock/biddingMaterial.ts（知识库式重构）

// ==================== 投标结果 / 竞对 Mock 函数 ====================

/** 结果码 → 结果状态（与 ResultForm.statusToResultCode 及 deriveSeedResult 口径一致） */
const RESULT_CODE_STATUS = { 1: '已中标', 2: '未中标', 3: '已流标', 4: '已废标' }

/** 项目是否已签订有效收入合同（作废/终止的合同不算）：结果作废与改判共用这一口径 */
function hasLiveWinContract(bidding) {
  return deriveWinContract(bidding).winContracts.some((c) => !DEAD_STATUSES.includes(c.status))
}

/**
 * 登记/改判开标结果前的校验，全部先于改数据（通用方案 B / C）
 * - 立项审批通过后可登记，项目作废和审批在途仍由写入守卫拦截
 * - 结果码必须合法；中标标段自由填写，不超过 100 字
 * - 已签订有效收入合同时，项目唯一的中标条目不可改判为非中标，与结果作废保护同口径
 * @param prevItem 编辑时为原结果条目，新增时为 null
 * @returns 目标结果状态
 */
function assertResultRegistrable(bidding, data, prevItem) {
  if (!isInitApproved(bidding)) {
    throw new Error('立项审批通过后才能登记投标结果')
  }
  const newStatus = RESULT_CODE_STATUS[data?.result]
  if (!newStatus) throw new Error('请选择开标结果')
  if (String(data.winSection ?? '').length > 100) throw new Error('中标标段不能超过 100 字')
  // 开标一览表：仅中标、未中标必填（流标、废标选填）；未提交时按既有条目判定。
  // 快捷创建的项目线下已定结果，不校验开标一览表，可不传
  const summaryFiles =
    data.openSummaryAttachments !== undefined
      ? data.openSummaryAttachments
      : prevItem?.openSummaryAttachments
  if (
    bidding.createMode !== CREATE_MODE_QUICK &&
    (newStatus === '已中标' || newStatus === '未中标') &&
    !summaryFiles?.length
  ) {
    throw new Error('请上传开标一览表')
  }
  if (
    prevItem?.resultStatus === '已中标' &&
    newStatus !== '已中标' &&
    isLastWinItem(bidding, prevItem.id) &&
    hasLiveWinContract(bidding)
  ) {
    throw new Error('已签订收入合同的中标结果不可改判，请先作废或终止对应合同')
  }
  return newStatus
}

/** 按条目 id 跨项目查开标结果条目 */
function findOpenResultItem(itemId) {
  for (const b of mockBiddings) {
    const item = (b.openResults || []).find((r) => r.id === itemId)
    if (item) return item
  }
  return null
}

/** 结果条目描述：带标段时写明标段，便于审批与日志区分同一项目的多条结果 */
function openResultLabel(item) {
  return item.winSection
    ? `开标结果「${item.winSection}·${item.resultStatus}」`
    : `开标结果「${item.resultStatus}」`
}

/** 有效结果条目：已作废的条目保留留痕，但不参与投标结果、中标凭据与项目级字段计算 */
function liveOpenResults(bidding) {
  return (bidding?.openResults || []).filter(
    (r) => deriveVoidState('result', r.id).voidStatus !== '已作废'
  )
}

/** 该条目是否为项目仅剩的中标条目（作废/改判它会让项目失去中标凭据） */
function isLastWinItem(bidding, itemId) {
  const wins = liveOpenResults(bidding).filter((r) => r.resultStatus === '已中标')
  return wins.length === 1 && wins[0].id === itemId
}

/** 金额求和：全为空时返回 null，保持「未填」与「0」可区分 */
function sumAmount(items, key) {
  const vals = items.map((r) => r[key]).filter((v) => v != null)
  return vals.length ? Math.round(vals.reduce((s, v) => s + Number(v), 0) * 100) / 100 : null
}

/**
 * 由结果条目重算项目级结果字段（openResults 是唯一存储，项目上的字段一律派生）
 * - 投标结果：读取时由 getBiddingResult 派生，这里不落存储
 * - 中标金额/实际中标金额：中标条目求和
 * - 排名/得分/说明/废标原因与 openResult：取主条目（最近中标条目，无中标取最近一条）
 * - 同步关联商机赢单
 * @param prevResult 条目变动前的投标结果（调用方在改 openResults 之前取），用于判断是否回退商机赢单
 */
function syncBiddingResult(bidding, prevResult) {
  const items = liveOpenResults(bidding)
  const wins = items.filter((r) => r.resultStatus === '已中标')
  const primary = wins[wins.length - 1] || items[items.length - 1] || null
  const newStatus = getBiddingResult(bidding)
  bidding.winAmount = sumAmount(wins, 'winAmount')
  bidding.actualWinAmount = sumAmount(wins, 'actualWinAmount')
  bidding.winRank = primary?.winRank ?? null
  bidding.score = primary?.score ?? null
  bidding.resultRemark = primary?.remark || ''
  bidding.failReason = primary?.failReason || ''
  bidding.openResult = primary
  bidding.updateTime = nowDateTime()
  if (bidding.opportunityId) {
    if (newStatus === '已中标') markOpportunityWonMock(bidding.opportunityId)
    else if (prevResult === '已中标' || primary) revertOpportunityWonMock(bidding.opportunityId)
  }
}

/**
 * 登记/编辑投标结果：带 data.resultId 为编辑该条目，不带为新增一条（一项目可登记多条，按中标标段区分）
 * 项目状态、中标金额等由全部条目重算（syncBiddingResult），编辑已结束项目时不回退阶段
 */
/** 最近一次该结果条目的提交审批记录（含撤回记录，供详情展示当前状态）。 */
function latestResultSubmission(resultId) {
  return mockBiddingResultSubmissions
    .filter(
      (a) =>
        Number(a.resultId) === Number(resultId) || Number(a.createdResultId) === Number(resultId)
    )
    .sort((a, b) => Number(b.id) - Number(a.id))[0]
}

/** 新增结果申请没有原条目 id；详情仅回显该项目最近一张仍可继续处理的新增申请。 */
function latestNewResultSubmission(biddingId) {
  const latest = mockBiddingResultSubmissions
    .filter((a) => a.biddingId === biddingId && a.resultId == null)
    .sort((a, b) => Number(b.id) - Number(a.id))[0]
  return latest && !latest.createdResultId && ['审批中', '已驳回', '已撤回'].includes(latest.status)
    ? [{ ...latest, snapshot: { ...latest.snapshot } }]
    : []
}

/** 提交开标结果审批：保存完整快照，审批通过前不改变项目结果。 */
export function registerResultMock(id, data) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  assertBiddingWritable(id)
  const editId = data?.resultId != null ? Number(data.resultId) : null
  const prevItem =
    editId != null ? (bidding.openResults || []).find((r) => r.id === editId) || null : null
  if (editId != null && !prevItem) throw new Error('开标结果不存在')
  const prevVoid = prevItem ? deriveVoidState('result', prevItem.id).voidStatus : '正常'
  if (prevVoid === '作废审批中') throw new Error('开标结果作废审批中，暂不可修改')
  // 已作废条目只读留痕，不可再改；需要时重新登记一条新结果
  if (prevVoid === '已作废') throw new Error('开标结果已作废，不可修改')
  if (
    mockBiddingResultSubmissions.some(
      (a) =>
        a.biddingId === bidding.id &&
        a.status === '审批中' &&
        (editId == null ? a.resultId == null : Number(a.resultId) === editId)
    )
  ) {
    throw new Error('该开标结果已有提交审批在处理中')
  }
  const resultStatus = assertResultRegistrable(bidding, data, prevItem)
  const applicant = currentUser()
  const submittedAt = nowDateTime()
  const snapshot = JSON.parse(
    JSON.stringify({
      ...data,
      resultId: editId,
      resultStatus,
      recordTime: prevItem?.recordTime ?? submittedAt,
      creatorName: prevItem?.creatorName || applicant.name
    })
  )
  mockBiddingResultSubmissions.push({
    id: allocBiddingResultSubmissionId(),
    biddingId: bidding.id,
    biddingName: bidding.name,
    resultId: editId,
    targetLabel: openResultLabel({ winSection: data.winSection, resultStatus }),
    snapshot,
    applicant: applicant.name,
    applicantId: applicant.id,
    applyTime: submittedAt,
    approver: RESULT_SUBMIT_APPROVER,
    approverId: SUPER_ADMIN_ID,
    status: '审批中',
    handler: '',
    handlerId: null,
    comment: '',
    handleTime: null
  })
  recordAudit({
    entityType: 'biddingResult',
    entityId: id,
    entityName: bidding.name,
    action: 'action',
    summary: `提交${editId == null ? '新增' : '修改'}开标结果${data.winSection ? `「${data.winSection}」` : ''}审批`
  })
  return true
}

/** 审批通过后应用申请时保存的开标结果快照。 */
function applyResultSubmissionSnapshot(id, data) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  assertBiddingWritable(id)
  const editId = data?.resultId != null ? Number(data.resultId) : null
  const prevItem =
    editId != null ? (bidding.openResults || []).find((r) => r.id === editId) || null : null
  if (editId != null && !prevItem) throw new Error('开标结果不存在')
  // 作废审批中只拦该条目：审批落到的必须是申请时那份结果；同项目新增其它标段不受影响
  const prevVoid = prevItem ? deriveVoidState('result', prevItem.id).voidStatus : '正常'
  if (prevVoid === '作废审批中') throw new Error('开标结果作废审批中，暂不可修改')
  // 已作废条目只读留痕，不可再改；需要时重新登记一条新结果
  if (prevVoid === '已作废') throw new Error('开标结果已作废，不可修改')
  const newStatus = assertResultRegistrable(bidding, data, prevItem)
  // 改写前取日志视图：新增出「空 → 值」，编辑出该条目旧值 → 新值
  const before = resultLogView(bidding, prevItem)
  const prevResult = getBiddingResult(bidding)
  const isWin = newStatus === '已中标'
  // 废标/流标时同步原因字段；改判为中标/其它态时清空原有废标原因，避免陈留
  const failReason =
    newStatus === '已废标' || newStatus === '已流标'
      ? data.resultRemark || prevItem?.failReason || ''
      : ''
  const now = nowDateTime()
  // 写入/更新开标结果条目（保留已有条目的录入时间，仅更新最后更新时间）
  const prev = prevItem || {}
  // 「本次是否提交了该字段」统一按 undefined 判定：显式传空串/null 表示清空，
  // 不能用 ?? 回落——null 是 nullish，清空提交会被旧值覆盖（与下方 publishLinks 同口径）
  const pick = (key, fallback, empty) => {
    if (data[key] === undefined) return fallback
    return data[key] === '' || data[key] === null ? empty : data[key]
  }
  // 中标单位：改判为非中标时「我方」与结果自相矛盾——编辑态表单会原样回填旧的「我方」，
  // 故不论本次是否填写，只要落定值仍是「我方」就清空
  const resolvedWinner = pick('winnerUnit', prev.winnerUnit ?? (isWin ? '我方' : ''), '')
  // 开标时间不入结果明细：只在项目基本信息里维护，登记结果不接收
  const item = {
    // 条目 id 在全部校验通过后才分配，校验失败不消耗编号
    id: prevItem ? prevItem.id : nextOpenResultId++,
    biddingId: bidding.id,
    // 中标标段：自由填写的文本，区分同一项目的多条结果
    winSection: String(pick('winSection', prev.winSection ?? '', '')).trim(),
    // 空串（前端清空）统一落 null，与种子「无值」口径一致
    winRank: data.winRank || null,
    projectStartTime: pick('projectStartTime', prev.projectStartTime ?? null, null),
    projectEndTime: pick('projectEndTime', prev.projectEndTime ?? null, null),
    // 该条结果是否已生成过未中标线索：编辑 / 改判时沿用，保证同一条结果只生成一次
    lossClueGenerated: Boolean(prev.lossClueGenerated),
    ourQuote: pick('ourQuote', prev.ourQuote ?? null, null),
    score: data.score || null,
    winnerUnit: !isWin && resolvedWinner === '我方' ? '' : resolvedWinner,
    // 金额字段已不在结果表单中编辑；中标编辑未提交时保留历史值，新登记则为空。
    winAmount: isWin
      ? data.winAmount === undefined
        ? (prev.winAmount ?? null)
        : data.winAmount
      : pick('winAmount', prev.winAmount ?? null, null),
    actualWinAmount: isWin
      ? data.actualWinAmount === undefined
        ? (prev.actualWinAmount ?? null)
        : data.actualWinAmount
      : pick('actualWinAmount', prev.actualWinAmount ?? null, null),
    resultStatus: newStatus,
    failReason,
    // 链接与附件都用 undefined 判定「本次未提交」：显式传空数组表示清空。
    // 不能用 ?? 回落——空数组不是 nullish，?? 判不出「清空」与「未提交」的差别，
    // 但反过来若写成 `data.x || prev.x`，清空提交的 [] 会被旧值覆盖
    publishLinks: data.publishLinks !== undefined ? data.publishLinks : (prev.publishLinks ?? []),
    publishAttachments:
      data.publishAttachments !== undefined
        ? data.publishAttachments
        : (prev.publishAttachments ?? []),
    openSummaryAttachments:
      data.openSummaryAttachments !== undefined
        ? data.openSummaryAttachments
        : (prev.openSummaryAttachments ?? []),
    resultAttachments:
      data.resultAttachments !== undefined
        ? data.resultAttachments
        : (prev.resultAttachments ?? []),
    recordTime: prev.recordTime ?? data.recordTime ?? now,
    creatorName: prev.creatorName || data.creatorName || currentUser().name,
    updateTime: now,
    remark: pick('remark', prev.remark ?? '', '')
  }
  if (prevItem) {
    bidding.openResults = bidding.openResults.map((r) => (r.id === item.id ? item : r))
  } else {
    bidding.openResults = [...(bidding.openResults || []), item]
  }
  // 金额/主条目与关联商机赢单统一由全部条目重算
  syncBiddingResult(bidding, prevResult)
  // 记录投标结果登记操作日志
  const resultText = { 1: '中标', 2: '未中标', 3: '流标', 4: '废标' }[data.result] || '未知'
  const sectionText = item.winSection ? `「${item.winSection}」` : ''
  const nextResult = getBiddingResult(bidding)
  const statusText =
    prevResult !== nextResult
      ? `，投标结果由「${prevResult || '未登记'}」变为「${nextResult || '未登记'}」`
      : ''
  // 新增条目与编辑/改判已有条目分开措辞
  const summary = !prevItem
    ? `登记投标结果${sectionText}为「${resultText}」`
    : prevItem.resultStatus === newStatus
      ? `编辑投标结果${sectionText}「${resultText}」`
      : `投标结果${sectionText}由「${prevItem.resultStatus}」改判为「${newStatus}」`
  recordAudit({
    entityType: 'biddingResult',
    entityId: id,
    entityName: bidding.name,
    action: 'action',
    summary: summary + statusText,
    // 前后值视图：公示附件摊平成文件名数组（formatAuditValue 对纯量数组顿号拼接）
    before,
    after: resultLogView(bidding, item)
  })
  // 结果生效后：未中标/流标/废标按「招投标未中标线索规则」生成跟进线索（每条结果至多一次）
  if (ATTRIBUTION_STATUSES.includes(item.resultStatus)) {
    generateClueFromBiddingMock(bidding, item, prevItem?.resultStatus ?? null)
  }
  return item
}

/** 审批中心处理开标结果提交申请；驳回不触碰原有结果数据。 */
export function approveBiddingResultSubmissionMock(sourceId, action, comment) {
  const apply = mockBiddingResultSubmissions.find((a) => a.id === Number(sourceId))
  if (!apply) throw new Error('开标结果提交申请不存在')
  if (apply.status !== '审批中') throw new Error('该审批已被处理')
  if (action !== 'approve' && action !== 'reject') throw new Error('审批结果无效')
  const note = String(comment || '').trim()
  if (action === 'reject' && !note) throw new Error('驳回时请填写审批意见')
  const handler = assertApprover({ id: apply.approverId, name: apply.approver })
  if (action === 'approve') {
    const bidding = mockBiddings.find((b) => b.id === apply.biddingId)
    if (!bidding) throw new Error('招投标项目不存在')
    if (apply.resultId != null) {
      const item = (bidding.openResults || []).find((r) => r.id === Number(apply.resultId))
      if (!item) throw new Error('开标结果已不存在，无法审批')
      const itemVoid = deriveVoidState('result', item.id).voidStatus
      if (itemVoid === '作废审批中') throw new Error('开标结果作废审批中，暂不可通过提交审批')
      if (itemVoid === '已作废') throw new Error('开标结果已作废，无法审批')
    }
    const committed = applyResultSubmissionSnapshot(apply.biddingId, apply.snapshot)
    if (apply.resultId == null) apply.createdResultId = committed.id
  }
  apply.status = action === 'approve' ? '已通过' : '已驳回'
  apply.handler = handler
  // 处理人编号取登录人档案编号（超管代审即超管本人）：「我已审批」只按它认人
  apply.handlerId = currentUser().id
  apply.comment = note
  apply.handleTime = nowDateTime()
  if (action === 'reject') {
    recordAudit({
      entityType: 'biddingResult',
      entityId: apply.biddingId,
      entityName: apply.biddingName,
      action: 'action',
      operator: handler,
      summary: `开标结果审批「${apply.targetLabel}」：驳回${note ? `，审批意见：${note}` : ''}`
    })
  }
  return true
}

/** 申请人撤回开标结果提交审批。 */
export function withdrawBiddingResultSubmissionMock(sourceId, _operatorId) {
  const apply = mockBiddingResultSubmissions.find((a) => a.id === Number(sourceId))
  if (!apply) throw new Error('开标结果提交申请不存在')
  if (apply.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  const applicant = currentUser()
  // applicant 已是 mock 侧登录人，不再比对 operatorId 形参；记录或登录人缺编号时拒绝，不能放行
  if (
    apply.applicantId == null ||
    applicant.id == null ||
    Number(apply.applicantId) !== Number(applicant.id)
  ) {
    throw new Error('仅申请人本人可撤回')
  }
  apply.status = '已撤回'
  apply.handler = applicant.name
  apply.handlerId = applicant.id
  apply.comment = '申请人主动撤回审批申请'
  apply.handleTime = nowDateTime()
  recordAudit({
    entityType: 'biddingResult',
    entityId: apply.biddingId,
    entityName: apply.biddingName,
    action: 'action',
    operator: applicant.name,
    operatorId: applicant.id,
    summary: `申请人撤回开标结果提交审批「${apply.targetLabel}」`
  })
  return true
}

/** 开标结果条目的全部键：新增前（条目为空）与作废移除时仍逐键出行，日志能看出写入/清掉了什么 */
const OPEN_RESULT_KEYS = [
  'projectStartTime',
  'projectEndTime',
  'ourQuote',
  'score',
  'winnerUnit',
  'winAmount',
  'actualWinAmount',
  'resultStatus',
  'failReason',
  'publishLinks',
  'remark'
]

/**
 * 开标结果日志视图：项目上的结果字段 + 结果条目明细（公示附件摊平成文件名），
 * 登记/改判/作废前后各取一次即日志前后值。返回新对象，不回写记录
 * @param item 本次操作的结果条目；新增前传 null（明细全空）；不传取主条目（项目级操作）
 */
function resultLogView(b, item) {
  const r = (item === undefined ? b.openResult : item) || {}
  const view = {
    bidResult: getBiddingResult(b),
    winSection: r.winSection || '',
    winRank: r.winRank ?? null,
    resultRemark: b.resultRemark || '',
    publishAttachmentNames: (r.publishAttachments || []).map((f) => f.name),
    openSummaryAttachmentNames: (r.openSummaryAttachments || []).map((f) => f.name),
    resultAttachmentNames: (r.resultAttachments || []).map((f) => f.name)
  }
  OPEN_RESULT_KEYS.forEach((k) => {
    view[k] = r[k] ?? null
  })
  return view
}

/** 开标结果终态（与 registerResultMock 的 resultStatusMap 值域一致） */
const RESULT_STATUS_LIST = ['已中标', '未中标', '已流标', '已废标']

/**
 * 投标结果：由开标结果条目派生，不落存储
 * - 任一条目已中标 → 已中标
 * - 否则取主条目（最近登记的一条）的结果状态
 * - 没有条目 → 空
 * 项目作废不影响投标结果：作废项目照常保留已登记的结果；已作废的结果条目不计入
 * 只读 openResults 与作废申请叶子存储（零 import，先于本模块求值），种子阶段调用没有 TDZ 风险
 */
function getBiddingResult(bidding) {
  const items = liveOpenResults(bidding)
  if (items.some((r) => r.resultStatus === '已中标')) return '已中标'
  const primary = items[items.length - 1]
  // 字面量而非 RESULT_STATUS_LIST：种子阶段会调用本函数，那时下方 const 尚未初始化（TDZ）
  return ['未中标', '已流标', '已废标'].includes(primary?.resultStatus) ? primary.resultStatus : ''
}

/** 审计展示与项目页面一致：作废时项目状态显示「项目作废」，投标结果独立展示 */
function biddingAuditView(bidding) {
  return {
    ...bidding,
    ...deriveCustomerFields(bidding),
    // 所属地区按「省/市」记日志，与页面显示同口径（数组默认会被顿号拼接）
    region: Array.isArray(bidding.region) ? bidding.region.join('/') : bidding.region || '',
    // 市场负责人按展示串记日志（同名附工号），与页面同口径
    marketOwner: deriveMarketOwner(bidding).marketOwner,
    bidResult: getBiddingResult(bidding),
    approvalStatus: bidding.voided ? '项目作废' : bidding.approvalStatus
  }
}

/**
 * 开标结果作废审批落状态前的快照：作废前的投标结果与该条日志视图
 * （approveVoidMock 先置申请为已通过再调 onApproved，届时该条已不计入投标结果，故须提前取）
 */
function snapshotOpenResultBeforeVoid(item) {
  const bidding = mockBiddings.find((b) => b.id === item.biddingId)
  if (!bidding) return {}
  return { prevResult: getBiddingResult(bidding), before: resultLogView(bidding, item) }
}

/**
 * 开标结果作废审批通过后的业务动作：条目保留（作废列显示「是」、只读留痕），
 * 不再计入投标结果，按其余有效条目重算；全部条目作废后投标结果为空，可重新登记
 * （已签收入合同的拦截在 VOID_TARGETS.result.guard，申请与审批两处都校验）
 * 已生成的未中标跟进线索是独立实体，不随之作废；作废后重新登记的是新条目，审批通过后按新条目再生成
 * @param ctx 作废前快照（snapshotOpenResultBeforeVoid）
 * @param approval 作废审批上下文：审批人、审批结论摘要、作废状态前后值（并入本条日志，一次通过只记一条）
 */
function voidOpenResultItem(item, ctx = {}, approval = null) {
  const bidding = mockBiddings.find((b) => b.id === item.biddingId)
  if (!bidding) return
  const prevResult = ctx.prevResult ?? getBiddingResult(bidding)
  const before = ctx.before ?? resultLogView(bidding, item)
  syncBiddingResult(bidding, prevResult)
  const nextResult = getBiddingResult(bidding)
  const statusText =
    prevResult === nextResult
      ? `投标结果仍为「${nextResult || '未登记'}」`
      : `投标结果由「${prevResult || '未登记'}」变为「${nextResult || '未登记'}」`
  const cleared = `${openResultLabel(item)}已作废，${statusText}`
  recordAudit({
    entityType: 'biddingResult',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    summary: approval ? `${approval.verdict}；${cleared}` : cleared,
    // 作废状态前后值在前，结果字段在后；条目保留，后值仍取该条，只有投标结果随重算变化
    before: approval ? { ...approval.before, ...before } : before,
    after: approval
      ? { ...approval.after, ...resultLogView(bidding, item) }
      : resultLogView(bidding, item),
    ...(approval ? { operator: approval.operator } : {})
  })
}

/** 未中标类结果态（生成未中标线索用；已中标不生成） */
const ATTRIBUTION_STATUSES = ['未中标', '已流标', '已废标']

/** 计算目标日期距今天数（负数=已过），日期非法返回 null（与合同到期口径一致） */
function daysUntil(dateStr) {
  if (!dateStr) return null
  const target = new Date(dateStr)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  target.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/**
 * 招投标未中标 → 生成跟进线索（走字段转换引擎）
 * 触发时点：开标结果为未中标 / 流标 / 废标的登记或改判审批通过、结果生效时（applyResultSubmissionSnapshot）。
 * 客户名取所属客户现名（读取时派生），并透传 customerId 带出线索的客户单位；
 * 区域取项目所属地区（省市数组），未填时回退所属客户的客户所在地。
 * 生成门槛：读「招投标未中标线索规则」，未启用则不生成；仅当项目结束时间进入
 *   「结束前 endDays 天窗口」（含已结束，daysUntil<=endDays）才生成，无结束时间不生成（取本条结果的项目结束时间）。
 * 去重按单条结果（item.lossClueGenerated）。作废后重新登记的是新条目，审批通过后会再生成一条。
 * @param {Object} bidding 招投标项目记录
 * @param {Object} item 本次生效的开标结果条目
 * @param {string|null} prevStatus 生效前该条结果的结果状态（新登记为 null），决定日志措辞
 */
function generateClueFromBiddingMock(bidding, item, prevStatus = null) {
  // 幂等去重按单条开标结果：同一项目多条未中标/流标/废标结果各生成一条，同一条再次编辑或改判不重复生成
  if (!item || item.lossClueGenerated) return
  // 生成门槛：规则未启用 → 不生成
  const rule = getBiddingLossClueRuleMock()
  if (!rule.enabled) return
  // 项目结束时间缺失或未进入「结束前 N 天」窗口 → 不生成
  const days = daysUntil(item.projectEndTime)
  if (days == null || days > rule.endDays) return
  const config = getEnabledConversionMock('bidding', 'bidFail', 'clue')
  // 未配置启用规则则跳过，不阻断归因流程
  if (!config) return
  // 转换源须带上派生的所属客户名称（存储里只有 customerId），ctx 无跨实体关联需求传空对象
  const source = { ...bidding, ...deriveCustomerFields(bidding) }
  const { result, hasEmptyRequired } = runConversion(config, source, {})
  // 空值策略 skip：存在必填空值则静默跳过，不生成线索也不阻断归因流程
  if (config.emptyStrategy === 'skip' && hasEmptyRequired) return
  // 与合同到期线索同口径透传 customerId：线索的客户单位据此带出档案名
  const clueData = { ...result, customerId: bidding.customerId ?? null }
  // 项目未填所属地区时回退取所属客户的客户所在地（与合同到期线索同口径），都没有则无区域进公海池
  if (!Array.isArray(clueData.regionPath) || clueData.regionPath.length === 0) {
    clueData.regionPath = getCustomerRegionPathByIdMock(bidding.customerId)
  }
  const clue = addSystemClueMock(clueData, {
    source: '投标未中标',
    sourceType: 4,
    sourceTypeText: '投标未中标',
    sourceRefId: bidding.id,
    sourceRefName: bidding.name,
    sourceRefCode: bidding.code,
    // 线索只分配一人，按填写顺序取第一位能认人的市场负责人：有编号按编号；
    // 无编号的历史项仅姓名唯一时认人，重名或查无此人跳过
    preferOwnerId: rule.assignByMarketOwner
      ? getMarketOwnerRefs(bidding, marketOwnerLookup())
          .map((ref) => resolveMarketOwnerId(ref, uniqueUserIdByName))
          .find((id) => id != null)
      : null,
    preferOwnerLabel: '市场负责人'
  })
  // 在该条结果上置位去重标记：同一条结果再次编辑 / 改判不再生成；项目级标记保留供列表与详情判断「已生成过」
  item.lossClueGenerated = true
  bidding.lossClueGenerated = true
  recordAudit({
    entityType: 'biddingResult',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    // 由开标结果生效（审批通过）这一动作触发（非定时扫描），操作人沿用当前登录人
    summary: `${lossClueTrigger(item, prevStatus)}后按「招投标未中标线索规则」生成跟进线索「${clue.customerName}」（线索编号：${clue.code || clue.id}）`
  })
}

/**
 * 未中标线索日志的触发动作措辞，与开标结果日志的登记 / 编辑 / 改判三种说法一致（3.5.8.7-9）
 * @param {Object} item 本次生效的开标结果条目
 * @param {string|null} prevStatus 生效前该条结果的结果状态；新登记为 null
 */
function lossClueTrigger(item, prevStatus) {
  if (!prevStatus) return `登记开标结果为「${item.resultStatus}」`
  if (prevStatus === item.resultStatus) return `编辑开标结果「${item.resultStatus}」`
  return `开标结果由「${prevStatus}」改判为「${item.resultStatus}」`
}

/** 竞对列表（返回浅拷贝并带上派生作废状态；已作废的保留留痕，由前端标签区分） */
export function getCompetitorListMock(biddingId) {
  assertBiddingDataAccess(biddingId)
  return mockCompetitors
    .filter((c) => c.biddingId === biddingId)
    .map((c) => ({ ...c, ...deriveVoidState('competitor', c.id) }))
}

/** 添加竞对信息 */
export function addCompetitorMock(data) {
  assertBiddingWritable(data.biddingId)
  const newCompetitor = {
    id: nextCompetitorId++,
    biddingId: data.biddingId,
    company: data.company || '',
    creatorName: currentUser().name,
    createTime: nowDateTime(),
    quote: data.quote ?? null,
    score: data.score ?? null,
    rank: data.rank ?? null,
    isWin: !!data.isWin,
    remark: data.remark || ''
  }
  mockCompetitors.push(newCompetitor)
  // 记录竞争对手新增操作日志（独立竞对模块，按所属招投标项目聚合）
  const compBidding = mockBiddings.find((b) => b.id === newCompetitor.biddingId)
  recordAudit({
    entityType: 'biddingCompetitor',
    entityId: newCompetitor.biddingId,
    entityName: compBidding?.name || '',
    action: 'create',
    summary: `新增竞争对手「${newCompetitor.company}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newCompetitor
  })
  return newCompetitor
}

// 竞对信息不提供删除：统一走 applyVoidMock/approveVoidMock 作废审批，作废后保留留痕
// 复盘记录统一由 biddingReview.ts 的投标复盘接口维护（原项目内「保存复盘」残留接口已删除）

// ==================== 操作日志基线登记 ====================
// 招投标项目自身：ownerName 是负责人，本模块无独立创建人字段，创建人按负责人计
/**
 * 按招投标项目现状反推创建之后的历史动作链（只保留结果登记，不再反推编标/投标步骤）。
 *
 * @param b 招投标项目记录
 * @returns 按时间先后排列的历史动作
 */
function deriveBiddingHistory(b) {
  const acts = []
  // 操作人口径：立项分配与作废由管理员执行，结果登记由项目负责人执行。
  // 无负责人时回落管理员（与运行时埋点默认操作人一致）
  const ADMIN = '超级管理员'
  const owner = b.ownerName || ADMIN
  const status = getBiddingResult(b)
  // 1. 负责人分配（由管理员在立项分配页指派）
  if (b.ownerName) {
    acts.push({
      action: 'assign',
      operator: ADMIN,
      summary: `分配项目负责人为「${b.ownerName}」`
    })
  }
  // 1.5 立项审批：只补种子申请单铺设时冻结的快照；运行时动作由 recordAudit 记录，
  // 读实时申请单会重复记日志且驳回重提后丢失种子驳回历史（见 seedInitHistoryOf 注释）
  seedInitHistoryOf(b.id).forEach((a) => acts.push({ action: 'action', ...a }))
  // 快捷创建：跳过立项审批与编标/投标流程，创建即已中标，只留一条与运行时埋点同口径的动作
  if (b.createMode === CREATE_MODE_QUICK) {
    acts.push({ action: 'action', operator: owner, summary: '快捷创建，投标结果为「已中标」' })
  }
  // 2. 开标结果登记（有投标结果才出这一步，摘要与投标结果埋点口径一致）
  if (b.createMode !== CREATE_MODE_QUICK && status) {
    acts.push({
      action: 'action',
      operator: owner,
      summary: `登记投标结果：${status}${b.failReason ? `（${b.failReason}）` : ''}`
    })
  }
  // 3. 项目合并（merged 由 stage===6 派生）
  if (b.merged) acts.push({ action: 'action', operator: ADMIN, summary: '项目已合并' })
  // 4. 作废（分支终态）
  if (b.voided) {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: '项目作废'
    })
  }
  return acts
}

registerBiddingCostTarget({
  find: (id) => mockBiddings.find((b) => b.id === Number(id)),
  list: () => mockBiddings,
  files: ensureBiddingCostEstimations,
  assertWritable: assertBiddingWritable,
  rememberSeed: (bidding, file) => {
    const history = migratedCostFiles.get(bidding.id) || []
    history.unshift({ ...file })
    migratedCostFiles.set(bidding.id, history)
  }
})

registerEntityFields('biddingCost', {
  version: '测算版本',
  fileName: '文件名称',
  fileSize: '文件大小(KB)',
  remark: '备注',
  uploader: '上传人',
  uploadTime: '上传时间',
  approvalStatus: '审批状态',
  currentNode: '当前审批节点'
})

registerAuditBaseline('biddingCost', {
  records: () =>
    mockBiddings.flatMap((bidding) => {
      ensureBiddingCostEstimations(bidding)
      return (migratedCostFiles.get(bidding.id) || []).map((file) => ({
        ...file,
        biddingId: bidding.id,
        biddingName: bidding.name
      }))
    }),
  id: (file) => file.biddingId,
  name: (file) => file.biddingName,
  operator: (file) => file.uploader,
  time: (file) => file.uploadTime,
  summary: (file) => `上传成本测算文件「${file.fileName}」`
})

registerAuditBaseline('bidding', {
  records: () => mockBiddings,
  id: (b) => b.id,
  name: (b) => b.name,
  operator: (b) => b.ownerName,
  time: (b) => b.createTime,
  // 创建方式与运行时新增同口径：立项方式（商机转化）× 创建模式（快捷创建）
  createMethod: (b) => biddingCreateMethodOf(b),
  // 演示数据的结果/作废是写死的终态，按现状反推补齐历史动作
  derive: (b) => deriveBiddingHistory(b),
  // 投标结果与作废标记的历史由 derive 的结果登记/作废动作承载；
  // ownerName 同理，derive 首条即「分配项目负责人」
  // approvalStatus 同理：历史由 derive 的立项审批动作承载，新建快照里写现值会与「待提交起步」矛盾
  snapshotExclude: [
    'voided',
    'bidResult',
    'approvalStatus',
    'ownerName',
    'failReason',
    'winAmount',
    'winRank',
    'score'
  ]
})

// 招标文件的 entityId 是所属招投标项目 id（与埋点一致），故按项目聚合派生
registerAuditBaseline('biddingDocument', {
  records: () => mockDocuments,
  id: (d) => d.biddingId,
  name: (d) => mockBiddings.find((b) => b.id === d.biddingId)?.name || '',
  // 文件记录只有 uploadTime，无上传人字段，落项目负责人
  operator: (d) => mockBiddings.find((b) => b.id === d.biddingId)?.ownerName,
  time: (d) => d.uploadTime,
  summary: (d) => `上传${d.docType}「${d.fileName}」`,
  yieldOnAnyLog: true
})

// 竞对信息的 entityId 是所属招投标项目 id（与埋点一致）
registerAuditBaseline('biddingCompetitor', {
  records: () => mockCompetitors,
  id: (c) => c.biddingId,
  name: (c) => mockBiddings.find((b) => b.id === c.biddingId)?.name || '',
  // 竞对记录无操作人与时间字段，锚定所属项目的开标时间与负责人
  operator: (c) => mockBiddings.find((b) => b.id === c.biddingId)?.ownerName,
  time: (c) => {
    const bidding = mockBiddings.find((b) => b.id === c.biddingId)
    return bidding?.openTime || bidding?.createTime
  },
  summary: (c) => `新增竞争对手「${c.company}」`,
  yieldOnAnyLog: true
})

// 投标结果不是独立表，而是挂在项目上的 openResults 条目（一项目可多条），每条出一条登记基线，
// 日志挂所属项目 id（与竞对等子记录同口径）。
// 注意不能读种子里的 result 字段：它在归一化末尾已被 delete，运行时不存在
registerAuditBaseline('biddingResult', {
  records: () => mockBiddings.flatMap((b) => (b.openResults || []).map((r) => ({ b, r }))),
  id: ({ b }) => b.id,
  name: ({ b }) => b.name,
  operator: ({ b }) => b.ownerName,
  time: ({ b, r }) => r.recordTime || b.openTime || b.createTime,
  // resultStatus 存的是结果状态（已中标/未中标/已流标/已废标），去掉「已」前缀即结果措辞
  summary: ({ r }) =>
    `登记投标结果${r.winSection ? `「${r.winSection}」` : ''}为「${String(r.resultStatus || '').replace(/^已/, '') || '未知'}」`,
  // 语义是「在项目上登记了结果」而非新增记录，与埋点的 action 型日志一致
  action: 'action',
  yieldOnAnyLog: true
})

// ==================== 作废项目写入守卫注册 ====================
// 放文件末尾：此时 mockBiddings 已完成归一化（含 VOID_BIDDING_IDS 批量置作废），
// 回调形态而非反向 import，避免下游模块 import 本模块反转 ESM 求值顺序撞 TDZ
registerBiddingStateResolver((id) => {
  const b = mockBiddings.find((item) => item.id === id)
  return b ? { voided: Boolean(b.voided), bidResult: getBiddingResult(b) } : undefined
})
registerBiddingOwnerResolver((id) => {
  const b = mockBiddings.find((item) => item.id === id)
  return b ? { id: b.ownerId ?? null, name: b.ownerName || '' } : undefined
})
// 操作日志读取守卫（3.5.1 通用规则）：招投标项目及其附属记录（招标文件、成本测算、投标结果、
// 开标复盘、竞对、标书制作、标书审核）的日志 entityId 都是项目 id，统一按投标负责人数据范围判定，
// 与项目列表、详情同口径。项目只作废不物理删除，记录总能查到
for (const type of [
  'biddingDocument',
  'biddingCost',
  'biddingResult',
  'biddingReview',
  'biddingCompetitor',
  'bidDocMaking',
  'bidDocReview'
]) {
  registerAuditReadGuard(type, (id) => canAccessBiddingData(Number(id)))
}
// 项目本体另放行立项审批人：立项审批页的行内「操作日志」看的是项目日志，审批人不受投标负责人
// 数据范围限制（3.5.1.9）。getBiddingInitApprovalFlows 对非审批人且越权的调用抛错，
// 走到这里时已不在数据范围内，不抛错且有立项单即说明当前用户是审批人
registerAuditReadGuard('bidding', (id) => {
  if (canAccessBiddingData(Number(id))) return true
  try {
    return getBiddingInitApprovalFlows(Number(id)).length > 0
  } catch {
    return false
  }
})
// 立项审批在途锁定：在途口径由立项审批模块的 isInitLocked 决定，不另写一份状态清单
registerBiddingInitLockResolver((id) => {
  const b = mockBiddings.find((x) => x.id === id)
  return b && isInitLocked(b) ? b.approvalStatus : null
})

// 删除客户守卫：客户被招投标项目引用时不可删（customer.ts 不能反向 import 本模块，由此注册）
registerCustomerRefChecker(
  (customerId) => mockBiddings.filter((b) => Number(b.customerId) === Number(customerId)).length
)

// ==================== 立项审批适配器与申请单种子 ====================
// 同样放文件末尾：种子推进 approvalStatus 时要读到归一化后的项目本体
registerInitApprovalTarget({
  find: (id) => mockBiddings.find((b) => b.id === Number(id)),
  customerNameOf: (b) => (b?.customerId != null ? getCustomerNameByIdMock(b.customerId) : ''),
  customerGradeOf: (b) => getCustomerGradeByIdMock(b?.customerId),
  // 审批通过：项目状态已由审批模块写入 approvalStatus，这里只刷新更新时间
  onApproved: (b) => {
    b.updateTime = nowDateTime()
  }
})

// 五态样本（待提交 38 无申请单）；46 演示「两节点均通过」的完整留痕
const SEED_INIT_REQUESTS = [
  {
    biddingId: 46,
    submitter: '张伟',
    submitTime: '2026-06-20 09:30:00',
    steps: [
      { result: '通过', comment: '资质与业绩满足招标要求', time: '2026-06-20 14:10:00' },
      { result: '通过', comment: '同意立项参标', time: '2026-06-21 10:05:00' }
    ]
  },
  {
    biddingId: 44,
    submitter: '张伟',
    submitTime: '2026-07-02 10:00:00',
    steps: [
      {
        result: '驳回',
        comment: '项目预算与我方成本倒挂，请补充成本测算后重新提交',
        time: '2026-07-02 16:20:00'
      }
    ]
  },
  {
    biddingId: 48,
    submitter: '超级管理员',
    submitTime: '2026-07-06 09:15:00',
    steps: [{ result: '通过', comment: '部门资源可承接', time: '2026-07-06 15:40:00' }]
  },
  { biddingId: 43, submitter: '超级管理员', submitTime: '2026-07-08 11:00:00', steps: [] },
  { biddingId: 49, submitter: '张伟', submitTime: '2026-07-09 14:30:00', steps: [] },
  { biddingId: 300, submitter: '李娜', submitTime: '2026-10-10 09:20:00', steps: [] },
  { biddingId: 301, submitter: '王强', submitTime: '2026-10-09 10:15:00', steps: [] },
  { biddingId: 302, submitter: '赵敏', submitTime: '2026-10-08 11:40:00', steps: [] },
  { biddingId: 303, submitter: '陈杰', submitTime: '2026-10-07 14:00:00', steps: [] },
  {
    biddingId: 304,
    submitter: '刘洋',
    submitTime: '2026-10-06 09:10:00',
    steps: [
      { result: '通过', comment: '项目资源和投标计划已确认', time: '2026-10-06 15:30:00' },
      { result: '通过', comment: '同意立项参标', time: '2026-10-07 10:00:00' }
    ]
  },
  {
    biddingId: 305,
    submitter: '张伟',
    submitTime: '2026-10-05 13:20:00',
    steps: [
      { result: '驳回', comment: '请补充招标文件及预算测算依据', time: '2026-10-05 16:45:00' }
    ]
  }
]
seedInitApprovals(SEED_INIT_REQUESTS)

// 开标提醒：注入项目数据源（扫描在读待办列表时才执行，取的是函数体内的最新数组）
bindBiddingOpenRemindSource(() => mockBiddings)

/** 为工作台提供不同进度的开标结果提交样例，示例申请只保存快照，不修改正式结果。 */
function seedBiddingResultSubmissionExamples() {
  if (mockBiddingResultSubmissions.length) return
  const applicant = { name: '陈杰', id: uniqueUserIdByName('陈杰') }
  const approver = { name: RESULT_SUBMIT_APPROVER, id: SUPER_ADMIN_ID }
  const statusCases = [
    { code: 2, status: '未中标', section: '示例标段一' },
    { code: 1, status: '已中标', section: '示例标段二' },
    { code: 3, status: '已流标', section: '示例标段三' },
    { code: 4, status: '已废标', section: '示例标段四' }
  ]
  const projects = mockBiddings.filter((b) => isInitApproved(b) && !b.voided).slice(0, 8)
  projects.forEach((bidding, index) => {
    const sample = statusCases[index % statusCases.length]
    const attachment = { name: `开标一览表-${index + 1}.pdf`, size: 128 }
    const snapshot = {
      result: sample.code,
      resultStatus: sample.status,
      winSection: sample.section,
      winRank: sample.code === 1 ? '第 1 名' : '',
      projectStartTime: '',
      projectEndTime: '',
      ourQuote: null,
      score: sample.code === 1 ? '92.5' : '',
      winnerUnit: sample.code === 1 ? '我方' : '示例中标单位',
      winAmount: sample.code === 1 ? 128 : null,
      actualWinAmount: null,
      resultRemark: sample.code === 3 ? '招标方调整采购计划' : '工作台审批演示数据',
      publishLinks: [],
      publishAttachments: [],
      openSummaryAttachments: sample.code === 3 ? [] : [attachment],
      resultAttachments: [],
      remark: `工作台演示：${sample.status}结果待审批`
    }
    mockBiddingResultSubmissions.push({
      id: allocBiddingResultSubmissionId(),
      biddingId: bidding.id,
      biddingName: bidding.name,
      resultId: null,
      targetLabel: openResultLabel({ winSection: sample.section, resultStatus: sample.status }),
      snapshot,
      applicant: applicant.name,
      applicantId: applicant.id,
      applyTime: `2026-08-${String(12 + index).padStart(2, '0')} 09:30`,
      approver: approver.name,
      approverId: approver.id,
      status: '审批中',
      handler: '',
      comment: '',
      handleTime: null
    })
  })

  const existing = mockBiddings
    .filter((b) => !b.voided)
    .flatMap((bidding) => (bidding.openResults || []).map((item) => ({ bidding, item })))
    .slice(0, 2)
  existing.forEach(({ bidding, item }, index) => {
    const status = index === 0 ? '已通过' : '已驳回'
    const result = { 已中标: 1, 未中标: 2, 已流标: 3, 已废标: 4 }[item.resultStatus] || 2
    mockBiddingResultSubmissions.push({
      id: allocBiddingResultSubmissionId(),
      biddingId: bidding.id,
      biddingName: bidding.name,
      resultId: item.id,
      targetLabel: openResultLabel(item),
      snapshot: {
        ...item,
        resultId: item.id,
        result,
        resultRemark: item.failReason || item.remark || '',
        resultStatus: item.resultStatus
      },
      applicant: applicant.name,
      applicantId: applicant.id,
      applyTime: `2026-08-${String(8 + index).padStart(2, '0')} 15:10`,
      approver: approver.name,
      approverId: approver.id,
      status,
      handler: approver.name,
      // 种子按审批人本人处理，处理人编号与姓名成对
      handlerId: approver.id ?? null,
      comment: index === 0 ? '演示审批已通过' : '请补充开标结果依据后重新提交',
      handleTime: `2026-08-${String(9 + index).padStart(2, '0')} 10:20`
    })
  })
}

seedBiddingResultSubmissionExamples()
