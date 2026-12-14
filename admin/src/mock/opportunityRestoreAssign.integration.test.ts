import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

// 商机恢复作废的负责人去向、认领/分配重新计时、越权分配拦截与超时退回状态范围（D51、D54～D60）
// 写法与线索 clueRestoreAssign.integration.test.ts 同构；mock 全 @ts-nocheck，口径只能实跑验证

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

test('商机恢复作废负责人去向、认领/分配重新计时与越权分配拦截', async (t) => {
  const vite = await bootVite()
  try {
    const [opps, auditLog, organization, stale, viewScope, dataScope] = await Promise.all([
      vite.ssrLoadModule('/src/mock/opportunity.ts'),
      vite.ssrLoadModule('/src/mock/auditLog.ts'),
      vite.ssrLoadModule('/src/mock/organization.ts'),
      vite.ssrLoadModule('/src/mock/staleLeadRelease.ts'),
      vite.ssrLoadModule('/src/mock/regionViewScope.ts'),
      vite.ssrLoadModule('/src/mock/currentDataScope.ts')
    ])
    const asAdmin = () => auditLog.setAuditOperator('超级管理员', 1)
    const asUser = (id: number) =>
      auditLog.setAuditOperator(organization.getUserNameByIdMock(id), id)
    const lastSummary = (id: number) =>
      auditLog.getAuditLogsMock({ entityType: 'opportunity', entityId: id })[0]?.summary
    const ids = (list: any[]) => list.map((o: any) => o.id)
    const pendingIds = () => ids(opps.getPendingAssignListMock({ page: 1, pageSize: 10000 }).list)
    const poolIds = () => ids(opps.getSeaPoolListMock({ page: 1, pageSize: 10000 }).list)
    // 详情按超管读取：返回的是当前快照，每次操作后重新读
    const detail = (id: number) => {
      asAdmin()
      return opps.getOpportunityDetailMock(id)
    }
    const voidIt = (id: number) =>
      opps.adjustOpportunityStageMock(id, { stage: 8, voidReason: '单测作废' })
    asAdmin()

    // 超时释放判定：按 1 天阈值、指定「现在」时刻判断该商机是否会被释放（含该商机真实跟进记录）
    const releasedAt = (id: number, nowMs: number) => {
      const record = detail(id)
      const raw = opps.getFollowListMock(id)
      const follows = Array.isArray(raw) ? raw : raw?.list || []
      return stale
        .getStaleLeadReleaseIds({
          records: [record],
          follows,
          enabled: true,
          days: 1,
          recordIdKey: 'opportunityId',
          now: new Date(nowMs)
        })
        .includes(id)
    }
    const assertRestartedAt = (id: number, label: string) => {
      const record = detail(id)
      assert.equal(record.claimTime, record.updateTime, `${label}：计时重置时间为操作时间`)
      const base = parse(record.claimTime)
      assert.equal(releasedAt(id, base + DAY - HOUR), false, `${label}后不足 1 天不释放`)
      assert.equal(releasedAt(id, base + DAY), true, `${label}后满 1 天释放`)
    }

    // 样本取自分配页（已排除作废、未审核、审批中），状态在公海范围内、负责人仍启用，各场景互不复用
    const used = new Set<number>()
    const pick = (pred: (o: any) => boolean = () => true) => {
      asAdmin()
      const row = opps
        .getPendingAssignListMock({ page: 1, pageSize: 10000 })
        .list.find(
          (o: any) =>
            !used.has(o.id) &&
            o.ownerId != null &&
            organization.isUserActiveMock(o.ownerId) &&
            [1, 2, 3].includes(Number(o.stage)) &&
            !o.biddingId &&
            o.convertApprovalStatus !== '审批中' &&
            pred(o)
        )
      assert.ok(row, '存在可用的商机样本')
      used.add(row.id)
      return row
    }
    /** 另一位已启用人员（不同于 exclude） */
    const otherActiveUser = (exclude: number) => {
      for (let id = 1; id < 500; id++) {
        if (id !== Number(exclude) && organization.isUserActiveMock(id)) return id
      }
      throw new Error('没有可用的其他启用人员')
    }
    const inRegion = (o: any, keyword: string) => String(o.businessRegion || '').includes(keyword)

    await t.test('作废时负责人仍启用：恢复后归还原负责人并从恢复时间重新计时', () => {
      const row = pick()
      voidIt(row.id)
      assert.equal(detail(row.id).voidOwnerId, row.ownerId, '作废时留存负责人')
      asAdmin()
      opps.restoreOpportunityMock(row.id)
      const after = detail(row.id)
      assert.equal(after.ownerId, row.ownerId)
      assert.equal(after.assignStatus, 2)
      assert.equal(after.voidOwnerId, null, '恢复后清空留存')
      assert.ok(
        String(lastSummary(row.id)).endsWith(`，归还原负责人${row.ownerName}`),
        `恢复日志写明归还：${lastSummary(row.id)}`
      )
      assertRestartedAt(row.id, '恢复归还')
    })

    await t.test('原负责人已停用：按无负责人处理，同时进公海池和待分配页', () => {
      // 取山东省商机：查看人 10 负责该地区，用来核对非超管身份能否看到
      const row = pick((o) => inRegion(o, '山东'))
      voidIt(row.id)
      organization.updateUserStatusMock(Number(row.ownerId), 0)
      try {
        asAdmin()
        opps.restoreOpportunityMock(row.id)
        const after = detail(row.id)
        assert.equal(after.ownerId, null)
        assert.equal(after.assignStatus, 1)
        assert.equal(after.voidOwnerId, null)
        assert.ok(
          String(lastSummary(row.id)).endsWith(
            `，原负责人${row.ownerName}账号已停用，按无负责人处理，转入公海池`
          ),
          `恢复日志写明停用去向：${lastSummary(row.id)}`
        )
        asAdmin()
        assert.ok(pendingIds().includes(row.id), '超管：出现在待分配页')
        assert.ok(poolIds().includes(row.id), '超管：出现在公海池')
        asUser(10)
        assert.ok(poolIds().includes(row.id), '查看人 10：公海池不按负责人过滤，能看到')
        // D69：待分配页只按商机分配查看范围过滤，不叠加负责人数据范围
        assert.ok(pendingIds().includes(row.id), '查看人 10：待分配页能看到本地区无负责人商机')
      } finally {
        organization.updateUserStatusMock(Number(row.ownerId), 1)
        asAdmin()
      }
    })

    /** 公海池样本：无负责人、状态在公海范围内，各场景互不复用 */
    const pickPool = () => {
      asAdmin()
      const row = opps
        .getSeaPoolListMock({ page: 1, pageSize: 10000 })
        .list.find((o: any) => !used.has(o.id) && !o.biddingId)
      assert.ok(row, '存在可用的公海商机样本')
      used.add(row.id)
      return row
    }

    await t.test('作废时没有负责人：恢复后转入公海池，同时出现在待分配页', () => {
      const row = pickPool()
      asAdmin()
      voidIt(row.id)
      assert.equal(detail(row.id).voidOwnerId, null, '作废时无负责人')
      asAdmin()
      opps.restoreOpportunityMock(row.id)
      const after = detail(row.id)
      assert.equal(after.ownerId, null)
      assert.equal(after.assignStatus, 1)
      assert.ok(
        String(lastSummary(row.id)).endsWith('，转入公海池'),
        `恢复日志写明转入公海池：${lastSummary(row.id)}`
      )
      assert.ok(!String(lastSummary(row.id)).includes('未命中'), '商机没有分配规则，日志不写未命中')
      asAdmin()
      assert.ok(pendingIds().includes(row.id), '出现在待分配页')
      assert.ok(poolIds().includes(row.id), '出现在公海池')
    })

    await t.test('终态商机作废时没有负责人：恢复后只进待分配页，不进公海池（D70）', () => {
      const row = pickPool()
      asAdmin()
      opps.adjustOpportunityStageMock(row.id, { stage: 6, remark: '单测输单' })
      asAdmin()
      voidIt(row.id)
      assert.equal(detail(row.id).voidOwnerId, null, '作废时无负责人')
      asAdmin()
      opps.restoreOpportunityMock(row.id)
      const after = detail(row.id)
      assert.equal(Number(after.stage), 6, '恢复后还原为已输单')
      assert.equal(after.ownerId, null)
      assert.equal(after.assignStatus, 1)
      assert.ok(
        String(lastSummary(row.id)).endsWith('，转入待分配'),
        `恢复日志写明转入待分配：${lastSummary(row.id)}`
      )
      asAdmin()
      assert.ok(pendingIds().includes(row.id), '出现在待分配页')
      assert.ok(!poolIds().includes(row.id), '已输单不进公海池')
    })

    await t.test('公海认领后从认领时间重新计时', () => {
      const row = pickPool()
      asAdmin()
      opps.claimOpportunityMock(row.id)
      assert.equal(detail(row.id).ownerId, 1)
      assertRestartedAt(row.id, '认领')
    })

    await t.test('手动分配后从分配时间重新计时；选回原负责人被拒', () => {
      const row = pick()
      asAdmin()
      assert.throws(
        () => opps.manualAssignMock(row.id, row.ownerId),
        /新负责人不能与原负责人相同/,
        '选回原负责人被拒'
      )
      const next = otherActiveUser(row.ownerId)
      asAdmin()
      opps.manualAssignMock(row.id, next)
      assert.equal(detail(row.id).ownerId, next)
      assert.equal(lastSummary(row.id), `分配负责人为「${organization.getUserNameByIdMock(next)}」`)
      assertRestartedAt(row.id, '手动分配')
    })

    await t.test('批量分配后从分配时间重新计时；负责人未变的跳过', () => {
      const row = pick()
      const next = otherActiveUser(row.ownerId)
      asAdmin()
      const first = opps.batchAssignMock([row.id], next)
      assert.equal(first.count, 1)
      assert.equal(first.failCount, 0)
      assertRestartedAt(row.id, '批量分配')
      asAdmin()
      const again = opps.batchAssignMock([row.id], next)
      assert.equal(again.count, 0)
      assert.equal(again.skipped, 1, '负责人已是所选人员：跳过，不算失败')
    })

    await t.test('越权分配被拒：查看人 6 / 10 只能分配本人查看范围内的商机', () => {
      // 江苏/南京 → 查看人 5；江苏其他市 → 查看人 6；山东 → 查看人 10
      // 种子里江苏非南京的可用样本不足，正例改用查看人 10 分配山东商机
      const nanjing = pick((o) => inRegion(o, '南京') && Number(o.ownerId) !== 1)
      const shandong = pick((o) => inRegion(o, '山东'))
      const outOfScope = /不在您的分配查看范围内，不可分配/
      try {
        assert.ok(nanjing.code, '前置：样本商机有商机编号')
        asUser(10)
        // D76：越权提示只显示商机编号，不显示商机名称
        assert.throws(
          () => opps.manualAssignMock(nanjing.id, 1),
          (e: any) => {
            assert.match(e.message, outOfScope)
            assert.ok(e.message.includes(`商机「${nanjing.code}」`), '提示含商机编号')
            assert.ok(!e.message.includes(nanjing.name), '提示不含商机名称')
            return true
          },
          '查看人 10：南京商机被拒'
        )
        const batch = opps.batchAssignMock([nanjing.id], 1)
        assert.equal(batch.count, 0)
        assert.equal(batch.failCount, 1)
        const failure = batch.failures[0]
        assert.match(failure.reason, outOfScope, '批量分配逐条报出越权原因')
        assert.ok(failure.reason.includes(`商机「${nanjing.code}」`), '失败明细含商机编号')
        assert.equal(failure.name, nanjing.code, '失败明细名称位只给商机编号')
        assert.ok(!failure.reason.includes(nanjing.name), '失败明细不含商机名称')
        asUser(6)
        assert.throws(
          () => opps.manualAssignMock(nanjing.id, 1),
          outOfScope,
          '查看人 6：南京归 5，被拒'
        )
        assert.throws(
          () => opps.manualAssignMock(shandong.id, 1),
          outOfScope,
          '查看人 6：山东归 10，被拒'
        )
        const next = otherActiveUser(shandong.ownerId)
        asUser(10)
        opps.manualAssignMock(shandong.id, next)
        assert.equal(detail(shandong.id).ownerId, next, '查看人 10：山东商机可分配')
      } finally {
        asAdmin()
      }
      assert.equal(detail(nanjing.id).ownerId, nanjing.ownerId, '被拒后负责人不变')
    })

    await t.test('越权优先（D76）：范围外且已作废的商机只回越权提示，不带名称和作废状态', () => {
      const row = pick((o) => ['北京', '上海', '江苏'].some((k) => inRegion(o, k)))
      voidIt(row.id)
      const expected = `商机「${row.code}」不在您的分配查看范围内，不可分配`
      try {
        asUser(10)
        assert.ok(!viewScope.opportunityViewScope.canView(row.businessRegion), '前置：范围外')
        assert.throws(() => opps.manualAssignMock(row.id, 1), { message: expected }, '单条')
        const [failure] = opps.batchAssignMock([row.id], 1).failures
        assert.deepEqual(failure, { id: row.id, name: row.code, reason: expected }, '批量明细')
      } finally {
        asAdmin()
        opps.restoreOpportunityMock(row.id)
      }
    })

    await t.test('分配查看人只读查看详情（D75）：查看人 10 只读，添加跟进被拒', () => {
      // 山东 → 查看人 10；负责人以查看人 10 身份按被测代码同一函数判定在数据范围外，10 也不是投标负责人
      const outOfScope = (userId: number) => {
        asUser(10)
        return !dataScope.currentUserCanAccessData(userId)
      }
      const denied = /无权访问该商机/
      const follow = (id: number) => ({ opportunityId: id, followType: 1, content: '单测跟进' })
      // 自建样本不依赖前序用例：取一条山东待分配商机（有无负责人都可）改派给 10 数据范围外的人员；
      // 不看 used：山东可用样本只有两条且已被停用、越权用例占用，单独跑或整文件跑都在这里重设负责人
      asAdmin()
      const owned = opps
        .getPendingAssignListMock({ page: 1, pageSize: 10000 })
        .list.find(
          (o: any) =>
            inRegion(o, '山东') &&
            [1, 2, 3].includes(Number(o.stage)) &&
            !o.biddingId &&
            o.convertApprovalStatus !== '审批中' &&
            Number(o.biddingAssigneeId) !== 10
        )
      assert.ok(owned, '存在山东待分配商机样本')
      const usableOwner = (id: number) =>
        id !== Number(owned.ownerId) && organization.isUserActiveMock(id) && outOfScope(id)
      let ownerId = 0
      for (let id = 2; id < 500 && !ownerId; id++) {
        if (usableOwner(id)) ownerId = id
      }
      assert.ok(ownerId, '存在查看人 10 数据范围外的启用人员')
      asAdmin()
      opps.manualAssignMock(owned.id, ownerId)
      used.add(owned.id)
      try {
        asUser(10)
        const view = opps.getOpportunityDetailMock(owned.id)
        assert.equal(view.readOnlyAccess, true, '查看人 10：有负责人商机只读')
        assert.ok(Array.isArray(opps.getFollowListMock(owned.id)), '查看人 10：跟进记录可读')
        assert.throws(() => opps.addFollowMock(follow(owned.id)), denied, '查看人 10：添加跟进被拒')
        asUser(ownerId)
        const mine = opps.getOpportunityDetailMock(owned.id)
        assert.equal(mine.readOnlyAccess, false, '负责人本人：行为不变，可读写')
      } finally {
        asAdmin()
      }
      assert.equal(opps.getOpportunityDetailMock(owned.id).readOnlyAccess, false, '超管：可读写')

      // 终态无负责人：同一条商机先改为已输单再作废，作废期间停用负责人，恢复后无负责人、只在待分配页
      const terminalId = owned.id
      asAdmin()
      opps.adjustOpportunityStageMock(terminalId, { stage: 6, remark: '单测输单' })
      asAdmin()
      voidIt(terminalId)
      organization.updateUserStatusMock(ownerId, 0)
      try {
        asAdmin()
        opps.restoreOpportunityMock(terminalId)
        const after = detail(terminalId)
        assert.equal(Number(after.stage), 6, '恢复后还原为已输单')
        assert.equal(after.ownerId, null, '原负责人已停用，恢复后无负责人')
        asUser(10)
        assert.ok(pendingIds().includes(terminalId), '查看人 10：待分配页能看到')
        const view = opps.getOpportunityDetailMock(terminalId)
        assert.equal(view.readOnlyAccess, true, '查看人 10：终态无负责人商机只读')
        assert.throws(
          () => opps.addFollowMock(follow(terminalId)),
          denied,
          '查看人 10：终态商机添加跟进被拒'
        )
      } finally {
        // 还原共享状态：本用例停用的人员和当前登录人；查看范围本用例未改
        organization.updateUserStatusMock(ownerId, 1)
        asAdmin()
      }
    })

    await t.test('超时退回状态范围：待跟进/跟进中/谈判中退回，4～8 不退回', async () => {
      const seaPool = await vite.ssrLoadModule('/src/utils/opportunitySeaPool.ts')
      assert.deepEqual([...seaPool.OPPORTUNITY_SEA_POOL_STAGES], [1, 2, 3], '公海与退回共用 1/2/3')
      const ruleBefore = stale.getStaleLeadReleaseRuleMock()
      stale.saveStaleLeadReleaseRuleMock({ opportunityEnabled: true, opportunityDays: 1 })
      try {
        // 合成记录不进商机列表，只验证扫描筛选与释放写入
        const records = [1, 2, 3, 4, 5, 6, 7, 8].map((stage) => ({
          id: 990000 + stage,
          name: `单测商机-${stage}`,
          stage,
          ownerId: 1,
          ownerName: '超级管理员',
          assignStatus: 2,
          auditStatus: 2,
          createTime: '2026-01-01 00:00:00',
          claimTime: '2026-01-02 00:00:00'
        }))
        const released = stale.scanStaleOpportunitiesMock(records, [])
        assert.deepEqual(released, [990001, 990002, 990003])
        records.forEach((r) => {
          const out = released.includes(r.id)
          assert.equal(r.ownerId, out ? null : 1, `状态 ${r.stage} 负责人`)
          assert.equal(r.assignStatus, out ? 1 : 2, `状态 ${r.stage} 分配状态`)
          assert.equal(
            r.claimTime,
            out ? null : '2026-01-02 00:00:00',
            `状态 ${r.stage} 计时重置时间`
          )
        })
      } finally {
        stale.saveStaleLeadReleaseRuleMock(ruleBefore)
      }
    })

    // 默认查看人没有清空接口（saveDefault 拒绝空值），本用例设置后无法还原为空，因此放在文件最后
    await t.test('待分配页：未匹配地区的无负责人商机由默认查看人查看（D69）', () => {
      // 商机分配查看范围种子只配了北京、上海、江苏、山东，其余地区未匹配
      const matched = ['北京', '上海', '江苏', '山东']
      const row = pick(
        (o) =>
          Boolean(o.businessRegion) &&
          !matched.some((k) => inRegion(o, k)) &&
          Number(o.ownerId) !== 1
      )
      // 默认查看人：已启用、非超管、不是种子里的地区查看人，也不是本条商机负责人
      const scopeViewers = [1, 3, 4, 5, 6, 10, Number(row.ownerId)]
      let viewer = 0
      for (let id = 2; id < 500 && !viewer; id++) {
        if (!scopeViewers.includes(id) && organization.isUserActiveMock(id)) viewer = id
      }
      assert.ok(viewer, '存在可用的默认查看人')
      // 记下原值；前置断言保证下面「默认查看人未设置」的断言确实落在未设置场景
      const defaultBefore = viewScope.opportunityViewScope.getDefault()
      assert.equal(defaultBefore.viewerId, null, '前置：默认查看人未设置')
      voidIt(row.id)
      organization.updateUserStatusMock(Number(row.ownerId), 0)
      try {
        asAdmin()
        opps.restoreOpportunityMock(row.id)
        assert.equal(detail(row.id).ownerId, null, '原负责人已停用，恢复后无负责人')
        asUser(10)
        assert.ok(!pendingIds().includes(row.id), '默认查看人未设置：查看人 10 看不到未匹配地区')
        asAdmin()
        viewScope.opportunityViewScope.saveDefault({ viewerId: viewer })
        asUser(viewer)
        assert.ok(pendingIds().includes(row.id), '默认查看人：能看到未匹配地区的无负责人商机')
        asUser(10)
        assert.ok(!pendingIds().includes(row.id), '查看人 10：未匹配地区不归本人，看不到')
      } finally {
        organization.updateUserStatusMock(Number(row.ownerId), 1)
        asAdmin()
        // 原值非空时还原；原值为空无法清空，保留到本次单测结束（本用例已是最后一条）
        if (defaultBefore.viewerId != null) {
          viewScope.opportunityViewScope.saveDefault({ viewerId: defaultBefore.viewerId })
        }
      }
    })
  } finally {
    await vite.close()
  }
})
