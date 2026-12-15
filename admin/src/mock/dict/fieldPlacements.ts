// @ts-nocheck
/**
 * 字段位置绑定数据（从 dictionaryPlacement.ts 抽出）
 * 11 组位置常量 + 各自 xxField 辅助函数 + mockFieldPlacements 绑定数组。
 * 菜单位置的名称通过目录解析，与菜单名一致。
 */

import { loc } from './placementCatalog'
import { panoramaAndAssignmentPlacements } from './fields/panoramaAndAssignment'
import { biddingUnitSubjectPlacements } from './fields/biddingUnitSubject'
import { regionPersonPlacements } from './fields/regionPersonConfig'

// ==================== 字段位置绑定数据 ====================
// orderNum：同一位置（menu+subPage+subModule）内字段的显示顺序，升序排列
// 业务编号列（code / xxxCode）宽度分三档，按容纳 16 字符编号（如 HT-202608-0042-7）校准：
//   180 = 主列表（Element 默认字号）
//   170 = 详情内嵌子表（size=small 字号更小，同档更省宽度）
//   215 = 合同主体（主键来自外部系统为 7 位，流水段不截断故编号更长）
// 客户基本信息位置绑定：真实字段三列布局（colSpan=8），备注整行（colSpan=24）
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

// 客户详情/非国企补充信息：所属类别≠国企 时才出现的区块，三列布局（colSpan=8），
// 长文本（原因/举例）整行（colSpan=24）。全部 required=0——用户明确要求这批字段非必填，
// 故区块内只有显隐联动（见 dictionaryLinkage 的规则 19-21），没有条件必填
const CUSTOMER_NON_SOE = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'non_soe_info',
  subModuleName: '非国企补充信息'
}
function cnsField(id, dictCode, orderNum, colSpan) {
  return {
    id,
    dictCode,
    ...CUSTOMER_NON_SOE,
    orderNum,
    required: 0,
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

// 线索录入位置绑定：三列布局（短字段 colSpan=8，详情/附件整行），客户单位/地区/线索详情必填。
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
// 三列布局：短字段 colSpan=8（三个成行提升信息密度），长内容字段 colSpan=24（满宽）——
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

// 作废原因表单位置绑定（线索作废 / 合同作废）：共用 voidField 辅助函数，位置常量各自内联。
// 线索侧已改单字段自由填写（无枚举）；合同侧仍是「原因下拉 + 说明文本域」，其下拉选项是数字枚举
// CONTRACT_VOID_REASON_OPTIONS，非字典项，由页面 extra-options 注入，引擎不查 loadDictItems。
const CLUE_VOID = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_list',
  subPageName: '线索列表',
  subModule: 'clue_void',
  subModuleName: '作废'
}
const CONTRACT_VOID = loc('contract', 'contract_list', 'contract_void')
const CONTRACT_TERMINATE = loc('contract', 'contract_list', 'contract_terminate')
function voidField(loc, id, dictCode, orderNum, required, title) {
  return {
    id,
    dictCode,
    ...loc,
    orderNum,
    required,
    colSpan: 24,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 发起归档弹窗位置绑定：写表单，contractId 走页面 #field 逃生舱（合同数据源），归档人由所选合同带出只读
const ARCHIVE_APPLY = loc('contract', 'contract_archive', 'archive_apply')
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

// 商机基本信息位置绑定：三列布局（colSpan=8），关联招标/联系地址整行（colSpan=24）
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

// 合同基本信息位置绑定：三列布局（colSpan=8），技术标准服务要求整行（colSpan=24）
// 顺序与真实 ContractInfoEdit 一致，含「合同基本信息」「金额与周期」两个分节容器。
// parentId 上级合同为条件字段（子合同/备忘录才显示）、交付信息随类别联动，均走组件固定分区，不在此绑定
const CONTRACT_BASIC = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_detail',
  subPageName: '合同详情',
  subModule: 'basic_info',
  subModuleName: '合同基本信息'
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

// 招投标基本信息位置绑定：三列布局（colSpan=8），公告信息整行（colSpan=24）
// 顺序与真实 BiddingInfoEdit 一致。status（当前状态）仅编辑态显示、含冻结/结果提示，
// 走组件固定分区不在此绑定；投标截止/负责人/关联合同走组件插槽（冻结禁用、特殊数据源）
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

// 招投标详情/开标结果：只读详情态位置，三列布局（colSpan=8），参与单位/候选人名单整行（colSpan=24）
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

// 企业资信库/基本信息位置绑定：三列布局（colSpan=8），注册/办公地址、经营范围整行（colSpan=24）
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

// 企业资信库/资质证照位置绑定：三列布局（colSpan=8），证照扫描件整行（colSpan=24）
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

const FEE_FORM = loc('bidding', 'bidding_fee', 'fee_form')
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

// 费用申请其他信息块（账号清单之下）：备注/附件整行；附件走 #field:attachments 插槽
const FEE_EXTRA = {
  ...FEE_FORM,
  subModule: 'fee_extra',
  subModuleName: '其他信息'
}
function fxField(id, dictCode, orderNum) {
  return { ...feField(id, dictCode, orderNum, 0, 24), ...FEE_EXTRA }
}

// 保证金信息位置绑定：FeeForm 内的条件分区（仅投标/履约保证金显示），块内字段走引擎编排。
// title 显式填写对齐原硬编码标签；refundVoucher 走 #field:refundVoucher 逃生舱（FeeFileField）
const FEE_BOND = loc('bidding', 'bidding_fee', 'fee_bond')
function fbField(id, dictCode, orderNum, title) {
  return {
    id,
    dictCode,
    ...FEE_BOND,
    orderNum,
    required: 0,
    colSpan: 12,
    nodeType: 'field',
    parentId: null,
    title,
    status: 1,
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
}

// 费用延期申请弹窗位置绑定：写表单，顶部费用信息为只读上下文（不入编排）
const EXTENSION_APPLY = loc('bidding', 'bidding_fee', 'extension_apply')
// 投标还款申请弹窗位置绑定：顶部未确认金额为只读上下文，一并入编排便于改标签
const REPAY_APPLY = loc('bidding', 'bidding_fee', 'repay_apply')
function repayField(id, dictCode, orderNum, required) {
  return {
    id,
    dictCode,
    ...REPAY_APPLY,
    orderNum,
    required,
    colSpan: 24,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  }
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
const CUSTOMER_KEY_PERSON_FORM = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'key_person',
  subModuleName: '关键人信息'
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
const ORG_POSITION = loc('organization', 'org_position', 'position_basic')
const ORG_USER = loc('organization', 'org_user', 'user_basic')
// 职位「列表列」独立位置：严格对齐真实列表(零偏差)，与导出位置 position_basic 分离独立编排
const POSITION_LIST = loc('organization', 'org_position', 'position_list')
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
  subModuleName: '导出列'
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
// 字典项「列表列」位置：严格对齐真实列表(零偏差)，导出列跟随它，不另设导出位置
const SYS_DICT_LIST = loc('system_config', 'sys_dict', 'dict_item_list')
const SYS_CRAWLER = {
  menu: 'system_config',
  menuName: '系统配置',
  subPage: 'sys_crawler',
  subPageName: '爬虫配置',
  subModule: 'crawler_basic',
  subModuleName: '导出列'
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
const CONTRACT_ARCHIVE = loc('contract', 'contract_archive', 'archive_basic')
const BIDDING_ASSIGN = loc('bidding', 'bidding_assign', 'assign_basic')
// 列 helper：columnLabel 表头文案，columnWidth 列宽，columnAlign 对齐，
// columnFormat 格式化(text/tag/amount/date)，visible 显隐（隐藏列保留配置不渲染）
// location 缺省为关联商机，其余列表位置显式传入；columnFixed 固定列(left/right)
function roCol(
  id,
  dictCode,
  orderNum,
  columnLabel,
  columnWidth,
  columnAlign,
  columnFormat,
  location = CUSTOMER_REL_OPP,
  columnMinWidth = null,
  columnFixed = null
) {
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
// 客户详情关联业务列表位置：与详情 Tab 的列表列字段配置对应。
const CUSTOMER_REL_OPP = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_opportunity',
  subModuleName: '关联商机列表'
}
const CUSTOMER_REL_CLUE = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_clue',
  subModuleName: '关联线索列表'
}
const CUSTOMER_REL_CONTRACT = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_contract',
  subModuleName: '关联合同列表'
}
const CUSTOMER_REL_BIDDING = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_bidding',
  subModuleName: '关联招投标列表'
}
const CUSTOMER_REL_VISIT = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_visit',
  subModuleName: '拜访记录列表'
}
const CUSTOMER_REL_HIERARCHY = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_hierarchy',
  subModuleName: '上下级客户列表'
}
const CUSTOMER_REL_KEYPERSON = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_keyperson',
  subModuleName: '关键人列表'
}
// 组织管理/部门管理树形列表位置（row-key=id，children 树形展开）
const ORG_DEPT_LIST = {
  menu: 'organization',
  menuName: '组织管理',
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
// 组织管理/用户管理列表位置（扁平多选表，name 固定左列，嵌套/脱敏列走页面插槽）
const ORG_USER_LIST = loc('organization', 'org_user', 'user_list')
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
const CONTRACT_LIST = loc('contract', 'contract_list', 'list_column')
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
const FEE_LIST = loc('bidding', 'bidding_fee', 'fee_list_column')
// 待分配商机页列表列位置（多选列走引擎selection;name链接/budget(0→-)走插槽）
const OPP_PENDING_LIST = {
  menu: 'opportunity',
  menuName: '商机管理',
  subPage: 'opportunity_pending',
  subPageName: '商机分配',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 商机公海页列表列位置（name链接/source映射/budget(0→-)走插槽;createTime列头统一为「创建时间」与详情/其余商机列表同名）
const OPP_SEA_LIST = loc('opportunity', 'opportunity_sea', 'list_column')
// 待分配线索页列表列位置（多选走引擎selection；customerUnitName链接/regionPath地区派生走插槽，creatorName/updateTime空值走引擎'-'）
const CLUE_PENDING_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_pending',
  subPageName: '线索分配',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 线索公海页列表列位置（customerUnitName链接/regionPath地区派生走插槽；createTime列头统一为「创建时间」与详情/其余线索列表同名，updateTime空值走引擎'-'）
const CLUE_SEA_LIST = loc('clue', 'clue_sea', 'list_column')
// 爬虫线索审核页列表列位置（多选带selectable走引擎；customerUnitName链接/regionPath派生走插槽，auditStatus走tagMaps；
// createTime列头为「抓取时间」，source列头为「来源平台」，updateTime空值走引擎'-'）
const CLUE_AUDIT_LIST = {
  menu: 'clue',
  menuName: '线索管理',
  subPage: 'clue_crawler_audit',
  subPageName: '爬虫线索审核',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 合同归档页归档记录表列表列位置（归档不走审批、无状态列；archiveNo空值走引擎'-'）
const CONTRACT_ARCHIVE_LIST = loc('contract', 'contract_archive', 'list_column')
// 无合同报备审批页列表列位置（images/attachments计数派生列走插槽，status条件tag走插槽）
const CONTRACT_BLANK_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_blank_draft_approval',
  subPageName: '无合同报备审批',
  subModule: 'list_column',
  subModuleName: '列表列'
}
// 无合同报备发起申请弹窗位置绑定：写表单，images/attachments 走页面 #field 逃生舱
const BLANK_APPLY = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_blank_draft_approval',
  subPageName: '无合同报备审批',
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
// 招投标立项分配页列表列位置（budget走text保留无千分位原值；biddingAssignStatus有默认值+条件tag走插槽；「转化时间」取 biddingConvertTime）
const BIDDING_ASSIGN_LIST = loc('bidding', 'bidding_assign', 'list_column')
// 标书审核列表列位置（原独立菜单 /bidding/doc-review 已撤，审核改在工作台处理；审核状态/校验状态两列走页面插槽渲染 tag）
const BIDDING_DOC_REVIEW_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_doc_review',
  subPageName: '标书审核',
  subModule: 'review_list_column',
  subModuleName: '审核列表列'
}
// 招投标立项审批列表列位置（原独立菜单 /bidding/init-approval 已撤，审批改在工作台处理；项目名称链接、审批状态 tag 走页面插槽）
const BIDDING_INIT_APPROVAL_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_init_approval',
  subPageName: '招投标立项审批',
  subModule: 'approval_list_column',
  subModuleName: '审批列表列'
}
// 标书审核处理表单位置（审核抽屉内表单：四个校验字段 + 审核意见 + 驳回原因，均由审核人填写）
const BIDDING_DOC_REVIEW_HANDLE = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_doc_review',
  subPageName: '标书审核',
  subModule: 'review_handle',
  subModuleName: '审核处理'
}
/** 标书审核处理表单字段（三列布局：校验状态类占三分之一行，清单/意见类占整行） */
function bdrField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...BIDDING_DOC_REVIEW_HANDLE,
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
// 合同全景「关联合同清单」子表位置（分析型概览页嵌入表，size=small；金额两位小数无千分位/状态tag走页面插槽）
const PANORAMA_RELATED_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_panorama',
  subPageName: '合同全景',
  subModule: 'related_contract_column',
  subModuleName: '关联合同清单列'
}
// 合同全景「交付项目」子表位置（关联组内全部合同的交付项目，size=small 无操作列）
const PANORAMA_DELIVERY_LIST = {
  menu: 'contract',
  menuName: '合同管理',
  subPage: 'contract_panorama',
  subPageName: '合同全景',
  subModule: 'delivery_column',
  subModuleName: '交付项目列'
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
// 客户详情「关键人交付项目」弹窗子表位置（size=small,有stripe；amount有千分位走amount,status/日期范围/进度走插槽）
const DELIVERY_PROJECT_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'delivery_project_column',
  subModuleName: '关键人交付项目列'
}
// 投标费用「延期记录」弹窗子表位置（size=small,无stripe；status条件tag走插槽）
const EXTENSION_LIST = loc('bidding', 'bidding_fee', 'extension_column')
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
// 借阅记录表位置（企业资信库「借阅记录」页签使用，位置编码沿用标书材料库下；标书材料已不设借阅；使用时间虚拟列/status条件色走插槽,操作走#actions）
const BORROW_AUDIT_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_material',
  subPageName: '标书材料库',
  subModule: 'borrow_audit_column',
  subModuleName: '借阅记录列'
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
// 招投标详情/成本测算Tab「版本历史」子表位置（版本与文件大小由插槽格式化，操作走#actions）
const BIDDING_COST_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'cost_estimation_column',
  subModuleName: '成本测算列'
}
// 招投标详情/招标文件Tab「文件列表」子表位置（size=small;操作走#actions）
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
// 开标质疑展开行「回复」子表位置（与客户详情拜访展开行待办子表同写法：size=small无stripe；index行序号，回复内容/回复状态走插槽）
const CHALLENGE_REPLY_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'challenge_reply_column',
  subModuleName: '质疑回复列'
}
// 改进措施展开行「完成情况」子表位置（size=small无stripe；index行序号，完成情况/完成状态走插槽）
const IMPROVE_DONE_LIST = {
  menu: 'bidding',
  menuName: '招投标管理',
  subPage: 'bidding_detail',
  subPageName: '招投标详情',
  subModule: 'improvement_done_column',
  subModuleName: '改进措施完成列'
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
// 客户详情/甲方经营单元表单位置（新增/编辑抽屉 + 单元详情只读区，两列布局）
const CUSTOMER_UNIT_FORM = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'business_unit_form',
  subModuleName: '经营单元基本信息'
}
function buField(id, dictCode, orderNum, required, colSpan) {
  return {
    id,
    dictCode,
    ...CUSTOMER_UNIT_FORM,
    orderNum,
    required,
    colSpan,
    nodeType: 'field',
    parentId: null,
    title: '',
    status: 1,
    createTime: '2026-09-21 09:00:00',
    updateTime: '2026-09-21 09:00:00'
  }
}
// 客户详情/经营单元树形列表位置（row-key=id，children 树形展开；统计列读取时派生）
const CUSTOMER_UNIT_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'rel_business_unit',
  subModuleName: '经营单元列表'
}
// 单元详情抽屉/合同明细子表位置（size=small 无操作列，编号列按 170 档）
const UNIT_CONTRACT_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'unit_contract_column',
  subModuleName: '经营单元合同明细列'
}
// 单元详情抽屉/交付项目子表位置（size=small 无操作列）
const UNIT_DELIVERY_LIST = {
  menu: 'customer',
  menuName: '客户管理',
  subPage: 'customer_detail',
  subPageName: '客户详情',
  subModule: 'unit_delivery_column',
  subModuleName: '经营单元交付项目列'
}

