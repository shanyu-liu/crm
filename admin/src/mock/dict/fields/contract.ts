// @ts-nocheck
import { loc } from '../placementCatalog'

/** 合同基本信息字段定义（2026-10 新增字段用，紧凑写法） */
// 编码带 contract 前缀、记录属性名沿用旧名的定义（一码一名拆分）：编码 → 数据键
const CT_DATA_KEYS = {
  contractHandlerName: 'ownerName',
  contractRemark: 'remark',
  contractStatus: 'status'
}

function ctDef(id, dictCode, dictName, fieldType, placeholder, remark, validation) {
  return {
    id,
    dictCode,
    ...(CT_DATA_KEYS[dictCode] ? { dataKey: CT_DATA_KEYS[dictCode] } : {}),
    dictName,
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType,
    placeholder,
    ...(validation ? { validation } : {}),
    status: 1,
    remark,
    createTime: '2026-10-08 09:00:00',
    updateTime: '2026-10-08 09:00:00'
  }
}

export const contractFields = [
  {
    id: 1153,
    dictCode: 'contractType',
    enumCode: 'contract_type',
    dictName: '合同类型',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择合同类型',
    status: 1,
    // 选项与挂靠规则唯一来源 src/config/contractRules.ts，页面经 extraOptions 注入
    remark: '合同类型（单项合同/框架合同/子合同/订单/备忘录/附件/增补）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1154,
    dictCode: 'contractName',
    dataKey: 'name',
    dictName: '合同名称',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '建议按「合同名称+签署年份」命名',
    validation: { minLength: 2, maxLength: 100 },
    status: 1,
    remark: '合同名称（命名规则「名称+签署年份」仅作提示，不强校验）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1155,
    dictCode: 'renewFlag',
    enumCode: 'renew_flag',
    dictName: '合同新续',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择合同新续',
    status: 1,
    remark: '合同新续（新签/续签）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1156,
    dictCode: 'customerId',
    dictName: '所属客户',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择客户',
    status: 1,
    remark: '关联客户档案（走客户树插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1245,
    dictCode: 'businessUnitId',
    dictName: '甲方经营单元',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择甲方经营单元（可空）',
    status: 1,
    // 紧跟客户名称：选项由所选客户的单元树决定，未选客户时禁用（走单元树插槽渲染）
    remark: '能直接给业务的部门或者分子公司，选填',
    createTime: '2026-09-21 09:00:00',
    updateTime: '2026-09-21 09:00:00'
  },
  {
    id: 152,
    dictCode: 'signSubjectId',
    dictName: '我方合同主体',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择我方合同主体',
    status: 1,
    remark: '我方合同主体（关联合同主体配置，走主体下拉插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1157,
    dictCode: 'parentContract',
    dataKey: 'parentId',
    dictName: '上级合同',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择上级合同',
    status: 1,
    remark: '非独立签订类型挂靠的上级合同（候选按合同类型挂靠表过滤，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1158,
    dictCode: 'biddingId',
    dictName: '关联招投标项目',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择招投标项目',
    status: 1,
    remark: '关联的招投标项目（走招投标选项插槽渲染，带出履约保证金）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1159,
    dictCode: 'contractAmount',
    dataKey: 'amount',
    // 带单位「(元)」与合同列表列 columnLabel 同名（消除单位后缀异名）
    dictName: '合同总金额(元)',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'amount',
    placeholder: '元',
    validation: { min: 0 },
    status: 1,
    remark: '合同总金额（元，2 位小数）；增补合同金额单独记录',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1160,
    dictCode: 'grossProfit',
    // 带单位「(元)」与合同列表列 columnLabel 同名（消除单位后缀异名）
    dictName: '合同预估毛利(元)',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'amount',
    placeholder: '元',
    status: 1,
    // 毛利可为负（亏损合同），不设下限
    remark: '合同预估毛利（元，2 位小数）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1161,
    dictCode: 'renewMode',
    enumCode: 'renew_mode',
    dictName: '续签方式',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择续签方式',
    status: 1,
    remark: '续签方式（无/一次性合同/自动顺延一次）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1162,
    dictCode: 'dateRange',
    dictName: '开始-结束日期',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'date',
    placeholder: '请选择开始-结束日期',
    status: 1,
    remark: '合同开始-结束日期区间（走日期范围插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1163,
    dictCode: 'deliveryCategory',
    enumCode: 'delivery_category',
    dictName: '交付类别',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择交付类别',
    status: 1,
    remark: '交付类别（支撑型自营型/紧密型），联动交付信息表单',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1164,
    dictCode: 'archiveOriginal',
    dictName: '是否原件归档',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '由归档流程回写',
    status: 1,
    remark: '是否原件归档（是/否），原件归档提交后回写，只读',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1166,
    dictCode: 'terms',
    dictName: '合同内容技术标准服务要求',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'textarea',
    placeholder: '项目概要：服务内容、员工岗位、项目人数、服务地等',
    validation: { maxLength: 2000 },
    status: 1,
    remark: '合同内容技术标准服务要求（项目概要，单个文本框）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1167,
    dictCode: 'grossProfitRate',
    dictName: '毛利率',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '自动计算',
    status: 1,
    remark: '毛利率=合同预估毛利÷合同总金额，四舍五入保留 2 位（只读，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 2026-10 字段表重构新增（基本信息 basic_info）=====
  // 只读派生项（上一级公司/客户所属类别/履约保证金/市场人员部门/状态/归档标记）走页面插槽只读渲染
  ctDef(
    1247,
    'handlerDeptIds',
    '合同经办部门',
    'department',
    '请选择合同经办部门（可多选）',
    '组织架构多选'
  ),
  ctDef(
    1248,
    'contractHandlerName',
    '合同经办人',
    'text',
    '默认当前用户',
    '发起合同的人，新建时默认带出当前用户，只读'
  ),
  ctDef(
    1249,
    'deliveryDeptIds',
    '交付部门',
    'department',
    '请选择交付部门（可多选）',
    '原「支撑营销中心」，组织架构多选'
  ),
  ctDef(
    1250,
    'customerParentName',
    '上一级公司',
    'text',
    '随客户带出',
    '由客户档案的上级客户带出，只读'
  ),
  ctDef(
    1251,
    'projectManager',
    '项目经理/负责人',
    'text',
    '请输入合同约定的项目经理/负责人',
    '甲方合同约定人员，非公司内部员工，手填',
    { maxLength: 50 }
  ),
  ctDef(
    1252,
    'marketUserId',
    '市场人员',
    'member',
    '请选择市场人员',
    '从组织架构选人，自动带出所属部门'
  ),
  ctDef(
    1253,
    'marketDeptName',
    '市场人员部门',
    'text',
    '随市场人员带出',
    '按所选市场人员的所属部门带出，只读'
  ),
  // 2026-12 新增：归档人负责该合同的档案归档，可查看合同与附件但不能编辑
  ctDef(
    84602,
    'archivistId',
    '归档人',
    'member',
    '请选择归档人',
    '从组织架构选人（单选），负责合同档案归档，可查看名下合同但不能编辑'
  ),
  ctDef(
    1254,
    'partyAContractNo',
    '甲方合同编号',
    'text',
    '请输入甲方合同编号',
    '甲方合同编号，选填',
    { maxLength: 50 }
  ),
  ctDef(
    1255,
    'customerCategory',
    '客户所属类别',
    'text',
    '随客户带出',
    '由客户档案带出：国企/民企/非法人，只读'
  ),
  ctDef(
    1256,
    'performanceBond',
    '履约保证金(元)',
    'amount',
    '随招投标项目带出',
    '按关联招投标项目汇总费用类型为履约保证金的金额，只读'
  ),
  ctDef(1257, 'customerContact', '客户经办人', 'text', '请输入客户经办人', '客户方经办人，手填', {
    maxLength: 30
  }),
  ctDef(
    1258,
    'customerPhone',
    '客户联系电话',
    'text',
    '请输入客户联系电话',
    '客户经办人联系电话（手机或座机），手填',
    { maxLength: 30 }
  ),
  ctDef(
    1259,
    'renewMonths',
    '顺延月数',
    'number',
    '请输入顺延月数',
    '续签方式为「自动顺延一次」时必填',
    { min: 1, max: 120 }
  ),
  ctDef(1260, 'contractRemark', '备注', 'textarea', '请输入备注', '备注，选填', { maxLength: 500 }),
  ctDef(
    1261,
    'attachments',
    '附件',
    'file',
    '支持图片、word、excel、pdf',
    '合同附件，限图片/word/excel/pdf'
  ),
  ctDef(
    1262,
    'contractStatus',
    '合同状态',
    'text',
    '由审批流程回写',
    '9 值，由审批/归档/作废/终止流程回写，只读'
  ),
  ctDef(
    1263,
    'archiveScan',
    '是否扫描件归档',
    'select',
    '由归档流程回写',
    '是/否，扫描件归档提交后回写，只读'
  ),
  // ===== 合同终止抽屉（contract/contract_list/contract_terminate）=====
  {
    id: 1264,
    dictCode: 'terminateReason',
    dictName: '终止原因',
    ...loc('contract', 'contract_list', 'contract_terminate'),
    fieldType: 'textarea',
    placeholder: '请填写合同终止原因',
    validation: { maxLength: 500 },
    status: 1,
    remark: '合同终止原因（发起终止审批时填写）',
    createTime: '2026-10-08 09:00:00',
    updateTime: '2026-10-08 09:00:00'
  },
  // ===== 合同作废抽屉（contract/contract_list/contract_void）=====
  // 选项为数字枚举 CONTRACT_VOID_REASON_OPTIONS，非字典项，由页面 extraOptions 注入
  {
    id: 1112,
    dictCode: 'voidReason',
    enumCode: 'contract_void_reason',
    dictName: '作废原因',
    ...loc('contract', 'contract_list', 'contract_void'),
    fieldType: 'select',
    placeholder: '请选择作废原因',
    searchable: 1,
    status: 1,
    remark: '合同作废的原因（数字枚举，页面注入选项）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1113,
    dictCode: 'voidReasonDesc',
    dictName: '原因说明',
    ...loc('contract', 'contract_list', 'contract_void'),
    fieldType: 'textarea',
    placeholder: '补充说明作废依据',
    validation: { maxLength: 500 },
    status: 1,
    remark: '合同作废原因的补充说明',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
