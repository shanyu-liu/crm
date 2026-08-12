// @ts-nocheck
/**
 * 通用审批流 Mock
 * - 全系统各业务详情共用：按 entityType + entityId 查询该记录的审批流实例
 * - 为后续接入真实审批流引擎预留数据形态，现阶段提供多状态演示数据
 */

import type { ApprovalFlowInstance } from '@/api/approvalFlow'

// 审批流实例存储（内存，演示种子）。key 语义：entityType + entityId 唯一定位一条业务记录的审批流。
const APPROVAL_FLOWS: ApprovalFlowInstance[] = [
  // 合同：审批中（法务节点待审）
  {
    id: 1,
    entityType: 'contract',
    entityId: 1,
    flowName: '合同审批流程',
    status: '审批中',
    initiator: '张伟',
    initiateTime: '2026-07-20 09:30',
    nodes: [
      {
        id: 101,
        seq: 1,
        nodeName: '发起申请',
        approver: '张伟',
        result: '通过',
        comment: '合同条款已与客户确认，提交审批',
        time: '2026-07-20 09:30'
      },
      {
        id: 102,
        seq: 2,
        nodeName: '部门经理',
        approver: '李强',
        result: '通过',
        comment: '同意，金额在授权范围内',
        time: '2026-07-20 14:12'
      },
      {
        id: 103,
        seq: 3,
        nodeName: '法务审核',
        approver: '王芳',
        result: '审批中',
        comment: '',
        time: null
      },
      {
        id: 104,
        seq: 4,
        nodeName: '总经理',
        approver: '赵敏',
        result: '待审批',
        comment: '',
        time: null
      }
    ]
  },
  // 商机：审批通过（成本测算审批完成）
  {
    id: 2,
    entityType: 'opportunity',
    entityId: 1,
    flowName: '商机成本测算审批',
    status: '审批通过',
    initiator: '陈杰',
    initiateTime: '2026-07-15 10:05',
    nodes: [
      {
        id: 201,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '成本测算已完成，申请立项',
        time: '2026-07-15 10:05'
      },
      {
        id: 202,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '毛利率达标',
        time: '2026-07-15 16:40'
      },
      {
        id: 203,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '通过',
        comment: '同意立项',
        time: '2026-07-16 09:20'
      }
    ]
  },
  // 招投标：已退回
  {
    id: 3,
    entityType: 'bidding',
    entityId: 1,
    flowName: '投标立项审批',
    status: '已退回',
    initiator: '周涛',
    initiateTime: '2026-07-18 11:00',
    nodes: [
      {
        id: 301,
        seq: 1,
        nodeName: '发起申请',
        approver: '周涛',
        result: '通过',
        comment: '申请参与该项目投标',
        time: '2026-07-18 11:00'
      },
      {
        id: 302,
        seq: 2,
        nodeName: '标书评审',
        approver: '吴敏',
        result: '退回',
        comment: '资质材料不齐全，请补充后重新提交',
        time: '2026-07-18 15:30'
      }
    ]
  },
  // 客户：审批通过（客户等级调整审批）
  {
    id: 4,
    entityType: 'customer',
    entityId: 1,
    flowName: '客户等级调整审批',
    status: '审批通过',
    initiator: '张伟',
    initiateTime: '2026-07-10 09:00',
    nodes: [
      {
        id: 401,
        seq: 1,
        nodeName: '发起申请',
        approver: '张伟',
        result: '通过',
        comment: '客户成交额提升，申请上调等级',
        time: '2026-07-10 09:00'
      },
      {
        id: 402,
        seq: 2,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '通过',
        comment: '同意上调至 A 级',
        time: '2026-07-10 11:30'
      }
    ]
  },
  // 无合同报备审批：审批通过（对应列表种子 id=1）
  {
    id: 5,
    entityType: 'blankDraftApproval',
    entityId: 1,
    flowName: '无合同报备审批流程',
    status: '审批通过',
    initiator: '李慧敏',
    initiateTime: '2026-07-20 10:00',
    nodes: [
      {
        id: 501,
        seq: 1,
        nodeName: '发起申请',
        approver: '李慧敏',
        result: '通过',
        comment: '客户紧急抢修，无标准合同文本，申请无合同报备',
        time: '2026-07-20 10:00'
      },
      {
        id: 502,
        seq: 2,
        nodeName: '部门经理',
        approver: '李强',
        result: '通过',
        comment: '情况属实，同意先行起拟',
        time: '2026-07-20 15:20'
      }
    ]
  },
  // 无合同报备审批：审批中（对应列表种子 id=3）
  {
    id: 6,
    entityType: 'blankDraftApproval',
    entityId: 3,
    flowName: '无合同报备审批流程',
    status: '审批中',
    initiator: '超级管理员',
    initiateTime: '2026-07-25 09:15',
    nodes: [
      {
        id: 601,
        seq: 1,
        nodeName: '发起申请',
        approver: '超级管理员',
        result: '通过',
        comment: '新业务方向探索，尚无标准合同模板',
        time: '2026-07-25 09:15'
      },
      {
        id: 602,
        seq: 2,
        nodeName: '部门经理',
        approver: '李强',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 无合同报备审批：已驳回（对应列表种子 id=4）
  {
    id: 7,
    entityType: 'blankDraftApproval',
    entityId: 4,
    flowName: '无合同报备审批流程',
    status: '已退回',
    initiator: '李慧敏',
    initiateTime: '2026-07-28 16:00',
    nodes: [
      {
        id: 701,
        seq: 1,
        nodeName: '发起申请',
        approver: '李慧敏',
        result: '通过',
        comment: '零星技术服务，客户要求快速起拟',
        time: '2026-07-28 16:00'
      },
      {
        id: 702,
        seq: 2,
        nodeName: '部门经理',
        approver: '李强',
        result: '退回',
        comment: '金额较小可走标准模板，无需无合同报备',
        time: '2026-07-29 09:40'
      }
    ]
  }
]

/**
 * 查询某条业务记录的审批流实例
 * @param params entityType + entityId
 * @returns 匹配的审批流实例；无则返回 null（表示未发起审批）
 */
export function getApprovalFlowMock(params: { entityType?: string; entityId?: number | string }) {
  const { entityType, entityId } = params || {}
  const found = APPROVAL_FLOWS.find(
    (f) => f.entityType === entityType && String(f.entityId) === String(entityId)
  )
  return found || null
}
