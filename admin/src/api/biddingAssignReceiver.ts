import request from '@/utils/http'
import type { ManagerOption } from '@/api/customer'

/** 招投标立项分配接收人配置（一个地区只对应一名接收人，一名接收人可对应多个地区） */
export interface BiddingAssignReceiver {
  id: number
  province: string
  /** 省级配置为空串 */
  city: string
  receiverId: number
  receiverName: string
  /** 接收人当前是否在职（停用视为未匹配，派发时继续向上匹配） */
  receiverActive?: boolean
  /** 接收人当前是否具备「招投标立项分配」菜单权限（缺权限视为未匹配，派发时继续向上匹配） */
  receiverHasMenu?: boolean
  /** 配置范围：市级 / 省级 */
  scope?: string
  /** 区域展示文本：市级「省 / 市」，省级「省」 */
  regionText?: string
  creatorName: string
  /** 创建人人员档案编号（D82），非人员创建人为 null */
  creatorId?: number | null
  createTime: string
}

export interface BiddingAssignReceiverListParams {
  province?: string
  city?: string
  receiverId?: number
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

export interface BiddingAssignReceiverListResult {
  list: BiddingAssignReceiver[]
  pagination: { page: number; pageSize: number; total: number }
}

/**
 * 保存参数：新增传 regions（每项为 [省] 或 [省, 市]，每个地区各生成一条配置）；
 * 编辑传 id + province + city（单条）
 */
export interface BiddingAssignReceiverSavePayload {
  id?: number
  receiverId: number
  regions?: string[][]
  province?: string
  city?: string
}

/** 默认接收人：业务区域未匹配到接收人的商机，待办发给默认接收人 */
export interface BiddingAssignDefaultReceiver {
  receiverId: number | null
  receiverName: string
  receiverActive: boolean
  /** 默认接收人当前是否具备「招投标立项分配」菜单权限 */
  receiverHasMenu?: boolean
}

/**
 * 分页查询接收人配置
 * @param params 筛选与分页参数
 */
export function getBiddingAssignReceivers(params: BiddingAssignReceiverListParams = {}) {
  return request.get<BiddingAssignReceiverListResult>({
    url: '/admin/crm/bidding-assign-receiver/list',
    params
  })
}

/**
 * 保存接收人配置：批量新增或单条编辑
 * @param data 保存参数
 */
export function saveBiddingAssignReceiver(data: BiddingAssignReceiverSavePayload) {
  return request.post<BiddingAssignReceiver[] | BiddingAssignReceiver>({
    url: '/admin/crm/bidding-assign-receiver/save',
    data
  })
}

/**
 * 删除接收人配置
 * @param id 配置 ID
 */
export function deleteBiddingAssignReceiver(id: number) {
  return request.del({ url: `/admin/crm/bidding-assign-receiver/delete/${id}` })
}

/** 读取默认接收人 */
export function getBiddingAssignDefaultReceiver() {
  return request.get<BiddingAssignDefaultReceiver>({
    url: '/admin/crm/bidding-assign-receiver/default'
  })
}

/**
 * 保存默认接收人
 * @param data 默认接收人 ID
 */
export function saveBiddingAssignDefaultReceiver(data: { receiverId: number }) {
  return request.post<BiddingAssignDefaultReceiver>({
    url: '/admin/crm/bidding-assign-receiver/default/save',
    data
  })
}

/**
 * 分页查询接收人候选人员：只含在职且具备「招投标立项分配」菜单权限的人员，与保存、匹配同一口径
 * GET /admin/crm/bidding-assign-receiver/candidates
 * 分页接口，需要全量时用 fetchAllPages 翻页拉取
 * @param page 分页参数
 */
export function getBiddingAssignReceiverCandidates(page: { page: number; pageSize: number }) {
  return request.get<{
    list: ManagerOption[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/crm/bidding-assign-receiver/candidates',
    params: page
  })
}
