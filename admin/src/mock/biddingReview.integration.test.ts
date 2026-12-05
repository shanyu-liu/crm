import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('复盘负责人固定为创建人，移除复盘状态、计划完成及提醒', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'data-only-http',
        enforce: 'pre',
        resolveId(id) {
          if (/^(?:@|.*\/src)\/utils\/http(?:\/index(?:\.ts)?)?$/.test(id.replaceAll('\\', '/')))
            return '\0test-http'
        },
        load(id) {
          if (id === '\0test-http' || /\/utils\/http\/index\.ts$/.test(id))
            return 'export default {}'
        }
      }
    ],
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('../', import.meta.url)),
        '@imgs': fileURLToPath(new URL('../assets/img', import.meta.url))
      }
    },
    server: { middlewareMode: true },
    appType: 'custom'
  })
  let clearAuditOperator: (() => void) | undefined
  try {
    const audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    const clearOperator = audit.clearAuditOperator
    if (typeof clearOperator !== 'function') {
      throw new Error('auditLog 未导出 clearAuditOperator')
    }
    clearAuditOperator = clearOperator
    clearOperator()
    const microtasks: VoidFunction[] = []
    const enqueue = globalThis.queueMicrotask
    globalThis.queueMicrotask = (callback) => {
      microtasks.push(callback)
    }
    try {
      await vite.ssrLoadModule('/src/mock/index.ts')
    } finally {
      globalThis.queueMicrotask = enqueue
    }
    microtasks.forEach((callback) => callback())
    const api = await vite.ssrLoadModule('/src/mock/biddingReview.ts')
    const { currentUser } = await vite.ssrLoadModule('/src/mock/currentUser.ts')
    const { setAuditOperator, getAuditLogsMock } = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    const { completeReminderMock, completeReminderBySourceMock, getReminderListMock } =
      await vite.ssrLoadModule('/src/mock/reminder.ts')
    const biddingApi = await vite.ssrLoadModule('/src/mock/bidding.ts')
    const biddingVoidAdapter = await vite.ssrLoadModule(
      '/src/mock/approvalCenter/adapters/bidding.ts'
    )
    const challengeCreator = currentUser().name

    const seededCompetitor = biddingApi.getCompetitorListMock(3)[0]
    assert.ok(seededCompetitor.creatorName)
    assert.ok(seededCompetitor.createTime)
    setAuditOperator('超级管理员')
    const competitorCreator = currentUser().name
    const newCompetitor = biddingApi.addCompetitorMock({
      biddingId: 3,
      company: '创建信息回归测试公司',
      quote: 320,
      isWin: false
    })
    assert.equal(newCompetitor.creatorName, competitorCreator)
    assert.ok(newCompetitor.createTime)
    const listedCompetitor = biddingApi
      .getCompetitorListMock(3)
      .find((item: any) => item.id === newCompetitor.id)
    assert.equal(listedCompetitor.creatorName, competitorCreator)
    assert.equal(listedCompetitor.createTime, newCompetitor.createTime)

    setAuditOperator('超级管理员')
    const challenge = api.addChallengeMock({
      biddingId: 8,
      reviewer: '张伟',
      reviewerId: 2
    })
    assert.equal(challenge.reviewerId, 2)
    assert.equal(challenge.creatorName, challengeCreator)
    assert.ok(challenge.createTime)
    const challengeCreateTime = challenge.createTime
    const challengeCreatorName = challenge.creatorName
    api.replyChallengeMock({
      id: challenge.id,
      reviewer: '李娜',
      reviewerId: 3,
      replyContent: '已核实',
      status: '已回复'
    })
    const replied = api
      .getChallengeListMock({ pageSize: 1000 })
      .list.find((item: any) => item.id === challenge.id)
    assert.equal(replied.reviewerId, 3)
    assert.equal(replied.reviewer, '李娜')
    assert.equal(replied.createTime, challengeCreateTime)
    assert.equal(replied.creatorName, challengeCreatorName)
    const { getUserIdByNameMock } = await vite.ssrLoadModule('/src/mock/organization.ts')
    const zhangWeiId = getUserIdByNameMock('张伟')
    assert.ok(zhangWeiId)
    setAuditOperator('张伟')
    const creator = currentUser().name
    const created = api.addReviewMock({
      // 项目 9 由张伟负责；项目 8 属于超管，普通用户不得跨范围新增复盘
      biddingId: 9,
      name: '自动负责人复盘',
      owner: '伪造负责人',
      status: '已完成',
      planEndDate: '2026-12-01',
      improvements: [
        { action: '补充材料', owner: '张伟', ownerId: zhangWeiId, deadline: '2026-12-02' }
      ]
    })
    assert.equal(created.owner, creator)
    assert.equal(created.creatorName, creator)
    assert.ok(created.createTime)
    const improvement = created.improvements[0]
    assert.ok(improvement.id)
    assert.equal(improvement.ownerId, zhangWeiId)
    const improvementTodo = getReminderListMock().find(
      (row: any) =>
        row.sourceType === 'biddingReviewImprovement' && row.sourceTodoId === improvement.id
    )
    assert.ok(improvementTodo)
    assert.equal(improvementTodo.type, '改进措施')
    assert.equal(improvementTodo.assigneeId, zhangWeiId)
    assert.equal(improvementTodo.assigneeName, '张伟')
    assert.equal(improvementTodo.deadline, '2026-12-02 18:00')
    setAuditOperator('张伟')
    biddingApi.applyVoidMock({
      targetType: 'improvement',
      targetId: improvement.id,
      reason: '措施重复'
    })
    const pendingVoid = biddingVoidAdapter
      .listBiddingVoidTasks({ id: 1, name: '超级管理员', isAdmin: true })
      .find(
        (task: any) =>
          task.typeName === '改进措施作废' &&
          task.status === '待审批' &&
          task.summary === '原因：措施重复'
      )
    assert.ok(pendingVoid)
    assert.equal(pendingVoid.applicantName, '张伟')
    assert.equal(pendingVoid.bizTarget.type, 'bidding')
    assert.equal(pendingVoid.bizTarget.tab, 'review')
    const voidDetail = biddingVoidAdapter.biddingVoidDetail(pendingVoid.sourceId)
    assert.equal(voidDetail.related[0].kind, 'voidImprovement')
    assert.equal(voidDetail.related[0].entity.action, improvement.action)
    setAuditOperator('超级管理员')
    biddingVoidAdapter.handleBiddingVoidTask(pendingVoid.sourceId, 'approve', '同意作废', {
      id: 1,
      name: '超级管理员',
      isAdmin: true
    })
    const voidedImprovement = api
      .getReviewListMock({ pageSize: 1000 })
      .list.flatMap((review: any) => review.improvements)
      .find((item: any) => item.id === improvement.id)
    assert.equal(voidedImprovement.voidStatus, '已作废')
    assert.equal(
      getReminderListMock().find(
        (row: any) =>
          row.sourceType === 'biddingReviewImprovement' && row.sourceTodoId === improvement.id
      ).status,
      4
    )
    setAuditOperator('超级管理员')
    const otherImprovementTodo = getReminderListMock().find(
      (row: any) =>
        row.sourceType === 'biddingReviewImprovement' &&
        row.sourceTodoId !== improvement.id &&
        row.status === 1
    )
    // 改进措施待办只能靠登记完成情况联动关闭，手动完成会被服务端守卫拦下
    assert.throws(() => completeReminderMock(otherImprovementTodo.id), /业务反馈/)
    assert.equal(
      getReminderListMock().find((row: any) => row.id === otherImprovementTodo.id).status,
      1
    )
    // 业务联动关闭不经过手动守卫
    completeReminderBySourceMock('biddingReviewImprovement', otherImprovementTodo.sourceTodoId)
    assert.equal(
      getReminderListMock().find((row: any) => row.id === otherImprovementTodo.id).status,
      2
    )
    // 复盘数据遵循项目负责人范围；非本人/非下属不可编辑
    setAuditOperator('李娜')
    assert.throws(
      () => api.updateReviewMock(created.id, { name: '越权更新' }),
      /无权访问该投标复盘/
    )
    setAuditOperator('张伟')
    api.updateReviewMock(created.id, {
      owner: '其他编辑人',
      status: '复盘中',
      planEndDate: '2026-12-03',
      name: '更新复盘',
      createTime: '伪造创建时间',
      creatorName: '伪造创建人'
    })
    const rows = api.getReviewListMock({ pageSize: 1000 }).list
    const updated = rows.find((row: any) => row.id === created.id)
    assert.equal(updated.owner, creator)
    assert.equal(updated.name, '更新复盘')
    assert.equal(updated.createTime, created.createTime)
    assert.equal(updated.creatorName, created.creatorName)
    assert.equal(
      getReminderListMock().filter(
        (row: any) =>
          row.sourceType === 'biddingReviewImprovement' && row.sourceTodoId === improvement.id
      ).length,
      1
    )
    assert.ok(rows.every((row: any) => !('status' in row) && !('planEndDate' in row)))
    assert.equal(
      api.getReviewListMock({ pageSize: 1000, status: '待复盘' }).pagination.total,
      rows.length
    )
    const logs = getAuditLogsMock({ entityType: 'biddingReview', entityId: created.biddingId })
    assert.ok(logs.length > 0)
    assert.ok(
      logs.every((log: any) =>
        log.changes.every((change: any) => !['status', 'planEndDate'].includes(change.field))
      )
    )
    assert.ok(getReminderListMock().every((row: any) => row.sourceType !== 'biddingReviewPlan'))
    // 措施责任人被删除后，原样回传存量措施仍可保存；新增措施的责任人必须在档案中
    const { deleteUserMock } = await vite.ssrLoadModule('/src/mock/organization.ts')
    const liNaId = getUserIdByNameMock('李娜')
    assert.ok(liNaId)
    setAuditOperator('张伟')
    const withLiNa = api.addReviewMock({
      biddingId: 9,
      name: '责任人删除回归',
      improvements: [{ action: '复核报价', owner: '李娜', ownerId: liNaId, deadline: '2026-12-05' }]
    })
    setAuditOperator('超级管理员')
    deleteUserMock(liNaId)
    setAuditOperator('张伟')
    const storedImprovements = api
      .getReviewListMock({ pageSize: 1000 })
      .list.find((row: any) => row.id === withLiNa.id).improvements
    api.updateReviewMock(withLiNa.id, { name: '仅改名称', improvements: storedImprovements })
    const kept = api
      .getReviewListMock({ pageSize: 1000 })
      .list.find((row: any) => row.id === withLiNa.id)
    assert.equal(kept.name, '仅改名称')
    assert.equal(kept.improvements[0].owner, '李娜')
    assert.throws(
      () =>
        api.updateReviewMock(withLiNa.id, {
          improvements: [
            ...storedImprovements,
            { action: '新增措施', owner: '李娜', ownerId: liNaId }
          ]
        }),
      /责任人不存在/
    )
  } finally {
    clearAuditOperator?.()
    await vite.close()
  }
})
