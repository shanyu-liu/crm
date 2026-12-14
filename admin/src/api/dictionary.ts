import request from '@/utils/http'

// 字段聚合/位置树/字段树相关的类型与接口已抽到 dictionaryField.ts（本文件行数超限）。
// 此处整体转出：既有 65 处 `from '@/api/dictionary'` 的引用点无需改动。
export * from './dictionaryField'
// 枚举字典相关接口同样拆出，避免本文件继续膨胀
export * from './dictionaryEnum'

/**
 * 字段类型：决定该字段在业务表单中的录入形态
 * 分两组——基础字段（日常录入主力）与高级字段（带专用校验或数据源）
 * 历史类型 select/text/file/number/date 保留语义不变，确保存量数据兼容
 */
export type DictFieldType =
  // —— 基础字段 ——
  | 'text' // 单行文本
  | 'textarea' // 多行文本
  | 'number' // 数字
  | 'select' // 下拉单选（维护字典项作为选项）
  | 'multiSelect' // 下拉多选
  | 'radio' // 单选组
  | 'checkbox' // 多选组
  | 'date' // 日期
  | 'datetime' // 日期时间
  // —— 高级字段 ——
  | 'amount' // 金额
  | 'phone' // 手机号
  | 'email' // 邮箱
  | 'cascader' // 级联选择
  | 'address' // 地址（省市区）
  | 'file' // 附件上传
  | 'image' // 图片
  | 'rate' // 评分
  | 'switch' // 开关
  | 'member' // 成员
  | 'department' // 部门
  | 'autoNumber' // 自动编号

/** 控件分组：控件库按此分组陈列 */
export type WidgetGroup = 'basic' | 'advanced'

/** 控件分组显示名 */
export const WIDGET_GROUP_LABEL: Record<WidgetGroup, string> = {
  basic: '基础字段',
  advanced: '高级字段'
}

/** 单个控件的元数据：类型编码 + 显示名 + 分组 + 图标组件名 */
export interface FieldWidgetMeta {
  value: DictFieldType
  label: string
  group: WidgetGroup
  /** @element-plus/icons-vue 图标组件名，控件库与列表标签复用 */
  icon: string
  /** 是否维护字典项作为选项（select/multiSelect/radio/checkbox/cascader） */
  optionBased?: boolean
}

/** 控件库全量元数据（顺序即控件库陈列顺序） */
export const FIELD_WIDGET_METAS: FieldWidgetMeta[] = [
  // 基础字段
  { value: 'text', label: '单行文本', group: 'basic', icon: 'EditPen' },
  { value: 'textarea', label: '多行文本', group: 'basic', icon: 'Document' },
  { value: 'number', label: '数字', group: 'basic', icon: 'Histogram' },
  { value: 'select', label: '下拉单选', group: 'basic', icon: 'ArrowDown', optionBased: true },
  { value: 'multiSelect', label: '下拉多选', group: 'basic', icon: 'Menu', optionBased: true },
  { value: 'radio', label: '单选组', group: 'basic', icon: 'CircleCheck', optionBased: true },
  { value: 'checkbox', label: '多选组', group: 'basic', icon: 'Select', optionBased: true },
  { value: 'date', label: '日期', group: 'basic', icon: 'Calendar' },
  { value: 'datetime', label: '日期时间', group: 'basic', icon: 'Clock' },
  // 高级字段
  { value: 'amount', label: '金额', group: 'advanced', icon: 'Money' },
  { value: 'phone', label: '手机号', group: 'advanced', icon: 'Iphone' },
  { value: 'email', label: '邮箱', group: 'advanced', icon: 'Message' },
  {
    value: 'cascader',
    label: '级联选择',
    group: 'advanced',
    icon: 'Connection',
    optionBased: true
  },
  { value: 'address', label: '地址', group: 'advanced', icon: 'Location' },
  { value: 'file', label: '附件上传', group: 'advanced', icon: 'Paperclip' },
  { value: 'image', label: '图片', group: 'advanced', icon: 'Picture' },
  { value: 'rate', label: '评分', group: 'advanced', icon: 'Star' },
  { value: 'switch', label: '开关', group: 'advanced', icon: 'Switch' },
  { value: 'member', label: '成员', group: 'advanced', icon: 'User' },
  { value: 'department', label: '部门', group: 'advanced', icon: 'OfficeBuilding' },
  { value: 'autoNumber', label: '自动编号', group: 'advanced', icon: 'Ticket' }
]

