import request from '@/utils/http'

/**
 * 通用审批流（为后续接入审批流系统预留的统一读取层）
 * - 全系统各业务详情共用：按 实体类型 + 记录ID 查询该记录的审批流实例
 * - 现阶段由 mock 提供演示数据，将来接入真实审批流引擎时只需替换本文件的接口实现
 */

/** 单个审批节点结果 */
export type ApprovalResult = '待审批' | '审批中' | '通过' | '退回'

/** 审批流整体状态 */
export type ApprovalStatus = '未发起' | '审批中' | '审批通过' | '已退回'

/** 审批流节点（时间轴的一环） */
export interface ApprovalNode {
  id: number
  /** 节点顺序（从 1 递增） */
  seq: number
  /** 节点名称，如 发起 / 部门经理 / 法务 / 总经理 */
  nodeName: string
  /** 审批人 */
  approver: string
  /** 节点结果 */
  result: ApprovalResult
  /** 审批意见 */
  comment: string
  /** 处理时间，未处理为 null */
  time: string | null
}

/** 一条业务记录的审批流实例（同一记录可挂多条，如 合同审批 / 变更审批 / 续期审批） */
export interface ApprovalFlowInstance {
  id: number
  /** 实体类型（customer / opportunity / contract / bidding / visit 等） */
  entityType: string
  /** 业务记录 ID */
  entityId: number | string
  /** 流程分类短名，用作子标签文字，如 合同审批 / 变更审批 / 续期审批 */
  category: string
  /** 审批单号，如 SP-2026-0720-001 */
  serialNo: string
  /** 流程名称，如 合同审批流程 */
  flowName: string
  /** 审批流状态 */
  status: ApprovalStatus
  /** 发起人 */
  initiator: string
  /** 发起时间 */
  initiateTime: string
  /** 审批节点时间轴 */
  nodes: ApprovalNode[]
}

/** 审批流查询参数 */
export interface ApprovalFlowParams {
  /** 实体类型 */
  entityType: string
  /** 业务记录 ID */
  entityId: number | string
}

/**
 * 查询某条业务记录的审批流实例列表（同一记录可能挂多条审批流）
 * GET /admin/sys/approval-flow/list
 * @param params 实体类型 + 记录 ID
 * @returns 审批流实例数组；未发起任何审批时返回空数组
 */
export function getApprovalFlows(params: ApprovalFlowParams) {
  return request.get<ApprovalFlowInstance[]>({
    url: '/admin/sys/approval-flow/list',
    params
  })
}
