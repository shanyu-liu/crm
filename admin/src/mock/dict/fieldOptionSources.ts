// @ts-nocheck
/**
 * 选项型字段的选项来源登记（按字段定义 id）
 *
 * 这批定义分散在十几个字段文件里、由不同工厂函数生成（loc 对象 / backfillDef / field），
 * 逐个改写容易漏，统一在此登记，由 mock/dictionary.ts 组装定义数组后原地挂到定义上：
 * - ENUM_CODE_BY_DEFINITION_ID：状态、是否类等固定取值，迁入枚举字典后引用的 enumCode
 * - BUSINESS_OPTION_DEFINITION_IDS：选项取自业务数据（人员、合同、项目、主体、分类），不在字典维护
 * 零依赖：本文件不 import 任何模块，避免与 dictionary.ts 成环。
 */

/** 字段定义 id → 枚举字典编码 */
export const ENUM_CODE_BY_DEFINITION_ID = {
  // 客户档案
  141: 'keyperson_status',
  2308: 'unit_approval_status',
  1244: 'delivery_project_status',
  84246: 'bidding_status',
  84317: 'visit_todo_status',
  // 商机
  1790: 'opportunity_convert_status',
  84433: 'opportunity_assign_status',
  1141: 'opportunity_assign_status',
  // 线索。线索来源（84237）字典按来源类型编码 1-4，但各列表行的 source 键实际存名称（关联线索）
  // 或抓取平台文本（线索列表），列表均为只读文本列、不读字典；改为按字典取值前须先把行数据换成 sourceType
  84523: 'clue_convert_status',
  84558: 'clue_convert_status',
  84239: 'clue_assign_status',
  84555: 'clue_assign_status',
  2736: 'clue_valid_status',
  84237: 'clue_source_type',
  // 招投标
  1143: 'bidding_assign_status',
  84195: 'bidding_result_status',
  84217: 'bidding_init_approval_status',
  2731: 'bidding_attr_type',
  1190: 'bid_doc_check_status',
  1192: 'bid_doc_check_status',
  84127: 'bidding_challenge_reply_status',
  // 费用 / 材料
  1175: 'fee_status',
  84076: 'fee_extension_status',
  84034: 'fee_business_type',
  84100: 'material_borrow_status',
  // 合同
  84517: 'contract_status',
  1164: 'contract_archive_original',
  1263: 'contract_archive_scan',
  84478: 'contract_archive_approval_status',
  84483: 'blank_draft_approval_status',
  1023: 'blank_draft_tax_rate',
  1026: 'blank_draft_need_advance',
  // 组织 / 权限
  906: 'dept_status',
  927: 'user_status',
  84349: 'user_status',
  953: 'role_status',
  932: 'menu_type',
  938: 'menu_show',
  939: 'menu_keep_alive',
  // 系统配置
  965: 'dict_item_status',
  84371: 'dict_item_status',
  966: 'dict_item_referenced',
  973: 'crawler_frequency',
  977: 'crawler_status',
  84384: 'crawler_status',
  981: 'contract_subject_status',
  84392: 'contract_subject_status'
}

/** 选项取自业务数据的字段定义 id */
export const BUSINESS_OPTION_DEFINITION_IDS = new Set([
  // 合同：我方合同主体 / 我方签约主体 / 上级合同 / 关联招投标项目 / 甲方经营单元
  152, 1020, 1157, 1158, 1245,
  // 招投标：市场负责人 / 投标负责人 / 关联合同 / 投标单位 / 原合同名称 / 交付负责人 / 关联招投标项目
  327,
  329, 331, 1197, 1200, 2226, 1171,
  // 资信证照归属主体、材料所属分类
  358, 1169,
  // 组织：岗位 / 角色
  923, 924,
  // 拜访：申请人 / 申请部门
  1186, 1187,
  // 各列表的申请人列
  84096, 84206, 84258, 84498, 84518,
  // 分配规则的地域人员配置
  2608
])

/**
 * 把登记的选项来源原地挂到定义上（原地修改：定义数组被 CRUD 共享引用，不能换新数组）
 * 已在定义里直接写了 enumCode 的以定义为准
 * @param definitions 字段定义数组
 */
export function applyFieldOptionSources(definitions) {
  for (const d of definitions) {
    const enumCode = ENUM_CODE_BY_DEFINITION_ID[d.id]
    if (enumCode && !d.enumCode) d.enumCode = enumCode
    if (BUSINESS_OPTION_DEFINITION_IDS.has(d.id)) d.optionSource = 'business'
  }
}