/** 字段类型下拉选项（供表单选择与列表标签复用，由控件元数据派生保持单一数据源） */
export const FIELD_TYPE_OPTIONS: { label: string; value: DictFieldType }[] = FIELD_WIDGET_METAS.map(
  (w) => ({ label: w.label, value: w.value })
)

/**
 * 布局容器控件元数据（二期）：拖入画布创建容器节点（非字段）
 * 分组标题用于把画布字段分节，容器节点无字典分类，仅承载排版
 */
export interface LayoutWidgetMeta {
  /** 容器节点类型（对应 PlacementNodeType 的非 field 值） */
  nodeType: 'group'
  label: string
  icon: string
}

/** 布局容器控件（顺序即控件库陈列顺序） */
export const LAYOUT_WIDGET_METAS: LayoutWidgetMeta[] = [
  { nodeType: 'group', label: '分组标题', icon: 'Files' }
]

/** 字段占列宽度选项：一行 24 列，支持整行/两列/三列（映射 el-col span） */
export const COL_SPAN_OPTIONS: { label: string; value: number }[] = [
  { label: '整行', value: 24 },
  { label: '二列', value: 12 },
  { label: '三列', value: 8 }
]

/** 维护字典项作为选项的字段类型集合（下拉/多选/单选组/多选组/级联） */
export const OPTION_BASED_TYPES: DictFieldType[] = FIELD_WIDGET_METAS.filter(
  (w) => w.optionBased
).map((w) => w.value)

// ==================== 字段校验规则（二期） ====================

/** 正则校验预置编码：预置常见格式，另支持 custom 自定义 */
export type RegexPresetCode = 'phone' | 'email' | 'idcard' | 'url' | 'digit' | 'custom'

/** 正则预置选项：编码 → 显示名 + 正则源串（custom 无固定源串，用用户输入） */
export interface RegexPreset {
  code: RegexPresetCode
  label: string
  /** 正则源串，custom 为空 */
  pattern: string
}

/** 正则校验预置项（业务表单录入时按此校验文本类字段） */
export const REGEX_PRESETS: RegexPreset[] = [
  { code: 'phone', label: '手机号', pattern: '^1[3-9]\\d{9}$' },
  { code: 'email', label: '邮箱', pattern: '^[\\w.-]+@[\\w-]+(\\.[\\w-]+)+$' },
  {
    code: 'idcard',
    label: '身份证号',
    pattern: '^\\d{6}(18|19|20)\\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx]$'
  },
  { code: 'url', label: '网址', pattern: '^https?://[\\w.-]+(\\.[\\w-]+)+.*$' },
  { code: 'digit', label: '纯数字', pattern: '^\\d+$' },
  { code: 'custom', label: '自定义', pattern: '' }
]

/**
 * 字段校验配置：挂在字典分类上（字段固有约束，跨位置一致）
 * 各项均为可选，未配即不校验；必填不在此处（必填是位置层属性）
 */
export interface FieldValidation {
  /** 唯一：该字段值在全表不可重复，仅文本/数字/手机/邮箱有意义 */
  unique?: boolean
  /** 最小字符数，仅文本类有意义 */
  minLength?: number | null
  /** 最大字符数，仅文本类有意义 */
  maxLength?: number | null
  /** 最小值，仅数字/金额有意义 */
  min?: number | null
  /** 最大值，仅数字/金额有意义 */
  max?: number | null
  /** 正则预置编码，仅文本类有意义 */
  regexPreset?: RegexPresetCode | null
  /** 自定义正则源串，regexPreset='custom' 时生效 */
  regexCustom?: string
}

/** 字段类型编码 → 中文名映射（列表标签展示用） */
export const FIELD_TYPE_LABEL_MAP: Record<DictFieldType, string> = FIELD_TYPE_OPTIONS.reduce(
  (map, opt) => {
    map[opt.value] = opt.label
    return map
  },
  {} as Record<DictFieldType, string>
)

