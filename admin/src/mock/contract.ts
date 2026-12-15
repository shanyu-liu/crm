// @ts-nocheck
/**
 * 合同管理 Mock 数据（合同主表 + 收款计划 + 发票记录）
 * - 合同：id/code/name/customerId/customerName/contractType/parentId
 *   /amount/effectiveDate/expiryDate/status/archiveStatus/ownerId/ownerName
 * - 收款计划：id/contractId/planAmount/planDate/actualAmount/actualDate/status
 * - 发票记录：id/contractId/invoiceNo/amount/invoiceDate/taxRate/status
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate, diffFields, SYSTEM_OPERATOR } from './auditLog'
import { registerAuditReadGuard } from './auditLog'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
import { currentUser } from './currentUser'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { runConversion } from './conversion/engine'
import { getEntityFields } from './conversion/entityCatalog'
import { getEnabledConversionMock } from './entityConversion'
import { addSystemClueMock, backfillClueSourceRefCodes } from './clue'
// 唯一性查重只依赖字典/编排数据，不反向 import 业务模块；只在函数体内调用
import { assertUniqueFields } from './dict/uniqueCheck'

/** 合同基本信息表单位置（唯一性查重按该位置的字段配置） */
const CONTRACT_FORM_LOC = { menu: 'contract', subPage: 'contract_detail', subModule: 'basic_info' }
import {
  getCustomerDetailMock,
  getCustomerCodeByIdMock,
  getCustomerNameByIdMock,
  getCustomerContractInfoMock,
  getCustomerNonSoeInfoMock
} from './customer'
// biddingFee 顶层只调本模块无关的登记函数，且只在函数体内用本模块导出，故此边不会撞 TDZ
import { sumPerformanceBondByBiddingMock } from './biddingFee'
import {
  checkContractParent,
  canEditContract,
  canApplyChange,
  canSubmitContract,
  canProcessVoid,
  canApplyVoid,
  canApplyTerminate,
  applyVoidBlockReason,
  CONTRACT_TYPES,
  needsParentContract,
  DEAD_STATUSES,
  DYING_PENDING_ACTIONS,
  EFFECTIVE_STATUSES,
  NO_BIDDING_VALUE,
  matchesContractStatusFilter
} from '@/config/contractRules'
import { getExpiryClueRuleMock, expiryStatusText } from './contractExpiryClue'
// 系统定时检查入口：只依赖 reminder 与 mock 注册表，无循环
import { registerScheduledCheck } from './scheduledChecks'
import {
  getBiddingNameByIdMock,
  getBiddingCodeByIdMock,
  registerContractSnapshotResolver,
  registerWinContractResolver,
  backfillBiddingOriginalContracts
} from './bidding'
import { getSubjectCodeByIdMock, getSubjectNameByIdMock } from './contractSubject'
// 项目状态查询：零依赖叶子模块，不改求值顺序
import { getBiddingState, isBiddingStateReady } from './biddingEditGuard'
// 人员编号反查与人员 ID 对齐：organization 不 import 任何业务模块，无循环依赖
import {
  getUserCodeByIdMock,
  getUserNameByIdMock,
  getUserDepartmentMock,
  getDepartmentNameByIdMock,
  alignPersonIdsByName,
  isUserActiveMock
} from './organization'
// 只引种子文件（其自身只 import bizCode），不引 customerBusinessUnit.ts——
// 那个模块反过来 import 本模块，顶层盖印时会撞 TDZ 拿到 undefined
import { mockBusinessUnits, CONTRACT_UNIT_SEED } from './customerBusinessUnit.seed'
import {
  applyRawContractFilters,
  hasDerivedContractFilter,
  applyDerivedContractFilters,
  toDateKey
} from './contractFilter'
import { parsePersonIdParam, samePersonId } from './personFilter'
// 零依赖工具模块，不改求值顺序
import { nowDateTime, todayDate } from '@/utils/dataprocess/format'

/**
 * 合同作废原因枚举，与 views/contract/list/constants.ts 的 contractVoidReasonMap 对齐。
 * 提取为模块常量：审计字段枚举映射与基线派生的作废摘要共用一份，避免两处漂移。
 */
export const VOID_REASON_NAMES = {
  1: '录入错误',
  2: '重复合同',
  3: '客户取消',
  4: '条款变更重签',
  5: '其他'
}

/**
 * 交付信息子字段中文名（diffFields 按「deliveryInfo.子键」取，日志显示「交付信息·税金收取标准」）。
 * 取自 dict/fields/delivery.ts 的 dictName；两套同名编码的中文名已统一
 * （disputeHandling 支撑型、紧密型均为「劳动争议责任处理」）
 */
const DELIVERY_INFO_LABELS = {
  businessType: '业务类型',
  invoiceTaxRate: '开票税率',
  invoiceType: '发票类型',
  customerTaxRate: '向客户收取税率',
  taxStandard: '税金收取标准',
  taxStandardOther: '税金收取标准其他说明',
  invoiceContent: '开票内容',
  mgmtFeeStandard: '管理费收取标准',
  mgmtFeeRate: '收取管理费率（%）',
  otherSettle: '其他结算内容',
  allowAdvance: '是否同意垫资',
  advanceForm: '垫资形式',
  advanceConfirmFile: '垫资确权方式',
  maxAdvanceAmount: '最高垫资金额（元）',
  advancePeriod: '垫资期限（月）',
  advanceInterest: '垫资利息结算标准',
  disabilityFund: '残保金是否收取',
  disabilityFundRule: '残保金收取规则',
  unionFee: '工会费是否收取',
  unionFeeRule: '工会费收取返还规则',
  recruitFee: '招聘费是否收取',
  recruitFeeRule: '招聘费收取规则',
  safetyAgreementMode: '安全管理责任约定方式',
  safetyHandling: '安全管理责任处理',
  safetyBearing: '安全管理责任承担',
  disputeAgreementMode: '劳动争议责任约定方式',
  disputeHandling: '劳动争议责任处理',
  disputeBearing: '劳动争议责任承担',
  tortAgreementMode: '职务侵权责任约定方式',
  tortHandling: '职务侵权责任处理',
  tortBearing: '职务侵权责任承担',
  riskFundAccrue: '项目风险金是否计提',
  riskFundMode: '项目风险金计提方式',
  riskFundStandard: '项目风险金计提标准',
  hasReserve: '是否有计提2',
  reserveBase: '计提2基准',
  reserveRatio: '计提2比例',
  contractChanges: '合同修改之处',
  legalOpinion: '是否法务报审',
  legalOpinionFile: '法务报审意见',
  legalExemptReason: '免法审原因',
  settleMode: '结算模式',
  establishDate: '公司成立时间',
  taxClearanceStatus: '无欠税证明',
  taxClearanceFiles: '无欠税证明附件',
  taxClearanceReason: '无证明原因',
  soeProjectExperience: '是否承接过国企项目',
  soeProjectExample: '国企项目举例',
  clientPartyAName: '客户单位的甲方客户名称'
}

// 注册合同实体的审计字段中文名与状态枚举（供操作日志字段级差异展示）
registerEntityFields(
  'contract',
  {
    name: '合同名称',
    code: '合同编号',
    customerName: '客户名称',
    signSubjectName: '我方合同主体',
    contractType: '合同类型',
    // 只登记名称侧：编辑表单只提交 parentId，mock 写入时同步 parentName
    parentName: '上级合同',
    amount: '合同总金额(元)',
    effectiveDate: '开始日期',
    expiryDate: '结束日期',
    // 顺延审批通过回写；原结束日期不动，到期提醒取此日期
    extendedExpiryDate: '顺延到期日期',
    status: '合同状态',
    pendingAction: '在审流程',
    archiveStatus: '归档状态',
    ownerName: '合同经办人',
    handlerDeptNames: '合同经办部门',
    deliveryDeptNames: '交付部门',
    projectManager: '项目经理/负责人',
    marketUserName: '市场人员',
    archivistName: '归档人',
    partyAContractNo: '甲方合同编号',
    customerContact: '客户经办人',
    customerPhone: '客户联系电话',
    paymentAccount: '收款账户',
    terms: '合同内容技术标准服务要求',
    grossProfit: '合同预估毛利(元)',
    renewFlag: '合同新续',
    renewMode: '续签方式',
    renewMonths: '顺延月数',
    archiveOriginal: '是否原件归档',
    archiveScan: '是否扫描件归档',
    remark: '备注',
    terminateReason: '终止原因',
    deliveryCategory: '交付类别',
    biddingName: '关联招投标项目',
    // 只登记名称侧：id 与名称共用同一中文标签，两侧都登记会让一次变更在日志里出两行
    businessUnitName: '甲方经营单元',
    expectedSignDate: '预计签约日期',
    voidReason: '作废原因',
    voidReasonDesc: '作废原因说明',
    attachments: '附件',
    // 嵌套对象：diffFields 逐子字段出行，子字段名见 DELIVERY_INFO_LABELS
    deliveryInfo: '交付信息',
    ...Object.fromEntries(
      Object.entries(DELIVERY_INFO_LABELS).map(([k, v]) => [`deliveryInfo.${k}`, v])
    )
  },
  {
    // contractType 已是中文字符串枚举，无需映射
    enumMaps: {
      voidReason: VOID_REASON_NAMES
    }
  }
)

