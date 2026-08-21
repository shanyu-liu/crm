// @ts-nocheck
/**
 * 数据字典 Mock 数据
 * 覆盖：字典分类、字典项、枚举映射三类实体的增删改查
 * 列表返回统一结构 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
// loc/PLACEMENT_CATALOG 抽到零依赖基础层，切断本文件对 dictionaryPlacement.ts 的 import（原循环依赖的一半）
import { loc } from './dict/placementCatalog'
// 字段定义按模块拆分，本文件按原顺序拼装为 mockDictDefinitions（顺序见下方拼装处注释）
import { legacyFields } from './dict/fields/legacy'
import { customerFields } from './dict/fields/customer'
import { clueFields } from './dict/fields/clue'
import { opportunityFields } from './dict/fields/opportunity'
import { contractFields } from './dict/fields/contract'
import { deliveryFields } from './dict/fields/delivery'
import { biddingFields } from './dict/fields/bidding'
import { creditFields } from './dict/fields/credit'
import { materialFields } from './dict/fields/material'
import { feeFields } from './dict/fields/fee'
import { visitFields } from './dict/fields/visit'
import { organizationFields } from './dict/fields/organization'
import { permissionFields } from './dict/fields/permission'
import { systemConfigFields } from './dict/fields/systemConfig'
import { contractFlowFields } from './dict/fields/contractFlow'
// 字典分类 CRUD 依赖 mockDictItems（列表附启用项数量 + 删除字典时级联删其字典项）
// 该数组已随字典项/映射 CRUD 一并拆到 itemMappingCrud.ts，此处引同一引用（splice 修改同步生效）
import { mockDictItems } from './dict/itemMappingCrud'

// 注册字典分类实体的审计字段中文名（含启用/停用状态枚举）
registerEntityFields(
  'dictDefinition',
  {
    dictCode: '字典编码',
    dictName: '字典名称',
    menuName: '所属菜单',
    subPageName: '所属子页面',
    subModuleName: '所属子模块',
    fieldType: '字段类型',
    fileFormats: '允许文件格式',
    searchable: '是否可搜索',
    placeholder: '提示语',
    defaultValue: '默认值',
    validation: '校验规则',
    required: '是否必填',
    status: '状态',
    remark: '备注'
  },
  {
    enumMaps: {
      status: { 0: '停用', 1: '启用' },
      required: { 0: '非必填', 1: '必填' },
      searchable: { 0: '不可搜索', 1: '可搜索' },
      // 覆盖全部控件类型，避免新类型在操作日志中显示英文码值
      fieldType: {
        text: '单行文本',
        textarea: '多行文本',
        number: '数字',
        select: '下拉单选',
        multiSelect: '下拉多选',
        radio: '单选组',
        checkbox: '多选组',
        date: '日期',
        datetime: '日期时间',
        amount: '金额',
        phone: '手机号',
        email: '邮箱',
        cascader: '级联选择',
        address: '地址',
        file: '附件上传',
        image: '图片',
        rate: '评分',
        switch: '开关',
        member: '成员',
        department: '部门',
        autoNumber: '自动编号'
      }
    }
  }
)


// ==================== 字典分类数据 ====================
// 各模块字段按原文件顺序拼装，顺序不可重排：
// [0] 必须是 legacyFields[0]=customer_category(searchable:1)，供演示字段 push 的 ...[0] 模板隐式继承
export const mockDictDefinitions = [
  ...legacyFields,
  ...customerFields,
  ...clueFields,
  ...opportunityFields,
  ...contractFields,
  ...deliveryFields,
  ...biddingFields,
  ...creditFields,
  ...materialFields,
  ...feeFields,
  ...visitFields,
  ...organizationFields,
  ...permissionFields,
  ...systemConfigFields,
  ...contractFlowFields
]

// 种子数据统一补齐必填字段默认值（非必填），避免编辑老数据时 undefined→0 被误判为字段变更、污染审计日志
mockDictDefinitions.forEach((d) => {
  d.required ??= 0
  // 补齐可搜索默认值（仅下拉有意义），避免编辑老数据时 undefined→0 被误判为字段变更
  d.searchable ??= 0
})



mockDictDefinitions.push(
  ...[
    // 下拉类型演示字段（附带演示字典项）
    {
      dictCode: 'opportunity_priority',
      dictName: '商机优先级',
      ...loc('opportunity', 'opportunity_detail', 'basic_info'),
      fieldType: 'select',
      status: 1
    },
    {
      dictCode: 'contract_risk_level',
      dictName: '合同风险等级',
      ...loc('contract', 'contract_detail', 'basic_info'),
      fieldType: 'select',
      status: 1
    },
    {
      dictCode: 'legacy_delivery_mode',
      dictName: '历史交付模式',
      ...loc('contract', 'contract_detail', 'basic_info'),
      fieldType: 'select',
      status: 0
    },
    // 非下拉类型演示字段（无字典项，仅需位置配置）
    {
      dictCode: 'customer_scale_desc',
      dictName: '客户规模描述',
      ...loc('customer', 'customer_detail', 'basic_info'),
      fieldType: 'text',
      status: 1
    },
    {
      dictCode: 'contract_scan_file',
      dictName: '合同扫描件',
      ...loc('contract', 'contract_detail', 'basic_info'),
      fieldType: 'file',
      fileFormats: ['pdf', 'image'],
      status: 1
    },
    {
      dictCode: 'opportunity_amount',
      dictName: '商机预估金额',
      ...loc('opportunity', 'opportunity_detail', 'cost_estimation'),
      fieldType: 'number',
      status: 1
    },
    {
      dictCode: 'bidding_open_date',
      dictName: '开标日期',
      ...loc('bidding', 'bidding_detail', 'basic_info'),
      fieldType: 'date',
      status: 1
    }
  ].map((definition, index) => ({
    ...mockDictDefinitions[0],
    ...definition,
    id: index + 30,
    remark: `${definition.dictName}演示字段`,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 演示字段以 select 基底展开，非 select 类型会误继承 searchable:1，
// 统一按类型归零，与"非下拉不保留可搜索"不变式对齐（覆盖全数组，含后续新增）
mockDictDefinitions.forEach((d) => {
  if (d.fieldType !== 'select') d.searchable = 0
})


let nextDefId = 37

const now = () => new Date().toLocaleString('zh-CN')

// ==================== 字典分类 Mock 函数 ====================

/**
 * 取某字典定义的所属位置，形如「菜单 / 子页面 / 子模块」，返回数组以兼容列表多标签渲染。
 * 直接用字典定义自带的主归属位置（menu/subPage/subModule），不查 fieldPlacements：
 * 本系统里每条字典定义本质是「一个字段 @ 一个位置」，其归属位置是权威且唯一的；
 * 而 dictCode（'status' 被 12 处复用）与 id（fields/*.ts 按模块独立编号，跨文件重复 49 处）
 * 均非全局唯一，任何按这两者去 fieldPlacements 反查的做法都会跨字典串位，故不采用。
 */
