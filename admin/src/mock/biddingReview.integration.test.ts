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
    // 登记回复不接受请求体传入的 reviewer / reviewerId：审核人保留原值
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
    assert.equal(replied.reviewerId, 2)
    assert.equal(replied.reviewer, '张伟')
    assert.equal(replied.createTime, challengeCreateTime)
    assert.equal(replied.creatorName, challengeCreatorName)
    const { getUserIdByNameMock } = await vite.ssrLoadModule('/src/mock/organization.ts')
    const zhangWeiId = getUserIdByNameMock('张伟')
    assert.ok(zhangWeiId)
    const { updateUserMock, getUserRoleIdsMock, isUserActiveMock } = await vite.ssrLoadModule(
      '/src/mock/organization.ts'
    )
    const { personHasPerm } = await vite.ssrLoadModule('/src/mock/permission/access.ts')
    const identityCtx = {
      api,
      setAuditOperator,
      updateUserMock,
      getUserRoleIdsMock,
      isUserActiveMock,
      personHasPerm,
      zhangWeiId,
      // 种子中已停用的人员，用于「责任人停用后不可登记」回归
      zhouBaId: getUserIdByNameMock('周八')
    }
    assertChallengeReplyIdentity(identityCtx)
    assertDisabledHandlerRejected(identityCtx)
    const handlerCtx = {
      api,
      biddingApi,
      setAuditOperator,
      liNaId: getUserIdByNameMock('李娜'),
      zhangWeiId
    }
    assertHandlerOnlyReviewer(handlerCtx)
    assertHandlerOnlyOwner(handlerCtx)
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

/**
 * D78 登记质疑回复的身份校验：只允许有项目写权限（bidding:list:review）的用户或该质疑的审核人登记，其余拒绝。
 * D86 登记改进措施完成情况同口径：有写权限的用户或该措施负责人可登记，其余拒绝。
 * 项目 9 由张伟负责（数据范围放行）；临时把张伟改成技术支持（招投标列表只读）去掉写权限，结束后复原角色
 */
function assertChallengeReplyIdentity(ctx: {
  api: any
  setAuditOperator: (name: string) => void
  updateUserMock: (id: number, data: any) => boolean
  getUserRoleIdsMock: (id: number) => number[]
  personHasPerm: (personId: unknown, perm: string) => boolean
  zhangWeiId: number
  zhouBaId: number
}) {
  const {
    api,
    setAuditOperator,
    updateUserMock,
    getUserRoleIdsMock,
    personHasPerm,
    zhangWeiId,
    zhouBaId
  } = ctx
  const statusOf = (id: number) =>
    api.getChallengeListMock({ pageSize: 1000 }).list.find((item: any) => item.id === id).status
  assert.ok(personHasPerm(zhangWeiId, 'bidding:list:review'))
  setAuditOperator('超级管理员')
  const own = api.addChallengeMock({
    biddingId: 9,
    content: '审核人登记回归',
    reviewer: '张伟',
    reviewerId: zhangWeiId
  })
  const other = api.addChallengeMock({
    biddingId: 9,
    content: '写权限登记回归',
    reviewer: '超级管理员',
    reviewerId: 1
  })
  const review = api.addReviewMock({
    biddingId: 9,
    name: 'D86 措施登记身份回归',
    improvements: [
      { action: 'D86 本人措施', owner: '张伟', ownerId: zhangWeiId, deadline: '2026-12-20' },
      { action: 'D86 他人措施', owner: '超级管理员', ownerId: 1, deadline: '2026-12-20' },
      { action: 'D86 停用负责人措施', owner: '周八', ownerId: zhouBaId, deadline: '2026-12-20' }
    ]
  })
  const [ownItem, otherItem, disabledOwnerItem] = review.improvements
  const complete = (item: any, note: string) =>
    api.completeImprovementMock({ id: item.id, completionNote: note })
  const originRoleIds = getUserRoleIdsMock(zhangWeiId)
  updateUserMock(zhangWeiId, { roleIds: [9] })
  try {
    setAuditOperator('张伟')
    assert.equal(personHasPerm(zhangWeiId, 'bidding:list:review'), false)
    // 既无写权限也不是审核人：拒绝
    assert.throws(
      () => api.replyChallengeMock({ id: other.id, replyContent: '越权回复' }),
      /无权登记该质疑回复/
    )
    // 请求体回传自己的 reviewerId 冒充审核人同样拒绝：按改写前的审核人认人
    assert.throws(
      () =>
        api.replyChallengeMock({
          id: other.id,
          reviewerId: zhangWeiId,
          replyContent: '冒充审核人'
        }),
      /无权登记该质疑回复/
    )
    assert.equal(statusOf(other.id), '待审核')
    // D86 同口径：非措施负责人且无写权限拒绝；负责人本人无写权限也可登记
    assert.throws(() => complete(otherItem, '越权登记'), /无权登记该改进措施完成情况/)
    assert.equal(complete(ownItem, '负责人已完成'), true)
    // 审核人本人无写权限也可登记
    api.replyChallengeMock({ id: own.id, replyContent: '审核人已回复' })
    assert.equal(statusOf(own.id), '已回复')
  } finally {
    setAuditOperator('超级管理员')
    updateUserMock(zhangWeiId, { roleIds: originRoleIds })
  }
  // 有写权限、但不是审核人：可登记
  setAuditOperator('张伟')
  assert.ok(personHasPerm(zhangWeiId, 'bidding:list:review'))
  api.replyChallengeMock({ id: other.id, replyContent: '写权限已回复' })
  assert.equal(statusOf(other.id), '已回复')
  // D86：有写权限、非负责人可登记；能登记也说明上面被拒的那次未落库（否则会报已登记完成）
  assert.equal(complete(otherItem, '写权限已完成'), true)
  // 责任人已停用：不再按负责人放行（用户决议），转走数据范围校验；周八不在项目 9 范围内，被数据范围拦下
  assert.ok(zhouBaId)
  assert.equal(personHasPerm(zhouBaId, 'bidding:list:review'), false)
  setAuditOperator('周八')
  try {
    assert.throws(() => complete(disabledOwnerItem, '停用负责人登记'), /无权访问该改进措施/)
  } finally {
    setAuditOperator('超级管理员')
  }
  // 有写权限的人员仍可代为登记；能登记也说明上面被拒的那次未落库
  assert.equal(complete(disabledOwnerItem, '写权限代登记'), true)
}

