// @ts-nocheck
/**
 * 字段位置绑定数据（从 dictionaryPlacement.ts 抽出）
 * 11 组位置常量 + 各自 xxField 辅助函数 + mockFieldPlacements 绑定数组。
 * 零依赖：辅助函数内联位置六字段常量，不调用 loc()，不 import 任何 mock 模块。
 */

// ==================== 字段位置绑定数据 ====================
// orderNum：同一位置（menu+subPage+subModule）内字段的显示顺序，升序排列
// 业务编号列（code / xxxCode）宽度分三档，按容纳 16 字符编号（如 HT-202608-0042-7）校准：
//   180 = 主列表（Element 默认字号）
//   170 = 详情内嵌子表（size=small 字号更小，同档更省宽度）
//   215 = 合同主体（主键来自外部系统为 7 位，流水段不截断故编号更长）
// 客户基本信息位置绑定：真实字段两列布局（colSpan=12），备注整行（colSpan=24）
// 顺序与真实 CustomerInfoEdit 表单一致，让画布=真实页面
const CUSTOMER_BASIC = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'basic_info',
  subModuleName: '基本信息'
}
function cbField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CUSTOMER_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 客户详情/客户需求信息：只读详情态位置，单列布局（colSpan=24），空值兜底'暂无数据'（页面传 placeholder）
// 附件字段（attachments）为 ElTag 列表派生，由页面 #detail:attachments 插槽渲染
const CUSTOMER_DEMAND = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'demand_info',
  subModuleName: '客户需求信息'
}
function cdField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...CUSTOMER_DEMAND,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 线索录入位置绑定：窄弹窗单列布局（colSpan=24），三字段均必填，顺序与真实 ClueForm 一致
const CLUE_BASIC = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_list',
  subPageName: '线索列表',
  subModule: 'clue_basic',
  subModuleName: '线索录入'
}
function clField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CLUE_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 线索详情位置绑定：只读详情态，与录入态 clue_basic 独立编排（同 credit_basic / credit_basic_detail 模式）
// 两列布局：短字段 colSpan=12（半宽，两两成行提升信息密度），长内容字段 colSpan=24（满宽）——
// 线索详情为多行段落、线索来源含关联溯源跳转文本，均需整行展示，其余短字段半宽。
// title 显式填写对齐原 #append 硬编码标签（零偏差）
// customerId/regionPath/detail 走 #detail 插槽派生渲染，source/ownerName/creatorName/时间为系统字段只读展示
const CLUE_DETAIL = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_list',
  subPageName: '线索列表',
  subModule: 'clue_detail',
  subModuleName: '线索详情'
}
function cldtField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...CLUE_DETAIL,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 归档申请弹窗位置绑定：写表单，contractId/archivist 走页面 #field 逃生舱（合同数据源/管理员选项）
const ARCHIVE_APPLY = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_archive',
  subPageName: '合同归档',
  subModule: 'archive_apply',
  subModuleName: '归档申请'
}
function aaField(id, dictCode, orderNum, required, title, colSpan) {
  return {
    id,
    dictCode,
    ...ARCHIVE_APPLY,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 归档确认弹窗位置绑定：写表单，顶部合同信息为只读上下文（不入编排）
const ARCHIVE_CONFIRM = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_archive',
  subPageName: '合同归档',
  subModule: 'archive_confirm',
  subModuleName: '归档确认'
}
function acField(id, dictCode, orderNum, required, title, colSpan) {
  return {
    id,
    dictCode,
    ...ARCHIVE_CONFIRM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 商机基本信息位置绑定：两列布局（colSpan=12），关联招标/联系地址整行（colSpan=24）
// 顺序与真实 OpportunityInfoEdit 表单一致。项目类型 businessTypes 位置层不设必填，
// 由组件按「新增态必填」补校验，放开老商机编辑
const OPP_BASIC = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_detail',
  subPageName: '商机详情',
  subModule: 'basic_info',
  subModuleName: '基本信息'
}
function obField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...OPP_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 合同基本信息位置绑定：两列布局（colSpan=12），技术标准服务要求整行（colSpan=24）
// 顺序与真实 ContractInfoEdit 一致，含「合同基本信息」「金额与周期」两个分节容器。
// parentId 关联主合同为条件字段（子合同/备忘录才显示）、交付信息随类别联动，均走组件固定分区，不在此绑定
const CONTRACT_BASIC = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_detail',
  subPageName: '合同详情',
  subModule: 'basic_info',
  subModuleName: '基本信息'
}
function ctField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CONTRACT_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 分节容器节点：渲染为分节标题（ElDivider），无字典分类
function ctGroup(id, title, orderNum) {
  return {
    id,
    dictCode: '',
    ...CONTRACT_BASIC,
    orderNum,
    required: 0,
    colSpan: 24,
    nodeType: 'group',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 招投标基本信息位置绑定：两列布局（colSpan=12），公告信息整行（colSpan=24）
// 顺序与真实 BiddingInfoEdit 一致。status（当前状态）仅编辑态显示、含冻结/结果提示，
// 走组件固定分区不在此绑定；投标截止/开标时间/负责人/关联合同走组件插槽（冻结禁用、特殊数据源）
const BIDDING_BASIC = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'basic_info',
  subModuleName: '基本信息'
}
function bdField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...BIDDING_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 招投标详情/开标结果：只读详情态位置，两列布局（colSpan=12），参与单位/候选人名单整行（colSpan=24）
// 字段值多取自 detail.openResult 嵌套或需派生（拼'万元'/多字段回退/状态标签），全部由页面 #detail 插槽渲染
const BIDDING_RESULT = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'result',
  subModuleName: '开标结果'
}
function brField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...BIDDING_RESULT,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 招投标详情/未中标·废标归因：单列布局（colSpan=24），值取自 detail.attribution 嵌套，全部走 #detail 插槽
const BIDDING_ATTRIBUTION = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'result_attribution',
  subModuleName: '未中标/废标归因'
}
function baField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...BIDDING_ATTRIBUTION,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 企业资信库/基本信息位置绑定：两列布局（colSpan=12），注册/办公地址、经营范围整行（colSpan=24）
// 顺序与真实 BasicInfoTab 编辑弹窗一致。营业执照/租赁合同/公司简介走文件上传插槽；
// 分支机构、财务信息子表走组件固定分区，不在此绑定
const CREDIT_BASIC = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic',
  subModuleName: '基本信息'
}
function crField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 企业资信库/投标主体详情字段：只读详情态位置，与 credit_basic 表单态独立编排（独立位置模型）
// title 显式填写以对齐原 handleDetail 硬编码标签（零偏差），colSpan 对齐原 span（span2→24 整行）
const CREDIT_BASIC_DETAIL = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic_detail',
  subModuleName: '投标主体详情字段'
}
function cbdField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_BASIC_DETAIL,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 企业资信库/投标主体详情：分支机构子表列位置（列由 roCol 驱动，与真实明细表列一致）
const CREDIT_BASIC_BRANCH = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic_branch_column',
  subModuleName: '分支机构列'
}
// 企业资信库/投标主体详情：财务信息子表列位置
const CREDIT_BASIC_FINANCE = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic_finance_column',
  subModuleName: '财务信息列'
}
// 企业资信库/分支机构录入表单位置（编辑态，与分支机构列独立编排）
const CREDIT_BRANCH_FORM = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic_branch_form',
  subModuleName: '分支机构录入'
}
function cbfField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_BRANCH_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 企业资信库/财务信息录入表单位置（编辑态，比率派生字段不入编排）
const CREDIT_FINANCE_FORM = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_basic_finance_form',
  subModuleName: '财务信息录入'
}
function cffField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_FINANCE_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 企业资信库/证照详情字段：只读详情态位置，与 credit_license 表单态独立编排
// 详情态「状态」原为纯文本显示（row.licenseStatus 走 displayValue），故走引擎 text 无 tag
const CREDIT_LICENSE_DETAIL = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_license_detail',
  subModuleName: '证照详情字段'
}
function cldField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_LICENSE_DETAIL,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 标书材料库/材料详情字段：只读详情态位置
// 所属分类（categoryName 派生兜底'-'）、文件大小（fileSize 拼接' KB'）为派生字段，由页面 #detail 插槽渲染
const MATERIAL_DETAIL = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'material_detail',
  subModuleName: '材料详情字段'
}
function mdField(id, dictCode, orderNum, title, colSpan) {
  return {
    id,
    dictCode,
    ...MATERIAL_DETAIL,
    orderNum,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 企业资信库/资质证照位置绑定：两列布局（colSpan=12），证照扫描件整行（colSpan=24）
// 顺序与真实 LicenseTab 编辑弹窗一致。归属主体（联动主体名称，选项来自主体列表）、
// 证照扫描件走插槽；证照类型/证照状态走 extraOptions（字符串枚举）
const CREDIT_LICENSE = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'credit_license',
  subModuleName: '资质证照'
}
function clcField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CREDIT_LICENSE,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

const MATERIAL_EDIT = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'material_edit',
  subModuleName: '材料信息'
}
function mtField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...MATERIAL_EDIT,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

const FEE_FORM = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'fee_form',
  subModuleName: '费用录入'
}
function feField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...FEE_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 费用延期申请弹窗位置绑定：写表单，顶部费用信息为只读上下文（不入编排）
const EXTENSION_APPLY = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'extension_apply',
  subModuleName: '延期申请'
}
function extField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...EXTENSION_APPLY,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

const SEAL_FORM = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'seal_form',
  subModuleName: '用章申请'
}
function slField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...SEAL_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

const VISIT_BASIC = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'visit_record',
  subPageName: '拜访记录',
  subModule: 'visit_basic',
  subModuleName: '拜访基本信息'
}
function vtField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...VISIT_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 拜访记录/待办反馈填写表单位置（拜访详情与工作台待办复用）
const VISIT_TODO_FEEDBACK = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'visit_record',
  subPageName: '拜访记录',
  subModule: 'todo_feedback',
  subModuleName: '待办反馈填写'
}
function tfField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...VISIT_TODO_FEEDBACK,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 客户详情/关联商机列表：列绑定（nodeType=column），跨模块引用商机字段
// dictCode 作数据取值 key（row[dictCode]），列属性驱动表格渲染，与真实 Tab 列一致
const CUSTOMER_REL_OPP = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_opportunity',
  subModuleName: '关联商机列表'
}
// 客户详情/关联线索列表：列绑定（nodeType=column），跨模块引用线索字段
// 与关联商机同构（ID/名称/地区/来源/创建时间/状态），名称列可点击跳线索详情
const CUSTOMER_REL_CLUE = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_clue',
  subModuleName: '关联线索列表'
}
// 客户详情/拜访记录列表位置
const CUSTOMER_REL_VISIT = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_visit',
  subModuleName: '拜访记录列表'
}
// 客户详情/关联合同列表位置
const CUSTOMER_REL_CONTRACT = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_contract',
  subModuleName: '关联合同列表'
}
// 客户详情/下级客户列表位置
const CUSTOMER_REL_SUB = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_subcustomer',
  subModuleName: '下级客户列表'
}
// 客户详情/关键人列表位置
const CUSTOMER_REL_KEYPERSON = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_keyperson',
  subModuleName: '关键人列表'
}
// 客户详情/关键人录入表单位置（编辑态，与关键人列表列独立编排）
const CUSTOMER_KEY_PERSON_FORM = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'key_person',
  subModuleName: '关键人信息'
}
function kpField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CUSTOMER_KEY_PERSON_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 组织管理三实体列表位置（部门/职位/用户信息，列表列编排，导出列跟随）
const ORG_DEPT = {
  menu: 'organization',
  menuName: '组织管理',
  subPage: 'org_department',
  subPageName: '部门管理',
  subModule: 'dept_basic',
  subModuleName: '部门信息'
}
const ORG_POSITION = {
  menu: 'organization',
  menuName: '组织管理',
  subPage: 'org_position',
  subPageName: '职位管理',
  subModule: 'position_basic',
  subModuleName: '职位信息'
}
const ORG_USER = {
  menu: 'organization',
  menuName: '组织管理',
  subPage: 'org_user',
  subPageName: '用户管理',
  subModule: 'user_basic',
  subModuleName: '用户信息'
}
// 职位「列表列」独立位置：严格对齐真实列表(零偏差)，与导出位置 position_basic 分离独立编排
const POSITION_LIST = {
  menu: 'organization',
  menuName: '组织管理',
  subPage: 'org_position',
  subPageName: '职位管理',
  subModule: 'position_list',
  subModuleName: '列表列'
}
const PERM_MENU = {
  menu: 'permission',
  menuName: '权限管理',
  subPage: 'perm_menu',
  subPageName: '菜单管理',
  subModule: 'menu_basic',
  subModuleName: '菜单信息'
}
const PERM_ROLE = {
  menu: 'permission',
  menuName: '权限管理',
  subPage: 'perm_role',
  subPageName: '角色管理',
  subModule: 'role_basic',
  subModuleName: '角色信息'
}
// 角色「列表列」独立位置：严格对齐真实列表(零偏差)，与导出位置 role_basic 分离独立编排
const ROLE_LIST = {
  menu: 'permission',
  menuName: '权限管理',
  subPage: 'perm_role',
  subPageName: '角色管理',
  subModule: 'role_list',
  subModuleName: '列表列'
}
const SYS_DICT = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_dict',
  subPageName: '字典管理',
  subModule: 'dict_item_basic',
  subModuleName: '字典项信息'
}
// 字典项「列表列」独立位置：严格对齐真实列表(零偏差)，与导出位置 dict_item_basic 分离独立编排
const SYS_DICT_LIST = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_dict',
  subPageName: '字典管理',
  subModule: 'dict_item_list',
  subModuleName: '列表列'
}
const SYS_CRAWLER = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_crawler',
  subPageName: '爬虫配置',
  subModule: 'crawler_basic',
  subModuleName: '爬虫平台信息'
}
// 爬虫「列表列」独立位置：严格对齐真实列表(零偏差)，与导出位置 crawler_basic 分离独立编排
const CRAWLER_LIST = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_crawler',
  subPageName: '爬虫配置',
  subModule: 'crawler_list',
  subModuleName: '列表列'
}
const CONTRACT_ARCHIVE = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_archive',
  subPageName: '合同归档',
  subModule: 'archive_basic',
  subModuleName: '归档记录信息'
}
const OPPORTUNITY_CONFLICT = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_conflict',
  subPageName: '认领冲突处理',
  subModule: 'conflict_basic',
  subModuleName: '冲突记录信息'
}
const BIDDING_ASSIGN = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_assign',
  subPageName: '立项分配',
  subModule: 'assign_basic',
  subModuleName: '立项分配信息'
}
// 列 helper：columnLabel 表头文案，columnWidth 列宽，columnAlign 对齐，
// columnFormat 格式化(text/tag/amount/date)，visible 显隐（隐藏列保留配置不渲染）
// location 缺省为关联商机，其余列表位置显式传入；columnFixed 固定列(left/right)
function roCol(id, dictCode, orderNum, columnLabel, columnWidth, columnAlign, columnFormat, location = CUSTOMER_REL_OPP, columnMinWidth = null, columnFixed = null) {
  return {
    id,
    dictCode,
    ...location,
    orderNum,
    columnLabel,
    columnWidth,
    columnMinWidth,
    columnAlign,
    columnFormat,
    columnFixed,
    visible: 1,
    nodeType: 'column',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 客户档案主列表位置（客户管理菜单直属，非详情内子列表）
const CUSTOMER_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_list',
  subPageName: '客户档案',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 组织架构/部门管理树形列表位置（row-key=id，children 树形展开）
const ORG_DEPT_LIST = {
  menu: 'organization',
  menuName: '组织架构',
  subPage: 'org_department',
  subPageName: '部门管理',
  subModule: 'dept_list',
  subModuleName: '列表列'
}
// 权限管理/菜单管理树形列表位置（row-key=id，children 树形展开）
const PERM_MENU_LIST = {
  menu: 'permission',
  menuName: '权限管理',
  subPage: 'perm_menu',
  subPageName: '菜单管理',
  subModule: 'menu_list',
  subModuleName: '列表列'
}
// 组织架构/用户管理列表位置（扁平多选表，name 固定左列，嵌套/脱敏列走页面插槽）
const ORG_USER_LIST = {
  menu: 'organization',
  menuName: '组织架构',
  subPage: 'org_user',
  subPageName: '用户管理',
  subModule: 'user_list',
  subModuleName: '列表列'
}
// 商机管理主列表位置（商机管理菜单直属，非详情内子列表；name/链接/标签/映射/兜底/逾期列走页面插槽）
const OPPORTUNITY_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_list',
  subPageName: '商机列表',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 合同管理主列表位置（合同管理菜单直属；name/类型映射/三个tag/布尔/可空日期列走页面插槽）
const CONTRACT_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_list',
  subPageName: '合同列表',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 招投标管理主列表位置（招投标管理菜单直属；name/budget(0→-特殊)/bidDeadline(临近高亮)走插槽，status走tagMaps）
const BIDDING_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_list',
  subPageName: '招投标列表',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 线索管理主列表位置（线索管理菜单直属，与 clue_basic 导出列同 subPage 独立子模块；
// name链接/regionPath派生地区/converted派生转化状态走插槽，assignStatus走tagMaps）
const CLUE_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_list',
  subPageName: '线索列表',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 拜访管理主列表位置（挂 customer 菜单 visit_record 下，与 visit_basic 导出列同 subPage 独立子模块；
// customerGrade(有值tag/空-)、attachments/todoList(计数派生)走插槽，其余纯列走引擎）
const VISIT_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'visit_record',
  subPageName: '拜访记录',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 投标费用页费用表列表列位置（bidding_fee 页费用管理页签；status(tag色函数,label=原值)走插槽,amount走引擎amount）
const FEE_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'fee_list_column',
  subModuleName: '费用列表列'
}
// 投标费用页用印表列表列位置（同页用印申请页签；status(tag色函数,label=原值)走插槽）
const SEAL_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'seal_list_column',
  subModuleName: '用印列表列'
}
// 待分配商机页列表列位置（多选列走引擎selection;name链接/regionsText地域派生/budget(0→-)走插槽）
const OPP_PENDING_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_pending',
  subPageName: '商机分配',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 商机公海页列表列位置（name链接/source映射/budget(0→-)走插槽;createTime列头统一为「创建时间」与详情/其余商机列表同名）
