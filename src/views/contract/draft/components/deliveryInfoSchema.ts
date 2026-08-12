/**
 * 合同交付信息 Schema
 * 依据 SRS 3.5「合同起拟-无合同报备」交付信息字段清单，分支撑型/自营型、紧密型两类。
 *
 * 说明：录入表单（DeliveryInfoForm）已改为配置驱动，字段由「页面字段编排」维护
 * （contract/contract_draft/delivery_support|delivery_tight），条件必填走运行时联动规则。
 * 本 schema 现仅供合同详情（ContractDetail）只读展示按 prop 取 label 与过滤空值项使用。
 */

/** 交付信息表单数据（键值对，键为字段 prop） */
export type DeliveryFormData = Record<string, unknown>

/** 单个字段的渲染与校验描述 */
export interface FieldSchema {
  /** 字段标识，同时作为 v-model 键与校验 prop */
  prop: string
  /** 表单项标签 */
  label: string
  /** 控件类型 */
  type: 'select' | 'input' | 'number' | 'textarea'
  /** 下拉选项（type 为 select 时使用） */
  options?: string[]
  /** 栅格宽度，默认 12，textarea 默认 24 */
  span?: number
  /** 文本长度上限 */
  maxlength?: number
  /** 数字/文本单位提示 */
  unit?: string
  /** 静态必填 */
  required?: boolean
  /** 条件必填：返回 true 时该字段必填 */
  requiredWhen?: (data: DeliveryFormData) => boolean
}

// ==================== 选项常量 ====================
const YES_NO = ['是', '否']
const NEED_OPTIONS = ['需要', '不需要']
const SETTLE_CYCLE = ['月结', '季结', '一次性结款', '半年结', '年结', '分期付款']
const AGREEMENT_MODE = ['协议约定', '会议纪要约定', '口头约定']
const SAFE_HANDLING = ['安全事故由客户介入处理', '安全事故由我司处理']
const DISPUTE_HANDLING = ['劳动纠纷由客户介入处理', '劳动纠纷由我司处理']
const BEARING = ['客户承担经济补偿', '共同承担经济补偿', '我司承担经济补偿']
// 发票类型/开票内容来源于字典，原型内置常用取值
const INVOICE_TYPE = ['增值税专用发票', '增值税普通发票']
const INVOICE_CONTENT = ['技术服务费', '劳务费', '咨询服务费', '软件开发费']
// 支撑型/自营型专用取值
const SUPPORT_BUSINESS_TYPE = [
  '服务外包（自营）',
  '派遣服务（人事派遣）',
  '现代服务（人事服务）',
  '服务外包（支撑型）',
  '服务外包（灵活用工）',
  '自营服务（内部结算）',
  '服务外包（全风险）'
]
const SUPPORT_TAX_STANDARD = ['服务管理费', '代收代付费', '开票金额', '其他']
// 紧密型专用取值
const TIGHT_BUSINESS_TYPE = ['业务分包（紧密型）', '硬转服（结算）']
const TIGHT_TAX_STANDARD = [
  '回款金额（含税）',
  '回款金额（不含税）',
  '开票金额（含税）',
  '开票金额（不含税）',
  '应付金额（含管理费）',
  '应付金额（不含管理费）'
]

// ==================== 条件必填判定 ====================
/** 驻点服务选“需要”时联动必填 */
const whenResidentNeeded = (d: DeliveryFormData) => d.residentService === '需要'
/** 是否同意垫资选“是”时联动必填 */
const whenAdvanceAgreed = (d: DeliveryFormData) => d.allowAdvance === '是'

// ==================== 支撑型/自营型 交付信息（26 项）====================
export const SUPPORT_SCHEMA: FieldSchema[] = [
  {
    prop: 'businessType',
    label: '业务类型',
    type: 'select',
    options: SUPPORT_BUSINESS_TYPE,
    required: true
  },
  {
    prop: 'residentService',
    label: '驻点服务',
    type: 'select',
    options: NEED_OPTIONS,
    required: true
  },
  {
    prop: 'residentServiceDesc',
    label: '驻点服务约定内容及形式',
    type: 'textarea',
    maxlength: 500,
    requiredWhen: whenResidentNeeded
  },
  { prop: 'invoiceType', label: '发票类型', type: 'select', options: INVOICE_TYPE },
  { prop: 'customerTaxRate', label: '向客户收取税率', type: 'input', maxlength: 20, unit: '%' },
  { prop: 'taxStandard', label: '税金收取标准', type: 'select', options: SUPPORT_TAX_STANDARD },
  {
    prop: 'taxStandardOther',
    label: '税金收取标准其他说明',
    type: 'input',
    maxlength: 200,
    requiredWhen: (d) => d.taxStandard === '其他'
  },
  { prop: 'invoiceContent', label: '开票内容', type: 'select', options: INVOICE_CONTENT },
  { prop: 'settleCycle', label: '结算周期', type: 'select', options: SETTLE_CYCLE, required: true },
  {
    prop: 'mgmtFeeStandard',
    label: '管理费收取标准',
    type: 'input',
    maxlength: 200,
    required: true
  },
  { prop: 'otherSettle', label: '其他结算内容', type: 'textarea', maxlength: 500 },
  { prop: 'allowAdvance', label: '是否同意垫资', type: 'select', options: YES_NO },
  {
    prop: 'maxAdvanceAmount',
    label: '最高垫资金额',
    type: 'number',
    unit: '元',
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advanceAgreement',
    label: '垫资约定',
    type: 'textarea',
    maxlength: 500,
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advancePeriod',
    label: '垫资期限',
    type: 'number',
    unit: '月',
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advanceInterest',
    label: '垫资利息结算标准',
    type: 'input',
    maxlength: 200,
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'socialInsurance',
    label: '全日制员工是否缴纳社保',
    type: 'select',
    options: YES_NO,
    required: true
  },
  {
    prop: 'housingFund',
    label: '全日制员工是否缴纳公积金',
    type: 'select',
    options: YES_NO,
    required: true
  },
  {
    prop: 'disabilityFund',
    label: '残保金是否收取',
    type: 'select',
    options: YES_NO,
    required: true
  },
  { prop: 'commercialInsurance', label: '是否参加商业险', type: 'select', options: YES_NO },
  {
    prop: 'safetyAgreementMode',
    label: '安全管理责任约定方式',
    type: 'select',
    options: AGREEMENT_MODE,
    required: true
  },
  {
    prop: 'safetyHandling',
    label: '安全管理责任处理',
    type: 'select',
    options: SAFE_HANDLING,
    required: true
  },
  {
    prop: 'safetyBearing',
    label: '安全管理责任承担',
    type: 'select',
    options: BEARING,
    required: true
  },
  {
    prop: 'disputeAgreementMode',
    label: '纠纷责任约定方式',
    type: 'select',
    options: AGREEMENT_MODE,
    required: true
  },
  {
    prop: 'disputeHandling',
    label: '纠纷处理',
    type: 'select',
    options: DISPUTE_HANDLING,
    required: true
  },
  {
    prop: 'disputeBearing',
    label: '纠纷责任承担',
    type: 'select',
    options: BEARING,
    required: true
  }
]

