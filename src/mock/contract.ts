// @ts-nocheck
/**
 * 合同管理 Mock 数据（合同主表 + 收款计划 + 发票记录）
 * - 合同：id/code/name/customerId/customerName/contractType/contractRelation/parentId
 *   /amount/signDate/effectiveDate/expiryDate/status/archiveStatus/ownerId/ownerName
 * - 收款计划：id/contractId/planAmount/planDate/actualAmount/actualDate/status
 * - 发票记录：id/contractId/invoiceNo/amount/invoiceDate/taxRate/status
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { runConversion } from './conversion/engine'
import { getEntityFields } from './conversion/entityCatalog'
import { getEnabledConversionMock } from './entityConversion'
import { addSystemClueMock, backfillClueSourceRefCodes } from './clue'
import { getCustomerDetailMock } from './customer'
import { getExpiryClueRuleMock } from './contractExpiryClue'
import { getBiddingNameByIdMock } from './bidding'
import { resolveRemindersMock } from './reminder'

// 注册合同实体的审计字段中文名与状态枚举（供操作日志字段级差异展示）
registerEntityFields(
  'contract',
  {
    name: '合同名称',
    code: '合同编号',
    customerName: '客户名称',
    signSubjectName: '我方合同主体',
    contractType: '合同类型',
    contractRelation: '合同关系',
    amount: '合同金额(万元)',
    signDate: '签约日期',
    effectiveDate: '生效日期',
    expiryDate: '到期日期',
    status: '合同状态',
    archiveStatus: '归档状态',
    ownerName: '负责人',
    paymentAccount: '收款账户',
    subject: '合同标的',
    terms: '付款条款',
    grossProfit: '毛利(万元)',
    renewFlag: '续签标志',
    renewMode: '续签方式',
    archiveOriginal: '是否有正本',
    deliveryCategory: '交付类别',
    draftMode: '起拟方式',
    signStatus: '签订状态'
  },
  {
    enumMaps: {
      contractType: {
        1: '框架合同',
        2: '商务合同',
        3: '战略合同',
        4: '常规合同',
        5: '子合同',
        6: '备忘录',
        7: '终止合同'
      },
      draftMode: {
        existing: '有合同起拟',
        blank: '无合同报备',
        batch: '批量导入'
      }
    }
  }
)

// contractType：1框架合同 2商务合同 3战略合同 4常规合同 5子合同 6备忘录 7终止合同
// contractRelation：主合同/子合同/补充协议/备忘录
// status：草稿/审批中/已生效/已到期/已终止
// archiveStatus：待归档/已归档
export const mockContracts = [
  {
    id: 1,
    code: 'CT2026001',
    name: '中石化华东智慧管网数字化服务框架合同',
    customerId: 2,
    customerName: '中石化华东分公司',
    signSubjectId: 5013381,
    signSubjectName: '中城工联上海',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 850,
    signDate: '2026-06-15',
    effectiveDate: '2026-07-01',
    expiryDate: '2027-06-30',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '中石化指定账户',
    subject: '智慧管网系统软件开发与运维服务',
    terms: '按季度付款，质保期2年',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 210,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（自营）',
      residentService: '需要',
      residentServiceDesc: '现场驻点2人，工作日8小时',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额8%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    contractType: 3,
    contractRelation: '主合同',
    parentId: null,
    amount: 620,
    signDate: '2026-06-20',
    effectiveDate: '2026-07-01',
    expiryDate: '2027-03-31',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    subject: '营销系统功能扩容与性能优化',
    terms: '',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 150,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '月结',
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
    customerName: '南方电网广东电网公司',
    signSubjectId: 5013376,
    signSubjectName: '中城工联佛山',
    contractType: 2,
    contractRelation: '主合同',
    parentId: null,
    amount: 1280,
    signDate: '2026-05-10',
    effectiveDate: '2026-06-01',
    expiryDate: '2028-05-31',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '南网广东指定账户',
    subject: '配网自动化终端设备供货与集成服务',
    terms: '分期付款，验收后30日内付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 320,
    renewMode: '自动顺延一次',
    biddingId: 12,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '不需要',
      settleCycle: '半年结',
      mgmtFeeStandard: '按开票金额6%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '否',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    customerName: '大唐国际发电股份有限公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 480,
    signDate: '2026-04-18',
    effectiveDate: '2026-05-01',
    expiryDate: '2026-12-31',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐国际指定账户',
    subject: '智能巡检机器人硬件采购及现场调试',
    terms: '货到验收付80%，质保期满付20%',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 96,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '自营运营',
      residentService: '需要',
      residentServiceDesc: '现场调试1人',
      settleCycle: '一次结清',
      mgmtFeeStandard: '按开票金额5%收取',
      socialInsurance: '是',
      housingFund: '否',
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
    customerName: '华能山东发电有限公司',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 760,
    signDate: '2026-03-20',
    effectiveDate: '2026-04-01',
    expiryDate: '2027-03-31',
    status: '已生效',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '华能山东指定账户',
    subject: '风电机组运维人力与技术支撑服务',
    terms: '按月结算，次月15日前付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 190,
    renewMode: '自动顺延一次',
    biddingId: 15,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '人力支撑',
      residentService: '需要',
      residentServiceDesc: '现场驻点5人，三班倒',
      settleCycle: '月结',
      mgmtFeeStandard: '按开票金额10%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '双方按责任比例承担',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    contractType: 3,
    contractRelation: '子合同',
    parentId: 1,
    amount: 260,
    signDate: '2026-06-25',
    effectiveDate: '2026-07-10',
    expiryDate: '2027-01-31',
    status: '已生效',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '中石化指定账户',
    subject: '管网二期数据采集模块开发',
    terms: '按里程碑付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 68,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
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
    contractType: 1,
    contractRelation: '补充协议',
    parentId: 1,
    amount: 120,
    signDate: '2026-06-28',
    effectiveDate: '2026-07-15',
    expiryDate: '2027-06-30',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    subject: '追加两座泵站远程监控运维',
    terms: '并入主合同季度结算',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 30,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '不需要',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额8%收取',
      socialInsurance: '是',
      housingFund: '是',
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
    customerName: '国家能源集团宁夏电力公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 540,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '光伏电站并网接入系统集成',
    terms: '',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 135,
    renewMode: '一次性合同',
    biddingId: 18,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '自营运营',
      residentService: '需要',
      residentServiceDesc: '并网调试2人',
      settleCycle: '一次结清',
      mgmtFeeStandard: '按开票金额5%收取',
      socialInsurance: '是',
      housingFund: '否',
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
    customerName: '国投电力控股股份有限公司',
    contractType: 3,
    contractRelation: '主合同',
    parentId: null,
    amount: 380,
    signDate: '2025-01-10',
    effectiveDate: '2025-02-01',
    expiryDate: '2025-12-31',
    status: '已到期',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国投电力指定账户',
    subject: '新能源数据平台日常运维',
    terms: '按月结算',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 95,
    renewMode: '一次性合同',
    // 已由合同到期生成过跟进线索（对应线索种子 id=6），标记幂等避免扫描重复生成
    clueGenerated: true,
    generatedClueId: 6,
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '月结',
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
    customerName: '华电福建能源有限公司',
    contractType: 2,
    contractRelation: '主合同',
    parentId: null,
    amount: 690,
    signDate: '2025-03-15',
    effectiveDate: '2025-04-01',
    expiryDate: '2026-03-31',
    status: '已终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电福建指定账户',
    subject: '燃机电厂DCS控制系统改造',
    terms: '分期付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 172,
    renewMode: '一次性合同',
    biddingId: 9,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '需要',
      residentServiceDesc: '改造期驻场3人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额7%收取',
      socialInsurance: '是',
      housingFund: '是',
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
    customerName: '南方电网广东电网公司',
    contractType: 2,
    contractRelation: '备忘录',
    parentId: 3,
    amount: 0,
    signDate: '2026-05-10',
    effectiveDate: '2026-06-01',
    expiryDate: '2028-05-31',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    subject: '双方战略合作意向与优先合作条款',
    terms: '不涉及金额，指导后续订单',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 0,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '不需要',
      settleCycle: '不涉及',
      mgmtFeeStandard: '不涉及',
      socialInsurance: '否',
      housingFund: '否',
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
    customerName: '三峡新能源发电有限公司',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 1120,
    signDate: '2026-02-28',
    effectiveDate: '2026-03-15',
    expiryDate: '2028-03-14',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '三峡新能源指定账户',
    subject: '海上风电场运维人力外包',
    terms: '按月结算，人力工时计价',
    legalReview: true,
    renewFlag: '续签',
    grossProfit: 224,
    renewMode: '自动顺延一次',
    biddingId: 21,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '人力支撑',
      residentService: '需要',
      residentServiceDesc: '海上平台驻点8人',
      settleCycle: '月结',
      mgmtFeeStandard: '按开票金额12%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
      disputeBearing: '双方按责任比例承担'
    },
    createTime: '2026-02-25 09:00:00',
    updateTime: '2026-03-15 09:00:00'
  },
  {
    id: 13,
    code: 'CT2026011',
    name: '国网浙江电力调度系统改造订单合同',
    customerId: 11,
    customerName: '国家电网浙江电力公司',
    contractType: 3,
    contractRelation: '主合同',
    parentId: null,
    amount: 430,
    signDate: '2026-06-05',
    effectiveDate: '2026-06-20',
    expiryDate: '2027-06-19',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '地区电网调度自动化系统改造',
    terms: '验收后分两期付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 107,
    renewMode: '一次性合同',
    biddingId: 24,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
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
    customerName: '华能山东发电有限公司',
    contractType: 3,
    contractRelation: '子合同',
    parentId: 5,
    amount: 88,
    signDate: '2025-08-10',
    effectiveDate: '2025-08-20',
    expiryDate: '2025-12-31',
    status: '已到期',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '华能山东指定账户',
    subject: '风电机组备品备件供货',
    terms: '货到付款',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 22,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '一次结清',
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
    customerName: '大唐国际发电股份有限公司',
    contractType: 4,
    contractRelation: '补充协议',
    parentId: 4,
    amount: 45,
    signDate: '2026-05-20',
    effectiveDate: '2026-06-01',
    expiryDate: '2027-06-01',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐国际指定账户',
    subject: '延长质保并追加备件',
    terms: '一次性付清',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 12,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '自营运营',
      residentService: '不需要',
      settleCycle: '一次结清',
      mgmtFeeStandard: '按开票金额5%收取',
      socialInsurance: '是',
      housingFund: '否',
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
    customerName: '国家能源集团宁夏电力公司',
    contractType: 4,
    contractRelation: '备忘录',
    parentId: 8,
    amount: 0,
    signDate: '2026-06-30',
    effectiveDate: '2026-07-05',
    expiryDate: '2027-07-04',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '并网后运维合作意向',
    terms: '不涉及金额',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 0,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '自营运营',
      residentService: '不需要',
      settleCycle: '不涉及',
      mgmtFeeStandard: '不涉及',
      socialInsurance: '否',
      housingFund: '否',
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
    customerName: '华电福建能源有限公司',
    contractType: 4,
    contractRelation: '子合同',
    parentId: 10,
    amount: 130,
    signDate: '2025-04-10',
    effectiveDate: '2025-04-20',
    expiryDate: '2025-10-31',
    status: '已终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电福建指定账户',
    subject: 'DCS改造现场技术服务',
    terms: '按阶段付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 32,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '需要',
      residentServiceDesc: '现场2人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额7%收取',
      socialInsurance: '是',
      housingFund: '是',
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
    contractType: 3,
    contractRelation: '补充协议',
    parentId: 2,
    amount: 95,
    signDate: '2026-07-01',
    effectiveDate: '',
    expiryDate: '',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    subject: '追加系统运维范围',
    terms: '',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 24,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '月结',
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
    customerName: '中广核广西防城港核电有限公司',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 980,
    signDate: '2026-04-01',
    effectiveDate: '2026-04-20',
    expiryDate: '2027-04-19',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '中广核广西指定账户',
    subject: '核电站信息化系统运维服务外包',
    terms: '按季度付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 245,
    renewMode: '自动顺延一次',
    biddingId: 27,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（自营）',
      residentService: '需要',
      residentServiceDesc: '现场驻点4人，工作日制',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额9%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    customerName: '黄河上游水电开发有限责任公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 320,
    signDate: '2026-05-25',
    effectiveDate: '2026-06-10',
    expiryDate: '2027-06-09',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '光伏电站无人机巡检服务',
    terms: '按月结算',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 80,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（自营）',
      residentService: '不需要',
      settleCycle: '月结',
      mgmtFeeStandard: '按开票金额6%收取',
      socialInsurance: '是',
      housingFund: '否',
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
    customerName: '中核集团秦山核电有限公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 150,
    signDate: '2025-06-01',
    effectiveDate: '2025-06-15',
    expiryDate: '2025-12-31',
    status: '已到期',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '中核秦山指定账户',
    subject: '核电运维人员技能培训',
    terms: '培训结束一次付清',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 45,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '需要',
      residentServiceDesc: '讲师驻场2人',
      settleCycle: '一次结清',
      mgmtFeeStandard: '按开票金额5%收取',
      socialInsurance: '是',
      housingFund: '否',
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
    customerName: '华润电力江苏有限公司',
    contractType: 2,
    contractRelation: '主合同',
    parentId: null,
    amount: 560,
    signDate: '2025-02-10',
    effectiveDate: '2025-03-01',
    expiryDate: '2026-02-28',
    status: '已终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华润电力指定账户',
    subject: '热电机组年度检修技术支撑',
    terms: '按检修批次付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 140,
    renewMode: '一次性合同',
    biddingId: 6,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '人力支撑',
      residentService: '需要',
      residentServiceDesc: '检修期驻场6人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额8%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '双方按责任比例承担',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    customerName: '国家电网上海电力公司',
    contractType: 3,
    contractRelation: '主合同',
    parentId: null,
    amount: 410,
    signDate: '2026-06-12',
    effectiveDate: '2026-06-28',
    expiryDate: '2027-06-27',
    status: '已生效',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国网上海指定账户',
    subject: '储能电站并网接入集成',
    terms: '验收后分期付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 102,
    renewMode: '一次性合同',
    biddingId: 30,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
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
    customerName: '大唐甘肃发电有限公司',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 720,
    signDate: '2026-03-08',
    effectiveDate: '2026-03-25',
    expiryDate: '2027-03-24',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '大唐甘肃指定账户',
    subject: '风电场自营运营托管服务',
    terms: '按季度付款',
    legalReview: true,
    renewFlag: '续签',
    grossProfit: 180,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '自营运营',
      residentService: '需要',
      residentServiceDesc: '运营团队驻场10人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额11%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是',
      safetyAgreementMode: '协议约定',
      safetyHandling: '安全事故由我司处理',
      safetyBearing: '我司承担经济补偿',
      disputeAgreementMode: '协议约定',
      disputeHandling: '劳动纠纷由我司处理',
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
    customerName: '中广核广西防城港核电有限公司',
    contractType: 3,
    contractRelation: '子合同',
    parentId: 19,
    amount: 160,
    signDate: '2026-04-25',
    effectiveDate: '2026-05-01',
    expiryDate: '2027-04-19',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    subject: '信息化系统专项模块开发',
    terms: '按里程碑付款',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 40,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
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
    customerName: '华能江苏能源开发有限公司',
    contractType: 2,
    contractRelation: '补充协议',
    parentId: null,
    amount: 75,
    signDate: '2026-06-18',
    effectiveDate: '2026-07-01',
    expiryDate: '2027-06-30',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华能江苏指定账户',
    subject: '追加燃机在线监测运维',
    terms: '按季度付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 18,
    renewMode: '无',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '不需要',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额7%收取',
      socialInsurance: '是',
      housingFund: '是',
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
    customerName: '国家电投内蒙古能源有限公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 890,
    signDate: '2026-05-30',
    effectiveDate: '2026-06-15',
    expiryDate: '2027-12-31',
    status: '已生效',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国家电投内蒙古指定账户',
    subject: '风光储一体化监控系统集成',
    terms: '分三期付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 222,
    renewMode: '一次性合同',
    biddingId: 33,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '技术支撑',
      residentService: '需要',
      residentServiceDesc: '集成期驻场4人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额6%收取',
      socialInsurance: '是',
      housingFund: '是',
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
    customerName: '南方电网云南电网公司',
    contractType: 2,
    contractRelation: '主合同',
    parentId: null,
    amount: 640,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '边远地区供电抢修服务外包',
    terms: '',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 160,
    renewMode: '自动顺延一次',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（自营）',
      residentService: '需要',
      residentServiceDesc: '片区驻点6人',
      settleCycle: '月结',
      mgmtFeeStandard: '按开票金额9%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '是'
    },
    createTime: '2026-07-06 10:00:00',
    updateTime: '2026-07-06 10:00:00'
  },
  {
    id: 29,
    code: 'CT2024088',
    name: '国网安徽电力老旧计量装置改造框架合同',
    customerId: 21,
    customerName: '国家电网安徽电力公司',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 350,
    signDate: '2024-05-10',
    effectiveDate: '2024-06-01',
    expiryDate: '2025-05-31',
    status: '已到期',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '国网安徽指定账户',
    subject: '老旧计量装置批量改造',
    terms: '按批次结算',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 87,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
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
    customerName: '华电内蒙古能源有限公司',
    contractType: 3,
    contractRelation: '主合同',
    parentId: null,
    amount: 470,
    signDate: '2025-07-15',
    effectiveDate: '2025-08-01',
    expiryDate: '2026-07-31',
    status: '已终止',
    archiveStatus: '已归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '华电内蒙古指定账户',
    subject: '煤电机组超低排放系统改造',
    terms: '分期付款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 118,
    renewMode: '一次性合同',
    biddingId: 3,
    archiveOriginal: '是',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '季结',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '6'
    },
    createTime: '2025-07-12 09:00:00',
    updateTime: '2026-02-10 16:00:00'
  }
]

const contractScenarioTypes = [5, 6, 7, 5, 6, 7, 5, 6, 7, 5, 6, 7, 5, 6, 7]

mockContracts.push(
  ...contractScenarioTypes.map((contractType, index) => ({
    ...mockContracts[index % 15],
    id: index + 31,
    // code 不在此处赋值：统一由文件末尾的 stampBizCode 按 id + createTime 派生，避免两套编号规则

    name: `${['区域实施子合同', '项目合作备忘录', '终止项目留档合同'][index % 3]}${index + 1}`,
    contractType,
    contractRelation: contractType === 5 ? '子合同' : contractType === 6 ? '备忘录' : '主合同',
    parentId: contractType === 5 ? (index % 10) + 1 : null,
    amount: 120 + index * 45,
    status: ['草稿', '审批中', '已生效', '已到期', '已终止'][index % 5],
    archiveStatus: index % 2 === 0 ? '待归档' : '已归档',
    signDate: `2026-0${(index % 6) + 1}-15`,
    effectiveDate: `2026-0${(index % 6) + 1}-20`,
    expiryDate: `2027-0${(index % 6) + 1}-19`,
    ownerId: (index % 5) + 1,
    ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
    createTime: `2026-0${(index % 6) + 1}-10 09:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 中石化集团（customerId=1）集团框架合同，供客户详情"合同"展示
mockContracts.push({
  id: 46,
  code: 'CT2026046',
  name: '中石化集团数字化转型战略框架合同',
  customerId: 1,
  customerName: '中石化集团有限公司',
  contractType: 1,
  contractRelation: '主合同',
  parentId: null,
  amount: 2600,
  signDate: '2026-06-30',
  effectiveDate: '2026-07-10',
  expiryDate: '2028-07-09',
  status: '已生效',
  archiveStatus: '已归档',
  ownerId: 1,
  ownerName: '超级管理员',
  paymentAccount: '中石化集团指定账户',
  subject: '集团数字化平台建设与运维服务',
  terms: '按里程碑付款，质保期2年',
  legalReview: true,
  renewFlag: '新签',
  grossProfit: 620,
  renewMode: '到期重新签订',
  biddingId: null,
  archiveOriginal: '是',
  deliveryCategory: '支撑型/自营型',
  deliveryInfo: {
    businessType: '服务外包（自营）',
    residentService: '需要',
    residentServiceDesc: '现场驻点5人，工作日8小时',
    settleCycle: '季结',
    mgmtFeeStandard: '按开票金额8%收取',
    socialInsurance: '是',
    housingFund: '是',
    disabilityFund: '是',
    safetyAgreementMode: '协议约定',
    safetyHandling: '安全事故由我司处理',
    safetyBearing: '我司承担经济补偿',
    disputeAgreementMode: '协议约定',
    disputeHandling: '劳动纠纷由我司处理',
    disputeBearing: '我司承担经济补偿'
  },
  createTime: '2026-06-25 10:00:00',
  updateTime: '2026-07-10 16:00:00'
})

// 存量合同统一补默认起拟方式与签订状态：均视为「有合同起拟」且已签订正式合同
// （scenario 数据由 mockContracts[index%15] 展开继承，id46 也在内，故在此统一兜底）
mockContracts.forEach((c) => {
  if (!c.draftMode) c.draftMode = 'existing'
  if (!c.signStatus) c.signStatus = '已签订'
})

// 无合同报备起拟合同种子：先报备审批通过后起拟，正式合同后补
// 未签订（signStatus=未签订）= 尚未补齐正式合同；已签订 = 已登记补签
mockContracts.push(
  {
    id: 47,
    code: 'CT2026047',
    name: '国网江苏应急抢修服务无合同报备合同',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 180,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: '',
    subject: '迎峰度夏应急抢修先行服务',
    terms: '正式合同签订后补充条款',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 45,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '服务外包（自营）',
      residentService: '需要',
      residentServiceDesc: '应急驻点3人',
      settleCycle: '一次结清',
      mgmtFeeStandard: '按开票金额6%收取',
      socialInsurance: '是',
      housingFund: '否',
      disabilityFund: '否'
    },
    draftMode: 'blank',
    signStatus: '未签订',
    expectedSignDate: '2026-09-30',
    createTime: '2026-07-20 10:00:00',
    updateTime: '2026-07-20 10:00:00'
  },
  {
    id: 48,
    code: 'CT2026048',
    name: '大唐甘肃风电抢险先行服务无合同报备合同',
    customerId: 17,
    customerName: '大唐甘肃发电有限公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 96,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '已生效',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '风电场汛期抢险先行服务',
    terms: '正式合同签订后补充条款',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 24,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '一次结清',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    draftMode: 'blank',
    signStatus: '未签订',
    expectedSignDate: '2026-08-31',
    createTime: '2026-07-15 09:00:00',
    updateTime: '2026-07-18 16:00:00'
  },
  {
    id: 49,
    code: 'CT2026049',
    name: '华能山东运维应急支撑无合同报备合同',
    customerId: 6,
    customerName: '华能山东发电有限公司',
    contractType: 4,
    contractRelation: '主合同',
    parentId: null,
    amount: 210,
    signDate: '2026-07-10',
    effectiveDate: '2026-07-10',
    expiryDate: '2027-07-09',
    status: '已生效',
    archiveStatus: '已归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '华能山东指定账户',
    subject: '风电机组运维应急支撑服务',
    terms: '按月结算',
    legalReview: true,
    renewFlag: '新签',
    grossProfit: 52,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '是',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '人力支撑',
      residentService: '需要',
      residentServiceDesc: '现场驻点2人',
      settleCycle: '月结',
      mgmtFeeStandard: '按开票金额8%收取',
      socialInsurance: '是',
      housingFund: '是',
      disabilityFund: '否'
    },
    draftMode: 'blank',
    signStatus: '已签订',
    expectedSignDate: '2026-07-10',
    createTime: '2026-06-25 10:00:00',
    updateTime: '2026-07-10 16:00:00'
  }
)

// 专用作废合同种子：承载「审批中 / 草稿」两种作废前状态，避免占用既有演示样本
// 实际置「已作废」在下方 VOID_CONTRACT_SEEDS 的 normalize 环节统一完成
mockContracts.push(
  {
    id: 50,
    code: 'CT2026050',
    name: '中海油天津化工研究院实验数据管理平台采购合同',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    contractType: 1,
    contractRelation: '主合同',
    parentId: null,
    amount: 268,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '审批中',
    archiveStatus: '待归档',
    ownerId: 2,
    ownerName: '王建国',
    paymentAccount: '',
    subject: '实验数据采集与管理平台建设',
    terms: '分三期支付，验收后付尾款 20%',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 62,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '紧密型',
    deliveryInfo: {
      businessType: '业务分包（紧密型）',
      settleCycle: '分期结算',
      mgmtFeeStandard: '回款金额（含税）',
      mgmtFeeRate: '5'
    },
    draftMode: 'existing',
    signStatus: '未签订',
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
    contractType: 2,
    contractRelation: '主合同',
    parentId: null,
    amount: 84,
    signDate: '',
    effectiveDate: '',
    expiryDate: '',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 3,
    ownerName: '李慧敏',
    paymentAccount: '',
    subject: '风机集中监控系统年度运维',
    terms: '按季度结算，响应时效 4 小时',
    legalReview: false,
    renewFlag: '新签',
    grossProfit: 19,
    renewMode: '一次性合同',
    biddingId: null,
    archiveOriginal: '否',
    deliveryCategory: '支撑型/自营型',
    deliveryInfo: {
      businessType: '人力支撑',
      residentService: '需要',
      residentServiceDesc: '现场驻点1人',
      settleCycle: '季结',
      mgmtFeeStandard: '按开票金额6%收取',
      socialInsurance: '是',
      housingFund: '否',
      disabilityFund: '否'
    },
    draftMode: 'existing',
    signStatus: '未签订',
    expectedSignDate: '2026-09-30',
    createTime: '2026-08-08 14:10:00',
    updateTime: '2026-08-15 09:30:00'
  }
)

let nextContractId = 52

// 收款计划（status：待收款/已收款/已逾期）
export const mockPayments = [
  {
    id: 1,
    contractId: 1,
    planAmount: 255,
    planDate: '2026-09-30',
    actualAmount: 255,
    actualDate: '2026-09-28',
    status: '已收款',
    remark: '第一笔款项'
  },
  {
    id: 2,
    contractId: 1,
    planAmount: 255,
    planDate: '2026-12-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '第二笔款项'
  },
  {
    id: 3,
    contractId: 1,
    planAmount: 340,
    planDate: '2027-03-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '第三笔款项'
  },
  {
    id: 4,
    contractId: 3,
    planAmount: 640,
    planDate: '2026-09-30',
    actualAmount: 640,
    actualDate: '2026-09-25',
    status: '已收款',
    remark: '首期验收款'
  },
  {
    id: 5,
    contractId: 3,
    planAmount: 640,
    planDate: '2027-03-31',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '二期款'
  },
  {
    id: 6,
    contractId: 4,
    planAmount: 384,
    planDate: '2026-06-30',
    actualAmount: 384,
    actualDate: '2026-06-28',
    status: '已收款',
    remark: '验收款80%'
  },
  {
    id: 7,
    contractId: 4,
    planAmount: 96,
    planDate: '2027-01-15',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '质保金20%'
  },
  {
    id: 8,
    contractId: 5,
    planAmount: 63,
    planDate: '2026-05-15',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '4月人力服务费逾期未收'
  },
  {
    id: 9,
    contractId: 5,
    planAmount: 63,
    planDate: '2026-06-15',
    actualAmount: 63,
    actualDate: '2026-06-14',
    status: '已收款',
    remark: '5月人力服务费'
  },
  {
    id: 10,
    contractId: 9,
    planAmount: 190,
    planDate: '2025-07-15',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '上半年运维费逾期'
  },
  {
    id: 11,
    contractId: 9,
    planAmount: 190,
    planDate: '2026-01-15',
    actualAmount: 190,
    actualDate: '2026-01-10',
    status: '已收款',
    remark: '下半年运维费'
  },
  {
    id: 12,
    contractId: 12,
    planAmount: 280,
    planDate: '2026-06-30',
    actualAmount: 280,
    actualDate: '2026-06-29',
    status: '已收款',
    remark: '一季度人力费'
  },
  {
    id: 13,
    contractId: 12,
    planAmount: 280,
    planDate: '2026-09-30',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '二季度人力费'
  },
  {
    id: 14,
    contractId: 19,
    planAmount: 245,
    planDate: '2026-07-31',
    actualAmount: null,
    actualDate: null,
    status: '已逾期',
    remark: '二季度服务费逾期'
  },
  {
    id: 15,
    contractId: 23,
    planAmount: 205,
    planDate: '2026-09-30',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: '首期接入款'
  },
  {
    id: 16,
    contractId: 24,
    planAmount: 180,
    planDate: '2026-06-30',
    actualAmount: 180,
    actualDate: '2026-06-25',
    status: '已收款',
    remark: '一季度托管费'
  }
]
let nextPaymentId = 21

// 发票记录（status：待开票/已开票/已作废）
export const mockInvoices = [
  {
    id: 1,
    contractId: 1,
    invoiceNo: 'INV202606001',
    amount: 255,
    invoiceDate: '2026-09-25',
    taxRate: 0.06,
    status: '已开票',
    remark: '第一期发票'
  },
  {
    id: 2,
    contractId: 1,
    invoiceNo: '',
    amount: 340,
    invoiceDate: '',
    taxRate: 0.06,
    status: '待开票',
    remark: '第三期待开票'
  },
  {
    id: 3,
    contractId: 3,
    invoiceNo: 'INV202609010',
    amount: 640,
    invoiceDate: '2026-09-26',
    taxRate: 0.13,
    status: '已开票',
    remark: '设备货物增值税专用发票'
  },
  {
    id: 4,
    contractId: 4,
    invoiceNo: 'INV202606020',
    amount: 384,
    invoiceDate: '2026-06-29',
    taxRate: 0.13,
    status: '已开票',
    remark: '机器人采购专用发票'
  },
  {
    id: 5,
    contractId: 5,
    invoiceNo: 'INV202605008',
    amount: 63,
    invoiceDate: '2026-05-20',
    taxRate: 0.06,
    status: '已作废',
    remark: '税号有误已作废重开'
  },
  {
    id: 6,
    contractId: 5,
    invoiceNo: 'INV202605009',
    amount: 63,
    invoiceDate: '2026-05-22',
    taxRate: 0.06,
    status: '已开票',
    remark: '人力服务费专用发票（重开）'
  },
  {
    id: 7,
    contractId: 9,
    invoiceNo: 'INV202601005',
    amount: 190,
    invoiceDate: '2026-01-12',
    taxRate: 0.06,
    status: '已开票',
    remark: '运维服务普通发票'
  },
  {
    id: 8,
    contractId: 12,
    invoiceNo: 'INV202606030',
    amount: 280,
    invoiceDate: '2026-06-30',
    taxRate: 0.09,
    status: '已开票',
    remark: '人力外包服务专用发票'
  },
  {
    id: 9,
    contractId: 12,
    invoiceNo: '',
    amount: 280,
    invoiceDate: '',
    taxRate: 0.09,
    status: '待开票',
    remark: '二季度待开票'
  },
  {
    id: 10,
    contractId: 19,
    invoiceNo: 'INV202607011',
    amount: 245,
    invoiceDate: '2026-07-05',
    taxRate: 0.06,
    status: '已作废',
    remark: '开票金额错误已作废'
  },
  {
    id: 11,
    contractId: 23,
    invoiceNo: '',
    amount: 205,
    invoiceDate: '',
    taxRate: 0.13,
    status: '待开票',
    remark: '首期接入款待开票'
  },
  {
    id: 12,
    contractId: 24,
    invoiceNo: 'INV202606040',
    amount: 180,
    invoiceDate: '2026-06-27',
    taxRate: 0.06,
    status: '已开票',
    remark: '运营托管服务普通发票'
  }
]
let nextInvoiceId = 16

// 业务编号统一：把种子里的历史短编号（CT2026001）整体升级为标准格式（HT-202608-0001-x）
// 必须在所有 push 之后执行，保证 scenario / 补种记录一并覆盖
stampBizCode(mockContracts, 'contract')

// 回填到期衍生线索(sourceType=3)的溯源编号快照：本模块编号已就绪，线索模块先于此执行故无法自取
backfillClueSourceRefCodes(3, (id) => mockContracts.find((c) => c.id === id)?.code || '')

// 关联招投标项目名称回填：与 biddingId 成对，从招投标 mock 反查真实名（数据同源，单点维护）
// 详情/导出读 biddingName 展示真实项目名，未关联（biddingId=null）保持为 null
mockContracts.forEach((c) => {
  c.biddingName = getBiddingNameByIdMock(c.biddingId)
})

// 演示用作废合同种子：id → { 作废原因枚举, 原因说明 }
// voidReason 枚举对齐 views/contract/list/constants.ts：1录入错误 2重复合同 3客户取消 4条款变更重签 5其他
// 选型约束：避开被 biddingFee / contractFlow 引用及带回款、发票子表的合同，
// 且保证草稿/审批中/已生效/已到期/已终止五种作废前状态在默认列表中均有剩余样本
const VOID_CONTRACT_SEEDS = {
  8: { voidReason: 1, voidReasonDesc: '合同金额与签约主体录入错误，作废后重新起拟' },
  // 原因说明引用的重复合同编号从主表实时取，避免编号规则变更后文案里残留旧格式
  18: { voidReason: 2, voidReasonDesc: `与合同 ${mockContracts.find((c) => c.id === 16)?.code} 内容重复，保留前者` },
  6: { voidReason: 3, voidReasonDesc: '客户内部预算取消，项目不再执行' },
  11: { voidReason: 4, voidReasonDesc: '付款条款调整，双方协商换签新合同' },
  26: { voidReason: 5, voidReasonDesc: '集团统一调整签约主体，原合同作废' },
  14: { voidReason: 1, voidReasonDesc: '到期日期录入有误，作废后按实际周期重签' },
  22: { voidReason: 3, voidReasonDesc: '客户终止合作并要求作废存档合同' },
  // 50/51 为专用作废种子（审批中 / 草稿两种作废前状态），不占用既有演示样本
  50: { voidReason: 4, voidReasonDesc: '审批过程中主体与结算方式调整，撤回作废后重新报审' },
  51: { voidReason: 5, voidReasonDesc: '客户改由集团框架协议采购，本合同不再起拟' }
}

// 补齐作废相关字段：命中种子的置「已作废」并留存作废前状态，其余给出统一默认值
mockContracts.forEach((c) => {
  const seed = VOID_CONTRACT_SEEDS[c.id]
  if (seed && c.status !== '已作废') {
    c.preVoidStatus = c.status
    c.status = '已作废'
    c.voidReason = seed.voidReason
    c.voidReasonDesc = seed.voidReasonDesc
  } else {
    c.preVoidStatus = c.preVoidStatus ?? null
    c.voidReason = c.voidReason ?? null
    c.voidReasonDesc = c.voidReasonDesc ?? ''
  }
})

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 合同 Mock 函数 ====================

export function getContractListMock(params = {}) {
  // 前端无定时任务：每次拉取列表前按规则惰性扫描，自动补齐到期跟进线索
  scanExpiryContractClueMock()
  const {
    code,
    name,
    customerName,
    contractType,
    status,
    archiveStatus,
    draftMode,
    signStatus,
    ownerName,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = [...mockContracts]
  // 默认排除已作废合同（由列表页「已作废」Tab 单独承载）；显式传 status=已作废 时才展示
  if (status !== '已作废') list = list.filter((c) => c.status !== '已作废')
  if (code) list = list.filter((c) => matchBizCode(c.code, code))
  if (name) list = list.filter((c) => c.name.includes(name))
  if (customerName) list = list.filter((c) => c.customerName.includes(customerName))
  if (contractType) list = list.filter((c) => c.contractType === Number(contractType))
  if (status) list = list.filter((c) => c.status === status)
  if (archiveStatus) list = list.filter((c) => c.archiveStatus === archiveStatus)
  if (draftMode) list = list.filter((c) => c.draftMode === draftMode)
  if (signStatus) list = list.filter((c) => c.signStatus === signStatus)
  if (ownerName) list = list.filter((c) => c.ownerName.includes(ownerName))
  // 创建时间范围过滤：含起止当日（止日补全天 23:59:59）
  if (startTime) list = list.filter((c) => c.createTime >= startTime)
  if (endTime) list = list.filter((c) => c.createTime <= endTime + ' 23:59:59')
  return paginate(list, page, pageSize)
}

export function getContractDetailMock(id) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  return contract
}

/** 按客户 ID 获取合同（供客户详情聚合使用） */
export function getContractsByCustomerMock(customerId) {
  return mockContracts.filter((c) => c.customerId === customerId)
}