/** 附件上传字段可选的文件格式（value 为格式编码，accept 供上传控件校验，exts 供提示展示） */
export interface FileFormatOption {
  label: string
  value: string
  /** 对应的 input accept 片段（后缀，逗号分隔） */
  accept: string
  /** 展示用后缀说明 */
  exts: string
}

/** 附件上传可选文件格式选项（file 类型字段配置允许上传的格式） */
export const FILE_FORMAT_OPTIONS: FileFormatOption[] = [
  { label: 'PDF', value: 'pdf', accept: '.pdf', exts: '.pdf' },
  { label: 'Word', value: 'word', accept: '.doc,.docx', exts: '.doc/.docx' },
  { label: 'Excel', value: 'excel', accept: '.xls,.xlsx', exts: '.xls/.xlsx' },
  { label: 'PPT', value: 'ppt', accept: '.ppt,.pptx', exts: '.ppt/.pptx' },
  { label: '图片', value: 'image', accept: '.jpg,.jpeg,.png,.gif', exts: '.jpg/.png/.gif' },
  { label: '压缩包', value: 'zip', accept: '.zip,.rar,.7z', exts: '.zip/.rar/.7z' },
  { label: '文本', value: 'txt', accept: '.txt', exts: '.txt' }
]

/** 文件格式编码 → 选项映射（标签/后缀展示复用） */
export const FILE_FORMAT_MAP: Record<string, FileFormatOption> = FILE_FORMAT_OPTIONS.reduce(
  (map, opt) => {
    map[opt.value] = opt
    return map
  },
  {} as Record<string, FileFormatOption>
)

/** 字典分类数据结构（一个分类即一个业务字段） */
export interface DictDefinition {
  id: number
  /** 字段编码：全局唯一、带实体前缀，用于识别字段与加载字典项 */
  dictCode: string
  /** 记录里的属性名（数据键），缺省与 dictCode 相同；页面按它读写记录值 */
  dataKey?: string
  /** 引用的枚举字典编码：配置后按它取字典项，未配置时按自身 dictCode 取 */
  enumCode?: string
  /** 选项来源：business 表示选项取自业务数据（人员、合同、项目等），不在字典里维护 */
  optionSource?: 'business'
  dictName: string
  /** 所属位置-菜单编码（一级定位，与字段位置配置同一套目录） */
  menu: string
  /** 所属位置-菜单显示名 */
  menuName: string
  /** 所属位置-子页面编码（二级定位） */
  subPage: string
  /** 所属位置-子页面显示名 */
  subPageName: string
  /** 所属位置-子模块编码（三级定位） */
  subModule: string
  /** 所属位置-子模块显示名 */
  subModuleName: string
  /** 字段类型：仅 select 类型维护字典项作为下拉选项 */
  fieldType: DictFieldType
  /** 允许的文件格式编码列表：仅 file 类型有效，为空表示不限格式 */
  fileFormats?: string[]
  /** 下拉是否可搜索：1 可输入关键词检索 / 0 仅下拉选择，仅 select 类型有意义 */
  searchable?: number
  /** 业务表单录入框的提示语（占位文字），为空则用类型默认提示 */
  placeholder?: string
  /** 字段默认值：文本/数字为原值，多选类为数组，开关为布尔，为空表示无默认 */
  defaultValue?: string | number | boolean | string[] | null
  /**
   * 字段校验配置：唯一/长度/范围/正则，字段固有约束跨位置一致。
   * null 表示显式清空（编辑时清掉全部校验项需要传 null 覆盖旧值，传 undefined 会被合并逻辑跳过）
   */
  validation?: FieldValidation | null
  /** 该字段在所属位置是否必填：1 必填 / 0 非必填 */
  required: number
  status: number
  remark: string
  itemCount?: number
  /** 引用的枚举字典名称（仅详情返回，未配置枚举字典时为空） */
  enumName?: string
  /** 共用同一枚举字典的其他字段「模块·字段名」（仅详情返回），改字典项会同时影响它们 */
  sharedFields?: string[]
  /** 运行时解析到本定义的编排数（仅详情返回，含降级解析的外部编排），大于 0 时不可修改所属位置 */
  locationUsage?: number
  /** 创建人姓名（列表展示，缺省由服务端补默认） */
  creatorName?: string
  createTime: string
  updateTime: string
}

