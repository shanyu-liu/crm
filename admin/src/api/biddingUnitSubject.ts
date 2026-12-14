import request from '@/utils/http'

/** 招投标项目可选的投标单位主体。 */
export interface BiddingUnitSubject {
  id: number
  /** 投标主体编号：全系统业务编号（前缀 ZT-年月-流水-校验位），系统生成 */
  code: string
  subjectName: string
  dataCode: string
  status: number
  financeCode: string
  remark: string
  extAttr: string
  creatorName: string
  /** 创建人人员档案编号（D82），非人员创建人为 null */
  creatorId?: number | null
  createTime: string
  updaterName: string
  updateTime: string
}

export interface BiddingUnitSubjectListParams {
  /** 按投标主体编号（业务编号）模糊匹配 */
  code?: string
  biddingSubjectName?: string
  dataCode?: string
  status?: number
  financeCode?: string
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 获取投标单位主体列表。 */
export function getBiddingUnitSubjectList(params?: BiddingUnitSubjectListParams) {
  return request.get<PageData<BiddingUnitSubject>>({
    url: '/admin/crm/bidding-unit-subject/list',
    params
  })
}

/** 新增投标单位主体。 */
export function addBiddingUnitSubject(data: Partial<BiddingUnitSubject>) {
  return request.post({ url: '/admin/crm/bidding-unit-subject/add', data })
}

/** 更新投标单位主体。 */
export function updateBiddingUnitSubject(data: Partial<BiddingUnitSubject> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding-unit-subject/update', data })
}

/** 启用或停用投标单位主体。 */
export function updateBiddingUnitSubjectStatus(id: number, status: number) {
  return request.put({
    url: '/admin/crm/bidding-unit-subject/update-status',
    data: { id, status }
  })
}

/** 删除投标单位主体。 */
export function deleteBiddingUnitSubject(id: number) {
  return request.del({ url: `/admin/crm/bidding-unit-subject/delete/${id}` })
}
