import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getApprovalStatusTone } from './statusTone'

describe('getApprovalStatusTone', () => {
  it('uses one visual tone for equivalent approval states', () => {
    assert.equal(getApprovalStatusTone('待审批'), 'pending')
    assert.equal(getApprovalStatusTone('待审核'), 'pending')
    assert.equal(getApprovalStatusTone('已提交'), 'submitted')
    assert.equal(getApprovalStatusTone('审批中'), 'processing')
    assert.equal(getApprovalStatusTone('撤回审核中'), 'processing')
    assert.equal(getApprovalStatusTone('业务单审核'), 'processing')
    assert.equal(getApprovalStatusTone('出纳审核'), 'processing')
    assert.equal(getApprovalStatusTone('财务出款'), 'processing')
    assert.equal(getApprovalStatusTone('审批通过'), 'success')
    assert.equal(getApprovalStatusTone('已通过'), 'success')
    assert.equal(getApprovalStatusTone('已转商机'), 'success')
    assert.equal(getApprovalStatusTone('出款成功'), 'success')
    assert.equal(getApprovalStatusTone('已驳回'), 'danger')
    assert.equal(getApprovalStatusTone('已退回'), 'danger')
    assert.equal(getApprovalStatusTone('撤回被驳回'), 'danger')
    assert.equal(getApprovalStatusTone('已撤回'), 'muted')
    assert.equal(getApprovalStatusTone('已作废'), 'muted')
    assert.equal(getApprovalStatusTone('作废审批中'), 'processing')
  })

  it('keeps unknown or empty business states neutral', () => {
    assert.equal(getApprovalStatusTone('草稿'), 'neutral')
    assert.equal(getApprovalStatusTone('待提交'), 'neutral')
    assert.equal(getApprovalStatusTone(''), 'neutral')
    assert.equal(getApprovalStatusTone(null), 'neutral')
  })
})
