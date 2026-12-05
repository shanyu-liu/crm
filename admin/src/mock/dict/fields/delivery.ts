// @ts-nocheck
/**
 * 合同起拟-交付信息字段字典定义
 * 随「交付业务类别」分两套：支撑型/自营型（delivery_support）、紧密型（delivery_tight）
 * 两套字段独立编排；同 dictCode 在两位置各存一份定义（精确匹配位置），选项由页面按类别注入
 * 条件显隐/必填（垫资/税金其他/三费规则/风险金/预留/法审）走运行时联动规则，字段本身仅记静态元数据
 */
import { loc } from '../placementCatalog'

const SUPPORT_LOC = loc('contract', 'contract_draft', 'delivery_support')
const TIGHT_LOC = loc('contract', 'contract_draft', 'delivery_tight')
const T = '2025-03-01 09:00:00'

// —— 选项类字段引用的枚举字典：两类选项相同的走共用字典，不同的走各自专属字典 ——
const SHARED_ENUM = {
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
const SUPPORT_ENUM = {
  ...SHARED_ENUM,
  businessType: 'delivery_support_business_type',
  invoiceTaxRate: 'delivery_invoice_tax_rate',
  taxStandard: 'delivery_support_tax_standard',
  disputeHandling: 'delivery_support_dispute_handling',
  advanceForm: 'delivery_advance_form',
  unionFee: 'delivery_union_fee',
  recruitFee: 'delivery_recruit_fee'
}
const TIGHT_ENUM = {
  ...SHARED_ENUM,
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

/** 生成一条交付字段定义：位置无关的元数据，loc 由调用方传入；extra 承载默认值/备注等少量个性属性 */
function build(id, dictCode, dictName, fieldType, location, validation, extra, enumMap = {}) {
  const isSelect = fieldType === 'select' || fieldType === 'multiSelect'
  return {
    id,
    dictCode,
    ...(enumMap[dictCode] ? { enumCode: enumMap[dictCode] } : {}),
    dictName,
    ...location,
    fieldType,
    placeholder: `请${isSelect ? '选择' : fieldType === 'file' ? '上传' : '输入'}${dictName}`,
    ...(validation ? { validation } : {}),
    status: 1,
    remark: dictName,
    ...(extra || {}),
    createTime: T,
    updateTime: T
  }
}
const dsup = (id, dictCode, dictName, fieldType, validation, extra) =>
  build(id, dictCode, dictName, fieldType, SUPPORT_LOC, validation, extra, SUPPORT_ENUM)
const dtight = (id, dictCode, dictName, fieldType, validation, extra) =>
  build(id, dictCode, dictName, fieldType, TIGHT_LOC, validation, extra, TIGHT_ENUM)

// 新字段表定义属性（支撑型三费默认「否」、两类共用职务侵权释义）
const DEFAULT_NO = { defaultValue: '否' }
// 职务侵权释义：三个职务侵权字段标签旁悬浮提示（页面读 remark 渲染）
const TORT_TIP =
  '职务侵权：用人单位的工作人员因执行工作任务造成他人损害的，由用人单位承担侵权责任。' +
  '用人单位承担侵权责任后，可以向有故意或者重大过失的工作人员追偿'
const TORT = { remark: TORT_TIP }

// ==================== 支撑型/自营型 交付信息（37 行字段表 + 法审两个子项，共 39 项）====================
// 2026-10 完全按用户「支撑型」字段表重做，原 26 项口径作废：沿用编码保留原 id（1053-1078 段），
// 新增编码用 1600-1620；驻点服务/发票类型/结算周期/垫资约定/社保/公积金/商业险不在新表内，已移除。
// 标签按字段表原文（全角括号单位、「纠纷」改「劳动争议」）
const supportFields = [
  dsup(1053, 'businessType', '业务类型', 'select'),
  // 全站统一叫「开票税率」（需维护字典），与紧密型的「发票类型」不是同一字段，独立编码
  dsup(1600, 'invoiceTaxRate', '开票税率', 'multiSelect'),
  dsup(1057, 'customerTaxRate', '向客户收取税率', 'text', { maxLength: 20 }),
  dsup(1058, 'taxStandard', '税金收取标准', 'select'),
  dsup(1059, 'taxStandardOther', '税金收取标准其他说明', 'text', { maxLength: 200 }),
  dsup(1060, 'invoiceContent', '开票内容', 'select'),
  dsup(1062, 'mgmtFeeStandard', '管理费收取标准', 'text', { maxLength: 200 }),
  dsup(1063, 'otherSettle', '其他结算内容', 'textarea', { maxLength: 500 }),
  dsup(1064, 'allowAdvance', '是否同意垫资', 'select'),
  dsup(1601, 'advanceForm', '垫资形式', 'select'),
  dsup(1602, 'advanceConfirmFile', '垫资确权方式', 'file', null, {
    remark: '垫资确权方式（如垫资函、邮件等）'
  }),
  dsup(1065, 'maxAdvanceAmount', '最高垫资金额（元）', 'number'),
  dsup(1067, 'advancePeriod', '垫资期限（月）', 'number'),
  dsup(1068, 'advanceInterest', '垫资利息结算标准', 'text', { maxLength: 200 }),
  dsup(1071, 'disabilityFund', '残保金是否收取', 'select'),
  dsup(1603, 'disabilityFundRule', '残保金收取规则', 'text', { maxLength: 200 }),
  // 字段表合并备注「新增字段，需要讨论是否这样设置，默认是否」覆盖残保金规则至招聘费规则，
  // 故工会费/招聘费「是否收取」默认「否」；残保金是否收取在合并区外，不设默认
  dsup(1604, 'unionFee', '工会费是否收取', 'select', null, DEFAULT_NO),
  dsup(1605, 'unionFeeRule', '工会费收取返还规则', 'text', { maxLength: 200 }),
  dsup(1606, 'recruitFee', '招聘费是否收取', 'select', null, DEFAULT_NO),
  dsup(1607, 'recruitFeeRule', '招聘费收取规则', 'text', { maxLength: 200 }),
  dsup(1073, 'safetyAgreementMode', '安全管理责任约定方式', 'select'),
  dsup(1074, 'safetyHandling', '安全管理责任处理', 'select'),
  dsup(1075, 'safetyBearing', '安全管理责任承担', 'select'),
  dsup(1076, 'disputeAgreementMode', '劳动争议责任约定方式', 'select'),
  dsup(1077, 'disputeHandling', '劳动争议责任处理', 'select'),
  dsup(1078, 'disputeBearing', '劳动争议责任承担', 'select'),
  dsup(1608, 'tortAgreementMode', '职务侵权责任约定方式', 'select', null, TORT),
  dsup(1609, 'tortHandling', '职务侵权责任处理', 'select', null, TORT),
  dsup(1610, 'tortBearing', '职务侵权责任承担', 'select', null, TORT),
  dsup(1611, 'riskFundAccrue', '项目风险金是否计提', 'select'),
  dsup(1612, 'riskFundMode', '项目风险金计提方式', 'select'),
  dsup(1613, 'riskFundStandard', '项目风险金计提标准', 'number'),
  dsup(1614, 'hasReserve', '是否有计提2', 'select'),
  dsup(1615, 'reserveBase', '计提2基准', 'text', { maxLength: 200 }),
  dsup(1616, 'reserveRatio', '计提2比例', 'text', { maxLength: 50 }),
  dsup(1617, 'contractChanges', '合同修改之处', 'textarea', { maxLength: 5000 }),
  // 是→上传法务报审意见；否→下拉选免法审原因
  dsup(1618, 'legalOpinion', '是否法务报审', 'select'),
  dsup(1619, 'legalOpinionFile', '法务报审意见', 'file'),
  dsup(1620, 'legalExemptReason', '免法审原因', 'select')
]

// ==================== 紧密型 交付信息（42 项）====================
// 2026-10 完全按用户「紧密型」字段表（F:\临时文件\紧密型.xlsx）重做：沿用编码保留原 id（1079-1106 段），
// 新增编码用 1500-1521；垫资形式/垫资确权方式/工会费/招聘费（1522-1527）不在该表内，已移除。
// 标签按字段表原文（全角括号单位）；末尾「非国企单位信息」组取自客户档案同名字段（编码与 customer non_soe_info 一致，便于带出）
const tightFields = [
  dtight(1079, 'businessType', '业务类型', 'select'),
  dtight(1082, 'invoiceType', '发票类型', 'select'),
  dtight(1083, 'customerTaxRate', '向客户收取税率', 'text', { maxLength: 20 }),
  dtight(1084, 'taxStandard', '税金收取标准', 'select'),
  dtight(1085, 'taxStandardOther', '税金收取标准其他说明', 'text', { maxLength: 200 }),
  dtight(1086, 'invoiceContent', '开票内容', 'select'),
  dtight(1088, 'mgmtFeeStandard', '管理费收取标准', 'select'),
  dtight(
    1089,
    'mgmtFeeRate',
    '收取管理费率（%）',
    'text',
    { maxLength: 20 },
    {
      remark: '选费额就填具体的钱，费率填百分比'
    }
  ),
  dtight(1090, 'otherSettle', '其他结算内容', 'textarea', { maxLength: 500 }),
  // 字段表未写默认值，也未写收取规则的出现条件：是否收取不设默认，收取规则常显
  dtight(1091, 'disabilityFund', '残保金是否收取', 'select'),
  dtight(1500, 'disabilityFundRule', '残保金收取规则', 'text', { maxLength: 200 }),
  dtight(1092, 'allowAdvance', '是否同意垫资', 'select'),
  dtight(1093, 'maxAdvanceAmount', '最高垫资金额（元）', 'number'),
  dtight(1095, 'advancePeriod', '垫资期限（月）', 'number'),
  dtight(1096, 'advanceInterest', '垫资利息结算标准', 'text', { maxLength: 200 }),
  dtight(1101, 'safetyAgreementMode', '安全管理责任约定方式', 'select'),
  dtight(1102, 'safetyHandling', '安全管理责任处理', 'select'),
  dtight(1103, 'safetyBearing', '安全管理责任承担', 'select'),
  // 原「纠纷」三项更名为「劳动争议」；「劳动争议责任处理」与同编码其他页面统一
  dtight(1104, 'disputeAgreementMode', '劳动争议责任约定方式', 'select'),
  dtight(1105, 'disputeHandling', '劳动争议责任处理', 'select'),
  dtight(1106, 'disputeBearing', '劳动争议责任承担', 'select'),
  dtight(1501, 'tortAgreementMode', '职务侵权责任约定方式', 'select', null, TORT),
  dtight(1502, 'tortHandling', '职务侵权责任处理', 'select', null, TORT),
  dtight(1503, 'tortBearing', '职务侵权责任承担', 'select', null, TORT),
  dtight(1504, 'riskFundAccrue', '项目风险金是否计提', 'select'),
  dtight(1505, 'riskFundMode', '项目风险金计提方式', 'select'),
  dtight(1506, 'riskFundStandard', '项目风险金计提标准', 'number'),
  dtight(1507, 'hasReserve', '是否有计提2', 'select'),
  dtight(1508, 'reserveBase', '计提2基准', 'text', { maxLength: 200 }),
  dtight(1509, 'reserveRatio', '计提2比例', 'text', { maxLength: 50 }),
  dtight(1510, 'contractChanges', '合同修改之处', 'textarea', { maxLength: 5000 }),
  // 后期据此同步法务平台报审、回收法务意见；与审批流里的法务节点无关
  dtight(1511, 'legalOpinion', '是否法务报审', 'select', null, {
    remark: '后期根据该字段同步到法务平台报审，法务反馈意见'
  }),
  dtight(1512, 'legalOpinionFile', '法务报审意见', 'file'),
  dtight(1513, 'legalExemptReason', '免法审原因', 'select'),
  dtight(1514, 'settleMode', '结算模式', 'select'),
  // —— 非国企单位信息（客户所属类别≠国企 时出现，取自客户档案只读带出，要改去客户档案改；
  //    合同详情读取时也按档案实时覆盖，见 withContractRefCodes）——
  dtight(1515, 'establishDate', '公司成立时间', 'date'),
  dtight(1516, 'taxClearanceStatus', '无欠税证明', 'select', null, {
    remark: '不满足成立五年条件、但成立两年以上的，提供无欠税证明并上传'
  }),
  dtight(1517, 'taxClearanceFiles', '无欠税证明附件', 'file'),
  dtight(1518, 'taxClearanceReason', '无证明原因', 'textarea', { maxLength: 500 }),
  dtight(1519, 'soeProjectExperience', '是否承接过国企项目', 'select'),
  dtight(1520, 'soeProjectExample', '国企项目举例', 'textarea', { maxLength: 500 }),
  dtight(1521, 'clientPartyAName', '客户单位的甲方客户名称', 'text', { maxLength: 100 })
]

export const deliveryFields = [...supportFields, ...tightFields]