function resolveDictLocations(d) {
  const label = [d.menuName, d.subPageName, d.subModuleName].filter(Boolean).join(' / ')
  return label ? [label] : []
}

/**
 * 获取字典分类列表（分页）。支持按名称/所属位置(menu/subPage/subModule)/字段类型/状态筛选，
 * 返回时附加派生字段：启用字典项数量、所属位置、创建人默认值。
 */
export function getDictDefinitionListMock(params = {}) {
  const {
    dictName,
    menu,
    subPage,
    subModule,
    fieldType,
    status,
    dictCode,
    required,
    page = 1,
    pageSize = 20
  } = params || {}
  let filtered = [...mockDictDefinitions]
  if (dictName) filtered = filtered.filter((d) => d.dictName.includes(dictName))
  if (dictCode) filtered = filtered.filter((d) => d.dictCode.includes(dictCode))
  // 按所属位置逐级筛选：菜单→子页面→子模块，未传的层级不参与过滤
  if (menu) filtered = filtered.filter((d) => d.menu === menu)
  if (subPage) filtered = filtered.filter((d) => d.subPage === subPage)
  if (subModule) filtered = filtered.filter((d) => d.subModule === subModule)
  // 按字段类型/状态筛选，未传不参与过滤
  if (fieldType) filtered = filtered.filter((d) => d.fieldType === fieldType)
  if (status !== undefined && status !== '') filtered = filtered.filter((d) => d.status === Number(status))
  if (required !== undefined && required !== '')
    filtered = filtered.filter((d) => Number(d.required ?? 0) === Number(required))
  // 附加列表展示派生字段：启用项数量 + 已绑定位置聚合 + 创建人默认值
  const withCount = filtered.map((d) => ({
    ...d,
    itemCount: mockDictItems.filter((it) => it.dictCode === d.dictCode && it.status === 1).length,
    // 所属位置：直接取字典定义自带的主归属位置（唯一权威，不做跨字典聚合以免串位）
    placementLocations: resolveDictLocations(d),
    // 创建人：种子数据未落库，统一补默认值供列表展示
    creatorName: d.creatorName || '系统管理员'
  }))
  const start = (page - 1) * pageSize
  const list = withCount.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: withCount.length }
  }
}