const OPP_SEA_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_sea',
  subPageName: '商机公海',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 认领冲突处理页列表列位置（涉及商机 opportunities 数组→名称拼接派生列走插槽，其余纯列走引擎）
const OPP_CONFLICT_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_conflict',
  subPageName: '认领冲突处理',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 待分配线索页列表列位置（多选走引擎selection；customerName链接/regionPath地区派生走插槽，creatorName/updateTime空值走引擎'-'）
const CLUE_PENDING_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_pending',
  subPageName: '线索分配',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 线索公海页列表列位置（customerName链接/regionPath地区派生走插槽；createTime列头统一为「创建时间」与详情/其余线索列表同名，updateTime空值走引擎'-'）
const CLUE_SEA_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_sea',
  subPageName: '线索公海',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 爬虫线索审核页列表列位置（多选带selectable走引擎；customerName链接/regionPath派生走插槽，auditStatus走tagMaps；
// createTime列头为「抓取时间」，source列头为「来源平台」，updateTime空值走引擎'-'）
const CLUE_AUDIT_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_crawler_audit',
  subPageName: '爬虫线索审核',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 合同归档页归档记录表列表列位置（status条件表达式tag走插槽，archiveNo空值走引擎'-'）
const CONTRACT_ARCHIVE_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_archive',
  subPageName: '合同归档',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 无合同报备审批页列表列位置（images/attachments计数派生列走插槽，status条件tag走插槽）
const CONTRACT_BLANK_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_blank_draft_approval',
  subPageName: '无合同起拟审批',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 无合同报备发起申请弹窗位置绑定：写表单，images/attachments/approver 走页面 #field 逃生舱
const BLANK_APPLY = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_blank_draft_approval',
  subPageName: '无合同起拟审批',
  subModule: 'apply_form',
  subModuleName: '发起申请'
}
function bafField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...BLANK_APPLY,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
// 合同起拟-交付信息（支撑型/自营型、紧密型两套独立位置，条件必填走联动规则）
const DELIVERY_SUPPORT = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_draft',
  subPageName: '合同起拟',
  subModule: 'delivery_support',
  subModuleName: '交付信息（支撑型/自营型）'
}
const DELIVERY_TIGHT = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_draft',
  subPageName: '合同起拟',
  subModule: 'delivery_tight',
  subModuleName: '交付信息（紧密型）'
}
function deliveryField(loc, id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...loc,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}
const dsupField = (id, dictCode, orderNum, required, colSpan) =>
  deliveryField(DELIVERY_SUPPORT, id, dictCode, orderNum, required, colSpan)
const dtightField = (id, dictCode, orderNum, required, colSpan) =>
  deliveryField(DELIVERY_TIGHT, id, dictCode, orderNum, required, colSpan)
// 招投标立项分配页列表列位置（budget走text保留无千分位原值；biddingAssignStatus有默认值+条件tag走插槽；updateTime列头为「转化时间」）
const BIDDING_ASSIGN_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_assign',
  subPageName: '立项分配',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 合同全景「关联合同清单」子表位置（分析型概览页嵌入表，size=small；金额两位小数无千分位/状态tag走页面插槽）
const PANORAMA_RELATED_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_panorama',
  subPageName: '合同全景',
  subModule: 'related_contract_column',
  subModuleName: '关联合同清单列'
}
// 合同全景「开票明细」子表位置（分析型概览页嵌入表，size=small；发票号空值/金额/日期/税率/状态tag均走页面插槽）
const PANORAMA_INVOICE_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_panorama',
  subPageName: '合同全景',
  subModule: 'invoice_column',
  subModuleName: '开票明细列'
}
// 合同详情「回款情况」Tab 子表位置（详情抽屉内嵌表，size=small；备注空值走插槽）
const CONTRACT_DETAIL_PAYMENT = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_detail',
  subPageName: '合同详情',
  subModule: 'payment_column',
  subModuleName: '回款情况列'
}
// 合同详情「发票记录」Tab 子表位置（size=small；税率百分比/状态无色tag走插槽）
const CONTRACT_DETAIL_INVOICE = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_detail',
  subPageName: '合同详情',
  subModule: 'invoice_column',
  subModuleName: '发票记录列'
}
// 合同详情「续签/顺延」Tab 子表位置（size=small；延期方式/状态条件tag/续签名空值走插槽）
const CONTRACT_DETAIL_RENEWAL = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_detail',
  subPageName: '合同详情',
  subModule: 'renewal_column',
  subModuleName: '续签/顺延列'
}
// 招投标详情「竞对信息」Tab 子表位置（size=small；quote/score/rank数字?? '-'走引擎text,isWin派生标签走插槽）
const BIDDING_DETAIL_COMPETITOR = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'competitor_column',
  subModuleName: '竞对信息列'
}
// 招投标详情「投标费用」Tab 子表位置（size=small；amount有千分位走amount,status条件tag走插槽）
const BIDDING_DETAIL_FEE = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'fee_column',
  subModuleName: '投标费用列'
}
// 客户详情「关键人交付项目」弹窗子表位置（size=small,有stripe；amount有千分位走amount,status/日期范围/进度走插槽）
const DELIVERY_PROJECT_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'delivery_project_column',
  subModuleName: '交付项目列'
}
// 投标费用「延期记录」弹窗子表位置（size=small,无stripe；status条件tag走插槽）
const EXTENSION_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_fee',
  subPageName: '投标费用',
  subModule: 'extension_column',
  subModuleName: '延期记录列'
}
// 商机冲突裁决弹窗子表位置（size=small,无stripe；ownerName兜底走引擎,处理列派生标签走插槽）
const RESOLVE_CONFLICT_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_conflict',
  subPageName: '商机冲突裁决',
  subModule: 'resolve_opportunity_column',
  subModuleName: '裁决冲突商机列'
}
// 拜访详情弹窗「TO DO 清单」子表位置（size=small无stripe；index行序号列,status/反馈结果虚拟列走插槽,操作列走#actions）
const VISIT_TODO_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'visit_record',
  subPageName: '拜访记录',
  subModule: 'todo_column',
  subModuleName: '待办清单列'
}
// 客户详情抽屉拜访记录展开行「TO DO 清单」子表位置（size=small无stripe无操作列；index行序号列,status/反馈结果虚拟列走插槽）
const CUSTOMER_VISIT_TODO_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'visit_todo_column',
  subModuleName: '拜访待办清单列'
}
// 标书材料库/材料管理主表位置（默认尺寸有stripe height=100%；categoryName/description兜底,操作走#actions）
const MATERIAL_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'material_list_column',
  subModuleName: '材料管理列'
}
// 标书材料库/上传审核表位置（默认尺寸有stripe；auditStatus条件色/auditRemark兜底走插槽,操作走#actions）
const MATERIAL_AUDIT_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'material_audit_column',
  subModuleName: '上传审核列'
}
// 标书材料库/借阅申请表位置（默认尺寸有stripe；使用时间虚拟列/status条件色/approveRemark兜底走插槽,操作走#actions）
const BORROW_AUDIT_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'borrow_audit_column',
  subModuleName: '借阅申请列'
}
// 标书材料库/回收站表位置（默认尺寸有stripe；categoryName兜底走插槽,操作走#actions）
const RECYCLE_BIN_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'recycle_bin_column',
  subModuleName: '回收站列'
}
// 企业资信库/投标主体列表位置（默认尺寸有stripe含多选selection-width=46；createTime兜底走插槽,操作走#actions）
const CREDIT_BASIC_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'basic_list_column',
  subModuleName: '投标主体列表列'
}
// 企业资信库/证照列表位置（默认尺寸有stripe含多选selection-width=46；licenseStatus条件色/create-updateTime兜底走插槽,操作走#actions）
const CREDIT_LICENSE_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_credit',
  subPageName: '企业资信库',
  subModule: 'license_list_column',
  subModuleName: '证照列表列'
}
// 商机详情/成本测算Tab「版本历史」子表位置（size=small;version派生V{n}/fileSize的formatSize走插槽,操作走#actions）
const OPPORTUNITY_COST_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_detail',
  subPageName: '商机详情',
  subModule: 'cost_estimation_column',
  subModuleName: '成本测算列'
}
// 招投标详情/招标文件Tab「文件列表」子表位置（size=small;ocrConfidence派生百分比走插槽,操作走#actions）
const BIDDING_DOCUMENT_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'document_column',
  subModuleName: '招标文件列'
}
// 招投标详情/标书Tab标书卡片内「章节」子表位置（size=small;首列行序号走引擎index,余纯文本）
const BIDDING_DOC_SECTION_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'bid_doc_section_column',
  subModuleName: '标书章节列'
}
// 招投标详情/开标复盘Tab「开标质疑」子表位置（size=small,无stripe;replyDeadline空值走引擎兜底,status条件色走插槽,操作走#actions）
const BIDDING_CHALLENGE_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'challenge_column',
  subModuleName: '开标质疑列'
}
// 招投标详情/开标复盘Tab「改进措施」子表位置（size=small,无stripe;首列行序号走引擎index,status条件色走插槽）
const BIDDING_IMPROVEMENT_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'improvement_column',
  subModuleName: '改进措施列'
}

// 合同主体表单位置（system_config 菜单 sys_contract_subject 页，同源驱动表单/导入/导出）
const SUBJECT_BASIC = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_contract_subject',
  subPageName: '合同主体',
  subModule: 'subject_basic',
  subModuleName: '合同主体信息'
}
function csField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...SUBJECT_BASIC,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2026-07-29 09:00:00',
    updateTime: '2026-07-29 09:00:00'
  }
}
// 合同主体「列表列」独立位置：严格对齐真实列表(零偏差)，与表单位置 subject_basic 分离独立编排
const SUBJECT_LIST = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_contract_subject',
  subPageName: '合同主体',
  subModule: 'subject_list',
  subModuleName: '列表列'
}

