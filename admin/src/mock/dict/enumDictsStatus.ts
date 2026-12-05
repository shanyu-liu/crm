// @ts-nocheck
/**
 * 枚举字典（第二批）：各模块写死在代码里的状态、是否类取值迁入
 * 与 ./enumDicts 同一结构，由它并入 mockEnumDicts。零依赖，不 import 任何模块。
 * 取值来源与预置口径见 ./items/status.ts。
 */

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

const PRESET = '状态机值被代码按值判断，系统预置'
const PRESET_SHORT = '系统预置'

export const statusEnumDicts = [
  // —— 客户档案 ——
  e(202, 'unit_approval_status', '审批状态', '业务单元', 'string', PRESET),
  e(203, 'delivery_project_status', '项目状态', '交付信息', 'string', PRESET),
  // —— 商机 ——
  e(211, 'opportunity_convert_status', '转化状态', '商机', 'string', PRESET),
  e(212, 'opportunity_assign_status', '分配状态', '商机', 'number', PRESET),
  // —— 线索 ——
  e(221, 'clue_convert_status', '转化状态', '线索', 'string', PRESET),
  e(222, 'clue_assign_status', '分配状态', '线索', 'number', PRESET),
  e(223, 'clue_valid_status', '有效性', '线索', 'number', PRESET),
  e(224, 'clue_source_type', '线索来源', '线索', 'number', `由系统生成，${PRESET_SHORT}`),
  // —— 拜访 ——
  e(231, 'visit_todo_status', '待办状态', '拜访', 'string', PRESET),
  // —— 招投标 ——
  e(241, 'bidding_status', '项目状态', '招投标', 'string', PRESET),
  e(242, 'bidding_result_status', '开标结果', '招投标', 'string', PRESET),
  e(243, 'bidding_init_approval_status', '立项审批状态', '招投标', 'string', PRESET),
  e(244, 'bidding_assign_status', '立项分配状态', '招投标', 'string', PRESET),
  e(245, 'bidding_attr_type', '归因类型', '招投标'),
  e(246, 'bid_doc_check_status', '标书校验状态', '招投标', 'string', `共用，${PRESET_SHORT}`),
  e(247, 'bidding_challenge_reply_status', '质疑回复状态', '招投标', 'string', PRESET),
  // —— 费用 / 材料 ——
  e(251, 'fee_status', '费用状态', '费用', 'string', PRESET),
  e(252, 'fee_extension_status', '延期申请状态', '费用', 'string', PRESET),
  e(253, 'material_borrow_status', '借阅状态', '标书材料', 'string', PRESET),
  // —— 合同 ——
  e(261, 'contract_status', '合同状态', '合同', 'string', PRESET),
  e(262, 'contract_archive_original', '是否原件归档', '合同', 'string', PRESET),
  e(263, 'contract_archive_scan', '是否扫描件归档', '合同', 'string', PRESET),
  e(264, 'contract_archive_approval_status', '归档审批状态', '合同', 'string', PRESET),
  e(265, 'blank_draft_approval_status', '报备审批状态', '合同', 'string', PRESET),
  e(266, 'blank_draft_tax_rate', '开票税率', '合同'),
  e(267, 'blank_draft_need_advance', '是否垫资', '合同'),
  // —— 组织 / 权限 ——
  e(271, 'dept_status', '部门状态', '组织', 'number', PRESET),
  e(272, 'user_status', '用户状态', '组织', 'number', PRESET),
  e(273, 'role_status', '角色状态', '权限', 'number', PRESET),
  e(274, 'menu_type', '菜单类型', '权限', 'number', PRESET),
  e(275, 'menu_show', '是否显示', '权限', 'number', PRESET),
  e(276, 'menu_keep_alive', '是否缓存', '权限', 'number', PRESET),
  // —— 系统配置 ——
  e(281, 'dict_item_status', '字典项状态', '数据字典', 'number', PRESET),
  e(282, 'dict_item_referenced', '是否被引用', '数据字典', 'number', `实时计算，${PRESET_SHORT}`),
  e(283, 'crawler_frequency', '抓取频率', '爬虫配置'),
  e(284, 'crawler_status', '爬虫状态', '爬虫配置', 'number', PRESET),
  e(285, 'contract_subject_status', '主体状态', '合同主体', 'number', PRESET)
]