// contractType / 挂靠关系 / status 九态：见 src/config/contractRules.ts
// amount / grossProfit 单位：元
// archiveStatus：待归档/已归档（原件或扫描件任一归档即已归档）
export const mockContracts = [
  {
    id: 1,
    code: 'CT2026001',
    name: '中石化华东智慧管网数字化服务框架合同',
    customerId: 2,
    customerName: '中石化华东分公司',
    signSubjectId: 5013381,
    signSubjectName: '中城工联上海',
    contractType: '框架合同',
    parentId: null,
    amount: 8500000,
    effectiveDate: '2026-07-01',
    expiryDate: '2027-06-30',
    status: '扫描件已归档',
    archiveStatus: '已归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '中石化指定账户',
    terms: '按季度付款，质保期2年',
    renewFlag: '新签',
    grossProfit: 2100000,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（支撑型）',
      mgmtFeeStandard: '按开票金额8%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2026-06-10 10:00:00',
    updateTime: '2026-06-20 16:00:00'
  },
  {
    id: 2,
    code: 'CT2026002',
    name: '国网江苏电力营销系统升级订单合同',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    signSubjectId: 5013405,
    signSubjectName: '杭州佐依',
    contractType: '单项合同',
    parentId: null,
    amount: 6200000,
    effectiveDate: '2026-07-01',
    expiryDate: '2027-03-31',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    terms: '',
    renewFlag: '新签',
    grossProfit: 1500000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（划小模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2026-06-18 14:00:00',
    updateTime: '2026-06-18 14:00:00'
  },
  {
    id: 3,
    code: 'CT2026003',
    name: '南方电网广东配网自动化建设框架合同',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    signSubjectId: 5013376,
    signSubjectName: '中城工联佛山',
    contractType: '单项合同',
    parentId: null,
    amount: 12800000,
    effectiveDate: '2026-06-01',
    expiryDate: '2028-05-31',
    status: '扫描件已归档',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '南网广东指定账户',
    terms: '分期付款，验收后30日内付款',
    renewFlag: '新签',
    grossProfit: 3200000,
    renewMode: '自动顺延一次',
    biddingId: 12,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额6%收取',
      disabilityFund: '否',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2026-05-08 09:30:00',
    updateTime: '2026-06-01 10:00:00'
  },
  {
    id: 4,
    code: 'CT2026004',
    name: '大唐国际发电厂智能巡检机器人采购订单合同',
    customerId: 5,
    customerName: '杭州智联信息服务有限公司',
    contractType: '框架合同',
    parentId: null,
    amount: 4800000,
    effectiveDate: '2026-05-01',
    expiryDate: '2026-12-31',
    status: '审批通过',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐国际指定账户',
    terms: '货到验收付80%，质保期满付20%',
    renewFlag: '新签',
    grossProfit: 960000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '进销类业务',
      mgmtFeeStandard: '按开票金额5%收取',
      disabilityFund: '否'
    },
    createTime: '2026-04-15 11:00:00',
    updateTime: '2026-05-01 09:00:00'
  },
  {
    id: 5,
    code: 'CT2026005',
    name: '华能山东风电场运维支撑服务框架合同',
    customerId: 6,
    customerName: '中石化胜利油田分公司',
    contractType: '框架合同',
    parentId: null,
    amount: 7600000,
    effectiveDate: '2026-04-01',
    expiryDate: '2027-03-31',
    status: '审批通过',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '华能山东指定账户',
    terms: '按月结算，次月15日前付款',
    renewFlag: '新签',
    grossProfit: 1900000,
    renewMode: '自动顺延一次',
    biddingId: 15,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '派遣服务（人事派遣）',
      mgmtFeeStandard: '按开票金额10%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '共同承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2026-03-18 14:20:00',
    updateTime: '2026-03-25 16:00:00'
  },
  {
    id: 6,
    code: 'CT2026006',
    name: '中石化华东智慧管网二期子项建设合同',
    customerId: 2,
    customerName: '中石化华东分公司',
    contractType: '子合同',
    parentId: 1,
    amount: 2600000,
    effectiveDate: '2026-07-10',
    expiryDate: '2027-01-31',
    status: '流程作废',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '中石化指定账户',
    terms: '按里程碑付款',
    renewFlag: '新签',
    grossProfit: 680000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（分包模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '6'
    },
    createTime: '2026-06-23 10:00:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 7,
    code: 'CT2026007',
    name: '中石化华东智慧管网运维范围补充协议',
    customerId: 2,
    customerName: '中石化华东分公司',
    contractType: '增补',
    parentId: 1,
    amount: 1200000,
    effectiveDate: '2026-07-15',
    expiryDate: '2027-06-30',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    terms: '并入上级合同季度结算',
    renewFlag: '新签',
    grossProfit: 300000,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额8%收取',
      disabilityFund: '否'
    },
    createTime: '2026-06-26 15:00:00',
    updateTime: '2026-06-26 15:00:00'
  },
  {
    id: 8,
    code: 'CT2026008',
    name: '国家能源集团宁夏光伏电站接入订单合同',
    customerId: 7,
    customerName: '陕西延长石油集团',
    contractType: '单项合同',
    parentId: null,
    amount: 5400000,
    effectiveDate: '',
    expiryDate: '',
    status: '未提交',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '',
    renewFlag: '新签',
    grossProfit: 1350000,
    renewMode: '一次性合同',
    biddingId: 18,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '进销类业务',
      mgmtFeeStandard: '按开票金额5%收取',
      disabilityFund: '否'
    },
    createTime: '2026-07-02 09:00:00',
    updateTime: '2026-07-02 09:00:00'
  },
  {
    id: 9,
    code: 'CT2025051',
    name: '国投电力甘肃新能源数据平台运维订单合同',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    contractType: '单项合同',
    parentId: null,
    amount: 3800000,
    effectiveDate: '2025-02-01',
    expiryDate: '2025-12-31',
    status: '合同终止',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国投电力指定账户',
    terms: '按月结算',
    renewFlag: '新签',
    grossProfit: 950000,
    renewMode: '一次性合同',
    // 已由合同到期生成过跟进线索（对应线索种子 id=6），标记幂等避免扫描重复生成
    clueGenerated: true,
    generatedClueId: 6,
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '硬转服（结算）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2025-01-08 10:00:00',
    updateTime: '2026-01-02 09:00:00'
  },
  {
    id: 10,
    code: 'CT2025052',
    name: '华电福建燃机电厂DCS改造框架合同',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    contractType: '框架合同',
    parentId: null,
    amount: 6900000,
    effectiveDate: '2025-04-01',
    expiryDate: '2026-03-31',
    status: '合同终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电福建指定账户',
    terms: '分期付款',
    renewFlag: '新签',
    grossProfit: 1720000,
    renewMode: '一次性合同',
    biddingId: 9,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额7%收取',
      disabilityFund: '否'
    },
    createTime: '2025-03-12 14:00:00',
    updateTime: '2025-11-20 16:00:00'
  },
  {
    id: 11,
    code: 'CT2026009',
    name: '南方电网广东配网自动化战略合作备忘录',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    contractType: '备忘录',
    parentId: 3,
    amount: 0,
    effectiveDate: '2026-06-01',
    expiryDate: '2028-05-31',
    status: '合同作废',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    terms: '不涉及金额，指导后续订单',
    renewFlag: '新签',
    grossProfit: 0,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '不涉及',
      disabilityFund: '否'
    },
    createTime: '2026-05-08 10:00:00',
    updateTime: '2026-06-01 10:00:00'
  },
  {
    id: 12,
    code: 'CT2026010',
    name: '三峡新能源海上风电人力支撑框架合同',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    contractType: '框架合同',
    parentId: null,
    amount: 11200000,
    effectiveDate: '2026-03-15',
    expiryDate: '2028-03-14',
    status: '扫描件已归档',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '三峡新能源指定账户',
    terms: '按月结算，人力工时计价',
    renewFlag: '续签',
    grossProfit: 2240000,
    renewMode: '自动顺延一次',
    biddingId: 21,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '派遣服务（人事派遣）',
      mgmtFeeStandard: '按开票金额12%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '共同承担经济补偿'
    },
    createTime: '2026-02-25 09:00:00',
    updateTime: '2026-03-15 09:00:00'
  },
  {
    id: 13,
    code: 'CT2026011',
    name: '国网浙江电力调度系统改造订单合同',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    contractType: '单项合同',
    parentId: null,
    amount: 4300000,
    effectiveDate: '2026-06-20',
    expiryDate: '2027-06-19',
    status: '已提交',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '验收后分两期付款',
    renewFlag: '新签',
    grossProfit: 1070000,
    renewMode: '一次性合同',
    biddingId: 24,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（划小模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2026-06-03 11:00:00',
    updateTime: '2026-06-05 15:00:00'
  },
  {
    id: 14,
    code: 'CT2025053',
    name: '华能山东风电场备品备件供货子合同',
    customerId: 6,
    customerName: '中石化胜利油田分公司',
    contractType: '订单',
    parentId: 5,
    amount: 880000,
    effectiveDate: '2025-08-20',
    expiryDate: '2025-12-31',
    status: '流程作废',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '华能山东指定账户',
    terms: '货到付款',
    renewFlag: '新签',
    grossProfit: 220000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（分包模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '4'
    },
    createTime: '2025-08-08 10:00:00',
    updateTime: '2026-01-02 09:00:00'
  },
  {
    id: 15,
    code: 'CT2026012',
    name: '大唐国际巡检机器人质保范围补充协议',
    customerId: 5,
    customerName: '杭州智联信息服务有限公司',
    contractType: '增补',
    parentId: 4,
    amount: 450000,
    effectiveDate: '2026-06-01',
    expiryDate: '2027-06-01',
    status: '审批通过',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐国际指定账户',
    terms: '一次性付清',
    renewFlag: '新签',
    grossProfit: 120000,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '进销类业务',
      mgmtFeeStandard: '按开票金额5%收取',
      disabilityFund: '否'
    },
    createTime: '2026-05-18 09:00:00',
    updateTime: '2026-06-01 09:00:00'
  },
  {
    id: 16,
    code: 'CT2026013',
    name: '国家能源集团宁夏光伏运维合作备忘录',
    customerId: 7,
    customerName: '陕西延长石油集团',
    contractType: '备忘录',
    parentId: 8,
    amount: 0,
    effectiveDate: '2026-07-05',
    expiryDate: '2027-07-04',
    status: '未提交',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '不涉及金额',
    renewFlag: '新签',
    grossProfit: 0,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '进销类业务',
      mgmtFeeStandard: '不涉及',
      disabilityFund: '否'
    },
    createTime: '2026-07-03 10:00:00',
    updateTime: '2026-07-03 10:00:00'
  },
  {
    id: 17,
    code: 'CT2025054',
    name: '华电福建DCS改造技术服务子合同',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    contractType: '子合同',
    parentId: 10,
    amount: 1300000,
    effectiveDate: '2025-04-20',
    expiryDate: '2025-10-31',
    status: '合同终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电福建指定账户',
    terms: '按阶段付款',
    renewFlag: '新签',
    grossProfit: 320000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额7%收取',
      disabilityFund: '否'
    },
    createTime: '2025-04-08 10:00:00',
    updateTime: '2025-11-20 16:00:00'
  },
  {
    id: 18,
    code: 'CT2026014',
    name: '国网江苏营销系统运维补充协议',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    contractType: '增补',
    parentId: 2,
    amount: 950000,
    effectiveDate: '',
    expiryDate: '',
    status: '已驳回',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    terms: '',
    renewFlag: '新签',
    grossProfit: 240000,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '硬转服（结算）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2026-07-04 11:00:00',
    updateTime: '2026-07-04 11:00:00'
  },
  {
    id: 19,
    code: 'CT2026015',
    name: '中广核广西核电站信息化服务外包框架合同',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    contractType: '框架合同',
    parentId: null,
    amount: 9800000,
    effectiveDate: '2026-04-20',
    expiryDate: '2027-04-19',
    status: '扫描件已归档',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '中广核广西指定账户',
    terms: '按季度付款',
    renewFlag: '新签',
    grossProfit: 2450000,
    renewMode: '自动顺延一次',
    biddingId: 27,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（支撑型）',
      mgmtFeeStandard: '按开票金额9%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2026-03-28 09:00:00',
    updateTime: '2026-04-20 10:00:00'
  },
  {
    id: 20,
    code: 'CT2026016',
    name: '国电投黄河水电光伏电站巡检订单合同',
    customerId: 13,
    customerName: '北京中科软件技术股份有限公司',
    contractType: '单项合同',
    parentId: null,
    amount: 3200000,
    effectiveDate: '2026-06-10',
    expiryDate: '2027-06-09',
    status: '已提交',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '按月结算',
    renewFlag: '新签',
    grossProfit: 800000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（支撑型）',
      mgmtFeeStandard: '按开票金额6%收取',
      disabilityFund: '否'
    },
    createTime: '2026-05-23 14:00:00',
    updateTime: '2026-05-25 15:00:00'
  },
  {
    id: 21,
    code: 'CT2025055',
    name: '中核集团秦山核电培训服务订单合同',
    customerId: 14,
    customerName: '成都天府云计算有限公司',
    contractType: '单项合同',
    parentId: null,
    amount: 1500000,
    effectiveDate: '2025-06-15',
    expiryDate: '2025-12-31',
    status: '审批通过',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '中核秦山指定账户',
    terms: '培训结束一次付清',
    renewFlag: '新签',
    grossProfit: 450000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额5%收取',
      disabilityFund: '否'
    },
    createTime: '2025-05-28 10:00:00',
    updateTime: '2026-01-02 09:00:00'
  },
  {
    id: 22,
    code: 'CT2025056',
    name: '华润电力江苏热电机组检修框架合同',
    customerId: 15,
    customerName: '深圳前海数科信息服务有限公司',
    contractType: '单项合同',
    parentId: null,
    amount: 5600000,
    effectiveDate: '2025-03-01',
    expiryDate: '2026-02-28',
    status: '合同作废',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华润电力指定账户',
    terms: '按检修批次付款',
    renewFlag: '新签',
    grossProfit: 1400000,
    renewMode: '一次性合同',
    biddingId: 6,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '派遣服务（人事派遣）',
      mgmtFeeStandard: '按开票金额8%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '共同承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2025-02-08 09:00:00',
    updateTime: '2026-01-15 16:00:00'
  },
  {
    id: 23,
    code: 'CT2026017',
    name: '国网上海电力储能电站接入订单合同',
    customerId: 16,
    customerName: '中国中车株洲电力机车研究所',
    contractType: '单项合同',
    parentId: null,
    amount: 4100000,
    effectiveDate: '2026-06-28',
    expiryDate: '2027-06-27',
    status: '审批通过',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国网上海指定账户',
    terms: '验收后分期付款',
    renewFlag: '新签',
    grossProfit: 1020000,
    renewMode: '一次性合同',
    biddingId: 30,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（划小模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '6'
    },
    createTime: '2026-06-10 10:00:00',
    updateTime: '2026-06-28 09:00:00'
  },
  {
    id: 24,
    code: 'CT2026018',
    name: '大唐甘肃风电场自营运营服务框架合同',
    customerId: 17,
    customerName: '广铁集团物流信息中心',
    contractType: '框架合同',
    parentId: null,
    amount: 7200000,
    effectiveDate: '2026-03-25',
    expiryDate: '2027-03-24',
    status: '扫描件已归档',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐甘肃指定账户',
    terms: '按季度付款',
    renewFlag: '续签',
    grossProfit: 1800000,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '进销类业务',
      mgmtFeeStandard: '按开票金额11%收取',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动争议由我司处理',
      disputeBearing: '我司承担经济补偿'
    },
    createTime: '2026-03-05 09:00:00',
    updateTime: '2026-03-25 10:00:00'
  },
  {
    id: 25,
    code: 'CT2026019',
    name: '中广核广西信息化服务外包子合同',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    contractType: '子合同',
    parentId: 19,
    amount: 1600000,
    effectiveDate: '2026-05-01',
    expiryDate: '2027-04-19',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    terms: '按里程碑付款',
    renewFlag: '新签',
    grossProfit: 400000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（分包模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2026-04-23 11:00:00',
    updateTime: '2026-04-25 15:00:00'
  },
  {
    id: 26,
    code: 'CT2026020',
    name: '华能江苏燃机电厂运维补充协议',
    customerId: 18,
    customerName: '招商局港口集团深圳分公司',
    contractType: '单项合同',
    parentId: null,
    amount: 750000,
    effectiveDate: '2026-07-01',
    expiryDate: '2027-06-30',
    status: '流程作废',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华能江苏指定账户',
    terms: '按季度付款',
    renewFlag: '新签',
    grossProfit: 180000,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额7%收取',
      disabilityFund: '否'
    },
    createTime: '2026-06-16 09:00:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 27,
    code: 'CT2026021',
    name: '国家电投内蒙古风光储一体化订单合同',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    contractType: '单项合同',
    parentId: null,
    amount: 8900000,
    effectiveDate: '2026-06-15',
    expiryDate: '2027-12-31',
    status: '审批通过',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国家电投内蒙古指定账户',
    terms: '分三期付款',
    renewFlag: '新签',
    grossProfit: 2220000,
    renewMode: '一次性合同',
    biddingId: 33,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '现代服务（人事服务）',
      mgmtFeeStandard: '按开票金额6%收取',
      disabilityFund: '否'
    },
    createTime: '2026-05-28 09:00:00',
    updateTime: '2026-06-15 10:00:00'
  },
  {
    id: 28,
    code: 'CT2026022',
    name: '南方电网云南边远地区供电服务外包框架合同',
    customerId: 20,
    customerName: '平安科技深圳研发中心',
    contractType: '单项合同',
    parentId: null,
    amount: 6400000,
    effectiveDate: '',
    expiryDate: '',
    status: '已驳回',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '',
    renewFlag: '新签',
    grossProfit: 1600000,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（支撑型）',
      mgmtFeeStandard: '按开票金额9%收取',
      disabilityFund: '是'
    },
    createTime: '2026-07-06 10:00:00',
    updateTime: '2026-07-06 10:00:00'
  },
  {
    id: 29,
    code: 'CT2024088',
    name: '国网安徽电力老旧计量装置改造框架合同',
    // 续标链路（合同 29 → 线索 60 → 商机 213）同一客户：客户档案 51
    customerId: 51,
    customerName: '国家电网安徽电力公司',
    contractType: '单项合同',
    parentId: null,
    amount: 3500000,
    effectiveDate: '2024-06-01',
    expiryDate: '2025-05-31',
    status: '审批通过',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国网安徽指定账户',
    terms: '按批次结算',
    renewFlag: '新签',
    grossProfit: 870000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '硬转服（结算）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    createTime: '2024-05-08 09:00:00',
    updateTime: '2025-06-02 09:00:00'
  },
  {
    id: 30,
    code: 'CT2025057',
    name: '华电内蒙古煤电机组超低排放改造订单合同',
    customerId: 22,
    customerName: '三一重工股份有限公司',
    contractType: '单项合同',
    parentId: null,
    amount: 4700000,
    effectiveDate: '2025-08-01',
    expiryDate: '2026-07-31',
    status: '合同终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电内蒙古指定账户',
    terms: '分期付款',
    renewFlag: '新签',
    grossProfit: 1180000,
    renewMode: '一次性合同',
    biddingId: 3,
    archiveOriginal: '是',
    archiveScan: '是',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（划小模式）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '6'
    },
    createTime: '2025-07-12 09:00:00',
    updateTime: '2026-02-10 16:00:00'
  }
]

