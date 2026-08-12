// @ts-nocheck
/**
 * 合同起拟-交付信息字段字典定义
 * 随「交付业务类别」分两套：支撑型/自营型（delivery_support）、紧密型（delivery_tight）
 * 两套字段独立编排；同 dictCode 在两位置各存一份定义（精确匹配位置），选项由页面按类别注入
 * 条件必填（驻点/垫资/税金其他）走运行时联动规则，字段本身仅记静态元数据
 */
import { loc } from '../placementCatalog'

const SUPPORT_LOC = loc('contract', 'contract_draft', 'delivery_support')
const TIGHT_LOC = loc('contract', 'contract_draft', 'delivery_tight')
const T = '2025-03-01 09:00:00'

/** 生成一条交付字段定义：位置无关的元数据，loc 由调用方传入 */
function build(id, dictCode, dictName, fieldType, location, validation) {
  const isSelect = fieldType === 'select'
  return {
    id,
    dictCode,
    dictName,
    ...location,
    fieldType,
    placeholder: `请${isSelect ? '选择' : '输入'}${dictName}`,
    ...(validation ? { validation } : {}),
    status: 1,
    remark: dictName,
    createTime: T,
    updateTime: T
  }
}
const dsup = (id, dictCode, dictName, fieldType, validation) =>
  build(id, dictCode, dictName, fieldType, SUPPORT_LOC, validation)
const dtight = (id, dictCode, dictName, fieldType, validation) =>
  build(id, dictCode, dictName, fieldType, TIGHT_LOC, validation)

// ==================== 支撑型/自营型 交付信息（26 项，id 1053-1078）====================
const supportFields = [
  dsup(1053, 'businessType', '业务类型', 'select'),
  dsup(1054, 'residentService', '驻点服务', 'select'),
  dsup(1055, 'residentServiceDesc', '驻点服务约定内容及形式', 'textarea', { maxLength: 500 }),
  dsup(1056, 'invoiceType', '发票类型', 'select'),
  dsup(1057, 'customerTaxRate', '向客户收取税率(%)', 'text', { maxLength: 20 }),
  dsup(1058, 'taxStandard', '税金收取标准', 'select'),
  dsup(1059, 'taxStandardOther', '税金收取标准其他说明', 'text', { maxLength: 200 }),
  dsup(1060, 'invoiceContent', '开票内容', 'select'),
  dsup(1061, 'settleCycle', '结算周期', 'select'),
  dsup(1062, 'mgmtFeeStandard', '管理费收取标准', 'text', { maxLength: 200 }),
  dsup(1063, 'otherSettle', '其他结算内容', 'textarea', { maxLength: 500 }),
  dsup(1064, 'allowAdvance', '是否同意垫资', 'select'),
  dsup(1065, 'maxAdvanceAmount', '最高垫资金额(元)', 'number'),
  dsup(1066, 'advanceAgreement', '垫资约定', 'textarea', { maxLength: 500 }),
  dsup(1067, 'advancePeriod', '垫资期限(月)', 'number'),
  dsup(1068, 'advanceInterest', '垫资利息结算标准', 'text', { maxLength: 200 }),
  dsup(1069, 'socialInsurance', '全日制员工是否缴纳社保', 'select'),
  dsup(1070, 'housingFund', '全日制员工是否缴纳公积金', 'select'),
  dsup(1071, 'disabilityFund', '残保金是否收取', 'select'),
  dsup(1072, 'commercialInsurance', '是否参加商业险', 'select'),
  dsup(1073, 'safetyAgreementMode', '安全管理责任约定方式', 'select'),
  dsup(1074, 'safetyHandling', '安全管理责任处理', 'select'),
  dsup(1075, 'safetyBearing', '安全管理责任承担', 'select'),
  dsup(1076, 'disputeAgreementMode', '纠纷责任约定方式', 'select'),
  dsup(1077, 'disputeHandling', '纠纷处理', 'select'),
  dsup(1078, 'disputeBearing', '纠纷责任承担', 'select')
]

// ==================== 紧密型 交付信息（31 项，id 1079-1109）====================
const tightFields = [
  dtight(1079, 'businessType', '业务类型', 'select'),
  dtight(1080, 'residentService', '驻点服务', 'select'),
  dtight(1081, 'residentServiceDesc', '驻点服务约定内容及形式', 'textarea', { maxLength: 500 }),
  dtight(1082, 'invoiceType', '发票类型', 'select'),
  dtight(1083, 'customerTaxRate', '向客户收取税率(%)', 'text', { maxLength: 20 }),
  dtight(1084, 'taxStandard', '税金收取标准', 'select'),
  dtight(1085, 'taxStandardOther', '税金收取标准其他说明', 'text', { maxLength: 200 }),
  dtight(1086, 'invoiceContent', '开票内容', 'select'),
  dtight(1087, 'settleCycle', '结算周期', 'select'),
  dtight(1088, 'mgmtFeeStandard', '管理费收取标准', 'select'),
  dtight(1089, 'mgmtFeeRate', '收取管理费率(%)', 'text', { maxLength: 20 }),
  dtight(1090, 'otherSettle', '其他结算内容', 'textarea', { maxLength: 500 }),
  dtight(1091, 'disabilityFund', '残保金是否收取', 'select'),
  dtight(1092, 'allowAdvance', '是否同意垫资', 'select'),
  dtight(1093, 'maxAdvanceAmount', '最高垫资金额(元)', 'number'),
  dtight(1094, 'advanceAgreement', '垫资约定', 'textarea', { maxLength: 500 }),
  dtight(1095, 'advancePeriod', '垫资期限(月)', 'number'),
  dtight(1096, 'advanceInterest', '垫资利息结算标准', 'text', { maxLength: 200 }),
  dtight(1097, 'socialInsurance', '全日制员工是否缴纳社保', 'select'),
  dtight(1098, 'housingFund', '全日制员工是否缴纳公积金', 'select'),
  dtight(1099, 'commercialInsurance', '是否参加商业险', 'select'),
  dtight(1100, 'constructionInjury', '是否缴纳建筑单工伤', 'select'),
  dtight(1101, 'safetyAgreementMode', '安全管理责任约定方式', 'select'),
  dtight(1102, 'safetyHandling', '安全管理责任处理', 'select'),
  dtight(1103, 'safetyBearing', '安全管理责任承担', 'select'),
  dtight(1104, 'disputeAgreementMode', '纠纷责任约定方式', 'select'),
  dtight(1105, 'disputeHandling', '纠纷处理', 'select'),
  dtight(1106, 'disputeBearing', '纠纷责任承担', 'select'),
  dtight(1107, 'injuryAgreementMode', '工伤/工亡责任约定方式', 'select'),
  dtight(1108, 'injuryHandling', '工伤/工亡处理', 'select'),
  dtight(1109, 'injuryBearing', '工伤/工亡责任承担', 'select')
]

export const deliveryFields = [...supportFields, ...tightFields]
