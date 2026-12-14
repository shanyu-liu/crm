// @ts-nocheck
/**
 * 甲方经营单元字段字典定义
 *
 * 四个位置：单元基本信息（表单）、单元列表列、单元详情内的合同明细列与交付项目列。
 * 本文件的 dictCode 含 name / status / amount 等跨模块复用值，故在 dictionary.ts 的聚合表里
 * 必须排在末尾——插在前面会抢走其它位置「仅按 dictCode 降级匹配」的首个命中。
 */
import { loc } from '../placementCatalog'
import { CUSTOMER_CONTACT_PHONE_PATTERN } from '../../../config/customerRules'

const FORM_LOC = loc('customer', 'customer_detail', 'business_unit_form')
const LIST_LOC = loc('customer', 'customer_detail', 'rel_business_unit')
const CONTRACT_LOC = loc('customer', 'customer_detail', 'unit_contract_column')
const DELIVERY_LOC = loc('customer', 'customer_detail', 'unit_delivery_column')
const T = '2026-09-21 09:00:00'

/**
 * 生成一条字段定义
 * @param id 主键（全局唯一，当前段位 1212 起）
 * @param dictCode 字段 model key
 * @param dictName 字段中文名
 * @param fieldType 控件类型
 * @param location 位置三元组
 * @param extra 额外元数据（placeholder / validation / remark / dataKey / enumCode）
 */
function field(id, dictCode, dictName, fieldType, location, extra = {}) {
  const isSelect = fieldType === 'select' || fieldType === 'department' || fieldType === 'address'
  return {
    id,
    dictCode,
    dictName,
    ...(extra.dataKey ? { dataKey: extra.dataKey } : {}),
    ...(extra.enumCode ? { enumCode: extra.enumCode } : {}),
    ...location,
    fieldType,
    placeholder: extra.placeholder ?? `请${isSelect ? '选择' : '输入'}${dictName}`,
    ...(extra.validation ? { validation: extra.validation } : {}),
    status: 1,
    remark: extra.remark ?? dictName,
    createTime: T,
    updateTime: T
  }
}

