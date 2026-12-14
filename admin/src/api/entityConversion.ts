// 字段转换配置接口层：供线索规则页查看并启停对应的「来源→线索」转换配置
import request from '@/utils/http'

/** 字段转换配置（字段规则由转换引擎消费，规则页只读名称与启停状态） */
export interface EntityConversion {
  id: number
  /** 配置名称 */
  name: string
  /** 来源实体，如 contract、bidding */
  sourceEntity: string
  /** 触发场景，如 expiry、bidFail */
  triggerScene: string
  /** 目标实体，如 clue */
  targetEntity: string
  /** 状态：1 启用，0 停用 */
  status: number
  /** 空值策略 */
  emptyStrategy: string
  createTime: string
  updateTime: string
}

/** 字段转换配置列表查询条件 */
export interface EntityConversionQuery {
  name?: string
  sourceEntity?: string
  status?: number
  page?: number
  pageSize?: number
}

/** 字段转换配置分页结果 */
export interface EntityConversionPage {
  list: EntityConversion[]
  pagination: { page: number; pageSize: number; total: number }
}

/**
 * 获取字段转换配置列表（分页）
 * GET /admin/crm/entity-conversion/list
 * @param params 查询条件
 */
export function getEntityConversionList(params: EntityConversionQuery) {
  return request.get<EntityConversionPage>({ url: '/admin/crm/entity-conversion/list', params })
}

/**
 * 启用或停用字段转换配置
 * PUT /admin/crm/entity-conversion/status/:id
 * @param id 配置 ID
 * @param status 1 启用，0 停用
 */
export function toggleEntityConversionStatus(id: number, status: 0 | 1) {
  return request.put({ url: `/admin/crm/entity-conversion/status/${id}`, data: { status } })
}
