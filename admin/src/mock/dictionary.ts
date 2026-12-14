// @ts-nocheck
/**
 * 数据字典 Mock 数据
 * 覆盖：字典分类、字典项、枚举映射三类实体的增删改查
 * 列表返回统一结构 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields, snapshotFields } from './auditFieldLabels'
// loc/PLACEMENT_CATALOG 抽到零依赖基础层，切断本文件对 dictionaryPlacement.ts 的 import（原循环依赖的一半）
// 字段定义按模块拆分，本文件按原顺序拼装为 mockDictDefinitions（顺序见下方拼装处注释）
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
import { opportunityBiddingFields } from './dict/fields/opportunityBidding'
import { customerBusinessUnitFields } from './dict/fields/customerBusinessUnit'
import { panoramaAndAssignmentFields } from './dict/fields/panoramaAndAssignment'
import { biddingUnitSubjectFields } from './dict/fields/biddingUnitSubject'
import { regionPersonFields } from './dict/fields/regionPersonConfig'
import { detailBackfillFields } from './dict/fields/detailBackfill'
// 一码一名拆分第 0 批：为降级借用的绑定补本位置定义，按菜单分文件
import { customerPlacementBackfillFields } from './dict/fields/customerPlacementBackfill'
import { cluePlacementBackfillFields } from './dict/fields/cluePlacementBackfill'
import { opportunityPlacementBackfillFields } from './dict/fields/opportunityPlacementBackfill'
import { contractPlacementBackfillFields } from './dict/fields/contractPlacementBackfill'
import { biddingPlacementBackfillFields } from './dict/fields/biddingPlacementBackfill'
import { organizationPlacementBackfillFields } from './dict/fields/organizationPlacementBackfill'
import { permissionPlacementBackfillFields } from './dict/fields/permissionPlacementBackfill'
import { systemConfigPlacementBackfillFields } from './dict/fields/systemConfigPlacementBackfill'
// 字典分类 CRUD 依赖 mockDictItems（列表附启用项数量 + 删除字典时级联删其字典项）
// 该数组已随字典项/映射 CRUD 一并拆到 itemMappingCrud.ts，此处引同一引用（splice 修改同步生效）
import {
  mockDictItems,
  countDefinitionUsage,
  bindDictDefinitionsSource
} from './dict/itemMappingCrud'
// 删除定义前查编排引用：fieldPlacements 零依赖、dictionaryLinkage 只依赖审计模块，均无环
import { mockFieldPlacements } from './dict/fieldPlacements'
import { mockLinkageRules, setLinkagePlacementNameResolver } from './dictionaryLinkage'
import { nowDateTime } from '@/utils/dataprocess/format'
import { resolvePlacementDefinition } from './dict/resolveDefinition'
// 所属位置校验拆到子模块，定义数组按参数传入，子模块不反向 import 本文件，无环
import {
  assertLocationChangeAllowed,
  isOwnLocation,
  placementsUsing
} from './dict/definitionLocationGuard'
// 定义改「是否必填」后同步所属位置的字段编排；子模块不反向 import 本文件，无环
import { syncRequiredToOwnPlacements } from './dict/requiredSync'
// enumDicts 为纯数据模块、无任何 import，引入不会成环
import { findEnumDict } from './dict/enumDicts'
// 同为零依赖登记表，不会成环
import { applyFieldOptionSources } from './dict/fieldOptionSources'

// 注册字典分类实体的审计字段中文名（含启用/停用状态枚举）
registerEntityFields(
  'dictDefinition',
  {
    // 日志字段名与新增/编辑字段定义表单标签一致（3.5.8.8-14）
    dictCode: '字段编码',
    dictName: '字段名称',
    menuName: '所属菜单',
    subPageName: '所属子页面',
    subModuleName: '所属子模块',
    fieldType: '控件类型',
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
// 各模块字段按原文件顺序拼装，顺序不可重排（降级匹配取首个命中，见末尾两段注释）
export const mockDictDefinitions = [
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
  ...contractFlowFields,

  // 若插在前面会抢走其它位置「仅按 dictCode 降级匹配」的首个命中，改变既有位置的字段名/类型
  ...opportunityBiddingFields,
  // 同上：甲方经营单元复用 name/status/amount 等 dictCode，只能追加在末尾
  ...customerBusinessUnitFields,
  ...panoramaAndAssignmentFields,
  // 投标单位主体：新位置，全部字段都有本位置定义，不参与降级借用，放此处不影响既有命中
  ...biddingUnitSubjectFields,
  // 按地区配置人员的系统配置页：新位置，全部字段都有本位置定义，不参与降级借用
  ...regionPersonFields,
  // 详情位置缺失定义的补齐：这些 dictCode 此前无任何定义，放末尾不改变任何既有位置的降级命中
  ...detailBackfillFields,
  // 一码一名拆分第 0 批：降级借用位置的本位置定义，必须排在最末，避免抢走其它位置的首个降级命中
  ...customerPlacementBackfillFields,
  ...cluePlacementBackfillFields,
  ...opportunityPlacementBackfillFields,
  ...contractPlacementBackfillFields,
  ...biddingPlacementBackfillFields,
  ...organizationPlacementBackfillFields,
  ...permissionPlacementBackfillFields,
  ...systemConfigPlacementBackfillFields
]

// 挂选项来源：状态/是否类引用枚举字典，人员/合同等标记为业务数据（登记表见 fieldOptionSources）
applyFieldOptionSources(mockDictDefinitions)

// 字典项引用计数按字段编排找字段所在实体，需要读字段定义（itemMappingCrud 不能反向 import 本文件）
bindDictDefinitionsSource(() => mockDictDefinitions)

// 种子数据统一补齐必填字段默认值（非必填），避免编辑老数据时 undefined→0 被误判为字段变更、污染审计日志
mockDictDefinitions.forEach((d) => {
  d.required ??= 0
  // 补齐可搜索默认值（仅下拉有意义），避免编辑老数据时 undefined→0 被误判为字段变更
  d.searchable ??= 0
})

// 「非下拉不保留可搜索」不变式：种子里非 select 定义若误写 searchable 统一归零
mockDictDefinitions.forEach((d) => {
  if (d.fieldType !== 'select') d.searchable = 0
})

// 新增定义的 id 计数器：从现有最大 id 之后起算。
// 定义 id 是编辑/停用/删除的唯一定位依据（updateDictDefinition / deleteDictDefinition 都按 id），
// 写死起点会随种子增长撞上既有 id，届时新增一条就会顶掉同 id 的旧定义
let nextDefId = Math.max(...mockDictDefinitions.map((d) => d.id)) + 1

const now = () => nowDateTime()

// ==================== 字典分类 Mock 函数 ====================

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
  if (status !== undefined && status !== '')
    filtered = filtered.filter((d) => d.status === Number(status))
  if (required !== undefined && required !== '')
    filtered = filtered.filter((d) => Number(d.required ?? 0) === Number(required))
  // 附加列表展示派生字段：启用项数量 + 创建人默认值（所属位置列直接读定义自带的 menuName 等三段名）
  const withCount = filtered.map((d) => ({
    ...d,
    // 字典项按字典键挂载：配了枚举字典取 enumCode，否则取自身 dictCode
    itemCount: mockDictItems.filter(
      (it) => it.dictCode === (d.enumCode || d.dictCode) && it.status === 1
    ).length,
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

/**
 * 按 id 取单条字典定义（供聚合列表用 definitionId 换回底层定义）
 * 派生字段与列表保持同一口径，避免抽屉里选项数/位置名与列表不一致
 */
