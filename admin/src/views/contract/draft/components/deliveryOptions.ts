/**
 * 合同交付信息：字段 → 枚举字典对照，以及被代码按值判断的常量
 * 两类下拉选项已迁入枚举字典（字段定义的 enumCode 指向这里登记的编码），表单引擎按字典取项；
 * 本文件只保留导入模板用的字段/字典对照、预置值与释义文案，不再写死选项
 */

/** 两类选项相同的字段共用一个枚举字典 */
const SHARED_ENUM_CODES: Record<string, string> = {
  invoiceContent: 'delivery_invoice_content',
  allowAdvance: 'delivery_allow_advance',
  disabilityFund: 'delivery_disability_fund',
  safetyAgreementMode: 'delivery_safety_agreement_mode',
  safetyHandling: 'delivery_safety_handling',
  safetyBearing: 'delivery_safety_bearing',
  disputeAgreementMode: 'delivery_dispute_agreement_mode',
  disputeBearing: 'delivery_dispute_bearing',
  tortAgreementMode: 'delivery_tort_agreement_mode',
  tortHandling: 'delivery_tort_handling',
  tortBearing: 'delivery_tort_bearing',
  riskFundAccrue: 'delivery_risk_fund_accrue',
  riskFundMode: 'delivery_risk_fund_mode',
  hasReserve: 'delivery_has_reserve',
  legalOpinion: 'delivery_legal_opinion',
  legalExemptReason: 'delivery_legal_exempt_reason'
}

/** 支撑型/自营型：字段数据键 → 枚举字典编码 */
export const SUPPORT_ENUM_CODES: Record<string, string> = {
  ...SHARED_ENUM_CODES,
  businessType: 'delivery_support_business_type',
  invoiceTaxRate: 'delivery_invoice_tax_rate',
  taxStandard: 'delivery_support_tax_standard',
  disputeHandling: 'delivery_support_dispute_handling',
  advanceForm: 'delivery_advance_form',
  unionFee: 'delivery_union_fee',
  recruitFee: 'delivery_recruit_fee'
}

/** 紧密型：字段数据键 → 枚举字典编码 */
export const TIGHT_ENUM_CODES: Record<string, string> = {
  ...SHARED_ENUM_CODES,
  businessType: 'delivery_tight_business_type',
  invoiceType: 'delivery_invoice_type',
  taxStandard: 'delivery_tight_tax_standard',
  disputeHandling: 'delivery_tight_dispute_handling',
  mgmtFeeStandard: 'delivery_mgmt_fee_standard',
  settleMode: 'delivery_settle_mode',
  // 非国企单位信息：与客户档案同名字段共用枚举字典
  taxClearanceStatus: 'tax_clearance',
  soeProjectExperience: 'soe_experience'
}

/** 业务类型（招投标项目类型暂沿用；招投标模块迁移到 bidding_project_type 字典后删除） */
export const BUSINESS_TYPE = [
  '服务外包（支撑型）',
  '服务外包（全风险）',
  '服务外包（灵活用工）',
  '服务外包（岗位外包）',
  '服务外包（业务外包）',
  '派遣服务（人事派遣）',
  '现代服务（人事服务）',
  '进销类业务'
]
/** 紧密型业务类型（同上，招投标迁移后删除） */
export const TIGHT_BUSINESS_TYPE = [
  '业务分包（划小模式）',
  '业务分包（分包模式）',
  '硬转服（结算）'
]

/** 职务侵权释义（字段表要求三个职务侵权字段带注释） */
export const TORT_TIP =
  '职务侵权：用人单位的工作人员因执行工作任务造成他人损害的，由用人单位承担侵权责任。' +
  '用人单位承担侵权责任后，可以向有故意或者重大过失的工作人员追偿'

/**
 * 这三类业务类型项目风险金必须计提，默认「是」且不可修改（仅支撑型字段表有此规则）
 * 对应字典项为系统预置项（不可删除、停用、改编码），按值判断安全
 */
export const RISK_FUND_LOCKED_TYPES = [
  '服务外包（全风险）',
  '服务外包（岗位外包）',
  '服务外包（业务外包）'
]