// 挂靠场景种子（id 31-45）：覆盖框架/单项/子合同下的各类下级合同与九种状态
// [类型, 上级合同 id, 状态, 原件归档, 扫描件归档]；上级合同须满足 CONTRACT_PARENT_TYPES
// 客户/甲方单元随上级合同（下级合同与上级合同同属一个客户），在下方统一对齐
const contractScenarios = [
  ['子合同', 12, '扫描件已归档', '是', '是'],
  ['订单', 12, '审批通过', '否', '否'],
  ['订单', 31, '审批中', '否', '否'],
  ['附件', 12, '审批通过', '是', '否'],
  ['增补', 12, '审批通过', '否', '否'],
  ['子合同', 24, '已提交', '否', '否'],
  ['订单', 24, '扫描件已归档', '是', '是'],
  ['增补', 3, '扫描件已归档', '是', '是'],
  ['附件', 3, '未提交', '否', '否'],
  ['备忘录', 19, '已驳回', '否', '否'],
  ['增补', 31, '审批通过', '否', '否'],
  ['订单', 19, '合同终止', '是', '否'],
  ['附件', 31, '审批通过', '否', '否'],
  ['备忘录', 46, '流程作废', '否', '否'],
  ['增补', 46, '合同作废', '否', '否']
]
const SCENARIO_NAME = {
  子合同: '区域实施子合同',
  订单: '年度服务订单',
  附件: '服务清单附件',
  增补: '服务范围增补协议',
  备忘录: '项目合作备忘录'
}

mockContracts.push(
  ...contractScenarios.map(
    ([contractType, parentId, status, archiveOriginal, archiveScan], index) => ({
      ...mockContracts[index % 15],
      id: index + 31,
      // code 不在此处赋值：统一由文件末尾的 stampBizCode 按 id + createTime 派生，避免两套编号规则

      name: `${SCENARIO_NAME[contractType]}${index + 1}`,
      contractType,
      parentId,
      // 附件/备忘录无独立金额
      amount: ['附件', '备忘录'].includes(contractType) ? 0 : (120 + index * 45) * 10000,
      grossProfit: ['附件', '备忘录'].includes(contractType) ? 0 : (30 + index * 11) * 10000,
      status,
      archiveOriginal,
      archiveScan,
      archiveStatus: archiveOriginal === '是' || archiveScan === '是' ? '已归档' : '待归档',
      // 下级合同也允许关联招投标项目（一个项目可关联多份收入合同）；演示种子不预置关联
      biddingId: null,
      effectiveDate: `2026-0${(index % 6) + 1}-20`,
      expiryDate: `2027-0${(index % 6) + 1}-19`,
      ownerId: (index % 5) + 1,
      ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
      createTime: `2026-0${(index % 6) + 1}-10 09:00:00`,
      updateTime: '2026-07-10 09:00:00'
    })
  )
)

// 中石化集团（customerId=1）集团框架合同，供客户详情"合同"展示
mockContracts.push({
  id: 46,
  code: 'CT2026046',
  name: '中石化集团数字化转型战略框架合同',
  customerId: 1,
  customerName: '中石化集团有限公司',
  contractType: '框架合同',
  parentId: null,
  amount: 26000000,
  effectiveDate: '2026-07-10',
  expiryDate: '2028-07-09',
  status: '扫描件已归档',
  archiveStatus: '已归档',
  ownerId: 1,
  ownerName: '超级管理员',
  paymentAccount: '中石化集团指定账户',
  terms: '按里程碑付款，质保期2年',
  renewFlag: '新签',
  grossProfit: 6200000,
  renewMode: '到期重新签订',
  biddingId: null,
  archiveOriginal: '是',
  archiveScan: '是',
  deliveryCategory: '支撑型/自营型',
  deliveryInfo: {
    businessType: '服务外包（支撑型）',
    mgmtFeeStandard: '按开票金额8%收取',
    disabilityFund: '是',
    safetyAgreementMode: '协议约定',
    safetyHandling: '安全事故由我司处理',
    safetyBearing: '我司承担经济补偿',
    disputeAgreementMode: '协议约定',
    disputeHandling: '劳动争议由我司处理',
    disputeBearing: '我司承担经济补偿'
  },
  createTime: '2026-06-25 10:00:00',
  updateTime: '2026-07-10 16:00:00'
})

// 无合同报备数据只存在于「无合同报备审批」，合同主表不再承载（原 id 47-49 种子已移除）

// 专用作废合同种子：承载「审批中 / 草稿」两种作废前状态，避免占用既有演示样本
// 实际置「已作废」在下方 VOID_CONTRACT_SEEDS 的 normalize 环节统一完成
mockContracts.push(
  {
    id: 50,
    code: 'CT2026050',
    name: '中海油天津化工研究院实验数据管理平台采购合同',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    contractType: '单项合同',
    parentId: null,
    amount: 2680000,
    effectiveDate: '',
    expiryDate: '',
    status: '合同作废',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    terms: '分三期支付，验收后付尾款 20%',
    renewFlag: '新签',
    grossProfit: 620000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '硬转服（结算）',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    expectedSignDate: '2026-09-15',
    createTime: '2026-08-05 10:20:00',
    updateTime: '2026-08-14 15:40:00'
  },
  {
    id: 51,
    code: 'CT2026051',
    name: '大唐新能源甘肃分公司风机监控系统运维合同',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    contractType: '单项合同',
    parentId: null,
    amount: 840000,
    effectiveDate: '',
    expiryDate: '',
    status: '流程作废',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    terms: '按季度结算，响应时效 4 小时',
    renewFlag: '新签',
    grossProfit: 190000,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '派遣服务（人事派遣）',
      mgmtFeeStandard: '按开票金额6%收取',
      disabilityFund: '否'
    },
    expectedSignDate: '2026-09-30',
    createTime: '2026-08-08 14:10:00',
    updateTime: '2026-08-15 09:30:00'
  }
)

// 中标项目签约合同（id 52-55）：承接这些项目下的履约保证金（费用 11/22/26/29 改挂于此）。
// 客户须与项目所属客户一致（中标即签约）；以合同 4（审批通过的顶层框架合同）为模板、下方覆盖为单项合同，
// 合同内容与业务类型按建设项目重写，其余通用字段在「新字段口径补种」统一补齐。
// 每条 [id, 招投标id, 客户id, 客户名, 合同名, 金额(元), 生效日]
const WIN_CONTRACT_SEEDS = [
  [52, 3, 22, '三一重工股份有限公司', '苏州园区智慧安防建设合同', 2600000, '2026-07-01'],
  [53, 8, 12, '大唐新能源甘肃分公司', '扬州港智慧调度系统建设合同', 7400000, '2026-06-15'],
  [54, 17, 3, '国家电网江苏电力公司', '冀北储能电站管理系统建设合同', 6200000, '2026-06-15'],
  [
    55,
    28,
    32,
    '西安隆基绿能科技股份有限公司',
    '国电投上海光伏运维平台建设合同',
    4600000,
    '2026-06-20'
  ]
]
const winContractTpl = mockContracts.find((c) => c.id === 4)
mockContracts.push(
  ...WIN_CONTRACT_SEEDS.map(([id, biddingId, customerId, customerName, name, amount, eff]) => ({
    ...winContractTpl,
    deliveryInfo: { ...winContractTpl.deliveryInfo, businessType: '服务外包（支撑型）' },
    terms: '按建设里程碑分期付款，终验后付至 95%，质保期满付清尾款',
    id,
    // code 由文件末尾 stampBizCode 统一派生
    code: undefined,
    name,
    customerId,
    customerName,
    contractType: '单项合同',
    parentId: null,
    amount,
    grossProfit: Math.round(amount * 0.2),
    effectiveDate: eff,
    expiryDate: `${Number(eff.slice(0, 4)) + 1}${eff.slice(4)}`,
    biddingId,
    paymentAccount: `${customerName}指定账户`,
    createTime: `${eff} 10:00:00`,
    updateTime: `${eff} 10:00:00`
  }))
)

// 已审批通过的子合同/备忘录样例：审批单和节点历史由 contractFlow 按合同状态自动派生
const APPROVED_RELATED_CONTRACT_SEEDS = [
  {
    id: 56,
    parentId: 1,
    contractType: '子合同',
    name: '中石化华东智慧管网数据采集子合同',
    amount: 2400000,
    grossProfit: 480000,
    terms: '服务内容：智慧管网数据采集与接口联调；按项目里程碑验收付款',
    createTime: '2026-08-12 09:00:00'
  },
  {
    id: 57,
    parentId: 4,
    contractType: '子合同',
    name: '大唐国际智能巡检系统实施子合同',
    amount: 1650000,
    grossProfit: 330000,
    terms: '服务内容：巡检机器人部署及现场培训；验收后按合同约定付款',
    createTime: '2026-08-18 10:00:00'
  },
  {
    id: 58,
    parentId: 1,
    contractType: '备忘录',
    name: '中石化华东智慧管网联合运维备忘录',
    amount: 0,
    grossProfit: 0,
    terms: '双方就智慧管网联合运维及后续合作方向达成备忘',
    createTime: '2026-08-20 14:00:00'
  },
  {
    id: 59,
    parentId: 3,
    contractType: '备忘录',
    name: '南方电网配网自动化技术合作备忘录',
    amount: 0,
    grossProfit: 0,
    terms: '双方就配网自动化技术交流与试点合作达成备忘',
    createTime: '2026-08-22 11:00:00'
  }
]
mockContracts.push(
  ...APPROVED_RELATED_CONTRACT_SEEDS.map((seed) => {
    const parent = mockContracts.find((contract) => contract.id === seed.parentId)
    return {
      ...parent,
      ...seed,
      code: undefined,
      status: '审批通过',
      archiveStatus: '待归档',
      archiveOriginal: '否',
      archiveScan: '否',
      paymentAccount: '',
      renewFlag: '新签',
      renewMode: '无',
      biddingId: null,
      effectiveDate: '2026-09-01',
      expiryDate: '2027-08-31',
      updateTime: seed.createTime
    }
  })
)

// ==================== 新字段口径补种 ====================
// 下级合同与上级合同同属一个客户：按上级合同对齐客户（场景种子是从任意记录展开的，客户不一定一致）
// 扩充合同样本：沿用真实客户与商机引用，保留状态/归档字段口径。
for (let i = 0; i < 20; i++) {
  const base = mockContracts[i % mockContracts.length]
  // 复用模板自身已验证的客户外键，避免造出悬空 customerId 或沿用旧名称配新 ID。
  const customerId = base.customerId
  const createTime = `2026-09-${String((i % 20) + 1).padStart(2, '0')} 11:00:00`
  // 归档字段由状态派生：审批未通过不可能已归档；archiveStatus 与原件/扫描件标志同口径（见 :1267）
  const status = i % 3 === 0 ? '审批中' : '审批通过'
  const archiveOriginal = status === '审批中' ? '否' : base.archiveOriginal
  const archiveScan = status === '审批中' ? '否' : base.archiveScan
  mockContracts.push({
    ...base,
    id: 300 + i,
    // 样本不挂上级：模板若是须挂靠的类型（子合同/订单/增补等）改为单项合同，否则违反挂靠规则
    contractType: needsParentContract(base.contractType) ? '单项合同' : base.contractType,
    customerId,
    customerName: base.customerName,
    opportunityId: null,
    parentId: null,
    renewSourceId: null,
    name: [
      '园区运维服务合同',
      '港口设备智能化改造合同',
      '人才服务平台建设合同',
      '新能源运营支持合同'
    ][i % 4],
    contractNo: `HT-EXP-${String(i + 1).padStart(3, '0')}`,
    // 状态须落在九态内（见 contractRules.CONTRACT_STATUSES）；「已生效」是旧五态口径
    status,
    archiveOriginal,
    archiveScan,
    archiveStatus: archiveOriginal === '是' || archiveScan === '是' ? '已归档' : '待归档',
    createTime,
    updateTime: createTime
  })
}

mockContracts.forEach((c) => {
  if (c.parentId == null) return
  const parent = mockContracts.find((p) => p.id === c.parentId)
  if (parent) {
    c.customerId = parent.customerId
    c.customerName = parent.customerName
  }
})

// 市场人员轮换池（系统用户 id：赵六/吴强峰/郑晓阳 市场部，郑十/赵敏敏 销售部）
const MARKET_USER_POOL = [5, 18, 19, 12, 15]
// 归档人轮换池（系统用户 id，复用已核实存在的人员；与市场人员错位，避免同一人身兼两职）
const ARCHIVIST_POOL = [12, 15, 18, 5, 19]
// 经办部门 / 交付部门轮换池（组织架构部门 id）
const HANDLER_DEPT_POOL = [[22], [33], [22, 33], [2], [3]]
const DELIVERY_DEPT_POOL = [[21], [23], [21, 41], [41], [23, 24]]
const PM_POOL = ['刘建军', '陈思远', '黄志强', '周晓梅', '吴国栋', '杨海峰']
const CONTACT_POOL = ['王立新', '张海燕', '李国华', '赵文杰', '孙静怡', '钱伟明']
// 我方合同主体轮换池：id/名称照抄 contractSubject.ts 种子（顶层不调跨模块函数，防循环依赖 TDZ）
const SIGN_SUBJECT_POOL = [
  [5013405, '杭州佐依'],
  [5013387, '人才浙江淮安'],
  [5013383, '中城工联成都'],
  [5013381, '中城工联上海'],
  [5013376, '中城工联佛山'],
  [5013375, '人才浙江徐州']
]
mockContracts.forEach((c, i) => {
  // 我方合同主体编排必填：历史种子只有前几份有值，详情一片「-」、编辑被必填拦下
  if (c.signSubjectId == null) {
    const [sid, sname] = SIGN_SUBJECT_POOL[i % SIGN_SUBJECT_POOL.length]
    c.signSubjectId = sid
    c.signSubjectName = sname
  }
  const marketUserId = c.marketUserId ?? MARKET_USER_POOL[i % MARKET_USER_POOL.length]
  c.marketUserId = marketUserId
  // 归档人编排必填：存量种子按人员池轮换补齐
  c.archivistId = c.archivistId ?? ARCHIVIST_POOL[i % ARCHIVIST_POOL.length]
  c.handlerDeptIds = c.handlerDeptIds ?? HANDLER_DEPT_POOL[i % HANDLER_DEPT_POOL.length]
  c.deliveryDeptIds = c.deliveryDeptIds ?? DELIVERY_DEPT_POOL[i % DELIVERY_DEPT_POOL.length]
  c.projectManager = c.projectManager ?? (i % 4 === 3 ? '' : PM_POOL[i % PM_POOL.length])
  c.partyAContractNo =
    c.partyAContractNo ?? (i % 3 === 0 ? `JF-2026-${String(c.id).padStart(4, '0')}` : '')
  c.customerContact = c.customerContact ?? CONTACT_POOL[i % CONTACT_POOL.length]
  c.customerPhone = c.customerPhone ?? `139${String(10000000 + c.id * 7919).slice(-8)}`
  // 续签方式口径统一为三选一，历史值「到期重新签订」归为「无」
  if (!['无', '一次性合同', '自动顺延一次'].includes(c.renewMode)) c.renewMode = '无'
  c.renewMonths = c.renewMode === '自动顺延一次' ? (c.renewMonths ?? 12) : null
  // 备注：选填，演示数据每 2 份合同给 1 条，保留「未填写」形态
  c.remark =
    c.remark ||
    (c.id % 2
      ? [
          '按月结算，次月 10 日前对账',
          '含驻场人员年度体检费用',
          '甲方要求季度服务评审',
          '续约条款以补充协议为准'
        ][c.id % 4]
      : '')
  c.attachments =
    c.attachments ??
    (c.status === '未提交' ? [] : [{ name: `${c.name}.pdf`, size: 1024 + c.id * 37 }])
  c.archiveScan = c.archiveScan || '否'
  c.archiveOriginal = c.archiveOriginal || '否'
  // 合同内容技术标准服务要求必填：历史种子多为付款条款文案，补上项目概要
  if (!c.terms || c.terms.length < 12) {
    c.terms = `服务内容：${c.name}；员工岗位：项目经理、实施工程师；项目人数：${(c.id % 6) + 2}人；服务地：客户现场${c.terms ? `；${c.terms}` : ''}`
  }
  // 已废弃字段：需法务审核改为审批流固定节点
  delete c.legalReview
})

