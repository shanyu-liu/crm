import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

// 开标结果登记为未中标 / 流标 / 废标并审批通过时，按「招投标未中标线索规则」生成跟进线索
test('开标结果审批通过为未中标/流标/废标时按每条结果生成线索，同一条结果只生成一次', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    ssr: { noExternal: ['element-plus'] },
    plugins: [
      {
        name: 'bidding-loss-clue-on-result-test',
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
    const clue = await vite.ssrLoadModule('/src/mock/clue.ts')
    const project = bidding
      .getBiddingListMock({ page: 1, pageSize: 1000 })
      .list.map((item: any) => bidding.getBiddingDetailMock(item.id))
      .find(
        (b: any) =>
          b.approvalStatus === '审批通过' &&
          !b.bidResult &&
          !(b.openResults || []).length &&
          !b.lossClueGenerated &&
          !submissions.mockBiddingResultSubmissions.some(
            (a: any) => a.biddingId === b.id && a.status === '审批中'
          )
      )
    assert.ok(project, '应存在审批通过且未登记结果的项目')
    // 让项目结束时间落在规则窗口内（今天），保证满足生成门槛
    const endTime = new Date().toISOString().slice(0, 10)
    // 未中标 / 流标 / 废标都必须上传开标一览表（与页面登记口径一致）
    const openSummaryAttachments = [{ name: '开标一览表.pdf', size: 128 }]
    const before = clue.mockClues.length
    const approvePending = () => {
      const apply = submissions.mockBiddingResultSubmissions.find(
        (a: any) => a.biddingId === project.id && a.status === '审批中'
      )
      assert.ok(apply, '提交后应生成待审批的开标结果申请')
      center.handleApprovalCenterMock({
        sourceType: 'biddingResultSubmit',
        sourceId: apply.id,
        action: 'approve',
        comment: '',
        operatorId: 1
      })
    }
    // 提交时（审批前）不生成：结果尚未生效
    bidding.registerResultMock(project.id, {
      result: 2,
      remark: '待审批',
      projectEndTime: endTime,
      openSummaryAttachments
    })
    assert.equal(clue.mockClues.length, before, '审批通过前不应生成线索')
    approvePending()
    assert.equal(clue.mockClues.length, before + 1, '审批通过后应生成 1 条未中标线索')
    assert.equal(bidding.getBiddingDetailMock(project.id).openResults[0].lossClueGenerated, true)
    // 再登记第二条（流标）结果并审批通过：同一项目多条结果各生成一条
    bidding.registerResultMock(project.id, {
      result: 3,
      remark: '流标',
      projectEndTime: endTime,
      openSummaryAttachments
    })
    approvePending()
    assert.equal(clue.mockClues.length, before + 2, '同一项目第二条流标结果审批通过应再生成一条')
    // 编辑第一条结果（改判为废标）并审批通过：同一条结果不重复生成
    const firstId = bidding.getBiddingDetailMock(project.id).openResults[0].id
    bidding.registerResultMock(project.id, {
      resultId: firstId,
      result: 4,
      remark: '改判废标',
      projectEndTime: endTime,
      openSummaryAttachments
    })
    approvePending()
    assert.equal(clue.mockClues.length, before + 2, '同一条结果编辑后不应重复生成')
  } finally {
    await vite.close()
  }
})
