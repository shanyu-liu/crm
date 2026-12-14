import request from '@/utils/http'

/**
 * 招投标立项审批接口
 * 项目状态五值：待提交（草稿）/ 已提交 / 审批中 / 审批通过 / 已驳回；
 * 两节点串行：部门负责人审批 → 分管领导审批，任一驳回即整单驳回，可修改后重新提交
 */

/** 项目状态（立项审批） */
export type InitApprovalStatus = '待提交' | '已提交' | '审批中' | '审批通过' | '已驳回'

/** 立项审批节点 */
export interface InitApprovalNode {
  seq: number
  nodeName: string
  approverId: number
  approverName: string
  /** 节点结果：待审批 / 审批中（当前激活）/ 通过 / 退回 */
  result: '待审批' | '审批中' | '通过' | '退回'
  comment: string
  /** 实际处理人（超管代审时与 approverName 不同） */
  handler: string
  time: string | null
}

/** 立项审批单（列表行；项目字段读取时按项目现值派生） */
export interface BiddingInitApproval {
  id: number
  /** 审批单号（LXSP-流水） */
  serialNo: string
  biddingId: number
  biddingCode: string
  biddingName: string
  /** 所属客户名称（按项目所属客户现名派生） */
  customerName: string
  customerId?: number | null
  customerGrade?: 'A' | 'B' | 'C' | ''
  createType: string
  bidType: string
  budget: number | null
  ownerName: string
  /** 审批单状态（不含待提交：草稿尚未生成审批单） */
  status: Exclude<InitApprovalStatus, '待提交'>
  /** 当前待处理节点名称（已结束为空串） */
  currentNode: string
  /** 当前节点审批人 ID（已结束为 null），用于「待本人审批」与操作权限判定 */
  currentApproverId: number | null
  currentApprover: string
  submitter: string
  /** 提交人的人员档案编号（历史单据可能缺失为 null） */
  submitterId: number | null
  submitTime: string
  finishTime: string | null
  nodes: InitApprovalNode[]
}

/** 立项审批列表查询参数 */
export interface InitApprovalListParams {
  biddingName?: string
  biddingCode?: string
  status?: string
  /** 提交人：所选人员的人员档案编号（精确匹配，缺编号的单据不命中；D83） */
  submitterId?: number
  /** 提交时间起（YYYY-MM-DD） */
  startTime?: string
  /** 提交时间止（YYYY-MM-DD） */
  endTime?: string
  /** 1=仅看当前节点审批人为本人的单据 */
  pendingMine?: number
  operatorId?: number
  page?: number
  pageSize?: number
}

/**
 * 立项审批列表（分页）
 * GET /admin/crm/bidding/init-approval/list
 */
export function getInitApprovalList(params?: InitApprovalListParams) {
  return request.get<{
    list: BiddingInitApproval[]
    pagination: { page: number; pageSize: number; total: number }
  }>({ url: '/admin/crm/bidding/init-approval/list', params })
}

/**
 * 提交（或驳回后重新提交）立项审批：服务端按提交口径校验必填，项目置「已提交」
 * POST /admin/crm/bidding/init-approval/submit/:id
 * @param biddingId 招投标项目 ID
 */
export function submitBiddingInitApproval(biddingId: number) {
  return request.post({ url: `/admin/crm/bidding/init-approval/submit/${biddingId}` })
}

/**
 * 处理立项审批当前节点（通过 / 驳回，驳回须填意见）
 * POST /admin/crm/bidding/init-approval/handle
 */
export function handleInitApproval(data: {
  id: number
  result: '通过' | '驳回'
  comment?: string
  /** 操作人用户 ID（服务端校验须为当前节点审批人或超级管理员） */
  operatorId: number
}) {
  return request.post({ url: '/admin/crm/bidding/init-approval/handle', data })
}
