import request from '@/utils/http'

/**
 * 无合同报备审批（收入合同管理 - 无合同报备的前置准入审批）
 * - 无合同报备发起合同审批前，必须先申请并获批「无合同报备审批」，再关联该审批方可提交合同审批
 * - 审批流转的节点与规则由外部流程平台配置，本层仅维护审批状态与关联所需的基本信息
 * - 现阶段由 mock 提供演示数据，将来接入真实审批流引擎时替换本文件接口实现即可
 */

/** 无合同报备审批状态 */
export type BlankDraftApprovalStatus = '审批中' | '审批通过' | '已驳回'

/** 附件/图片条目（原型阶段仅记录文件名与大小 KB） */
export interface BlankDraftFile {
  name: string
  size?: number
}

/** 无合同报备审批记录 */
export interface BlankDraftApproval {
  id: number
  /** 申请编号，系统生成 */
  code: string
  /** 申请内容 */
  applyContent: string
  /** 申请事项 */
  applyItem: string
  /** 详细说明 */
  detail: string
  /** 合同预计签订时间（YYYY-MM-DD），用于后续到期提醒补齐正式合同 */
  expectedSignDate: string
  /** 图片 */
  images: BlankDraftFile[]
  /** 附件 */
  attachments: BlankDraftFile[]
  /** 审批人 */
  approver: string
  /** 申请人 */
  applicant: string
  /** 申请时间 */
  applyTime: string
  /** 审批状态 */
  status: BlankDraftApprovalStatus
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取无合同报备审批列表（分页）
 * GET /admin/crm/contract/blank-draft-approval/list
 * @param params 筛选与分页参数
 */
export function getBlankDraftApprovalList(params?: {
  applyItem?: string
  applicant?: string
  status?: BlankDraftApprovalStatus | ''
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<BlankDraftApproval>>({
    url: '/admin/crm/contract/blank-draft-approval/list',
    params
  })
}

/**
 * 发起无合同报备审批申请
 * POST /admin/crm/contract/blank-draft-approval/apply
 * @param data 申请信息
 */
export function applyBlankDraftApproval(data: {
  applyContent: string
  applyItem: string
  detail?: string
  expectedSignDate: string
  images?: BlankDraftFile[]
  attachments?: BlankDraftFile[]
  approver: string
}) {
  return request.post<BlankDraftApproval>({
    url: '/admin/crm/contract/blank-draft-approval/apply',
    data
  })
}

/**
 * 审批操作（通过 / 驳回）
 * POST /admin/crm/contract/blank-draft-approval/handle/:id
 * @param id 审批记录 ID
 * @param data 审批结果与意见
 */
export function handleBlankDraftApproval(
  id: number,
  data: { result: '通过' | '驳回'; comment?: string }
) {
  return request.post({
    url: `/admin/crm/contract/blank-draft-approval/handle/${id}`,
    data
  })
}

/**
 * 获取已通过的无合同报备审批列表（供无合同报备关联选择）
 * GET /admin/crm/contract/blank-draft-approval/approved
 */
export function getApprovedBlankDraftList() {
  return request.get<BlankDraftApproval[]>({
    url: '/admin/crm/contract/blank-draft-approval/approved'
  })
}
