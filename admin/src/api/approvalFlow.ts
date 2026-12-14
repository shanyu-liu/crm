import request from '@/utils/http'

/**
 * 通用审批流（为后续接入审批流系统预留的统一读取层）
 * - 全系统各业务详情共用：按 实体类型 + 记录ID 查询该记录的审批流实例
 * - 现阶段由 mock 提供演示数据，将来接入真实审批流引擎时只需替换本文件的接口实现
 */

/** 单个审批节点结果 */
export type ApprovalResult = '待审批' | '审批中' | '通过' | '退回'

/**
 * 审批流整体状态
 * 「已撤回」为发起人主动撤回整单：与「已退回」同属可重新发起的终态，
 * 区别在于没有任何审批人作出过结论（由标书审核的「已撤回」映射而来）
 */
export type ApprovalStatus = '未发起' | '审批中' | '审批通过' | '已退回' | '已撤回'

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
  /** 流程分类短名，用作类别标签文字，如 合同审批 / 变更审批 / 续期审批 */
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
  /**
   * 审批标的摘要（可选）：同一类别下多张单据时用于区分，如标书名称、变更字段
   * 例：标书审核的三份卷册同属「标书审核」类别，靠本字段区分是商务卷还是技术卷
   */
  subject?: string
  /**
   * 审批标的记录 ID（可选）：审批单挂在上级实体名下、实际审批的是其子记录时用于定位，
   * 例：客户名下关键人/经营单元的新增与变更审批，entityId 为客户 ID，本字段为关键人/单元 ID。
   * 子记录可改名、可重名，按 subject 匹配会串单或丢单，须按本字段匹配
   */
  targetId?: number | string
  /**
   * 单据来源（可选）：非本模块自身发起、而是由其他业务模块的审核数据映射而来时标注
   * 例：招投标的「标书审核」实际来自标书审核模块，标注后详情可提示去处
   */
  sourceModule?: string
  /** 来源模块内的记录 ID（可选，与 sourceModule 成对出现） */
  sourceId?: number | string
  /** 是否可在审批流 Tab 就地处理（可选，目前仅客户审批申请为 true；其余流程只读） */
  handleable?: boolean
  /** 当前待处理节点的指定审批人用户 ID（可选，与 handleable 成对，用于判定按钮可见性） */
  approverId?: number
  /** 变更类申请的字段变化明细（可选，原值 → 新值） */
  changes?: ApprovalFieldChange[]
}

/** 变更申请的单个字段变化 */
export interface ApprovalFieldChange {
  field: string
  /** 字段中文名 */
  label: string
  /** 原值（已格式化为可读文本） */
  before: string
  /** 新值（已格式化为可读文本） */
  after: string
}

/** 审批处理参数 */
export interface ApprovalHandleParams {
  /** 审批流实例 ID */
  id: number
  result: '通过' | '驳回'
  /** 审批意见（驳回必填） */
  comment?: string
  /** 操作人用户 ID（服务端校验须为指定审批人或超级管理员） */
  operatorId: number
}

/**
 * 处理审批流当前节点（通过 / 驳回）
 * POST /admin/sys/approval-flow/handle
 * @param data 实例 ID + 结果 + 意见 + 操作人
 */
export function handleApprovalFlow(data: ApprovalHandleParams) {
  return request.post<boolean>({
    url: '/admin/sys/approval-flow/handle',
    data
  })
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
