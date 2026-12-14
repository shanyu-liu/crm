/**
 * 合同批量导入：交付信息字段定义（支撑型/自营型、紧密型）、交付信息组装与交付信息校验
 * 从 importConfig.ts 拆出，保持单文件 ≤ 500 行
 */
import type { ImportFieldDef } from '@/utils/importExcel'
import {
  RISK_FUND_LOCKED_TYPES,
  SUPPORT_ENUM_CODES,
  TIGHT_ENUM_CODES
} from './components/deliveryOptions'

type DeliveryField = {
  prop: string
  label: string
  group: string
  type: ImportFieldDef['type']
  options?: ImportFieldDef['options']
  width?: number
}
const SHARED_DELIVERY_PROPS = new Set([
  'businessType',
  'customerTaxRate',
  'taxStandard',
  'taxStandardOther',
  'invoiceContent',
  'otherSettle',
  'allowAdvance',
  'maxAdvanceAmount',
  'advancePeriod',
  'advanceInterest',
  'disabilityFund',
  'disabilityFundRule',
  'safetyAgreementMode',
  'safetyHandling',
  'safetyBearing',
  'disputeAgreementMode',
  'disputeHandling',
  'disputeBearing',
  'tortAgreementMode',
  'tortHandling',
  'tortBearing',
  'riskFundAccrue',
  'riskFundMode',
  'riskFundStandard',
  'hasReserve',
  'reserveBase',
  'reserveRatio',
  'contractChanges',
  'legalOpinion',
  'legalOpinionFile',
  'legalExemptReason',
  'mgmtFeeStandard'
])

/** 支撑型/自营型交付信息导入字段 */
export const SUPPORT_DELIVERY_FIELDS: DeliveryField[] = [
  ['businessType', '业务类型', 'enum'],
  ['invoiceTaxRate', '开票税率', 'multiEnum'],
  ['customerTaxRate', '向客户收取税率', 'text'],
  ['taxStandard', '税金收取标准', 'enum'],
  ['taxStandardOther', '税金收取标准其他说明', 'text'],
  ['invoiceContent', '开票内容', 'enum'],
  ['mgmtFeeStandard', '管理费收取标准', 'text'],
  ['otherSettle', '其他结算内容', 'text'],
  ['allowAdvance', '是否同意垫资', 'enum'],
  ['advanceForm', '垫资形式', 'enum'],
  ['advanceConfirmFile', '垫资确权方式', 'text'],
  ['maxAdvanceAmount', '最高垫资金额（元）', 'number'],
  ['advancePeriod', '垫资期限（月）', 'number'],
  ['advanceInterest', '垫资利息结算标准', 'text'],
  ['disabilityFund', '残保金是否收取', 'enum'],
  ['disabilityFundRule', '残保金收取规则', 'text'],
  ['unionFee', '工会费是否收取', 'enum'],
  ['unionFeeRule', '工会费收取返还规则', 'text'],
  ['recruitFee', '招聘费是否收取', 'enum'],
  ['recruitFeeRule', '招聘费收取规则', 'text'],
  ['safetyAgreementMode', '安全管理责任约定方式', 'enum'],
  ['safetyHandling', '安全管理责任处理', 'enum'],
  ['safetyBearing', '安全管理责任承担', 'enum'],
  ['disputeAgreementMode', '劳动争议责任约定方式', 'enum'],
  ['disputeHandling', '劳动争议责任处理', 'enum'],
  ['disputeBearing', '劳动争议责任承担', 'enum'],
  ['tortAgreementMode', '职务侵权责任约定方式', 'enum'],
  ['tortHandling', '职务侵权责任处理', 'enum'],
  ['tortBearing', '职务侵权责任承担', 'enum'],
  ['riskFundAccrue', '项目风险金是否计提', 'enum'],
  ['riskFundMode', '项目风险金计提方式', 'enum'],
  ['riskFundStandard', '项目风险金计提标准', 'number'],
  ['hasReserve', '是否有计提2', 'enum'],
  ['reserveBase', '计提2基准', 'text'],
  ['reserveRatio', '计提2比例', 'text'],
  ['contractChanges', '合同修改之处', 'text'],
  ['legalOpinion', '是否法务报审', 'enum'],
  ['legalOpinionFile', '法务报审意见', 'text'],
  ['legalExemptReason', '免法审原因', 'enum']
].map(([prop, label, type]) =>
  deliveryField('support', String(prop), String(label), String(type) as ImportFieldDef['type'])
)

