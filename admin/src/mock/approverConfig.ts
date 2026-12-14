// @ts-nocheck
/**
 * 审批节点审批人（固定默认值）：各审批流程的节点审批人从这里取，审批时按此校验处理人。
 * 审批人后续统一接入公司 BPM 平台，原型不提供「审批人设置」页面，也不开放修改接口（2026-11-04 用户定调）。
 *
 * 默认值与改造前写死的审批人一致，保证演示数据与既有探针口径不变：
 * - 立项审批：部门负责人审批 = 超级管理员，分管领导审批 = 李四
 * - 合同各类审批等：未指定人员时由超级管理员处理
 * - 客户/关键人/经营单元、无合同报备：表单不再选审批人，统一由超级管理员审批（2026-11-05）
 */
// organization 只在函数体内调用，避免模块顶层循环依赖
import { getUserNameByIdMock } from './organization'
import { SUPER_ADMIN_ID, SUPER_ADMIN_NAME } from './currentUser'

const ADMIN = { approverId: SUPER_ADMIN_ID, approverName: SUPER_ADMIN_NAME }

/**
 * 流程 → 节点 → 审批人；节点顺序即审批顺序。
 * 导出仅供探针临时换人验证「只认节点审批人」，业务代码只通过 getNodeApprover 读取
 */
export const mockApproverConfigs = [
  {
    flowKey: 'biddingCost',
    flowName: '招投标成本测算审批',
    nodes: [
      { nodeName: '商务负责人审批', ...ADMIN },
      { nodeName: '分管副总审批', approverId: 3, approverName: '李四' }
    ]
  },
  {
    flowKey: 'biddingInit',
    flowName: '招投标立项审批',
    nodes: [
      { nodeName: '部门负责人审批', ...ADMIN },
      { nodeName: '分管领导审批', approverId: 3, approverName: '李四' }
    ]
  },
  {
    flowKey: 'contract',
    flowName: '合同审批（含变更）',
    nodes: [
      { nodeName: '部门经理', ...ADMIN },
      { nodeName: '法务', ...ADMIN },
      { nodeName: '总经理', ...ADMIN }
    ]
  },
  {
    flowKey: 'contractChange',
    flowName: '合同作废 / 终止 / 顺延',
    nodes: [
      { nodeName: '部门经理', ...ADMIN },
      { nodeName: '总经理', ...ADMIN }
    ]
  },
  {
    flowKey: 'clueConvert',
    flowName: '线索转商机审批',
    nodes: [{ nodeName: '线索转化审批', ...ADMIN }]
  },
  {
    flowKey: 'opportunityCreate',
    flowName: '重复商机创建审批',
    nodes: [{ nodeName: '重复商机创建审批', ...ADMIN }]
  },
  {
    flowKey: 'feeCashflow',
    flowName: '投标费用交付立项现金流审批',
    nodes: [{ nodeName: '审批', ...ADMIN }]
  },
  {
    flowKey: 'feeExtension',
    flowName: '费用延期审批',
    nodes: [{ nodeName: '延期审批', ...ADMIN }]
  },
  {
    flowKey: 'feeOverdue',
    flowName: '保证金超期反馈审批',
    // 超期反馈给财务看：默认财务专员孙丽丽，超管可代审
    nodes: [{ nodeName: '财务审批', approverId: 16, approverName: '孙丽丽' }]
  },
  {
    flowKey: 'customer',
    flowName: '客户 / 关键人 / 经营单元审批',
    nodes: [{ nodeName: '审批', ...ADMIN }]
  },
  {
    flowKey: 'blankDraft',
    flowName: '无合同报备审批',
    nodes: [{ nodeName: '审批', ...ADMIN }]
  }
]

/**
 * 取某流程某节点的审批人
 * @returns { id, name }；未配置时返回超级管理员
 */
export function getNodeApprover(flowKey, nodeName) {
  const node = mockApproverConfigs
    .find((c) => c.flowKey === flowKey)
    ?.nodes.find((n) => n.nodeName === nodeName)
  if (!node) return { id: SUPER_ADMIN_ID, name: SUPER_ADMIN_NAME }
  return { id: node.approverId, name: getUserNameByIdMock(node.approverId) || node.approverName }
}