export function getDictDefinitionDetailMock(id) {
  const found = mockDictDefinitions.find((d) => d.id === Number(id))
  if (!found) throw new Error('字典定义不存在')
  return {
    ...found,
    itemCount: mockDictItems.filter(
      (it) => it.dictCode === (found.enumCode || found.dictCode) && it.status === 1
    ).length,
    ...sharedEnumInfo(found),
    // 与服务端改位置校验同口径的在用编排数（含降级解析到本定义的外部编排），供前端锁定所属位置
    locationUsage: placementsUsing(found, mockDictDefinitions).length,
    creatorName: found.creatorName || '系统管理员'
  }
}

/**
 * 共用同一枚举字典的其他字段：选项管理改字典项会同时影响它们，抽屉据此提示影响范围
 * 按「模块·字段名」去重，同一字段在列表/表单等多个位置只算一次，并排除自身
 */
function sharedEnumInfo(def) {
  if (!def.enumCode) return { enumName: '', sharedFields: [] }
  const label = (d) => `${d.menuName}·${d.dictName}`
  const own = label(def)
  const sharedFields = [
    ...new Set(mockDictDefinitions.filter((d) => d.enumCode === def.enumCode).map(label))
  ].filter((name) => name !== own)
  return { enumName: findEnumDict(def.enumCode)?.enumName || def.enumCode, sharedFields }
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
    throw new Error('该字段编码已存在，请检查')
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
    summary: `新增字段定义「${item.dictName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: item
  })
  return item
}

/** 更新字典分类（字典编码不可修改） */
export function updateDictDefinitionMock(id, data) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字段定义不存在')
  // 字典编码与字段类型创建后不可修改，编辑时剔除
  const { dictCode, fieldType, ...editable } = data || {}
  assertLocationChangeAllowed(mockDictDefinitions[index], editable, mockDictDefinitions)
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
  const auditAfter = formatsChanged ? { ...auditBase, fileFormats: merged.fileFormats } : auditBase
  recordUpdate('dictDefinition', id, merged.dictName, before, auditAfter)
  // 必填是位置层属性：定义里改了必填，同步到所属位置的字段编排，使修改在业务表单生效
  syncRequiredToOwnPlacements(merged, before.required, mockDictDefinitions)
  return mockDictDefinitions[index]
}

/** 切换字典分类状态（启用/停用） */
export function updateDictDefinitionStatusMock(id, status) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字段定义不存在')
  const beforeStatus = mockDictDefinitions[index].status
  mockDictDefinitions[index].status = status
  mockDictDefinitions[index].updateTime = now()
  // 记录状态变更操作日志（带状态前后值）
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: mockDictDefinitions[index].dictName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字段定义「${mockDictDefinitions[index].dictName}」`,
    before: { status: beforeStatus },
    after: { status }
  })
  return true
}

