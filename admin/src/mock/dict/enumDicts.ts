// @ts-nocheck
/**
 * 枚举字典（选项的归属单位）
 * 字段定义的 dictCode 是业务模型键，全系统不唯一（客户与关键人都有 category），
 * 因此另立全局唯一的 enumCode 承载选项；字典项的 dictCode 填 enumCode，字段定义经 enumCode 引用。
 * valueType 决定读取方如何把字典项 itemCode（一律字符串存储）转换为选项值。
 */
// 第二批枚举字典同为零依赖纯数据，引入不会成环
import { statusEnumDicts } from './enumDictsStatus'

const T = '2026-12-01 09:00:00'

/** 生成一条枚举字典定义 */
function e(id, enumCode, enumName, module, valueType = 'string', remark = '') {
  return {
    id,
    enumCode,
    enumName,
    module,
    valueType,
    status: 1,
    remark,
    createTime: T,
    updateTime: T
  }
}

const CUSTOMER = '客户档案'
const KEY_PERSON = '关键人'
const UNIT = '业务单元'
const OPPO = '商机'
const BIDDING = '招投标'
const FEE = '费用'
const CONTRACT = '合同'
const SUPPORT = '交付信息（支撑型/自营型）'
const TIGHT = '交付信息（紧密型）'
const DELIVERY = '交付信息'
const VISIT = '拜访'