export const mockFieldPlacements = [
  // —— 客户详情/基本信息：真实字段全量绑定，三列布局 ——
  cbField(101, 'customerStatus', 1, 1, 8),
  cbField(102, 'category', 2, 1, 8),
  cbField(103, 'customerName', 3, 1, 8),
  cbField(104, 'shortName', 4, 1, 8),
  cbField(106, 'taxNumber', 6, 1, 8),
  cbField(107, 'customerType', 7, 1, 8),
  cbField(108, 'industryLine', 8, 1, 8),
  cbField(109, 'customerRegion', 9, 1, 8),
  cbField(110, 'address', 10, 0, 8),
  // 客户经理必填：新增/编辑/导入三处同读本编排，服务端 resolveOwnerAndDept 同步拦截
  cbField(113, 'ownerId', 12, 1, 8),
  // 协同归属：紧随主客户经理，占满该行剩余两列（多项人员/部门横向排开）
  cbField(2266, 'assignees', 13, 0, 16),
  cbField(112, 'departmentId', 14, 0, 8),
  cbField(2304, 'deliveryOwnerIds', 15, 0, 16),
  cbField(114, 'customerGrade', 16, 1, 8),
  cbField(82391, 'approvalStatus', 16.25, 0, 8),
  cbField(115, 'customerSource', 16.5, 1, 8),
  cbField(116, 'parentCustomer', 17, 0, 8),
  cbField(117, 'customerRemark', 18, 0, 24),

  // 非国企补充信息（顺序对齐需求截图：成立时间 → 无欠税证明及其附件/原因 → 国企项目经历及举例 → 甲方客户名称）
  cnsField(1850, 'establishDate', 1, 8),
  cnsField(1851, 'taxClearanceStatus', 2, 8),
  cnsField(1852, 'taxClearanceFiles', 3, 24),
  cnsField(1853, 'taxClearanceReason', 4, 24),
  cnsField(1854, 'soeProjectExperience', 5, 8),
  cnsField(1855, 'soeProjectExample', 6, 24),
  cnsField(1856, 'clientPartyAName', 7, 8),
  // —— 线索列表/线索录入：客户单位(必填)/地区/线索详情，三列布局 ——
  clField(118, 'customerId', 1, 1, 8),
  clField(81104, 'customerGrade', 2.5, 0, 8),
  clField(119, 'regionPath', 2, 1, 8),
  clField(2320, 'contactName', 3, 0, 8),
  clField(2321, 'contactPhone', 4, 0, 8),
  clField(2322, 'contactAddress', 5, 0, 8),
  clField(120, 'detail', 6, 1, 24),
  clField(81110, 'attachments', 7, 0, 24),
  // —— 商机详情/基本信息：真实字段全量绑定，三列布局，关联招标/联系地址整行 ——
  // （替换原 id:2 customer_category 错绑脏数据，改为与 OpportunityInfoEdit 一致的真实字段）
  obField(121, 'opportunityName', 1, 1, 8),
  obField(81105, 'customerGrade', 2.5, 0, 8),
  obField(82006, 'leadLevel', 1.5, 1, 8),
  obField(122, 'customerId', 2, 1, 8),
  obField(123, 'contactName', 3, 1, 8),
  obField(124, 'contactPhone', 4, 1, 8),
  obField(125, 'opportunityContactAddress', 5, 0, 24),
  obField(126, 'businessRegion', 6, 1, 8),
  obField(82004, 'opportunityDetail', 6.5, 0, 24),
  obField(82005, 'attachments', 6.75, 0, 24),
  obField(127, 'opportunityBudget', 7, 1, 8),
  // businessTypes 位置层不设必填，由组件按「新增态必填」补校验，放开老商机编辑
  obField(128, 'businessTypes', 8, 0, 8),
  // 行业线不属于商机：新增、编辑、详情、导入、列表候选列都不出现（用户 2026-12-09 确认），不在本位置编排
  obField(130, 'relatedTenderUrl', 10, 0, 24),
  obField(131, 'opportunitySource', 11, 1, 8),
  // —— 合同详情/基本信息：两分节 + 真实字段绑定（替换原 id:3 contract_type 错绑脏数据）——
  // 2026-10 按用户字段表重排：三分节，顺序同字段表。只读派生项（上一级公司/客户所属类别/
  // 履约保证金/市场人员部门/毛利率/合同状态/归档标记）不设必填——值由系统带出，校验无意义
  ctGroup(150, '合同基本信息', 1),
  ctField(135, 'contractType', 2, 1, 8),
  // 上级合同紧跟合同类型：独立签订类型（单项/框架）由页面 hiddenCodes 隐藏，必填由页面插槽校验
  // 条件字段：页面经 hiddenCodes 按合同类型显隐，隐藏时引擎剔除该字段故必填只在显示时生效
  ctField(139, 'parentContract', 3, 1, 8),
  ctField(136, 'contractName', 4, 1, 8),
  ctField(137, 'renewFlag', 5, 1, 8),
  ctField(152, 'signSubjectId', 6, 1, 8),
  ctField(1901, 'handlerDeptIds', 7, 1, 8),
  ctField(1902, 'contractHandlerName', 8, 0, 8),
  ctField(1903, 'deliveryDeptIds', 9, 1, 8),
  ctField(140, 'biddingId', 10, 1, 8),
  ctField(1904, 'performanceBond', 11, 0, 8),
  ctGroup(1905, '客户与市场', 12),
  ctField(138, 'customerId', 13, 1, 8),
  ctField(1906, 'customerParentName', 14, 0, 8),
  ctField(1907, 'customerCategory', 15, 0, 8),
  // 甲方经营单元紧跟客户：选项取所选客户的单元树，未选客户时禁用（选填）
  ctField(1857, 'businessUnitId', 16, 0, 8),
  ctField(1908, 'partyAContractNo', 17, 0, 8),
  ctField(1909, 'projectManager', 18, 0, 8),
  ctField(1910, 'customerContact', 19, 1, 8),
  ctField(1911, 'customerPhone', 20, 1, 8),
  ctField(1912, 'marketUserId', 21, 1, 8),
  ctField(1913, 'marketDeptName', 22, 0, 8),
  // 归档人紧跟市场人员：必填单选，负责合同档案归档（2026-12）
  ctField(1926, 'archivistId', 22.5, 1, 8),
  ctGroup(151, '金额与周期', 23),
  ctField(141, 'contractAmount', 24, 1, 8),
  ctField(142, 'grossProfit', 25, 1, 8),
  ctField(149, 'grossProfitRate', 26, 0, 8),
  ctField(143, 'renewMode', 27, 1, 8),
  // 顺延月数：续签方式非「自动顺延一次」时由页面 hiddenCodes 隐藏，必填由页面插槽校验
  // 条件字段：仅「自动顺延一次」时显示，隐藏时引擎剔除故必填只在显示时生效
  ctField(1914, 'renewMonths', 28, 1, 8),
  ctField(144, 'dateRange', 30, 1, 8),
  ctField(145, 'deliveryCategory', 31, 1, 8),
  ctField(148, 'terms', 32, 1, 24),
  ctField(1915, 'contractRemark', 33, 0, 24),
  ctField(1916, 'attachments', 34, 0, 24),
  // 流程回写字段：表单内只读展示
  ctField(1917, 'contractStatus', 35, 0, 8),
  ctField(146, 'archiveOriginal', 36, 0, 8),
  ctField(1918, 'archiveScan', 37, 0, 8),
  // —— 招投标详情/基本信息：真实字段全量绑定，三列布局，公告信息整行 ——
  // status（当前状态）走组件固定分区（仅编辑态、含冻结/结果提示），不在此绑定
  // 按「项目基本 → 续标/合同 → 金额 → 人员 → 时间 → 公告/附件」分组，三列排布。
  // 项目编号：只读系统编号，与项目名称成对置首；编辑表单里由页面 hiddenCodes 屏掉
  bdField(2103, 'biddingCode', 1, 0, 8),
  bdField(320, 'biddingProjectName', 2, 1, 8),
  // 投标单位紧跟所属客户：甲方与我方成对，便于对照录入（所属客户下拉取客户档案，必填）
  bdField(321, 'customerId', 3, 1, 8),
  bdField(81106, 'customerGrade', 3.5, 0, 8),
  bdField(1839, 'bidderUnit', 4, 1, 8),
  bdField(325, 'projectType', 5, 0, 8),
  bdField(330, 'industryLine', 6, 0, 8),
  bdField(326, 'biddingRegion', 7, 0, 8),
  // 标的性质（新标/续标）必填。必须排在原合同字段之前——它是联动规则的源字段
  // （见 dictionaryLinkage 规则 16-18），选「续标」才露出并要求原合同，源在目标之后会让用户先看到空白的原合同项
  bdField(1841, 'bidType', 8, 1, 8),
  // 原合同名称：续标凭据，required=0（由联动规则在选「续标」时改必填），非续标时整项隐藏。
  // 详情态里名称可点击跳转查看该合同，故与编号拆成两项而非挤在一行
  bdField(1842, 'originalContractId', 9, 0, 8),
  // 原合同编号：只读派生值（按原合同反查合同档案 code），编辑表单里由页面 hiddenCodes 屏掉
  bdField(1847, 'originalContractCode', 10, 0, 8),
  // 原合同到期日：选定原合同后自动带出的只读快照，供断档时间窗判断
  bdField(1843, 'originalContractExpiryDate', 11, 0, 8),
  bdField(331, 'contractId', 12, 0, 8),
  // 关联收入合同名称/编号：签订收入合同时选定本项目后反写回来的只读派生值（权威在合同侧的
  // contract.biddingId，一个项目可关联多份），紧跟手工「关联合同」便于对照。编辑表单里由页面
  // hiddenCodes 屏掉。详情态里名称逐份可点击跳转查看该合同，故与编号拆成两项而非挤在一行
  bdField(1848, 'winContractId', 13, 0, 8),
  bdField(1849, 'winContractCode', 14, 0, 8),
  // 标的金额紧跟项目预算：两者都是金额且口径不同（标的额 vs 我方内部预算），相邻便于对照
  bdField(322, 'biddingBudget', 15, 0, 8),
  bdField(1840, 'targetAmount', 16, 0, 8),
  bdField(327, 'marketOwner', 17, 0, 8),
  bdField(329, 'biddingOwnerId', 18, 0, 8),
  // 投标负责人部门/工号：按 ownerId 读取时反查用户档案派生（改派负责人、部门改名都实时跟随），
  // 编辑表单里由页面 hiddenCodes 屏掉
  bdField(2104, 'biddingOwnerDeptName', 19, 0, 8),
  bdField(2105, 'ownerCode', 20, 0, 8),
  // 交付负责人：成员选择（选填），紧跟投标负责人一组，表单绑 id、详情插槽显示姓名
  bdField(2227, 'deliveryOwnerId', 21, 0, 8),
  // bidDeadline/announceTime：仅供详情态展示，编辑表单由页面 hiddenCodes 屏掉，
  // 改在「上传招标文件」弹窗填写（截止时间在该弹窗必填，任何状态下都可修改）；
  // openTime 只在基本信息表单里录入/完善，任何状态可改
  bdField(328, 'announceTime', 22, 0, 8),
  bdField(323, 'bidDeadline', 23, 1, 8),
  bdField(324, 'openTime', 24, 0, 8),
  // 立项通过时间：立项审批通过时间（存量项目无申请单，视为建档即立项取创建时间），读取时派生的
  // 只读值，编辑表单由页面 BASIC_DERIVED_CODES 屏掉；续标断档提示以它为立项日（3.5.8.7-6）
  bdField(86291, 'initApprovedTime', 24.5, 0, 8),
  // 公告信息/附件整行置尾：详情页经 tailCodes 排到系统字段之后，保证附件始终在最后
  bdField(332, 'announcementInfo', 25, 0, 24),
  // 附件：多文件上传，整行展示，走字段插槽渲染
  bdField(2021, 'attachments', 26, 0, 24),
  // —— 企业资信库/基本信息：真实字段全量绑定，三列布局，地址/经营范围整行 ——
  // 分支机构、财务信息子表走组件固定分区，不在此绑定
  crField(340, 'companyName', 1, 1, 8),
  crField(341, 'creditCode', 2, 1, 8),
  crField(342, 'legalPerson', 3, 1, 8),
  crField(343, 'financeLeader', 4, 0, 8),
  crField(344, 'registerCapital', 5, 0, 8),
  crField(345, 'paidCapital', 6, 0, 8),
  crField(346, 'registerAddress', 7, 1, 24),
  crField(347, 'officeAddress', 8, 0, 24),
  crField(348, 'businessScope', 9, 1, 24),
  crField(349, 'director', 10, 0, 8),
  crField(350, 'supervisor', 11, 0, 8),
  // 营业执照原表单必填；租赁合同/公司简介选填。三者走文件上传插槽
  crField(351, 'creditBasicLicenseFile', 12, 1, 8),
  crField(352, 'leaseFile', 13, 0, 8),
  crField(353, 'introFile', 14, 0, 8),
  // —— 企业资信库/资质证照：真实字段全量绑定，三列布局，证照扫描件整行 ——
  // 归属主体（联动）、证照扫描件走插槽；证照类型/状态走 extraOptions
  clcField(354, 'licenseType', 1, 1, 8),
  clcField(355, 'licenseName', 2, 1, 8),
  clcField(356, 'licenseNo', 3, 1, 8),
  clcField(357, 'issuer', 4, 1, 8),
  clcField(358, 'subjectId', 5, 1, 8),
  clcField(359, 'issueDate', 6, 1, 8),
  clcField(360, 'validStart', 7, 1, 8),
  clcField(361, 'validEnd', 8, 1, 8),
  // 证照状态原表单选填（默认按有效期自动判定）
  clcField(362, 'licenseStatus', 9, 0, 8),
  // 负责人选填：非空时到期提醒待办同时派给负责人；选项为启用人员，走插槽
  clcField(82395, 'ownerId', 10, 0, 8),
  clcField(363, 'licenseFile', 11, 1, 24),
  // —— 标书材料库/材料信息：仅可编辑元信息，名称/分类必填，说明整行 ——
  // 所属分类走分类树插槽（数据源来自父级 categories）
  mtField(364, 'materialName', 1, 1, 24),
  mtField(365, 'categoryId', 2, 1, 24),
  mtField(366, 'materialDescription', 3, 0, 24),
  // —— 投标费用/费用录入：常规字段两列绑定；保证金专属字段（原到期/回款）走组件固定分区不在此绑定 ——
  // 关联项目走插槽；费用类型/费用状态走 extraOptions
  // 按 2026-10-16 费用申请截图：三列布局，项目名称整行；不含行客线。
  // 投标负责人部门/出款单位/行业线取关联项目、发起人取当前用户、申请金额为账号清单合计，均走只读插槽
  // 账号清单（固定子表）与 备注/附件（fee_extra）在本位置之下
  feField(367, 'biddingId', 1, 0, 24),
  feField(2107, 'businessSegment', 2, 0, 8),
  feField(368, 'feeType', 3, 1, 8),
  feField(2112, 'payerUnit', 4, 1, 8),
  feField(2134, 'payoutDate', 5, 1, 8),
  feField(2111, 'applyDeptId', 6, 0, 8),
  feField(2109, 'industryLine', 7, 1, 8),
  feField(2135, 'feeApplicant', 8, 0, 8),
  feField(369, 'feeAmount', 9, 0, 8),
  // 承诺提供发票时间：仅招标代理费显示且必填（页面 hiddenCodes 控制显隐，隐藏时不渲染即不校验）
  feField(2138, 'promisedInvoiceDate', 10, 1, 8),
  // 预计回款时间：仅投标保证金/履约保证金显示且必填（当日及以后）；提交后只能走延期申请变更
  feField(2139, 'expectedRefundDate', 11, 1, 8),
  // 关联合同：仅履约保证金显示、选填（一个项目可关联多份收入合同，履约保证金按此归属汇总）
  // 仅履约保证金显示：必填由表单插槽与服务端提交校验按费用类型控制，位置级不标必填
  feField(2143, 'contractId', 12, 0, 8),
  // —— 客户拜访/拜访基本信息：三列布局，沟通内容整行 ——
  // 申请人/申请部门/客户名称走联动插槽；客户等级/上级/下级走只读派生插槽；拜访方式/职务层级走 extraOptions
  // 附件、TO DO 清单走组件固定分区，不在此绑定
  vtField(378, 'visitDate', 1, 1, 8),
  vtField(379, 'visitMethod', 2, 1, 8),
  vtField(380, 'applicant', 3, 1, 8),
  vtField(381, 'applicantDeptId', 4, 1, 8),
  vtField(382, 'customerId', 5, 1, 8),
  vtField(383, 'customerGrade', 6, 0, 8),
  vtField(384, 'parentCustomer', 7, 0, 8),
  vtField(385, 'subCustomers', 8, 0, 8),
  vtField(386, 'keyContact', 9, 1, 8),
  vtField(387, 'contactDept', 10, 0, 8),
  vtField(388, 'jobLevel', 11, 0, 8),
  vtField(389, 'communication', 12, 1, 24),
  // —— 客户详情/关联商机列表：6 列（ID/名称/地区/来源/创建时间/状态），名称列可点击跳商机详情 ——
  // 状态即阶段(stage)，经 stageTagMap 渲染带色标签；名称走 #col:name 插槽做链接（text 为兜底格式）
  roCol(390, 'opportunityCode', 1, '商机编号', 170, 'center', 'text'),
  roCol(391, 'opportunityName', 2, '商机名称', 180, 'center', 'text'),
  roCol(392, 'opportunityRegion', 3, '区域', 110, 'center', 'text'),
  roCol(393, 'opportunitySource', 4, '来源', 120, 'center', 'text'),
  roCol(394, 'createTime', 5, '创建时间', 160, 'center', 'text'),
  roCol(409, 'stage', 6, '状态', 90, 'center', 'tag'),
  // —— 客户详情/关联线索列表：6 列（ID/名称/地区/来源/创建时间/状态），名称列可点击跳线索详情 ——
  // 状态为分配状态(assignStatus)，经 clueAssignStatusMap 渲染带色标签
  roCol(410, 'clueCode', 1, '线索编号', 170, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(411, 'clueName', 2, '线索名称', 180, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(412, 'clueRegion', 3, '区域', 110, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(413, 'clueSource', 4, '来源', 120, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(414, 'createTime', 5, '创建时间', 160, 'center', 'text', CUSTOMER_REL_CLUE),
  roCol(415, 'assignStatus', 6, '状态', 90, 'center', 'tag', CUSTOMER_REL_CLUE),
  // —— 客户详情/关联合同列表：与真实 Tab 列一致 ——
  roCol(395, 'contractCode', 1, '合同编号', 170, 'center', 'text', CUSTOMER_REL_CONTRACT),
  // 合同名称配 min-width 作为自适应列吃掉剩余宽度；否则 DynamicTable 会兜底拉伸最后一个文本列（归档状态）
  roCol(396, 'contractName', 3, '合同名称', null, 'center', 'text', CUSTOMER_REL_CONTRACT, 260),
  roCol(397, 'contractAmount', 4, '合同总金额(元)', 150, 'center', 'amount', CUSTOMER_REL_CONTRACT),
  roCol(399, 'contractStatus', 6, '状态', 90, 'center', 'text', CUSTOMER_REL_CONTRACT),
  // 归档状态：紧跟合同状态，与合同列表同口径（扫描件/原件归档标签，均未归档显示「未归档」）
  roCol(82009, 'archiveStatus', 7, '归档状态', 120, 'center', 'text', CUSTOMER_REL_CONTRACT),
  // —— 客户详情/关联招投标列表：项目名称后展示独立项目状态列 ——
  roCol(2257, 'biddingCode', 1, '项目编号', 180, 'center', 'text', CUSTOMER_REL_BIDDING),
  roCol(2258, 'biddingProjectName', 2, '项目名称', 220, 'center', 'text', CUSTOMER_REL_BIDDING),
  roCol(82007, 'biddingStatus', 3, '项目状态', 110, 'center', 'tag', CUSTOMER_REL_BIDDING),
  roCol(2259, 'biddingOwnerName', 4, '投标负责人', 110, 'center', 'text', CUSTOMER_REL_BIDDING),
  roCol(2260, 'bidDeadline', 5, '投标截止时间', 170, 'center', 'text', CUSTOMER_REL_BIDDING),
  roCol(2261, 'bidResult', 6, '投标结果', 100, 'center', 'tag', CUSTOMER_REL_BIDDING),
  roCol(2262, 'createTime', 7, '创建时间', 160, 'center', 'text', CUSTOMER_REL_BIDDING),
  // —— 客户详情/上下级客户列表：与真实 Tab 列一致 ——
  // 关系列：页面按记录来自上级链还是下级集合派生（直接上级/上级/下级），无同名字典定义，
  // 表头取 columnLabel（优先级高于 dictName），故不必为它建定义
  roCol(1897, 'relation', 1, '关系', 90, 'center', 'text', CUSTOMER_REL_HIERARCHY),
  roCol(417, 'customerCode', 2, '客户编号', 170, 'center', 'text', CUSTOMER_REL_HIERARCHY),
  roCol(400, 'customerName', 3, '客户名称', 200, 'center', 'text', CUSTOMER_REL_HIERARCHY, 240),
  roCol(401, 'industryLine', 4, '行业线', 110, 'center', 'text', CUSTOMER_REL_HIERARCHY),
  roCol(402, 'customerStatus', 5, '客户状态', 90, 'center', 'tag', CUSTOMER_REL_HIERARCHY),
  // —— 客户详情/拜访记录列表：主表列，展开行(待办子表)由页面插槽保留 ——
  roCol(418, 'visitCode', 1, '拜访编号', 170, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(404, 'visitDate', 2, '拜访日期', 110, 'center', 'date', CUSTOMER_REL_VISIT),
  roCol(405, 'applicant', 3, '申请人', 90, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(2491, 'visibility', 3.5, '可见范围', 135, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(406, 'keyContact', 4, '客户关键人', 110, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(407, 'visitMethod', 5, '拜访方式', 100, 'center', 'text', CUSTOMER_REL_VISIT),
  roCol(408, 'communication', 6, '沟通内容', 200, 'center', 'text', CUSTOMER_REL_VISIT),
  // —— 组织管理/部门信息：可编排主体列（id/时间固定，不在此）——
  roCol(900, 'departmentName', 1, '部门名称', 180, 'center', 'text', ORG_DEPT),
  roCol(901, 'departmentCode', 2, '部门代码', 120, 'center', 'text', ORG_DEPT),
  roCol(902, 'type', 3, '类型', 100, 'center', 'text', ORG_DEPT),
  roCol(903, 'leader', 4, '负责人', 100, 'center', 'text', ORG_DEPT),
  roCol(904, 'departmentPhone', 5, '联系电话', 130, 'center', 'text', ORG_DEPT),
  roCol(905, 'orderNum', 6, '排序', 80, 'center', 'text', ORG_DEPT),
  roCol(906, 'departmentStatus', 7, '状态', 90, 'center', 'tag', ORG_DEPT),
  // —— 组织管理/职位信息：可编排主体列 ——
  // position_basic：导出主体列(配 id 前置列)，导出侧读取
  roCol(910, 'positionName', 1, '岗位名称', null, 'center', 'text', ORG_POSITION, 150),
  roCol(911, 'positionDescription', 2, '岗位描述', null, 'center', 'text', ORG_POSITION, 250),
  roCol(912, 'orderNum', 3, '排序', 100, 'center', 'text', ORG_POSITION),
  roCol(913, 'createTime', 4, '创建时间', 180, 'center', 'text', ORG_POSITION),
  roCol(914, 'updateTime', 5, '更新时间', 180, 'center', 'text', ORG_POSITION),
  // position_list：真实列表列(零偏差)，DynamicTable 读取
  roCol(1120, 'positionName', 1, '岗位名称', null, 'center', 'text', POSITION_LIST, 150),
  roCol(1121, 'positionDescription', 2, '岗位描述', null, 'center', 'text', POSITION_LIST, 250),
  roCol(1122, 'orderNum', 3, '排序', 100, 'center', 'text', POSITION_LIST),
  roCol(1123, 'createTime', 4, '创建时间', 180, 'center', 'text', POSITION_LIST),
  roCol(1124, 'updateTime', 5, '更新时间', 180, 'center', 'text', POSITION_LIST),
  // —— 组织管理/用户信息：可编排主体列 ——
  roCol(920, 'userName', 1, '姓名', 120, 'center', 'text', ORG_USER),
  roCol(921, 'username', 2, '账号', 140, 'center', 'text', ORG_USER),
  roCol(922, 'userDept', 3, '所属部门', 140, 'center', 'text', ORG_USER),
  roCol(923, 'position', 4, '岗位', 120, 'center', 'text', ORG_USER),
  roCol(924, 'userRoles', 5, '角色', 160, 'center', 'text', ORG_USER),
  roCol(925, 'userMobile', 6, '手机号', 130, 'center', 'text', ORG_USER),
  roCol(926, 'email', 7, '邮箱', 180, 'center', 'text', ORG_USER),
  roCol(927, 'userStatus', 8, '状态', 90, 'center', 'tag', ORG_USER),
  // —— 权限管理/菜单信息：可编排主体列（id/时间固定，不在此）——
  roCol(930, 'menuParentId', 1, '上级菜单ID', 110, 'center', 'text', PERM_MENU),
  roCol(931, 'menuName', 2, '菜单名称', 160, 'center', 'text', PERM_MENU),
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
  roCol(950, 'roleName', 1, '角色名称', 160, 'center', 'text', PERM_ROLE),
  roCol(951, 'label', 2, '角色标识', 140, 'center', 'text', PERM_ROLE),
  roCol(952, 'roleRemark', 3, '备注', 240, 'center', 'text', PERM_ROLE),
  roCol(953, 'roleStatus', 4, '状态', 90, 'center', 'tag', PERM_ROLE),
  // role_list：真实列表列(零偏差)，DynamicTable 读取
  roCol(1130, 'roleCode', 1, '角色编号', 180, 'center', 'text', ROLE_LIST),
  roCol(1131, 'roleName', 2, '角色名称', null, 'center', 'text', ROLE_LIST, 150),
  roCol(1132, 'label', 3, '角色标识', 150, 'center', 'text', ROLE_LIST),
  roCol(1133, 'roleRemark', 4, '备注', null, 'center', 'text', ROLE_LIST, 200),
  roCol(1134, 'createTime', 5, '创建时间', 180, 'center', 'text', ROLE_LIST),
  roCol(1135, 'updateTime', 6, '更新时间', 180, 'center', 'text', ROLE_LIST),
  // dict_item_list：真实列表列(零偏差)，DynamicTable 读取；字典项导出跟随本列表列（3.5.8.8-9）
  // 字典项 id：配置元数据的对外标识，字典项无业务编号体系故直接展示数字 id
  roCol(1761, 'id', 1, 'ID', 80, 'center', 'text', SYS_DICT_LIST),
  roCol(1140, 'orderNum', 2, '排序号', 80, 'center', 'text', SYS_DICT_LIST),
  roCol(1141, 'itemCode', 3, '字典项编码', null, 'center', 'text', SYS_DICT_LIST, 140),
  roCol(1142, 'itemName', 4, '字典项名称', null, 'center', 'text', SYS_DICT_LIST, 140),
  roCol(1143, 'parentItemName', 5, '上级字典项', null, 'center', 'text', SYS_DICT_LIST, 130),
  roCol(1144, 'dictItemStatus', 6, '状态', 90, 'center', 'tag', SYS_DICT_LIST),
  // 是否被引用：列表接口按业务数据实时计算，被引用的字典项禁删、禁改编码
  roCol(2256, 'referenced', 6, '是否被引用', 100, 'center', 'tag', SYS_DICT_LIST),
  roCol(1145, 'createTime', 7, '创建时间', 160, 'center', 'text', SYS_DICT_LIST),
  roCol(1146, 'updateTime', 8, '更新时间', 160, 'center', 'text', SYS_DICT_LIST),
  // —— 系统配置/爬虫平台信息：可编排主体列 ——
  roCol(970, 'crawlerCustomerUnit', 1, '客户单位', 160, 'center', 'text', SYS_CRAWLER),
  roCol(971, 'url', 2, '平台URL', 200, 'center', 'text', SYS_CRAWLER),
  roCol(972, 'keywords', 3, '抓取关键词', 180, 'center', 'text', SYS_CRAWLER),
  roCol(973, 'frequency', 4, '抓取频率', 100, 'center', 'text', SYS_CRAWLER),
  roCol(974, 'crawlTimes', 5, '抓取时间', 160, 'center', 'text', SYS_CRAWLER),
  roCol(975, 'account', 6, '登录账号', 140, 'center', 'text', SYS_CRAWLER),
  roCol(976, 'password', 7, '登录密码', 120, 'center', 'text', SYS_CRAWLER),
  roCol(977, 'crawlerStatus', 8, '状态', 90, 'center', 'tag', SYS_CRAWLER),
  // crawler_list：真实列表列(零偏差)，DynamicTable 读取(frequency/crawlTimes/password 走页面 #col 插槽)
  roCol(1150, 'crawlerCode', 1, '平台编号', 180, 'center', 'text', CRAWLER_LIST),
  roCol(1151, 'crawlerCustomerUnit', 2, '客户单位', null, 'center', 'text', CRAWLER_LIST, 180),
  roCol(82394, 'customerGrade', 2.5, '客户等级', 110, 'center', 'tag', CRAWLER_LIST),
  roCol(1152, 'url', 3, '平台URL', null, 'center', 'text', CRAWLER_LIST, 200),
  roCol(1153, 'keywords', 4, '抓取关键词', null, 'center', 'text', CRAWLER_LIST, 180),
  roCol(1154, 'frequency', 5, '抓取频率', 100, 'center', 'text', CRAWLER_LIST),
  roCol(1155, 'crawlTimes', 6, '抓取时间', null, 'center', 'text', CRAWLER_LIST, 140),
  roCol(1156, 'account', 7, '登录账号', null, 'center', 'text', CRAWLER_LIST, 130),
  roCol(1157, 'password', 8, '登录密码', 100, 'center', 'text', CRAWLER_LIST),
  roCol(1158, 'crawlerStatus', 9, '状态', 90, 'center', 'tag', CRAWLER_LIST),
  // 线索数：读取时按线索的来源平台编号实时统计（只读派生列）
  roCol(2263, 'clueCount', 10, '线索数', 90, 'center', 'text', CRAWLER_LIST),
  roCol(1159, 'createTime', 11, '创建时间', 170, 'center', 'text', CRAWLER_LIST),
  roCol(1160, 'updateTime', 12, '更新时间', 170, 'center', 'text', CRAWLER_LIST),
  // —— 合同管理/归档记录信息：可编排主体列 ——
  roCol(990, 'contractCode', 1, '合同编号', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(991, 'contractName', 2, '合同名称', 180, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(992, 'archiveCustomerName', 3, '所属客户', 160, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1923, 'archiveType', 4, '归档类型', 100, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(993, 'archivistName', 5, '归档人', 120, 'center', 'text', CONTRACT_ARCHIVE),
  // 原件：归档编号 / 存放位置 / 原件数量 / 是否复印件 / 未复印原因 / 备注
  roCol(997, 'archiveNo', 6, '归档编号', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(998, 'location', 7, '存放位置', 140, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(995, 'paperCount', 8, '原件数量', 90, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1928, 'copyFlag', 9, '是否复印件', 100, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1929, 'copyReason', 10, '未复印原因', 200, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(999, 'remark', 11, '备注', 200, 'center', 'text', CONTRACT_ARCHIVE),
  // 扫描件：扫描件附件（详情走 #detail 插槽渲染附件列表）
  roCol(1930, 'attachments', 12, '扫描件附件', 200, 'center', 'text', CONTRACT_ARCHIVE),
  roCol(1002, 'archiveTime', 13, '归档时间', 160, 'center', 'text', CONTRACT_ARCHIVE),
  // —— 客户详情/关键人列表：可编排主体列（无 id 前置，时间为尾部固定列）——
  // —— 客户详情/关键人信息Tab列表(rel_keyperson,KeyPersonTab真实16列,默认尺寸有stripe)：attitude/status可空条件色走插槽,交付项目派生列走插槽,操作走#actions ——
  roCol(1020, 'keyPersonName', 1, '姓名', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1508, 'approvalStatus', 2, '审批状态', 120, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1021, 'category', 3, '所属类别', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1022, 'keyPersonDept', 4, '所在部门', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1023, 'title', 5, '职务层级', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1024, 'keyPersonPhone', 6, '联系电话', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1025, 'attitude', 7, '认可度', 100, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1026, 'personality', 8, '性格类型', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 100),
  roCol(1027, 'hobby', 9, '个人爱好', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 120),
  roCol(1028, 'birthday', 10, '生日', 110, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1029, 'creatorName', 11, '录入人', 90, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1030, 'creatorDept', 12, '录入部门', null, 'center', 'text', CUSTOMER_REL_KEYPERSON, 100),
  roCol(1031, 'keyPersonStatus', 13, '状态', 80, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(
    1505,
    'deliveryProjectCount',
    14,
    '交付项目',
    100,
    'center',
    'text',
    CUSTOMER_REL_KEYPERSON
  ),
  roCol(1506, 'createTime', 15, '创建时间', 160, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  roCol(1507, 'updateTime', 16, '更新时间', 160, 'center', 'text', CUSTOMER_REL_KEYPERSON),
  // —— 招投标管理/立项分配信息：可编排主体列（id 固定前置，时间为尾部固定列）——
  roCol(1040, 'opportunityName', 1, '商机名称', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1041, 'assignCustomerName', 2, '所属客户', 160, 'center', 'text', BIDDING_ASSIGN),
  roCol(81008, 'customerGrade', 2.5, '客户等级', 110, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1042, 'contactName', 3, '联系人姓名', 110, 'center', 'text', BIDDING_ASSIGN),
  roCol(1043, 'contactPhone', 4, '联系人电话', 130, 'center', 'text', BIDDING_ASSIGN),
  roCol(1044, 'biddingAssignContactAddress', 5, '联系地址', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1045, 'businessRegion', 6, '业务区域', 120, 'center', 'text', BIDDING_ASSIGN),
  // 行业线不属于商机（用户 2026-12-09 确认），立项分配信息不再编排「所属行业线」
  roCol(1047, 'stage', 8, '商机状态', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1048, 'opportunitySource', 9, '商机来源', 130, 'center', 'text', BIDDING_ASSIGN),
  roCol(1049, 'leadLevel', 10, '商机等级', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1050, 'businessTypes', 11, '项目类型', 140, 'center', 'text', BIDDING_ASSIGN),
  roCol(1051, 'biddingAssignBudget', 12, '商机金额(万元)', 130, 'center', 'amount', BIDDING_ASSIGN),
  roCol(1053, 'businessRegions', 13, '项目服务/施工地点', 180, 'center', 'text', BIDDING_ASSIGN),
  roCol(1054, 'relatedTenderUrl', 14, '招投标项目', 180, 'center', 'text', BIDDING_ASSIGN),
  // 注：不含商机负责人 ownerName——与「投标负责人」biddingAssigneeName 语义重复，已合并为单列
  roCol(1057, 'creatorName', 15, '创建人', 100, 'center', 'text', BIDDING_ASSIGN),
  roCol(1058, 'assignStatus', 16, '分配状态', 100, 'center', 'tag', BIDDING_ASSIGN),
  roCol(1059, 'biddingAssigneeName', 17, '投标负责人', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1060, 'biddingAssignStatus', 18, '立项分配状态', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1066, 'biddingName', 19, '立项名称', null, 'center', 'text', BIDDING_ASSIGN, 200),
  roCol(1061, 'voidReason', 20, '作废原因', 200, 'center', 'text', BIDDING_ASSIGN),
  roCol(1063, 'crawlerPlatform', 21, '爬取平台', 120, 'center', 'text', BIDDING_ASSIGN),
  roCol(1064, 'crawlerKeywords', 22, '爬取关键词', 140, 'center', 'text', BIDDING_ASSIGN),
  roCol(1065, 'nextFollowTime', 23, '下次跟进', 160, 'center', 'text', BIDDING_ASSIGN),
  // —— 客户管理/客户档案主列表：可编排主体列（name 链接列+操作列走页面插槽，不在此配置）——
  roCol(1100, 'customerCode', 1, '客户编号', 180, 'center', 'text', CUSTOMER_LIST),
  roCol(1101, 'customerName', 2, '客户名称', null, 'center', 'text', CUSTOMER_LIST, 200),
  roCol(1108, 'customerStatus', 4, '客户状态', 90, 'center', 'tag', CUSTOMER_LIST),
  roCol(1107, 'customerGrade', 5, '客户等级', 95, 'center', 'tag', CUSTOMER_LIST),
  roCol(82392, 'approvalStatus', 5.5, '审批状态', 120, 'center', 'text', CUSTOMER_LIST),
  roCol(1103, 'taxNumber', 6, '客户税号', 180, 'center', 'text', CUSTOMER_LIST),
  roCol(1104, 'category', 7, '所属类别', 90, 'center', 'text', CUSTOMER_LIST),
  roCol(1105, 'industryLine', 8, '行业线', 100, 'center', 'text', CUSTOMER_LIST),
  roCol(1106, 'customerType', 9, '客户类型', 90, 'center', 'text', CUSTOMER_LIST),
  roCol(1109, 'customerSource', 10, '客户来源', 140, 'center', 'text', CUSTOMER_LIST),
  roCol(1110, 'departmentName', 11, '所属部门', null, 'center', 'text', CUSTOMER_LIST, 120),
  // 所属部门编码：与上一列成对，mock 读取时按 departmentId 反查部门档案 code 派生
  roCol(1795, 'departmentCode', 12, '部门编码', 170, 'center', 'text', CUSTOMER_LIST),
  roCol(1111, 'parentName', 13, '上级客户', null, 'center', 'text', CUSTOMER_LIST, 160),
  // 上级客户编号：与上一列成对，mock 读取时按 parentId 反查客户档案 code 派生（顶层客户为空）
  roCol(1773, 'parentCode', 14, '上级客户编号', 170, 'center', 'text', CUSTOMER_LIST),
  roCol(1112, 'customerOwnerName', 15, '客户经理', 110, 'center', 'text', CUSTOMER_LIST),
  // 协同归属：mock 读取时按 assignees 反查人员/部门名称拼成文本（部门带「（部门）」后缀）
  roCol(2267, 'assigneesText', 16, '协同归属', null, 'center', 'text', CUSTOMER_LIST, 180),
  roCol(2305, 'deliveryOwnerNames', 17, '交付负责人', null, 'center', 'text', CUSTOMER_LIST, 180),
  roCol(1113, 'createTime', 19, '创建时间', 160, 'center', 'text', CUSTOMER_LIST),
  roCol(1114, 'updateTime', 20, '更新时间', 160, 'center', 'text', CUSTOMER_LIST),
  // —— 组织架构/部门管理树形主列表：name 为树形首列，操作列走页面插槽不在此配置 ——
  roCol(1170, 'departmentName', 1, '部门名称', null, 'center', 'text', ORG_DEPT_LIST, 200),
  // 部门编码（BM-年月-流水-校验位）：各模块「所属部门」列配套展示的编号，此处是其出处
  roCol(1784, 'departmentCode', 2, '部门编码', 180, 'center', 'text', ORG_DEPT_LIST),
  roCol(1171, 'type', 3, '类型', 100, 'center', 'tag', ORG_DEPT_LIST),
  roCol(1172, 'leader', 4, '负责人', 120, 'center', 'text', ORG_DEPT_LIST),
  roCol(1173, 'orderNum', 5, '排序', 100, 'center', 'text', ORG_DEPT_LIST),
  roCol(1174, 'createTime', 6, '创建时间', 180, 'center', 'text', ORG_DEPT_LIST),
  roCol(1175, 'updateTime', 7, '更新时间', 180, 'center', 'text', ORG_DEPT_LIST),
  // —— 权限管理/菜单管理树形主列表：name 为树形首列，icon/isShow 走页面插槽渲染 ——
  roCol(1176, 'menuName', 1, '菜单名称', null, 'center', 'text', PERM_MENU_LIST, 200),
  roCol(1177, 'type', 2, '类型', 100, 'center', 'tag', PERM_MENU_LIST),
  roCol(1178, 'icon', 3, '图标', 80, 'center', 'text', PERM_MENU_LIST),
  roCol(1179, 'perms', 4, '权限标识', 200, 'center', 'text', PERM_MENU_LIST),
  roCol(1180, 'orderNum', 5, '排序', 100, 'center', 'text', PERM_MENU_LIST),
  roCol(1181, 'createTime', 6, '创建时间', 180, 'center', 'text', PERM_MENU_LIST),
  roCol(1182, 'updateTime', 7, '更新时间', 180, 'center', 'text', PERM_MENU_LIST),
  roCol(1183, 'isShow', 8, '显示', 100, 'center', 'text', PERM_MENU_LIST),
  // —— 组织架构/用户管理扁平多选列表：name 固定左列；department/position/role/phone/status 走页面插槽 ——
  roCol(1184, 'userName', 1, '姓名', 120, 'center', 'text', ORG_USER_LIST, null, 'left'),
  // 工号（GH-年月-流水-校验位）：各模块负责人/创建人列配套展示的编号，此处是其出处。
  // 与账号 username 并存不冗余——username 是登录凭据（可改），工号是对外标识（不可改）
  roCol(1785, 'userCode', 2, '工号', 180, 'center', 'text', ORG_USER_LIST),
  roCol(1185, 'username', 3, '账号', 120, 'center', 'text', ORG_USER_LIST),
  roCol(1186, 'userDept', 4, '所属部门', null, 'center', 'text', ORG_USER_LIST, 160),
  roCol(1187, 'position', 5, '岗位', 120, 'center', 'text', ORG_USER_LIST),
  roCol(1188, 'role', 6, '角色', 140, 'center', 'text', ORG_USER_LIST),
  roCol(1189, 'userMobile', 7, '手机号', 130, 'center', 'text', ORG_USER_LIST),
  roCol(1190, 'userStatus', 8, '状态', 100, 'center', 'text', ORG_USER_LIST),
  roCol(1191, 'createTime', 9, '创建时间', 180, 'center', 'text', ORG_USER_LIST),
  roCol(1192, 'updateTime', 10, '更新时间', 180, 'center', 'text', ORG_USER_LIST),
  // —— 商机管理主列表：name(链接)/stage(标签)/source(映射)/leadLevel(条件标签)/businessTypes(多值)/ownerName(公海池兜底)/nextFollowTime(逾期高亮) 走页面插槽 ——
  roCol(1193, 'opportunityCode', 1, '商机编号', 180, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1194, 'opportunityName', 2, '商机名称', null, 'center', 'text', OPPORTUNITY_LIST, 220),
  roCol(1195, 'customerName', 3, '所属客户', null, 'center', 'text', OPPORTUNITY_LIST, 180),
  roCol(2460, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', OPPORTUNITY_LIST),
  roCol(2462, 'ownerDeptName', 11.5, '负责人所属部门', 140, 'center', 'text', OPPORTUNITY_LIST),
  // 客户编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生
  roCol(1770, 'customerCode', 4, '客户编号', 170, 'center', 'text', OPPORTUNITY_LIST),
  roCol(2269, 'convertStatus', 5, '转化状态', 110, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1196, 'stage', 6, '商机状态', 100, 'center', 'tag', OPPORTUNITY_LIST),
  roCol(1197, 'opportunitySource', 7, '商机来源', 120, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1198, 'leadLevel', 8, '商机等级', 90, 'center', 'tag', OPPORTUNITY_LIST),
  roCol(1199, 'businessTypes', 9, '项目类型', 150, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1200, 'opportunityBudget', 10, '商机金额(万元)', 140, 'center', 'amount', OPPORTUNITY_LIST),
  roCol(1201, 'opportunityOwnerName', 11, '负责人', 110, 'center', 'text', OPPORTUNITY_LIST),
  // 负责人工号：与上一列成对，mock 读取时按 ownerId 反查用户档案 code 派生（公海池商机为空）
  roCol(1786, 'ownerCode', 12, '负责人工号', 170, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1202, 'creatorName', 13, '创建人', 110, 'center', 'text', OPPORTUNITY_LIST),
  // 创建人工号：与上一列成对，mock 读取时按 creatorId 反查用户档案 code 派生
  roCol(1787, 'creatorCode', 14, '创建人工号', 170, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1203, 'nextFollowTime', 15, '下次跟进', 160, 'center', 'text', OPPORTUNITY_LIST),
  roCol(2245, 'recentFollowTime', 16, '最近跟进时间', 160, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1204, 'createTime', 17, '创建时间', 160, 'center', 'text', OPPORTUNITY_LIST),
  roCol(1205, 'updateTime', 18, '更新时间', 160, 'center', 'text', OPPORTUNITY_LIST),

  roCol(1751, 'voidReason', 18, '作废原因', 200, 'center', 'text', OPPORTUNITY_LIST),

  // —— 合同管理主列表：name(链接)/status(标签)/expiryDate(可空日期,透传保留空白) 走页面插槽 ——
  // 合同ID 与合同编号合并为单一标识列：数字 id 退回内部主键（详情跳转/外键），列表只展示业务编号
  roCol(1207, 'contractCode', 1, '合同编号', 180, 'center', 'text', CONTRACT_LIST),
  roCol(1208, 'contractName', 3, '合同名称', null, 'center', 'text', CONTRACT_LIST, 220),
  roCol(1209, 'contractType', 4, '合同类型', 110, 'center', 'text', CONTRACT_LIST),
  // 合同状态（占用已删 1211 的空位 6；位 5 原为已删的起拟方式 1210）
  roCol(1223, 'contractStatus', 6, '合同状态', 110, 'center', 'text', CONTRACT_LIST),
  roCol(82008, 'archiveStatus', 7, '归档状态', 190, 'center', 'text', CONTRACT_LIST),
  roCol(1212, 'renewFlag', 8, '合同新续', 100, 'center', 'text', CONTRACT_LIST),
  roCol(1213, 'customerName', 9, '所属客户', null, 'center', 'text', CONTRACT_LIST, 180),
  // 关联实体编号列紧随其名称列：编号由 mock 读取时按关联 id 反查派生（非快照）
  roCol(1766, 'customerCode', 10, '客户编号', 170, 'center', 'text', CONTRACT_LIST),
  roCol(1436, 'signSubjectName', 11, '我方合同主体', null, 'center', 'text', CONTRACT_LIST, 160),
  roCol(1767, 'signSubjectCode', 12, '我方主体编号', 170, 'center', 'text', CONTRACT_LIST),
  roCol(1214, 'contractAmount', 13, '合同总金额(元)', 150, 'center', 'amount', CONTRACT_LIST),
  roCol(1215, 'grossProfit', 14, '合同预估毛利(元)', 150, 'center', 'amount', CONTRACT_LIST),
  roCol(1217, 'effectiveDate', 16, '生效日期', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1218, 'expiryDate', 17, '到期日期', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1219, 'renewMode', 18, '续签方式', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1220, 'deliveryCategory', 19, '交付类别', null, 'center', 'text', CONTRACT_LIST, 140),
  // 2026-10 字段表重构：需法务审核移出字段表（法务改为审批固定节点），补扫描件归档/交付部门/市场人员
  roCol(1222, 'archiveOriginal', 21, '是否原件归档', 120, 'center', 'text', CONTRACT_LIST),
  roCol(1919, 'archiveScan', 22, '是否扫描件归档', 130, 'center', 'text', CONTRACT_LIST),
  roCol(1920, 'deliveryDeptNames', 24, '交付部门', null, 'center', 'text', CONTRACT_LIST, 160),
  roCol(1921, 'marketUserName', 25, '市场人员', 110, 'center', 'text', CONTRACT_LIST),
  // 归档人紧跟市场人员：mock 读取时按 archivistId 反查人员档案姓名派生
  roCol(1927, 'archivistName', 25.5, '归档人', 110, 'center', 'text', CONTRACT_LIST),
  roCol(1224, 'contractHandlerName', 26, '合同经办人', 110, 'center', 'text', CONTRACT_LIST),
  // 经办人工号：与上一列成对，mock 读取时按 ownerId 反查用户档案 code 派生
  roCol(1788, 'ownerCode', 27, '经办人工号', 170, 'center', 'text', CONTRACT_LIST),
  roCol(1225, 'createTime', 28, '创建时间', 160, 'center', 'text', CONTRACT_LIST),
  roCol(1226, 'updateTime', 29, '更新时间', 160, 'center', 'text', CONTRACT_LIST),
  // —— 招投标管理主列表：name(链接)/budget(0→-特殊逻辑)/bidDeadline(临近高亮) 走页面插槽，status 走 tagMaps ——
  roCol(1227, 'biddingCode', 1, '项目编号', 180, 'center', 'text', BIDDING_LIST),
  roCol(1228, 'biddingProjectName', 2, '项目名称', null, 'center', 'text', BIDDING_LIST, 220),
  // 项目状态（立项审批）紧随项目名称（用户指定位置），tag 配色由页面 tagMaps 注入
  roCol(2040, 'approvalStatus', 3, '项目状态', 100, 'center', 'tag', BIDDING_LIST),
  roCol(1229, 'customerName', 4, '所属客户', null, 'center', 'text', BIDDING_LIST, 180),
  roCol(2461, 'customerGrade', 4.5, '客户等级', 110, 'center', 'tag', BIDDING_LIST),
  roCol(1230, 'createType', 5, '立项方式', 100, 'center', 'text', BIDDING_LIST),
  // 创建方式（常规创建/快捷创建）紧随立项方式：orderNum 与标的性质同为 6，
  // 排序是稳定排序，同序按数组先后，故排在标的性质之前（避免整体后移 1844 起的十余列序号）
  roCol(2231, 'createMode', 6, '创建方式', 100, 'center', 'text', BIDDING_LIST),
  // 标的性质紧跟立项方式：两者同为立项维度的分类（怎么来的 / 是不是延续业绩）
  roCol(1844, 'bidType', 6, '标的性质', 100, 'center', 'text', BIDDING_LIST),
  // 原合同名称与编号成对紧随标的性质：续标才有值，新标为空→引擎渲染 '-'。
  // 名称取快照 originalContractName（合同改名不影响立项当时的事实），
  // 编号由 mock 读取时按 originalContractId 反查合同档案 code 派生
  roCol(1845, 'originalContractName', 7, '原合同名称', null, 'center', 'text', BIDDING_LIST, 180),
  roCol(1846, 'originalContractCode', 8, '原合同编号', 170, 'center', 'text', BIDDING_LIST),
  roCol(1231, 'bidResult', 9, '投标结果', 100, 'center', 'tag', BIDDING_LIST),
  roCol(1232, 'biddingBudget', 10, '项目预算(万元)', 130, 'center', 'amount', BIDDING_LIST),
  roCol(1233, 'projectType', 11, '项目类型', 130, 'center', 'text', BIDDING_LIST),
  roCol(1234, 'biddingRegion', 12, '所属地区', 120, 'center', 'text', BIDDING_LIST),
  roCol(1235, 'marketOwner', 13, '市场负责人', 110, 'center', 'text', BIDDING_LIST),
  roCol(1236, 'bidDeadline', 14, '投标截止时间', 170, 'center', 'text', BIDDING_LIST),
  roCol(1237, 'openTime', 15, '开标时间', 170, 'center', 'text', BIDDING_LIST),
  roCol(1238, 'announceTime', 16, '公告发布时间', 150, 'center', 'text', BIDDING_LIST),
  roCol(1239, 'industryLine', 17, '行业线', 110, 'center', 'text', BIDDING_LIST),
  roCol(1240, 'biddingOwnerName', 18, '投标负责人', 110, 'center', 'text', BIDDING_LIST),
  // 投标负责人工号：与上一列成对，mock 读取时按 ownerId 反查用户档案 code 派生
  roCol(1789, 'ownerCode', 19, '负责人工号', 170, 'center', 'text', BIDDING_LIST),
  roCol(2228, 'deliveryOwnerName', 20, '交付负责人', 110, 'center', 'text', BIDDING_LIST),
  roCol(1241, 'createTime', 21, '创建时间', 160, 'center', 'text', BIDDING_LIST),
  roCol(1242, 'updateTime', 22, '更新时间', 160, 'center', 'text', BIDDING_LIST),
  // —— 线索列表：编号/客户单位(链接)/转化状态(convertStatus派生)/客户单位编号/地区/详情/来源/关联来源/有效性/关联商机/负责人/创建人/时间 ——
  // 关联实体与人员编号列紧随其名称列（客户单位编号/负责人工号/创建人工号），均由 mock 读取时反查派生
  // 转化状态与关联商机紧随有效性：三列同属线索状态语义应相邻，创建人/时间等元信息列留在尾部
  // 列表恒为已分配线索（待分配走待分配页），与商机列表一致不展示分配状态列
  // 字段与顺序与「线索详情」编排对齐：详情有「客户单位」列，列表同步补齐。
  roCol(1243, 'clueCode', 1, '线索编号', 180, 'center', 'text', CLUE_LIST),
  roCol(1244, 'customerUnitName', 2, '所属客户', null, 'center', 'text', CLUE_LIST, 180),
  roCol(81001, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', CLUE_LIST),
  // 转化状态紧随客户单位：未转化/审批中/已驳回/已转商机
  roCol(1253, 'convertStatus', 4, '转化状态', 120, 'center', 'text', CLUE_LIST),
  // 客户单位编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生。
  // 配套的是客户单位，编号由关联客户档案反查得到。
  roCol(1768, 'customerUnitCode', 5, '客户单位编号', 170, 'center', 'text', CLUE_LIST),
  // 地区列无真实 prop，dictCode=regionPath 供插槽 formatClueRegion 渲染
  roCol(1245, 'regionPath', 6, '区域', null, 'center', 'text', CLUE_LIST, 140),
  roCol(1246, 'detail', 7, '线索详情', null, 'center', 'text', CLUE_LIST, 240),
  roCol(1247, 'clueSource', 8, '线索来源', null, 'center', 'text', CLUE_LIST, 180),
  // 关联来源列无真实 prop，dictCode=sourceRef 供插槽渲染：合同到期→合同编号/名称链接，投标未中标→项目编号/名称链接，可点击跳转
  roCol(1544, 'sourceRef', 9, '关联合同/项目', null, 'center', 'text', CLUE_LIST, 200),
  // 有效性状态：validStatus 走 tagMaps(clueValidStatusMap)，展示有效/无效（替代删除的作废态）
  // 使用独立位置 ID，避免字段编排增删改时误命中其他字段
  roCol(1597, 'validStatus', 10, '有效性', 100, 'center', 'tag', CLUE_LIST),
  // 关联商机列无真实 prop，dictCode=convertedOpportunity 供插槽渲染「商机名称（SJ-编号）」链接，可点击跳商机详情
  // 仅主列表编排此列：待分配页过滤掉 converted 线索、公海池要求无负责人，两处永远取不到值
  roCol(1763, 'convertedOpportunity', 11, '关联商机', null, 'center', 'text', CLUE_LIST, 220),
  roCol(1249, 'clueOwnerName', 12, '负责人', 110, 'center', 'text', CLUE_LIST),
  roCol(2465, 'ownerDeptName', 12.5, '负责人所属部门', 140, 'center', 'text', CLUE_LIST),
  // 负责人工号：与上一列成对，mock 读取时按 ownerId 反查用户档案 code 派生
  roCol(1790, 'ownerCode', 13, '负责人工号', 170, 'center', 'text', CLUE_LIST),
  roCol(1250, 'creatorName', 14, '创建人', 110, 'center', 'text', CLUE_LIST),
  // 创建人工号：与上一列成对，mock 读取时按 creatorId 反查用户档案 code 派生
  roCol(1791, 'creatorCode', 15, '创建人工号', 170, 'center', 'text', CLUE_LIST),
  roCol(1251, 'createTime', 16, '创建时间', 160, 'center', 'text', CLUE_LIST),
  roCol(2244, 'recentFollowTime', 17, '最近跟进时间', 160, 'center', 'text', CLUE_LIST),
  roCol(2323, 'contactName', 18, '联系人姓名', 130, 'center', 'text', CLUE_LIST),
  roCol(2324, 'contactPhone', 19, '联系人电话', 150, 'center', 'text', CLUE_LIST),
  roCol(2325, 'contactAddress', 20, '联系人地址', 220, 'center', 'text', CLUE_LIST),
  roCol(1252, 'updateTime', 21, '更新时间', 160, 'center', 'text', CLUE_LIST),
  // —— 拜访列表 17 列：按真实表格视觉顺序；customerGrade/attachments/todoList 走插槽 ——
  roCol(1254, 'visitCode', 1, '拜访编号', 180, 'center', 'text', VISIT_LIST),
  roCol(1255, 'visitDate', 2, '拜访日期', 110, 'center', 'text', VISIT_LIST),
  roCol(1256, 'applicant', 3, '申请人', 90, 'center', 'text', VISIT_LIST),
  roCol(1257, 'applicantDept', 4, '申请部门', null, 'center', 'text', VISIT_LIST, 110),
  roCol(2490, 'visibility', 4.5, '可见范围', 135, 'center', 'text', VISIT_LIST),
  roCol(1258, 'customerName', 5, '所属客户', null, 'center', 'text', VISIT_LIST, 180),
  // 客户编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生
  roCol(1774, 'customerCode', 6, '客户编号', 170, 'center', 'text', VISIT_LIST),
  roCol(1259, 'parentCustomer', 7, '上级客户', null, 'center', 'text', VISIT_LIST, 150),
  roCol(1260, 'subCustomers', 8, '下级客户', null, 'center', 'text', VISIT_LIST, 150),
  // 客户等级：有值走带色 tag、空值走纯文本 '-'，走 #col 插槽保留 v-if/v-else
  roCol(1261, 'customerGrade', 9, '客户等级', 90, 'center', 'text', VISIT_LIST),
  roCol(1262, 'keyContact', 10, '客户关键人', 100, 'center', 'text', VISIT_LIST),
  roCol(1263, 'contactDept', 11, '所在部门', null, 'center', 'text', VISIT_LIST, 120),
  roCol(1264, 'jobLevel', 12, '职务层级', 90, 'center', 'text', VISIT_LIST),
  roCol(1265, 'visitMethod', 13, '拜访方式', 100, 'center', 'text', VISIT_LIST),
  roCol(1266, 'communication', 14, '沟通内容', null, 'center', 'text', VISIT_LIST, 200),
  roCol(1267, 'createTime', 15, '创建时间', 160, 'center', 'text', VISIT_LIST),
  roCol(1268, 'updateTime', 16, '更新时间', 160, 'center', 'text', VISIT_LIST),
  // 附件/待办：计数派生列（无真实标量 prop），走 #col 插槽渲染「N 个 / N 项」
  roCol(1269, 'attachments', 17, '附件', 80, 'center', 'text', VISIT_LIST),
  roCol(1270, 'todoList', 18, 'TO DO清单', 100, 'center', 'text', VISIT_LIST),
  roCol(2453, 'overdue', 19, '超时状态', 100, 'center', 'text', VISIT_LIST),
  // —— 投标费用页-费用表：按 2026-10-16 字段表逐列排序；applyStatus/payoutStatus/voidStatus 走插槽标签，金额走引擎amount ——
  // 原 关联项目编号/当前到期日/费用状态/更新时间 四列不在新字段表内，已移出列表（字段数据保留）
  roCol(1271, 'feeCode', 1, '费用申请ID', 180, 'center', 'text', FEE_LIST),
  roCol(1272, 'biddingName', 2, '关联招投标项目', null, 'center', 'text', FEE_LIST, 220),
  roCol(2115, 'projectCategory', 3, '项目类别', 100, 'center', 'text', FEE_LIST),
  // 费用申请状态 / 出款状态：紧跟项目类别（用户要求）
  roCol(2125, 'applyStatus', 4, '费用申请状态', 120, 'center', 'text', FEE_LIST),
  roCol(2126, 'payoutStatus', 5, '出款状态', 130, 'center', 'text', FEE_LIST),
  // 是否作废：紧跟出款状态（用户要求）；读取时按作废申请派生（费用不提供删除，统一作废审批），
  // 标签走页面 #col:voidStatus 插槽
  roCol(2019, 'voidStatus', 6, '是否作废', 100, 'center', 'text', FEE_LIST),
  // 拆分关系排在是否作废之后：读取时按 sourceFeeId 派生；拆分类型走插槽标签，
  // 关联费用ID 拆出费用指回源费用、源费用列出拆出费用，走插槽可点开详情
  roCol(2148, 'splitType', 7, '拆分类型', 100, 'center', 'text', FEE_LIST),
  roCol(2149, 'relatedFeeCodes', 8, '关联费用ID', 200, 'center', 'text', FEE_LIST),
  roCol(2116, 'businessSegment', 9, '投标负责人部门', 130, 'center', 'text', FEE_LIST),
  roCol(2117, 'businessType', 10, '业务类型', 160, 'center', 'text', FEE_LIST),
  roCol(2118, 'industryLine', 11, '行业线', 100, 'center', 'text', FEE_LIST),
  roCol(1273, 'feeType', 12, '费用类型', 110, 'center', 'text', FEE_LIST),
  roCol(2120, 'approveTime', 13, '审核通过时间', 170, 'center', 'text', FEE_LIST),
  roCol(1278, 'createTime', 14, '申请时间', 170, 'center', 'text', FEE_LIST),
  roCol(2121, 'applyDeptName', 15, '申请部门', 150, 'center', 'text', FEE_LIST),
  roCol(1277, 'feeApplicant', 16, '发起人', 100, 'center', 'text', FEE_LIST),
  roCol(2122, 'payerUnit', 17, '出款单位', 150, 'center', 'text', FEE_LIST),
  roCol(2123, 'expectedRefundDate', 18, '预计回款时间', 120, 'center', 'text', FEE_LIST),
  roCol(2124, 'payeeAccount', 19, '收款账户', 200, 'center', 'text', FEE_LIST),
  roCol(1274, 'feeAmount', 20, '申请金额(含税)', 130, 'center', 'amount', FEE_LIST),
  roCol(2127, 'transferFeeType', 21, '转费用类型', 110, 'center', 'text', FEE_LIST),
  roCol(2128, 'transferredAmount', 22, '已转金额(含税)', 130, 'center', 'amount', FEE_LIST),
  roCol(2129, 'lastTransferTime', 23, '最后结转时间', 170, 'center', 'text', FEE_LIST),
  roCol(2130, 'repaidAmount', 24, '还款金额', 120, 'center', 'amount', FEE_LIST),
  roCol(2131, 'lastRepayTime', 25, '最后还款时间', 170, 'center', 'text', FEE_LIST),
  roCol(2132, 'unconfirmedAmount', 26, '未确认金额(含流程中)', 170, 'center', 'amount', FEE_LIST),
  roCol(2133, 'confirmingAmount', 27, '确认流程中金额', 150, 'center', 'amount', FEE_LIST),
  // —— 商机分配 18 列（多选列走引擎selection不占列）：name链接/地域派生/budget(0→-)/source/leadLevel/businessTypes/nextFollowTime走插槽，stage/assignStatus走tagMaps ——
  roCol(1286, 'opportunityCode', 1, '商机编号', 180, 'center', 'text', OPP_PENDING_LIST),
  roCol(1287, 'opportunityName', 2, '商机名称', null, 'center', 'text', OPP_PENDING_LIST, 200),
  roCol(1288, 'customerName', 3, '所属客户', null, 'center', 'text', OPP_PENDING_LIST, 160),
  roCol(81002, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', OPP_PENDING_LIST),
  roCol(2463, 'ownerDeptName', 13.5, '负责人所属部门', 140, 'center', 'text', OPP_PENDING_LIST),
  // 客户编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生
  roCol(1771, 'customerCode', 4, '客户编号', 170, 'center', 'text', OPP_PENDING_LIST),
  // 商机状态：stage 经 stageTagMap 渲染带色标签（与商机列表同源）
  roCol(1732, 'stage', 6, '商机状态', 100, 'center', 'tag', OPP_PENDING_LIST),
  // 商机来源：source 经 sourceMap 映射文案，走插槽
  roCol(1733, 'opportunitySource', 7, '商机来源', 120, 'center', 'text', OPP_PENDING_LIST),
  // 商机等级：leadLevel 有值命中映射渲染带色标签否则占位「-」，走插槽
  roCol(1734, 'leadLevel', 8, '商机等级', 90, 'center', 'tag', OPP_PENDING_LIST),
  // 项目类型：businessTypes 多值枚举拼接文案，走插槽
  roCol(1735, 'businessTypes', 9, '项目类型', 150, 'center', 'text', OPP_PENDING_LIST),
  roCol(1290, 'opportunityBudget', 10, '商机金额(万元)', 140, 'center', 'amount', OPP_PENDING_LIST),
  roCol(1291, 'creatorName', 11, '创建人', 110, 'center', 'text', OPP_PENDING_LIST),
  // 创建人工号：与上一列成对，mock 读取时按 creatorId 反查用户档案 code 派生
  roCol(1792, 'creatorCode', 12, '创建人工号', 170, 'center', 'text', OPP_PENDING_LIST),
  // 负责人：待分配为空显示引擎'-'，已分配显示姓名
  roCol(1724, 'opportunityOwnerName', 13, '负责人', 110, 'center', 'text', OPP_PENDING_LIST),
  // 负责人工号：与上一列成对，待分配（无负责人）时同为空
  roCol(1793, 'ownerCode', 14, '负责人工号', 170, 'center', 'text', OPP_PENDING_LIST),
  // 下次跟进：nextFollowTime 逾期红色高亮，走插槽
  roCol(1736, 'nextFollowTime', 15, '下次跟进', 160, 'center', 'text', OPP_PENDING_LIST),
  // 分配状态：assignStatus 经 assignStatusMap 渲染带色标签
  roCol(1725, 'assignStatus', 16, '分配状态', 100, 'center', 'tag', OPP_PENDING_LIST),
  roCol(1292, 'createTime', 17, '创建时间', 160, 'center', 'text', OPP_PENDING_LIST),
  roCol(1293, 'updateTime', 18, '更新时间', 160, 'center', 'text', OPP_PENDING_LIST),
  // —— 商机公海 8 列：name链接/source映射/budget(0→-)走插槽；createTime列头=创建时间（与详情/其余商机列表同名，消除「进入公海时间」异名） ——
  roCol(1294, 'opportunityCode', 1, '商机编号', 180, 'center', 'text', OPP_SEA_LIST),
  roCol(1295, 'opportunityName', 2, '商机名称', null, 'center', 'text', OPP_SEA_LIST, 220),
  roCol(1296, 'customerName', 3, '所属客户', null, 'center', 'text', OPP_SEA_LIST, 180),
  roCol(81003, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', OPP_SEA_LIST),
  roCol(81010, 'opportunityOwnerName', 3.7, '负责人', 110, 'center', 'text', OPP_SEA_LIST),
  roCol(2464, 'ownerDeptName', 3.75, '负责人所属部门', 140, 'center', 'text', OPP_SEA_LIST),
  // 客户编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生
  roCol(1772, 'customerCode', 4, '客户编号', 170, 'center', 'text', OPP_SEA_LIST),
  roCol(1297, 'opportunitySource', 5, '商机来源', 120, 'center', 'text', OPP_SEA_LIST),
  roCol(1298, 'opportunityBudget', 6, '商机金额(万元)', 140, 'center', 'amount', OPP_SEA_LIST),
  roCol(1299, 'createTime', 7, '创建时间', 160, 'center', 'text', OPP_SEA_LIST),
  roCol(1300, 'updateTime', 8, '更新时间', 160, 'center', 'text', OPP_SEA_LIST),
  // 涉及商机：多行复合单元格（每行=标识+名称+归属说明），居中会让各行左边界随内容宽度参差，
  // 故本列例外走 left（与全系统文本列居中基线的偏离仅限此列）
  // —— 线索分配 17 列：字段与「线索列表」编排全量对齐（汇入客户单位/关联来源/有效性/转化状态+三个配套编号列），额外保留分配页特有的分配状态列 ——
  // customerUnitName链接/regionPath地区派生/sourceRef关联跳转/convertStatus转化状态走插槽；validStatus/assignStatus走tagMaps；customerUnitName/creatorName/updateTime空值走引擎'-'
  roCol(1306, 'clueCode', 1, '线索编号', 180, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1307, 'customerUnitName', 2, '所属客户', null, 'center', 'text', CLUE_PENDING_LIST, 180),
  roCol(81004, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', CLUE_PENDING_LIST),
  // 客户单位编号：与上一列成对（与线索列表同口径），按 customerId 反查客户档案 code 派生
  roCol(1800, 'customerUnitCode', 4, '客户单位编号', 170, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1308, 'regionPath', 5, '区域', null, 'center', 'text', CLUE_PENDING_LIST, 140),
  roCol(1309, 'detail', 6, '线索详情', null, 'center', 'text', CLUE_PENDING_LIST, 240),
  roCol(1310, 'clueSource', 7, '线索来源', null, 'center', 'text', CLUE_PENDING_LIST, 180),
  // 关联来源列无真实 prop，dictCode=sourceRef 供插槽渲染：合同到期→合同链接，投标未中标→项目链接，可点击跳转
  roCol(1729, 'sourceRef', 8, '关联合同/项目', null, 'center', 'text', CLUE_PENDING_LIST, 200),
  // 有效性状态：validStatus 走 tagMaps(clueValidStatusMap)，展示有效/无效
  roCol(1730, 'validStatus', 9, '有效性', 100, 'center', 'tag', CLUE_PENDING_LIST),
  // 负责人：待分配为空显示引擎'-'，已分配显示姓名
  roCol(1726, 'clueOwnerName', 10, '负责人', 110, 'center', 'text', CLUE_PENDING_LIST),
  roCol(2466, 'ownerDeptName', 10.5, '负责人所属部门', 140, 'center', 'text', CLUE_PENDING_LIST),
  // 负责人工号：与上一列成对，待分配（无负责人）时同为空
  roCol(1801, 'ownerCode', 11, '负责人工号', 170, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1311, 'creatorName', 12, '创建人', 110, 'center', 'text', CLUE_PENDING_LIST),
  // 创建人工号：与上一列成对，系统爬虫等非人员账户为空
  roCol(1802, 'creatorCode', 13, '创建人工号', 170, 'center', 'text', CLUE_PENDING_LIST),
  // 分配状态：assignStatus 经 clueAssignStatusMap 渲染带色标签（线索分配页特有列）
  roCol(1727, 'assignStatus', 14, '分配状态', 100, 'center', 'tag', CLUE_PENDING_LIST),
  roCol(1312, 'createTime', 15, '创建时间', 160, 'center', 'text', CLUE_PENDING_LIST),
  roCol(1313, 'updateTime', 16, '更新时间', 160, 'center', 'text', CLUE_PENDING_LIST),
  // 使用派生的 convertStatus 展示审批中/已驳回/已转商机/未转化，避免把 converted 布尔值直接显示为 true/false
  roCol(1731, 'convertStatus', 17, '转化状态', 120, 'center', 'text', CLUE_PENDING_LIST),
  roCol(2329, 'contactName', 18, '联系人姓名', 130, 'center', 'text', CLUE_PENDING_LIST),
  roCol(2330, 'contactPhone', 19, '联系人电话', 150, 'center', 'text', CLUE_PENDING_LIST),
  roCol(2331, 'contactAddress', 20, '联系人地址', 220, 'center', 'text', CLUE_PENDING_LIST),
  // —— 线索公海 7 列：customerUnitName链接/regionPath地区派生走插槽；createTime列头=创建时间（与详情/其余线索列表同名，消除「进入公海时间」异名），updateTime空值走引擎'-' ——
  roCol(1314, 'clueCode', 1, '线索编号', 180, 'center', 'text', CLUE_SEA_LIST),
  roCol(1315, 'customerUnitName', 2, '所属客户', null, 'center', 'text', CLUE_SEA_LIST, 180),
  roCol(81005, 'customerGrade', 2.5, '客户等级', 110, 'center', 'tag', CLUE_SEA_LIST),
  roCol(2467, 'ownerDeptName', 2.75, '负责人所属部门', 140, 'center', 'text', CLUE_SEA_LIST),
  roCol(1316, 'regionPath', 3, '区域', null, 'center', 'text', CLUE_SEA_LIST, 140),
  roCol(1317, 'detail', 4, '线索详情', null, 'center', 'text', CLUE_SEA_LIST, 240),
  roCol(1318, 'clueSource', 5, '线索来源', null, 'center', 'text', CLUE_SEA_LIST, 180),
  roCol(1319, 'createTime', 6, '创建时间', 160, 'center', 'text', CLUE_SEA_LIST),
  roCol(1320, 'updateTime', 7, '更新时间', 160, 'center', 'text', CLUE_SEA_LIST),
  roCol(2332, 'contactName', 8, '联系人姓名', 130, 'center', 'text', CLUE_SEA_LIST),
  roCol(2333, 'contactPhone', 9, '联系人电话', 150, 'center', 'text', CLUE_SEA_LIST),
  roCol(2334, 'contactAddress', 10, '联系人地址', 220, 'center', 'text', CLUE_SEA_LIST),
  // —— 爬虫线索审核 8 列：customerUnitName链接/regionPath派生走插槽，auditStatus走tagMaps；
  // customerUnitName列头=客户单位、source列头=线索来源、createTime列头=创建时间（与详情/其余线索列表同名），updateTime空值走引擎'-' ——
  roCol(1321, 'clueCode', 1, '线索编号', 180, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1322, 'customerUnitName', 2, '所属客户', null, 'center', 'text', CLUE_AUDIT_LIST, 180),
  roCol(81006, 'customerGrade', 2.5, '客户等级', 110, 'center', 'tag', CLUE_AUDIT_LIST),
  roCol(82393, 'clueOwnerName', 2.7, '负责人', 120, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(2468, 'ownerDeptName', 2.75, '负责人所属部门', 140, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1323, 'regionPath', 3, '区域', null, 'center', 'text', CLUE_AUDIT_LIST, 140),
  roCol(1324, 'detail', 4, '线索详情', null, 'center', 'text', CLUE_AUDIT_LIST, 240),
  roCol(1325, 'clueSource', 5, '线索来源', null, 'center', 'text', CLUE_AUDIT_LIST, 180),
  roCol(1326, 'createTime', 6, '创建时间', 160, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1327, 'updateTime', 7, '更新时间', 160, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(1328, 'auditStatus', 8, '审核状态', 100, 'center', 'tag', CLUE_AUDIT_LIST),
  roCol(2335, 'contactName', 9, '联系人姓名', 130, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(2336, 'contactPhone', 10, '联系人电话', 150, 'center', 'text', CLUE_AUDIT_LIST),
  roCol(2337, 'contactAddress', 11, '联系人地址', 220, 'center', 'text', CLUE_AUDIT_LIST),
  // —— 合同归档记录 9 列：归档不走审批，提交即归档，无审批状态/作废列 ——
  roCol(1338, 'archiveContractCode', 1, '合同编号', 180, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1924, 'archiveType', 2, '归档类型', 100, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(
    1339,
    'archiveContractName',
    3,
    '合同名称',
    null,
    'center',
    'text',
    CONTRACT_ARCHIVE_LIST,
    200
  ),
  roCol(
    1340,
    'archiveCustomerName',
    4,
    '所属客户',
    null,
    'center',
    'text',
    CONTRACT_ARCHIVE_LIST,
    160
  ),
  // 客户编号：与上一列成对。归档记录不存 customerId，mock 经 contractId 到合同表二次关联派生
  roCol(1777, 'customerCode', 5, '客户编号', 170, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1341, 'archivistName', 6, '归档人', 120, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1342, 'paperCount', 7, '原件数量', 90, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1343, 'archiveNo', 8, '归档编号', 180, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  roCol(1931, 'archiveTime', 9, '归档时间', 170, 'center', 'text', CONTRACT_ARCHIVE_LIST),
  // —— 无合同报备审批 21 列：images/attachments计数派生列走插槽，status条件tag走插槽；报备单 10 字段列在预计签约后展示 ——
  roCol(1345, 'blankDraftCode', 1, '申请编号', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1346, 'applyContent', 2, '申请内容', null, 'center', 'text', CONTRACT_BLANK_LIST, 240),
  roCol(1347, 'applyItem', 3, '申请事项', 130, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(
    1355,
    'blankDraftApprovalStatus',
    4,
    '审批状态',
    110,
    'center',
    'text',
    CONTRACT_BLANK_LIST
  ),
  roCol(
    1349,
    'expectedSignDate',
    5,
    '合同预计签订时间',
    130,
    'center',
    'text',
    CONTRACT_BLANK_LIST
  ),
  roCol(
    1714,
    'unsignedReason',
    6,
    '未签合同原因',
    null,
    'center',
    'text',
    CONTRACT_BLANK_LIST,
    220
  ),
  roCol(1715, 'businessContent', 7, '业务内容', null, 'center', 'text', CONTRACT_BLANK_LIST, 200),
  roCol(1716, 'ourSignSubject', 8, '我方签约主体', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1717, 'partnerSignSubject', 9, '贵司签约主体', 160, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1718, 'invoiceContent', 10, '开票内容', 180, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1719, 'invoiceTaxRate', 11, '开票税率', 90, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(
    1720,
    'taxMgmtFeeStandard',
    12,
    '税金及管理费标准',
    150,
    'center',
    'text',
    CONTRACT_BLANK_LIST
  ),
  roCol(1721, 'settleMode', 13, '结算模式', 140, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1722, 'needAdvance', 14, '是否垫资', 90, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1723, 'advanceRemark', 15, '垫资备注', null, 'center', 'text', CONTRACT_BLANK_LIST, 160),
  roCol(1348, 'blankApplyDetail', 16, '详细说明', null, 'center', 'text', CONTRACT_BLANK_LIST, 200),
  roCol(1350, 'images', 17, '图片', 80, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1351, 'attachments', 18, '附件', 80, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1352, 'approver', 19, '审批人', 110, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1353, 'applicant', 20, '申请人', 110, 'center', 'text', CONTRACT_BLANK_LIST),
  roCol(1354, 'applyTime', 21, '申请时间', 160, 'center', 'text', CONTRACT_BLANK_LIST),
  // —— 招投标立项分配 11 列：budget走text(原?? '-'无千分位)；biddingAssignStatus默认值+条件tag走插槽；转化时间取biddingConvertTime ——
  // 「投标负责人」取 biddingAssigneeName（被指定去立项的人）：原「招投标负责人」列取的是商机负责人 ownerName，
  // 与本列语义重复且命名易误读为投标负责人，已合并为单列
  roCol(1356, 'opportunityCode', 1, '商机编号', 180, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1357, 'opportunityName', 2, '商机名称', null, 'center', 'text', BIDDING_ASSIGN_LIST, 220),
  // 列头为「所属客户」：与商机、线索各列表统一口径
  roCol(
    1358,
    'assignCustomerName',
    3,
    '所属客户',
    null,
    'center',
    'text',
    BIDDING_ASSIGN_LIST,
    180
  ),
  roCol(81007, 'customerGrade', 3.5, '客户等级', 110, 'center', 'tag', BIDDING_ASSIGN_LIST),
  // 客户编号：与上一列成对，mock 读取时按 customerId 反查客户档案 code 派生
  roCol(1778, 'customerCode', 4, '客户编号', 170, 'center', 'text', BIDDING_ASSIGN_LIST),
  // 列头随字段定义 dictName 为「商机金额(万元)」：本页数据源是商机，与商机各处同口径
  roCol(
    1359,
    'biddingAssignBudget',
    5,
    '商机金额(万元)',
    130,
    'center',
    'text',
    BIDDING_ASSIGN_LIST
  ),
  roCol(1361, 'biddingAssigneeName', 6, '投标负责人', 120, 'center', 'text', BIDDING_ASSIGN_LIST),
  // 投标负责人工号：与上一列成对，mock 读取时按 biddingAssigneeId 反查用户档案 code 派生（未分配时为空）
  roCol(1794, 'biddingAssigneeCode', 7, '负责人工号', 170, 'center', 'text', BIDDING_ASSIGN_LIST),
  // 列头为「立项分配状态」而非「分配状态」：同实体另有商机侧 assignStatus(分配状态)，
  // 该列可作候选列勾出，两列同名会分不清（与 assign_basic 位置同口径）
  roCol(1362, 'biddingAssignStatus', 8, '立项分配状态', 120, 'center', 'text', BIDDING_ASSIGN_LIST),
  roCol(1737, 'biddingName', 9, '立项名称', null, 'center', 'text', BIDDING_ASSIGN_LIST, 200),
  // 立项名称编号：与上一列成对，值是转化出的招投标项目业务编号（按 biddingId 反查派生）
  roCol(1779, 'biddingCode', 10, '立项编号', 170, 'center', 'text', BIDDING_ASSIGN_LIST),
  // 转化时间取 biddingConvertTime（转招投标审批通过时刻），不取 updateTime：指定/改派/立项都会刷新 updateTime
  roCol(1363, 'biddingConvertTime', 11, '转化时间', 160, 'center', 'text', BIDDING_ASSIGN_LIST),
  // —— 合同全景「关联合同清单」子表(related_contract_column,size=small)：amount两位小数无千分位/status字符串tag走插槽 ——
  // 列宽 170 而非主列表的 180：本子表 size=small 字号更小，与客户详情各 Tab 的编号列同档
  roCol(1385, 'contractCode', 1, '合同编号', 170, 'center', 'text', PANORAMA_RELATED_LIST),
  roCol(1386, 'contractName', 2, '合同名称', null, 'center', 'text', PANORAMA_RELATED_LIST, 220),
  roCol(1387, 'contractType', 3, '合同类型', 100, 'center', 'text', PANORAMA_RELATED_LIST),
  roCol(1388, 'contractAmount', 4, '合同总金额(元)', 150, 'center', 'text', PANORAMA_RELATED_LIST),
  // 120：合同状态最长为「扫描件已归档」6 字，90 放不下标签会被截断
  roCol(1389, 'contractStatus', 5, '状态', 120, 'center', 'text', PANORAMA_RELATED_LIST),
  // —— 合同全景「交付项目」子表(delivery_column,size=small)：项目名称自适应撑满；合同编号/金额/日期范围/状态走插槽 ——
  roCol(
    2030,
    'deliveryProjectName',
    1,
    '项目名称',
    null,
    'center',
    'text',
    PANORAMA_DELIVERY_LIST,
    180
  ),
  // 220 而非编号列常规 170：作废合同的编号后还跟一个「已作废」标签，170 会截断编号
  roCol(2031, 'contractCode', 2, '所属合同编号', 220, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(2032, 'businessUnitName', 3, '交付经营单元', 140, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(2033, 'deliveryCategory', 4, '交付类别', 110, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(
    2034,
    'deliveryProjectAmount',
    5,
    '项目金额(元)',
    140,
    'center',
    'text',
    PANORAMA_DELIVERY_LIST
  ),
  roCol(2035, 'managerName', 6, '交付负责人', 100, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(2036, 'serviceHeadcount', 7, '在岗人数', 100, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(2037, 'startDate', 8, '起止日期', 200, 'center', 'text', PANORAMA_DELIVERY_LIST),
  roCol(
    2039,
    'deliveryProjectStatus',
    9,
    '项目状态',
    100,
    'center',
    'text',
    PANORAMA_DELIVERY_LIST
  ),
  // —— 合同详情「续签/顺延」Tab子表(renewal_column,size=small)：renewType/status条件tag走插槽;newName空值走引擎'-' ——
  roCol(1404, 'renewType', 1, '延期方式', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1405, 'newName', 2, '续签合同名称', null, 'center', 'text', CONTRACT_DETAIL_RENEWAL, 180),
  roCol(1406, 'newExpiryDate', 3, '新到期日期', 120, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1407, 'renewalStatus', 4, '状态', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1408, 'applicant', 5, '申请人', 100, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  roCol(1409, 'applyTime', 6, '申请时间', 160, 'center', 'text', CONTRACT_DETAIL_RENEWAL),
  // —— 招投标详情「竞对信息」Tab子表(competitor_column,size=small)：quote/score/rank数字?? '-'走引擎text;isWin派生标签走插槽 ——
  roCol(1410, 'company', 1, '投标公司', null, 'center', 'text', BIDDING_DETAIL_COMPETITOR, 160),
  roCol(1411, 'quote', 2, '报价(万元)', 110, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1412, 'score', 3, '得分', 80, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1413, 'rank', 4, '排名', 70, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(1414, 'isWin', 5, '是否中标', 90, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(
    1415,
    'competitorRemark',
    6,
    '备注',
    null,
    'center',
    'text',
    BIDDING_DETAIL_COMPETITOR,
    140
  ),
  roCol(2274, 'creatorName', 7, '创建人', 100, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  roCol(2275, 'createTime', 8, '创建时间', 160, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  // 是否作废：读取时按作废申请派生（竞对不提供删除，统一作废审批），标签走页面 #col:voidStatus 插槽
  roCol(2017, 'voidStatus', 9, '是否作废', 100, 'center', 'text', BIDDING_DETAIL_COMPETITOR),
  // 招投标详情「投标费用」Tab 直接复用费用列表位置 bidding_fee/fee_list_column（见 BiddingDetail.vue），
  // 原独立位置 fee_column 无页面消费已删除（id 1416-1418/1420/2018/2253/2254 停用，勿复用）
  // —— 客户详情/关键人交付项目弹窗(delivery_project_column)：size=small有stripe；amount有千分位,合同名/状态/日期范围/进度走插槽 ——
  roCol(
    1421,
    'deliveryProjectName',
    1,
    '项目名称',
    null,
    'center',
    'text',
    DELIVERY_PROJECT_LIST,
    200
  ),
  roCol(1422, 'contractName', 2, '所属合同', null, 'center', 'text', DELIVERY_PROJECT_LIST, 200),
  // 合同编号：与上一列成对独立成列（原先内联在合同名称同格里，改为独立列与全系统口径一致）
  roCol(1805, 'contractCode', 3, '合同编号', 170, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1423, 'deliveryCategory', 4, '交付类别', 120, 'center', 'text', DELIVERY_PROJECT_LIST),
  // 交付项目回源经营单元同一份数据，金额是合同分摊到本项目的部分（元）
  roCol(1425, 'managerName', 6, '交付负责人', 100, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1426, 'deliveryProjectStatus', 7, '项目状态', 90, 'center', 'text', DELIVERY_PROJECT_LIST),
  roCol(1427, 'dateRange', 8, '起止时间', 180, 'center', 'text', DELIVERY_PROJECT_LIST),
  // —— 投标费用/延期记录弹窗(extension_column)：size=small无stripe；status条件tag走插槽 ——
  roCol(1429, 'newDueDate', 1, '申请延期后到期日', 150, 'center', 'text', EXTENSION_LIST),
  roCol(1430, 'reason', 2, '延期原因', null, 'center', 'text', EXTENSION_LIST, 180),
  // 履约保证金审批依据：关联合同，或无法关联的原因 + 附件（投标保证金无此要求，页面按费用类型隐藏）；附件走插槽
  roCol(2223, 'contractName', 3, '关联合同', null, 'center', 'text', EXTENSION_LIST, 180),
  roCol(
    2224,
    'noContractReason',
    4,
    '无法关联合同原因',
    null,
    'center',
    'text',
    EXTENSION_LIST,
    160
  ),
  roCol(2225, 'attachments', 5, '附件', null, 'center', 'text', EXTENSION_LIST, 180),
  roCol(1431, 'feeExtensionStatus', 6, '状态', 90, 'center', 'text', EXTENSION_LIST),
  roCol(1432, 'applyTime', 7, '申请时间', 160, 'center', 'text', EXTENSION_LIST),
  // 负责人工号：与上一列成对，按商机当前 ownerId 反查用户档案 code 派生
  // —— 拜访详情弹窗/TO DO清单(todo_column)：size=small无stripe；index序号列,status/feedback虚拟列走插槽,操作走#actions ——
  // id 改用空闲 1741：原 1436 与合同列表 signSubjectName 撞车（历史遗留），编排 id 须全局唯一
  roCol(1741, 'rowIndex', 1, '序号', 55, 'center', 'index', VISIT_TODO_LIST),
  roCol(1437, 'visitTodoContent', 2, 'TO DO清单', null, 'center', 'text', VISIT_TODO_LIST, 180),
  roCol(1438, 'assignee', 3, '负责人', 90, 'center', 'text', VISIT_TODO_LIST),
  roCol(1439, 'dueDate', 4, '截止时间', 150, 'center', 'text', VISIT_TODO_LIST),
  roCol(1440, 'visitTodoStatus', 5, '状态', 90, 'center', 'text', VISIT_TODO_LIST),
  roCol(1441, 'feedback', 6, '反馈结果', null, 'center', 'text', VISIT_TODO_LIST, 180),
  // id 改用空闲的 1739/1740：原 1545/1546 与证照详情 cldField(1545/1546) 撞车，编排 id 须全局唯一（撞车会致字典管理页误改字段）
  roCol(1739, 'createTime', 7, '创建时间', 150, 'center', 'text', VISIT_TODO_LIST),
  roCol(1740, 'updateTime', 8, '更新时间', 150, 'center', 'text', VISIT_TODO_LIST),
  // —— 客户详情抽屉拜访展开行/TO DO清单(visit_todo_column)：size=small无stripe无操作列；index序号,status/feedback虚拟列走插槽 ——
  roCol(1442, 'rowIndex', 1, '序号', 55, 'center', 'index', CUSTOMER_VISIT_TODO_LIST),
  roCol(
    1443,
    'visitTodoContent',
    2,
    'TO DO清单',
    null,
    'center',
    'text',
    CUSTOMER_VISIT_TODO_LIST,
    160
  ),
  roCol(1444, 'assignee', 3, '负责人', 90, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1445, 'dueDate', 4, '截止时间', 150, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1446, 'visitTodoStatus', 5, '状态', 80, 'center', 'text', CUSTOMER_VISIT_TODO_LIST),
  roCol(1447, 'feedback', 6, '反馈结果', null, 'center', 'text', CUSTOMER_VISIT_TODO_LIST, 200),
  // —— 标书材料库/材料管理主表(material_list_column)：默认尺寸有stripe；categoryName/description兜底,操作走#actions ——
  roCol(1448, 'materialCode', 1, '材料编号', 180, 'center', 'text', MATERIAL_LIST),
  roCol(1449, 'materialName', 2, '材料名称', null, 'center', 'text', MATERIAL_LIST, 200),
  roCol(1450, 'categoryName', 3, '所属分类', 120, 'center', 'text', MATERIAL_LIST),
  roCol(1451, 'fileFormat', 4, '文件格式', 100, 'center', 'text', MATERIAL_LIST),
  roCol(1452, 'fileSize', 5, '文件大小(KB)', 130, 'center', 'text', MATERIAL_LIST),
  roCol(1453, 'materialDescription', 6, '材料说明', null, 'center', 'text', MATERIAL_LIST, 160),
  roCol(1454, 'uploader', 7, '上传人', 110, 'center', 'text', MATERIAL_LIST),
  roCol(1455, 'uploadTime', 8, '上传时间', 160, 'center', 'text', MATERIAL_LIST),
  // —— 标书材料库/上传审核表(material_audit_column)：默认尺寸有stripe；auditStatus条件色/auditRemark兜底走插槽,操作走#actions ——
  roCol(1456, 'materialName', 1, '材料名称', null, 'center', 'text', MATERIAL_AUDIT_LIST, 180),
  roCol(1457, 'categoryName', 2, '所属分类', 110, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1458, 'fileFormat', 3, '文件格式', 100, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1459, 'uploader', 4, '上传人', 100, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1460, 'uploadTime', 5, '上传时间', 160, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1461, 'auditStatus', 6, '审核状态', 100, 'center', 'text', MATERIAL_AUDIT_LIST),
  roCol(1462, 'auditRemark', 7, '驳回理由', null, 'center', 'text', MATERIAL_AUDIT_LIST, 140),
  // —— 标书材料库/借阅申请表(borrow_audit_column)：默认尺寸有stripe；使用时间虚拟列/status条件色/approveRemark兜底走插槽,操作走#actions ——
  // 借阅类型：mock 读取时派生，现仅资质证照（标书材料不设借阅）
  roCol(2255, 'targetTypeName', 1, '借阅类型', 100, 'center', 'text', BORROW_AUDIT_LIST),
  // 借阅对象：证照名（申请时快照）
  roCol(1463, 'licenseName', 2, '借阅对象', null, 'center', 'text', BORROW_AUDIT_LIST, 180),
  // 对象编号：与上一列成对，mock 读取时按 materialId 反查证照编号
  roCol(1806, 'licenseNo', 3, '对象编号', 170, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1464, 'applicant', 4, '申请人', 100, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1465, 'purpose', 5, '借阅用途', null, 'center', 'text', BORROW_AUDIT_LIST, 160),
  roCol(1466, 'useDate', 6, '使用时间', 200, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1467, 'applyTime', 7, '申请时间', 160, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1468, 'materialBorrowStatus', 8, '状态', 90, 'center', 'text', BORROW_AUDIT_LIST),
  roCol(1469, 'approveRemark', 9, '驳回理由', null, 'center', 'text', BORROW_AUDIT_LIST, 120),
  // —— 标书材料库/回收站表(recycle_bin_column)：默认尺寸有stripe；categoryName兜底走插槽,操作走#actions ——
  roCol(1470, 'materialName', 1, '材料名称', null, 'center', 'text', RECYCLE_BIN_LIST, 180),
  roCol(1471, 'categoryName', 2, '所属分类', 110, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1472, 'fileFormat', 3, '文件格式', 100, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1473, 'uploader', 4, '上传人', 100, 'center', 'text', RECYCLE_BIN_LIST),
  roCol(1474, 'deleteTime', 5, '删除时间', 160, 'center', 'text', RECYCLE_BIN_LIST),
  // —— 企业资信库/投标主体列表(basic_list_column)：默认尺寸有stripe含多选;createTime兜底走插槽,操作走#actions ——
  roCol(
    1475,
    'creditArchiveCode',
    1,
    '信用档案编号',
    null,
    'center',
    'text',
    CREDIT_BASIC_LIST,
    180
  ),
  roCol(1476, 'companyName', 2, '公司名称', null, 'center', 'text', CREDIT_BASIC_LIST, 150),
  roCol(1477, 'creditCode', 3, '统一社会信用代码', null, 'center', 'text', CREDIT_BASIC_LIST, 190),
  roCol(1478, 'legalPerson', 4, '法定代表人', null, 'center', 'text', CREDIT_BASIC_LIST, 110),
  roCol(1479, 'registerCapital', 5, '注册资本', null, 'center', 'text', CREDIT_BASIC_LIST, 110),
  roCol(1480, 'financeLeader', 6, '财务负责人', null, 'center', 'text', CREDIT_BASIC_LIST, 110),
  roCol(1481, 'createTime', 7, '创建时间', null, 'center', 'text', CREDIT_BASIC_LIST, 160),
  roCol(1482, 'updateTime', 8, '更新时间', null, 'center', 'text', CREDIT_BASIC_LIST, 160),
  // —— 企业资信库/证照列表(license_list_column)：默认尺寸有stripe含多选;licenseStatus条件色/create-updateTime兜底走插槽,操作走#actions ——
  roCol(1483, 'licenseName', 1, '证照名称', null, 'center', 'text', CREDIT_LICENSE_LIST, 180),
  roCol(1484, 'licenseType', 2, '证照类型', 120, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1485, 'licenseNo', 3, '证照编号', null, 'center', 'text', CREDIT_LICENSE_LIST, 150),
  roCol(1486, 'subjectName', 4, '归属主体', null, 'center', 'text', CREDIT_LICENSE_LIST, 180),
  // 归属主体编号：与上一列成对，mock 读取时按 subjectId 反查合同主体档案 code 派生
  roCol(1780, 'subjectCode', 5, '归属主体编号', 170, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1487, 'validEnd', 6, '有效期截止', 120, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1488, 'licenseStatus', 7, '状态', 100, 'center', 'text', CREDIT_LICENSE_LIST),
  // 负责人：mock 读取时按 ownerId 实时取档案姓名，未设负责人为空；导出列跟随列表自动带上
  roCol(86108, 'ownerName', 7.5, '负责人', 110, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1489, 'createTime', 8, '创建时间', 160, 'center', 'text', CREDIT_LICENSE_LIST),
  roCol(1490, 'updateTime', 9, '更新时间', 160, 'center', 'text', CREDIT_LICENSE_LIST),
  // —— 招投标详情/开标复盘Tab「开标质疑」子表(challenge_column,size=small无stripe)：replyDeadline空值走引擎兜底,status条件色走插槽,操作走#actions ——
  roCol(
    1491,
    'challengeContent',
    1,
    '质疑内容',
    null,
    'center',
    'text',
    BIDDING_CHALLENGE_LIST,
    220
  ),
  roCol(1492, 'submitTime', 2, '提交时间', 160, 'center', 'text', BIDDING_CHALLENGE_LIST),
  roCol(1493, 'replyDeadline', 3, '回复截止', 160, 'center', 'text', BIDDING_CHALLENGE_LIST),
  // 回复状态：待审核显示「未回复」，标签走页面 #col:status 插槽；回复内容在展开行子表(challenge_reply_column)
  roCol(1494, 'challengeReplyStatus', 4, '回复状态', 90, 'center', 'text', BIDDING_CHALLENGE_LIST),
  // 审核人：登记质疑时选择的回复审核人，空值走引擎兜底
  roCol(82405, 'reviewer', 5, '审核人', 100, 'center', 'text', BIDDING_CHALLENGE_LIST),
  roCol(2270, 'creatorName', 6, '创建人', 100, 'center', 'text', BIDDING_CHALLENGE_LIST),
  roCol(2271, 'createTime', 7, '创建时间', 160, 'center', 'text', BIDDING_CHALLENGE_LIST),
  // 是否作废：读取时按作废申请派生（质疑不提供删除，统一作废审批），标签走页面 #col:voidStatus 插槽
  roCol(2020, 'voidStatus', 8, '是否作废', 100, 'center', 'text', BIDDING_CHALLENGE_LIST),
  // —— 开标质疑展开行「回复」子表(challenge_reply_column,size=small无stripe无操作列)：index序号,回复内容/回复状态走插槽 ——
  roCol(82398, 'rowIndex', 1, '序号', 55, 'center', 'index', CHALLENGE_REPLY_LIST),
  roCol(82399, 'replyContent', 2, '回复内容', null, 'center', 'text', CHALLENGE_REPLY_LIST, 200),
  // 回复时间：登记回复时写入，未回复空值走引擎兜底
  roCol(82406, 'replyTime', 3, '回复时间', 160, 'center', 'text', CHALLENGE_REPLY_LIST),
  roCol(82400, 'replyStatus', 4, '回复状态', 90, 'center', 'text', CHALLENGE_REPLY_LIST),
  // —— 招投标详情/开标复盘Tab「改进措施」子表(improvement_column,size=small无stripe)：首列行序号走引擎index ——
  roCol(1495, 'rowIndex', 1, '序号', 60, 'center', 'index', BIDDING_IMPROVEMENT_LIST),
  roCol(1496, 'action', 2, '改进措施', null, 'center', 'text', BIDDING_IMPROVEMENT_LIST, 200),
  roCol(1497, 'improvementOwner', 3, '责任人', 110, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  roCol(1498, 'deadline', 4, '计划完成', 110, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  // 完成状态与完成情况在展开行子表(improvement_done_column)，主表只保留作废状态
  roCol(82003, 'voidStatus', 5, '作废状态', 100, 'center', 'text', BIDDING_IMPROVEMENT_LIST),
  // —— 改进措施展开行「完成情况」子表(improvement_done_column,size=small无stripe无操作列)：index序号,完成情况/完成状态走插槽 ——
  roCol(82401, 'rowIndex', 1, '序号', 55, 'center', 'index', IMPROVE_DONE_LIST),
  roCol(82402, 'completionNote', 2, '完成情况', null, 'center', 'text', IMPROVE_DONE_LIST, 200),
  roCol(82403, 'completedTime', 3, '完成时间', 150, 'center', 'text', IMPROVE_DONE_LIST),
  roCol(82404, 'completed', 4, '完成状态', 90, 'center', 'text', IMPROVE_DONE_LIST),
  // —— 招投标详情/成本测算Tab「版本历史」子表：版本与文件大小由插槽格式化，操作走#actions ——
  roCol(1500, 'version', 1, '版本', 70, 'center', 'text', BIDDING_COST_LIST),
  roCol(1501, 'fileName', 2, '文件名', null, 'center', 'text', BIDDING_COST_LIST, 200),
  roCol(1502, 'fileSize', 3, '大小', 90, 'center', 'text', BIDDING_COST_LIST),
  roCol(
    1513,
    'costEstimateVersionRemark',
    4,
    '版本说明',
    null,
    'center',
    'text',
    BIDDING_COST_LIST,
    180
  ),
  roCol(1503, 'uploader', 5, '上传人', 100, 'center', 'text', BIDDING_COST_LIST),
  roCol(1504, 'uploadTime', 6, '上传时间', 160, 'center', 'text', BIDDING_COST_LIST),
  roCol(82001, 'approvalStatus', 7, '审批状态', 100, 'center', 'text', BIDDING_COST_LIST),
  roCol(
    82002,
    'costEstimateCurrentNode',
    8,
    '当前审批节点',
    150,
    'center',
    'text',
    BIDDING_COST_LIST
  ),
  // —— 招投标详情/招标文件Tab「文件列表」子表(document_column,size=small)：操作走#actions ——
  roCol(1514, 'docType', 1, '文件类型', 110, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(1515, 'fileName', 2, '文件名', null, 'center', 'text', BIDDING_DOCUMENT_LIST, 200),
  // 是否作废：读取时按作废申请派生（否/作废审批中/是），标签走页面 #col:voidStatus 插槽。
  // 紧跟文件名放前列：列多时右侧会横向滚动到固定操作列下面，放末尾一眼看不到
  roCol(2016, 'voidStatus', 3, '是否作废', 100, 'center', 'text', BIDDING_DOCUMENT_LIST),
  // 投标截止/公告发布时间：上传该份文件时填写的快照（项目上的同名字段取最近一次上传值）。
  // 开标时间不在文件上：只在项目基本信息里维护（原 2013 列已删）
  roCol(2012, 'bidDeadline', 4, '投标截止时间', 160, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(2014, 'announceTime', 5, '公告发布时间', 120, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(2015, 'uploader', 6, '上传人', 100, 'center', 'text', BIDDING_DOCUMENT_LIST),
  roCol(1517, 'uploadTime', 7, '上传时间', 160, 'center', 'text', BIDDING_DOCUMENT_LIST),
  // —— 招投标详情/标书Tab卡片内「章节」子表(bid_doc_section_column,size=small)：首列行序号走引擎index,余纯文本 ——
  roCol(1518, 'rowIndex', 1, '序号', 60, 'center', 'index', BIDDING_DOC_SECTION_LIST),
  roCol(
    1519,
    'bidDocSectionName',
    2,
    '章节',
    null,
    'center',
    'text',
    BIDDING_DOC_SECTION_LIST,
    160
  ),
  roCol(1520, 'bidDocSectionOwner', 3, '负责人', 110, 'center', 'text', BIDDING_DOC_SECTION_LIST),
  // —— 系统配置/合同主体信息(subject_basic)：表单字段，三列布局，备注整行；同源驱动表单/导入/导出 ——
  csField(1364, 'subjectName', 1, 1, 8),
  csField(1365, 'registerPlace', 2, 1, 8),
  csField(1366, 'dataCode', 3, 0, 8),
  csField(1367, 'subjectStatus', 4, 1, 8),
  csField(1369, 'financeCode', 6, 0, 8),
  csField(1370, 'extAttr', 7, 0, 8),
  csField(1371, 'subjectRemark', 8, 0, 24),
  // —— 系统配置/合同主体列表(subject_list)：真实列表列(零偏差)，status 走 tagMaps ——
  // 列宽 215 而非其余实体的 180：主体主键来自外部系统（7 位 501xxxx），编号展开到 19 字符，
  // 按 180/16 字符的密度折算需 ~213px，取 215 留余量，避免贴边截断
  roCol(1372, 'contractSubjectCode', 1, '合同主体编号', 215, 'center', 'text', SUBJECT_LIST),
  roCol(1373, 'subjectName', 2, '合同主体', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1374, 'registerPlace', 3, '注册地', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1375, 'dataCode', 4, '数据项代码', null, 'center', 'text', SUBJECT_LIST, 160),
  roCol(1376, 'subjectStatus', 5, '启用状态', 100, 'center', 'tag', SUBJECT_LIST),
  roCol(1378, 'financeCode', 6, '财务编码', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1379, 'subjectRemark', 8, '备注', null, 'center', 'text', SUBJECT_LIST, 180),
  roCol(1380, 'extAttr', 9, '扩展属性', 100, 'center', 'text', SUBJECT_LIST),
  roCol(1381, 'creatorName', 10, '创建人', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1382, 'createTime', 11, '创建时间', 160, 'center', 'text', SUBJECT_LIST),
  roCol(1383, 'updaterName', 12, '修改人', 120, 'center', 'text', SUBJECT_LIST),
  roCol(1384, 'updateTime', 13, '修改时间', 160, 'center', 'text', SUBJECT_LIST),
  // —— 企业资信库/投标主体详情字段（配置驱动详情，title/colSpan 对齐原 handleDetail 硬编码，零偏差）——
  cbdField(1522, 'companyName', 1, '公司名称', 24),
  cbdField(1523, 'creditCode', 2, '统一社会信用代码', 8),
  cbdField(1524, 'legalPerson', 3, '法定代表人', 8),
  cbdField(1525, 'registerCapital', 5, '注册资本', 8),
  cbdField(1526, 'paidCapital', 6, '实缴资本', 8),
  cbdField(1527, 'financeLeader', 4, '财务负责人', 8),
  cbdField(1528, 'director', 10, '董事', 8),
  cbdField(1529, 'supervisor', 11, '监事', 24),
  cbdField(1530, 'registerAddress', 7, '注册地址', 24),
  cbdField(1531, 'officeAddress', 8, '办公地址', 24),
  cbdField(1532, 'businessScope', 9, '经营范围', 24),
  // 系统字段成组置尾：信用档案编号/创建时间/更新时间，与列表列(basic_list_column)保持字段一致
  cbdField(1743, 'creditArchiveCode', 12, '信用档案编号', 8),
  cbdField(1744, 'createTime', 13, '创建时间', 8),
  cbdField(1533, 'updateTime', 14, '更新时间', 8),
  // —— 企业资信库/投标主体详情·分支机构子表列（原 ElTableColumn 无宽度/无对齐=自适应均分+左对齐，零偏差照抄）——
  roCol(1534, 'companyName', 1, '公司名称', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1535, 'registerAddress', 2, '注册地址', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1536, 'leader', 3, '负责人', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1537, 'establishDate', 4, '成立时间', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  roCol(1538, 'province', 5, '所属省份', null, 'center', 'text', CREDIT_BASIC_BRANCH),
  // —— 企业资信库/投标主体详情·财务信息子表列（同上，金额原表无千分位走 text）——
  // 13 个录入项全部展示（比率为录入窗口内的派生值，不入详情）；金额单位为元，与种子数据、录入表头一致
  roCol(1539, 'year', 1, '年度', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1540, 'totalAssets', 2, '资产总额(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(86100, 'currentAssets', 3, '流动资产(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(
    86101,
    'nonCurrentAssets',
    4,
    '非流动资产(元)',
    null,
    'center',
    'text',
    CREDIT_BASIC_FINANCE
  ),
  roCol(1541, 'totalLiabilities', 5, '负债总额(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(
    86102,
    'currentLiabilities',
    6,
    '流动负债(元)',
    null,
    'center',
    'text',
    CREDIT_BASIC_FINANCE
  ),
  roCol(
    86103,
    'nonCurrentLiabilities',
    7,
    '非流动负债(元)',
    null,
    'center',
    'text',
    CREDIT_BASIC_FINANCE
  ),
  roCol(1542, 'revenue', 8, '营业收入(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(86104, 'totalProfit', 9, '利润总额(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(1543, 'netProfit', 10, '净利润(元)', null, 'center', 'text', CREDIT_BASIC_FINANCE),
  roCol(
    86105,
    'operatingCashFlow',
    11,
    '经营现金流净额(元)',
    null,
    'center',
    'text',
    CREDIT_BASIC_FINANCE
  ),
  // 附件列显示文件名；预览与下载在详情「附件资料」区块按年度列出
  roCol(
    86106,
    'auditReportFile',
    12,
    '近三年审计报告',
    null,
    'center',
    'text',
    CREDIT_BASIC_FINANCE
  ),
  roCol(86107, 'taxCertFile', 13, '完税证明', null, 'center', 'text', CREDIT_BASIC_FINANCE),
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
  kpField(1633, 'keyPersonName', 1, 1, 12),
  kpField(1634, 'category', 2, 0, 12),
  kpField(1635, 'keyPersonDept', 3, 1, 12),
  kpField(1636, 'title', 4, 1, 12),
  kpField(1637, 'keyPersonPhone', 5, 1, 12),
  kpField(1638, 'attitude', 6, 0, 12),
  kpField(1639, 'personality', 7, 0, 12),
  kpField(1640, 'birthday', 8, 0, 12),
  kpField(1641, 'keyPersonStatus', 9, 1, 12),
  kpField(1642, 'hobby', 10, 0, 24),
  // —— 拜访记录/待办反馈填写表单（反馈结果必填，附件走插槽）——
  tfField(1643, 'feedback', 1, 1, 24),
  tfField(1644, 'feedbackAttachments', 2, 0, 24),
  // —— 企业资信库/证照详情字段（配置驱动详情，title/colSpan 对齐原 handleDetail 硬编码，状态走 text 纯文本）——
  // id 改用空闲 1742：原 1544 与线索列表 sourceRef 撞车（历史遗留），编排 id 须全局唯一
  cldField(1742, 'licenseName', 2, '证照名称', 24),
  cldField(1545, 'licenseType', 1, '证照类型', 8),
  cldField(1546, 'licenseNo', 3, '证照编号', 8),
  cldField(1547, 'issuer', 4, '发证机关', 24),
  cldField(1548, 'subjectName', 5, '归属主体', 8),
  // 归属主体编号：紧随归属主体，mock 读取时按 subjectId 反查合同主体档案 code 派生。
  // 详情位置(credit_license_detail)与编辑表单位置(credit_license_form)独立，加在此处不污染表单。
  // 上一项 colSpan 由 24 收为半宽（现三列为 8），与归属主体同行成对展示
  cldField(1781, 'subjectCode', 6, '归属主体编号', 8),
  cldField(1549, 'issueDate', 7, '发证日期', 8),
  cldField(1550, 'validStart', 8, '有效期起始', 8),
  cldField(1551, 'validEnd', 9, '有效期截止', 8),
  cldField(1552, 'licenseStatus', 10, '证照状态', 8),
  cldField(1553, 'uploader', 11, '上传人', 8),
  // 负责人紧随上传人：到期提醒待办同时派给创建人与负责人
  cldField(82396, 'ownerName', 12, '负责人', 8),
  // createTime/updateTime 统一为全系统标准「创建时间/更新时间」，与证照列表列及其余模块同名（原「上传时间/最后更新时间」异名已消除）
  cldField(1554, 'createTime', 13, '创建时间', 8),
  cldField(1555, 'updater', 14, '最后更新人', 8),
  cldField(1556, 'updateTime', 15, '更新时间', 8),

  // 标书材料库/材料详情字段（顺序与列宽照 MaterialListPanel.renderDetail 原样）
  // categoryName、fileSize 为派生字段，页面通过 #detail 插槽渲染
  // 系统字段：材料编号,与列表列(material_list_column)保持字段一致，顺序同列表排第 1 项
  mdField(1745, 'materialCode', 1, '材料编号', 8),
  mdField(1557, 'materialName', 2, '材料名称', 24),
  mdField(1558, 'categoryName', 3, '所属分类', 8),
  mdField(1559, 'fileFormat', 4, '文件格式', 8),
  mdField(1560, 'fileSize', 5, '文件大小(KB)', 8),
  mdField(1561, 'uploader', 6, '上传人', 8),
  mdField(1562, 'uploadTime', 7, '上传时间', 24),
  mdField(1563, 'materialDescription', 8, '材料说明', 24),

  // 客户详情/客户需求信息（单列 colSpan24，顺序照 CustomerDetailDrawer 原样）
  // attachments 为 ElTag 列表派生，页面 #detail:attachments 插槽渲染
  cdField(1564, 'hrServiceDemand', 1, '人力资源服务业务需求', 24),
  cdField(1565, 'budgetInfo', 2, '资金预算情况', 24),
  cdField(1566, 'competitionInfo', 3, '竞争情况', 24),
  cdField(1567, 'cooperationInfo', 4, '合作情况', 24),
  cdField(1568, 'attachments', 5, '附件', 24),

  // 招投标详情/开标结果（三列；全部走 #detail 插槽，顺序照 BiddingDetail 原样）
  // 废标/流标原因(条件字段)、备注留在页面 #append，保条件展示与相对顺序
  brField(1569, 'bidResultStatus', 1, '开标结果', 8),
  // 中标标段：一项目可登记多条结果，按标段区分；值取自结果条目，走 #detail:winSection 插槽，后续字段序号相应后移
  brField(2264, 'winSection', 2, '中标标段', 8),
  brField(1570, 'openTime', 3, '开标时间', 8),
  brField(1594, 'projectStartTime', 5, '项目开始时间', 8),
  brField(1595, 'projectEndTime', 6, '项目结束时间', 8),
  brField(1572, 'ourQuote', 7, '我司投标报价', 8),
  brField(1573, 'winRank', 8, '我司排名', 8),
  brField(1574, 'score', 9, '我司得分', 8),
  brField(1575, 'winnerUnit', 10, '中标单位', 8),
  brField(1576, 'winAmount', 11, '中标金额', 8),
  // 实际中标金额紧跟公示中标金额，便于两者对照；后续字段序号相应后移
  brField(1838, 'actualWinAmount', 12, '实际中标金额', 8),
  // 开标一览表：附件，取值本条结果，走 #detail:openSummaryAttachments 插槽
  brField(2265, 'openSummaryAttachments', 16, '开标一览表', 8),
  // 附件：开标相关的其他材料（选填多个），走 #detail:resultAttachments 插槽
  brField(2268, 'resultAttachments', 17, '附件', 8),
  brField(1580, 'publishLinks', 18, '公示链接/附件', 8),
  brField(2272, 'creatorName', 19, '创建人', 8),
  brField(2273, 'recordTime', 20, '创建时间', 8),
  brField(1582, 'biddingResultUpdateTime', 21, '最后更新时间', 8),
  // 结果说明：取值本条结果的 remark，流标/废标时由页面按结果类型替换为原因标题
  brField(1756, 'resultRemark', 22, '结果说明', 24),

  // 线索详情（单列 colSpan24，顺序对齐 ClueDetailDrawer 真实展示）
  // customerId/regionPath/detail 走 #detail 插槽派生渲染，source/ownerName/creatorName/时间为系统字段只读展示
  cldtField(2470, 'clueCode', 1, '线索编号', 8),
  cldtField(1586, 'customerId', 2, '所属客户', 8),
  cldtField(81107, 'customerGrade', 2.5, '客户等级', 8),
  // 客户单位编号：紧随客户单位，mock 读取时按 customerId 反查客户档案 code 派生。
  // 详情位置(clue_detail)与编辑表单位置(clue_basic)独立，加在此处不会污染表单
  cldtField(1769, 'customerUnitCode', 3, '客户单位编号', 8),
  cldtField(1587, 'regionPath', 4, '区域', 8),
  // 详情字段顺序与 clue_basic 录入/编辑表单保持一致：联系人字段先于线索详情
  cldtField(2326, 'contactName', 5, '联系人姓名', 8),
  cldtField(2327, 'contactPhone', 6, '联系人电话', 8),
  cldtField(2328, 'contactAddress', 7, '联系人地址', 24),
  cldtField(81111, 'attachments', 7.5, '附件', 24),
  cldtField(1588, 'detail', 8, '线索详情', 24),
  cldtField(1589, 'clueSource', 9, '线索来源', 24),
  cldtField(2471, 'sourceRef', 9.5, '关联合同/项目', 24),
  cldtField(2472, 'validStatus', 9.75, '有效性', 8),
  cldtField(1590, 'clueOwnerName', 10, '负责人', 8),
  // 负责人部门和工号紧随负责人，均按同一 ownerId 从用户档案派生。
  cldtField(2469, 'ownerDeptName', 10.5, '负责人所属部门', 8),
  cldtField(1803, 'ownerCode', 11, '负责人工号', 8),
  cldtField(1591, 'creatorName', 12, '创建人', 8),
  // 创建人工号：紧随创建人，系统爬虫等非人员账户无 creatorId 故为空
  cldtField(1804, 'creatorCode', 13, '创建人工号', 8),
  cldtField(1592, 'createTime', 14, '创建时间', 8),
  cldtField(1593, 'updateTime', 15, '更新时间', 8),
  cldtField(2473, 'recentFollowTime', 15.5, '最近跟进时间', 8),
  // 转化状态：与列表统一展示未转化/审批中/已驳回/已转商机
  cldtField(1738, 'convertStatus', 16, '转化状态', 8),
  // 关联商机：已转商机的线索展示「商机名称（SJ-编号）」可点击跳转，未转化显 '-'；走 #detail:convertedOpportunity 插槽
  cldtField(1764, 'convertedOpportunity', 17, '关联商机', 8),

  // 发起归档弹窗（顺序对齐 ArchiveApplyDialog）：通用 关联合同/归档类型/归档人(只读)；
  // 扫描件 扫描件附件；原件 归档编号/存放位置/原件数量/是否复印件/未复印原因/备注。
  // 按类型条件必填的字段这里标 0，由页面按 hiddenCodes + 动态规则校验
  aaField(1611, 'contractId', 1, 1, '关联合同', 24),
  aaField(1922, 'archiveType', 2, 1, '归档类型', 24),
  aaField(1612, 'archivistName', 3, 0, '归档人', 24),
  aaField(1932, 'attachments', 4, 0, '扫描件附件', 24),
  aaField(1933, 'archiveNo', 5, 0, '归档编号', 24),
  aaField(1934, 'location', 6, 0, '存放位置', 24),
  aaField(1613, 'paperCount', 7, 0, '原件数量', 24),
  aaField(1935, 'copyFlag', 8, 0, '是否复印件', 24),
  aaField(1936, 'copyReason', 9, 0, '未复印原因', 24),
  aaField(1614, 'remark', 10, 0, '备注', 24),

  // 费用延期申请弹窗（顺序对齐 ExtensionDialog：延期后到期日/延期原因）
  extField(1602, 'newDueDate', 1, 1, 24),
  extField(1603, 'reason', 2, 1, 24),
  // 履约保证金：关联合同（同项目下）；无法关联时写明原因并上传附件（页面按费用类型/是否选合同控制显隐与必填）
  extField(2140, 'extContractId', 3, 0, 24),
  extField(2141, 'extNoContractReason', 4, 0, 24),
  extField(2142, 'extAttachments', 5, 0, 24),
  // 投标还款申请：未确认金额只读（走插槽），本次还款金额必填，备注/附件选填
  repayField(2144, 'repayUnconfirmedAmount', 1, 0),
  repayField(2145, 'repayAmount', 2, 1),
  repayField(2146, 'repayRemark', 3, 0),
  repayField(2147, 'repayAttachments', 4, 0),

  // 无合同报备发起申请弹窗（顺序对齐报备单：申请内容/申请事项/未签原因/预计签约/业务内容/双方主体/开票内容/税率/税金标准/结算模式/是否垫资/垫资备注/详细说明/图片/附件/审批人）
  bafField(1604, 'applyContent', 1, 1, 24),
  bafField(1605, 'applyItem', 2, 1, 24),
  bafField(1704, 'unsignedReason', 3, 1, 24),
  bafField(1607, 'expectedSignDate', 4, 1, 24),
  bafField(1705, 'businessContent', 5, 1, 24),
  bafField(1706, 'ourSignSubject', 6, 1, 8),
  bafField(1707, 'partnerSignSubject', 7, 1, 8),
  bafField(1708, 'invoiceContent', 8, 1, 24),
  bafField(1709, 'invoiceTaxRate', 9, 1, 8),
  bafField(1710, 'taxMgmtFeeStandard', 10, 1, 8),
  bafField(1711, 'settleMode', 11, 1, 24),
  bafField(1712, 'needAdvance', 12, 1, 8),
  bafField(1713, 'advanceRemark', 13, 0, 8),
  bafField(1606, 'blankApplyDetail', 14, 0, 24),
  bafField(1608, 'images', 15, 0, 24),
  bafField(1609, 'attachments', 16, 0, 24),
  // 1610 审批人已移除（2026-11-05 审批人固定默认值，表单不再选择）

  // 交付信息-支撑型/自营型（39 项；沿用编码保留原绑定 id，新增 1990-2011 跳过 2000）
  // 2026-10 完全按用户「支撑型」字段表，原 26 项口径作废；顺序/必填照字段表；
  // 条件字段在编排里即必填，未满足条件整项隐藏（联动规则 101-120）
  dsupField(1645, 'businessType', 1, 1, 8),
  dsupField(1990, 'invoiceTaxRate', 2, 1, 8),
  dsupField(1649, 'customerTaxRate', 3, 1, 8),
  dsupField(1650, 'taxStandard', 4, 1, 8),
  dsupField(1651, 'taxStandardOther', 5, 1, 8),
  dsupField(1652, 'invoiceContent', 6, 1, 8),
  dsupField(1654, 'mgmtFeeStandard', 7, 1, 8),
  dsupField(1655, 'otherSettle', 8, 0, 24),
  dsupField(1656, 'allowAdvance', 9, 1, 8),
  dsupField(1991, 'advanceForm', 10, 1, 8),
  dsupField(1992, 'advanceConfirmFile', 11, 1, 8),
  dsupField(1657, 'maxAdvanceAmount', 12, 1, 8),
  dsupField(1659, 'advancePeriod', 13, 1, 8),
  dsupField(1660, 'advanceInterest', 14, 1, 8),
  dsupField(1663, 'disabilityFund', 15, 1, 8),
  dsupField(1993, 'disabilityFundRule', 16, 1, 8),
  dsupField(1994, 'unionFee', 17, 1, 8),
  dsupField(1995, 'unionFeeRule', 18, 1, 8),
  dsupField(1996, 'recruitFee', 19, 1, 8),
  dsupField(1997, 'recruitFeeRule', 20, 1, 8),
  dsupField(1665, 'safetyAgreementMode', 21, 1, 8),
  dsupField(1666, 'safetyHandling', 22, 1, 8),
  dsupField(1667, 'safetyBearing', 23, 1, 8),
  dsupField(1668, 'disputeAgreementMode', 24, 1, 8),
  dsupField(1669, 'disputeHandling', 25, 1, 8),
  dsupField(1670, 'disputeBearing', 26, 1, 8),
  dsupField(1998, 'tortAgreementMode', 27, 1, 8),
  dsupField(1999, 'tortHandling', 28, 1, 8),
  dsupField(2001, 'tortBearing', 29, 1, 8),
  dsupField(2002, 'riskFundAccrue', 30, 1, 8),
  dsupField(2003, 'riskFundMode', 31, 1, 8),
  dsupField(2004, 'riskFundStandard', 32, 1, 8),
  dsupField(2005, 'hasReserve', 33, 1, 8),
  dsupField(2006, 'reserveBase', 34, 0, 8),
  dsupField(2007, 'reserveRatio', 35, 0, 8),
  dsupField(2008, 'contractChanges', 36, 1, 24),
  dsupField(2009, 'legalOpinion', 37, 1, 8),
  dsupField(2010, 'legalOpinionFile', 38, 1, 8),
  dsupField(2011, 'legalExemptReason', 39, 1, 8),

  // 交付信息-紧密型（42 字段 + 1 分组标题；沿用编码保留原绑定 id 1671-1698，新增 1960-1982）
  // 2026-10 完全按用户「紧密型」字段表；条件字段在编排里即必填，未满足条件整项隐藏
  dtightField(1671, 'businessType', 1, 1, 8),
  dtightField(1674, 'invoiceType', 2, 0, 8),
  dtightField(1675, 'customerTaxRate', 3, 1, 8),
  dtightField(1676, 'taxStandard', 4, 1, 8),
  dtightField(1677, 'taxStandardOther', 5, 0, 8),
  dtightField(1678, 'invoiceContent', 6, 1, 8),
  dtightField(1680, 'mgmtFeeStandard', 7, 1, 8),
  dtightField(1681, 'mgmtFeeRate', 8, 1, 8),
  dtightField(1682, 'otherSettle', 9, 0, 24),
  dtightField(1683, 'disabilityFund', 10, 1, 8),
  dtightField(1960, 'disabilityFundRule', 11, 1, 8),
  dtightField(1684, 'allowAdvance', 12, 1, 8),
  dtightField(1685, 'maxAdvanceAmount', 13, 1, 8),
  dtightField(1687, 'advancePeriod', 14, 1, 8),
  dtightField(1688, 'advanceInterest', 15, 1, 8),
  dtightField(1693, 'safetyAgreementMode', 16, 0, 8),
  dtightField(1694, 'safetyHandling', 17, 0, 8),
  dtightField(1695, 'safetyBearing', 18, 0, 8),
  dtightField(1696, 'disputeAgreementMode', 19, 0, 8),
  dtightField(1697, 'disputeHandling', 20, 0, 8),
  dtightField(1698, 'disputeBearing', 21, 0, 8),
  dtightField(1961, 'tortAgreementMode', 22, 1, 8),
  dtightField(1962, 'tortHandling', 23, 1, 8),
  dtightField(1963, 'tortBearing', 24, 1, 8),
  dtightField(1964, 'riskFundAccrue', 25, 1, 8),
  dtightField(1965, 'riskFundMode', 26, 1, 8),
  dtightField(1966, 'riskFundStandard', 27, 1, 8),
  dtightField(1967, 'hasReserve', 28, 1, 8),
  dtightField(1968, 'reserveBase', 29, 0, 8),
  dtightField(1969, 'reserveRatio', 30, 0, 8),
  dtightField(1970, 'contractChanges', 31, 1, 24),
  dtightField(1971, 'legalOpinion', 32, 1, 8),
  dtightField(1972, 'legalOpinionFile', 33, 1, 8),
  dtightField(1973, 'legalExemptReason', 34, 1, 8),
  // 非国企单位信息：客户所属类别≠国企 时由页面整组显示（hiddenCodes），组内子字段走联动规则；
  // 顺序按用户字段表原样（结算模式在组末）
  {
    ...dtightField(1975, 'nonSoeGroup', 35, 0, 24),
    nodeType: 'group',
    title: '非国企单位信息'
  },
  dtightField(1976, 'establishDate', 36, 1, 8),
  dtightField(1977, 'taxClearanceStatus', 37, 1, 8),
  dtightField(1978, 'taxClearanceFiles', 38, 1, 24),
  dtightField(1979, 'taxClearanceReason', 39, 1, 24),
  dtightField(1980, 'soeProjectExperience', 40, 1, 8),
  dtightField(1982, 'soeProjectExample', 41, 1, 24),
  dtightField(1981, 'clientPartyAName', 42, 1, 8),
  dtightField(1974, 'settleMode', 43, 1, 8),

  // 保证金信息分区（顺序对齐 FeeForm 保证金块：原到期日期/回款日期/回款金额/回款凭证）
  fbField(1757, 'originalDueDate', 1, '原到期日期'),
  fbField(1758, 'refundDate', 2, '回款日期'),
  fbField(1759, 'refundAmount', 3, '回款金额(元)'),
  fbField(1760, 'refundVoucher', 4, '回款凭证'),
  fbField(2114, 'expectedRefundDate', 5, '预计回款时间'),

  // 费用申请其他信息（账号清单之下）
  fxField(2136, 'feeRemark', 1),
  fxField(2137, 'attachments', 2),

  // 线索作废抽屉（单字段：作废原因自由填写）
  voidField(CLUE_VOID, 1762, 'invalidReason', 1, 1, '作废原因'),

  // 合同作废抽屉（顺序对齐 ContractVoidDrawer：作废原因/原因说明）
  voidField(CONTRACT_VOID, 1754, 'voidReason', 1, 1, '作废原因'),
  voidField(CONTRACT_VOID, 1755, 'voidReasonDesc', 2, 0, '原因说明'),
  voidField(CONTRACT_TERMINATE, 1900, 'terminateReason', 1, 1, '终止原因'),

  // 标书审核列表列（reviewStatus/formatCheckStatus/requiredCheckStatus 三列
  // 由页面 #col: 插槽渲染 tag；currentNode/currentReviewer 为 mock 读取时派生的当前节点字段）
  roCol(
    1810,
    'biddingName',
    2,
    '关联招投标项目',
    null,
    'center',
    'text',
    BIDDING_DOC_REVIEW_LIST,
    200
  ),
  // 关联项目编号列：与费用/立项分配两处列表同惯例（roCol 1775/1779）。
  // 本页跳转锚点是名称列（biddingName）而非编号列，编号列按纯文本渲染
  roCol(1836, 'biddingCode', 1, '关联项目编号', 170, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1811, 'docName', 3, '标书名称', null, 'center', 'text', BIDDING_DOC_REVIEW_LIST, 200),
  roCol(1812, 'reviewVersion', 4, '审核版本', 100, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1813, 'reviewType', 5, '审核类型', 110, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1814, 'reviewStatus', 6, '审核状态', 110, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(
    1815,
    'bidDocReviewCurrentNode',
    7,
    '当前节点',
    130,
    'center',
    'text',
    BIDDING_DOC_REVIEW_LIST
  ),
  roCol(1816, 'currentReviewer', 8, '当前审核人', 120, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1817, 'applicant', 9, '申请人', 110, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1818, 'submitTime', 10, '提交时间', 170, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1819, 'planDate', 11, '计划完成', 120, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(
    1820,
    'formatCheckStatus',
    12,
    '格式校验状态',
    130,
    'center',
    'text',
    BIDDING_DOC_REVIEW_LIST
  ),
  roCol(
    1821,
    'requiredCheckStatus',
    13,
    '必填项校验状态',
    140,
    'center',
    'text',
    BIDDING_DOC_REVIEW_LIST
  ),
  roCol(1823, 'reReviewCount', 15, '重审次数', 100, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1824, 'finalReviewer', 16, '最终审核人', 120, 'center', 'text', BIDDING_DOC_REVIEW_LIST),
  roCol(1825, 'actualDate', 17, '实际完成', 120, 'center', 'text', BIDDING_DOC_REVIEW_LIST),

  // —— 招投标立项审批列表：项目名称（链接打开项目详情）自适应撑满，审批状态走插槽 tag ——
  roCol(2041, 'serialNo', 1, '审批单号', 120, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(2042, 'biddingCode', 2, '项目编号', 170, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(
    2043,
    'biddingName',
    3,
    '项目名称',
    null,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST,
    200
  ),
  roCol(
    2044,
    'biddingApprovalStatus',
    4,
    '审批状态',
    100,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST
  ),
  roCol(
    2045,
    'customerName',
    5,
    '所属客户',
    null,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST,
    180
  ),
  roCol(2046, 'createType', 6, '立项方式', 100, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(81009, 'customerGrade', 5.5, '客户等级', 110, 'center', 'tag', BIDDING_INIT_APPROVAL_LIST),
  roCol(2047, 'bidType', 7, '标的性质', 100, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(
    2048,
    'biddingBudget',
    8,
    '项目预算(万元)',
    130,
    'center',
    'amount',
    BIDDING_INIT_APPROVAL_LIST
  ),
  roCol(
    2049,
    'biddingOwnerName',
    9,
    '投标负责人',
    110,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST
  ),
  roCol(
    2050,
    'biddingApprovalCurrentNode',
    10,
    '当前节点',
    130,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST
  ),
  roCol(
    2051,
    'currentApprover',
    11,
    '当前审批人',
    110,
    'center',
    'text',
    BIDDING_INIT_APPROVAL_LIST
  ),
  roCol(2052, 'submitter', 12, '提交人', 110, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(2053, 'submitTime', 13, '提交时间', 170, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),
  roCol(2054, 'finishTime', 14, '完成时间', 170, 'center', 'text', BIDDING_INIT_APPROVAL_LIST),

  // 标书审核处理表单（顺序对齐审核抽屉：两个校验状态各占三分之一行，清单与意见占整行）
  bdrField(1830, 'formatCheckStatus', 1, 1, 8),
  bdrField(1831, 'requiredCheckStatus', 2, 1, 8),
  bdrField(1832, 'formatIssues', 3, 0, 24),
  bdrField(1833, 'missingList', 4, 0, 24),
  bdrField(1834, 'reviewSummary', 6, 0, 24),
  bdrField(1835, 'rejectReason', 7, 0, 24),

  // —— 客户详情/甲方经营单元表单：顺序对齐新增抽屉（备注整行，其余两列）——
  buField(1858, 'businessUnitName', 1, 1, 12),
  buField(1859, 'unitType', 2, 1, 12),
  buField(1860, 'parentBusinessUnit', 3, 0, 12),
  buField(1861, 'managerName', 4, 0, 12),
  buField(1862, 'managerTitle', 5, 0, 12),
  buField(1863, 'managerPhone', 6, 0, 12),
  buField(1864, 'businessUnitRegion', 7, 0, 12),
  buField(1865, 'businessUnitStatus', 8, 0, 12),
  buField(1866, 'businessUnitRemark', 9, 0, 24),

  // —— 客户详情/经营单元树形列表：名称列走树形展开(不设固定宽度撑满)，统计列读取时派生 ——
  roCol(1867, 'businessUnitName', 1, '单元名称', null, 'left', 'text', CUSTOMER_UNIT_LIST, 200),
  roCol(1868, 'businessUnitCode', 2, '单元编号', 170, 'center', 'text', CUSTOMER_UNIT_LIST),
  roCol(1869, 'unitType', 3, '单元类型', 100, 'center', 'text', CUSTOMER_UNIT_LIST),
  roCol(1870, 'managerName', 4, '甲方负责人', 100, 'center', 'text', CUSTOMER_UNIT_LIST),
  roCol(1871, 'managerPhone', 5, '联系电话', 130, 'center', 'text', CUSTOMER_UNIT_LIST),
  // 三个统计列都是含下级口径（calcStats(node.id, true)），表头必须标出来：
  // 详情弹窗有「仅本级 / 含下级」开关，列表却静默按含下级给数，不标就是两处口径打架
  roCol(2450, 'approvalStatus', 6, '审批状态', 110, 'center', 'text', CUSTOMER_UNIT_LIST),
  roCol(1872, 'unitContractCount', 7, '合同数(含下级)', 120, 'center', 'text', CUSTOMER_UNIT_LIST),
  roCol(
    1873,
    'unitTotalAmount',
    8,
    '签约额(元·含下级)',
    170,
    'center',
    'amount',
    CUSTOMER_UNIT_LIST
  ),
  roCol(
    1874,
    'deliveryProjectCount',
    9,
    '交付项目数(含下级)',
    150,
    'center',
    'text',
    CUSTOMER_UNIT_LIST
  ),
  roCol(1875, 'businessUnitStatus', 10, '状态', 80, 'center', 'text', CUSTOMER_UNIT_LIST),

  // —— 单元详情/合同明细列：合同名称列自适应撑满，编号列 170 档（size=small）——
  roCol(1876, 'contractCode', 1, '合同编号', 170, 'center', 'text', UNIT_CONTRACT_LIST),
  roCol(1877, 'contractName', 2, '合同名称', null, 'center', 'text', UNIT_CONTRACT_LIST, 180),
  roCol(1882, 'contractStatus', 7, '合同状态', 100, 'center', 'text', UNIT_CONTRACT_LIST),
  // 归档状态：紧跟合同状态，与合同列表同口径（扫描件/原件归档标签，均未归档显示「未归档」）
  roCol(82010, 'archiveStatus', 8, '归档状态', 120, 'center', 'text', UNIT_CONTRACT_LIST),

  // —— 单元详情/交付项目列：项目名称列自适应撑满，状态列走 tag 插槽 ——
  roCol(
    1883,
    'deliveryProjectName',
    1,
    '项目名称',
    null,
    'center',
    'text',
    UNIT_DELIVERY_LIST,
    180
  ),
  roCol(1884, 'deliveryContractCode', 2, '关联合同编号', 170, 'center', 'text', UNIT_DELIVERY_LIST),
  roCol(1885, 'deliveryCategory', 3, '交付类别', 100, 'center', 'text', UNIT_DELIVERY_LIST),
  roCol(1887, 'deliveryManagerName', 5, '交付负责人', 100, 'center', 'text', UNIT_DELIVERY_LIST),
  // 140 与既有 DELIVERY_PROJECT_LIST 的进度列对齐：ElProgress 默认百分比文字在条外，90 装不下
  roCol(1890, 'deliveryProjectStatus', 8, '项目状态', 100, 'center', 'text', UNIT_DELIVERY_LIST),
  roCol(2451, 'customerOwnerName', 5, '客户经理', 120, 'center', 'text', CUSTOMER_REL_HIERARCHY),
  roCol(2452, 'customerGrade', 6, '客户等级', 100, 'center', 'tag', CUSTOMER_REL_HIERARCHY),
  ...panoramaAndAssignmentPlacements,
  ...biddingUnitSubjectPlacements,
  ...regionPersonPlacements
]