// ==================== 交付信息补种（按 2026-10 字段表） ====================
// 历史种子只铺了少数几项，详情改为与表单同一编排后，编排必填项大面积显示「-」。
// 这里按合同 id 轮换补齐「当前可见的必填项」，已有值不覆盖（唯一例外：支撑型锁定业务类型强制风险金为「是」，同表单 riskFundLocked）；子字段只在父字段命中出现条件时才补，
// 防止补出被联动隐藏的残留值。选项与 deliveryOptions.ts 同口径（mock 不 import views，故内联，
// 探针 probe/delivery-detail 按 deliveryOptions 校验取值落在选项内）。
const D_YES_NO = ['是', '否']
const D_AGREEMENT = ['协议约定', '会议纪要约定', '口头约定']
const D_SAFE = ['安全事故由客户介入处理', '安全事故由我司处理']
const D_BEARING = ['客户承担经济补偿', '共同承担经济补偿', '我司承担经济补偿', '下游承担']
const D_TORT = ['职务侵权由客户介入处理', '职务侵权由我司处理']
const D_INVOICE_CONTENT = ['技术服务费', '劳务费', '咨询服务费', '软件开发费']
const D_EXEMPT = ['我司标准模版', '已报审过版本', '已签订备忘录', '框架协议下的子合同']
const D_RISK_LOCKED = ['服务外包（全风险）', '服务外包（岗位外包）', '服务外包（业务外包）']
const D_SUPPORT = {
  invoiceTaxRate: ['6%', '9%', '13%', '3%'],
  taxStandard: ['服务管理费', '代收代付费', '开票金额'],
  disputeHandling: ['劳动争议由客户介入处理', '劳动争议由我司处理']
}
const D_TIGHT = {
  invoiceType: ['增值税专用发票', '增值税普通发票'],
  feeBase: ['回款金额（含税）', '回款金额（不含税）', '开票金额（含税）', '开票金额（不含税）'],
  disputeHandling: ['劳动纠纷由客户介入处理', '劳动纠纷由我司处理'],
  settleMode: ['劳务公司出款', '内部承包模式', '灵活用工出款', '发工资', '小法人结算']
}
const pick = (arr, n) => arr[n % arr.length]
const blank = (v) => v === undefined || v === null || v === ''
/** 仅在为空时写入 */
function fillIfBlank(info, key, value) {
  if (blank(info[key])) info[key] = value
}
/** 两类共有字段：垫资金额/期限/利息、安全/劳动争议/职务侵权、风险金、预留、合同修改之处、法审 */
function fillDeliveryCommon(c, info, disputeOptions) {
  const n = c.id
  fillIfBlank(info, 'allowAdvance', n % 4 === 0 ? '是' : '否')
  if (info.allowAdvance === '是') {
    fillIfBlank(info, 'maxAdvanceAmount', 300000 + (n % 5) * 100000)
    fillIfBlank(info, 'advancePeriod', (n % 3) + 2)
    fillIfBlank(info, 'advanceInterest', '按年化 4.35% 按日计息，随回款结清')
  }
  fillIfBlank(info, 'safetyAgreementMode', pick(D_AGREEMENT, n))
  fillIfBlank(info, 'safetyHandling', pick(D_SAFE, n))
  fillIfBlank(info, 'safetyBearing', pick(D_BEARING, n))
  fillIfBlank(info, 'disputeAgreementMode', pick(D_AGREEMENT, n + 1))
  fillIfBlank(info, 'disputeHandling', pick(disputeOptions, n))
  fillIfBlank(info, 'disputeBearing', pick(D_BEARING, n + 1))
  fillIfBlank(info, 'tortAgreementMode', pick(D_TORT, n))
  fillIfBlank(info, 'tortHandling', pick(D_AGREEMENT, n + 2))
  fillIfBlank(info, 'tortBearing', pick(D_BEARING, n + 2))
  fillIfBlank(info, 'riskFundAccrue', n % 3 === 0 ? '否' : '是')
  if (info.riskFundAccrue === '是') {
    fillIfBlank(info, 'riskFundMode', n % 2 ? '收入金额' : '人数')
    fillIfBlank(info, 'riskFundStandard', info.riskFundMode === '人数' ? 200 : 1.5)
  }
  fillIfBlank(info, 'hasReserve', n % 5 === 0 ? '是' : '否')
  if (info.hasReserve === '是') {
    fillIfBlank(info, 'reserveBase', '合同总金额')
    fillIfBlank(info, 'reserveRatio', '5%')
  }
  fillIfBlank(
    info,
    'contractChanges',
    n % 3 === 0
      ? '<p>无修改，采用我司标准模版</p>'
      : '<p>1. 付款节点调整为按季度结算</p><p>2. 违约金比例由 5% 调整为 3%</p>'
  )
  fillIfBlank(info, 'legalOpinion', n % 2 ? '是' : '否')
  if (info.legalOpinion === '是') {
    if (!Array.isArray(info.legalOpinionFile) || !info.legalOpinionFile.length) {
      info.legalOpinionFile = [{ name: `法务报审意见-${c.name}.pdf`, size: 300 + n * 11 }]
    }
  } else if (info.legalOpinion === '否') {
    fillIfBlank(info, 'legalExemptReason', pick(D_EXEMPT, n))
  }
}

/** 支撑型/自营型独有字段 */
function fillDeliverySupport(c, info) {
  const n = c.id
  fillIfBlank(info, 'invoiceTaxRate', pick(D_SUPPORT.invoiceTaxRate, n))
  fillIfBlank(info, 'customerTaxRate', pick(['6', '9', '13'], n))
  fillIfBlank(info, 'taxStandard', pick(D_SUPPORT.taxStandard, n))
  fillIfBlank(info, 'invoiceContent', pick(D_INVOICE_CONTENT, n))
  fillIfBlank(info, 'mgmtFeeStandard', `按开票金额${(n % 4) + 5}%收取`)
  fillIfBlank(info, 'disabilityFund', n % 2 ? '是' : '否')
  if (info.disabilityFund === '是')
    fillIfBlank(info, 'disabilityFundRule', '按当地残保金标准随服务费收取')
  // 工会费/招聘费表单默认「否」
  fillIfBlank(info, 'unionFee', '否')
  fillIfBlank(info, 'recruitFee', '否')
  if (info.allowAdvance === '是') {
    fillIfBlank(info, 'advanceForm', n % 8 === 0 ? '协议垫资' : '非协议垫资')
    if (
      info.advanceForm === '协议垫资' &&
      (!Array.isArray(info.advanceConfirmFile) || !info.advanceConfirmFile.length)
    ) {
      info.advanceConfirmFile = [{ name: `垫资函-${c.name}.pdf`, size: 260 + n * 7 }]
    }
  }
}

/** 紧密型独有字段（非国企组取自客户档案、读取时派生，不在此补） */
function fillDeliveryTight(c, info) {
  const n = c.id
  fillIfBlank(info, 'invoiceType', pick(D_TIGHT.invoiceType, n))
  fillIfBlank(info, 'customerTaxRate', pick(['6', '9'], n))
  fillIfBlank(info, 'taxStandard', pick(D_TIGHT.feeBase, n))
  fillIfBlank(info, 'invoiceContent', pick(D_INVOICE_CONTENT, n + 1))
  fillIfBlank(info, 'mgmtFeeStandard', pick(D_TIGHT.feeBase, n + 1))
  fillIfBlank(info, 'mgmtFeeRate', String((n % 4) + 3))
  fillIfBlank(info, 'disabilityFund', n % 2 ? '是' : '否')
  // 紧密型残保金收取规则常显必填
  fillIfBlank(
    info,
    'disabilityFundRule',
    info.disabilityFund === '是' ? '按当地残保金标准随服务费收取' : '不收取'
  )
  fillIfBlank(info, 'settleMode', pick(D_TIGHT.settleMode, n))
}

mockContracts.forEach((c) => {
  if (c.deliveryCategory !== '支撑型/自营型' && c.deliveryCategory !== '紧密型') return
  // 模板展开的种子共用同一个 deliveryInfo 引用，先拷贝再补，防止补一份改一片
  const info = { ...(c.deliveryInfo || {}) }
  if (c.deliveryCategory === '紧密型') {
    fillDeliveryCommon(c, info, D_TIGHT.disputeHandling)
    fillDeliveryTight(c, info)
  } else {
    // 全风险/岗位外包/业务外包时风险金锁定为「是」（与表单 riskFundLocked 同口径），
    // 须在补共有字段前定下，计提方式/标准才会随之补上
    if (D_RISK_LOCKED.includes(info.businessType)) info.riskFundAccrue = '是'
    fillDeliveryCommon(c, info, D_SUPPORT.disputeHandling)
    fillDeliverySupport(c, info)
  }
  c.deliveryInfo = info
})

let nextContractId = 60

// 收款计划（status：待收款/已收款/已逾期）
export const mockPayments = [
  {
    id: 1,
    contractId: 1,
    planAmount: 2550000,
    planDate: '2026-09-30',
    actualAmount: 2550000,
    actualDate: '2026-09-28',
    status: '已收款',
    remark: '第一笔款项'
  },
  {
    id: 2,
    contractId: 1,
    planAmount: 2550000,
    planDate: '2026-12-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '第二笔款项'
  },
  {
    id: 3,
    contractId: 1,
    planAmount: 3400000,
    planDate: '2027-03-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '第三笔款项'
  },
  {
    id: 4,
    contractId: 3,
    planAmount: 6400000,
    planDate: '2026-09-30',
    actualAmount: 6400000,
    actualDate: '2026-09-25',
    status: '已收款',
    remark: '首期验收款'
  },
  {
    id: 5,
    contractId: 3,
    planAmount: 6400000,
    planDate: '2027-03-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '二期款'
  },
  {
    id: 6,
    contractId: 4,
    planAmount: 3840000,
    planDate: '2026-06-30',
    actualAmount: 3840000,
    actualDate: '2026-06-28',
    status: '已收款',
    remark: '验收款80%'
  },
  {
    id: 7,
    contractId: 4,
    planAmount: 960000,
    planDate: '2027-01-15',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '质保金20%'
  },
  {
    id: 8,
    contractId: 5,
    planAmount: 630000,
    planDate: '2026-05-15',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '4月人力服务费逾期未收'
  },
  {
    id: 9,
    contractId: 5,
    planAmount: 630000,
    planDate: '2026-06-15',
    actualAmount: 630000,
    actualDate: '2026-06-14',
    status: '已收款',
    remark: '5月人力服务费'
  },
  {
    id: 10,
    contractId: 9,
    planAmount: 1900000,
    planDate: '2025-07-15',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '上半年运维费逾期'
  },
  {
    id: 11,
    contractId: 9,
    planAmount: 1900000,
    planDate: '2026-01-15',
    actualAmount: 1900000,
    actualDate: '2026-01-10',
    status: '已收款',
    remark: '下半年运维费'
  },
  {
    id: 12,
    contractId: 12,
    planAmount: 2800000,
    planDate: '2026-06-30',
    actualAmount: 2800000,
    actualDate: '2026-06-29',
    status: '已收款',
    remark: '一季度人力费'
  },
  {
    id: 13,
    contractId: 12,
    planAmount: 2800000,
    planDate: '2026-09-30',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '二季度人力费'
  },
  {
    id: 14,
    contractId: 19,
    planAmount: 2450000,
    planDate: '2026-07-31',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '二季度服务费逾期'
  },
  {
    id: 15,
    contractId: 23,
    planAmount: 2050000,
    planDate: '2026-09-30',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '首期接入款'
  },
  {
    id: 16,
    contractId: 24,
    planAmount: 1800000,
    planDate: '2026-06-30',
    actualAmount: 1800000,
    actualDate: '2026-06-25',
    status: '已收款',
    remark: '一季度托管费'
  }
]