// ==================== 紧密型 交付信息（31 项）====================
export const TIGHT_SCHEMA: FieldSchema[] = [
  {
    prop: 'businessType',
    label: '业务类型',
    type: 'select',
    options: TIGHT_BUSINESS_TYPE,
    required: true
  },
  { prop: 'residentService', label: '驻点服务', type: 'select', options: NEED_OPTIONS },
  {
    prop: 'residentServiceDesc',
    label: '驻点服务约定内容及形式',
    type: 'textarea',
    maxlength: 500
  },
  { prop: 'invoiceType', label: '发票类型', type: 'select', options: INVOICE_TYPE },
  { prop: 'customerTaxRate', label: '向客户收取税率', type: 'input', maxlength: 20, unit: '%' },
  { prop: 'taxStandard', label: '税金收取标准', type: 'select', options: TIGHT_TAX_STANDARD },
  {
    prop: 'taxStandardOther',
    label: '税金收取标准其他说明',
    type: 'input',
    maxlength: 200,
    requiredWhen: (d) => d.taxStandard === '其他'
  },
  { prop: 'invoiceContent', label: '开票内容', type: 'select', options: INVOICE_CONTENT },
  { prop: 'settleCycle', label: '结算周期', type: 'select', options: SETTLE_CYCLE },
  { prop: 'mgmtFeeStandard', label: '管理费收取标准', type: 'select', options: TIGHT_TAX_STANDARD },
  { prop: 'mgmtFeeRate', label: '收取管理费率', type: 'input', maxlength: 20, unit: '%' },
  { prop: 'otherSettle', label: '其他结算内容', type: 'textarea', maxlength: 500 },
  { prop: 'disabilityFund', label: '残保金是否收取', type: 'select', options: YES_NO },
  { prop: 'allowAdvance', label: '是否同意垫资', type: 'select', options: YES_NO },
  {
    prop: 'maxAdvanceAmount',
    label: '最高垫资金额',
    type: 'number',
    unit: '元',
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advanceAgreement',
    label: '垫资约定',
    type: 'textarea',
    maxlength: 500,
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advancePeriod',
    label: '垫资期限',
    type: 'number',
    unit: '月',
    requiredWhen: whenAdvanceAgreed
  },
  {
    prop: 'advanceInterest',
    label: '垫资利息结算标准',
    type: 'input',
    maxlength: 200,
    requiredWhen: whenAdvanceAgreed
  },
  { prop: 'socialInsurance', label: '全日制员工是否缴纳社保', type: 'select', options: YES_NO },
  { prop: 'housingFund', label: '全日制员工是否缴纳公积金', type: 'select', options: YES_NO },
  { prop: 'commercialInsurance', label: '是否参加商业险', type: 'select', options: YES_NO },
  { prop: 'constructionInjury', label: '是否缴纳建筑单工伤', type: 'select', options: YES_NO },
  {
    prop: 'safetyAgreementMode',
    label: '安全管理责任约定方式',
    type: 'select',
    options: AGREEMENT_MODE
  },
  { prop: 'safetyHandling', label: '安全管理责任处理', type: 'select', options: SAFE_HANDLING },
  { prop: 'safetyBearing', label: '安全管理责任承担', type: 'select', options: BEARING },
  {
    prop: 'disputeAgreementMode',
    label: '纠纷责任约定方式',
    type: 'select',
    options: AGREEMENT_MODE
  },
  { prop: 'disputeHandling', label: '纠纷处理', type: 'select', options: DISPUTE_HANDLING },
  { prop: 'disputeBearing', label: '纠纷责任承担', type: 'select', options: BEARING },
  {
    prop: 'injuryAgreementMode',
    label: '工伤/工亡责任约定方式',
    type: 'select',
    options: AGREEMENT_MODE
  },
  { prop: 'injuryHandling', label: '工伤/工亡处理', type: 'select', options: DISPUTE_HANDLING },
  { prop: 'injuryBearing', label: '工伤/工亡责任承担', type: 'select', options: BEARING }
]

/** 按交付业务类别取对应 schema */
export function getDeliverySchema(category: string): FieldSchema[] {
  if (category === '支撑型/自营型') return SUPPORT_SCHEMA
  if (category === '紧密型') return TIGHT_SCHEMA
  return []
}
