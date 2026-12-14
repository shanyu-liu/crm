import request from '@/utils/http'
// 类型从 dictionary 引入并用 import type：编译期擦除，避免与 dictionary.ts
// 对本模块的 re-export 构成运行时循环依赖
import type {
  DictDefinition,
  DictFieldPlacement,
  DictFieldScope,
  DictFieldType
} from './dictionary'

/**
 * 字段在某一位置的出现（位置矩阵的一行）
 *
 * 一条字典定义即「一个字段 @ 一个位置」，故本结构与字典定义一对一。
 * 位置属性（必填/顺序/列宽）来自 fieldPlacements，按四元组
 * (dictCode, menu, subPage, subModule) 精确关联——该四元组实测在定义侧唯一。
 */
export interface DictFieldPosition {
  /** 对应字典定义 id */
  definitionId: number
  dictCode: string
  dictName: string
  fieldType: DictFieldType
  menu: string
  menuName: string
  subPage: string
  subPageName: string
  subModule: string
  subModuleName: string
  /**
   * 生效方式：字段类型在该位置是否参与渲染。
   * form 表单录入位置——字段类型决定录入控件；
   * list 列表列位置——字段类型不参与，渲染由列格式 columnFormat 决定。
   */
  nodeKind: 'form' | 'list'
  /** 该位置在业务表单中是否必填（位置层属性，非字段固有） */
  required: number
  /** 该定义自身状态：1 启用 / 0 停用 */
  status: number
  /** 关联到的位置绑定 id，未绑定为 null（定义存在但未编排进页面） */
  placementId: number | null
  /** 同一位置内的显示顺序，未绑定为 null */
  orderNum: number | null
  /** 表单位置占列数（24 栅格），未绑定或列表位置为 null */
  colSpan: number | null
  /** 列表列宽度（像素），仅列表位置有值 */
  columnWidth: number | null
}

/**
 * 聚合后的业务字段（列表主体的一行）
 *
 * 已确认复用的定义按业务字段聚合，其余定义在所在业务页面内按编码和名称识别。
 */
export interface DictFieldGroup {
  /** 字段身份键，供导航选中和列表行定位 */
  groupKey: string
  dictCode: string
  dictName: string
  menu: string
  menuName: string
  /** 所属模块名称：与「使用范围」同口径，只取已绑定位置所在模块；尚无绑定时取主定义所属模块 */
  menuNames: string[]
  fieldType: DictFieldType
  /** 代表定义 id：取该组首条，供编辑/操作日志等按定义粒度的操作使用 */
  primaryId: number
  /** 该字段在全系统的全部定义位置（含未编排的定义），每条定义一行 */
  positions: DictFieldPosition[]
  /** 位置绑定数，即「使用范围」：只计已编排进页面的位置，未编排的定义不计入 */
  placementCount: number
  /** 同编码的其他含义（撞码提示），如 status → 归档状态/费用状态/启用状态 */
  codeAliases: string[]
  /** 除所属模块外，该字段已绑定位置所在的其他模块显示名（与 menuNames 同口径，未编排的定义不计入） */
  crossMenus: string[]
  /** 启用字典项数量，仅选项型字段有意义 */
  itemCount?: number
  /** 选项来源：business 表示选项取自业务数据（人员、合同、项目等），不在字典里维护 */
  optionSource?: 'business'
  /** 启用位置数，用于派生「部分停用 N/M」 */
  enabledCount: number
  /** file 类型允许的文件格式（取代表定义） */
  fileFormats?: string[]
  /** select 是否可搜索（取代表定义） */
  searchable?: number
  /** 提示语（取代表定义） */
  placeholder?: string
  createTime: string
  updateTime: string
}

/** 字段聚合列表查询参数 */
export interface DictFieldGroupListParams extends DictFieldScope {
  groupKey?: string
  dictName?: string
  dictCode?: string
  /** 按编码精确匹配（按字段维度浏览时点选某字段用，避免 includes 把 status 匹到 auditStatus） */
  dictCodeExact?: string
  /** 按名称精确匹配，与 dictCodeExact 成对使用（同编码可能承载多个不同字段） */
  dictNameExact?: string
  /** 仅看「无编排记录」的字段：该字段全部位置均未被摆进页面布局 */
  onlyUnplaced?: number
  fieldType?: DictFieldType
  /** 按必填筛选：该字段任一位置必填即命中 */
  required?: number
  /** 按状态筛选：该字段任一位置为该状态即命中 */
  status?: number
  /** 仅看多位置字段 */
  onlyMultiPosition?: number
  /** 仅看跨模块复用的字段 */
  onlyCrossMenu?: number
  page?: number
  pageSize?: number
}

/**
 * 位置树节点（左侧导航）：位置目录叠加字段计数
 * 只保留实际有字段落位的节点，空节点不占据导航空间
 */