/** 字典项数据结构 */
export interface DictItem {
  id: number
  dictCode: string
  itemCode: string
  itemName: string
  orderNum: number
  parentItemId: number | null
  /** 上级字典项名称（列表接口解析返回，可能来自其他字典） */
  parentItemName?: string
  status: number
  /** 是否被业务数据引用（1 是 / 0 否），列表接口按实际业务数据实时计算 */
  referenced: number
  /** 被引用的业务记录条数，列表接口实时计算 */
  referencedCount?: number
  /** 系统预置项（1 是 / 0 否）：不可删除、停用、改编码，名称与排序可改 */
  preset?: number
  createTime: string
  updateTime: string
}

/** 枚举映射明细：一个上级字典项对应多个下级字典项 */
export interface DictMappingItem {
  parentItemId: number
  childItemIds: number[]
}

/** 枚举映射数据结构 */
export interface DictMapping {
  id: number
  mappingName: string
  parentDictCode: string
  childDictCode: string
  status: number
  mappingItems: DictMappingItem[]
  createTime: string
  updateTime: string
}

/** 字典项值类型：itemCode 一律存字符串，number 表示业务值为数字 */
export type DictValueType = 'string' | 'number'

/** 字典分类下拉选项（枚举映射选项接口额外返回模块、启用项数与状态） */
export interface DictOption {
  /** 字典键：枚举字典的 enumCode，或无枚举字典字段的 dictCode */
  dictCode: string
  dictName: string
  /** 所属模块显示名，下拉显示为「名称（模块）」 */
  module?: string
  /** 启用字典项数 */
  itemCount?: number
  /** 1 启用 / 0 停用 */
  status?: number
}

/** 字典分类列表查询参数 */
export interface DictDefinitionListParams {
  dictName?: string
  /** 按所属位置-菜单筛选 */
  menu?: string
  /** 按所属位置-子页面筛选 */
  subPage?: string
  /** 按所属位置-子模块筛选 */
  subModule?: string
  /** 按字段类型筛选 */
  fieldType?: DictFieldType
  /** 按状态筛选：1 启用 / 0 停用 */
  status?: number
  /** 按字典编码筛选（模糊匹配） */
  dictCode?: string
  /** 按是否必填筛选：1 必填 / 0 非必填 */
  required?: number
  page?: number
  pageSize?: number
}

/**
 * 获取字典分类列表（分页）
 * GET /admin/sys/dict/definition/list
 */
export function getDictDefinitionList(params?: DictDefinitionListParams) {
  return request.get<{
    list: DictDefinition[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/dict/definition/list',
    params
  })
}

/**
 * 获取字典分类下拉选项（供枚举映射的上级/下级字典选择）
 * GET /admin/sys/dict/definition/options
 */
export function getDictDefinitionOptions() {
  return request.get<DictOption[]>({
    url: '/admin/sys/dict/definition/options'
  })
}

/**
 * 新增字典分类
 * POST /admin/sys/dict/definition/add
 */
export function addDictDefinition(data: Partial<DictDefinition>) {
  return request.post<DictDefinition>({
    url: '/admin/sys/dict/definition/add',
    data
  })
}

/**
 * 更新字典分类（字典编码不可修改）
 * PUT /admin/sys/dict/definition/update
 */
export function updateDictDefinition(data: Partial<DictDefinition> & { id: number }) {
  return request.put({
    url: '/admin/sys/dict/definition/update',
    data
  })
}

/**
 * 切换字典分类状态（启用/停用）
 * PUT /admin/sys/dict/definition/update-status
 */
export function updateDictDefinitionStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/dict/definition/update-status',
    data: { id, status }
  })
}

/**
 * 删除字典分类
 * DELETE /admin/sys/dict/definition/delete/:id
 */
