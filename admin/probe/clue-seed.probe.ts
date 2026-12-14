// 线索扩充种子探针
//
// 被测对象：clue.seed.ts 并入 mockClues 后的运行时口径——
//   1) 总量与 id 唯一、负责人/创建人姓名均按 id 反查补齐（不留空、不错配）
//   2) 主列表 / 待分配 / 公海池 / 爬虫审核四页各有足量样本，且口径互斥正确
//   3) 关联客户档案的线索 customerUnitName 与档案名一致
//   4) 扩充跟进记录挂在存在的线索上
// mock 全 @ts-nocheck，静态检查对「种子状态落进哪一页」零感知，只能实跑。

import { boot } from './entry'

// 输出直接写 stdout，与其余探针一致
const out = (s: string) => process.stdout.write(s + '\n')

let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (!cond) failures.push(label)
}

async function main() {
  await boot()
  const clue: any = await import('@/mock/clue')
  const org: any = await import('@/mock/organization')
  const customer: any = await import('@/mock/customer')
  const all = clue.mockClues

  // 组成：原种子+扩充 #1-#57、超管「我的线索」各状态样本 #58 #59 #61-#65（共 7 条）、续标链路 #60、
  // 扩充客户配套 #500-#519、合同到期/投标未中标/爬虫三审核态各补足 10 条的覆盖块 #520 起（共 23 条）
  ok(all.length === 108, `线索总数应为 108，实为 ${all.length}`)
  ok(new Set(all.map((c) => c.id)).size === all.length, 'id 不唯一')
  ok(new Set(all.map((c) => c.code)).size === all.length, '业务编号不唯一')

  all.forEach((c) => {
    if (c.ownerId) {
      ok(c.ownerName === org.getUserNameByIdMock(c.ownerId), `#${c.id} 负责人姓名与 id 错配`)
      ok(c.assignStatus === 2, `#${c.id} 有负责人却非已分配`)
    } else ok(c.assignStatus === 1, `#${c.id} 无负责人却非待分配`)
    if (c.creatorId)
      ok(c.creatorName === org.getUserNameByIdMock(c.creatorId), `#${c.id} 创建人姓名错配`)
    ok(!!c.creatorName, `#${c.id} 创建人为空`)
    // 只校验扩充段：原种子 #1-#5 的客户映射本就与档案名不符（既有问题，未在本次处理）
    if (c.id >= 17 && c.customerId != null) {
      const cu = customer.getCustomerDetailMock(c.customerId)
      ok(!!cu && cu.name === c.customerUnitName, `#${c.id} 客户单位名与档案不一致`)
    }
  })

  // 演示数据不违反规则（通用方案 G）：有负责人且未打人工指派标记的，负责人必须能由规则推出——
  // 地区命中最精确的一行、且负责人在该行启用人员里（具体是谁取决于轮流计数，不逐个比对）
  // 爬虫线索与其余线索共用线索分配规则，统一按此配置核对
  const clueCfg = (await import('@/mock/clueAssign')).getClueAssignConfigMock()
  const ruleOwners = (cfg: any, region: string[]) => {
    let best: any = null
    for (const row of cfg.regionAssignments || [])
      for (const p of row.regionPaths || []) {
        const hit = p.length && p.length <= region.length && p.every((v, i) => v === region[i])
        if (hit && (!best || p.length > best.len)) best = { row, len: p.length }
      }
    return (best?.row.userIds || []).map(Number).filter((u) => org.isUserActiveMock(u))
  }
  // manualAssigned 标记已删除：负责人推不出规则的即视为人工指派，派生日志按同一口径区分
  const ruleHit = (c: any) => ruleOwners(clueCfg, c.regionPath || []).includes(c.ownerId)
  const auditLog: any = await import('@/mock/auditLog')
  const logsOf = (id: number) =>
    auditLog.getAuditLogsMock({ entityType: 'clue', entityId: id }) as any[]
  const textOf = (id: number) =>
    logsOf(id)
      .map((l) => l.summary)
      .join('|')
  const sample = all.filter((c) => c.ownerId && !ruleHit(c))
  ok(sample.length >= 20, `人工指派样本不足：${sample.length}`)
  sample.forEach((c) => {
    const text = textOf(c.id)
    ok(text.includes(`手动分配线索给${c.ownerName}`), `#${c.id} 派生日志缺「手动分配」：${text}`)
    ok(!text.includes(`自动分配给${c.ownerName}`), `#${c.id} 人工指派却写自动分配`)
  })
  // 规则推出的爬虫有效线索：审核日志与运行时 restoreOwnerSummary 同文案
  all
    .filter((c) => c.ownerId && ruleHit(c) && c.sourceType === 1 && c.auditStatus === 2)
    .forEach((c) => {
      const text = textOf(c.id)
      ok(
        text.includes(`审核标记为有效，自动分配给${c.ownerName}`),
        `#${c.id} 审核日志文案不符：${text}`
      )
      ok(!text.includes('手动分配'), `#${c.id} 规则分配却写手动分配`)
    })
  ok(!all.some((c) => 'manualAssigned' in c), '线索仍带 manualAssigned 字段')

  const big = { page: 1, pageSize: 999 }
  const main = clue.getClueListMock(big).pagination.total
  const pending = clue.getCluePendingListMock({ ...big, assignStatus: 1 }).pagination.total
  const sea = clue.getClueSeaPoolListMock(big).pagination.total
  const audit = clue.getClueCrawlerAuditListMock(big).pagination.total
  const auditPending = clue.getClueCrawlerAuditListMock({ ...big, auditStatus: 1 }).pagination.total
  out(`主列表 ${main} / 待分配 ${pending} / 公海 ${sea} / 爬虫审核 ${audit}(待审 ${auditPending})`)
  ok(main >= 30, `主列表样本不足：${main}`)
  ok(pending >= 3, `待分配样本不足：${pending}`)
  ok(sea >= 5, `公海样本不足：${sea}`)
  ok(auditPending >= 5, `待审核样本不足：${auditPending}`)
  ok(clue.getClueListMock({ page: 2, pageSize: 20 }).list.length > 0, '主列表不足两页')

  const ids = new Set(all.map((c) => c.id))
  clue.mockClueFollows.forEach((f) => ok(ids.has(f.clueId), `跟进 #${f.id} 挂在不存在的线索上`))
  ok(clue.getClueFollowListMock(17).length === 1, '线索 17 跟进记录未并入')

  // 动作状态校验（疑点二-1~6/10/12/13）：放在计数之后跑，会改种子状态
  const throws = (fn: () => unknown, label: string) => {
    let thrown = false
    try {
      fn()
    } catch {
      thrown = true
    }
    ok(thrown, label)
  }
  const me = (await import('@/mock/currentUser')).currentUser()
  throws(() => clue.claimClueMock(1), '待审核爬虫线索 #1 不可认领')
  ok(clue.claimClueMock(2) === true, '公海线索 #2 可认领')
  const c2 = all.find((c) => c.id === 2)
  ok(c2.ownerId === me.id && c2.ownerName === me.name, `认领人应为登录人：${c2.ownerName}`)
  throws(() => clue.markClueValidMock(2), '已有效线索不可再标记有效')
  ok(c2.ownerId === me.id, '重复标记有效未清空已认领负责人')
  throws(() => clue.markClueInvalidMock(15, { invalidReason: 'x' }), '已分配线索不可标记无效')
  const cca: any = await import('@/mock/clueConvertApproval')
  throws(() => cca.submitClueConvertMock(1, { customerId: 1 }), '待审核线索不可提交转商机')
  throws(() => clue.assignClueMock(4, 6), '已转商机线索不可分配')
  throws(() => clue.assignClueMock(3, 6), '审核无效线索不可分配')
  throws(() => clue.assignClueMock(5, 7), '停用人员不可指派')
  const batch = clue.batchAssignClueMock([5, 4], 6)
  ok(batch.count === 1 && batch.failCount === 1, `批量分配应成功1失败1：${JSON.stringify(batch)}`)
  ok(batch.failures[0]?.id === 4 && !!batch.failures[0]?.reason, '批量失败明细含原因')
  // 所属客户必填且须为审批通过的客户档案：取第一个可选客户作合法值
  const unitId = customer.getCustomerOptionsMock()[0]?.id
  ok(unitId != null, '应存在审批通过的客户档案')
  const bad = { customerId: unitId, regionPath: ['江苏省', '南京市'], detail: '详情' }
  throws(() => clue.addClueMock({ ...bad, customerId: null }), '新增缺所属客户应拒绝')
  throws(() => clue.addClueMock({ ...bad, regionPath: ['江苏省', '杭州市'] }), '省市不匹配应拒绝')
  throws(
    () => clue.addClueMock({ ...bad, regionPath: ['江苏省', '南京市', '玄武区'] }),
    '三级地址应拒绝'
  )
  throws(() => clue.addClueMock({ ...bad, customerId: 99999 }), '不存在的客户单位应拒绝')
  const added = clue.addClueMock(bad)
  ok(added.creatorName === me.name, `新增创建人应为登录人：${added.creatorName}`)
  throws(
    () => clue.addClueFollowMock({ clueId: 5, followType: '飞鸽', content: '0123456789' }),
    '非法跟进方式应拒绝'
  )
  throws(
    () => clue.addClueFollowMock({ clueId: 5, followType: '电话', content: '太短' }),
    '跟进内容不足10字应拒绝'
  )
  const f = clue.addClueFollowMock({
    clueId: 5,
    followType: '电话',
    content: '探针跟进内容满十个字'
  })
  ok(f.operator === me.name, `跟进人应为登录人：${f.operator}`)

  // 爬虫线索关联来源平台：种子全部补齐平台编号；平台列表线索数按编号统计；停用平台拒收
  const cfg: any = await import('@/mock/crawlerConfig')
  const crawlerClues = all.filter((c) => c.sourceType === 1)
  ok(
    crawlerClues.every((c) => c.sourcePlatformId != null),
    '爬虫线索都应关联来源平台编号'
  )
  ok(
    all.filter((c) => c.sourceType !== 1).every((c) => c.sourcePlatformId === null),
    '非爬虫线索不带来源平台编号'
  )
  crawlerClues.forEach((c) =>
    ok(
      cfg.getCrawlerPlatformByIdMock(c.sourcePlatformId)?.name === c.source,
      `#${c.id} 来源平台编号与平台名不符`
    )
  )
  const platforms = cfg.getCrawlerPlatformListMock({ page: 1, pageSize: 999 }).list
  const countOf = (id: number) => platforms.find((p: any) => p.id === id)?.clueCount
  ok(
    platforms.reduce((s: number, p: any) => s + p.clueCount, 0) === crawlerClues.length,
    '平台线索数合计应等于爬虫线索总数'
  )
  const p1Before = countOf(1)
  ok(p1Before === crawlerClues.filter((c) => c.sourcePlatformId === 1).length, '平台1线索数口径')
  const disabled = platforms.find((p: any) => p.status === 0)
  ok(!!disabled, '应存在停用平台样本')
  const ingest = { customerName: '探针爬虫客户', regionPath: ['江苏省', '南京市'], detail: '公告' }
  throws(() => clue.ingestCrawlerClueMock({ ...ingest, platformId: disabled.id }), '停用平台拒收')
  throws(() => clue.ingestCrawlerClueMock({ ...ingest, platformId: 99999 }), '不存在的平台拒收')
  const got = clue.ingestCrawlerClueMock({ ...ingest, platformId: 1 })
  ok(got.sourcePlatformId === 1 && got.auditStatus === 1, '启用平台入库为待审核并记平台编号')
  ok(got.source === cfg.getCrawlerPlatformByIdMock(1).name, '来源文案取平台名称')
  const after = cfg.getCrawlerPlatformListMock({ page: 1, pageSize: 999 }).list
  ok(after.find((p: any) => p.id === 1)?.clueCount === p1Before + 1, '入库后平台1线索数+1')
  cfg.updateCrawlerPlatformStatusMock(1, 0)
  throws(() => clue.ingestCrawlerClueMock({ ...ingest, platformId: 1 }), '平台停用后不再接收')
  cfg.updateCrawlerPlatformStatusMock(1, 1)
  // 删除保护：抓取过线索的平台不能删（停用后也不能），无线索的平台可删
  throws(() => cfg.deleteCrawlerPlatformMock(1), '有线索的平台不能删除')
  ok(!!cfg.getCrawlerPlatformByIdMock(1), '删除被拒后平台仍在')
  const empty = after.find((p: any) => p.clueCount === 0)
  ok(!!empty, '应存在无线索的平台样本')
  ok(cfg.deleteCrawlerPlatformMock(empty.id) === true, '无线索的平台可删除')
  ok(!cfg.getCrawlerPlatformByIdMock(empty.id), '无线索平台已删除')

  out(`断言 ${asserted} 条，失败 ${failures.length} 条`)
  failures.forEach((f) => out('  ✗ ' + f))
  if (asserted < 100) out('断言数过少，结果不可采信')
  process.exit(failures.length > 0 || asserted < 100 ? 1 : 0)
}

main().catch((e) => {
  process.stderr.write(String(e?.stack || e) + '\n')
  process.exit(2)
})
