import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

import { isBiddingAssignEligible } from './opportunityDomain'

test('商机转招投标审批通过后才进入待分配，驳回需意见且可重新提交', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    server: { middlewareMode: true },
    appType: 'custom'
  })

  try {
    const approval = await vite.ssrLoadModule('/src/mock/opportunityConvertApproval.ts')
    const opportunity = {
      id: 987654,
      name: '审批集成测试商机',
      ownerId: 1,
      ownerName: '超级管理员',
      stage: 3,
      convertApprovalStatus: null,
      biddingAssignStatus: undefined as string | undefined
    }
    approval.registerOpportunityConvertTarget({
      find: (id: number) => (id === opportunity.id ? opportunity : undefined),
      finalize: (target: typeof opportunity) => {
        target.stage = 4
        target.convertApprovalStatus = null
        target.biddingAssignStatus = '待分配'
      }
    })

    const first = approval.submitOpportunityConvertMock(opportunity.id)
    assert.equal(opportunity.convertApprovalStatus, '审批中')
    assert.equal(isBiddingAssignEligible(opportunity), false)
    assert.throws(
      () => approval.handleOpportunityConvertRequestMock(first.requestId, { result: '驳回' }),
      /驳回时请填写审批意见/
    )
    approval.handleOpportunityConvertRequestMock(first.requestId, {
      result: '驳回',
      comment: '请补充投标范围'
    })
    assert.equal(opportunity.convertApprovalStatus, '已驳回')
    assert.equal(isBiddingAssignEligible(opportunity), false)

    const second = approval.submitOpportunityConvertMock(opportunity.id)
    assert.equal(opportunity.convertApprovalStatus, '审批中')
    assert.equal(isBiddingAssignEligible(opportunity), false)
    approval.handleOpportunityConvertRequestMock(second.requestId, {
      result: '通过',
      comment: '同意转招投标'
    })

    assert.equal(opportunity.stage, 4)
    assert.equal(opportunity.biddingAssignStatus, '待分配')
    assert.equal(opportunity.convertApprovalStatus, null)
    assert.equal(isBiddingAssignEligible(opportunity), true)
    assert.deepEqual(
      approval
        .listOpportunityConvertRequests()
        .filter((request: { opportunityId: number }) => request.opportunityId === opportunity.id)
        .map((request: { status: string }) => request.status),
      ['审批通过', '已驳回']
    )
  } finally {
    await vite.close()
  }
})

test('已转招投标但缺少申请单的历史商机仍派生只读审批记录', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    server: { middlewareMode: true },
    appType: 'custom'
  })

  try {
    const approval = await vite.ssrLoadModule('/src/mock/opportunityConvertApproval.ts')
    const opportunity = {
      id: 987655,
      name: '历史已转招投标商机',
      stage: 4,
      convertApprovalStatus: null
    }
    approval.registerOpportunityConvertTarget({
      find: (id: number) => (id === opportunity.id ? opportunity : undefined)
    })

    const history = approval.getOpportunityConvertApprovalFlows(opportunity.id)

    assert.equal(history.length, 1)
    assert.equal(history[0].status, '审批通过')
    assert.deepEqual(
      history[0].nodes.map((node: { result: string }) => node.result),
      ['通过', '通过']
    )
    assert.equal(history[0].handleable, false)
  } finally {
    await vite.close()
  }
})

test('商机转招投标演示数据以已通过审批为主', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    server: { middlewareMode: true },
    appType: 'custom'
  })

  try {
    const approval = await vite.ssrLoadModule('/src/mock/opportunityConvertApproval.ts')
    const approved = approval
      .listOpportunityConvertRequests()
      .filter((request: { status: string }) => request.status === '审批通过')
    assert.ok(approved.length >= 6)
    assert.ok(approved.every((request: { handler: string; comment: string }) => request.handler))
  } finally {
    await vite.close()
  }
})