export function deleteDictDefinition(id: number) {
  return request.del({
    url: `/admin/sys/dict/definition/delete/${id}`
  })
}

/**
 * 获取指定字典下的字典项列表
 * GET /admin/sys/dict/item/list
 */
export function getDictItemList(dictCode: string) {
  // valueType：字典键的值类型，number 时读取方需把字符串 itemCode 转为数字
  return request.get<{ list: DictItem[]; valueType?: DictValueType }>({
    url: '/admin/sys/dict/item/list',
    params: { dictCode }
  })
}

/**
 * 新增字典项
 * POST /admin/sys/dict/item/add
 */
export function addDictItem(data: Partial<DictItem>) {
  return request.post({
    url: '/admin/sys/dict/item/add',
    data
  })
}

/**
 * 更新字典项
 * PUT /admin/sys/dict/item/update
 */
export function updateDictItem(data: Partial<DictItem> & { id: number }) {
  return request.put({
    url: '/admin/sys/dict/item/update',
    data
  })
}

/**
 * 切换字典项状态（启用/停用）
 * PUT /admin/sys/dict/item/update-status
 */
export function updateDictItemStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/dict/item/update-status',
    data: { id, status }
  })
}

/**
 * 删除字典项（已被业务引用的不可删除，仅可停用）
 * DELETE /admin/sys/dict/item/delete/:id
 */
export function deleteDictItem(id: number) {
  return request.del({
    url: `/admin/sys/dict/item/delete/${id}`
  })
}

/**
 * 获取枚举映射列表
 * GET /admin/sys/dict/mapping/list
 * @param params.mappingName 按映射名称模糊筛选
 * @param params.dictCode 只返回该字典参与（作为上级或下级）的映射
 */
export function getDictMappingList(params?: { mappingName?: string; dictCode?: string }) {
  return request.get<{ list: DictMapping[] }>({
    url: '/admin/sys/dict/mapping/list',
    params
  })
}

/**
 * 新增枚举映射
 * POST /admin/sys/dict/mapping/add
 */
export function addDictMapping(data: Partial<DictMapping>) {
  return request.post({
    url: '/admin/sys/dict/mapping/add',
    data
  })
}

/**
 * 更新枚举映射
 * PUT /admin/sys/dict/mapping/update
 */
export function updateDictMapping(data: Partial<DictMapping> & { id: number }) {
  return request.put({
    url: '/admin/sys/dict/mapping/update',
    data
  })
}

/**
 * 删除枚举映射
 * DELETE /admin/sys/dict/mapping/delete/:id
 */
export function deleteDictMapping(id: number) {
  return request.del({
    url: `/admin/sys/dict/mapping/delete/${id}`
  })
}

// ==================== 字段位置绑定 ====================

/**
 * 位置目录节点：菜单 → 子页面 → 子模块 三级级联
 * 用于把字段（字典分类）绑定到具体菜单子页面的子模块
 */
export interface PlacementNode {
  /** 节点值（模块/子页面/子模块的唯一编码） */
  value: string
  /** 节点显示名称 */
  label: string
  /** 下级节点（子模块为叶子，无 children） */
  children?: PlacementNode[]
  /** 叶子位置类型：form 表单位置（画表单）｜list 列表位置（画列表列）。缺省视为 form（向后兼容） */
  nodeKind?: PlacementNodeKind
}

/** 叶子位置类型：form 表单位置 / list 列表位置。缺省 form */
export type PlacementNodeKind = 'form' | 'list'

/**
 * 位置节点类型（二期）：区分字段与布局容器
 * field 字段节点（绑定字典分类）｜group 分组容器｜columns 分栏容器｜tabs 标签页容器
 * column 列表列节点（三期，绑定字典分类作数据 key，含列宽/对齐/格式化等列属性）
 * 布局容器节点无 dictCode，用 title 展示，可作为其他节点的 parent
 */
export type PlacementNodeType = 'field' | 'group' | 'columns' | 'tabs' | 'column'