/**
 * 编排记录运行时解析到的定义：与 getFieldsByPlacementMock 同口径
 * （先按 dictCode + 完整位置精确匹配，匹配不到降级取首个同 dictCode 定义）
 */
function resolvePlacementDef(p) {
  return resolvePlacementDefinition(p, mockDictDefinitions)
}

// 联动规则日志里的目标字段/条件字段显示字段名（dictionaryLinkage 不能反向 import 本文件，故注入）
setLinkagePlacementNameResolver((pid) => {
  if (pid == null) return ''
  const p = mockFieldPlacements.find((x) => x.id === Number(pid))
  const def = p && resolvePlacementDef(p)
  return p?.label || def?.dictName || `字段${pid}`
})

/**
 * 删除定义前的引用检查，有引用返回中文原因，无引用返回空串
 * - 其他位置的编排记录靠降级匹配用到本定义：删了会静默串到别的同名定义
 * - 本位置编排记录被联动规则引用
 * - 字典项已被业务数据使用（同编码无其他定义时才会随删除一并清掉）
 */
function deleteBlockReason(def) {
  const own = mockFieldPlacements.filter(
    (p) => p.dictCode === def.dictCode && isOwnLocation(p, def)
  )
  const external = mockFieldPlacements.filter(
    (p) => p.dictCode === def.dictCode && !isOwnLocation(p, def) && resolvePlacementDef(p) === def
  )
  if (external.length) return `该字段被其他 ${external.length} 处编排引用，仅可停用`
  // 统一转数字比较，防止 id 以字符串存储时漏拦（与 dictionaryPlacement.ts 口径一致）
  const ownIds = new Set(own.map((p) => Number(p.id)))
  const linked = mockLinkageRules.filter(
    (r) =>
      ownIds.has(Number(r.targetPlacementId)) ||
      (r.conditions || []).some((c) => ownIds.has(Number(c.sourcePlacementId)))
  )
  if (linked.length) return `该字段被 ${linked.length} 条联动规则引用，仅可停用`
  const sharedCode = mockDictDefinitions.some((d) => d !== def && d.dictCode === def.dictCode)
  // 按本定义所在位置的业务记录统计（全部字典通用，不再只认证照类型）
  if (!sharedCode && countDefinitionUsage(def) > 0) return '该字段已有业务数据，仅可停用'
  return ''
}

/** 删除字典分类：有引用禁止删除；只删本定义的字典项，并清理本位置的编排记录 */
export function deleteDictDefinitionMock(id) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字段定义不存在')
  const removed = mockDictDefinitions[index]
  const { dictCode } = removed
  const reason = deleteBlockReason(removed)
  if (reason) throw new Error(reason)
  // 同编码还有其他定义时字典项归它们共用，不删
  const sharedCode = mockDictDefinitions.some((d) => d !== removed && d.dictCode === dictCode)
  mockDictDefinitions.splice(index, 1)
  // 级联删除的字典项与编排记录随本条日志留档：它们没有各自的删除入口，不记则事后无从追溯
  const removedItems = []
  if (!sharedCode) {
    for (let i = mockDictItems.length - 1; i >= 0; i--) {
      if (mockDictItems[i].dictCode === dictCode)
        removedItems.unshift(...mockDictItems.splice(i, 1))
    }
  }
  // 清理本位置的编排记录（字段与列表列节点）
  let removedPlacements = 0
  for (let i = mockFieldPlacements.length - 1; i >= 0; i--) {
    const p = mockFieldPlacements[i]
    if (p.dictCode === dictCode && isOwnLocation(p, removed)) {
      mockFieldPlacements.splice(i, 1)
      removedPlacements++
    }
  }
  const cascade = [
    removedItems.length ? `${removedItems.length} 个字典项` : '',
    removedPlacements ? `${removedPlacements} 处字段编排` : ''
  ].filter(Boolean)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: removed.dictName,
    action: 'delete',
    summary: `删除字段定义「${removed.dictName}」${cascade.length ? `（同时删除${cascade.join('、')}）` : ''}`,
    // 删除前数据留档；级联删掉的字典项名称追加一行，删除侧单列展示（after 留空）
    changes: [
      ...snapshotFields('dictDefinition', removed, 'before'),
      ...(removedItems.length
        ? [
            {
              field: 'removedItems',
              label: '同时删除的字典项',
              before: removedItems.map((x) => x.itemName).join('、'),
              after: ''
            }
          ]
        : [])
    ]
  })
  return true
}

// ==================== 操作日志基线登记 ====================
// 字典定义是系统预置配置，无创建人字段
registerAuditBaseline('dictDefinition', {
  records: () => mockDictDefinitions,
  id: (d) => d.id,
  name: (d) => d.dictName,
  time: (d) => d.createTime,
  fallbackOperator: '超级管理员',
  summary: (d, name) => `新增字段定义「${name}」`
})