export const mockFieldPlacements = [
  // —— 客户详情/基本信息：真实字段全量绑定，两列布局 ——
  cbField(101, 'customerStatus', 1, 1, 12),
  cbField(102, 'category', 2, 1, 12),
  cbField(103, 'name', 3, 1, 12),
  cbField(104, 'shortName', 4, 1, 12),
  cbField(105, 'customerCode', 5, 1, 12),
  cbField(106, 'taxNumber', 6, 1, 12),
  cbField(107, 'customerType', 7, 1, 12),
  cbField(108, 'industryLine', 8, 1, 12),
  cbField(109, 'region', 9, 0, 12),
  cbField(110, 'address', 10, 0, 12),
  cbField(112, 'departmentId', 12, 0, 12),
  cbField(113, 'ownerId', 13, 0, 12),
  cbField(114, 'customerGrade', 14, 1, 12),
  cbField(115, 'source', 15, 1, 12),
  cbField(116, 'parentId', 16, 0, 12),
  cbField(117, 'remark', 17, 0, 24),
  // —— 线索列表/线索录入：客户名称(自由填必填)/客户单位(选填,转商机必填)/地区/线索详情 单列绑定 ——
  clField(1703, 'customerName', 1, 1, 24),
  clField(118, 'customerId', 2, 0, 24),
  clField(119, 'regionPath', 3, 1, 24),
  clField(120, 'detail', 4, 1, 24),
  // —— 商机详情/基本信息：真实字段全量绑定，两列布局，关联招标/联系地址整行 ——
  // （替换原 id:2 customer_category 错绑脏数据，改为与 OpportunityInfoEdit 一致的真实字段）
  obField(121, 'name', 1, 1, 12),
  obField(122, 'customerId', 2, 1, 12),
  obField(123, 'contactName', 3, 1, 12),
  obField(124, 'contactPhone', 4, 1, 12),
  obField(125, 'contactAddress', 5, 0, 24),
  obField(126, 'businessRegion', 6, 0, 12),
  obField(127, 'budget', 7, 1, 12),
  // businessTypes 位置层不设必填，由组件按「新增态必填」补校验，放开老商机编辑
  obField(128, 'businessTypes', 8, 0, 12),
  obField(129, 'industryLine', 9, 1, 12),
  obField(130, 'relatedTenderUrl', 10, 0, 24),
  obField(131, 'source', 11, 1, 12),
  obField(132, 'leadLevel', 12, 1, 12),
  // deptId 分配部门原表单选填；leadObtainDate 原表单必填
  obField(133, 'deptId', 13, 0, 12),
  obField(134, 'leadObtainDate', 14, 1, 12),
  // —— 合同详情/基本信息：两分节 + 真实字段绑定（替换原 id:3 contract_type 错绑脏数据）——
  ctGroup(150, '合同基本信息', 1),
  ctField(135, 'contractType', 2, 1, 12),
  ctField(136, 'name', 3, 1, 12),
  ctField(137, 'renewFlag', 4, 1, 12),
  ctField(138, 'customerId', 5, 1, 12),
  ctField(152, 'signSubjectId', 6, 0, 12),
  ctField(140, 'biddingId', 7, 0, 12),
  ctGroup(151, '金额与周期', 8),
  ctField(141, 'amount', 9, 1, 12),
  ctField(142, 'grossProfit', 10, 1, 12),
  ctField(149, 'grossProfitRate', 11, 0, 12),
  ctField(143, 'renewMode', 12, 1, 12),
  ctField(144, 'dateRange', 13, 1, 12),
  ctField(145, 'deliveryCategory', 14, 1, 12),
  ctField(146, 'archiveOriginal', 15, 1, 12),
  ctField(147, 'legalReview', 16, 0, 12),
  ctField(148, 'terms', 17, 0, 24),
  // —— 招投标详情/基本信息：真实字段全量绑定，两列布局，公告信息整行 ——
  // status（当前状态）走组件固定分区（仅编辑态、含冻结/结果提示），不在此绑定
  bdField(320, 'name', 1, 1, 12),
  bdField(321, 'bidUnit', 2, 1, 12),
  bdField(322, 'budget', 3, 0, 12),
  // bidDeadline 原表单必填；openTime 选填。二者「已投标后冻结」走组件插槽
  bdField(323, 'bidDeadline', 4, 1, 12),
  bdField(324, 'openTime', 5, 0, 12),
  bdField(325, 'projectType', 6, 0, 12),
  bdField(326, 'region', 7, 0, 12),
  bdField(327, 'marketOwner', 8, 0, 12),
  bdField(328, 'announceTime', 9, 0, 12),
  bdField(329, 'ownerId', 10, 0, 12),
  bdField(330, 'industryLine', 11, 0, 12),
  bdField(331, 'contractId', 12, 0, 12),
  bdField(332, 'announcementInfo', 13, 0, 24),
  // —— 企业资信库/基本信息：真实字段全量绑定，两列布局，地址/经营范围整行 ——
  // 分支机构、财务信息子表走组件固定分区，不在此绑定
  crField(340, 'companyName', 1, 1, 12),
  crField(341, 'creditCode', 2, 1, 12),
  crField(342, 'legalPerson', 3, 1, 12),
  crField(343, 'financeLeader', 4, 0, 12),
  crField(344, 'registerCapital', 5, 0, 12),
  crField(345, 'paidCapital', 6, 0, 12),
  crField(346, 'registerAddress', 7, 1, 24),
  crField(347, 'officeAddress', 8, 0, 24),
  crField(348, 'businessScope', 9, 1, 24),
  crField(349, 'director', 10, 0, 12),
  crField(350, 'supervisor', 11, 0, 12),
  // 营业执照原表单必填；租赁合同/公司简介选填。三者走文件上传插槽
  crField(351, 'licenseFile', 12, 1, 12),
  crField(352, 'leaseFile', 13, 0, 12),
  crField(353, 'introFile', 14, 0, 12),
  // —— 企业资信库/资质证照：真实字段全量绑定，两列布局，证照扫描件整行 ——
  // 归属主体（联动）、证照扫描件走插槽；证照类型/状态走 extraOptions
  clcField(354, 'licenseType', 1, 1, 12),
  clcField(355, 'licenseName', 2, 1, 12),
  clcField(356, 'licenseNo', 3, 1, 12),
  clcField(357, 'issuer', 4, 1, 12),
  clcField(358, 'subjectId', 5, 1, 12),
  clcField(359, 'issueDate', 6, 1, 12),
  clcField(360, 'validStart', 7, 1, 12),
  clcField(361, 'validEnd', 8, 1, 12),
  // 证照状态原表单选填（默认按有效期自动判定）
  clcField(362, 'licenseStatus', 9, 0, 12),
  clcField(363, 'licenseFile', 10, 1, 24),
  // —— 标书材料库/材料信息：仅可编辑元信息，名称/分类必填，说明整行 ——
  // 所属分类走分类树插槽（数据源来自父级 categories）
  mtField(364, 'name', 1, 1, 24),
  mtField(365, 'categoryId', 2, 1, 24),
  mtField(366, 'description', 3, 0, 24),
  // —— 投标费用/费用录入：常规字段两列绑定；保证金专属字段（原到期/回款）走组件固定分区不在此绑定 ——
  // 关联项目/缴纳凭证走插槽；费用类型/费用状态走 extraOptions
  feField(367, 'biddingId', 1, 1, 12),
  feField(368, 'feeType', 2, 1, 12),
  feField(369, 'amount', 3, 1, 12),
  feField(370, 'payDate', 4, 0, 12),
  feField(371, 'status', 5, 1, 12),
  feField(372, 'payVoucher', 6, 0, 12),
  // —— 投标费用/用章申请：整行布局，事由/附件整行 ——
  // 关联项目/用印份数/附件走插槽；用印类型走 extraOptions
  slField(373, 'biddingId', 1, 1, 24),
  slField(374, 'sealType', 2, 1, 24),
  slField(375, 'copies', 3, 1, 24),
  slField(376, 'reason', 4, 1, 24),
  slField(377, 'attachment', 5, 1, 24),
  // —— 客户拜访/拜访基本信息：两列布局，沟通内容整行 ——
  // 申请人/申请部门/客户名称走联动插槽；客户等级/上级/下级走只读派生插槽；拜访方式/职务层级走 extraOptions
  // 附件、TO DO 清单走组件固定分区，不在此绑定
  vtField(378, 'visitDate', 1, 1, 12),
  vtField(379, 'visitMethod', 2, 1, 12),
  vtField(380, 'applicant', 3, 1, 12),
  vtField(381, 'applicantDeptId', 4, 1, 12),
  vtField(382, 'customerId', 5, 1, 12),
  vtField(383, 'customerGrade', 6, 0, 12),
  vtField(384, 'parentCustomer', 7, 0, 12),
  vtField(385, 'subCustomers', 8, 0, 12),
  vtField(386, 'keyContact', 9, 1, 12),
  vtField(387, 'contactDept', 10, 0, 12),
  vtField(388, 'jobLevel', 11, 0, 12),
  vtField(389, 'communication', 12, 1, 24),
  // —— 客户详情/关联商机列表：6 列（ID/名称/地区/来源/创建时间/状态），名称列可点击跳商机详情 ——
  // 状态即阶段(stage)，经 stageTagMap 渲染带色标签；名称走 #col:name 插槽做链接（text 为兜底格式）
  roCol(390, 'code', 1, '商机编号', 170, 'center', 'text'),
  roCol(391, 'name', 2, '商机名称', 180, 'center', 'text'),
  roCol(392, 'region', 3, '地区', 110, 'center', 'text'),
  roCol(393, 'source', 4, '来源', 120, 'center', 'text'),
  roCol(394, 'createTime', 5, '创建时间', 160, 'center', 'text'),
  roCol(409, 'stage', 6, '状态', 90, 'center', 'tag'),
  // —— 客户详情/关联线索列表：6 列（ID/名称/地区/来源/创建时间/状态），名称列可点击跳线索详情 ——
  // 状态为分配状态(assignStatus)，经 clueAssignStatusMap 渲染带色标签
  roCol(410, 'code', 1, '线索编号', 170, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(411, 'name', 2, '线索名称', 180, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(412, 'region', 3, '地区', 110, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(413, 'source', 4, '来源', 120, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(414, 'createTime', 5, '创建时间', 160, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(415, 'assignStatus', 6, '状态', 90, 'center', 'tag', CUSTOMER_REL_CLUE),
  // —— 客户详情/关联合同列表：与真实 Tab 列一致 ——
  roCol(395, 'code', 1, '合同编号', 170, 'center', 'text', CUSTOMER_REL_CONTRACT),
  roCol(396, 'name', 3, '合同名称', 200, 'center', 'text', CUSTOMER_REL_CONTRACT),
  roCol(397, 'amount', 4, '合同金额(万元)', 140, 'center', 'amount', CUSTOMER_REL_CONTRACT),
  roCol(398, 'signDate', 5, '签约日期', 110, 'center', 'date', CUSTOMER_REL_CONTRACT),
  roCol(399, 'status', 6, '状态', 90, 'center', 'text', CUSTOMER_REL_CONTRACT),
  // —— 客户详情/下级客户列表：与真实 Tab 列一致 ——
  roCol(417, 'code', 1, '客户编号', 170, 'center', 'text', CUSTOMER_REL_SUB),
  roCol(400, 'name', 2, '客户名称', 200, 'center', 'text', CUSTOMER_REL_SUB),
  roCol(401, 'industryLine', 3, '行业线', 110, 'center', 'text', CUSTOMER_REL_SUB),
  roCol(402, 'customerStatus', 4, '客户状态', 90, 'center', 'tag', CUSTOMER_REL_SUB),
  roCol(403, 'ownerName', 5, '负责人', 100, 'center', 'text', CUSTOMER_REL_SUB),
  // —— 客户详情/拜访记录列表：主表列，展开行(待办子表)由页面插槽保留 ——
  roCol(418, 'code', 1, '拜访编号', 170, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(404, 'visitDate', 2, '拜访日期', 110, 'center', 'date', CUSTOMER_REL_VISIT),
  roCol(405, 'applicant', 3, '申请人', 90, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(406, 'keyContact', 4, '客户关键人', 110, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(407, 'visitMethod', 5, '拜访方式', 100, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(408, 'communication', 6, '沟通内容', 200, 'center', 'text', CUSTOMER_REL_VISIT),
  // —— 组织管理/部门信息：可编排主体列（id/时间固定，不在此）——
  roCol(900, 'name', 1, '部门名称', 180, 'center', 'text', ORG_DEPT),
  roCol(901, 'code', 2, '部门代码', 120, 'center', 'text', ORG_DEPT),
  roCol(902, 'type', 3, '类型', 100, 'center', 'text', ORG_DEPT),
  roCol(903, 'leader', 4, '负责人', 100, 'center', 'text', ORG_DEPT),
  roCol(904, 'phone', 5, '联系电话', 130, 'center', 'text', ORG_DEPT),
  roCol(905, 'orderNum', 6, '排序', 80, 'center', 'text', ORG_DEPT),
  roCol(906, 'status', 7, '状态', 90, 'center', 'tag', ORG_DEPT),
  // —— 组织管理/职位信息：可编排主体列 ——
  // position_basic：导出主体列(配 id 前置列)，导出侧读取
  roCol(910, 'name', 1, '岗位名称', null, 'center', 'text', ORG_POSITION, 150),
  roCol(911, 'description', 2, '岗位描述', null, 'center', 'text', ORG_POSITION, 250),
  roCol(912, 'orderNum', 3, '排序', 100, 'center', 'text', ORG_POSITION),
  roCol(913, 'createTime', 4, '创建时间', 180, 'center', 'text', ORG_POSITION),
  roCol(914, 'updateTime', 5, '更新时间', 180, 'center', 'text', ORG_POSITION),
  // position_list：真实列表列(零偏差)，DynamicTable 读取
  roCol(1120, 'name', 1, '岗位名称', null, 'center', 'text', POSITION_LIST, 150),
  roCol(1121, 'description', 2, '岗位描述', null, 'center', 'text', POSITION_LIST, 250),
  roCol(1122, 'orderNum', 3, '排序', 100, 'center', 'text', POSITION_LIST),
  roCol(1123, 'createTime', 4, '创建时间', 180, 'center', 'text', POSITION_LIST),
  roCol(1124, 'updateTime', 5, '更新时间', 180, 'center', 'text', POSITION_LIST),
  // —— 组织管理/用户信息：可编排主体列 ——
  roCol(920, 'name', 1, '姓名', 120, 'center', 'text', ORG_USER),
  roCol(921, 'username', 2, '账号', 140, 'center', 'text', ORG_USER),
  roCol(922, 'department', 3, '所属部门', 140, 'center', 'text', ORG_USER),
  roCol(923, 'position', 4, '岗位', 120, 'center', 'text', ORG_USER),
  roCol(924, 'userRoles', 5, '角色', 160, 'center', 'text', ORG_USER),
  roCol(925, 'phone', 6, '手机号', 130, 'center', 'text', ORG_USER),
  roCol(926, 'email', 7, '邮箱', 180, 'center', 'text', ORG_USER),
  roCol(927, 'status', 8, '状态', 90, 'center', 'tag', ORG_USER),
  // —— 权限管理/菜单信息：可编排主体列（id/时间固定，不在此）——
  roCol(930, 'parentId', 1, '上级菜单ID', 110, 'center', 'text', PERM_MENU),
  roCol(931, 'name', 2, '菜单名称', 160, 'center', 'text', PERM_MENU),
  roCol(932, 'type', 3, '类型', 90, 'center', 'text', PERM_MENU),
  roCol(933, 'icon', 4, '图标', 100, 'center', 'text', PERM_MENU),
  roCol(934, 'router', 5, '路由路径', 180, 'center', 'text', PERM_MENU),
  roCol(935, 'viewPath', 6, '组件路径', 200, 'center', 'text', PERM_MENU),
  roCol(936, 'perms', 7, '权限标识', 180, 'center', 'text', PERM_MENU),
  roCol(937, 'orderNum', 8, '排序', 80, 'center', 'text', PERM_MENU),
  roCol(938, 'isShow', 9, '显示', 80, 'center', 'text', PERM_MENU),
  roCol(939, 'keepAlive', 10, '缓存', 80, 'center', 'text', PERM_MENU),
  // —— 权限管理/角色信息：可编排主体列 ——
  // role_basic：导出主体列(可含列表不展示的状态列)，导出侧读取
  roCol(950, 'name', 1, '角色名称', 160, 'center', 'text', PERM_ROLE),
  roCol(951, 'label', 2, '角色标识', 140, 'center', 'text', PERM_ROLE),
  roCol(952, 'remark', 3, '备注', 240, 'center', 'text', PERM_ROLE),
  roCol(953, 'status', 4, '状态', 90, 'center', 'tag', PERM_ROLE),
  // role_list：真实列表列(零偏差)，DynamicTable 读取
  roCol(1130, 'code', 1, '角色编号', 180, 'center', 'text', ROLE_LIST),
  roCol(1131, 'name', 2, '角色名称', null, 'center', 'text', ROLE_LIST, 150),
  roCol(1132, 'label', 3, '角色标识', 150, 'center', 'text', ROLE_LIST),
  roCol(1133, 'remark', 4, '备注', null, 'center', 'text', ROLE_LIST, 200),
  roCol(1134, 'createTime', 5, '创建时间', 180, 'center', 'text', ROLE_LIST),
  roCol(1135, 'updateTime', 6, '更新时间', 180, 'center', 'text', ROLE_LIST),
  // —— 系统配置/字典项信息：可编排主体列（id/时间固定，不在此）——
  roCol(960, 'dictCode', 1, '所属字典编码', 160, 'center', 'text', SYS_DICT),
  roCol(961, 'itemCode', 2, '字典项编码', 140, 'center', 'text', SYS_DICT),
  roCol(962, 'itemName', 3, '字典项名称', 160, 'center', 'text', SYS_DICT),
  roCol(963, 'orderNum', 4, '排序号', 80, 'center', 'text', SYS_DICT),
  roCol(964, 'parentItemName', 5, '上级字典项', 140, 'center', 'text', SYS_DICT),
  roCol(965, 'status', 6, '状态', 90, 'center', 'tag', SYS_DICT),
  roCol(966, 'referenced', 7, '是否被引用', 110, 'center', 'text', SYS_DICT),
  // dict_item_list：真实列表列(零偏差)，DynamicTable 读取
  roCol(1140, 'orderNum', 1, '排序号', 80, 'center', 'text', SYS_DICT_LIST),
  roCol(1141, 'itemCode', 2, '字典项编码', null, 'center', 'text', SYS_DICT_LIST, 140),
  roCol(1142, 'itemName', 3, '字典项名称', null, 'center', 'text', SYS_DICT_LIST, 140),
  roCol(1143, 'parentItemName', 4, '上级字典项', null, 'center', 'text', SYS_DICT_LIST, 130),
  roCol(1144, 'status', 5, '状态', 90, 'center', 'tag', SYS_DICT_LIST),
  roCol(1145, 'createTime', 6, '创建时间', 160, 'center', 'text', SYS_DICT_LIST),
  roCol(1146, 'updateTime', 7, '更新时间', 160, 'center', 'text', SYS_DICT_LIST),
  // —— 系统配置/爬虫平台信息：可编排主体列 ——
  roCol(970, 'name', 1, '平台名称', 160, 'center', 'text', SYS_CRAWLER),
  roCol(971, 'url', 2, '平台URL', 200, 'center', 'text', SYS_CRAWLER),
  roCol(972, 'keywords', 3, '抓取关键词', 180, 'center', 'text', SYS_CRAWLER),
  roCol(973, 'frequency', 4, '抓取频率', 100, 'center', 'text', SYS_CRAWLER),
  roCol(974, 'crawlTimes', 5, '抓取时间', 160, 'center', 'text', SYS_CRAWLER),
  roCol(975, 'account', 6, '登录账号', 140, 'center', 'text', SYS_CRAWLER),
  roCol(976, 'password', 7, '登录密码', 120, 'center', 'text', SYS_CRAWLER),
  roCol(977, 'status', 8, '状态', 90, 'center', 'tag', SYS_CRAWLER),
  // crawler_list：真实列表列(零偏差)，DynamicTable 读取(frequency/crawlTimes/password 走页面 #col 插槽)
  roCol(1150, 'code', 1, '平台编号', 180, 'center', 'text', CRAWLER_LIST),
  roCol(1151, 'name', 2, '平台名称', null, 'center', 'text', CRAWLER_LIST, 180),
  roCol(1152, 'url', 3, '平台URL', null, 'center', 'text', CRAWLER_LIST, 200),
  roCol(1153, 'keywords', 4, '抓取关键词', null, 'center', 'text', CRAWLER_LIST, 180),
  roCol(1154, 'frequency', 5, '抓取频率', 100, 'center', 'text', CRAWLER_LIST),
  roCol(1155, 'crawlTimes', 6, '抓取时间', null, 'center', 'text', CRAWLER_LIST, 140),
  roCol(1156, 'account', 7, '登录账号', null, 'center', 'text', CRAWLER_LIST, 130),
  roCol(1157, 'password', 8, '登录密码', 100, 'center', 'text', CRAWLER_LIST),
  roCol(1158, 'status', 9, '状态', 90, 'center', 'tag', CRAWLER_LIST),
  roCol(1159, 'createTime', 10, '创建时间', 170, 'center', 'text', CRAWLER_LIST),
  roCol(1160, 'updateTime', 11, '更新时间', 170, 'center', 'text', CRAWLER_LIST),
  // —— 合同管理/归档记录信息：可编排主体列 ——
  roCol(990, 'contractCode', 1, '合同编号', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(991, 'contractName', 2, '合同名称', 180, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(992, 'customerName', 3, '客户名称', 160, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(993, 'archivist', 4, '档案管理员', 120, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(994, 'applyNote', 5, '归档说明', 200, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(995, 'paperCount', 6, '纸质份数', 90, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(996, 'receivedCount', 7, '实际接收份数', 130, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(997, 'archiveNo', 8, '档案编号', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(998, 'location', 9, '存放位置', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(999, 'archiveNote', 10, '归档备注', 200, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1000, 'status', 11, '归档状态', 100, 'center', 'tag', CONTRACT_ARCHIVE),
  roCol(1001, 'applyTime', 12, '申请时间', 160, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1002, 'archiveTime', 13, '归档时间', 160, 'center', 'text', CONTRACT_ARCHIVE),
  // —— 商机管理/冲突记录信息：可编排主体列（id 固定前置，不在此）——
  roCol(1010, 'primaryOpportunityName', 1, '主商机', 180, 'center', 'text', OPPORTUNITY_CONFLICT),
  roCol(1011, 'opportunities', 2, '涉及商机', 200, 'center', 'text', OPPORTUNITY_CONFLICT),
  roCol(1012, 'claimants', 3, '涉及负责人', 140, 'center', 'text', OPPORTUNITY_CONFLICT),
  roCol(1013, 'conflictTime', 4, '冲突时间', 160, 'center', 'text', OPPORTUNITY_CONFLICT),
  roCol(1014, 'status', 5, '状态', 90, 'center', 'tag', OPPORTUNITY_CONFLICT),
  // —— 客户详情/关键人列表：可编排主体列（无 id 前置，时间为尾部固定列）——
  // —— 客户详情/关键人信息Tab列表(rel_keyperson,KeyPersonTab真实16列,默认尺寸有stripe)：attitude/status可空条件色走插槽,交付项目派生列走插槽,操作走#actions ——
  roCol(1020, 'name', 1, '姓名', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1021, 'category', 2, '所属类别', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1022, 'department', 3, '所在部门', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1023, 'title', 4, '职务层级', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1024, 'phone', 5, '联系电话', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1025, 'attitude', 6, '对我方态度', 100, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1026, 'personality', 7, '性格类型', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 100),
  roCol(1027, 'hobby', 8, '个人爱好', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1028, 'birthday', 9, '生日', 110, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1029, 'creatorName', 10, '录入人', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1030, 'creatorDept', 11, '录入部门', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 100),
  roCol(1031, 'status', 12, '状态', 80, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1505, 'deliveryProjectCount', 13, '交付项目', 100, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1506, 'createTime', 14, '创建时间', 160, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1507, 'updateTime', 15, '更新时间', 160, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  // —— 招投标管理/立项分配信息：可编排主体列（id 固定前置，时间为尾部固定列）——
  roCol(1040, 'name', 1, '商机名称', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1041, 'customerName', 2, '客户单位', 160, 'center', 'text', BIDDING_ASSIGN),
  roCol(1042, 'contactName', 3, '联系人姓名', 110, 'center', 'text', BIDDING_ASSIGN),
  roCol(1043, 'contactPhone', 4, '联系人电话', 130, 'center', 'text', BIDDING_ASSIGN),
  roCol(1044, 'contactAddress', 5, '联系地址', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1045, 'businessRegion', 6, '业务区域', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1046, 'industryLine', 7, '所属行业线', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1047, 'stage', 8, '商机状态', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1048, 'source', 9, '商机来源', 130, 'center', 'text', BIDDING_ASSIGN),
  roCol(1049, 'leadLevel', 10, '线索等级', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1050, 'businessTypes', 11, '项目类型', 140, 'center', 'text', BIDDING_ASSIGN),
  roCol(1051, 'budget', 12, '商机金额(万元)', 130, 'center', 'amount', BIDDING_ASSIGN),
  roCol(1052, 'leadObtainDate', 13, '线索获取日期', 130, 'center', 'text', BIDDING_ASSIGN),
  roCol(1053, 'businessRegions', 14, '项目服务/施工地点', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1054, 'relatedTenderUrl', 15, '关联招标公示', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1055, 'ownerName', 16, '招投标负责人', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1056, 'deptName', 17, '分配部门', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1057, 'creatorName', 18, '创建人', 100, 'center', 'text', BIDDING_ASSIGN),
  roCol(1058, 'assignStatus', 19, '分配状态', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1059, 'biddingAssigneeName', 20, '立项负责人', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1060, 'biddingAssignStatus', 21, '立项分配状态', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1066, 'biddingName', 22, '立项名称', null, 'center', 'text', BIDDING_ASSIGN, 200),
  roCol(1061, 'invalidReason', 23, '无效原因', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1062, 'invalidReasonDesc', 24, '无效原因说明', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1063, 'crawlerPlatform', 25, '爬取平台', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1064, 'crawlerKeywords', 26, '爬取关键词', 140, 'center', 'text', BIDDING_ASSIGN),
  roCol(1065, 'nextFollowTime', 27, '下次跟进', 160, 'center', 'text', BIDDING_ASSIGN),
  // —— 客户管理/客户档案主列表：可编排主体列（name 链接列+操作列走页面插槽，不在此配置）——
  roCol(1100, 'code', 1, '客户编号', 180, 'center', 'text', CUSTOMER_LIST),
  roCol(1101, 'name', 2, '客户名称', null, 'center', 'text', CUSTOMER_LIST, 200),
  roCol(1102, 'customerCode', 3, '客户编码', 120, 'center', 'text', CUSTOMER_LIST),
  roCol(1103, 'taxNumber', 4, '客户税号', 180, 'center', 'text', CUSTOMER_LIST),
  roCol(1104, 'category', 5, '所属类别', 90, 'center', 'text', CUSTOMER_LIST),
  roCol(1105, 'industryLine', 6, '行业线', 100, 'center', 'text', CUSTOMER_LIST),
  roCol(1106, 'customerType', 7, '客户类型', 90, 'center', 'text', CUSTOMER_LIST),
  roCol(1107, 'customerGrade', 8, '客户等级', 95, 'center', 'tag', CUSTOMER_LIST),
  roCol(1108, 'customerStatus', 9, '客户状态', 90, 'center', 'tag', CUSTOMER_LIST),
  roCol(1109, 'source', 10, '客户来源', 140, 'center', 'text', CUSTOMER_LIST),
  roCol(1110, 'departmentName', 11, '所属部门', null, 'center', 'text', CUSTOMER_LIST, 120),
  roCol(1111, 'parentName', 12, '上级客户', null, 'center', 'text', CUSTOMER_LIST, 160),
  roCol(1112, 'ownerName', 13, '客户经理', 110, 'center', 'text', CUSTOMER_LIST),
  roCol(1113, 'createTime', 14, '创建时间', 160, 'center', 'text', CUSTOMER_LIST),
  roCol(1114, 'updateTime', 15, '更新时间', 160, 'center', 'text', CUSTOMER_LIST),
  // —— 组织架构/部门管理树形主列表：name 为树形首列，操作列走页面插槽不在此配置 ——
  roCol(1170, 'name', 1, '部门名称', null, 'center', 'text', ORG_DEPT_LIST, 200),
  roCol(1171, 'type', 2, '类型', 100, 'center', 'tag', ORG_DEPT_LIST),
  roCol(1172, 'leader', 3, '负责人', 120, 'center', 'text', ORG_DEPT_LIST),
  roCol(1173, 'orderNum', 4, '排序', 100, 'center', 'text', ORG_DEPT_LIST),
  roCol(1174, 'createTime', 5, '创建时间', 180, 'center', 'text', ORG_DEPT_LIST),
  roCol(1175, 'updateTime', 6, '更新时间', 180, 'center', 'text', ORG_DEPT_LIST),
  // —— 权限管理/菜单管理树形主列表：name 为树形首列，icon/isShow 走页面插槽渲染 ——
  roCol(1176, 'name', 1, '菜单名称', null, 'center', 'text', PERM_MENU_LIST, 200),
  roCol(1177, 'type', 2, '类型', 100, 'center', 'tag', PERM_MENU_LIST),
  roCol(1178, 'icon', 3, '图标', 80, 'center', 'text', PERM_MENU_LIST),
  roCol(1179, 'perms', 4, '权限标识', 200, 'center', 'text', PERM_MENU_LIST),
  roCol(1180, 'orderNum', 5, '排序', 100, 'center', 'text', PERM_MENU_LIST),
  roCol(1181, 'createTime', 6, '创建时间', 180, 'center', 'text', PERM_MENU_LIST),
  roCol(1182, 'updateTime', 7, '更新时间', 180, 'center', 'text', PERM_MENU_LIST),
  roCol(1183, 'isShow', 8, '显示', 100, 'center', 'text', PERM_MENU_LIST),
  // —— 组织架构/用户管理扁平多选列表：name 固定左列；department/position/role/phone/status 走页面插槽 ——
  roCol(1184, 'name', 1, '姓名', 120, 'center', 'text', ORG_USER_LIST, null, 'left'),
  roCol(1185, 'username', 2, '账号', 120, 'center', 'text', ORG_USER_LIST),
  roCol(1186, 'department', 3, '所属部门', null, 'center', 'text', ORG_USER_LIST, 160),
  roCol(1187, 'position', 4, '岗位', 120, 'center', 'text', ORG_USER_LIST),
  roCol(1188, 'role', 5, '角色', 140, 'center', 'text', ORG_USER_LIST),
  roCol(1189, 'phone', 6, '手机号', 130, 'center', 'text', ORG_USER_LIST),
  roCol(1190, 'status', 7, '状态', 100, 'center', 'text', ORG_USER_LIST),
  roCol(1191, 'createTime', 8, '创建时间', 180, 'center', 'text', ORG_USER_LIST),
  roCol(1192, 'updateTime', 9, '更新时间', 180, 'center', 'text', ORG_USER_LIST),
  // —— 商机管理主列表：name(链接)/stage(标签)/source(映射)/leadLevel(条件标签)/businessTypes(多值)/ownerName(公海池兜底)/nextFollowTime(逾期高亮) 走页面插槽 ——
  roCol(1193, 'code', 1, '商机编号', 180, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1194, 'name', 2, '商机名称', null, 'center', 'text', OPPORTUNITY_LIST, 220),
  roCol(1195, 'customerName', 3, '客户名称', null, 'center', 'text', OPPORTUNITY_LIST, 180),
  roCol(1196, 'stage', 4, '商机状态', 100, 'center', 'tag', OPPORTUNITY_LIST),
  roCol(1197, 'source', 5, '商机来源', 120, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1198, 'leadLevel', 6, '线索等级', 90, 'center', 'tag', OPPORTUNITY_LIST),
  roCol(1199, 'businessTypes', 7, '项目类型', 150, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1200, 'budget', 8, '商机金额(万元)', 140, 'center', 'amount', OPPORTUNITY_LIST),
  roCol(1201, 'ownerName', 9, '负责人', 110, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1202, 'creatorName', 10, '创建人', 110, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1203, 'nextFollowTime', 11, '下次跟进', 160, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1204, 'createTime', 12, '创建时间', 160, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1205, 'updateTime', 13, '更新时间', 160, 'center', 'text', OPPORTUNITY_LIST),
  // —— 合同管理主列表：name(链接)/contractType(映射)/draftMode·signStatus·status(标签)/legalReview(布尔)/signDate·expiryDate(可空日期,透传保留空白) 走页面插槽 ——
  // 合同ID 与合同编号合并为单一标识列：数字 id 退回内部主键（详情跳转/外键），列表只展示业务编号
  roCol(1207, 'code', 1, '合同编号', 180, 'center', 'text', CONTRACT_LIST),
  roCol(1208, 'name', 3, '合同名称', null, 'center', 'text', CONTRACT_LIST, 220),
  roCol(1209, 'contractType', 4, '合同类型', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1210, 'draftMode', 5, '起拟方式', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1211, 'signStatus', 6, '签订状态', 100, 'center', 'text', CONTRACT_LIST),
  roCol(1212, 'renewFlag', 7, '合同新续', 100, 'center', 'text', CONTRACT_LIST),
  roCol(1213, 'customerName', 8, '客户名称', null, 'center', 'text', CONTRACT_LIST, 180),
  roCol(1436, 'signSubjectName', 9, '我方合同主体', null, 'center', 'text', CONTRACT_LIST, 160),
  roCol(1214, 'amount', 10, '合同金额(万元)', 130, 'center', 'amount', CONTRACT_LIST),
  roCol(1215, 'grossProfit', 11, '预估毛利(万元)', 130, 'center', 'text', CONTRACT_LIST),
  roCol(1216, 'signDate', 12, '签订日期', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1217, 'effectiveDate', 13, '生效日期', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1218, 'expiryDate', 14, '到期日期', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1219, 'renewMode', 15, '续签方式', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1220, 'deliveryCategory', 16, '交付业务类别', null, 'center', 'text', CONTRACT_LIST, 140),
  roCol(1221, 'legalReview', 17, '需法务审核', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1222, 'archiveOriginal', 18, '是否原件归档', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1223, 'status', 19, '合同状态', 100, 'center', 'text', CONTRACT_LIST),
  roCol(1224, 'ownerName', 20, '负责人', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1225, 'createTime', 21, '创建时间', 160, 'center', 'text', CONTRACT_LIST),
  roCol(1226, 'updateTime', 22, '更新时间', 160, 'center', 'text', CONTRACT_LIST),
  // —— 招投标管理主列表：name(链接)/budget(0→-特殊逻辑)/bidDeadline(临近高亮) 走页面插槽，status 走 tagMaps ——
  roCol(1227, 'code', 1, '项目编号', 180, 'center', 'text', BIDDING_LIST),
  roCol(1228, 'name', 2, '项目名称', null, 'center', 'text', BIDDING_LIST, 220),
  roCol(1229, 'bidUnit', 3, '招标单位', null, 'center', 'text', BIDDING_LIST, 180),
  roCol(1230, 'createType', 4, '立项方式', 100, 'center', 'text', BIDDING_LIST),
  roCol(1231, 'status', 5, '投标状态', 100, 'center', 'tag', BIDDING_LIST),
  roCol(1232, 'budget', 6, '项目预算(万元)', 130, 'center', 'amount', BIDDING_LIST),
  roCol(1233, 'projectType', 7, '项目类型', 130, 'center', 'text', BIDDING_LIST),
  roCol(1234, 'region', 8, '所属地区', 120, 'center', 'text', BIDDING_LIST),
  roCol(1235, 'marketOwner', 9, '市场负责人', 110, 'center', 'text', BIDDING_LIST),
  roCol(1236, 'bidDeadline', 10, '投标截止时间', 170, 'center', 'text', BIDDING_LIST),
  roCol(1237, 'openTime', 11, '开标时间', 170, 'center', 'text', BIDDING_LIST),
  roCol(1238, 'announceTime', 12, '公告发布时间', 150, 'center', 'text', BIDDING_LIST),
  roCol(1239, 'industryLine', 13, '行业线', 110, 'center', 'text', BIDDING_LIST),
  roCol(1240, 'ownerName', 14, '标书负责人', 110, 'center', 'text', BIDDING_LIST),
  roCol(1241, 'createTime', 15, '创建时间', 160, 'center', 'text', BIDDING_LIST),
  roCol(1242, 'updateTime', 16, '更新时间', 160, 'center', 'text', BIDDING_LIST),
  // —— 线索列表 13 列：id/客户名(链接)/客户单位/地区(regionPath派生)/详情/来源/关联合同项目/有效性(tag)/负责人/创建人/创建时间/更新时间/转化状态(converted派生) ——
  // 列表恒为已分配线索（待分配走待分配页），与商机列表一致不展示分配状态列
  // 字段与顺序与「线索详情」编排对齐：详情有「客户单位」列，列表同步补齐（此前列表漏此列导致列表/详情字段不一致）
  roCol(1243, 'code', 1, '线索编号', 180, 'center', 'text', CLUE_LIST),
  roCol(1244, 'customerName', 2, '客户名称', null, 'center', 'text', CLUE_LIST, 180),
  // 客户单位：直接取 row.customerUnitName（关联客户档案名），未关联线索为空串→引擎渲染 '-'，与详情 customerId 插槽行为一致
  roCol(1596, 'customerUnitName', 3, '客户单位', null, 'center', 'text', CLUE_LIST, 180),
  // 地区列无真实 prop，dictCode=regionPath 供插槽 formatClueRegion 渲染
  roCol(1245, 'regionPath', 4, '地区', null, 'center', 'text', CLUE_LIST, 140),
  roCol(1246, 'detail', 5, '线索详情', null, 'center', 'text', CLUE_LIST, 240),
  roCol(1247, 'source', 6, '线索来源', null, 'center', 'text', CLUE_LIST, 180),
  // 关联来源列无真实 prop，dictCode=sourceRef 供插槽渲染：合同到期→合同编号/名称链接，投标未中标→项目编号/名称链接，可点击跳转
  roCol(1544, 'sourceRef', 7, '关联合同/项目', null, 'center', 'text', CLUE_LIST, 200),
  // 有效性状态：validStatus 走 tagMaps(clueValidStatusMap)，展示有效/无效（替代删除的作废态）
  // id=1597（1600 已被归档确认弹窗 acField 'location' 占用，避免字段编排增删改误命中）
  roCol(1597, 'validStatus', 8, '有效性', 100, 'center', 'tag', CLUE_LIST),
  roCol(1249, 'ownerName', 9, '负责人', 110, 'center', 'text', CLUE_LIST),
  roCol(1250, 'creatorName', 10, '创建人', 110, 'center', 'text', CLUE_LIST),
  roCol(1251, 'createTime', 11, '创建时间', 160, 'center', 'text', CLUE_LIST),
  roCol(1252, 'updateTime', 12, '更新时间', 160, 'center', 'text', CLUE_LIST),
  // 转化状态列无真实 prop，dictCode=converted 供插槽渲染「已转商机」tag / '-'
  roCol(1253, 'converted', 13, '转化状态', 100, 'center', 'text', CLUE_LIST),
  // —— 拜访列表 17 列：按真实表格视觉顺序；customerGrade/attachments/todoList 走插槽 ——
  roCol(1254, 'code', 1, '拜访编号', 180, 'center', 'text', VISIT_LIST),
  roCol(1255, 'visitDate', 2, '拜访日期', 110, 'center', 'text', VISIT_LIST),
  roCol(1256, 'applicant', 3, '申请人', 90, 'center', 'text', VISIT_LIST),
  roCol(1257, 'applicantDept', 4, '申请部门', null, 'center', 'text', VISIT_LIST, 110),
  roCol(1258, 'customerName', 5, '客户名称', null, 'center', 'text', VISIT_LIST, 180),
  roCol(1259, 'parentCustomer', 6, '上级客户', null, 'center', 'text', VISIT_LIST, 150),
  roCol(1260, 'subCustomers', 7, '下级客户', null, 'center', 'text', VISIT_LIST, 150),
  // 客户等级：有值走带色 tag、空值走纯文本 '-'，走 #col 插槽保留 v-if/v-else
  roCol(1261, 'customerGrade', 8, '客户等级', 90, 'center', 'text', VISIT_LIST),
  roCol(1262, 'keyContact', 9, '客户关键人', 100, 'center', 'text', VISIT_LIST),
  roCol(1263, 'contactDept', 10, '所在部门', null, 'center', 'text', VISIT_LIST, 120),
  roCol(1264, 'jobLevel', 11, '职务层级', 90, 'center', 'text', VISIT_LIST),
  roCol(1265, 'visitMethod', 12, '拜访方式', 100, 'center', 'text', VISIT_LIST),
  roCol(1266, 'communication', 13, '沟通内容', null, 'center', 'text', VISIT_LIST, 200),
  roCol(1267, 'createTime', 14, '创建时间', 160, 'center', 'text', VISIT_LIST),
  roCol(1268, 'updateTime', 15, '更新时间', 160, 'center', 'text', VISIT_LIST),
  // 附件/待办：计数派生列（无真实标量 prop），走 #col 插槽渲染「N 个 / N 项」
  roCol(1269, 'attachments', 16, '附件', 80, 'center', 'text', VISIT_LIST),
  roCol(1270, 'todoList', 17, 'TO DO清单', 100, 'center', 'text', VISIT_LIST),
  // —— 投标费用页-费用表 9 列：amount走引擎amount(必填数字)，status(费用状态)走插槽保留色函数 ——
  roCol(1271, 'code', 1, '费用编号', 180, 'center', 'text', FEE_LIST),
  roCol(1272, 'biddingName', 2, '关联项目', null, 'center', 'text', FEE_LIST, 200),
  roCol(1273, 'feeType', 3, '费用类型', 120, 'center', 'text', FEE_LIST),
  roCol(1274, 'amount', 4, '费用金额(元)', 130, 'center', 'amount', FEE_LIST),
  roCol(1275, 'currentDueDate', 5, '当前到期日', 120, 'center', 'text', FEE_LIST),
  roCol(1276, 'status', 6, '费用状态', 100, 'center', 'text', FEE_LIST),
  roCol(1277, 'applicant', 7, '申请人', 110, 'center', 'text', FEE_LIST),
  roCol(1278, 'createTime', 8, '创建时间', 170, 'center', 'text', FEE_LIST),
  roCol(1279, 'updateTime', 9, '更新时间', 170, 'center', 'text', FEE_LIST),
  // —— 投标费用页-用印表 6 列：status(审批状态)走插槽保留色函数 ——
  roCol(1280, 'biddingName', 1, '关联项目', null, 'center', 'text', SEAL_LIST, 200),
  roCol(1281, 'sealType', 2, '用印类型', 110, 'center', 'text', SEAL_LIST),
  roCol(1282, 'copies', 3, '用印份数', 80, 'center', 'text', SEAL_LIST),
  roCol(1283, 'reason', 4, '用印事由', null, 'center', 'text', SEAL_LIST, 220),
  roCol(1284, 'status', 5, '审批状态', 110, 'center', 'text', SEAL_LIST),
  roCol(1285, 'applyTime', 6, '申请时间', 170, 'center', 'text', SEAL_LIST),
  // —— 商机分配 15 列（多选列走引擎selection不占列）：name链接/地域派生/budget(0→-)/source/leadLevel/businessTypes/nextFollowTime走插槽，stage/assignStatus走tagMaps ——
  roCol(1286, 'code', 1, '商机编号', 180, 'center', 'text', OPP_PENDING_LIST),
  roCol(1287, 'name', 2, '商机名称', null, 'center', 'text', OPP_PENDING_LIST, 200),
  roCol(1288, 'customerName', 3, '客户单位', null, 'center', 'text', OPP_PENDING_LIST, 160),
  // 地域列无真实标量 prop，dictCode=regionsText 供插槽 formatRegionsText 渲染
  roCol(1289, 'regionsText', 4, '地域', null, 'center', 'text', OPP_PENDING_LIST, 160),
  // 商机状态：stage 经 stageTagMap 渲染带色标签（与商机列表同源）
  roCol(1732, 'stage', 5, '商机状态', 100, 'center', 'tag', OPP_PENDING_LIST),
  // 商机来源：source 经 sourceMap 映射文案，走插槽
  roCol(1733, 'source', 6, '商机来源', 120, 'center', 'text', OPP_PENDING_LIST),
  // 线索等级：leadLevel 有值命中映射渲染带色标签否则占位「-」，走插槽
  roCol(1734, 'leadLevel', 7, '线索等级', 90, 'center', 'tag', OPP_PENDING_LIST),
  // 项目类型：businessTypes 多值枚举拼接文案，走插槽
  roCol(1735, 'businessTypes', 8, '项目类型', 150, 'center', 'text', OPP_PENDING_LIST),
  roCol(1290, 'budget', 9, '商机金额(万元)', 140, 'center', 'amount', OPP_PENDING_LIST),
  roCol(1291, 'creatorName', 10, '创建人', 110, 'center', 'text', OPP_PENDING_LIST),
  // 负责人：待分配为空显示引擎'-'，已分配显示姓名
  roCol(1724, 'ownerName', 11, '负责人', 110, 'center', 'text', OPP_PENDING_LIST),
  // 下次跟进：nextFollowTime 逾期红色高亮，走插槽
  roCol(1736, 'nextFollowTime', 12, '下次跟进', 160, 'center', 'text', OPP_PENDING_LIST),
  // 分配状态：assignStatus 经 assignStatusMap 渲染带色标签
  roCol(1725, 'assignStatus', 13, '分配状态', 100, 'center', 'tag', OPP_PENDING_LIST),
  roCol(1292, 'createTime', 14, '创建时间', 160, 'center', 'text', OPP_PENDING_LIST),
  roCol(1293, 'updateTime', 15, '更新时间', 160, 'center', 'text', OPP_PENDING_LIST),
  // —— 商机公海 7 列：name链接/source映射/budget(0→-)走插槽；createTime列头=创建时间（与详情/其余商机列表同名，消除「进入公海时间」异名） ——
  roCol(1294, 'code', 1, '商机编号', 180, 'center', 'text', OPP_SEA_LIST),
  roCol(1295, 'name', 2, '商机名称', null, 'center', 'text', OPP_SEA_LIST, 220),
  roCol(1296, 'customerName', 3, '客户名称', null, 'center', 'text', OPP_SEA_LIST, 180),
  roCol(1297, 'source', 4, '商机来源', 120, 'center', 'text', OPP_SEA_LIST),
  roCol(1298, 'budget', 5, '商机金额(万元)', 140, 'center', 'amount', OPP_SEA_LIST),
  roCol(1299, 'createTime', 6, '创建时间', 160, 'center', 'text', OPP_SEA_LIST),
  roCol(1300, 'updateTime', 7, '更新时间', 160, 'center', 'text', OPP_SEA_LIST),
  // —— 认领冲突处理 5 列：opportunities(数组→名称拼接)派生列走插槽，其余纯列走引擎 ——
  roCol(1301, 'code', 1, '冲突编号', 180, 'center', 'text', OPP_CONFLICT_LIST),
  roCol(1302, 'primaryOpportunityName', 2, '主商机', null, 'center', 'text', OPP_CONFLICT_LIST, 220),
  roCol(1303, 'opportunities', 3, '涉及商机', null, 'center', 'text', OPP_CONFLICT_LIST, 240),
  roCol(1304, 'claimants', 4, '涉及负责人', null, 'center', 'text', OPP_CONFLICT_LIST, 160),
  roCol(1305, 'conflictTime', 5, '冲突时间', 180, 'center', 'text', OPP_CONFLICT_LIST),
  // —— 线索分配 14 列：字段与「线索列表」编排全量对齐（汇入客户单位/关联来源/有效性/转化状态），额外保留分配页特有的分配状态列 ——
  // customerName链接/regionPath地区派生/sourceRef关联跳转/converted转化状态走插槽；validStatus/assignStatus走tagMaps；customerUnitName/creatorName/updateTime空值走引擎'-'
  roCol(1306, 'code', 1, '线索编号', 180, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1307, 'customerName', 2, '客户名称', null, 'center', 'text', CLUE_PENDING_LIST, 180),
  // 客户单位：直接取 row.customerUnitName（关联客户档案名），未关联为空→引擎渲染 '-'（与线索列表 customerUnitName 列同口径）
  roCol(1728, 'customerUnitName', 3, '客户单位', null, 'center', 'text', CLUE_PENDING_LIST, 180),
  roCol(1308, 'regionPath', 4, '地区', null, 'center', 'text', CLUE_PENDING_LIST, 140),
  roCol(1309, 'detail', 5, '线索详情', null, 'center', 'text', CLUE_PENDING_LIST, 240),
  roCol(1310, 'source', 6, '线索来源', null, 'center', 'text', CLUE_PENDING_LIST, 180),
  // 关联来源列无真实 prop，dictCode=sourceRef 供插槽渲染：合同到期→合同链接，投标未中标→项目链接，可点击跳转
  roCol(1729, 'sourceRef', 7, '关联合同/项目', null, 'center', 'text', CLUE_PENDING_LIST, 200),
  // 有效性状态：validStatus 走 tagMaps(clueValidStatusMap)，展示有效/无效
  roCol(1730, 'validStatus', 8, '有效性', 100, 'center', 'tag', CLUE_PENDING_LIST),
  // 负责人：待分配为空显示引擎'-'，已分配显示姓名
  roCol(1726, 'ownerName', 9, '负责人', 110, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1311, 'creatorName', 10, '创建人', 110, 'center', 'text', CLUE_PENDING_LIST),
  // 分配状态：assignStatus 经 clueAssignStatusMap 渲染带色标签（线索分配页特有列）
  roCol(1727, 'assignStatus', 11, '分配状态', 100, 'center', 'tag', CLUE_PENDING_LIST),
  roCol(1312, 'createTime', 12, '创建时间', 160, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1313, 'updateTime', 13, '更新时间', 160, 'center', 'text', CLUE_PENDING_LIST),
  // 转化状态列无真实 prop，dictCode=converted 供插槽渲染「已转商机」tag / '-'
  roCol(1731, 'converted', 14, '转化状态', 100, 'center', 'text', CLUE_PENDING_LIST),
  // —— 线索公海 7 列：customerName链接/regionPath地区派生走插槽；createTime列头=创建时间（与详情/其余线索列表同名，消除「进入公海时间」异名），updateTime空值走引擎'-' ——
  roCol(1314, 'code', 1, '线索编号', 180, 'center', 'text', CLUE_SEA_LIST),
  roCol(1315, 'customerName', 2, '客户名称', null, 'center', 'text', CLUE_SEA_LIST, 180),
  roCol(1316, 'regionPath', 3, '地区', null, 'center', 'text', CLUE_SEA_LIST, 140),
  roCol(1317, 'detail', 4, '线索详情', null, 'center', 'text', CLUE_SEA_LIST, 240),
  roCol(1318, 'source', 5, '线索来源', null, 'center', 'text', CLUE_SEA_LIST, 180),
  roCol(1319, 'createTime', 6, '创建时间', 160, 'center', 'text', CLUE_SEA_LIST),
  roCol(1320, 'updateTime', 7, '更新时间', 160, 'center', 'text', CLUE_SEA_LIST),
  // —— 爬虫线索审核 8 列：customerName链接/regionPath派生走插槽，auditStatus走tagMaps；
  // customerName列头=客户名称、source列头=线索来源、createTime列头=创建时间（与详情/其余线索列表同名，消除客户单位/来源平台/抓取时间异名），updateTime空值走引擎'-' ——
  roCol(1321, 'code', 1, '线索编号', 180, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1322, 'customerName', 2, '客户名称', null, 'center', 'text', CLUE_AUDIT_LIST, 180),
  roCol(1323, 'regionPath', 3, '地区', null, 'center', 'text', CLUE_AUDIT_LIST, 140),
  roCol(1324, 'detail', 4, '线索详情', null, 'center', 'text', CLUE_AUDIT_LIST, 240),
  roCol(1325, 'source', 5, '线索来源', null, 'center', 'text', CLUE_AUDIT_LIST, 180),
  roCol(1326, 'createTime', 6, '创建时间', 160, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1327, 'updateTime', 7, '更新时间', 160, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1328, 'auditStatus', 8, '审核状态', 100, 'center', 'tag', CLUE_AUDIT_LIST),
  // —— 合同归档记录 8 列：status条件表达式tag走插槽，archiveNo空值走引擎'-' ——
  roCol(1338, 'contractCode', 1, '合同编号', 180, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1339, 'contractName', 3, '合同名称', null, 'center', 'text', CONTRACT_ARCHIVE_LIST, 200),
  roCol(1340, 'customerName', 4, '客户名称', null, 'center', 'text', CONTRACT_ARCHIVE_LIST, 160),
  roCol(1341, 'archivist', 5, '档案管理员', 120, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1342, 'paperCount', 6, '纸质份数', 90, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1343, 'archiveNo', 7, '档案编号', 180, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1344, 'status', 8, '归档状态', 100, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  // —— 无合同报备审批 21 列：images/attachments计数派生列走插槽，status条件tag走插槽；报备单 10 字段列在预计签约后展示 ——
  roCol(1345, 'code', 1, '申请编号', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1346, 'applyContent', 2, '申请内容', null, 'center', 'text', CONTRACT_BLANK_LIST, 240),
  roCol(1347, 'applyItem', 3, '申请事项', 130, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1349, 'expectedSignDate', 4, '合同预计签订时间', 130, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1714, 'unsignedReason', 5, '未签合同原因', null, 'center', 'text', CONTRACT_BLANK_LIST, 220),
  roCol(1715, 'businessContent', 6, '业务内容', null, 'center', 'text', CONTRACT_BLANK_LIST, 200),
  roCol(1716, 'ourSignSubject', 7, '我方签约主体', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1717, 'partnerSignSubject', 8, '贵司签约主体', 160, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1718, 'invoiceContent', 9, '开票内容', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1719, 'invoiceTaxRate', 10, '开票税率', 90, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1720, 'taxMgmtFeeStandard', 11, '税金及管理费标准', 150, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1721, 'settleMode', 12, '合作的结算模式', 140, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1722, 'needAdvance', 13, '是否垫资', 90, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1723, 'advanceRemark', 14, '垫资备注', null, 'center', 'text', CONTRACT_BLANK_LIST, 160),
  roCol(1348, 'detail', 15, '详细说明', null, 'center', 'text', CONTRACT_BLANK_LIST, 200),
  roCol(1350, 'images', 16, '图片', 80, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1351, 'attachments', 17, '附件', 80, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1352, 'approver', 18, '审批人', 110, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1353, 'applicant', 19, '申请人', 110, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1354, 'applyTime', 20, '申请时间', 160, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1355, 'status', 21, '审批状态', 110, 'center', 'text', CONTRACT_BLANK_LIST),
  // —— 招投标立项分配 8 列：budget走text(原?? '-'无千分位)；biddingAssignStatus默认值+条件tag走插槽；updateTime列头=转化时间 ——
  roCol(1356, 'id', 1, '商机ID', 90, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1357, 'name', 2, '商机名称', null, 'center', 'text', BIDDING_ASSIGN_LIST, 220),
  roCol(1358, 'customerName', 3, '客户名称', null, 'center', 'text', BIDDING_ASSIGN_LIST, 180),
  roCol(1359, 'budget', 4, '项目预算(万元)', 130, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1360, 'ownerName', 5, '招投标负责人', 120, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1361, 'biddingAssigneeName', 6, '立项负责人', 120, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1362, 'biddingAssignStatus', 7, '分配状态', 100, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1737, 'biddingName', 8, '立项名称', null, 'center', 'text', BIDDING_ASSIGN_LIST, 200),
  roCol(1363, 'updateTime', 9, '转化时间', 160, 'center', 'text', BIDDING_ASSIGN_LIST),
  // —— 合同全景「关联合同清单」子表(related_contract_column,size=small)：amount两位小数无千分位/status字符串tag走插槽 ——
  // 列宽 170 而非主列表的 180：本子表 size=small 字号更小，与客户详情各 Tab 的编号列同档
  roCol(1385, 'code', 1, '合同编号', 170, 'center', 'text', PANORAMA_RELATED_LIST),
  roCol(1386, 'name', 2, '合同名称', null, 'center', 'text', PANORAMA_RELATED_LIST, 220),
  roCol(1387, 'contractRelation', 3, '关联关系', 100, 'center', 'text', PANORAMA_RELATED_LIST),
  roCol(1388, 'amount', 4, '合同金额(万元)', 140, 'center', 'text', PANORAMA_RELATED_LIST),
  roCol(1389, 'status', 5, '状态', 90, 'center', 'text', PANORAMA_RELATED_LIST),
  // —— 合同全景「开票明细」子表(invoice_column,size=small)：invoiceNo/amount/invoiceDate/taxRate/status均走插槽 ——
  roCol(1390, 'invoiceNo', 1, '发票号码', null, 'center', 'text', PANORAMA_INVOICE_LIST, 150),
  roCol(1391, 'amount', 2, '开票金额(万元)', 140, 'center', 'text', PANORAMA_INVOICE_LIST),
  roCol(1392, 'invoiceDate', 3, '开票日期', 120, 'center', 'text', PANORAMA_INVOICE_LIST),
  roCol(1393, 'taxRate', 4, '税率', 80, 'center', 'text', PANORAMA_INVOICE_LIST),
  roCol(1394, 'status', 5, '状态', 90, 'center', 'text', PANORAMA_INVOICE_LIST),
  // —— 合同详情「回款情况」Tab子表(payment_column,size=small)：均纯列,remark空值走引擎'-' ——
  roCol(1395, 'actualAmount', 1, '回款金额(万元)', 140, 'center', 'text', CONTRACT_DETAIL_PAYMENT),
  roCol(1396, 'actualDate', 2, '回款日期', 140, 'center', 'text', CONTRACT_DETAIL_PAYMENT),
  roCol(1397, 'remark', 3, '备注', null, 'center', 'text', CONTRACT_DETAIL_PAYMENT, 180),
  // —— 合同详情「发票记录」Tab子表(invoice_column,size=small)：amount原纯列无千分位走text;taxRate/status走插槽 ——
  roCol(1398, 'invoiceNo', 1, '发票号码', 150, 'center', 'text', CONTRACT_DETAIL_INVOICE),
  roCol(1399, 'amount', 2, '开票金额(万元)', 130, 'center', 'text', CONTRACT_DETAIL_INVOICE),
  roCol(1400, 'invoiceDate', 3, '开票日期', 120, 'center', 'text', CONTRACT_DETAIL_INVOICE),
  roCol(1401, 'taxRate', 4, '税率', 80, 'center', 'text', CONTRACT_DETAIL_INVOICE),
  roCol(1402, 'status', 5, '状态', 100, 'center', 'text', CONTRACT_DETAIL_INVOICE),
  roCol(1403, 'remark', 6, '备注', null, 'center', 'text', CONTRACT_DETAIL_INVOICE, 140),
  // —— 合同详情「续签/顺延」Tab子表(renewal_column,size=small)：renewType/status条件tag走插槽;newName空值走引擎'-' ——
  roCol(1404, 'renewType', 1, '延期方式', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1405, 'newName', 2, '续签合同名称', null, 'center', 'text', CONTRACT_DETAIL_RENEWAL, 180),
  roCol(1406, 'newExpiryDate', 3, '新到期日期', 120, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1407, 'status', 4, '状态', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1408, 'applicant', 5, '申请人', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1409, 'applyTime', 6, '申请时间', 160, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  // —— 招投标详情「竞对信息」Tab子表(competitor_column,size=small)：quote/score/rank数字?? '-'走引擎text;isWin派生标签走插槽 ——
  roCol(1410, 'company', 1, '投标公司', null, 'center', 'text', BIDDING_DETAIL_COMPETITOR, 160),
  roCol(1411, 'quote', 2, '报价(万元)', 110, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1412, 'score', 3, '得分', 80, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1413, 'rank', 4, '排名', 70, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1414, 'isWin', 5, '是否中标', 90, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1415, 'remark', 6, '备注', null, 'center', 'text', BIDDING_DETAIL_COMPETITOR, 140),
  // —— 招投标详情「投标费用」Tab子表(fee_column,size=small)：amount有千分位走amount;status条件tag走插槽 ——
  roCol(1416, 'feeType', 1, '费用类型', 120, 'center', 'text', BIDDING_DETAIL_FEE),
  roCol(1417, 'amount', 2, '费用金额(元)', 130, 'center', 'amount', BIDDING_DETAIL_FEE),
  roCol(1418, 'currentDueDate', 3, '当前到期日', 120, 'center', 'text', BIDDING_DETAIL_FEE),
  roCol(1419, 'status', 4, '费用状态', 100, 'center', 'text', BIDDING_DETAIL_FEE),
  roCol(1420, 'applicant', 5, '申请人', null, 'center', 'text', BIDDING_DETAIL_FEE, 110),
  // —— 客户详情/关键人交付项目弹窗(delivery_project_column)：size=small有stripe；amount有千分位,合同名/状态/日期范围/进度走插槽 ——
  roCol(1421, 'name', 1, '项目名称', null, 'center', 'text', DELIVERY_PROJECT_LIST, 200),
  roCol(1422, 'contractName', 2, '所属合同', null, 'center', 'text', DELIVERY_PROJECT_LIST, 200),
  roCol(1423, 'deliveryCategory', 3, '交付类别', 120, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1424, 'amount', 4, '合同金额(万元)', 140, 'center', 'amount', DELIVERY_PROJECT_LIST),
  roCol(1425, 'managerName', 5, '交付负责人', 100, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1426, 'status', 6, '项目状态', 90, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1427, 'dateRange', 7, '起止时间', 180, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1428, 'progress', 8, '进度', 140, 'center', 'text', DELIVERY_PROJECT_LIST),
  // —— 投标费用/延期记录弹窗(extension_column)：size=small无stripe；status条件tag走插槽 ——
  roCol(1429, 'newDueDate', 1, '申请延期后到期日', 150, 'center', 'text', EXTENSION_LIST),
  roCol(1430, 'reason', 2, '延期原因', null, 'center', 'text', EXTENSION_LIST, 180),
  roCol(1431, 'status', 3, '状态', 90, 'center', 'text', EXTENSION_LIST),
  roCol(1432, 'applyTime', 4, '申请时间', 160, 'center', 'text', EXTENSION_LIST),
  // —— 商机冲突裁决弹窗(resolve_opportunity_column)：size=small无stripe；ownerName兜底走引擎,处理列派生标签走插槽 ——
  roCol(1433, 'opportunityName', 1, '商机名称', null, 'center', 'text', RESOLVE_CONFLICT_LIST, 200),
  roCol(1434, 'ownerName', 2, '当前负责人', 120, 'center', 'text', RESOLVE_CONFLICT_LIST),
  roCol(1435, 'handle', 3, '处理', 90, 'center', 'text', RESOLVE_CONFLICT_LIST),
  // —— 拜访详情弹窗/TO DO清单(todo_column)：size=small无stripe；index序号列,status/feedback虚拟列走插槽,操作走#actions ——
  // id 改用空闲 1741：原 1436 与合同列表 signSubjectName 撞车（历史遗留），编排 id 须全局唯一
  roCol(1741, 'rowIndex', 1, '序号', 55, 'center', 'index', VISIT_TODO_LIST),
  roCol(1437, 'content', 2, 'TODO清单', null, 'center', 'text', VISIT_TODO_LIST, 180),
  roCol(1438, 'assignee', 3, '负责人', 90, 'center', 'text', VISIT_TODO_LIST),
  roCol(1439, 'dueDate', 4, '截止日期', 110, 'center', 'text', VISIT_TODO_LIST),
  roCol(1440, 'status', 5, '状态', 90, 'center', 'text', VISIT_TODO_LIST),
  roCol(1441, 'feedback', 6, '反馈结果', null, 'center', 'text', VISIT_TODO_LIST, 180),
  // id 改用空闲的 1739/1740：原 1545/1546 与证照详情 cldField(1545/1546) 撞车，编排 id 须全局唯一（撞车会致字典管理页误改字段）
  roCol(1739, 'createTime', 7, '创建时间', 150, 'center', 'text', VISIT_TODO_LIST),
  roCol(1740, 'updateTime', 8, '更新时间', 150, 'center', 'text', VISIT_TODO_LIST),
  // —— 客户详情抽屉拜访展开行/TO DO清单(visit_todo_column)：size=small无stripe无操作列；index序号,status/feedback虚拟列走插槽 ——
  roCol(1442, 'rowIndex', 1, '序号', 55, 'center', 'index', CUSTOMER_VISIT_TODO_LIST),
  roCol(1443, 'content', 2, 'TODO清单', null, 'center', 'text', CUSTOMER_VISIT_TODO_LIST, 160),
  roCol(1444, 'assignee', 3, '负责人', 90, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1445, 'dueDate', 4, '截止日期', 110, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1446, 'status', 5, '状态', 80, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1447, 'feedback', 6, '反馈结果', null, 'center', 'text', CUSTOMER_VISIT_TODO_LIST, 200),
  // —— 标书材料库/材料管理主表(material_list_column)：默认尺寸有stripe；categoryName/description兜底,操作走#actions ——
  roCol(1448, 'code', 1, '材料编号', 180, 'center', 'text', MATERIAL_LIST),
  roCol(1449, 'name', 2, '材料名称', null, 'center', 'text', MATERIAL_LIST, 200),
  roCol(1450, 'categoryName', 3, '所属分类', 120, 'center', 'text', MATERIAL_LIST),
  roCol(1451, 'fileFormat', 4, '文件格式', 100, 'center', 'text', MATERIAL_LIST),
  roCol(1452, 'fileSize', 5, '文件大小(KB)', 130, 'center', 'text', MATERIAL_LIST),
  roCol(1453, 'description', 6, '材料说明', null, 'center', 'text', MATERIAL_LIST, 160),
  roCol(1454, 'uploader', 7, '上传人', 110, 'center', 'text', MATERIAL_LIST),
  roCol(1455, 'uploadTime', 8, '上传时间', 160, 'center', 'text', MATERIAL_LIST),
  // —— 标书材料库/上传审核表(material_audit_column)：默认尺寸有stripe；auditStatus条件色/auditRemark兜底走插槽,操作走#actions ——
  roCol(1456, 'name', 1, '材料名称', null, 'center', 'text', MATERIAL_AUDIT_LIST, 180),
  roCol(1457, 'categoryName', 2, '所属分类', 110, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1458, 'fileFormat', 3, '格式', 80, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1459, 'uploader', 4, '上传人', 100, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1460, 'uploadTime', 5, '上传时间', 160, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1461, 'auditStatus', 6, '审核状态', 100, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1462, 'auditRemark', 7, '驳回理由', null, 'center', 'text', MATERIAL_AUDIT_LIST, 140),
  // —— 标书材料库/借阅申请表(borrow_audit_column)：默认尺寸有stripe；使用时间虚拟列/status条件色/approveRemark兜底走插槽,操作走#actions ——
  roCol(1463, 'materialName', 1, '借阅材料', null, 'center', 'text', BORROW_AUDIT_LIST, 180),
  roCol(1464, 'applicant', 2, '申请人', 100, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1465, 'purpose', 3, '借阅用途', null, 'center', 'text', BORROW_AUDIT_LIST, 160),
  roCol(1466, 'useDate', 4, '使用时间', 200, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1467, 'applyTime', 5, '申请时间', 160, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1468, 'status', 6, '状态', 90, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1469, 'approveRemark', 7, '驳回理由', null, 'center', 'text', BORROW_AUDIT_LIST, 120),
  // —— 标书材料库/回收站表(recycle_bin_column)：默认尺寸有stripe；categoryName兜底走插槽,操作走#actions ——
  roCol(1470, 'name', 1, '材料名称', null, 'center', 'text', RECYCLE_BIN_LIST, 180),
  roCol(1471, 'categoryName', 2, '所属分类', 110, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1472, 'fileFormat', 3, '格式', 80, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1473, 'uploader', 4, '上传人', 100, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1474, 'deleteTime', 5, '删除时间', 160, 'center', 'text', RECYCLE_BIN_LIST),
  // —— 企业资信库/投标主体列表(basic_list_column)：默认尺寸有stripe含多选;createTime兜底走插槽,操作走#actions ——
  roCol(1475, 'code', 1, '信用档案编号', 180, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1476, 'companyName', 2, '公司名称', null, 'center', 'text', CREDIT_BASIC_LIST, 220),
  roCol(1477, 'creditCode', 3, '统一社会信用代码', 190, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1478, 'legalPerson', 4, '法定代表人', 110, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1479, 'registerCapital', 5, '注册资本', 110, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1480, 'financeLeader', 6, '财务负责人', 110, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1481, 'createTime', 7, '创建时间', 160, 'center', 'text', CREDIT_BASIC_LIST),
  roCol(1482, 'updateTime', 8, '更新时间', 160, 'center', 'text', CREDIT_BASIC_LIST),
  // —— 企业资信库/证照列表(license_list_column)：默认尺寸有stripe含多选;licenseStatus条件色/create-updateTime兜底走插槽,操作走#actions ——
  roCol(1483, 'licenseName', 1, '证照名称', null, 'center', 'text', CREDIT_LICENSE_LIST, 180),
  roCol(1484, 'licenseType', 2, '证照类型', 120, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1485, 'licenseNo', 3, '证照编号', null, 'center', 'text', CREDIT_LICENSE_LIST, 150),
  roCol(1486, 'subjectName', 4, '归属主体', null, 'center', 'text', CREDIT_LICENSE_LIST, 180),
  roCol(1487, 'validEnd', 5, '有效期截止', 120, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1488, 'licenseStatus', 6, '状态', 100, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1489, 'createTime', 7, '创建时间', 160, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1490, 'updateTime', 8, '更新时间', 160, 'center', 'text', CREDIT_LICENSE_LIST),
  // —— 招投标详情/开标复盘Tab「开标质疑」子表(challenge_column,size=small无stripe)：replyDeadline空值走引擎兜底,status条件色走插槽,操作走#actions ——
  roCol(1491, 'content', 1, '质疑内容', null, 'center', 'text', BIDDING_CHALLENGE_LIST, 220),
  roCol(1492, 'submitTime', 2, '提交时间', 160, 'center', 'text', BIDDING_CHALLENGE_LIST),
  roCol(1493, 'replyDeadline', 3, '回复截止', 160, 'center', 'text', BIDDING_CHALLENGE_LIST),
  roCol(1494, 'status', 4, '审核状态', 90, 'center', 'text', BIDDING_CHALLENGE_LIST),
  // —— 招投标详情/开标复盘Tab「改进措施」子表(improvement_column,size=small无stripe)：首列行序号走引擎index,status条件色走插槽 ——
  roCol(1495, 'rowIndex', 1, '序号', 60, 'center', 'index', BIDDING_IMPROVEMENT_LIST),
  roCol(1496, 'action', 2, '改进措施', null, 'center', 'text', BIDDING_IMPROVEMENT_LIST, 200),
  roCol(1497, 'owner', 3, '责任人', 110, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  roCol(1498, 'deadline', 4, '计划完成', 110, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  roCol(1499, 'status', 5, '完成状态', 100, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  // —— 商机详情/成本测算Tab「版本历史」子表(cost_estimation_column,size=small)：version派生V{n}/fileSize的formatSize走插槽,操作走#actions ——
  roCol(1500, 'version', 1, '版本', 70, 'center', 'text', OPPORTUNITY_COST_LIST),
  roCol(1501, 'fileName', 2, '文件名', null, 'center', 'text', OPPORTUNITY_COST_LIST, 200),
  roCol(1502, 'fileSize', 3, '大小', 90, 'center', 'text', OPPORTUNITY_COST_LIST),
  roCol(1503, 'uploader', 4, '上传人', 100, 'center', 'text', OPPORTUNITY_COST_LIST),
  roCol(1504, 'uploadTime', 5, '上传时间', 160, 'center', 'text', OPPORTUNITY_COST_LIST),
  // —— 招投标详情/招标文件Tab「文件列表」子表(document_column,size=small)：ocrConfidence派生百分比走插槽,操作走#actions ——
  roCol(1514, 'docType', 1, '文件类型', 110, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(1515, 'fileName', 2, '文件名', null, 'center', 'text', BIDDING_DOCUMENT_LIST, 200),
  roCol(1516, 'ocrConfidence', 3, 'OCR置信度', 110, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(1517, 'uploadTime', 4, '上传时间', 160, 'center', 'text', BIDDING_DOCUMENT_LIST),
  // —— 招投标详情/标书Tab卡片内「章节」子表(bid_doc_section_column,size=small)：首列行序号走引擎index,余纯文本 ——
  roCol(1518, 'rowIndex', 1, '序号', 60, 'center', 'index', BIDDING_DOC_SECTION_LIST),
  roCol(1519, 'name', 2, '章节', null, 'center', 'text', BIDDING_DOC_SECTION_LIST, 160),
  roCol(1520, 'owner', 3, '负责人', 110, 'center', 'text', BIDDING_DOC_SECTION_LIST),
  roCol(1521, 'status', 4, '状态', 100, 'center', 'text', BIDDING_DOC_SECTION_LIST),
  // —— 系统配置/合同主体信息(subject_basic)：表单字段，两列布局，备注整行；同源驱动表单/导入/导出 ——
  csField(1364, 'subjectName', 1, 1, 12),
  csField(1365, 'registerPlace', 2, 1, 12),
  csField(1366, 'dataCode', 3, 0, 12),
  csField(1367, 'status', 4, 1, 12),
  csField(1368, 'orderNum', 5, 0, 12),
  csField(1369, 'financeCode', 6, 0, 12),
  csField(1370, 'extAttr', 7, 0, 12),
  csField(1371, 'remark', 8, 0, 24),
  // —— 系统配置/合同主体列表(subject_list)：真实列表列(零偏差)，status 走 tagMaps ——
  // 列宽 215 而非其余实体的 180：主体主键来自外部系统（7 位 501xxxx），编号展开到 19 字符，
  // 按 180/16 字符的密度折算需 ~213px，取 215 留余量，避免贴边截断
  roCol(1372, 'code', 1, '主体编号', 215, 'center', 'text', SUBJECT_LIST),
  roCol(1373, 'subjectName', 2, '合同主体', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1374, 'registerPlace', 3, '注册地', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1375, 'dataCode', 4, '数据项代码', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1376, 'status', 5, '启用状态', 100, 'center', 'tag', SUBJECT_LIST),
  roCol(1377, 'orderNum', 6, '排序标识', 90, 'center', 'text', SUBJECT_LIST),
  roCol(1378, 'financeCode', 7, '财务编码', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1379, 'remark', 8, '备注', null, 'center', 'text', SUBJECT_LIST, 180),
  roCol(1380, 'extAttr', 9, '扩展属性', 100, 'center', 'text', SUBJECT_LIST),
  roCol(1381, 'creatorName', 10, '创建人', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1382, 'createTime', 11, '创建时间', 160, 'center', 'text', SUBJECT_LIST),
  roCol(1383, 'updaterName', 12, '修改人', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1384, 'updateTime', 13, '修改时间', 160, 'center', 'text', SUBJECT_LIST),
  // —— 企业资信库/投标主体详情字段（配置驱动详情，title/colSpan 对齐原 handleDetail 硬编码，零偏差）——
  cbdField(1522, 'companyName', 1, '公司名称', 24),
  cbdField(1523, 'creditCode', 2, '统一社会信用代码', 12),
  cbdField(1524, 'legalPerson', 3, '法定代表人', 12),
  cbdField(1525, 'registerCapital', 4, '注册资本', 12),
  cbdField(1526, 'paidCapital', 5, '实缴资本', 12),
  cbdField(1527, 'financeLeader', 6, '财务负责人', 12),
  cbdField(1528, 'director', 7, '董事', 12),
  cbdField(1529, 'supervisor', 8, '监事', 24),
  cbdField(1530, 'registerAddress', 9, '注册地址', 24),
  cbdField(1531, 'officeAddress', 10, '办公地址', 24),
  cbdField(1532, 'businessScope', 11, '经营范围', 24),
  // 系统字段成组置尾：信用档案编号/创建时间/更新时间，与列表列(basic_list_column)保持字段一致
  cbdField(1743, 'code', 12, '信用档案编号', 12),
  cbdField(1744, 'createTime', 13, '创建时间', 12),
  cbdField(1533, 'updateTime', 14, '更新时间', 12),
  // —— 企业资信库/投标主体详情·分支机构子表列（原 ElTableColumn 无宽度/无对齐=自适应均分+左对齐，零偏差照抄）——
  roCol(1534, 'companyName', 1, '公司名称', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1535, 'registerAddress', 2, '注册地址', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1536, 'leader', 3, '负责人', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1537, 'establishDate', 4, '成立时间', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1538, 'province', 5, '所属省份', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  // —— 企业资信库/投标主体详情·财务信息子表列（同上，金额原表无千分位走 text）——
  roCol(1539, 'year', 1, '年度', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1540, 'totalAssets', 2, '资产总额', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1541, 'totalLiabilities', 3, '负债总额', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1542, 'revenue', 4, '营业收入', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1543, 'netProfit', 5, '净利润', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  // —— 企业资信库/分支机构录入表单（公司名称、所属省份必填，对齐原 BranchSubDialog 校验）——
  cbfField(1615, 'companyName', 1, 1, 24),
  cbfField(1616, 'registerAddress', 2, 0, 24),
  cbfField(1617, 'leader', 3, 0, 24),
  cbfField(1618, 'establishDate', 4, 0, 24),
  cbfField(1619, 'province', 5, 1, 24),
  // —— 企业资信库/财务信息录入表单（年度必填；比率派生只读不入编排；审计报告/完税证明走插槽）——
  cffField(1620, 'year', 1, 1, 12),
  cffField(1621, 'totalAssets', 2, 0, 12),
  cffField(1622, 'currentAssets', 3, 0, 12),
  cffField(1623, 'nonCurrentAssets', 4, 0, 12),
  cffField(1624, 'totalLiabilities', 5, 0, 12),
  cffField(1625, 'currentLiabilities', 6, 0, 12),
  cffField(1626, 'nonCurrentLiabilities', 7, 0, 12),
  cffField(1627, 'revenue', 8, 0, 12),
  cffField(1628, 'totalProfit', 9, 0, 12),
  cffField(1629, 'netProfit', 10, 0, 12),
  cffField(1630, 'operatingCashFlow', 11, 0, 12),
  cffField(1631, 'auditReportFile', 12, 0, 12),
  cffField(1632, 'taxCertFile', 13, 0, 12),
  // —— 客户详情/关键人录入表单（姓名、所在部门、职务层级、联系电话、状态必填，对齐原 KeyPersonTab 弹窗）——
  kpField(1633, 'name', 1, 1, 12),
  kpField(1634, 'category', 2, 0, 12),
  kpField(1635, 'department', 3, 1, 12),
  kpField(1636, 'title', 4, 1, 12),
  kpField(1637, 'phone', 5, 1, 12),
  kpField(1638, 'attitude', 6, 0, 12),
  kpField(1639, 'personality', 7, 0, 12),
  kpField(1640, 'birthday', 8, 0, 12),
  kpField(1641, 'status', 9, 1, 12),
  kpField(1642, 'hobby', 10, 0, 24),
  // —— 拜访记录/待办反馈填写表单（反馈结果必填，附件走插槽）——
  tfField(1643, 'feedback', 1, 1, 24),
  tfField(1644, 'feedbackAttachments', 2, 0, 24),
  // —— 企业资信库/证照详情字段（配置驱动详情，title/colSpan 对齐原 handleDetail 硬编码，状态走 text 纯文本）——
  // id 改用空闲 1742：原 1544 与线索列表 sourceRef 撞车（历史遗留），编排 id 须全局唯一
  cldField(1742, 'licenseName', 1, '证照名称', 24),
  cldField(1545, 'licenseType', 2, '证照类型', 12),
  cldField(1546, 'licenseNo', 3, '证照编号', 12),
  cldField(1547, 'issuer', 4, '发证机关', 24),
  cldField(1548, 'subjectName', 5, '归属主体', 24),
  cldField(1549, 'issueDate', 6, '发证日期', 12),
  cldField(1550, 'validStart', 7, '有效期起始', 12),
  cldField(1551, 'validEnd', 8, '有效期截止', 12),
  cldField(1552, 'licenseStatus', 9, '状态', 12),
  cldField(1553, 'uploader', 10, '上传人', 12),
  // createTime/updateTime 统一为全系统标准「创建时间/更新时间」，与证照列表列及其余模块同名（原「上传时间/最后更新时间」异名已消除）
  cldField(1554, 'createTime', 11, '创建时间', 12),
  cldField(1555, 'updater', 12, '最后更新人', 12),
  cldField(1556, 'updateTime', 13, '更新时间', 12),

  // 标书材料库/材料详情字段（顺序与列宽照 MaterialListPanel.renderDetail 原样）
  // categoryName、fileSize 为派生字段，页面通过 #detail 插槽渲染
  mdField(1557, 'name', 1, '材料名称', 24),
  mdField(1558, 'categoryName', 2, '所属分类', 12),
  mdField(1559, 'fileFormat', 3, '文件格式', 12),
  mdField(1560, 'fileSize', 4, '文件大小(KB)', 12),
  mdField(1561, 'uploader', 5, '上传人', 12),
  mdField(1562, 'uploadTime', 6, '上传时间', 24),
  mdField(1563, 'description', 7, '材料说明', 24),
  // 系统字段：材料编号,与列表列(material_list_column)保持字段一致
  mdField(1745, 'code', 8, '材料编号', 12),

  // 客户详情/客户需求信息（单列 colSpan24，顺序照 CustomerDetailDrawer 原样）
  // attachments 为 ElTag 列表派生，页面 #detail:attachments 插槽渲染
  cdField(1564, 'hrServiceDemand', 1, '人力资源服务业务需求', 24),
  cdField(1565, 'budgetInfo', 2, '资金预算情况', 24),
  cdField(1566, 'competitionInfo', 3, '竞争情况', 24),
  cdField(1567, 'cooperationInfo', 4, '合作情况', 24),
  cdField(1568, 'attachments', 5, '附件', 24),

  // 招投标详情/开标结果（两列，参与单位/候选人名单整行；全部走 #detail 插槽，顺序照 BiddingDetail 原样）
  // 废标/流标原因(条件字段)、备注留在页面 #append，保条件展示与相对顺序
  brField(1569, 'status', 1, '开标结果', 12),
  brField(1570, 'openTime', 2, '开标时间', 12),
  brField(1571, 'openPlace', 3, '开标地点', 12),
  brField(1594, 'projectStartTime', 4, '项目开始时间', 12),
  brField(1595, 'projectEndTime', 5, '项目结束时间', 12),
  brField(1572, 'ourQuote', 6, '我司投标报价', 12),
  brField(1573, 'winRank', 7, '我司排名', 12),
  brField(1574, 'score', 8, '我司得分', 12),
  brField(1575, 'winnerUnit', 9, '中标单位', 12),
  brField(1576, 'winAmount', 10, '中标金额', 12),
  brField(1577, 'participants', 11, '参与单位', 24),
  brField(1578, 'candidateList', 12, '中标候选人名单', 24),
  brField(1579, 'publishTime', 13, '结果公示时间', 12),
  brField(1580, 'publishLink', 14, '公示链接/附件', 12),
  brField(1581, 'recorder', 15, '结果录入人', 12),
  brField(1582, 'updateTime', 16, '最后更新时间', 12),

  // 招投标详情/未中标·废标归因（单列，值取自 detail.attribution，全部走 #detail 插槽）
  baField(1583, 'attrTypes', 1, '归因类型', 24),
  baField(1584, 'attrReason', 2, '详细原因', 24),
  baField(1585, 'attrSuggestion', 3, '改进建议', 24),

  // 线索详情（单列 colSpan24，顺序对齐 ClueDetailDrawer 真实展示）
  // customerId/regionPath/detail 走 #detail 插槽派生渲染，source/ownerName/creatorName/时间为系统字段只读展示
  cldtField(1702, 'customerName', 1, '客户名称', 12),
  cldtField(1586, 'customerId', 2, '客户单位', 12),
  cldtField(1587, 'regionPath', 3, '地区', 12),
  cldtField(1588, 'detail', 4, '线索详情', 24),
  cldtField(1589, 'source', 5, '线索来源', 24),
  cldtField(1590, 'ownerName', 6, '负责人', 12),
  cldtField(1591, 'creatorName', 7, '创建人', 12),
  cldtField(1592, 'createTime', 8, '创建时间', 12),
  cldtField(1593, 'updateTime', 9, '更新时间', 12),
  // 审核状态：爬虫线索审核列表有此列，详情同步覆盖；仅爬虫线索(sourceType=1)有值，走 #detail:auditStatus 插槽（有值 tag / 无值 '-'）
  cldtField(1738, 'auditStatus', 10, '审核状态', 12),

  // 归档申请弹窗（顺序对齐 ArchiveApplyDialog：关联合同/档案管理员/纸质份数/归档说明）
  aaField(1611, 'contractId', 1, 1, '关联合同', 24),
  aaField(1612, 'archivist', 2, 1, '档案管理员', 24),
  aaField(1613, 'paperCount', 3, 1, '纸质合同份数', 24),
  aaField(1614, 'applyNote', 4, 0, '归档说明', 24),

  // 归档确认弹窗（顺序对齐 ArchiveConfirmDialog：实际接收份数/档案编号/存放位置/归档备注）
  acField(1598, 'receivedCount', 1, 1, '实际接收份数', 24),
  acField(1599, 'archiveNo', 2, 1, '档案编号', 24),
  acField(1600, 'location', 3, 1, '存放位置', 24),
  acField(1601, 'archiveNote', 4, 0, '归档备注', 24),

  // 费用延期申请弹窗（顺序对齐 ExtensionDialog：延期后到期日/延期原因）
  extField(1602, 'newDueDate', 1, 1, 24),
  extField(1603, 'reason', 2, 1, 24),

  // 无合同报备发起申请弹窗（顺序对齐报备单：申请内容/申请事项/未签原因/预计签约/业务内容/双方主体/开票内容/税率/税金标准/结算模式/是否垫资/垫资备注/详细说明/图片/附件/审批人）
  bafField(1604, 'applyContent', 1, 1, 24),
  bafField(1605, 'applyItem', 2, 1, 24),
  bafField(1704, 'unsignedReason', 3, 1, 24),
  bafField(1607, 'expectedSignDate', 4, 1, 24),
  bafField(1705, 'businessContent', 5, 1, 24),
  bafField(1706, 'ourSignSubject', 6, 1, 12),
  bafField(1707, 'partnerSignSubject', 7, 1, 12),
  bafField(1708, 'invoiceContent', 8, 1, 24),
  bafField(1709, 'invoiceTaxRate', 9, 1, 12),
  bafField(1710, 'taxMgmtFeeStandard', 10, 1, 12),
  bafField(1711, 'settleMode', 11, 1, 24),
  bafField(1712, 'needAdvance', 12, 1, 12),
  bafField(1713, 'advanceRemark', 13, 0, 12),
  bafField(1606, 'detail', 14, 0, 24),
  bafField(1608, 'images', 15, 0, 24),
  bafField(1609, 'attachments', 16, 0, 24),
  bafField(1610, 'approver', 17, 1, 24),

  // 交付信息-支撑型/自营型（26 项，绑定 id 1645-1670）；顺序对齐 deliveryInfoSchema 支撑型
  dsupField(1645, 'businessType', 1, 1, 12),
  dsupField(1646, 'residentService', 2, 1, 12),
  dsupField(1647, 'residentServiceDesc', 3, 0, 24),
  dsupField(1648, 'invoiceType', 4, 0, 12),
  dsupField(1649, 'customerTaxRate', 5, 0, 12),
  dsupField(1650, 'taxStandard', 6, 0, 12),
  dsupField(1651, 'taxStandardOther', 7, 0, 12),
  dsupField(1652, 'invoiceContent', 8, 0, 12),
  dsupField(1653, 'settleCycle', 9, 1, 12),
  dsupField(1654, 'mgmtFeeStandard', 10, 1, 12),
  dsupField(1655, 'otherSettle', 11, 0, 24),
  dsupField(1656, 'allowAdvance', 12, 0, 12),
  dsupField(1657, 'maxAdvanceAmount', 13, 0, 12),
  dsupField(1658, 'advanceAgreement', 14, 0, 24),
  dsupField(1659, 'advancePeriod', 15, 0, 12),
  dsupField(1660, 'advanceInterest', 16, 0, 12),
  dsupField(1661, 'socialInsurance', 17, 1, 12),
  dsupField(1662, 'housingFund', 18, 1, 12),
  dsupField(1663, 'disabilityFund', 19, 1, 12),
  dsupField(1664, 'commercialInsurance', 20, 0, 12),
  dsupField(1665, 'safetyAgreementMode', 21, 1, 12),
  dsupField(1666, 'safetyHandling', 22, 1, 12),
  dsupField(1667, 'safetyBearing', 23, 1, 12),
  dsupField(1668, 'disputeAgreementMode', 24, 1, 12),
  dsupField(1669, 'disputeHandling', 25, 1, 12),
  dsupField(1670, 'disputeBearing', 26, 1, 12),

  // 交付信息-紧密型（31 项，绑定 id 1671-1701）；顺序对齐 deliveryInfoSchema 紧密型
  dtightField(1671, 'businessType', 1, 1, 12),
  dtightField(1672, 'residentService', 2, 0, 12),
  dtightField(1673, 'residentServiceDesc', 3, 0, 24),
  dtightField(1674, 'invoiceType', 4, 0, 12),
  dtightField(1675, 'customerTaxRate', 5, 0, 12),
  dtightField(1676, 'taxStandard', 6, 0, 12),
  dtightField(1677, 'taxStandardOther', 7, 0, 12),
  dtightField(1678, 'invoiceContent', 8, 0, 12),
  dtightField(1679, 'settleCycle', 9, 0, 12),
  dtightField(1680, 'mgmtFeeStandard', 10, 0, 12),
  dtightField(1681, 'mgmtFeeRate', 11, 0, 12),
  dtightField(1682, 'otherSettle', 12, 0, 24),
  dtightField(1683, 'disabilityFund', 13, 0, 12),
  dtightField(1684, 'allowAdvance', 14, 0, 12),
  dtightField(1685, 'maxAdvanceAmount', 15, 0, 12),
  dtightField(1686, 'advanceAgreement', 16, 0, 24),
  dtightField(1687, 'advancePeriod', 17, 0, 12),
  dtightField(1688, 'advanceInterest', 18, 0, 12),
  dtightField(1689, 'socialInsurance', 19, 0, 12),
  dtightField(1690, 'housingFund', 20, 0, 12),
  dtightField(1691, 'commercialInsurance', 21, 0, 12),
  dtightField(1692, 'constructionInjury', 22, 0, 12),
  dtightField(1693, 'safetyAgreementMode', 23, 0, 12),
  dtightField(1694, 'safetyHandling', 24, 0, 12),
  dtightField(1695, 'safetyBearing', 25, 0, 12),
  dtightField(1696, 'disputeAgreementMode', 26, 0, 12),
  dtightField(1697, 'disputeHandling', 27, 0, 12),
  dtightField(1698, 'disputeBearing', 28, 0, 12),
  dtightField(1699, 'injuryAgreementMode', 29, 0, 12),
  dtightField(1700, 'injuryHandling', 30, 0, 12),
  dtightField(1701, 'injuryBearing', 31, 0, 12)
]