export function addContractMock(data) {
  const contractId = nextContractId++
  const createdAt = new Date().toLocaleString('zh-CN')
  const newContract = {
    id: contractId,
    // 编号由统一生成器派生，保证与列表既有数据同格式
    code: data.code || nextBizCode('contract', contractId, createdAt),
    name: data.name || '',
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    signSubjectId: data.signSubjectId ?? null,
    signSubjectName: data.signSubjectName || '',
    contractType: data.contractType ?? 1,
    contractRelation: data.contractRelation || '主合同',
    parentId: data.parentId ?? null,
    amount: data.amount ?? 0,
    signDate: data.signDate || '',
    effectiveDate: data.effectiveDate || '',
    expiryDate: data.expiryDate || '',
    status: '草稿',
    archiveStatus: '待归档',
    ownerId: 1,
    ownerName: '超级管理员',
    paymentAccount: data.paymentAccount || '',
    subject: data.subject || '',
    terms: data.terms || '',
    legalReview: !!data.legalReview,
    renewFlag: data.renewFlag || '新签',
    grossProfit: data.grossProfit ?? 0,
    renewMode: data.renewMode || '无',
    biddingId: data.biddingId ?? null,
    biddingName: getBiddingNameByIdMock(data.biddingId ?? null),
    archiveOriginal: data.archiveOriginal || '否',
    deliveryCategory: data.deliveryCategory || '',
    deliveryInfo: data.deliveryInfo || {},
    expectedSignDate: data.expectedSignDate || '',
    // 起拟方式：默认有合同起拟；无合同报备(blank)起拟初始未签订，其余视为已签订
    draftMode: data.draftMode || 'existing',
    signStatus: data.signStatus || (data.draftMode === 'blank' ? '未签订' : '已签订'),
    createTime: createdAt,
    updateTime: createdAt
  }
  mockContracts.unshift(newContract)
  // 记录新增操作日志
  recordAudit({
    entityType: 'contract',
    entityId: newContract.id,
    entityName: newContract.name,
    action: 'create',
    summary: `新增合同「${newContract.name}」`
  })
  return newContract
}

