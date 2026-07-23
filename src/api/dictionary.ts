import request from '@/utils/http'

/** 字典分类数据结构 */
export interface DictDefinition {
  id: number
  dictCode: string
  dictName: string
  module: string
  isSystem: number
  status: number
  remark: string
  itemCount?: number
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
  referenced: number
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

/** 字典分类下拉选项 */
export interface DictOption {
  dictCode: string
  dictName: string
}

/** 字典分类列表查询参数 */
export interface DictDefinitionListParams {
  dictName?: string
  module?: string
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
 * 获取所属模块下拉选项
 * GET /admin/sys/dict/module/options
 */
export function getDictModuleOptions() {
  return request.get<{ label: string; value: string }[]>({
    url: '/admin/sys/dict/module/options'
  })
}

/**
 * 新增字典分类
 * POST /admin/sys/dict/definition/add
 */
export function addDictDefinition(data: Partial<DictDefinition>) {
  return request.post({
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
 * 删除字典分类（系统内置不可删除）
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
  return request.get<{ list: DictItem[] }>({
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
 */
export function getDictMappingList(params?: { mappingName?: string }) {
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