// 发票记录（status：待开票/已开票/已作废）
export const mockInvoices = [
  {
    id: 1,
    contractId: 1,
    invoiceNo: 'INV202606001',
    amount: 2550000,
    invoiceDate: '2026-09-25',
    taxRate: 0.06,
    status: '已开票',
    remark: '第一期发票'
  },
  {
    id: 2,
    contractId: 1,
    invoiceNo: '',
    amount: 3400000,
    invoiceDate: '',
    taxRate: 0.06,
    status: '待开票',
    remark: '第三期待开票'
  },
  {
    id: 3,
    contractId: 3,
    invoiceNo: 'INV202609010',
    amount: 6400000,
    invoiceDate: '2026-09-26',
    taxRate: 0.13,
    status: '已开票',
    remark: '设备货物增值税专用发票'
  },
  {
    id: 4,
    contractId: 4,
    invoiceNo: 'INV202606020',
    amount: 3840000,
    invoiceDate: '2026-06-29',
    taxRate: 0.13,
    status: '已开票',
    remark: '机器人采购专用发票'
  },
  {
    id: 5,
    contractId: 5,
    invoiceNo: 'INV202605008',
    amount: 630000,
    invoiceDate: '2026-05-20',
    taxRate: 0.06,
    status: '已作废',
    remark: '税号有误已作废重开'
  },
  {
    id: 6,
    contractId: 5,
    invoiceNo: 'INV202605009',
    amount: 630000,
    invoiceDate: '2026-05-22',
    taxRate: 0.06,
    status: '已开票',
    remark: '人力服务费专用发票（重开）'
  },
  {
    id: 7,
    contractId: 9,
    invoiceNo: 'INV202601005',
    amount: 1900000,
    invoiceDate: '2026-01-12',
    taxRate: 0.06,
    status: '已开票',
    remark: '运维服务普通发票'
  },
  {
    id: 8,
    contractId: 12,
    invoiceNo: 'INV202606030',
    amount: 2800000,
    invoiceDate: '2026-06-30',
    taxRate: 0.09,
    status: '已开票',
    remark: '人力外包服务专用发票'
  },
  {
    id: 9,
    contractId: 12,
    invoiceNo: '',
    amount: 2800000,
    invoiceDate: '',
    taxRate: 0.09,
    status: '待开票',
    remark: '二季度待开票'
  },
  {
    id: 10,
    contractId: 19,
    invoiceNo: 'INV202607011',
    amount: 2450000,
    invoiceDate: '2026-07-05',
    taxRate: 0.06,
    status: '已作废',
    remark: '开票金额错误已作废'
  },
  {
    id: 11,
    contractId: 23,
    invoiceNo: '',
    amount: 2050000,
    invoiceDate: '',
    taxRate: 0.13,
    status: '待开票',
    remark: '首期接入款待开票'
  },
  {
    id: 12,
    contractId: 24,
    invoiceNo: 'INV202606040',
    amount: 1800000,
    invoiceDate: '2026-06-27',
    taxRate: 0.06,
    status: '已开票',
    remark: '运营托管服务普通发票'
  }
]

// 负责人 ID 按姓名对齐真实用户档案：种子里 ownerId 与 ownerName 是两条独立写法
// （批量生成器更是 `(index % 5) + 1` 配一张固定姓名数组），不对齐会让负责人工号列显示他人工号
{
  let nextId = Math.max(...mockContracts.map((contract) => contract.id)) + 1
  for (const contractType of ['单项合同', '框架合同', '子合同', '订单', '备忘录', '附件', '增补']) {
    const matching = mockContracts.filter((contract) => contract.contractType === contractType)
    const template = matching[0]
    for (let index = matching.length; index < 10; index++) {
      mockContracts.push({
        ...template,
        id: nextId++,
        code: '',
        name: `${template.name}（${contractType}样本${index + 1}）`,
        remark: `${contractType}业务演示合同，关联客户、商机及履约信息齐全。`,
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 10:00:00`
      })
    }
  }
  for (const status of [
    '未提交',
    '已提交',
    '审批中',
    '审批通过',
    '扫描件已归档',
    '已驳回',
    '流程作废',
    '合同作废',
    '合同终止'
  ]) {
    const matching = mockContracts.filter((contract) => contract.status === status)
    const template = matching[0] || mockContracts[0]
    for (let index = matching.length; index < 10; index++) {
      mockContracts.push({
        ...template,
        id: nextId++,
        code: '',
        name: `${template.name}（${status}样本${index + 1}）`,
        status,
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 11:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 11:00:00`
      })
    }
  }
  const renewalSources = mockContracts.filter(
    (contract) =>
      ['审批通过', '扫描件已归档'].includes(contract.status) && contract.renewSourceId == null
  )
  // 续签期限：从原合同有效到期日（含顺延）次日起顺推一年；原合同缺到期日时沿用原日期
  const renewalTerm = (source) => {
    const due = source.extendedExpiryDate || source.expiryDate
    const base = due ? new Date(`${due}T00:00:00Z`) : null
    if (!base || Number.isNaN(base.getTime())) {
      return { effectiveDate: source.effectiveDate, expiryDate: source.expiryDate }
    }
    const start = new Date(base.getTime() + 86400000)
    const end = new Date(start)
    end.setUTCFullYear(end.getUTCFullYear() + 1)
    end.setUTCDate(end.getUTCDate() - 1)
    const fmt = (d) => d.toISOString().slice(0, 10)
    return { effectiveDate: fmt(start), expiryDate: fmt(end) }
  }
  // 续签演示合同以原合同为底：合同类型、上级合同、经办人、客户、甲方经营单元沿用原合同，
  // 期限接在原合同之后；甲方合同编号、附件与流程/归档/作废/线索等状态字段重置
  // （原先照抄子合同模板，会显示成子合同并挂到无关的上级合同）
  let renewalIndex = 0
  for (const status of ['未提交', '审批中', '审批通过']) {
    for (let index = 0; index < 10; index++) {
      const source = renewalSources[renewalIndex++]
      if (!source) break
      const id = nextId++
      mockContracts.push({
        ...source,
        id,
        code: '',
        name: `${source.name}（续签合同${index + 1}）`,
        ...renewalTerm(source),
        partyAContractNo: '',
        // contractNo 只有部分样本带，原合同没有时不额外落键，免得编辑时比出伪变更
        ...(source.contractNo != null ? { contractNo: '' } : {}),
        attachments: [],
        biddingId: null,
        renewSourceId: source.id,
        renewFlag: '续签',
        status,
        pendingAction: null,
        archiveStatus: '待归档',
        archiveOriginal: '否',
        archiveScan: '否',
        voidReason: null,
        voidReasonDesc: '',
        terminateReason: '',
        clueGenerated: false,
        extendedExpiryDate: null,
        createTime: `2026-10-${String(index + 1).padStart(2, '0')} 12:00:00`,
        updateTime: `2026-10-${String(index + 1).padStart(2, '0')} 12:00:00`
      })
    }
  }
}

alignPersonIdsByName(mockContracts, [['ownerId', 'ownerName']])

// 业务编号统一：把种子里的历史短编号（CT2026001）整体升级为标准格式（HT-202608-0001-x）
// 必须在所有 push 之后执行，保证 scenario / 补种记录一并覆盖
stampBizCode(mockContracts, 'contract')

// 回填到期衍生线索(sourceType=3)的溯源编号快照：本模块编号已就绪，线索模块先于此执行故无法自取
backfillClueSourceRefCodes(3, (id) => mockContracts.find((c) => c.id === id))

// 关联招投标项目名称回填：与 biddingId 成对，从招投标 mock 反查真实名（数据同源，单点维护）
// 详情/导出读 biddingName 展示真实项目名，未关联（biddingId=null）保持为 null
mockContracts.forEach((c) => {
  c.biddingName = getBiddingNameByIdMock(c.biddingId)
})

// 甲方经营单元归属盖印：种子映射表只在此处消费一次，之后合同记录自身是唯一真相。
// 不存成独立映射表是为了让操作日志的 diff 能看到单元变更——diffFields 只遍历记录自身的键。
//
// 名称侧一并盖印，抄 biddingName 的既有做法：审计只认记录上的键，编辑表单只提交 id，
// 名称不在记录上时首次编辑会拿 before=undefined 比出一行伪变更「空 → 南京经营部」。
// 落这份名称不会让界面读到过期值——三条读路径（列表/详情/按客户聚合）全过
// withContractRefCodes，它无条件用 businessUnitId 重算 businessUnitName 覆盖掉。
mockContracts.forEach((c) => {
  // 续签演示种子 id 不在映射表内，沿用原合同的甲方经营单元
  c.businessUnitId = CONTRACT_UNIT_SEED[c.id] ?? CONTRACT_UNIT_SEED[c.renewSourceId] ?? null
  c.businessUnitName = businessUnitNameOf(c.businessUnitId)
})

// 名称侧盖印（上级合同名/部门名/市场人员）：必须在 stampBizCode 之后、所有种子 push 之后。
// organization 不 import 任何业务模块，顶层调用不会撞 TDZ
mockContracts.forEach(stampRefNames)

// 续标原合同快照：向招投标模块推送合同解析能力 + 回填种子里已声明的原合同名称/到期日。
// 走注册而非让 bidding.ts import 本模块——反向加边会形成循环并撞 mockBiddings 的 TDZ，
// 整个 mock 注册会静默失效（见 bidding.ts 里 registerContractSnapshotResolver 的注释）。
// 必须放在 stampBizCode 之后：解析器要返回标准格式的 code，编号未升级时拿到的是历史短编号。
registerContractSnapshotResolver((id) => {
  const c = mockContracts.find((x) => x.id === Number(id))
  if (!c) return null
  return { name: c.name, code: c.code, expiryDate: c.expiryDate, status: c.status }
})
backfillBiddingOriginalContracts()

// 中标合同反写：向招投标模块推送「按项目 id 反查收入合同」的能力。
// 权威关系在本模块的 contract.biddingId（签合同时选项目），招投标侧不落存储、读取时反查，
// 故合同改名/改关联项目后招投标侧自动跟随，无需回填。
// 同样必须放在 stampBizCode 之后：解析器要返回标准格式 code。
registerWinContractResolver((biddingId) => contractsOfBidding(biddingId))

/**
 * 某招投标项目关联的全部收入合同（一个项目可关联多份）：未作废的在前，同组按 id 升序。
 * 首份即「项目首份合同」：未指定合同的履约保证金费用归到它名下
 */
function contractsOfBidding(biddingId) {
  if (biddingId == null) return []
  const matched = mockContracts.filter((c) => Number(c.biddingId) === Number(biddingId))
  const dead = (c) => (DEAD_STATUSES.includes(c.status) ? 1 : 0)
  return matched
    .sort((a, b) => dead(a) - dead(b) || a.id - b.id)
    .map((c) => ({ id: c.id, name: c.name, code: c.code, status: c.status }))
}

/** 合同的履约保证金：费用指定了本合同的计入；未指定合同的计入项目首份合同 */
function performanceBondOf(c) {
  if (!c.biddingId) return 0
  const list = contractsOfBidding(c.biddingId)
  return sumPerformanceBondByBiddingMock(c.biddingId, {
    contractId: c.id,
    isPrimary: list[0]?.id === c.id,
    projectContractIds: list.map((x) => x.id)
  })
}

/**
 * 给合同记录补关联实体业务编号：客户 / 招投标项目 / 我方签订主体
 *
 * 读取时派生而非在模块顶层给种子落快照，原因是循环依赖：customer.ts 已 import 本模块
 * （getContractsByCustomerMock），本模块顶层调用 getCustomerCodeByIdMock 时 mockCustomers
 * 可能尚未初始化，编号会静默全空——而 mock 挂 @ts-nocheck，四种静态检查都查不出。
 *
 * 返回浅拷贝：调用方（列表/详情/导出）拿到的是派生结果，不把编号写回种子对象，
 * 避免关联 id 改动后残留上一次的编号。
 */
function renewSourceRefOf(c) {
  const src =
    c.renewSourceId == null ? null : mockContracts.find((p) => p.id === Number(c.renewSourceId))
  return { renewSourceName: src?.name || '', renewSourceCode: src?.code || '' }
}

function withContractRefCodes(c) {
  if (!c) return c
  const customerInfo = getCustomerContractInfoMock(c.customerId)
  const parent = c.parentId == null ? null : mockContracts.find((p) => p.id === Number(c.parentId))
  return {
    ...c,
    ...refNamesOf(c),
    // 仅凭归档人身份可见（不在经办人数据范围内）：只读，前端据此隐藏一切写操作入口
    viewOnly: !currentUserCanAccessData(c.ownerId),
    // 客户名称：与 customerId 成对，按 id 实时反查客户档案（客户可改名），反查不到才回落快照
    customerName: customerNameOf(c),
    // 上级合同编号/名称：上级合同可改名，实时反查
    parentName: parent?.name || '',
    parentCode: parent?.code || '',
    // 续签原合同编号/名称：同上实时反查
    ...renewSourceRefOf(c),
    // 上一级公司 / 客户所属类别：客户档案可编辑，实时派生只读
    customerParentName: customerInfo.parentName,
    customerCategory: customerInfo.category,
    // 紧密型「非国企单位信息」：取自客户档案，实时派生覆盖合同上存的旧值（档案改了合同侧同步）
    ...(c.deliveryCategory === '紧密型'
      ? { deliveryInfo: { ...c.deliveryInfo, ...getCustomerNonSoeInfoMock(c.customerId) } }
      : {}),
    // 履约保证金：按关联招投标项目汇总招投标费用
    performanceBond: performanceBondOf(c),
    // 含增补合计：自身金额 + 已生效的下级增补
    totalWithSupplement: totalWithSupplementOf(c),
    customerCode: getCustomerCodeByIdMock(c.customerId),
    biddingCode: getBiddingCodeByIdMock(c.biddingId),
    signSubjectCode: getSubjectCodeByIdMock(c.signSubjectId),
    // 我方合同主体名称：与编号同口径按 signSubjectId 实时反查（主体可改名），反查不到才回落快照
    signSubjectName: getSubjectNameByIdMock(c.signSubjectId) || c.signSubjectName || '',
    // 负责人工号（GH-）：与 ownerName 成对，按 ownerId 从用户档案实时反查
    ownerCode: getUserCodeByIdMock(c.ownerId),
    // 甲方经营单元名称：与 businessUnitId 成对，按 id 实时反查单元档案。
    // 单元名称可编辑，落快照会在改名后静默过期
    businessUnitName: businessUnitNameOf(c.businessUnitId)
  }
}

/**
 * 按 id 反查人员/部门名称：经办部门、交付部门、市场人员及其部门
 * 写入时落一份供审计 diff（diffFields 只看记录自身键），读取时再算一遍覆盖，改名不会读到过期值
 */
function refNamesOf(c) {
  const marketDept = c.marketUserId ? getUserDepartmentMock(c.marketUserId) : null
  return {
    handlerDeptNames: (c.handlerDeptIds || []).map((id) => getDepartmentNameByIdMock(id)),
    deliveryDeptNames: (c.deliveryDeptIds || []).map((id) => getDepartmentNameByIdMock(id)),
    marketUserName: c.marketUserId ? getUserNameByIdMock(c.marketUserId) : '',
    marketDeptId: marketDept?.id ?? null,
    marketDeptName: marketDept?.name || '',
    // 归档人姓名：按 archivistId 从人员档案实时反查
    archivistName: c.archivistId ? getUserNameByIdMock(c.archivistId) : ''
  }
}