/**
 * 字段位置绑定数据结构
 * 一个字段可绑定到多个位置，是否必填跟随每个位置各自配置
 * 二期起 placement 从平铺列表升级为树：nodeType 区分字段/容器，parentId 挂父容器，colSpan 占列
 */
/**
 * 字段位置范围：用于把「按编码查绑定」收窄到具体位置，避免同名编码串位。
 *
 * 背景：dictCode 非唯一——206 个编码存在跨字典重名（'name' 承载 11 种含义、'status' 4 种），
 * 仅按编码查询会把无关字段的绑定一并取回。三级齐全时构成精确定位四元组。
 */
export interface DictFieldScope {
  menu?: string
  subPage?: string
  subModule?: string
}

export interface DictFieldPlacement {
  id: number
  /** 节点类型：字段 or 布局容器，缺省视为 field（存量数据兼容） */
  nodeType?: PlacementNodeType
  /** 父容器节点 id，null/0 表示挂在顶层（存量数据默认顶层） */
  parentId?: number | null
  /** 容器标题：仅 group/columns/tabs 有意义，字段节点为空 */
  title?: string
  /** 占列数：1-4，字段在分栏容器内占几列，缺省整行（存量数据默认整行） */
  colSpan?: number
  /** 所属字段（字典分类）编码，布局容器节点为空 */
  dictCode: string
  /** 菜单编码（一级定位） */
  menu: string
  /** 菜单显示名 */
  menuName: string
  /** 子页面编码（二级定位） */
  subPage: string
  /** 子页面显示名 */
  subPageName: string
  /** 子模块编码（三级定位） */
  subModule: string
  /** 子模块显示名 */
  subModuleName: string
  /** 同一位置内字段的显示顺序（升序），页面字段编排视图拖拽调整 */
  orderNum: number
  /** 是否必填：1 必填 0 非必填 */
  required: number
  /** 状态：1 启用 0 停用 */
  status: number
  /** —— 列表列属性（仅 nodeType=column，列表位置有意义）—— */
  /** 表头文案，空则用字典字段名 dictName */
  columnLabel?: string
  /** 列宽（像素），空则自适应 */
  columnWidth?: number | null
  /** 列最小宽度（像素），设置后列可伸缩且不小于此值；与 columnWidth 互斥（优先 min-width） */
  columnMinWidth?: number | null
  /** 列对齐：left / center / right */
  columnAlign?: 'left' | 'center' | 'right'
  /** 列格式化：text 纯文本 / tag 标签 / amount 金额千分位 / date 日期 / index 行序号列 */
  columnFormat?: 'text' | 'tag' | 'amount' | 'date' | 'index'
  /** 列固定：left 固定左侧 / right 固定右侧，缺省不固定（宽表首列/关键列锚定用） */
  columnFixed?: 'left' | 'right'
  /** 列显隐：1 显示 0 隐藏（隐藏列保留配置不渲染），缺省视为显示 */
  visible?: number
  createTime: string
  updateTime: string
}

/**
 * 页面字段编排项：按位置反查得到的字段，含位置绑定信息 + 关联字段的名称/类型
 * 供「页面字段编排」视图展示与拖拽排序
 */
export interface PlacementFieldItem extends DictFieldPlacement {
  /**
   * 关联到的字典分类 id（本项自身的 id 是位置绑定 id，两者不同）。
   * 编辑字段定义层属性时必须用它定位，不可用 dictCode 反查——
   * dictCode 不唯一（status/name/customerId 等跨模块复用），反查会命中别模块的同名定义
   */
  defId?: number | null
  /**
   * 记录里的属性名（数据键）：页面读写 row / model / entity、插槽名、标签映射、隐藏列都按它；缺省同 dictCode。
   * 取数接口总会带出；设计器画布、页面自拼的列可能没有，所以标为可选，统一经 fieldKey() 读取，不要直接读本属性
   */
  dataKey?: string
  /** 关联字典分类引用的枚举字典编码：配置后选项按它取、值为编码；未配置按 dictCode 取、值为名称 */
  enumCode?: string
  /** 关联字典分类的字段名称 */
  dictName: string
  /** 关联字典分类的字段类型 */
  fieldType: DictFieldType
  /** file 类型允许的文件格式 */
  fileFormats: string[]
  /** 下拉是否可搜索：1 可检索 / 0 仅下拉，仅 select 类型有意义（供画布预览标注） */
  searchable?: number
  /** 关联字典分类的提示语（设计器画布预览与属性面板回填用） */
  placeholder?: string
  /** 关联字典分类的默认值（设计器属性面板回填用） */
  defaultValue?: string | number | boolean | string[] | null
  /** 关联字典分类的校验配置（设计器校验规则页回填用），null 表示未配置 */
  validation?: FieldValidation | null
  /** 关联字段定义整体状态：0 表示该字段的定义已停用 */
  dictStatus: number
  /**
   * 字段权限：1 表示当前人员对该字段只读（可见不可编辑），由取数接口按角色字段权限标注，缺省可编辑。
   * 不可见的字段取数接口直接不返回；设计态（scene=design）不标注
   */
  readonly?: number
}