export function updateContractMock(id, data) {
  const index = mockContracts.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('合同不存在')
  // 变更前快照，用于计算字段级差异
  const before = { ...mockContracts[index] }
  mockContracts[index] = {
    ...mockContracts[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // biddingId 变更时同步回填 biddingName，保持成对一致（编辑表单只提交 id）
  if ('biddingId' in data) {
    mockContracts[index].biddingName = getBiddingNameByIdMock(mockContracts[index].biddingId)
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('contract', id, mockContracts[index].name, before, data)
  return true
}

/**
 * 作废合同（status → 已作废，留存作废前状态供恢复；须填作废原因）
 * @param {number} id 合同 ID
 * @param {{voidReason:number, voidReasonDesc?:string}} data 作废原因
 */
export function voidContractMock(id, data = {}) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  if (contract.status === '已作废') throw new Error('该合同已是作废状态')
  if (data.voidReason == null) throw new Error('请选择作废原因')
  const from = contract.status
  contract.preVoidStatus = from
  contract.status = '已作废'
  contract.voidReason = data.voidReason
  contract.voidReasonDesc = data.voidReasonDesc || ''
  contract.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'contract',
    entityId: id,
    entityName: contract.name,
    action: 'status',
    summary: `合同由「${from}」作废`
  })
  return true
}

