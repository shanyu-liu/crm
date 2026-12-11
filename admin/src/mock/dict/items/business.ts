// @ts-nocheck
/**
 * 业务属性类枚举的字典项（由各模块写死的常量迁入）
 * dictCode 填枚举字典编码（见 ../enumDicts），itemCode 一律字符串存原业务值，itemName 为显示文字；
 * orderNum 沿用原常量数组顺序。preset=1 为系统预置项：被代码逻辑或联动规则按值判断，不可删除、停用、改编码。
 */

const T = '2026-12-01 09:00:00'
// id 从 5001 起：避开证照类型（601 段）与字典项新增 id 段
let seq = 5000

/**
 * 生成一个枚举字典下的全部字典项
 * @param dictCode 枚举字典编码
 * @param values 字符串（编码与名称相同）或 [编码, 名称]
 * @param presets 系统预置项编码；传 true 表示全部预置
 */
function group(dictCode, values, presets = []) {
  return values.map((v, index) => {
    const [code, name] = Array.isArray(v) ? v : [v, v]
    const itemCode = String(code)
    const preset = presets === true || presets.includes(itemCode) ? 1 : 0
    return {
      id: ++seq,
      dictCode,
      itemCode,
      itemName: name,
      orderNum: index + 1,
      parentItemId: null,
      status: 1,
      preset,
      referenced: 0,
      createTime: T,
      updateTime: T
    }
  })
}

const YES_NO = ['是', '否']
const AGREEMENT_MODE = ['协议约定', '会议纪要约定', '口头约定']
const BEARING = ['客户承担经济补偿', '共同承担经济补偿', '我司承担经济补偿', '下游承担']
const TORT_HANDLING = ['职务侵权由客户介入处理', '职务侵权由我司处理']
const SUPPORT_BUSINESS_TYPE = [
  '服务外包（支撑型）',
  '服务外包（全风险）',
  '服务外包（灵活用工）',
  '服务外包（岗位外包）',
  '服务外包（业务外包）',
  '派遣服务（人事派遣）',
  '现代服务（人事服务）',
  '进销类业务'
]
const TIGHT_BUSINESS_TYPE = ['业务分包（划小模式）', '业务分包（分包模式）', '硬转服（结算）']
const TIGHT_FEE_BASE = [
  '回款金额（含税）',
  '回款金额（不含税）',
  '开票金额（含税）',
  '开票金额（不含税）',
  '其他'
]
const INDUSTRY_LINES = [
  '联通',
  '电信',
  '移动',
  '铁塔',
  '邮政',
  '金融保险',
  '交通运输',
  '中小聚类',
  '商贸流通',
  '能源石化'
]

