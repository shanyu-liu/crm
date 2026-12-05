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
  type: 'select' | 'input' | 'number' | 'date' | 'textarea' | 'richtext' | 'file'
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

// 仅供详情只读展示：录入走配置驱动，条件显隐/必填在联动规则与 DeliveryInfoForm 页面逻辑里
const sup = (prop: string, label: string, type: FieldSchema['type'] = 'select'): FieldSchema => ({
  prop,
  label,
  type
})

// ==================== 支撑型/自营型 交付信息（39 项，2026-10「支撑型」字段表）====================
// 顺序对齐 fieldPlacements 支撑型编排
export const SUPPORT_SCHEMA: FieldSchema[] = [
  sup('businessType', '业务类型'),
  sup('invoiceTaxRate', '开票税率'),
  { prop: 'customerTaxRate', label: '向客户收取税率', type: 'input', unit: '%' },
  sup('taxStandard', '税金收取标准'),
  sup('taxStandardOther', '税金收取标准其他说明', 'input'),
  sup('invoiceContent', '开票内容'),
  sup('mgmtFeeStandard', '管理费收取标准', 'input'),
  sup('otherSettle', '其他结算内容', 'textarea'),
  sup('allowAdvance', '是否同意垫资'),
  sup('advanceForm', '垫资形式'),
  sup('advanceConfirmFile', '垫资确权方式', 'file'),
  { prop: 'maxAdvanceAmount', label: '最高垫资金额', type: 'number', unit: '元' },
  { prop: 'advancePeriod', label: '垫资期限', type: 'number', unit: '月' },
  sup('advanceInterest', '垫资利息结算标准', 'input'),
  sup('disabilityFund', '残保金是否收取'),
  sup('disabilityFundRule', '残保金收取规则', 'input'),
  sup('unionFee', '工会费是否收取'),
  sup('unionFeeRule', '工会费收取返还规则', 'input'),
  sup('recruitFee', '招聘费是否收取'),
  sup('recruitFeeRule', '招聘费收取规则', 'input'),
  sup('safetyAgreementMode', '安全管理责任约定方式'),
  sup('safetyHandling', '安全管理责任处理'),
  sup('safetyBearing', '安全管理责任承担'),
  sup('disputeAgreementMode', '劳动争议责任约定方式'),
  sup('disputeHandling', '劳动争议责任处理'),
  sup('disputeBearing', '劳动争议责任承担'),
  sup('tortAgreementMode', '职务侵权责任约定方式'),
  sup('tortHandling', '职务侵权责任处理'),
  sup('tortBearing', '职务侵权责任承担'),
  sup('riskFundAccrue', '项目风险金是否计提'),
  sup('riskFundMode', '项目风险金计提方式'),
  sup('riskFundStandard', '项目风险金计提标准', 'number'),
  sup('hasReserve', '是否有计提2'),
  sup('reserveBase', '计提2基准', 'input'),
  sup('reserveRatio', '计提2比例', 'input'),
  sup('contractChanges', '合同修改之处', 'richtext'),
  sup('legalOpinion', '是否法务报审'),
  sup('legalOpinionFile', '法务报审意见', 'file'),
  sup('legalExemptReason', '免法审原因')
]

// ==================== 紧密型 交付信息（42 项，2026-10「紧密型」字段表）====================
// 同上仅供详情只读展示；顺序对齐 fieldPlacements 紧密型编排（不含分组标题节点）
export const TIGHT_SCHEMA: FieldSchema[] = [
  sup('businessType', '业务类型'),
  sup('invoiceType', '发票类型'),
  { prop: 'customerTaxRate', label: '向客户收取税率', type: 'input', unit: '%' },
  sup('taxStandard', '税金收取标准'),
  sup('taxStandardOther', '税金收取标准其他说明', 'input'),
  sup('invoiceContent', '开票内容'),
  sup('mgmtFeeStandard', '管理费收取标准'),
  { prop: 'mgmtFeeRate', label: '收取管理费率', type: 'input', unit: '%' },
  sup('otherSettle', '其他结算内容', 'textarea'),
  sup('disabilityFund', '残保金是否收取'),
  sup('disabilityFundRule', '残保金收取规则', 'input'),
  sup('allowAdvance', '是否同意垫资'),
  { prop: 'maxAdvanceAmount', label: '最高垫资金额', type: 'number', unit: '元' },
  { prop: 'advancePeriod', label: '垫资期限', type: 'number', unit: '月' },
  sup('advanceInterest', '垫资利息结算标准', 'input'),
  sup('safetyAgreementMode', '安全管理责任约定方式'),
  sup('safetyHandling', '安全管理责任处理'),
  sup('safetyBearing', '安全管理责任承担'),
  sup('disputeAgreementMode', '劳动争议责任约定方式'),
  sup('disputeHandling', '劳动争议责任处理'),
  sup('disputeBearing', '劳动争议责任承担'),
  sup('tortAgreementMode', '职务侵权责任约定方式'),
  sup('tortHandling', '职务侵权责任处理'),
  sup('tortBearing', '职务侵权责任承担'),
  sup('riskFundAccrue', '项目风险金是否计提'),
  sup('riskFundMode', '项目风险金计提方式'),
  sup('riskFundStandard', '项目风险金计提标准', 'number'),
  sup('hasReserve', '是否有计提2'),
  sup('reserveBase', '计提2基准', 'input'),
  sup('reserveRatio', '计提2比例', 'input'),
  sup('contractChanges', '合同修改之处', 'richtext'),
  sup('legalOpinion', '是否法务报审'),
  sup('legalOpinionFile', '法务报审意见', 'file'),
  sup('legalExemptReason', '免法审原因'),
  // 非国企单位信息（取自客户档案，客户所属类别≠国企 时才有值）
  sup('establishDate', '公司成立时间', 'date'),
  sup('taxClearanceStatus', '无欠税证明'),
  sup('taxClearanceFiles', '无欠税证明附件', 'file'),
  sup('taxClearanceReason', '无证明原因', 'textarea'),
  sup('soeProjectExperience', '是否承接过国企项目'),
  sup('soeProjectExample', '国企项目举例', 'textarea'),
  sup('clientPartyAName', '客户单位的甲方客户名称', 'input'),
  sup('settleMode', '结算模式')
]

/** 按交付业务类别取对应 schema */
export function getDeliverySchema(category: string): FieldSchema[] {
  if (category === '支撑型/自营型') return SUPPORT_SCHEMA
  if (category === '紧密型') return TIGHT_SCHEMA
  return []
}