/** 恢复作废合同（已作废 → 还原作废前状态，无留存则回草稿，清空作废原因） */
export function restoreContractMock(id) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  if (contract.status !== '已作废') throw new Error('该合同非作废状态，无需恢复')
  const target = contract.preVoidStatus || '草稿'
  contract.status = target
  contract.preVoidStatus = null
  contract.voidReason = null
  contract.voidReasonDesc = ''
  contract.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'contract',
    entityId: id,
    entityName: contract.name,
    action: 'status',
    summary: `恢复作废合同，状态还原为「${target}」`
  })
  return true
}

/**
 * 登记正式合同签订（无合同报备起拟合同补齐正式合同）
 * 将 signStatus 置为「已签订」并回填签订日期，同时补齐生效日期（若为空）
 */
export function registerContractSignMock(id, data = {}) {
  const contract = mockContracts.find((c) => c.id === id)
  if (!contract) throw new Error('合同不存在')
  if (contract.draftMode !== 'blank') throw new Error('仅无合同报备起拟的合同需要登记正式合同签订')
  if (contract.signStatus === '已签订') throw new Error('该合同正式合同已登记签订')
  const signDate = data.signDate || ''
  if (!signDate) throw new Error('请填写正式合同签订日期')
  contract.signStatus = '已签订'
  contract.signDate = signDate
  if (!contract.effectiveDate) contract.effectiveDate = signDate
  contract.updateTime = new Date().toLocaleString('zh-CN')
  // 记录登记签订操作日志
  recordAudit({
    entityType: 'contract',
    entityId: id,
    entityName: contract.name,
    action: 'action',
    summary: `登记正式合同签订：签订日期 ${signDate}`
  })
  // 正式合同已补齐：关闭该合同「补齐合同」到期提醒，避免僵尸待办
  resolveRemindersMock((r) => r.sourceType === 'blankDraftContract' && r.sourceId === id)
  return true
}

