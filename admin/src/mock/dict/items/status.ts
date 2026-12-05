// @ts-nocheck
/**
 * 字典项（第二批）：各模块写死在代码里的状态、是否类取值
 * dictCode 填枚举字典编码（见 ../enumDictsStatus），itemCode 一律字符串存业务记录里的原值。
 * 状态机值被代码按值判断，全部预置（不可删除、停用、改编码，名称与排序可改）；
 * 仅「归因类型、开票税率、是否垫资」不参与代码判断，作普通项。
 */

const T = '2026-12-01 09:00:00'
// id 从 7001 起：避开第一批业务枚举（5001 段）与界面新增（409 起递增）
let seq = 7000

/**
 * 生成一个枚举字典下的全部字典项
 * @param dictCode 枚举字典编码
 * @param values 字符串（编码与名称相同）或 [编码, 名称]
 * @param preset 是否全部预置
 */
function group(dictCode, values, preset = true) {
  return values.map((v, index) => {
    const [code, name] = Array.isArray(v) ? v : [v, v]
    return {
      id: ++seq,
      dictCode,
      itemCode: String(code),
      itemName: name,
      orderNum: index + 1,
      parentItemId: null,
      status: 1,
      preset: preset ? 1 : 0,
      referenced: 0,
      createTime: T,
      updateTime: T
    }
  })
}

const YES_NO = ['是', '否']
const ENABLE_DISABLE = [
  [1, '启用'],
  [0, '禁用']
]
const ENABLE_STOP = [
  [1, '启用'],
  [0, '停用']
]
const ASSIGN = [
  [1, '待分配'],
  [2, '已分配']
]

export const statusItems = [
  // —— 客户档案（页面经 views/customer/archive/constants.ts 的 CUSTOMER_ENUM 引用）——
  ...group('unit_approval_status', ['审批中', '审批通过', '已驳回']),
  ...group('delivery_project_status', ['进行中', '已完成', '已暂停']),
  // —— 商机（api/opportunity.ts convertStatusMap / assignStatusMap）——
  ...group('opportunity_convert_status', [
    ['none', '未发起'],
    ['pending', '审批中'],
    ['rejected', '已驳回'],
    ['converted', '已转招投标']
  ]),
  ...group('opportunity_assign_status', ASSIGN),
  // —— 线索（api/clue.ts CLUE_*_OPTIONS / sourceTypeMap）——
  ...group('clue_convert_status', [
    ['none', '未转化'],
    ['pending', '转商机审批中'],
    ['rejected', '转商机已驳回'],
    ['converted', '已转商机']
  ]),
  ...group('clue_assign_status', ASSIGN),
  ...group('clue_valid_status', [
    [1, '有效'],
    [2, '无效']
  ]),
  ...group('clue_source_type', [
    [1, '爬虫线索'],
    [2, '手工录入'],
    [3, '合同到期'],
    [4, '投标未中标']
  ]),
  // —— 拜访（mock/visit.ts TODO_STATUS_LABELS）——
  // 名称取详情抽屉现用文案（导出曾用「已反馈完成」、mock 曾用「已完成」，统一为字典口径）
  ...group('visit_todo_status', [
    ['pending', '待反馈'],
    ['done', '已反馈'],
    ['discarded', '已废弃']
  ]),
  // —— 招投标（views/bidding/list/constants.ts 等）——
  ...group('bidding_status', [
    '待审核',
    '已立项',
    '编标中',
    '标书审核中',
    '标书定稿',
    '已投标',
    '已中标',
    '未中标',
    '已流标',
    '已废标',
    '项目作废'
  ]),
  ...group('bidding_result_status', ['已中标', '未中标', '已流标', '已废标']),
  ...group('bidding_init_approval_status', ['已提交', '审批中', '审批通过', '已驳回']),
  ...group('bidding_assign_status', ['待分配', '已分配', '已立项']),
  ...group(
    'bidding_attr_type',
    ['价格因素', '技术因素', '商务因素', '政策因素', '关系因素'],
    false
  ),
  ...group('bid_doc_check_status', ['通过', '不通过']),
  ...group('bidding_challenge_reply_status', ['待审核', '已回复', '已关闭']),
  // —— 费用 / 材料（mock/biddingFee.ts、api/biddingMaterial.ts）——
  ...group('fee_status', ['已缴纳', '履约中', '已申请延期', '已回款', '已核销', '已逾期']),
  ...group('fee_extension_status', ['待审核', '通过', '驳回', '已撤回']),
  ...group('material_borrow_status', ['待审批', '已借出', '已驳回']),
  // —— 合同（config/contractRules.ts CONTRACT_STATUSES 等）——
  ...group('contract_status', [
    '未提交',
    '已提交',
    '审批中',
    '审批通过',
    '扫描件已归档',
    '已驳回',
    '流程作废',
    '合同作废',
    '合同终止'
  ]),
  ...group('contract_archive_original', YES_NO),
  ...group('contract_archive_scan', YES_NO),
  ...group('contract_archive_approval_status', ['审批中', '已通过', '已驳回', '已撤回']),
  ...group('blank_draft_approval_status', ['审批中', '审批通过', '已驳回']),
  ...group('blank_draft_tax_rate', ['13%', '9%', '6%', '3%', '1%', '0%'], false),
  ...group('blank_draft_need_advance', YES_NO, false),
  // —— 组织 / 权限（各页面内联选项）——
  ...group('dept_status', ENABLE_DISABLE),
  ...group('user_status', ENABLE_DISABLE),
  ...group('role_status', ENABLE_DISABLE),
  ...group('menu_type', [
    [0, '目录'],
    [1, '菜单'],
    [2, '按钮']
  ]),
  ...group('menu_show', [
    [1, '显示'],
    [0, '隐藏']
  ]),
  ...group('menu_keep_alive', [
    [1, '是'],
    [0, '否']
  ]),
  // —— 系统配置 ——
  ...group('dict_item_status', ENABLE_STOP),
  ...group('dict_item_referenced', [
    [1, '是'],
    [0, '否']
  ]),
  ...group('crawler_frequency', [
    ['daily', '每天'],
    ['weekly', '每周']
  ]),
  ...group('crawler_status', ENABLE_STOP),
  ...group('contract_subject_status', ENABLE_STOP)
]