/** 紧密型交付信息导入字段 */
export const TIGHT_DELIVERY_FIELDS: DeliveryField[] = [
  ['businessType', '业务类型', 'enum'],
  ['invoiceType', '发票类型', 'enum'],
  ['customerTaxRate', '向客户收取税率', 'text'],
  ['taxStandard', '税金收取标准', 'enum'],
  ['taxStandardOther', '税金收取标准其他说明', 'text'],
  ['invoiceContent', '开票内容', 'enum'],
  ['mgmtFeeStandard', '管理费收取标准', 'enum'],
  ['mgmtFeeRate', '收取管理费率（%）', 'text'],
  ['otherSettle', '其他结算内容', 'text'],
  ['disabilityFund', '残保金是否收取', 'enum'],
  ['disabilityFundRule', '残保金收取规则', 'text'],
  ['allowAdvance', '是否同意垫资', 'enum'],
  ['maxAdvanceAmount', '最高垫资金额（元）', 'number'],
  ['advancePeriod', '垫资期限（月）', 'number'],
  ['advanceInterest', '垫资利息结算标准', 'text'],
  ['safetyAgreementMode', '安全管理责任约定方式', 'enum'],
  ['safetyHandling', '安全管理责任处理', 'enum'],
  ['safetyBearing', '安全管理责任承担', 'enum'],
  ['disputeAgreementMode', '劳动争议责任约定方式', 'enum'],
  ['disputeHandling', '劳动争议责任处理', 'enum'],
  ['disputeBearing', '劳动争议责任承担', 'enum'],
  ['tortAgreementMode', '职务侵权责任约定方式', 'enum'],
  ['tortHandling', '职务侵权责任处理', 'enum'],
  ['tortBearing', '职务侵权责任承担', 'enum'],
  ['riskFundAccrue', '项目风险金是否计提', 'enum'],
  ['riskFundMode', '项目风险金计提方式', 'enum'],
  ['riskFundStandard', '项目风险金计提标准', 'number'],
  ['hasReserve', '是否有计提2', 'enum'],
  ['reserveBase', '计提2基准', 'text'],
  ['reserveRatio', '计提2比例', 'text'],
  ['contractChanges', '合同修改之处', 'text'],
  ['legalOpinion', '是否法务报审', 'enum'],
  ['legalOpinionFile', '法务报审意见', 'text'],
  ['legalExemptReason', '免法审原因', 'enum'],
  ['settleMode', '结算模式', 'enum']
].map(([prop, label, type]) =>
  deliveryField('tight', String(prop), String(label), String(type) as ImportFieldDef['type'])
)

/**
 * 导入列 prop（带类别前缀）→ 枚举字典编码
 * 枚举列的可选项不再写死，由导入配置打开前按此对照从字典拉取启用项
 */
export const DELIVERY_IMPORT_ENUM_CODES: Record<string, string> = Object.fromEntries([
  ...enumEntries(SUPPORT_DELIVERY_FIELDS, 'support', SUPPORT_ENUM_CODES),
  ...enumEntries(TIGHT_DELIVERY_FIELDS, 'tight', TIGHT_ENUM_CODES)
])

function enumEntries(
  fields: DeliveryField[],
  category: 'support' | 'tight',
  codes: Record<string, string>
): [string, string][] {
  return fields
    .filter((f) => f.type === 'enum' || f.type === 'multiEnum')
    .flatMap((f): [string, string][] => {
      const code = codes[f.prop.slice(category.length + 1)]
      return code ? [[f.prop, code]] : []
    })
}

