import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

// 线索恢复有效的负责人去向、分配重新计时与越权分配拦截（D52～D60）
// mock 全 @ts-nocheck，口径只能实跑验证

/** 本地时间格式化为 YYYY-MM-DD HH:mm:ss，与 nowDateTime 同格式 */
function fmt(ms: number) {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:${p(d.getSeconds())}`
}

/** 解析 YYYY-MM-DD HH:mm:ss 为毫秒，与超时释放同一解析方式 */
const parse = (s: string) => new Date(String(s).replace(' ', 'T')).getTime()

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

async function bootVite() {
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
  return vite
}

test('线索恢复有效负责人去向、分配重新计时与越权分配拦截', async (t) => {
  const vite = await bootVite()
  try {
    const [clues, auditLog, organization, clueAssign, stale] = await Promise.all([
      vite.ssrLoadModule('/src/mock/clue.ts'),
      vite.ssrLoadModule('/src/mock/auditLog.ts'),
      vite.ssrLoadModule('/src/mock/organization.ts'),
      vite.ssrLoadModule('/src/mock/clueAssign.ts'),
      vite.ssrLoadModule('/src/mock/staleLeadRelease.ts')
    ])
    const asAdmin = () => auditLog.setAuditOperator('超级管理员', 1)
    const lastSummary = (id: number) =>
      auditLog.getAuditLogsMock({ entityType: 'clue', entityId: id })[0]?.summary
    const ids = (list: any[]) => list.map((c: any) => c.id)
    const pendingIds = () => ids(clues.getCluePendingListMock({ page: 1, pageSize: 10000 }).list)
    const poolIds = () => ids(clues.getClueSeaPoolListMock({ page: 1, pageSize: 10000 }).list)
    asAdmin()

    // 样本取自分配页（已排除转化、审批中、作废、未审核），负责人仍启用，各场景互不复用
    const used = new Set<number>()
    const pick = (pred: (c: any) => boolean = () => true) => {
      const row = clues
        .getCluePendingListMock({ page: 1, pageSize: 10000 })
        .list.find(
          (c: any) =>
            !used.has(c.id) &&
            c.ownerId != null &&
            organization.isUserActiveMock(c.ownerId) &&
            pred(c)
        )
      assert.ok(row, '存在可作废的有效线索样本')
      used.add(row.id)
      return clues.mockClues.find((c: any) => c.id === row.id)
    }
    const voidIt = (clue: any) => clues.voidClueMock(clue.id, { invalidReason: '单测作废' })

    // 超时释放判定：按 1 天阈值、指定「现在」时刻判断该线索是否会被释放（含该线索真实跟进记录）
    const releasedAt = (clue: any, nowMs: number, extraFollows: any[] = []) =>
      stale
        .getStaleLeadReleaseIds({
          records: [clue],
          follows: [
            ...clues.mockClueFollows.filter((f: any) => f.clueId === clue.id),
            ...extraFollows
          ],
          enabled: true,
          days: 1,
          recordIdKey: 'clueId',
          now: new Date(nowMs)
        })
        .includes(clue.id)

    await t.test('作废时负责人仍启用：恢复后归还原负责人并从恢复时间重新计时', () => {
      asAdmin()
      const clue = pick()
      const ownerId = clue.ownerId
      const ownerName = clue.ownerName
      voidIt(clue)
      assert.equal(clue.voidOwnerId, ownerId, '作废时留存负责人')
      clues.restoreClueMock(clue.id)
      assert.equal(clue.ownerId, ownerId)
      assert.equal(clue.assignStatus, 2)
      assert.equal(clue.voidOwnerId, null, '恢复后清空留存')
      assert.equal(clue.claimTime, clue.updateTime, '计时重置时间为恢复时间')
      assert.equal(lastSummary(clue.id), `恢复线索有效，归还原负责人${ownerName}`)
      const base = parse(clue.claimTime)
      assert.equal(releasedAt(clue, base + DAY - HOUR), false, '恢复后不足 1 天不释放')
      assert.equal(releasedAt(clue, base + DAY), true, '恢复后满 1 天释放')
    })

    await t.test('恢复后再跟进：计时取最近跟进时间', () => {
      asAdmin()
      const clue = pick()
      voidIt(clue)
      clues.restoreClueMock(clue.id)
      const followMs = parse(clue.claimTime) + 2 * HOUR
      const follow = { clueId: clue.id, createTime: fmt(followMs) }
      assert.equal(
        releasedAt(clue, parse(clue.claimTime) + DAY, [follow]),
        false,
        '恢复满 1 天但跟进不足 1 天不释放'
      )
      assert.equal(releasedAt(clue, followMs + DAY, [follow]), true, '跟进满 1 天释放')
    })

    // addClueFollowMock 不校验有效性，作废期间可以加跟进；但跟进时间恒取当前时间，
    // 「恢复前已存在、时间却晚于恢复时间」的跟进造不出来，改由上一条覆盖「恢复后再跟进」
    await t.test('作废期间新增的跟进晚于恢复时间', {
      skip: '跟进时间恒为当前时间，恢复前的跟进不可能晚于恢复时间，场景不存在'
    })

    // 停用人员、停用规则只在子测试内生效，结束即还原，避免状态串到后续场景
    const disableUser = (id: number) => organization.updateUserStatusMock(Number(id), 0)
    const enableUser = (id: number) => organization.updateUserStatusMock(Number(id), 1)
    const setRuleEnabled = (enabled: boolean) => clueAssign.saveClueAssignConfigMock({ enabled })
    const asUser = (id: number) =>
      auditLog.setAuditOperator(organization.getUserNameByIdMock(id), id)
    const inProvince = (c: any, province: string) =>
      Array.isArray(c.regionPath) && c.regionPath[0] === province
    const otherActiveUser = (ownerId: number) => {
      const id = [3, 4, 5, 6, 7].find(
        (u) => u !== Number(ownerId) && organization.isUserActiveMock(u)
      )
      assert.ok(id, '存在可分配的其他启用人员')
      return id
    }

    await t.test('原负责人已停用且规则未启用：负责人清空，同时进公海池和待分配页', () => {
      asAdmin()
      // 江苏南京由 5 查看、江苏其余地区由 6 查看；原负责人不能是查看人，否则停用后改落默认查看人
      const clue = pick((c) => inProvince(c, '江苏省') && ![1, 5, 6].includes(Number(c.ownerId)))
      const viewerId = clue.regionPath[1] === '南京市' ? 5 : 6
      assert.ok(organization.isUserActiveMock(viewerId), '地区查看人已启用')
      const ownerId = clue.ownerId
      const ownerName = clue.ownerName
      voidIt(clue)
      disableUser(ownerId)
      setRuleEnabled(false)
      try {
        clues.restoreClueMock(clue.id)
        assert.equal(clue.ownerId, null)
        assert.equal(clue.ownerName, '')
        assert.equal(clue.assignStatus, 1, '待分配')
        assert.equal(
          lastSummary(clue.id),
          `恢复线索有效，原负责人${ownerName}账号已停用，按无负责人处理，未命中地域规则转入公海池`
        )
        assert.ok(poolIds().includes(clue.id), '进入公海池')
        assert.ok(pendingIds().includes(clue.id), '超级管理员在待分配页可见')
        asUser(viewerId)
        assert.ok(pendingIds().includes(clue.id), `地区查看人 ${viewerId} 在待分配页可见`)
        assert.equal(releasedAt(clue, Date.now() + 400 * DAY), false, '无负责人不参与超时释放')
      } finally {
        asAdmin()
        setRuleEnabled(true)
        enableUser(ownerId)
      }
    })

    await t.test('原负责人已停用且命中规则：自动分配并从恢复时间重新计时', () => {
      asAdmin()
      // 江苏、北京、浙江三组各两人，停用其中一人后组内仍有人可分
      const clue = pick(
        (c) =>
          ['江苏省', '北京市', '浙江省'].some((p) => inProvince(c, p)) && Number(c.ownerId) !== 1
      )
      const ownerId = clue.ownerId
      const ownerName = clue.ownerName
      voidIt(clue)
      disableUser(ownerId)
      try {
        // 只读预览与自动分配同口径，不推进轮流计数，即本次恢复会分到的人
        const expected = clueAssign.previewClueRegionOwner(clue.regionPath)
        assert.ok(expected, '规则命中可用人员')
        clues.restoreClueMock(clue.id)
        assert.equal(clue.ownerId, expected.ownerId)
        assert.equal(clue.assignStatus, 2)
        assert.equal(clue.claimTime, clue.updateTime, '计时重置时间为恢复时间')
        assert.equal(
          lastSummary(clue.id),
          `恢复线索有效，原负责人${ownerName}账号已停用，按无负责人处理，自动分配给${expected.ownerName}`
        )
        const base = parse(clue.claimTime)
        assert.equal(releasedAt(clue, base + DAY - HOUR), false, '分配后不足 1 天不释放')
        assert.equal(releasedAt(clue, base + DAY), true, '分配后满 1 天释放')
      } finally {
        enableUser(ownerId)
      }
    })

    await t.test('手动分配、批量分配：从分配时间重新计时', () => {
      asAdmin()
      const runs: [string, (clue: any, to: number) => void][] = [
        ['单条分配', (clue, to) => clues.assignClueMock(clue.id, to)],
        ['批量分配', (clue, to) => assert.equal(clues.batchAssignClueMock([clue.id], to).count, 1)]
      ]
      for (const [label, run] of runs) {
        const clue = pick()
        const to = otherActiveUser(clue.ownerId)
        run(clue, to)
        assert.equal(clue.ownerId, to, `${label}后负责人为所选人员`)
        assert.equal(clue.claimTime, clue.updateTime, `${label}后计时重置时间为分配时间`)
        assert.equal(lastSummary(clue.id), `手动分配线索给${organization.getUserNameByIdMock(to)}`)
        const base = parse(clue.claimTime)
        assert.equal(releasedAt(clue, base + DAY - HOUR), false, `${label}后不足 1 天不释放`)
        assert.equal(releasedAt(clue, base + DAY), true, `${label}后满 1 天释放`)
      }
    })

    await t.test('越权分配被拒：单条直接拒绝，批量逐条记为失败', () => {
      // 样本取用户 6 分配查看范围外的线索：先以用户 6 身份取其可见集合，再回超级管理员挑范围外的
      asUser(6)
      const visibleTo6 = new Set(pendingIds())
      asAdmin()
      // 样本须关联客户档案，才能证明越权提示里没有带出客户名称（D76）
      const clue = pick((c) => !visibleTo6.has(c.id) && !!c.customerUnitName)
      const before = {
        ownerId: clue.ownerId,
        updateTime: clue.updateTime,
        claimTime: clue.claimTime
      }
      const to = otherActiveUser(clue.ownerId)
      // 客户名称取分配页「所属客户」列（客户档案名），只用于断言提示里不含该名称
      const unitName = clues
        .getCluePendingListMock({ page: 1, pageSize: 10000 })
        .list.find((c: any) => c.id === clue.id)?.customerUnitName
      assert.ok(unitName, '样本已关联客户档案')
      // 越权提示只显示线索编号（D76）
      const message = `线索「${clue.code}」不在您的分配查看范围内，不可分配`
      asUser(6)
      try {
        assert.equal(pendingIds().includes(clue.id), false, '用户 6 的分配页看不到该线索')
        assert.throws(() => clues.assignClueMock(clue.id, to), { message })
        const result = clues.batchAssignClueMock([clue.id], to)
        assert.equal(result.count, 0)
        assert.equal(result.failCount, 1)
        assert.equal(result.failures[0]?.reason, message)
        assert.equal(result.failures[0]?.name, clue.code, '失败明细名称只取线索编号')
        // 单条提示、批量失败原因和失败明细名称都不含客户名称（D76）
        for (const text of [message, result.failures[0]?.reason, result.failures[0]?.name]) {
          assert.equal(String(text).includes(unitName), false, '不透露客户名称')
        }
        const after = {
          ownerId: clue.ownerId,
          updateTime: clue.updateTime,
          claimTime: clue.claimTime
        }
        assert.deepEqual(after, before, '负责人与计时未变')
      } finally {
        asAdmin()
      }
    })

    // 客户档案「关联线索」打开的线索详情未传 hide-convert，超管可对待审核、审核无效的爬虫线索点「作废」，
    // 恢复时不能按规则分到人（D74）
    for (const [auditStatus, label] of [
      [1, '待审核'],
      [3, '审核无效']
    ] as const) {
      await t.test(`${label}的爬虫线索作废后恢复：保持无负责人、待分配，不推进轮流计数`, () => {
        asAdmin()
        const clue = clues.mockClues.find(
          (c: any) =>
            c.sourceType === 1 &&
            c.auditStatus === auditStatus &&
            c.validStatus !== 2 &&
            !c.converted &&
            !used.has(c.id)
        )
        assert.ok(clue, `存在${label}的爬虫线索样本`)
        used.add(clue.id)
        // 借一条命中规则的地区，确保「若按规则分配就会分到人」，才能证明恢复时没有走规则
        const ruleRegion = clues
          .getCluePendingListMock({ page: 1, pageSize: 10000 })
          .list.find((c: any) => clueAssign.previewClueRegionOwner(c.regionPath))?.regionPath
        assert.ok(ruleRegion, '存在命中规则的地区')
        const original = {
          regionPath: clue.regionPath,
          ownerId: clue.ownerId,
          ownerName: clue.ownerName,
          assignStatus: clue.assignStatus
        }
        clue.regionPath = ruleRegion
        try {
          voidIt(clue)
          const claimTime = clue.claimTime
          const next = clueAssign.previewClueRegionOwner(clue.regionPath)
          clues.restoreClueMock(clue.id)
          assert.equal(clue.ownerId, null)
          assert.equal(clue.ownerName, '')
          assert.equal(clue.assignStatus, 1, '待分配')
          assert.equal(clue.voidOwnerId, null, '恢复后清空留存')
          assert.equal(clue.claimTime, claimTime, '不写计时重置时间')
          assert.equal(lastSummary(clue.id), '恢复线索有效', '日志不拼负责人去向')
          assert.deepEqual(
            clueAssign.previewClueRegionOwner(clue.regionPath),
            next,
            '轮流计数未推进'
          )
          assert.equal(poolIds().includes(clue.id), false, '不进公海池')
          assert.equal(pendingIds().includes(clue.id), false, '不进待分配页')
        } finally {
          clue.regionPath = original.regionPath
          clue.ownerId = original.ownerId
          clue.ownerName = original.ownerName
          clue.assignStatus = original.assignStatus
        }
      })
    }

    // 仅凭线索分配查看范围只读查看（D75）：分配页可见、负责人不在查看人数据范围内的线索
    await t.test('分配查看范围内只读查看详情与跟进记录，写操作仍被拒', async () => {
      const scope = await vite.ssrLoadModule('/src/mock/currentDataScope.ts')
      const inDataScope = (c: any) => scope.currentUserCanAccessData(c.ownerId)
      // 依次尝试各查看人，取第一个「分配页有、数据范围外」样本存在的人
      let viewerId = 0
      let targets = new Set<number>()
      for (const id of [6, 5, 7, 4, 3]) {
        if (!organization.isUserActiveMock(id)) continue
        asUser(id)
        const rows = clues.getCluePendingListMock({ page: 1, pageSize: 10000 }).list
        targets = new Set(
          rows.filter((c: any) => c.ownerId != null && !inDataScope(c)).map((c: any) => c.id)
        )
        if (targets.size) {
          viewerId = id
          break
        }
      }
      asAdmin()
      assert.ok(viewerId, '存在分配页可见、负责人在数据范围外的样本')
      const clue = pick((c) => targets.has(c.id) && Number(c.ownerId) !== viewerId)
      const followCount = clues.getClueFollowListMock(clue.id).length
      assert.equal(clues.getClueDetailMock(clue.id).readOnlyAccess, false, '超管可读写')
      try {
        asUser(viewerId)
        const visible = new Set(pendingIds())
        assert.equal(clues.getClueDetailMock(clue.id).readOnlyAccess, true, '查看人只读放行')
        assert.equal(clues.getClueFollowListMock(clue.id).length, followCount, '跟进记录可查看')
        const follow = { clueId: clue.id, followType: '电话', content: '单测只读查看人添加跟进' }
        assert.throws(() => clues.addClueFollowMock(follow), { message: '无权访问该线索' })
        assert.equal(clues.getClueFollowListMock(clue.id).length, followCount, '跟进未写入')
        // 既不在分配页、也不在数据范围内的有负责人线索仍拒绝
        const outside = clues.mockClues.find(
          (c: any) => !used.has(c.id) && c.ownerId != null && !visible.has(c.id) && !inDataScope(c)
        )
        assert.ok(outside, '存在分配页外、数据范围外的样本')
        assert.throws(() => clues.getClueDetailMock(outside.id), { message: '无权访问该线索' })
        assert.throws(() => clues.getClueFollowListMock(outside.id), {
          message: '无权访问该线索跟进记录'
        })
        asUser(Number(clue.ownerId))
        assert.equal(clues.getClueDetailMock(clue.id).readOnlyAccess, false, '负责人可读写')
      } finally {
        asAdmin()
      }
    })

    // 分配页上的无负责人线索（D75 补充）：分配页口径已排除未审核爬虫、作废、已转化，
    // 剩下的无负责人线索都满足公海口径，「分配页上、无负责人、不在公海」的线索不存在；
    // 这类线索按公海放行（readOnlyAccess=false），添加跟进仍按负责人数据范围拒绝
    await t.test('分配页上的无负责人线索：都在公海池，详情按公海放行，添加跟进被拒', () => {
      asAdmin()
      const pool = new Set(poolIds())
      let viewerId = 0
      let sample: any = null
      for (const id of [6, 5, 7, 4, 3]) {
        if (!organization.isUserActiveMock(id)) continue
        asUser(id)
        const ownerless = clues
          .getCluePendingListMock({ page: 1, pageSize: 10000 })
          .list.filter((c: any) => c.ownerId == null)
        const notInPool = ownerless.filter((c: any) => !pool.has(c.id)).map((c: any) => c.id)
        assert.deepEqual(notInPool, [], `查看人 ${id} 的分配页上没有无负责人且不在公海的线索`)
        if (!sample && ownerless.length) {
          viewerId = id
          sample = ownerless[0]
        }
      }
      asAdmin()
      assert.ok(sample, '存在分配页上的无负责人线索样本')
      const followCount = clues.getClueFollowListMock(sample.id).length
      try {
        asUser(viewerId)
        assert.equal(
          clues.getClueDetailMock(sample.id).readOnlyAccess,
          false,
          '按公海放行，不标只读'
        )
        const follow = {
          clueId: sample.id,
          followType: '电话',
          content: '单测无负责人线索添加跟进'
        }
        assert.throws(() => clues.addClueFollowMock(follow), { message: '无权访问该线索' })
        assert.equal(clues.getClueFollowListMock(sample.id).length, followCount, '跟进未写入')
      } finally {
        asAdmin()
      }
    })
  } finally {
    await vite.close()
  }
})