export const mockEnumDicts = [
  // —— 客户档案 ——
  e(
    1,
    'customer_category',
    '所属类别',
    CUSTOMER,
    'string',
    '「国企」为系统预置，决定是否填写非国企补充信息'
  ),
  e(2, 'customer_status', '客户状态', CUSTOMER, 'number'),
  e(3, 'customer_source', '客户来源', CUSTOMER, 'number'),
  e(4, 'customer_grade', '客户等级', CUSTOMER, 'string', '等级值被等级联动规则引用，均为系统预置'),
  e(5, 'customer_type', '客户类型', CUSTOMER),
  e(6, 'industry_line', '行业线', CUSTOMER, 'string', '客户档案与商机共用'),
  e(7, 'tax_clearance', '无欠税证明', CUSTOMER),
  e(8, 'soe_experience', '是否承接过国企项目', CUSTOMER),
  // —— 关键人 ——
  e(11, 'keyperson_category', '所属类别', KEY_PERSON),
  e(12, 'keyperson_title', '职务层级', KEY_PERSON),
  e(13, 'keyperson_attitude', '认可度', KEY_PERSON),
  e(14, 'keyperson_status', '状态', KEY_PERSON, 'number'),
  // —— 业务单元 ——
  e(21, 'unit_type', '单元类型', UNIT),
  // —— 商机 ——
  e(
    31,
    'opportunity_source',
    '商机来源',
    OPPO,
    'number',
    '「线索转化」为系统生成来源，录入表单不可选'
  ),
  e(32, 'lead_level', '商机等级', OPPO),
  e(33, 'business_type', '项目类型', OPPO, 'number', '支撑型/自营型、紧密型决定专属字段，系统预置'),
  e(34, 'labor_service_type', '人力资源服务类型', OPPO, 'number'),
  e(35, 'service_post_type', '服务岗位类型', OPPO, 'number'),
  e(36, 'subcontract_type', '工程分包类型', OPPO, 'number'),
  e(37, 'economic_resp', '经济责任承担', OPPO, 'number'),
  e(
    38,
    'opportunity_stage',
    '商机状态',
    OPPO,
    'number',
    '状态机值被流转/查重/作废逻辑按值判断，均为系统预置'
  ),
  // —— 招投标 ——
  e(41, 'bidding_project_type', '项目类型', BIDDING),
  e(42, 'bid_type', '标的性质', BIDDING, 'string', '新标 / 续标被联动规则引用，系统预置'),
  // —— 费用 ——
  e(51, 'fee_type', '费用类型', FEE, 'string', '转化拆分逻辑依赖，系统预置'),
  e(52, 'fee_payee_type', '收款对象', FEE),
  e(53, 'fee_business_type', '业务类型', FEE),
  // —— 合同 ——
  e(
    61,
    'contract_type',
    '合同类型',
    CONTRACT,
    'string',
    '上下级合同规则与可开票规则依赖，系统预置'
  ),
  e(62, 'renew_flag', '合同新续', CONTRACT),
  e(63, 'renew_mode', '续签方式', CONTRACT),
  e(64, 'delivery_category', '交付类别', CONTRACT, 'string', '决定交付信息子模块，系统预置'),
  e(65, 'contract_void_reason', '作废原因', CONTRACT, 'number'),
  // —— 交付信息：两类选项不同的字段按类别分设 ——
  e(71, 'delivery_support_business_type', '业务类型', SUPPORT),
  e(72, 'delivery_support_tax_standard', '税金收取标准', SUPPORT),
  e(73, 'delivery_support_dispute_handling', '劳动争议责任处理', SUPPORT),
  e(74, 'delivery_invoice_tax_rate', '开票税率', SUPPORT),
  e(75, 'delivery_advance_form', '垫资形式', SUPPORT),
  e(76, 'delivery_union_fee', '工会费是否收取', SUPPORT),
  e(77, 'delivery_recruit_fee', '招聘费是否收取', SUPPORT),
  e(81, 'delivery_tight_business_type', '业务类型', TIGHT),
  e(82, 'delivery_tight_tax_standard', '税金收取标准', TIGHT),
  e(83, 'delivery_tight_dispute_handling', '劳动争议责任处理', TIGHT),
  e(84, 'delivery_invoice_type', '发票类型', TIGHT),
  e(85, 'delivery_mgmt_fee_standard', '管理费收取标准', TIGHT),
  e(86, 'delivery_settle_mode', '结算模式', TIGHT),
  // —— 交付信息：两类选项相同的字段共用 ——
  e(91, 'delivery_invoice_content', '开票内容', DELIVERY),
  e(92, 'delivery_allow_advance', '是否同意垫资', DELIVERY),
  e(93, 'delivery_disability_fund', '残保金是否收取', DELIVERY),
  e(94, 'delivery_safety_agreement_mode', '安全管理责任约定方式', DELIVERY),
  e(95, 'delivery_safety_handling', '安全管理责任处理', DELIVERY),
  e(96, 'delivery_safety_bearing', '安全管理责任承担', DELIVERY),
  e(97, 'delivery_dispute_agreement_mode', '劳动争议责任约定方式', DELIVERY),
  e(98, 'delivery_dispute_bearing', '劳动争议责任承担', DELIVERY),
  e(99, 'delivery_tort_agreement_mode', '职务侵权责任约定方式', DELIVERY),
  e(100, 'delivery_tort_handling', '职务侵权责任处理', DELIVERY),
  e(101, 'delivery_tort_bearing', '职务侵权责任承担', DELIVERY),
  e(102, 'delivery_risk_fund_accrue', '项目风险金是否计提', DELIVERY),
  e(103, 'delivery_risk_fund_mode', '项目风险金计提方式', DELIVERY),
  e(104, 'delivery_has_reserve', '是否有计提2', DELIVERY),
  e(105, 'delivery_legal_opinion', '是否法务报审', DELIVERY),
  e(106, 'delivery_legal_exempt_reason', '免法审原因', DELIVERY),
  // —— 拜访 ——
  e(111, 'visit_method', '拜访方式', VISIT),
  e(112, 'job_level', '职务级别', VISIT),
  // 第二批：状态、是否类取值（单独成文件，避免本文件超出行数上限）
  ...statusEnumDicts
]

/** 按编码查枚举字典 */
export function findEnumDict(enumCode) {
  return mockEnumDicts.find((d) => d.enumCode === enumCode)
}