/** 含增补合计（元）：自身金额 + 审批通过（含扫描件已归档）的下级增补金额 */
function totalWithSupplementOf(c) {
  const supplements = mockContracts.filter(
    (s) =>
      s.parentId === c.id &&
      s.contractType === '增补' &&
      (s.status === '审批通过' || s.status === '扫描件已归档')
  )
  return (c.amount || 0) + supplements.reduce((sum, s) => sum + (s.amount || 0), 0)
}

/** 写入时同步名称侧（上级合同名、部门名、市场人员），供审计 diff 读取 */
function stampRefNames(c) {
  Object.assign(c, refNamesOf(c))
  const parent = c.parentId == null ? null : mockContracts.find((p) => p.id === Number(c.parentId))
  c.parentName = parent?.name || ''
}

/**
 * 合同客户名称：以 customerId 为准从客户档案实时反查；档案查不到（已删/未关联）回落记录快照
 * 只在函数体内调用 customer 模块（customer.ts 反向 import 本模块，顶层调用会撞 TDZ）
 */
function customerNameOf(c) {
  return getCustomerNameByIdMock(c?.customerId) || c?.customerName || ''
}

/** 按单元 ID 取单元名称，未标记或单元已删时返回空串（与 businessUnitId 为 null 口径一致） */
function businessUnitNameOf(id) {
  if (id == null) return ''
  return mockBusinessUnits.find((u) => u.id === Number(id))?.name ?? ''
}

/**
 * 按合同 ID 取业务编号（供费用/关键人交付项目/归档等关联模块配套展示合同编号）
 * 查不到返回空串，与同组 contractName 空值口径一致
 */
export function getContractCodeByIdMock(id) {
  if (id == null) return ''
  const contract = mockContracts.find((c) => c.id === Number(id))
  return contract ? contract.code || '' : ''
}

/** 按合同 ID 取客户主键（归档记录只存 contractId，客户编号需经合同二次关联） */
export function getContractCustomerIdByIdMock(id) {
  if (id == null) return null
  const contract = mockContracts.find((c) => c.id === Number(id))
  return contract ? (contract.customerId ?? null) : null
}

// 作废/终止种子的原因：状态已在种子字面量里直接写成「流程作废/合同作废/合同终止」，此处只补原因
// voidReason 枚举对齐 views/contract/list/constants.ts：1录入错误 2重复合同 3客户取消 4条款变更重签 5其他
const VOID_REASON_SEEDS = {
  6: [3, '客户内部预算取消，子合同不再起拟'],
  14: [1, '订单金额录入错误，流程作废后重新起拟'],
  26: [2, '与同客户另一份合同内容重复，保留前者'],
  51: [5, '客户改由集团框架协议采购，本合同不再起拟'],
  44: [4, '备忘录条款并入增补协议，本备忘录不再报审'],
  11: [4, '备忘录约定事项变更，双方协商重新签订'],
  22: [3, '客户取消合作，合同未履行即作废'],
  50: [4, '审批通过后主体与结算方式调整，作废后重新报审'],
  45: [1, '增补金额录入错误，作废后按实际金额重签']
}
const TERMINATE_REASON_SEEDS = {
  9: '合同履约期满，双方确认终止',
  10: '客户业务调整，框架合同提前终止',
  17: '主框架合同终止，子合同随之终止',
  30: '项目验收完成，合同终止',
  42: '主框架合同范围调整，订单提前终止'
}
// 作废/终止审批在途种子（状态不变，挂标记；对应审批单由 contractFlow 按标记补齐）
const PENDING_ACTION_SEEDS = {
  27: ['作废审批中', 2, '客户内部预算调整，申请作废'],
  12: ['终止审批中', null, '集团统一采购，原框架合同申请终止']
}

// 补齐作废/终止相关字段：种子状态是唯一真相，此处只补原因与在审标记，其余给统一默认值
mockContracts.forEach((c) => {
  const v = VOID_REASON_SEEDS[c.id]
  const isVoided = c.status === '流程作废' || c.status === '合同作废'
  // 批量补齐的作废样本（克隆模板后只覆盖状态）没有专属原因，给默认值「5 其他」，保证作废审批单快照有原因可回显
  c.voidReason = isVoided ? (v ? v[0] : 5) : null
  c.voidReasonDesc = isVoided ? (v ? v[1] : '批量样本合同，因其他原因作废') : ''
  c.terminateReason = c.status === '合同终止' ? TERMINATE_REASON_SEEDS[c.id] || '双方协商终止' : ''
  c.pendingAction = null
  const p = PENDING_ACTION_SEEDS[c.id]
  if (p) {
    c.pendingAction = p[0]
    if (p[0] === '作废审批中') {
      c.voidReason = p[1]
      c.voidReasonDesc = p[2]
    } else c.terminateReason = p[2]
  }
  delete c.preVoidStatus
})

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 合同 Mock 函数 ====================

/**
 * 当前登录人能否查看该合同：在经办人数据范围内（本人、所有层级下属、超管），或本人是该合同的归档人。
 * 只管查看（列表/导出/详情/操作日志/归档记录）；编辑、变更、作废、终止等写操作仍只认经办人数据范围
 * @param c 合同记录（需含 ownerId、archivistId）
 */
export function canViewContractMock(c) {
  if (!c) return false
  if (currentUserCanAccessData(c.ownerId)) return true
  return c.archivistId != null && samePersonId(c.archivistId, currentUser().id)
}

export function getContractListMock(params = {}) {
  // 到期线索检查改由系统定时检查统一入口执行（scheduledChecks），列表读取前已跑过
  const {
    code,
    name,
    contractType,
    contractTypes,
    status,
    statuses,
    excludeDead,
    archiveStatus,
    ownerId,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  // 查看口径：经办人数据范围 + 归档人本人（导出与列表同口径）
  let list = mockContracts.filter(canViewContractMock)
  // 失效终态（流程作废/合同作废/合同终止）默认保留在列表里按状态筛选；下拉类调用显式排除
  if (excludeDead === true || excludeDead === 'true') {
    list = list.filter((c) => !DEAD_STATUSES.includes(c.status))
  }
  if (code) list = list.filter((c) => matchBizCode(c.code, code))
  if (name) list = list.filter((c) => c.name.includes(name))
  // 客户名称是读取时按 customerId 派生的，筛选在 enrich 之后（见 applyDerivedContractFilters）
  if (contractType) list = list.filter((c) => c.contractType === contractType)
  // 按关联招投标项目精确筛选（履约保证金回款时间变更选关联合同用）
  if (params?.biddingId) list = list.filter((c) => Number(c.biddingId) === Number(params.biddingId))
  if (contractTypes) {
    const set = String(contractTypes).split(',')
    list = list.filter((c) => set.includes(c.contractType))
  }
  if (status) list = list.filter((c) => matchesContractStatusFilter(c.status, status))
  if (statuses) {
    const set = String(statuses).split(',')
    list = list.filter((c) => set.includes(c.status))
  }
  if (archiveStatus) list = list.filter((c) => c.archiveStatus === archiveStatus)
  // 合同经办人按人员档案编号精确匹配（D1），非法编号视为未筛选
  const wantedOwner = parsePersonIdParam(ownerId)
  if (wantedOwner != null) list = list.filter((c) => samePersonId(c.ownerId, wantedOwner))
  // 归档人同口径：按人员档案编号精确匹配，非法编号视为未筛选
  const wantedArchivist = parsePersonIdParam(params?.archivistId)
  if (wantedArchivist != null) {
    list = list.filter((c) => samePersonId(c.archivistId, wantedArchivist))
  }
  // 创建时间范围过滤：含起止当日；存量值可能是斜杠格式，先归一为 YYYY-MM-DD 再比
  if (startTime) list = list.filter((c) => toDateKey(c.createTime) >= toDateKey(startTime))
  if (endTime) list = list.filter((c) => toDateKey(c.createTime) <= toDateKey(endTime))
  list = applyRawContractFilters(list, params || {})
  // 派生字段（客户名称/客户所属类别）读取时才从客户档案反查，筛选须先 enrich 再分页
  if (hasDerivedContractFilter(params || {})) {
    const enriched = applyDerivedContractFilters(list.map(withContractRefCodes), params || {})
    return paginate(enriched, page, pageSize)
  }
  // 关联编号只对当页记录派生：放 paginate 之后避免整表反查
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withContractRefCodes)
  return paged
}

/** 覆盖审计读取全量合同并派生当前关联名称，不触发列表过滤或分页副作用。 */
export function getContractRowsForMockAudit() {
  return mockContracts.map(withContractRefCodes)
}

export function getContractDetailMock(id) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  // 查看口径含归档人；写操作接口仍按经办人数据范围拦截
  if (!canViewContractMock(contract)) throw new Error('无权访问该合同')
  return withContractRefCodes(contract)
}

/**
 * 合同变更审批回显：把申请时的改动盖到当前记录上，再按改后的关联 id 重算全部派生名称/编号。
 * 直接 `{ ...detail, ...changeInput }` 只会换掉 id，部门/市场人员/项目/上级合同/经营单元/上级公司等
 * 名称仍是改前值，审批人看到的「改后表单」与变更明细对不上。
 * 不跑 buildContractUpdate 的校验：审批期间其他合同可能变化，回显不应因校验失败而整块消失。
 */
export function getContractChangePreviewMock(id, changeInput) {
  const current = mockContracts.find((c) => c.id === Number(id))
  if (!current) throw new Error('合同不存在')
  const input = changeInput || {}
  const next = { ...current, ...input }
  if (next.renewMode !== '自动顺延一次') next.renewMonths = null
  // 与 buildContractUpdate 同口径：只提交 id 的关联项，名称按改后 id 回填
  if ('biddingId' in input) next.biddingName = getBiddingNameByIdMock(next.biddingId)
  if ('businessUnitId' in input) next.businessUnitName = businessUnitNameOf(next.businessUnitId)
  // 客户名/我方主体名随 id 一并提交（表单 extra），无需回填；上级公司/所属类别/编号由下面派生
  stampRefNames(next)
  return withContractRefCodes(next)
}

/** 按客户 ID 获取合同（供客户详情聚合使用） */
export function getContractsByCustomerMock(customerId) {
  return mockContracts.filter((c) => c.customerId === customerId).map(withContractRefCodes)
}

/**
 * 服务端侧挂靠校验（前端已校验，此处为最终防线）：类型合法、上级合同存在、上级合同类型可挂靠、
 * 上级合同未失效、不能挂自己
 */
function assertContractParent(type, parentId, selfId = null) {
  const parent = parentId == null ? null : mockContracts.find((c) => c.id === Number(parentId))
  if (parentId != null && !parent) throw new Error('关联的上级合同不存在')
  if (parent && selfId != null && parent.id === selfId) throw new Error('不能关联自身为上级合同')
  const msg = checkContractParent(type, parent?.contractType ?? null)
  if (msg) throw new Error(msg)
  if (parent && DEAD_STATUSES.includes(parent.status)) {
    throw new Error(`上级合同已${parent.status}，不能再挂靠新的下级合同`)
  }
}

/**
 * 上级合同在审作废/终止时不能新挂靠（即将失效）：只在新建或改了上级合同时校验，
 * 存量下级合同编辑其他字段不受影响（与前端候选同口径：DYING_PENDING_ACTIONS）
 */
function assertParentNotDying(parentId) {
  if (parentId == null) return
  const parent = mockContracts.find((c) => c.id === Number(parentId))
  if (parent && DYING_PENDING_ACTIONS.includes(parent.pendingAction)) {
    throw new Error(`上级合同${parent.pendingAction}，不能再挂靠新的下级合同`)
  }
}

/** 续签方式为「自动顺延一次」时顺延月数必填 */
function assertRenewMonths(renewMode, renewMonths) {
  if (renewMode === '自动顺延一次' && !(Number(renewMonths) > 0)) {
    throw new Error('续签方式为自动顺延一次时，请填写顺延月数')
  }
}

// 表单可写字段：状态/归档/在审标记/派生名称由流程与读取时派生维护，表单不得改写
const WRITABLE_KEYS = [
  'contractType',
  'name',
  'renewFlag',
  'customerId',
  'customerName',
  'businessUnitId',
  'signSubjectId',
  'signSubjectName',
  'parentId',
  'biddingId',
  'handlerDeptIds',
  'deliveryDeptIds',
  'projectManager',
  'marketUserId',
  'archivistId',
  'partyAContractNo',
  'terms',
  'customerContact',
  'customerPhone',
  'amount',
  'grossProfit',
  'renewMode',
  'renewMonths',
  'effectiveDate',
  'expiryDate',
  'deliveryCategory',
  'deliveryInfo',
  'remark',
  'attachments',
  'expectedSignDate',
  'paymentAccount'
]
function pickWritable(data) {
  const out = {}
  for (const k of WRITABLE_KEYS) if (k in (data || {})) out[k] = data[k]
  if ('biddingId' in out) out.biddingId = normalizeBiddingId(out.biddingId)
  return out
}

/**
 * 关联招投标项目入参归一：选「无」即不关联，存储统一为 null（与种子、导入口径一致）。
 * 空值、「无」文案、表单哨兵值都视为「无」；其余按项目 id 取数，非法值报错而非静默当「无」
 */
function normalizeBiddingId(v) {
  if (v == null || v === '' || v === '无' || v === NO_BIDDING_VALUE) return null
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw new Error('关联招投标项目取值非法，请重新选择')
  return n
}

/** 归档人必填单选：须为组织管理中存在且已启用的人员（新建、编辑、变更、导入共用） */
function assertArchivist(id) {
  if (id == null || id === '') throw new Error('请选择归档人')
  if (!isUserActiveMock(id)) throw new Error('归档人不存在或未启用，请重新选择')
}

/**
 * 发起续签守卫：原合同须已生效，且没有作废、终止、变更、顺延审批在途；
 * 同一原合同可多次续签，不限未失效续签合同份数
 */
