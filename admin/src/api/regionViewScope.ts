import request from '@/utils/http'

/**
 * 线索分配 / 商机分配查看范围配置（一个地区只对应一名查看人，一名查看人可对应多个地区）。
 * 只控制查看人在「线索分配」「商机分配」页能看到哪些地区的数据，不派待办、不设负责人。
 * 两个配置同构，接口按 kind 区分路径。
 */

/** 查看范围配置类别：线索分配 / 商机分配 */
export type RegionViewScopeKind = 'clue' | 'opportunity'

/** 各类别的接口路径前缀 */
const BASE_URL: Record<RegionViewScopeKind, string> = {
  clue: '/admin/crm/clue-view-scope',
  opportunity: '/admin/crm/opportunity-view-scope'
}

/** 查看范围配置记录 */
export interface RegionViewScope {
  id: number
  province: string
  /** 省级配置为空串 */
  city: string
  viewerId: number
  viewerName: string
  /** 查看人当前是否在职（停用时列表加标签，编辑不回填） */
  viewerActive?: boolean
  /** 配置范围：市级 / 省级 */
  scope?: string
  /** 区域展示文本：市级「省 / 市」，省级「省」 */
  regionText?: string
  creatorName: string
  /** 创建人人员档案编号（D82），非人员创建人为 null */
  creatorId?: number | null
  createTime: string
}

export interface RegionViewScopeListParams {
  province?: string
  city?: string
  viewerId?: number
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

export interface RegionViewScopeListResult {
  list: RegionViewScope[]
  pagination: { page: number; pageSize: number; total: number }
}

/**
 * 保存参数：新增传 regions（每项为 [省] 或 [省, 市]，每个地区各生成一条配置）；
 * 编辑传 id + province + city（单条）
 */
export interface RegionViewScopeSavePayload {
  id?: number
  viewerId: number
  regions?: string[][]
  province?: string
  city?: string
}

/** 默认查看人：业务区域未匹配到查看人的数据由默认查看人查看 */
export interface RegionViewScopeDefaultViewer {
  viewerId: number | null
  viewerName: string
  viewerActive: boolean
}

/**
 * 分页查询查看范围配置
 * @param kind 配置类别
 * @param params 筛选与分页参数
 */
export function getRegionViewScopes(
  kind: RegionViewScopeKind,
  params: RegionViewScopeListParams = {}
) {
  return request.get<RegionViewScopeListResult>({ url: `${BASE_URL[kind]}/list`, params })
}

/**
 * 保存查看范围配置：批量新增或单条编辑；任一地区已被占用时整体拒绝
 * @param kind 配置类别
 * @param data 保存参数
 */
export function saveRegionViewScope(kind: RegionViewScopeKind, data: RegionViewScopeSavePayload) {
  return request.post<RegionViewScope[] | RegionViewScope>({ url: `${BASE_URL[kind]}/save`, data })
}

/**
 * 删除查看范围配置
 * @param kind 配置类别
 * @param id 配置 ID
 */
export function deleteRegionViewScope(kind: RegionViewScopeKind, id: number) {
  return request.del({ url: `${BASE_URL[kind]}/delete/${id}` })
}

/**
 * 读取默认查看人
 * @param kind 配置类别
 */
export function getRegionViewScopeDefaultViewer(kind: RegionViewScopeKind) {
  return request.get<RegionViewScopeDefaultViewer>({ url: `${BASE_URL[kind]}/default` })
}

/**
 * 保存默认查看人
 * @param kind 配置类别
 * @param data 默认查看人 ID
 */
export function saveRegionViewScopeDefaultViewer(
  kind: RegionViewScopeKind,
  data: { viewerId: number }
) {
  return request.post<RegionViewScopeDefaultViewer>({ url: `${BASE_URL[kind]}/default/save`, data })
}