/**
 * 获取位置目录树（菜单→子页面→子模块三级级联）
 * GET /admin/sys/dict/placement/catalog
 */
export function getPlacementCatalog() {
  return request.get<PlacementNode[]>({
    url: '/admin/sys/dict/placement/catalog'
  })
}

/**
 * 获取指定字段的位置绑定列表
 *
 * @param dictCode 字段编码。注意它非唯一——同一编码可跨模块承载不同字段
 * @param scope 可选的位置范围，按 menu/subPage/subModule 收窄查询。
 *   不传则按编码全量返回，同名编码的绑定会一并取回（串位）；
 *   三级齐全时构成精确定位四元组，只返回该位置的绑定。
 * GET /admin/sys/dict/placement/list
 */
export function getFieldPlacementList(dictCode: string, scope?: DictFieldScope) {
  return request.get<{ list: DictFieldPlacement[] }>({
    url: '/admin/sys/dict/placement/list',
    params: { dictCode, ...scope }
  })
}

/**
 * 新增字段位置绑定
 * POST /admin/sys/dict/placement/add
 */
export function addFieldPlacement(data: Partial<DictFieldPlacement>) {
  return request.post<DictFieldPlacement>({
    url: '/admin/sys/dict/placement/add',
    data
  })
}

/**
 * 更新字段位置绑定
 * PUT /admin/sys/dict/placement/update
 */
export function updateFieldPlacement(data: Partial<DictFieldPlacement> & { id: number }) {
  return request.put({
    url: '/admin/sys/dict/placement/update',
    data
  })
}

/**
 * 切换字段位置绑定状态（启用/停用）
 * PUT /admin/sys/dict/placement/update-status
 */
export function updateFieldPlacementStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/dict/placement/update-status',
    data: { id, status }
  })
}

/**
 * 删除字段位置绑定
 * DELETE /admin/sys/dict/placement/delete/:id
 */
export function deleteFieldPlacement(id: number) {
  return request.del({
    url: `/admin/sys/dict/placement/delete/${id}`
  })
}

/** 按位置反查字段的查询参数（三级定位缺一不可） */
export interface FieldsByLocationParams {
  menu: string
  subPage: string
  subModule: string
  /**
   * 取数场景：design 为字段编排设计态 / 角色字段权限配置，需看到位置内全部字段，豁免字段权限过滤；
   * 缺省为业务运行态，按当前人员字段权限过滤不可见字段、标注只读字段
   */
  scene?: 'design'
}

/**
 * 按位置（菜单/子页面/子模块）反查绑定到该位置的字段列表
 * 用于「页面字段编排」视图，按显示顺序升序返回
 * GET /admin/sys/dict/placement/fields-by-location
 */
export function getFieldsByPlacement(params: FieldsByLocationParams) {
  return request.get<{ list: PlacementFieldItem[] }>({
    url: '/admin/sys/dict/placement/fields-by-location',
    params
  })
}

/**
 * 批量保存某位置内字段的显示顺序
 * PUT /admin/sys/dict/placement/sort
 * @param orders 拖拽后的顺序列表，每项含位置绑定 id 与新排序号
 */