/**
 * 停用的经办人不再享受经办人放行（用户决议，D78 / D86 同口径）：
 * 1. 范围外：周八（种子已停用）是本条质疑审核人，不在项目 9 范围内 → 被数据范围拦下
 * 2. 范围内：临时停用张伟并去掉写权限，张伟是本条质疑审核人 / 措施负责人 → 走身份校验被拒
 * 结束后复原张伟的状态、角色和操作人；被拒的两条随后由有写权限的人员登记成功，说明未落库
 */
function assertDisabledHandlerRejected(
  ctx: Parameters<typeof assertChallengeReplyIdentity>[0] & {
    isUserActiveMock: (id: unknown) => boolean
  }
) {
  const { api, setAuditOperator, updateUserMock, getUserRoleIdsMock, zhangWeiId, zhouBaId } = ctx
  // 前置：周八在种子中确为停用，保证「停用」是下面范围外用例被拒的唯一前提，种子变动时及早失败
  assert.ok(zhouBaId)
  assert.equal(ctx.isUserActiveMock(zhouBaId), false)
  const statusOf = (id: number) =>
    api.getChallengeListMock({ pageSize: 1000 }).list.find((item: any) => item.id === id).status
  setAuditOperator('超级管理员')
  const outScope = api.addChallengeMock({
    biddingId: 9,
    content: '停用审核人范围外回归',
    reviewer: '周八',
    reviewerId: zhouBaId
  })
  const inScope = api.addChallengeMock({
    biddingId: 9,
    content: '停用审核人范围内回归',
    reviewer: '张伟',
    reviewerId: zhangWeiId
  })
  const review = api.addReviewMock({
    biddingId: 9,
    name: '停用负责人范围内回归',
    improvements: [
      { action: '停用负责人范围内措施', owner: '张伟', ownerId: zhangWeiId, deadline: '2026-12-20' }
    ]
  })
  const [inScopeItem] = review.improvements
  setAuditOperator('周八')
  try {
    assert.throws(
      () => api.replyChallengeMock({ id: outScope.id, replyContent: '停用审核人回复' }),
      /无权访问该质疑记录/
    )
  } finally {
    setAuditOperator('超级管理员')
  }
  const originRoleIds = getUserRoleIdsMock(zhangWeiId)
  updateUserMock(zhangWeiId, { status: 0, roleIds: [9] })
  try {
    setAuditOperator('张伟')
    assert.throws(
      () => api.replyChallengeMock({ id: inScope.id, replyContent: '停用审核人回复' }),
      /无权登记该质疑回复/
    )
    assert.throws(
      () => api.completeImprovementMock({ id: inScopeItem.id, completionNote: '停用负责人登记' }),
      /无权登记该改进措施完成情况/
    )
  } finally {
    setAuditOperator('超级管理员')
    updateUserMock(zhangWeiId, { status: 1, roleIds: originRoleIds })
  }
  // 有写权限的人员仍可代为登记，且被拒的几次均未落库
  assert.equal(statusOf(outScope.id), '待审核')
  assert.equal(statusOf(inScope.id), '待审核')
  api.replyChallengeMock({ id: outScope.id, replyContent: '写权限代回复' })
  api.replyChallengeMock({ id: inScope.id, replyContent: '写权限代回复' })
  assert.equal(statusOf(inScope.id), '已回复')
  assert.equal(
    api.completeImprovementMock({ id: inScopeItem.id, completionNote: '写权限代登记' }),
    true
  )
}