export const customerBusinessUnitFields = [
  // ===== 单元基本信息（新增/编辑表单 + 详情只读） =====
  field(1212, 'businessUnitName', '单元名称', 'text', FORM_LOC, {
    dataKey: 'name',
    validation: { minLength: 2, maxLength: 50 },
    remark: '甲方下级分公司/部门名称，同一上级下不可重名'
  }),
  field(1213, 'unitType', '单元类型', 'select', FORM_LOC, {
    enumCode: 'unit_type',
    remark: '分公司 / 事业部 / 部门 / 科室'
  }),
  field(1214, 'parentBusinessUnit', '上级单元', 'department', FORM_LOC, {
    dataKey: 'parentId',
    placeholder: '请选择上级单元（可空）',
    remark: '留空表示顶层单元；不可选自身或自身下级'
  }),
  field(1215, 'managerName', '甲方负责人', 'text', FORM_LOC, {
    validation: { maxLength: 20 },
    remark: '对方公司人员，自由填写，不关联我方用户档案'
  }),
  field(1216, 'managerTitle', '负责人职务', 'text', FORM_LOC, {
    validation: { maxLength: 30 }
  }),
  field(1217, 'managerPhone', '联系电话', 'phone', FORM_LOC, {
    placeholder: '请输入手机号或座机',
    // 与关键人联系电话同一条规则（config/customerRules），服务端同步校验
    validation: { regexPreset: 'custom', regexCustom: CUSTOMER_CONTACT_PHONE_PATTERN },
    remark: '手机号或座机'
  }),
  field(1218, 'businessUnitRegion', '所在地', 'address', FORM_LOC, {
    dataKey: 'region',
    placeholder: '请选择省 / 市',
    remark: '单元所在省市'
  }),
  field(1219, 'businessUnitStatus', '状态', 'switch', FORM_LOC, {
    dataKey: 'status',
    remark: '停用后合同表单不可选，已关联的历史合同照常显示名称'
  }),
  field(1220, 'businessUnitRemark', '备注', 'textarea', FORM_LOC, {
    dataKey: 'remark',
    validation: { maxLength: 200 }
  }),

  // ===== 单元列表列（树形表格） =====
  field(1221, 'businessUnitName', '单元名称', 'text', LIST_LOC, {
    dataKey: 'name',
    remark: '树形展开列，可点击进详情'
  }),
  field(1222, 'businessUnitCode', '单元编号', 'text', LIST_LOC, {
    dataKey: 'code',
    remark: 'JY-年月-流水-校验位'
  }),
  field(1223, 'unitType', '单元类型', 'select', LIST_LOC, { enumCode: 'unit_type' }),
  field(1224, 'managerName', '甲方负责人', 'text', LIST_LOC),
  field(1225, 'managerPhone', '联系电话', 'phone', LIST_LOC),
  field(1226, 'unitContractCount', '合同数', 'number', LIST_LOC, {
    // 记录属性名沿用旧名 contractCount，编码带前缀以与全景概览「合同数量」区分
    dataKey: 'contractCount',
    remark: '含下级口径，读取时派生'
  }),
  field(1227, 'unitTotalAmount', '签约额(元)', 'amount', LIST_LOC, {
    // 记录属性名沿用旧名 totalAmount，编码带前缀以与全景概览「签约总额」区分
    dataKey: 'totalAmount',
    remark: '含下级口径，仅统计已生效合同（审批通过、扫描件已归档）'
  }),
  field(1228, 'deliveryProjectCount', '交付项目数', 'number', LIST_LOC, {
    remark: '含下级口径，按交付项目自身归属单元统计'
  }),
  field(1229, 'businessUnitStatus', '状态', 'select', LIST_LOC, { dataKey: 'status' }),
  field(2308, 'approvalStatus', '审批状态', 'select', LIST_LOC, {
    remark: '经营单元新增或变更审批状态'
  }),

  // ===== 单元详情-合同明细列 =====
  field(1230, 'contractCode', '合同编号', 'text', CONTRACT_LOC, { dataKey: 'code' }),
  field(1231, 'contractName', '合同名称', 'text', CONTRACT_LOC, {
    dataKey: 'name',
    remark: '可点击跳合同详情'
  }),
  field(1232, 'contractSignAmount', '签约金额(元)', 'amount', CONTRACT_LOC, { dataKey: 'amount' }),
  field(1233, 'receivedAmount', '已收款(元)', 'amount', CONTRACT_LOC),
  field(1234, 'invoicedAmount', '已开票(元)', 'amount', CONTRACT_LOC),
  field(1236, 'contractStatus', '合同状态', 'select', CONTRACT_LOC, { dataKey: 'status' }),

  // ===== 单元详情-交付项目列 =====
  field(1237, 'deliveryProjectName', '项目名称', 'text', DELIVERY_LOC, { dataKey: 'name' }),
  field(1238, 'deliveryContractCode', '关联合同编号', 'text', DELIVERY_LOC, {
    // 记录属性名沿用旧名 contractCode，编码带前缀以与归档「合同编号」区分
    dataKey: 'contractCode',
    remark: '按 contractId 实时反查'
  }),
  field(1239, 'deliveryCategory', '交付类别', 'select', DELIVERY_LOC, {
    remark: '支撑型/自营型 | 紧密型'
  }),
  field(1240, 'deliveryProjectAmount', '项目金额(元)', 'amount', DELIVERY_LOC, {
    dataKey: 'amount',
    remark: '合同金额的分摊部分，非合同总额'
  }),
  field(1241, 'deliveryManagerName', '交付负责人', 'text', DELIVERY_LOC, {
    // 记录属性名沿用旧名 managerName，编码带前缀以与「甲方负责人」区分
    dataKey: 'managerName',
    remark: '我方人员'
  }),
  field(1242, 'serviceHeadcount', '在岗人数', 'number', DELIVERY_LOC),
  field(1243, 'progress', '进度', 'number', DELIVERY_LOC, { remark: '0-100' }),
  field(1244, 'deliveryProjectStatus', '项目状态', 'select', DELIVERY_LOC, { dataKey: 'status' })
]