/** 获取字典分类下拉选项（供枚举映射的上级/下级字典选择） */
export function getDictDefinitionOptionsMock() {
  return mockDictDefinitions
    .filter((d) => d.status === 1)
    .map((d) => ({ dictCode: d.dictCode, dictName: d.dictName }))
}

/** 新增字典分类（字典编码全局唯一） */
export function addDictDefinitionMock(data) {
  if (mockDictDefinitions.some((d) => d.dictCode === data.dictCode)) {
    throw new Error('该字典编码已存在，请检查')
  }
  const item = {
    id: nextDefId++,
    dictCode: data.dictCode || '',
    dictName: data.dictName || '',
    // 所属位置六字段：与字段位置配置同一套目录，由表单级联解析后传入
    menu: data.menu || '',
    menuName: data.menuName || '',
    subPage: data.subPage || '',
    subPageName: data.subPageName || '',
    subModule: data.subModule || '',
    subModuleName: data.subModuleName || '',
    fieldType: data.fieldType || 'select',
    // 仅 file 类型保留允许格式，其他类型统一置空避免脏数据
    fileFormats:
      data.fieldType === 'file' && Array.isArray(data.fileFormats) ? data.fileFormats : [],
    // 仅下拉类型保留可搜索配置，其他类型统一置 0 避免脏数据
    searchable: data.fieldType === 'select' ? (data.searchable ?? 0) : 0,
    // 业务表单录入提示语（表单设计器可配），默认空
    placeholder: data.placeholder || '',
    // 字段默认值（表单设计器可配），默认无
    defaultValue: data.defaultValue ?? null,
    // 校验规则（二期：唯一/长度/数值区间/正则），默认无
    validation: data.validation ?? null,
    // 该字段在所属位置是否必填，默认非必填
    required: data.required ?? 0,
    status: data.status ?? 1,
    remark: data.remark || '',
    // 创建人：mock 无登录态，取传入值或默认「系统管理员」
    creatorName: data.creatorName || '系统管理员',
    createTime: now(),
    updateTime: now()
  }
  mockDictDefinitions.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: item.id,
    entityName: item.dictName,
    action: 'create',
    summary: `新增字典分类「${item.dictName}」`
  })
  return item
}

/** 更新字典分类（字典编码不可修改） */
export function updateDictDefinitionMock(id, data) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  // 字典编码与字段类型创建后不可修改，编辑时剔除
  const { dictCode, fieldType, ...editable } = data || {}
  // 变更前快照，用于计算字段级差异
  const before = { ...mockDictDefinitions[index] }
  const merged = { ...mockDictDefinitions[index], ...editable, updateTime: now() }
  // 服务端兜底：仅 file 类型保留允许格式，与新增路径保持一致，防止非 file 类型残留脏数据
  if (merged.fieldType !== 'file') merged.fileFormats = []
  // 仅下拉类型保留可搜索配置，非下拉统一置 0，防止脏数据
  if (merged.fieldType !== 'select') merged.searchable = 0
  mockDictDefinitions[index] = merged
  // 记录编辑操作日志：表单固定携带 fileFormats:[]，若原值为「未设置」会误判为变更。
  // 先把 fileFormats 从审计对象剥离，仅当落库值与原值语义不同（未设置≈空数组）时才补回，
  // 避免给未真正改动格式的普通编辑注入无关的「允许文件格式」差异噪声
  const { fileFormats: _omit, ...auditBase } = editable
  const beforeFormats = before.fileFormats || []
  const formatsChanged = JSON.stringify(beforeFormats) !== JSON.stringify(merged.fileFormats)
  const auditAfter = formatsChanged
    ? { ...auditBase, fileFormats: merged.fileFormats }
    : auditBase
  recordUpdate('dictDefinition', id, merged.dictName, before, auditAfter)
  return mockDictDefinitions[index]
}

/** 切换字典分类状态（启用/停用） */
export function updateDictDefinitionStatusMock(id, status) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  mockDictDefinitions[index].status = status
  mockDictDefinitions[index].updateTime = now()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: mockDictDefinitions[index].dictName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字典分类「${mockDictDefinitions[index].dictName}」`
  })
  return true
}

/** 删除字典分类 */
export function deleteDictDefinitionMock(id) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  const { dictCode } = mockDictDefinitions[index]
  const removed = mockDictDefinitions[index]
  mockDictDefinitions.splice(index, 1)
  // 级联清理该字典下的字典项
  for (let i = mockDictItems.length - 1; i >= 0; i--) {
    if (mockDictItems[i].dictCode === dictCode) mockDictItems.splice(i, 1)
  }
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: removed.dictName,
    action: 'delete',
    summary: `删除字典分类「${removed.dictName}」`
  })
  return true
}