type HandlerCtx = {
  api: any
  biddingApi: any
  setAuditOperator: (name: string) => void
  liNaId: number
  zhangWeiId: number
}

/**
 * D81 范围外的质疑审核人：项目 8 属于超管，张伟不在数据范围内，仅凭审核人身份只读最小可见。
 * 详情带标记且关联数据置空；质疑列表只含本人审核的；可登记回复；登记质疑仍被拒。
 * 无身份的情形：他人审核的质疑、张伟无任何质疑 / 措施的项目 4 详情，仍按原提示拒绝
 */
function assertHandlerOnlyReviewer(ctx: HandlerCtx) {
  const { api, biddingApi, setAuditOperator, zhangWeiId } = ctx
  setAuditOperator('超级管理员')
  const mine = api.addChallengeMock({
    biddingId: 8,
    content: 'D81 范围外审核人回归',
    reviewer: '张伟',
    reviewerId: zhangWeiId
  })
  const others = api.addChallengeMock({
    biddingId: 8,
    content: 'D81 他人审核质疑',
    reviewer: '超级管理员',
    reviewerId: 1
  })
  const listOf = () => api.getChallengeListMock({ biddingId: 8, pageSize: 1000 }).list
  try {
    setAuditOperator('张伟')
    const detail = biddingApi.getBiddingDetailMock(8)
    assert.equal(detail.handlerOnlyAccess, true)
    assert.deepEqual(detail.costEstimations, [])
    assert.deepEqual(detail.openResults, [])
    const listed = listOf()
    assert.ok(listed.some((item: any) => item.id === mine.id))
    assert.ok(listed.every((item: any) => item.reviewerId === zhangWeiId))
    api.replyChallengeMock({ id: mine.id, replyContent: '范围外审核人已回复' })
    assert.equal(listOf().find((item: any) => item.id === mine.id).status, '已回复')
    assert.throws(
      () =>
        api.addChallengeMock({
          biddingId: 8,
          content: '范围外越权登记',
          reviewer: '张伟',
          reviewerId: zhangWeiId
        }),
      /无权访问该质疑记录/
    )
    // 不是本条质疑的审核人：仍先校验数据范围
    assert.throws(
      () => api.replyChallengeMock({ id: others.id, replyContent: '越权回复' }),
      /无权访问该质疑记录/
    )
    assert.throws(() => biddingApi.getBiddingDetailMock(4), /无权访问该招投标项目/)
  } finally {
    setAuditOperator('超级管理员')
  }
}

/**
 * D81 范围外的改进措施负责人：李娜不在项目 8 数据范围内，复盘列表只返回本人负责的措施，可登记完成；
 * 不是负责人的措施仍按数据范围拒绝，提示原文不变
 */
function assertHandlerOnlyOwner(ctx: HandlerCtx) {
  const { api, setAuditOperator, liNaId, zhangWeiId } = ctx
  setAuditOperator('超级管理员')
  const review = api.addReviewMock({
    biddingId: 8,
    name: 'D81 范围外措施负责人回归',
    improvements: [
      { action: 'D81 李娜措施', owner: '李娜', ownerId: liNaId, deadline: '2026-12-20' },
      { action: 'D81 张伟措施', owner: '张伟', ownerId: zhangWeiId, deadline: '2026-12-20' }
    ]
  })
  const itemOf = (action: string) => review.improvements.find((item: any) => item.action === action)
  const liNaItem = itemOf('D81 李娜措施')
  const zhangWeiItem = itemOf('D81 张伟措施')
  const ownRow = () =>
    api
      .getReviewListMock({ biddingId: 8, pageSize: 1000 })
      .list.find((row: any) => row.id === review.id)
  try {
    setAuditOperator('李娜')
    const rows = api.getReviewListMock({ biddingId: 8, pageSize: 1000 }).list
    assert.ok(
      rows.every((row: any) => row.improvements.every((item: any) => item.ownerId === liNaId))
    )
    assert.deepEqual(
      ownRow().improvements.map((item: any) => item.id),
      [liNaItem.id]
    )
    api.completeImprovementMock({ id: liNaItem.id, completionNote: '范围外负责人已完成' })
    assert.equal(ownRow().improvements[0].completed, true)
    assert.throws(
      () => api.completeImprovementMock({ id: zhangWeiItem.id, completionNote: '越权登记' }),
      /无权访问该改进措施/
    )
  } finally {
    setAuditOperator('超级管理员')
  }
}
