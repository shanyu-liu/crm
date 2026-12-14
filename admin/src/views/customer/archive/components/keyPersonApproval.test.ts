import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { ApprovalFlowInstance } from '@/api/approvalFlow'
import { getBusinessUnitApprovalFlows, getKeyPersonApprovalFlows } from './keyPersonApproval'

const flow = (
  id: number,
  subject: string,
  targetId: number | undefined,
  category: ApprovalFlowInstance['category'] = '关键人变更'
): ApprovalFlowInstance => ({
  id,
  entityType: 'customer',
  entityId: 1,
  category,
  serialNo: `KHSP-${id}`,
  flowName: `${category}审批`,
  status: '审批通过',
  initiator: '测试用户',
  initiateTime: '2026-11-10 10:00',
  subject,
  targetId,
  nodes: []
})

describe('getKeyPersonApprovalFlows', () => {
  it('matches key person create/update flows by target id, not by name', () => {
    const flows = [
      flow(1, '张三', 10),
      flow(2, '张三', 11),
      flow(3, '张三', 10, '客户变更'),
      flow(4, '张三改名前', 10, '关键人新增')
    ]

    assert.deepEqual(
      getKeyPersonApprovalFlows(flows, 10).map(({ id }) => id),
      [1, 4]
    )
  })

  it('returns an empty list when no flow carries the target id', () => {
    assert.deepEqual(getKeyPersonApprovalFlows([flow(1, '张三', undefined)], 10), [])
    assert.deepEqual(getKeyPersonApprovalFlows([flow(1, '张三', 10)], null), [])
  })
})

describe('getBusinessUnitApprovalFlows', () => {
  it('matches business unit create/update flows by target id only', () => {
    const flows = [
      flow(1, '华东分公司', 5, '经营单元新增'),
      flow(2, '华东分公司', 6, '经营单元变更'),
      flow(3, '华东分公司', 5, '关键人变更')
    ]
    assert.deepEqual(
      getBusinessUnitApprovalFlows(flows, 5).map(({ id }) => id),
      [1]
    )
  })
})