export interface DictLocationNode {
  /** 该层编码：菜单/子页面/子模块 */
  value: string
  label: string
  /** 该节点及其子孙下的字段聚合数 */
  count: number
  /** 层级：1 菜单 / 2 子页面 / 3 子模块 */
  level: number
  /** 列表列位置标记，仅子模块层有意义 */
  nodeKind?: 'form' | 'list'
  children?: DictLocationNode[]
}

/** 位置树接口返回体：树 + 无编排字段数（两者同为全局口径，不随列表筛选变化） */
export interface DictLocationTreeResult {
  tree: DictLocationNode[]
  /** 无编排记录的字段数：有定义但从未被摆进任何页面布局，按位置浏览时看不到 */
  unplacedCount: number
}

/** 字段聚合列表的统计摘要（概览条数据源，反映当前筛选结果） */
export interface DictFieldGroupSummary {
  /** 聚合后字段数 */
  fieldCount: number
  /** 位置绑定总数：只计已编排进页面的位置，未编排的定义不计入 */
  positionCount: number
  /** 位置绑定数大于 1 的字段数 */
  multiPositionCount: number
  /** 跨模块复用的字段数 */
  crossMenuCount: number
}

/** 按字段浏览的树节点，与字段列表共用身份键。 */
export interface DictFieldTreeNode {
  groupKey: string
  dictCode: string
  dictName: string
  fieldType: DictFieldType
  scope: string
  codes: string[]
  names: string[]
  /** 该字段的位置绑定数，与字段表「使用范围」同口径（未编排的定义不计入） */
  positionCount: number
  /** 该字段落在几个模块下 */
  menuCount: number
  /** 涉及的模块显示名，供悬浮查看 */
  menuNames: string[]
}

/**
 * 按 id 获取单条字典定义
 *
 * 聚合列表的行是业务字段（多位置合一），编辑/选项管理仍按底层定义操作，
 * 需要用聚合行携带的 definitionId 换回原始定义。
 * GET /admin/sys/dict/definition/detail/{id}
 */
export function getDictDefinitionDetail(id: number) {
  return request.get<DictDefinition>({ url: `/admin/sys/dict/definition/detail/${id}` })
}

/**
 * 获取聚合后的业务字段列表（分页）
 *
 * 与 getDictDefinitionList 的区别：后者一行是「一个字段 @ 一个位置」，
 * 同一字段散落多行；本接口按字段身份聚合，一行一个业务字段，
 * 多位置收敛进 positions，并附带撞码/跨模块提示与统计摘要。
 * GET /admin/sys/dict/definition/groups
 */
export function getDictFieldGroupList(params?: DictFieldGroupListParams) {
  return request.get<{
    list: DictFieldGroup[]
    summary: DictFieldGroupSummary
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/dict/definition/groups',
    params
  })
}

/**
 * 获取位置树（含每个节点下的字段计数与全局未编排字段数，供左侧导航）
 * GET /admin/sys/dict/definition/location-tree
 */
export function getDictLocationTree() {
  return request.get<DictLocationTreeResult>({
    url: '/admin/sys/dict/definition/location-tree'
  })
}

/**
 * 获取按业务字段聚合的导航树
 * GET /admin/sys/dict/definition/field-tree
 */
export function getDictFieldTree() {
  return request.get<DictFieldTreeNode[]>({
    url: '/admin/sys/dict/definition/field-tree'
  })
}

/** 按业务字段汇总的位置绑定：在单条绑定上附带所属定义与位置类型 */
export interface DictGroupPlacement extends DictFieldPlacement {
  /** 绑定所属的字典定义 id，供「编辑定义」定位 */
  definitionId: number
  /** 所属定义自身状态：1 启用 / 0 停用（定义级，与绑定状态分开） */
  definitionStatus: number
  /** 生效方式：form 表单录入位置 / list 列表列位置 */
  nodeKind: 'form' | 'list'
}

/**
 * 获取业务字段的全部位置绑定（「管理位置」统一入口用）
 *
 * 按传入定义所属的业务字段汇总：取该字段全部定义，按「编码 + 位置」四元组精确关联绑定，
 * 与字段表「使用范围」同口径；同时返回没有任何绑定的定义（unplaced），供去编排或删除。
 * 与 getFieldPlacementList 共用接口，传 definitionId 时走按业务字段汇总，只传编码时行为不变。
 * 入参用定义 id：概览抽屉、编排页只持有单条定义，推不出字段身份键。
 * GET /admin/sys/dict/placement/list
 * @param definitionId 该业务字段下任一条字典定义的 id
 */
export function getFieldGroupPlacementList(definitionId: number) {
  return request.get<{ list: DictGroupPlacement[]; unplaced: DictFieldPosition[] }>({
    url: '/admin/sys/dict/placement/list',
    params: { definitionId }
  })
}