export function assertCanRenewFromMock(sourceId) {
  const source = findContractMock(sourceId)
  if (!source) throw new Error('原合同不存在')
  // 与顺延同口径：按经办人数据范围拦截，仅凭归档人身份可见的合同不能续签
  assertCurrentUserCanAccessData(source.ownerId, '合同')
  if (!EFFECTIVE_STATUSES.includes(source.status)) {
    throw new Error(`原合同当前为「${source.status}」，仅审批通过的合同可发起续签`)
  }
  // 在途审批都挂 pendingAction（如「作废审批中」），不经 contractFlow 判断以免循环依赖
  if (source.pendingAction) {
    const flowType = `合同${String(source.pendingAction).replace('审批中', '')}`
    throw new Error(`该合同有审批中的${flowType}，审批结束后才能发起续签`)
  }
  return source
}

/** 关联招投标项目须「未作废且投标结果为已中标」（一个项目可关联多份收入合同） */
function assertBiddingWon(biddingId) {
  if (biddingId == null) return
  // 注册前（种子构建阶段）放行：此时只有种子自身在铺数据
  if (!isBiddingStateReady()) return
  const state = getBiddingState(biddingId)
  // 运行期查不到项目即悬空 id，拒绝，避免合同存下指向不存在项目的关联
  if (!state) throw new Error('关联的招投标项目不存在，请重新选择')
  // 作废必须显式拦截：作废项目仍保留「已中标」结果，只看结果会放行
  if (state.voided) throw new Error('只能关联「已中标」的招投标项目，该项目已作废')
  if (state.bidResult !== '已中标') {
    throw new Error(
      `只能关联「已中标」的招投标项目，当前投标结果为「${state.bidResult || '未登记'}」`
    )
  }
}

/** 甲方经营单元须属于合同客户（单元挂在客户之下；未选单元不校验） */
function assertUnitOfCustomer(businessUnitId, customerId) {
  if (businessUnitId == null) return
  const unit = mockBusinessUnits.find((u) => u.id === Number(businessUnitId))
  if (!unit) throw new Error('所选甲方经营单元不存在')
  if (Number(unit.customerId) !== Number(customerId)) {
    throw new Error(`甲方经营单元「${unit.name}」不属于所选客户，请重新选择`)
  }
}