// ==================== 收款计划 Mock 函数 ====================

export function getPaymentListMock(contractId) {
  return mockPayments.filter((p) => p.contractId === contractId)
}

export function addPaymentMock(data) {
  const newPayment = {
    id: nextPaymentId++,
    contractId: data.contractId,
    planAmount: data.planAmount ?? 0,
    planDate: data.planDate || '',
    actualAmount: null,
    actualDate: null,
    status: '待收款',
    remark: data.remark || ''
  }
  mockPayments.push(newPayment)
  // 记录新增收款计划操作日志
  const contract = mockContracts.find((c) => c.id === data.contractId)
  recordAudit({
    entityType: 'contract',
    entityId: data.contractId,
    entityName: contract?.name || '',
    action: 'action',
    summary: `新增收款计划：计划金额 ${newPayment.planAmount} 万元，计划日期 ${newPayment.planDate || '空'}`
  })
  return newPayment
}

export function confirmPaymentMock(id, data) {
  const payment = mockPayments.find((p) => p.id === id)
  if (!payment) throw new Error('收款计划不存在')
  payment.actualAmount = data.actualAmount
  payment.actualDate = data.actualDate
  payment.status = '已收款'
  // 记录确认收款操作日志
  const contract = mockContracts.find((c) => c.id === payment.contractId)
  recordAudit({
    entityType: 'contract',
    entityId: payment.contractId,
    entityName: contract?.name || '',
    action: 'action',
    summary: `确认收款：实收金额 ${data.actualAmount ?? 0} 万元，收款日期 ${data.actualDate || '空'}`
  })
  return true
}

