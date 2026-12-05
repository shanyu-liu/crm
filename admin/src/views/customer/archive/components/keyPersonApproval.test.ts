import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { ApprovalFlowInstance } from '@/api/approvalFlow'
import { getKeyPersonApprovalFlows } from './keyPersonApproval'

const flow = (
  id: number,
  subject: string,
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
  nodes: []
})

describe('getKeyPersonApprovalFlows', () => {
  it('returns only create and update approval flows whose subject matches the key person', () => {
    const flows = [
      flow(1, '张三'),
      flow(2, '李四'),
      flow(3, '张三', '客户变更'),
      flow(4, '张三', '关键人新增')
    ]

    assert.deepEqual(
      getKeyPersonApprovalFlows(flows, '张三').map(({ id }) => id),
      [1, 4]
    )
  })

  it('returns an empty list when no approval flow matches', () => {
    assert.deepEqual(getKeyPersonApprovalFlows([flow(1, '张三')], '王五'), [])
  })
})