export const businessItems = [
  // —— 客户档案 ——
  ...group('customer_category', ['国企', '民营上市', '民营非上市', '非法人'], ['国企']),
  ...group('customer_status', [
    [1, '潜在客户'],
    [2, '合作客户']
  ]),
  ...group('customer_source', [
    [1, '领导推荐'],
    [2, '主动陌拜'],
    [3, '老客户推荐'],
    [4, '合作渠道推荐'],
    [5, '客户主动来访'],
    [6, '线上获取（网站、公众号、来电等）'],
    [7, '市场活动获取（展览、展会、论坛等）'],
    [8, '其他']
  ]),
  ...group(
    'customer_grade',
    [
      ['A', 'A（重点客户）'],
      ['B', 'B（成长客户）'],
      ['C', 'C（普通客户）']
    ],
    true
  ),
  ...group('customer_type', ['全国级', '省级', '地市级', '县级', '乡镇级']),
  ...group('industry_line', INDUSTRY_LINES),
  ...group('tax_clearance', ['有', '无'], true),
  ...group('soe_experience', YES_NO, true),
  // —— 关键人 ——
  ...group('keyperson_category', ['国企', '民营', '非法人']),
  ...group('keyperson_title', ['高层', '中层', '基层', '其他']),
  ...group('keyperson_attitude', ['支持', '不支持']),
  ...group('keyperson_status', [
    [1, '启用'],
    [0, '停用']
  ]),
  // —— 业务单元 ——
  ...group('unit_type', ['分公司', '事业部', '部门', '科室']),
  // —— 商机 ——
  ...group(
    'opportunity_source',
    [
      [1, '客户转介绍'],
      [3, '线下展会'],
      [4, '其他'],
      [5, '线索转化']
    ],
    ['5']
  ),
  ...group('lead_level', [
    ['A', 'A 级（高价值）'],
    ['B', 'B 级（中价值）'],
    ['C', 'C 级（低价值）']
  ]),
  ...group(
    'business_type',
    [
      [1, '支撑型/自营型'],
      [2, '紧密型']
    ],
    true
  ),
  // 商机状态：状态机值，代码按值判断（转招投标 4 为系统态、作废 8 走作废流程），全部预置
  ...group(
    'opportunity_stage',
    [
      [1, '待跟进'],
      [2, '跟进中'],
      [3, '谈判中'],
      [4, '转招投标'],
      [5, '已赢单'],
      [6, '已输单'],
      [7, '已终止'],
      [8, '作废']
    ],
    true
  ),
  ...group(
    'labor_service_type',
    SUPPORT_BUSINESS_TYPE.map((name, i) => [i + 1, name])
  ),
  ...group('service_post_type', [
    [1, '客服岗'],
    [2, '技术岗'],
    [3, '行政岗'],
    [4, '销售岗'],
    [5, '会计岗'],
    [6, '装维人员'],
    [7, '其他支撑岗']
  ]),
  ...group(
    'subcontract_type',
    TIGHT_BUSINESS_TYPE.map((name, i) => [i + 1, name])
  ),
  ...group('economic_resp', [
    [1, '甲方'],
    [2, '我方']
  ]),
  // —— 招投标 ——
  ...group('bidding_project_type', [...SUPPORT_BUSINESS_TYPE, ...TIGHT_BUSINESS_TYPE]),
  ...group('bid_type', ['新标', '续标'], true),
  // —— 费用 ——
  ...group('fee_type', ['招标文件费', '投标保证金', '招标代理费', '履约保证金'], true),
  ...group('fee_payee_type', ['个人', '企业']),
  ...group('fee_business_type', ['业务分包（紧密型）', '服务外包（支撑型）']),
  // —— 合同（类型、续签方式被上下级/开票/顺延规则按值判断，全部预置）——
  ...group(
    'contract_type',
    ['单项合同', '框架合同', '子合同', '订单', '备忘录', '附件', '增补'],
    true
  ),
  ...group('renew_flag', ['新签', '续签'], true),
  ...group('renew_mode', ['无', '一次性合同', '自动顺延一次'], true),
  ...group('delivery_category', ['支撑型/自营型', '紧密型'], true),
  ...group('contract_void_reason', [
    [1, '录入错误'],
    [2, '重复合同'],
    [3, '客户取消'],
    [4, '条款变更重签'],
    [5, '其他']
  ]),
  // —— 交付信息：支撑型/自营型专属（风险金锁定的三类业务类型预置）——
  ...group('delivery_support_business_type', SUPPORT_BUSINESS_TYPE, [
    '服务外包（全风险）',
    '服务外包（岗位外包）',
    '服务外包（业务外包）'
  ]),
  ...group(
    'delivery_support_tax_standard',
    ['服务管理费', '代收代付费', '开票金额', '其他'],
    ['其他']
  ),
  ...group('delivery_support_dispute_handling', ['劳动争议由客户介入处理', '劳动争议由我司处理']),
  ...group('delivery_invoice_tax_rate', ['13%', '9%', '6%', '3%', '1%', '免税']),
  ...group('delivery_advance_form', ['协议垫资', '非协议垫资'], ['协议垫资']),
  ...group('delivery_union_fee', YES_NO, true),
  ...group('delivery_recruit_fee', YES_NO, true),
  // —— 交付信息：紧密型专属 ——
  ...group('delivery_tight_business_type', TIGHT_BUSINESS_TYPE),
  ...group('delivery_tight_tax_standard', TIGHT_FEE_BASE, ['其他']),
  ...group('delivery_tight_dispute_handling', ['劳动纠纷由客户介入处理', '劳动纠纷由我司处理']),
  ...group('delivery_invoice_type', ['增值税专用发票', '增值税普通发票']),
  ...group('delivery_mgmt_fee_standard', TIGHT_FEE_BASE),
  ...group('delivery_settle_mode', [
    '劳务公司出款',
    '内部承包模式',
    '灵活用工出款',
    '发工资',
    '小法人结算'
  ]),
  // —— 交付信息：两类共用（被显隐规则引用的「是 / 否」预置）——
  ...group('delivery_invoice_content', ['技术服务费', '劳务费', '咨询服务费', '软件开发费']),
  ...group('delivery_allow_advance', YES_NO, true),
  ...group('delivery_disability_fund', YES_NO, true),
  ...group('delivery_safety_agreement_mode', AGREEMENT_MODE),
  ...group('delivery_safety_handling', ['安全事故由客户介入处理', '安全事故由我司处理']),
  ...group('delivery_safety_bearing', BEARING),
  ...group('delivery_dispute_agreement_mode', AGREEMENT_MODE),
  ...group('delivery_dispute_bearing', BEARING),
  // 按字段表原样：约定方式选「由谁处理」，处理选「约定形式」
  ...group('delivery_tort_agreement_mode', TORT_HANDLING),
  ...group('delivery_tort_handling', AGREEMENT_MODE),
  ...group('delivery_tort_bearing', BEARING),
  ...group('delivery_risk_fund_accrue', YES_NO, true),
  ...group('delivery_risk_fund_mode', ['人数', '收入金额']),
  ...group('delivery_has_reserve', YES_NO, true),
  ...group('delivery_legal_opinion', YES_NO, true),
  ...group('delivery_legal_exempt_reason', [
    '我司标准模版',
    '已报审过版本',
    '已签订备忘录',
    '框架协议下的子合同'
  ]),
  // —— 拜访 ——
  ...group('visit_method', ['上门拜访', '电话拜访', '视频会议', '展会活动', '其他']),
  ...group('job_level', ['决策层', '管理层', '执行层'])
]