// ==================== 发票记录 Mock 函数 ====================

export function getInvoiceListMock(contractId) {
  return mockInvoices.filter((i) => i.contractId === contractId)
}

export function addInvoiceMock(data) {
  const newInvoice = {
    id: nextInvoiceId++,
    contractId: data.contractId,
    invoiceNo: data.invoiceNo || '',
    amount: data.amount ?? 0,
    invoiceDate: data.invoiceDate || '',
    taxRate: data.taxRate ?? 0.06,
    status: '已开票',
    remark: data.remark || ''
  }
  mockInvoices.push(newInvoice)
  // 记录开具发票操作日志
  const contract = mockContracts.find((c) => c.id === data.contractId)
  recordAudit({
    entityType: 'contract',
    entityId: data.contractId,
    entityName: contract?.name || '',
    action: 'action',
    summary: `开具发票：发票号 ${newInvoice.invoiceNo || '空'}，金额 ${newInvoice.amount} 万元`
  })
  return newInvoice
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
  const { result, hasEmptyRequired, emptyFields } = runConversion(config, contract, conversionCtx)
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
      sourceRefCode: contract.code
    }
  )
  // 幂等标记回写
  contract.clueGenerated = true
  contract.generatedClueId = clue.id
  contract.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'contract',
    entityId: contract.id,
    entityName: contract.name,
    action: 'action',
    summary: `合同到期生成跟进线索「${clue.customerName}」`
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
 * 按「合同到期线索生成规则」自动扫描并生成跟进线索
 * 触发条件：规则启用 && 未生成过线索 && expiryDate 有效 && 合同未终止
 *          && 距到期天数 <= 提前天数（即已进入「到期前 N 天」窗口，含已过期）。
 * 前端无定时任务，改由合同列表加载时惰性调用；单条失败不阻断整体。
 * @returns {{generated:number, scanned:number}}
 */
export function scanExpiryContractClueMock() {
  const rule = getExpiryClueRuleMock()
  if (!rule.enabled) return { generated: 0, scanned: 0 }
  const candidates = mockContracts.filter((c) => {
    // 已终止、已作废合同不再生成到期跟进线索（作废合同已无履约与续签价值）
    if (c.clueGenerated || c.status === '已终止' || c.status === '已作废' || !c.expiryDate)
      return false
    const days = daysUntil(c.expiryDate)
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
