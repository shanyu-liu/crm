import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('开标结果提交后保持原值，工作台通过审批后才生效', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    ssr: { noExternal: ['element-plus'] },
    plugins: [
      {
        name: 'bidding-result-approval-test',
        enforce: 'pre',
        load(id) {
          if (id.replaceAll('\\', '/').endsWith('/utils/http/index.ts')) return 'export default {};'
        }
      }
    ],
    server: { middlewareMode: true },
    appType: 'custom'
  })
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
    const bidding = await vite.ssrLoadModule('/src/mock/bidding.ts')
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const submissions = await vite.ssrLoadModule('/src/mock/data/biddingResultApproval.store.ts')
    const audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    audit.setAuditOperator('超级管理员', 1)

    const projects = bidding.getBiddingListMock({ page: 1, pageSize: 1000 }).list
    const candidate = projects
      .filter((item: any) => item.status !== '项目作废')
      .flatMap((item: any) =>
        (bidding.getBiddingDetailMock(item.id).openResults || []).map((result: any) => ({
          project: item,
          result
        }))
      )
      .find(
        ({ project, result }: any) =>
          ['审批通过', undefined].includes(project.approvalStatus) &&
          result.voidStatus !== '作废审批中' &&
          (!['已中标', '未中标'].includes(result.resultStatus) ||
            result.openSummaryAttachments?.length > 0) &&
          !submissions.mockBiddingResultSubmissions.some(
            (application: any) =>
              application.resultId === result.id && application.status === '审批中'
          )
      )
    assert.ok(candidate, '应存在可编辑的开标结果')
    const { project, result: original } = candidate
    assert.ok(original.creatorName)
    assert.ok(original.recordTime)
    const payload = {
      resultId: original.id,
      result:
        original.resultStatus === '已中标'
          ? 1
          : original.resultStatus === '未中标'
            ? 2
            : original.resultStatus === '已流标'
              ? 3
              : 4,
      winSection: original.winSection,
      winAmount: original.winAmount,
      openSummaryAttachments: original.openSummaryAttachments,
      remark: `审批驳回-${Date.now()}`
    }

    bidding.registerResultMock(project.id, payload)
    assert.equal(
      bidding
        .getBiddingDetailMock(project.id)
        .openResults.find((item: any) => item.id === original.id).remark,
      original.remark
    )
    const rejectedResult = bidding
      .getBiddingDetailMock(project.id)
      .openResults.find((item: any) => item.id === original.id)
    assert.equal(rejectedResult.resultSubmitStatus, '审批中')
    assert.equal(rejectedResult.creatorName, original.creatorName)
    assert.equal(rejectedResult.recordTime, original.recordTime)
    assert.equal(
      submissions.mockBiddingResultSubmissions.find(
        (application: any) => application.snapshot.remark === payload.remark
      ).snapshot.remark,
      payload.remark
    )
    assert.throws(() => bidding.registerResultMock(project.id, payload), /提交审批在处理中/)
    const rejectedId = submissions.mockBiddingResultSubmissions.find(
      (application: any) => application.snapshot.remark === payload.remark
    ).id
    center.handleApprovalCenterMock({
      sourceType: 'biddingResultSubmit',
      sourceId: rejectedId,
      action: 'reject',
      comment: '请核实开标一览表',
      operatorId: 1
    })
    assert.equal(
      bidding
        .getBiddingDetailMock(project.id)
        .openResults.find((item: any) => item.id === original.id).remark,
      original.remark
    )
    const rejected = center.getApprovalCenterDetailMock({
      sourceType: 'biddingResultSubmit',
      sourceId: rejectedId,
      operatorId: 1
    })
    assert.equal(rejected.history[1].result, '驳回')

    const nextRemark = `审批后生效-${Date.now()}`
    bidding.registerResultMock(project.id, { ...payload, remark: nextRemark })

    const pending = center
      .listApprovalCenterMock({
        view: 'pending',
        sourceType: 'biddingResultSubmit',
        operatorId: 1,
        size: 1000
      })
      .records.find((task: any) =>
        submissions.mockBiddingResultSubmissions.some(
          (application: any) =>
            application.id === task.sourceId && application.snapshot.remark === nextRemark
        )
      )
    assert.ok(pending, '提交应进入工作台待审批列表')
    const detail = center.getApprovalCenterDetailMock({
      sourceType: 'biddingResultSubmit',
      sourceId: pending.sourceId,
      operatorId: 1
    })
    assert.equal(detail.form.entity.remark, nextRemark)
    center.handleApprovalCenterMock({
      sourceType: 'biddingResultSubmit',
      sourceId: pending.sourceId,
      action: 'approve',
      operatorId: 1
    })
    assert.equal(
      bidding
        .getBiddingDetailMock(project.id)
        .openResults.find((item: any) => item.id === original.id).remark,
      nextRemark
    )
    const approvalFlow = await vite.ssrLoadModule('/src/mock/approvalFlow.ts')
    assert.ok(
      approvalFlow
        .getApprovalFlowsMock({ entityType: 'bidding', entityId: project.id })
        .some((flow: any) => flow.category === '开标结果'),
      '项目审批流应包含开标结果审批记录'
    )

    const withdrawRemark = `撤回测试-${Date.now()}`
    bidding.registerResultMock(project.id, { ...payload, remark: withdrawRemark })
    const withdrawId = submissions.mockBiddingResultSubmissions.find(
      (application: any) => application.snapshot.remark === withdrawRemark
    ).id
    center.withdrawApprovalCenterMock({
      sourceType: 'biddingResultSubmit',
      sourceId: withdrawId,
      operatorId: 1
    })
    const withdrawnDetail = center.getApprovalCenterDetailMock({
      sourceType: 'biddingResultSubmit',
      sourceId: withdrawId,
      operatorId: 1
    })
    assert.equal(
      withdrawnDetail.history.filter((step: any) => step.result === '撤回').length,
      1,
      '撤回操作在审批历史里只显示一次'
    )
    assert.equal(
      center
        .listApprovalCenterMock({
          view: 'initiated',
          sourceType: 'biddingResultSubmit',
          operatorId: 1,
          size: 1000
        })
        .records.find((task: any) => task.sourceId === withdrawId)?.status,
      '已撤回'
    )
    assert.equal(
      bidding
        .getBiddingDetailMock(project.id)
        .openResults.find((item: any) => item.id === original.id).remark,
      nextRemark
    )
  } finally {
    await vite.close()
  }
})