function deliveryField(
  category: 'support' | 'tight',
  prop: string,
  label: string,
  type: ImportFieldDef['type']
): DeliveryField {
  const categoryLabel = category === 'support' ? '支撑型/自营型' : '紧密型'
  return {
    prop: `${category}_${prop}`,
    label: SHARED_DELIVERY_PROPS.has(prop)
      ? `${label}（${category === 'support' ? '支撑' : '紧密'}）`
      : label,
    group: `${categoryLabel}交付信息`,
    type
  }
}

/** 按交付类别把导入行里带类别前缀的交付字段还原为 deliveryInfo */
export function buildContractDeliveryInfo(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const category = payload.deliveryCategory === '紧密型' ? 'tight' : 'support'
  const fields = category === 'tight' ? TIGHT_DELIVERY_FIELDS : SUPPORT_DELIVERY_FIELDS
  const deliveryInfo: Record<string, unknown> = {}
  fields.forEach((field) => {
    const value = payload[field.prop]
    if (value === undefined || value === null || value === '') return
    const key = field.prop.slice(category.length + 1)
    if (key === 'advanceConfirmFile' || key === 'legalOpinionFile') {
      deliveryInfo[key] = [{ name: String(value).trim(), size: 0 }]
      return
    }
    deliveryInfo[key] = value
  })
  return deliveryInfo
}

/**
 * 交付信息校验：补齐条件默认值（风险金、工会费、招聘费）并返回条件必填的错误清单
 * 注意：会就地修改传入的 info
 */
export function validateDeliveryInfo(category: string, info: Record<string, unknown>): string[] {
  const errors: string[] = []
  if (!info.businessType) errors.push('请填写交付信息中的业务类型')
  if (category === '支撑型/自营型' && RISK_FUND_LOCKED_TYPES.includes(String(info.businessType))) {
    info.riskFundAccrue = '是'
  }
  if (category === '支撑型/自营型') {
    if (info.unionFee == null) info.unionFee = '否'
    if (info.recruitFee == null) info.recruitFee = '否'
  }
  if (info.allowAdvance === '是') {
    const advanceKeys = ['maxAdvanceAmount', 'advancePeriod', 'advanceInterest']
    if (advanceKeys.some((key) => info[key] == null || info[key] === '')) {
      errors.push('同意垫资时须填写最高垫资金额、垫资期限和垫资利息结算标准')
    }
    if (category === '支撑型/自营型' && !info.advanceForm) {
      errors.push('同意垫资时须填写垫资形式')
    }
    if (
      category === '支撑型/自营型' &&
      info.advanceForm === '协议垫资' &&
      !info.advanceConfirmFile
    ) {
      errors.push('协议垫资时须填写垫资确权方式')
    }
  }
  // 与表单编排一致：支撑型/自营型「其他说明」必填，紧密型非必填（SRS 3.5.6.1 两张字段表）
  if (category !== '紧密型' && info.taxStandard === '其他' && !info.taxStandardOther) {
    errors.push('税金收取标准为其他时须填写其他说明')
  }
  if (info.legalOpinion === '是' && !info.legalOpinionFile) {
    errors.push('法务报审时须填写法务报审意见')
  }
  if (info.legalOpinion === '否' && !info.legalExemptReason) {
    errors.push('不法务报审时须填写免法审原因')
  }
  if (category === '支撑型/自营型') {
    if (info.disabilityFund === '是' && !info.disabilityFundRule) {
      errors.push('收取残保金时须填写收取规则')
    }
    if (info.unionFee === '是' && !info.unionFeeRule) {
      errors.push('收取工会费时须填写收取返还规则')
    }
    if (info.recruitFee === '是' && !info.recruitFeeRule) {
      errors.push('收取招聘费时须填写收取规则')
    }
  }
  // 紧密型残保金收取规则常显必填，不随「残保金是否收取」变化（与表单编排一致）
  if (category === '紧密型' && !info.disabilityFundRule) {
    errors.push('请填写残保金收取规则')
  }
  if (info.riskFundAccrue === '是' && (!info.riskFundMode || info.riskFundStandard == null)) {
    errors.push('计提项目风险金时须填写计提方式和计提标准')
  }
  if (info.hasReserve === '是' && (!info.reserveBase || !info.reserveRatio)) {
    errors.push('有计提2时须填写计提2基准和比例')
  }
  return errors
}