export function sortFieldPlacements(orders: { id: number; orderNum: number }[]) {
  return request.put({
    url: '/admin/sys/dict/placement/sort',
    data: { orders }
  })
}

// ==================== 三期：字段联动显隐规则 ====================

/**
 * 联动条件的比较运算符
 * 覆盖等值、包含、空值、数值区间四类判断，适配文本/选项/数字字段
 */
export type LinkageOperator =
  | 'eq' // 等于
  | 'ne' // 不等于
  | 'contains' // 包含（多选/文本）
  | 'notContains' // 不包含
  | 'empty' // 为空
  | 'notEmpty' // 不为空
  | 'gt' // 大于
  | 'lt' // 小于

/** 联动运算符下拉可选项（供规则编辑界面渲染） */
export const LINKAGE_OPERATOR_OPTIONS: { value: LinkageOperator; label: string }[] = [
  { value: 'eq', label: '等于' },
  { value: 'ne', label: '不等于' },
  { value: 'contains', label: '包含' },
  { value: 'notContains', label: '不包含' },
  { value: 'empty', label: '为空' },
  { value: 'notEmpty', label: '不为空' },
  { value: 'gt', label: '大于' },
  { value: 'lt', label: '小于' }
]

/**
 * 触发规则时对目标字段执行的动作
 * show/hide 控制显隐，require/optional 控制是否必填
 */
export type LinkageAction = 'show' | 'hide' | 'require' | 'optional'

/** 联动动作下拉可选项 */
export const LINKAGE_ACTION_OPTIONS: { value: LinkageAction; label: string }[] = [
  { value: 'show', label: '显示目标字段' },
  { value: 'hide', label: '隐藏目标字段' },
  { value: 'require', label: '目标字段设为必填' },
  { value: 'optional', label: '目标字段设为非必填' }
]

/** 多条件之间的逻辑关系 */
export type LinkageLogic = 'and' | 'or'

/**
 * 单条联动条件：当「源字段」的值与「比较值」满足「运算符」时命中
 * sourcePlacementId 指向同一位置内另一个字段的位置绑定 id
 */
export interface LinkageCondition {
  sourcePlacementId: number
  operator: LinkageOperator
  /** 比较值；empty/notEmpty 运算符下忽略 */
  value?: string | number | boolean
}

/**
 * 字段联动显隐规则（按页面位置维度管理）
 * 一条规则 = 若干条件（按 logic 组合）命中后，对目标字段执行 action
 */
export interface FieldLinkageRule {
  id?: number
  /** 三级位置定位，规则仅在该位置内生效 */
  menu: string
  subPage: string
  subModule: string
  /** 规则名称，便于列表识别 */
  name: string
  /** 目标字段的位置绑定 id（被控制显隐/必填的字段） */
  targetPlacementId: number
  /** 命中后执行的动作 */
  action: LinkageAction
  /** 多条件逻辑关系 */
  logic: LinkageLogic
  /** 条件列表 */
  conditions: LinkageCondition[]
  /** 是否启用 */
  enabled: boolean
  createTime?: string
  updateTime?: string
}

/**
 * 查询某页面位置下的全部联动规则
 * GET /admin/sys/dict/linkage/list
 */
export function getFieldLinkageRules(params: FieldsByLocationParams) {
  return request.get<{ list: FieldLinkageRule[] }>({
    url: '/admin/sys/dict/linkage/list',
    params
  })
}

/**
 * 新增联动规则
 * POST /admin/sys/dict/linkage/add
 */
export function addFieldLinkageRule(data: FieldLinkageRule) {
  return request.post<FieldLinkageRule>({
    url: '/admin/sys/dict/linkage/add',
    data
  })
}

/**
 * 更新联动规则
 * PUT /admin/sys/dict/linkage/update
 */
export function updateFieldLinkageRule(data: FieldLinkageRule) {
  return request.put({
    url: '/admin/sys/dict/linkage/update',
    data
  })
}

/**
 * 删除联动规则
 * DELETE /admin/sys/dict/linkage/delete/:id
 */
export function deleteFieldLinkageRule(id: number) {
  return request.del({
    url: `/admin/sys/dict/linkage/delete/${id}`
  })
}