export function addContractMock(data) {
  const input = pickWritable(data)
  const actor = currentUser()
  if (!CONTRACT_TYPES.includes(input.contractType)) throw new Error('请选择合同类型')
  assertContractParent(input.contractType, input.parentId ?? null)
  assertParentNotDying(input.parentId ?? null)
  assertRenewMonths(input.renewMode, input.renewMonths)
  assertBiddingWon(input.biddingId ?? null)
  assertUnitOfCustomer(input.businessUnitId ?? null, input.customerId)
  assertArchivist(input.archivistId)
  // 字典页开启唯一性的字段：提交时对已有合同查重
  assertUniqueFields(CONTRACT_FORM_LOC, input, mockContracts)
  // 续签：从原合同详情「发起续签」起拟，只在新建时落关联（不入 WRITABLE_KEYS，编辑不可改）
  const renewSourceId = data?.renewSourceId != null ? Number(data.renewSourceId) : null
  if (renewSourceId != null) assertCanRenewFromMock(renewSourceId)
  const contractId = nextContractId++
  const createdAt = nowDateTime()
  const newContract = {
    id: contractId,
    // 编号由统一生成器派生，保证与列表既有数据同格式
    code: nextBizCode('contract', contractId, createdAt),
    name: input.name || '',
    customerId: input.customerId ?? null,
    // 名称以 customerId 反查档案为准，查不到才用请求体回传值
    customerName: customerNameOf({
      customerId: input.customerId,
      customerName: input.customerName
    }),
    signSubjectId: input.signSubjectId ?? null,
    signSubjectName: input.signSubjectName || '',
    contractType: input.contractType,
    parentId: input.parentId ?? null,
    amount: input.amount ?? 0,
    effectiveDate: input.effectiveDate || '',
    expiryDate: input.expiryDate || '',
    status: '未提交',
    pendingAction: null,
    archiveStatus: '待归档',
    // 合同经办人 = 发起人；原型无登录态透传，按当前用户（超级管理员）兜底
    ownerId: actor.id,
    ownerName: actor.name,
    handlerDeptIds: input.handlerDeptIds || [],
    deliveryDeptIds: input.deliveryDeptIds || [],
    projectManager: input.projectManager || '',
    marketUserId: input.marketUserId ?? null,
    archivistId: input.archivistId ?? null,
    partyAContractNo: input.partyAContractNo || '',
    customerContact: input.customerContact || '',
    customerPhone: input.customerPhone || '',
    paymentAccount: input.paymentAccount || '',
    terms: input.terms || '',
    // 由原合同发起的续签固定为「续签」
    renewFlag: renewSourceId != null ? '续签' : input.renewFlag || '新签',
    renewSourceId,
    grossProfit: input.grossProfit ?? 0,
    renewMode: input.renewMode || '无',
    renewMonths: input.renewMode === '自动顺延一次' ? Number(input.renewMonths) : null,
    biddingId: input.biddingId ?? null,
    biddingName: getBiddingNameByIdMock(input.biddingId ?? null),
    archiveOriginal: '否',
    archiveScan: '否',
    deliveryCategory: input.deliveryCategory || '',
    deliveryInfo: input.deliveryInfo || {},
    remark: input.remark || '',
    attachments: input.attachments || [],
    expectedSignDate: input.expectedSignDate || '',
    // 甲方经营单元：选填，未选为 null。名称同步落一份供审计 diff 用，
    // 展示侧由 withContractRefCodes 读取时重算覆盖，改名不会读到过期值
    businessUnitId: input.businessUnitId ?? null,
    businessUnitName: businessUnitNameOf(input.businessUnitId ?? null),
    voidReason: null,
    voidReasonDesc: '',
    terminateReason: '',
    createTime: createdAt,
    updateTime: createdAt
  }
  stampRefNames(newContract)
  mockContracts.unshift(newContract)
  // 记录新增操作日志
  recordAudit({
    entityType: 'contract',
    entityId: newContract.id,
    entityName: newContract.name,
    action: 'create',
    summary: `新增合同「${newContract.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newContract,
    // 从原合同详情「发起续签」起拟的，创建方式记续签起拟；其余为表单手工新增（缺省）
    ...(renewSourceId != null ? { createMethod: '续签起拟' } : {})
  })
  return withContractRefCodes(newContract)
}
export function updateContractMock(id, data) {
  const current = findContractMock(id)
  if (!current) throw new Error('合同不存在')
  assertCurrentUserCanAccessData(current.ownerId, '合同')
  // 直接保存仅限未提交/已驳回：审批中改会让审批人看到的不是提交时的内容，已生效合同须走变更审批
  if (!canEditContract(current.status)) {
    throw new Error(
      canApplyChange(current)
        ? '合同已生效，修改基本信息请提交变更审批'
        : `合同当前为「${current.status}」${current.pendingAction ? `（${current.pendingAction}）` : ''}，不可编辑基本信息`
    )
  }
  // 未提交的合同保存即草稿保存；已驳回的是修改后待重新提交，按普通编辑记
  const summary = current.status === '未提交' ? '保存草稿' : ''
  return commitContractUpdate(current, buildContractUpdate(current, pickWritable(data)), {
    summary
  })
}

/**
 * 计算编辑后的合同记录（只校验与派生，不写入）：直接编辑与变更审批共用同一套校验与名称回填
 * @param current 当前合同记录
 * @param input 已过 pickWritable 的可写字段
 */
function buildContractUpdate(current, input) {
  const id = current.id
  const nextType = input.contractType ?? current.contractType
  const nextParent = 'parentId' in input ? input.parentId : current.parentId
  assertContractParent(nextType, nextParent ?? null, id)
  if (Number(nextParent ?? -1) !== Number(current.parentId ?? -1)) {
    assertParentNotDying(nextParent ?? null)
  }
  // 有下级合同时不能改成不可被挂靠的类型，否则下级挂靠关系失效
  if (nextType !== current.contractType) {
    const child = mockContracts.find(
      (c) => c.parentId === id && checkContractParent(c.contractType, nextType)
    )
    if (child) throw new Error(`已有下级合同「${child.name}」挂靠，不能改为${nextType}`)
  }
  assertRenewMonths(input.renewMode ?? current.renewMode, input.renewMonths ?? current.renewMonths)
  // 只在改了关联项目时校验，存量合同挂的历史项目不受影响
  if ('biddingId' in input && Number(input.biddingId) !== Number(current.biddingId)) {
    assertBiddingWon(input.biddingId ?? null)
  }
  // 提交了归档人才校验：必填；改了归档人才校验启用状态，存量合同的停用归档人不改不拦
  if ('archivistId' in input) {
    const archivistChanged =
      input.archivistId == null ||
      input.archivistId === '' ||
      !samePersonId(input.archivistId, current.archivistId)
    if (archivistChanged) assertArchivist(input.archivistId)
  }
  // 改了客户或单元才校验归属：只改其他字段时不因存量挂靠被拦
  const unitChanged =
    'businessUnitId' in input &&
    Number(input.businessUnitId ?? -1) !== Number(current.businessUnitId ?? -1)
  const customerChanged =
    'customerId' in input && Number(input.customerId) !== Number(current.customerId)
  if (unitChanged || customerChanged) {
    assertUnitOfCustomer(
      'businessUnitId' in input ? input.businessUnitId : current.businessUnitId,
      'customerId' in input ? input.customerId : current.customerId
    )
  }
  const next = { ...current, ...input, updateTime: nowDateTime() }
  // 字典页开启唯一性的字段：按合并后的记录对已有合同查重（排除自身；直接编辑与变更审批共用）
  assertUniqueFields(CONTRACT_FORM_LOC, next, mockContracts, id)
  if (next.renewMode !== '自动顺延一次') next.renewMonths = null
  // biddingId 变更时同步回填 biddingName，保持成对一致（编辑表单只提交 id）
  if ('biddingId' in input) next.biddingName = getBiddingNameByIdMock(next.biddingId)
  // 同理：businessUnitId 变更时同步回填名称，否则日志只能显示裸数字 id
  if ('businessUnitId' in input) next.businessUnitName = businessUnitNameOf(next.businessUnitId)
  // 客户名称以 customerId 为准重算：表单回传的名称只是展示值，不能与 id 各写一份
  next.customerName = customerNameOf(next)
  stampRefNames(next)
  return next
}

/** 比对基准：客户名称取派生值，避免客户改名后快照与表单回传值不同被判成改动 */
function changeBaseOf(current) {
  return { ...current, customerName: customerNameOf(current) }
}

/**
 * 写入编辑结果并记字段级日志
 * @param logOptions recordUpdate 选项（草稿保存摘要、审批回放不记空日志等）
 */
function commitContractUpdate(current, next, logOptions = {}) {
  const index = mockContracts.findIndex((c) => c.id === current.id)
  // 变更前快照，用于计算字段级差异（客户名称取派生值，客户改名不产生伪变更行）
  const before = changeBaseOf(current)
  mockContracts[index] = next
  // 记录编辑操作日志：after 传更新后的记录而不是请求体 data。
  // diffFields 只遍历 after 自身的键，而编辑表单对关联对象只提交 id（如 biddingId），
  // 登记的却是名称侧（biddingName）——传 data 时这个键压根不在 after 里，会被跳过。
  recordUpdate('contract', current.id, next.name, before, next, logOptions)
  return withContractRefCodes(next)
}

// 比较改动时排除的系统键：编辑表单回传整行，时间戳/派生编号不算用户改动
const CHANGE_IGNORE_KEYS = new Set(['updateTime', 'createTime', 'code'])
/** 空值归一：null/undefined/''/[]/全空对象 视为同一「空」 */
const isEmptyValue = (v) =>
  v === null ||
  v === undefined ||
  v === '' ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isEmptyValue))
/**
 * 宽松相等：与键序无关，缺键与空值等价（交付信息表单挂载时会补默认值/带出值并整对象回传，
 * JSON.stringify 整体比较会因键序和多出的空键把没改过的交付信息判成改动）
 */
function sameValue(a, b) {
  if (isEmptyValue(a) && isEmptyValue(b)) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((v, i) => sameValue(v, b[i]))
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].every((k) => sameValue(a[k], b[k]))
  }
  return String(a ?? '') === String(b ?? '')
}

// 变更明细兜底：id 侧不单独列（名称侧已登记、diffFields 会出一行），其余未登记键给中文名，避免审批人看到空明细
const CHANGE_ID_TO_NAME = {
  biddingId: 'biddingName',
  businessUnitId: 'businessUnitName',
  parentId: 'parentName',
  customerId: 'customerName',
  signSubjectId: 'signSubjectName',
  marketUserId: 'marketUserName',
  archivistId: 'archivistName',
  handlerDeptIds: 'handlerDeptNames',
  deliveryDeptIds: 'deliveryDeptNames'
}
const CHANGE_FALLBACK_LABELS = {
  deliveryInfo: '交付信息',
  attachments: '附件',
  handlerDeptIds: '合同经办部门',
  deliveryDeptIds: '交付部门',
  marketUserId: '市场人员',
  archivistId: '归档人',
  signSubjectId: '我方合同主体',
  customerId: '客户名称',
  biddingId: '关联招投标项目',
  businessUnitId: '甲方经营单元',
  parentId: '上级合同'
}
const fmtChangeValue = (v) => {
  if (isEmptyValue(v)) return '-'
  if (Array.isArray(v)) return v.map((x) => x?.name ?? x).join('、')
  return typeof v === 'object' ? '（详见交付信息）' : String(v)
}

/** 生成审批单变更明细：已登记字段走 diffFields，未登记的改动键兜底补一行 */
function buildChangeRows(before, after, changedKeys) {
  const rows = diffFields('contract', before, after)
  const covered = new Set(rows.map((r) => r.field))
  for (const k of changedKeys) {
    // 名称侧已出行的 id 键跳过；名称侧未出行（未登记或同名不同记录）则按 id 侧补一行，保证每个改动键都可见
    if (covered.has(k) || covered.has(CHANGE_ID_TO_NAME[k])) continue
    rows.push({
      field: k,
      label: CHANGE_FALLBACK_LABELS[k] || k,
      before: k === 'deliveryInfo' ? '原交付信息' : fmtChangeValue(before[k]),
      after: k === 'deliveryInfo' ? '已修改' : fmtChangeValue(after[k])
    })
  }
  return rows
}

/**
 * 预演合同变更（供 contractFlow 发起变更审批）：跑完全部编辑校验，返回实际改动的可写字段子集
 * 不写入；无实际改动时抛错，避免空审批单
 * @returns {{ input: object, changes: object[] }} input 为审批通过时回放的字段，changes 为审批单展示的原值→新值明细
 */
export function previewContractChangeMock(id, data) {
  const current = findContractMock(id)
  if (!current) throw new Error('合同不存在')
  const input = pickWritable(data)
  const next = buildContractUpdate(current, input)
  const base = changeBaseOf(current)
  // 只保留真正变了的可写字段：回放时 biddingId/businessUnitId 等「在 input 里才回填名称」的键仍成对生效
  const changed = {}
  for (const k of Object.keys(input)) {
    if (CHANGE_IGNORE_KEYS.has(k)) continue
    if (!sameValue(base[k], next[k])) changed[k] = input[k]
  }
  if (!Object.keys(changed).length) throw new Error('未修改任何内容')
  const after = buildContractUpdate(current, changed)
  return { input: changed, changes: buildChangeRows(base, after, Object.keys(changed)) }
}

/**
 * 回放已审批通过的合同变更：状态不变，按申请时的改动写入并记字段级日志
 * 审批期间合同只挂在审标记、基本信息未动，此处仍重跑校验（挂靠关系可能已被其他合同变化影响）
 */
export function applyContractChangeMock(id, input) {
  const current = findContractMock(id)
  if (!current) throw new Error('合同不存在')
  // 审批通过后系统回放申请时的改动，不是用户点保存：无字段变化时不记空日志
  return commitContractUpdate(current, buildContractUpdate(current, input), {
    summary: '合同变更生效',
    keepEmpty: false
  })
}
/** 只校验不写入：审批末节点通过前调用，校验失败须在任何回写之前拦截，以免留下半改状态 */
export function validateContractChangeMock(id, input) {
  const current = findContractMock(id)
  if (!current) throw new Error('合同不存在')
  buildContractUpdate(current, input)
}

/**
 * 合同状态流转（供 contractFlow 审批回调、归档确认调用）：就地改写并记一条状态日志
 * @param {number} id 合同 ID
 * @param {object} patch 要写入的字段（status/pendingAction/archiveScan 等）
 * @param {string} summary 日志摘要
 * @param {string} [operator] 操作人
 */
export function transitionContractMock(id, patch, summary, operator, action = 'status') {
  const contract = mockContracts.find((c) => c.id === Number(id))
  if (!contract) throw new Error('合同不存在')
  assertCurrentUserCanAccessData(contract.ownerId, '合同')
  // 改写前拷贝：就地 Object.assign 后再取就两侧相同，字段差异为空
  const before = { ...contract }
  Object.assign(contract, patch, { updateTime: nowDateTime() })
  if ('archiveOriginal' in patch || 'archiveScan' in patch) {
    contract.archiveStatus =
      contract.archiveOriginal === '是' || contract.archiveScan === '是' ? '已归档' : '待归档'
  }
  recordAudit({
    entityType: 'contract',
    entityId: contract.id,
    entityName: contract.name,
    action,
    summary,
    // 摘要说明做了什么，前后值给出状态/在审标记/原因/归档标记等字段从什么变成什么
    before,
    after: contract,
    ...(operator ? { operator } : {})
  })
  return contract
}

/** 按 ID 取合同原始记录（供 contractFlow 做状态守卫，不派生） */
export function findContractMock(id) {
  return mockContracts.find((c) => c.id === Number(id)) || null
}

/**
 * 流程作废：未提交/已驳回 → 流程作废，无需审批（流程未走完，作废的是这次起拟流程）
 * @param {{voidReason:number, voidReasonDesc?:string}} data
 */
export function processVoidContractMock(id, data = {}) {
  const contract = findContractMock(id)
  if (!contract) throw new Error('合同不存在')
  if (!canProcessVoid(contract.status)) {
    throw new Error(`合同当前为「${contract.status}」，仅未提交或已驳回的合同可流程作废`)
  }
  if (data.voidReason == null) throw new Error('请选择作废原因')
  const reason = VOID_REASON_NAMES[data.voidReason] || ''
  transitionContractMock(
    id,
    { status: '流程作废', voidReason: data.voidReason, voidReasonDesc: data.voidReasonDesc || '' },
    `合同由「${contract.status}」流程作废${reason ? `（${reason}）` : ''}`
  )
  return true
}

/** 发起作废/终止审批前的守卫（审批单由 contractFlow 创建） */
export function assertCanApplyVoidMock(id) {
  const contract = findContractMock(id)
  if (!contract) throw new Error('合同不存在')
  if (!canApplyVoid(contract)) throw new Error(applyVoidBlockReason(contract))
  return contract
}
export function assertCanApplyTerminateMock(id) {
  const contract = findContractMock(id)
  if (!contract) throw new Error('合同不存在')
  if (contract.pendingAction) throw new Error(`合同${contract.pendingAction}，请等待流程结束`)
  if (!canApplyTerminate(contract)) throw new Error('仅审批通过或扫描件已归档的合同可发起终止')
  return contract
}
/** 提交审批前的守卫 */
export function assertCanSubmitMock(id) {
  const contract = findContractMock(id)
  if (!contract) throw new Error('合同不存在')
  if (!canSubmitContract(contract.status)) {
    throw new Error(`合同当前为「${contract.status}」，仅未提交或已驳回的合同可提交审批`)
  }
  return contract
}

// ==================== 合同到期 → 跟进线索（字段转换引擎接入点） ====================

// 转换引擎跨实体查询上下文：合同 lookup customerId → 客户档案取省市
const conversionCtx = {
  getRecord(entity, id) {
    if (entity === 'customer') {
      try {
        return getCustomerDetailMock(Number(id))
      } catch {
        return null
      }
    }
    return null
  }
}

/**
 * 为单个合同生成到期跟进线索（走字段转换引擎，幂等）
 * 取启用中的「合同到期→线索」转换配置，用 runConversion 组装线索字段后落库。
 * @param {number} id 合同 ID
 * @returns {{clueId:number}} 生成的线索 ID
 */
export function generateClueFromContractMock(id) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  if (contract.clueGenerated) throw new Error('该合同已生成过跟进线索，请勿重复生成')
  const config = getEnabledConversionMock('contract', 'expiry', 'clue')
  if (!config) throw new Error('未配置启用中的「合同到期→线索」转换规则')
  // 执行转换：组装线索字段
  // 到期文案按是否已到期区分（模板占位 {expiryText}），有效到期日顺延优先
  const due = contract.extendedExpiryDate || contract.expiryDate
  const source = { ...contract, expiryText: expiryStatusText(due, todayDate()) }
  const { result, hasEmptyRequired, emptyFields } = runConversion(config, source, conversionCtx)
  // 空值策略 skip：存在必填空值则不落库，抛错由调用方按场景处理（单条提示、批量静默跳过）
  if (config.emptyStrategy === 'skip' && hasEmptyRequired) {
    // 把目标字段 key 映射成中文标签，避免向用户暴露 regionPath 等原始字段名
    const labelMap = Object.fromEntries(getEntityFields('clue').map((f) => [f.key, f.label]))
    const names = emptyFields.map((k) => labelMap[k] || k)
    throw new Error(`必填字段缺失（${names.join('、')}），按空值策略「跳过」未生成线索`)
  }
  const clue = addSystemClueMock(
    { ...result, customerId: contract.customerId },
    {
      source: '合同到期',
      sourceType: 3,
      sourceTypeText: '合同到期',
      sourceRefId: contract.id,
      sourceRefName: contract.name,
      sourceRefCode: contract.code,
      // 开关开启时按合同市场人员分配；否则完全沿用地域分配规则。
      preferOwnerId: getExpiryClueRuleMock().assignByMarketOwner
        ? (contract.marketUserId ?? null)
        : null,
      // 称呼取合同字段的页面叫法「市场人员」，停用转上级日志写「原市场人员X已停用」（3.5.8.7-8）
      preferOwnerLabel: '市场人员'
    }
  )
  // 幂等标记回写
  contract.clueGenerated = true
  contract.generatedClueId = clue.id
  contract.updateTime = nowDateTime()
  recordAudit({
    entityType: 'contract',
    entityId: contract.id,
    entityName: contract.name,
    action: 'action',
    summary: `合同到期生成跟进线索「${clue.customerName}」`,
    // 唯一调用方是 scanExpiryContractClueMock（系统定时检查），无用户手动入口，属系统自动触发
    operator: SYSTEM_OPERATOR
  })
  return { clueId: clue.id }
}

/**
 * 计算目标日期距今天的天数（正数=未来还剩 N 天，负数=已过去 N 天）
 * 两侧归一到零点比较，避免时分秒干扰。
 * @param {string} dateStr YYYY-MM-DD
 * @returns {number|null} 天数差；日期非法返回 null
 */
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
 * 按「合同到期线索规则」自动扫描并生成跟进线索
 * 触发条件：规则启用 && 未生成过线索 && expiryDate 有效 && 合同未终止
 *          && 距到期天数 <= 提前天数（即已进入「到期前 N 天」窗口，含已过期）。
 * 前端无定时任务，由系统定时检查统一入口（scheduledChecks）在读取待办与相关列表前调用；单条失败不阻断整体。
 * @returns {{generated:number, scanned:number}}
 */
export function scanExpiryContractClueMock() {
  const rule = getExpiryClueRuleMock()
  if (!rule.enabled) return { generated: 0, scanned: 0 }
  const candidates = mockContracts.filter((c) => {
    // 只有生效中的合同（审批通过/扫描件已归档）才有续签跟进价值；未生效、作废、终止的都跳过
    // 有效到期日：审批通过的顺延日期优先（可多次顺延，取最近一次），否则原结束日期
    const due = c.extendedExpiryDate || c.expiryDate
    if (c.clueGenerated || !EFFECTIVE_STATUSES.includes(c.status) || !due) return false
    const days = daysUntil(due)
    // days 为 null（日期非法）跳过；进入提前窗口（含已到期，days<=advanceDays）才生成
    return days != null && days <= rule.advanceDays
  })
  let generated = 0
  for (const contract of candidates) {
    try {
      generateClueFromContractMock(contract.id)
      generated++
    } catch {
      // 单条失败（如未配转换规则、必填空值按 skip 策略）不阻断整体扫描
    }
  }
  return { generated, scanned: candidates.length }
}

// 系统定时检查：合同到期线索（读取待办与相关列表前统一执行，不依赖打开收入合同列表）
registerScheduledCheck(scanExpiryContractClueMock)

// ==================== 操作日志基线登记 ====================
// 合同记录只带 ownerName（负责人），无独立创建人字段，故创建人按负责人计
/** 到达各状态前必经的主链节点（流程作废/驳回为分支，单独处理） */
const REACHED = {
  已提交: ['submit'],
  审批中: ['submit', 'first'],
  审批通过: ['submit', 'first', 'pass'],
  扫描件已归档: ['submit', 'first', 'pass', 'scan'],
  已驳回: ['submit', 'reject'],
  合同作废: ['submit', 'first', 'pass', 'void'],
  合同终止: ['submit', 'first', 'pass', 'terminate']
}

/**
 * 按合同状态字段反推创建之后的历史动作链。
 * 摘要文案与 contractFlow 的提交/节点处理/归档确认、本文件流程作废的 recordAudit 保持一致。
 *
 * @param c 合同记录
 * @returns 按时间先后排列的历史动作
 */
function deriveContractHistory(c) {
  const acts = []
  // 操作人口径：审批/归档由管理员执行，起草与提交由合同经办人执行。无经办人回落管理员
  const ADMIN = '超级管理员'
  const owner = c.ownerName || ADMIN
  const steps = REACHED[c.status] || []
  const reason = VOID_REASON_NAMES[c.voidReason] || ''
  if (steps.includes('submit')) {
    acts.push({
      action: 'status',
      operator: owner,
      summary: '合同状态由「未提交」变更为「已提交」'
    })
  }
  if (steps.includes('first')) {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: '合同状态由「已提交」变更为「审批中」'
    })
  }
  if (steps.includes('pass')) {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: '合同审批通过，状态变更为「审批通过」'
    })
  }
  if (steps.includes('reject')) {
    acts.push({ action: 'status', operator: ADMIN, summary: '合同审批驳回，状态变更为「已驳回」' })
  }
  // 归档：原件只回写标记，扫描件同时推进状态（终止合同也可能归档过）
  if (c.archiveOriginal === '是') {
    acts.push({
      action: 'action',
      operator: ADMIN,
      summary: '原件归档确认，是否原件归档变更为「是」'
    })
  }
  if (c.archiveScan === '是') {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: '扫描件归档确认，状态变更为「扫描件已归档」'
    })
  }
  if (c.status === '流程作废') {
    acts.push({
      action: 'status',
      operator: owner,
      summary: `合同由「未提交」流程作废${reason ? `（${reason}）` : ''}`
    })
  }
  if (steps.includes('void') || c.pendingAction === '作废审批中') {
    acts.push({ action: 'action', operator: owner, summary: '发起合同作废审批' })
  }
  if (steps.includes('void')) {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: `合同作废审批通过，状态变更为「合同作废」${reason ? `（${reason}）` : ''}`
    })
  }
  if (steps.includes('terminate') || c.pendingAction === '终止审批中') {
    acts.push({ action: 'action', operator: owner, summary: '发起合同终止审批' })
  }
  if (steps.includes('terminate')) {
    acts.push({
      action: 'status',
      operator: ADMIN,
      summary: '合同终止审批通过，状态变更为「合同终止」'
    })
  }
  return acts
}

registerAuditBaseline('contract', {
  records: () => mockContracts,
  id: (c) => c.id,
  name: (c) => c.name,
  operator: (c) => c.ownerName,
  time: (c) => c.createTime,
  // 与 addContractMock 同口径：带续签原合同的记录由「发起续签」起拟
  createMethod: (c) => (c.renewSourceId != null ? '续签起拟' : '手工新增'),
  // 演示数据的 status/archiveStatus 是写死的终态，按状态反推补齐历史动作
  derive: (c) => deriveContractHistory(c),
  // 状态流转/归档/作废这几项的历史由 derive 逐条产出，不再进创建快照
  snapshotExclude: [
    'status',
    'archiveStatus',
    'archiveOriginal',
    'archiveScan',
    'pendingAction',
    'terminateReason',
    'voidReason',
    'voidReasonDesc'
  ]
})

// 操作日志读取守卫（3.5.1 通用规则）：与合同详情同口径（经办人数据范围 + 归档人本人）；
// 合同只作废不物理删除，记录总能查到
registerAuditReadGuard('contract', (id) => {
  const contract = mockContracts.find((c) => c.id === Number(id))
  return canViewContractMock(contract)
})
