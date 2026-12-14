// 线索疑点（3-x / 4-x，2026-12-08 裁决）探针：先量化种子数据，再验证修复后的行为
import { boot } from './entry'

let asserted = 0
let passed = 0
const failures: string[] = []
const out = (s: string) => console.log(s)
function ok(cond: unknown, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}

async function main() {
  await boot()
  const clue = (await import('@/mock/clue')) as any
  const all: any[] = clue.mockClues
  const PHONE_RE = /^[\d\-+() ]{6,20}$/
  const longName = all.filter((c) => (c.contactName || '').trim().length > 50)
  const badPhone = all.filter((c) => {
    const p = (c.contactPhone || '').trim()
    return p && !PHONE_RE.test(p)
  })
  out(`种子线索 ${all.length} 条；姓名超 50 字 ${longName.length}；电话格式不符 ${badPhone.length}`)
  badPhone.slice(0, 5).forEach((c) => out(`  电话样例 #${c.id}: ${c.contactPhone}`))
  ok(all.length > 0, '样本｜有线索种子')

  // 3-8 联系人规则与商机一致：姓名 ≤50、电话格式校验，仍为选填
  const customers = ((await import('@/mock/customer')) as any).getCustomerOptionsMock()
  const base = {
    customerId: customers[0].id,
    regionPath: ['广东省', '广州市'],
    detail: '探针线索'
  }
  const tryAdd = (extra: any) => {
    try {
      clue.addClueMock({ ...base, ...extra })
      return ''
    } catch (e: any) {
      return String(e?.message || e)
    }
  }
  ok(tryAdd({ contactName: 'a'.repeat(51) }).includes('50'), '3-8｜姓名 51 字被拒')
  ok(tryAdd({ contactName: 'a'.repeat(50) }) === '', '3-8｜姓名 50 字通过')
  ok(tryAdd({ contactPhone: 'abc123' }).includes('格式'), '3-8｜电话格式不对被拒')
  ok(tryAdd({ contactPhone: '010-88886666' }) === '', '3-8｜座机格式通过')
  ok(tryAdd({ contactName: '', contactPhone: '' }) === '', '3-8｜联系人仍为选填')

  // 4-7 命中关键词：按平台采集关键词记录，筛选只认记录的关键词
  const crawler = (await import('@/mock/crawlerConfig')) as any
  const kwOptions: string[] = crawler.getCrawlerKeywordOptionsMock()
  ok(kwOptions.length > 0, `4-7｜关键词选项非空（${kwOptions.length} 个）`)
  const crawled = all.filter((c) => c.sourceType === 1)
  // 命中关键词读取时派生，取列表接口返回值（不是原始种子）
  const auditRows: any[] = clue.getClueCrawlerAuditListMock({ page: 1, pageSize: 1000 }).list
  ok(
    auditRows.every((c) => Array.isArray(c.hitKeywords)),
    '4-7｜爬虫线索都有命中关键词字段'
  )
  const withHit = auditRows.filter((c) => c.hitKeywords.length)
  out(`  爬虫线索 ${auditRows.length} 条，有命中关键词 ${withHit.length} 条`)
  ok(withHit.length === auditRows.length, '4-7｜演示种子每条爬虫线索都命中至少一个关键词')
  // 已启用平台的关键词中，能筛出数据的个数
  const usable = kwOptions.filter(
    (kw) => clue.getClueCrawlerAuditListMock({ keywords: kw, page: 1, pageSize: 1 }).list.length
  )
  out(`  关键词选项 ${kwOptions.length} 个，能筛出数据的 ${usable.length} 个`)
  ok(usable.length >= 2, '4-7｜至少有两个关键词能筛出数据')
  if (withHit.length) {
    const kw = withHit[0].hitKeywords[0]
    const res = clue.getClueCrawlerAuditListMock({ keywords: kw, page: 1, pageSize: 1000 }).list
    ok(res.length > 0, `4-7｜按「${kw}」能筛出线索`)
    ok(
      res.every((c: any) => c.hitKeywords.includes(kw)),
      '4-7｜筛出的线索都命中该关键词'
    )
  }
  // 详情里出现但不是平台关键词的词，筛不出来
  const fake = clue.getClueCrawlerAuditListMock({
    keywords: '探针不存在的词',
    page: 1,
    pageSize: 10
  })
  ok(fake.list.length === 0, '4-7｜非配置关键词筛不出')
  // 新入库线索按平台关键词记下命中
  const platform = crawler
    .getCrawlerPlatformListMock({ page: 1, pageSize: 100 })
    .list.find((p: any) => p.status === 1 && p.keywords)
  ok(!!platform, '样本｜存在已启用且配置了关键词的爬虫平台')
  if (platform) {
    const kw = String(platform.keywords)
      .split(/[,，、]/)[0]
      .trim()
    const id = clue.ingestCrawlerClueMock({
      platformId: platform.id,
      customerName: '探针公告客户',
      detail: `本项目涉及${kw}建设`
    })
    const createdId = id?.id ?? id
    const row = clue
      .getClueCrawlerAuditListMock({ keywords: kw, page: 1, pageSize: 1000 })
      .list.find((c: any) => c.id === createdId)
    ok(!!row && row.hitKeywords.includes(kw), `4-7｜新入库线索命中「${kw}」并能按它筛出`)
    // 编辑详情后命中关键词随之变化（读取时派生）
    const detailRow = clue.getClueDetailMock(createdId)
    ok(detailRow?.hitKeywords?.includes(kw), '4-7｜详情返回命中关键词')
  }

  // 4-4 批量失败明细名称取所属客户；4-3 标记无效日志不再写「无效池」
  const target = crawled.find((c) => c.auditStatus === 2 && c.customerId != null)
  ok(!!target, '样本｜存在已审核有效且关联档案的爬虫线索')
  if (target) {
    const res = clue.batchClueAuditMock([target.id], 'valid')
    const fail = res.failures?.[0]
    const unitName = clue.getClueDetailMock(target.id)?.customerUnitName
    ok(!!fail, '4-4｜已审核线索再标记有效失败')
    if (fail) ok(fail.name === unitName, `4-4｜失败明细名称为所属客户（${fail.name}）`)
  }
  const pendingAudit = crawled.find((c) => c.auditStatus === 1)
  ok(!!pendingAudit, '样本｜存在待审核爬虫线索')
  if (pendingAudit) {
    clue.markClueInvalidMock(pendingAudit.id, { invalidReason: '探针无效' })
    const logs = ((await import('@/mock/auditLog')) as any).getAuditLogsMock({
      entityType: 'clue',
      entityId: pendingAudit.id
    })
    const rows: any[] = logs?.list ?? logs ?? []
    const text = JSON.stringify(rows)
    ok(text.includes('审核标记为无效状态'), '4-3｜日志写「审核标记为无效状态」')
    ok(!text.includes('无效池'), '4-3｜日志不再出现「无效池」')
  }

  // 5-2 调整负责人不能选回原负责人；5-4 批量跳过负责人未变的线索
  const pendingRows: any[] = clue.getCluePendingListMock({ page: 1, pageSize: 1000 }).list
  const assigned = pendingRows.find((c) => c.assignStatus === 2 && c.ownerId != null)
  ok(!!assigned, '样本｜分配列表有已分配线索')
  if (assigned) {
    let msg = ''
    try {
      clue.assignClueMock(assigned.id, assigned.ownerId, '')
    } catch (e: any) {
      msg = String(e?.message || e)
    }
    ok(msg.includes('不能与原负责人相同'), '5-2｜选回原负责人被拒')
    const res = clue.batchAssignClueMock([assigned.id], assigned.ownerId, '')
    ok(res.skipped === 1 && res.count === 0 && res.failCount === 0, '5-4｜批量中负责人未变的跳过')
  }
  // 5-3 转商机审批中的线索不进分配列表
  const locked = all.filter((c) => c.convertApprovalStatus === '审批中' && !c.converted)
  ok(locked.length > 0, `样本｜有转商机审批中线索（${locked.length} 条）`)
  ok(
    !pendingRows.some((r) => locked.some((l) => l.id === r.id)),
    '5-3｜转商机审批中线索不在分配列表'
  )

  // 3-6 当前登录人档案按服务端认定的档案编号取：账号 market（账号编号 3）绑定档案 215，不能取到档案 3
  const audit = (await import('@/mock/auditLog')) as any
  const cu = (await import('@/mock/currentUser')) as any
  const auth = (await import('@/mock/auth')) as any
  const market = auth.MOCK_USERS.find((u: any) => u.username === 'market')
  ok(!!market && market.personId !== market.userInfo.id, '样本｜market 账号编号与档案编号不同')
  if (market) {
    audit.setAuditOperator(market.userInfo.nickname, market.personId)
    try {
      const person = cu.getCurrentPersonMock()
      ok(person?.id === market.personId, `3-6｜当前档案为 ${market.personId}（实际 ${person?.id}）`)
      ok(person?.name === market.userInfo.nickname, '3-6｜档案姓名与账号昵称一致')
    } finally {
      audit.setAuditOperator('超级管理员', 1)
    }
  }
  audit.setAuditOperator('探针无档案人', 99999)
  try {
    ok(cu.getCurrentPersonMock() == null, '3-6｜未关联档案时返回空')
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }

  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  process.exit(failures.length ? 1 : 0)
}
main()
