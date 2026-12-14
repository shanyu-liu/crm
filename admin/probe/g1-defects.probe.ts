// G1 组疑似缺陷修复探针（2026-12-09）
// 覆盖：3.5.8.1-1 平台名称随编辑更新 / 3.5.8.1-2 平台URL与关键词三处同口径校验 / 3.5.8.1-6 关键词分隔符统一 /
//       3.5.8.3-1 映射人员停用后不再带出 / 3.5.8.3-2 映射创建人取当前登录人 /
//       3.5.8.7-1 定时检查统一入口 / 3.5.8.7-4 未中标线索按档案编号认人 / 3.5.8.7-7 规则说明服务端限 200 字
// mock 全 @ts-nocheck，规则写错 vue-tsc/eslint 查不出，必须实跑
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
function ok(cond: boolean, label: string) {
  eq(!!cond, true, label)
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜文案不含「${includes}」：${msg}`)
    else passed++
  }
}

let reg: Awaited<ReturnType<typeof boot>>
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const h = reg.matchMock(method, url)
  if (!h) throw new Error(`端点未注册：${method} ${url}`)
  return h({ ...ctx, url }) as any
}
// ==================== 3.5.8.1-1 / 3.5.8.1-2 / 3.5.8.1-6 爬虫配置 ====================
async function probeCrawler() {
  const { isValidCrawlerUrl, splitCrawlerKeywords } = await import('@/utils/crawlerPlatform')
  const { enrichCrawlerImportRow } = await import('@/views/crawler-config/importRows')
  const crawler: any = await import('@/mock/crawlerConfig')
  const { getCustomerOptionsMock } = await import('@/mock/customer')
  // 3.5.8.1-2：共用口径只接受 http/https 网址
  eq(isValidCrawlerUrl('https://a.example.com'), true, '1-2｜https 合法')
  eq(isValidCrawlerUrl('http://a.example.com/x'), true, '1-2｜http 合法')
  eq(isValidCrawlerUrl('ftp://a.example.com'), false, '1-2｜ftp 不合法')
  eq(isValidCrawlerUrl('//a.example.com'), false, '1-2｜// 开头不合法')
  eq(isValidCrawlerUrl('https://'), false, '1-2｜无域名不合法')
  eq(isValidCrawlerUrl('https://a b.com'), false, '1-2｜含空白不合法')
  // 导入与共用口径一致
  const row = (url: string) => enrichCrawlerImportRow({ url, crawlTimes: '02:00' })
  eq(row('ftp://a.example.com').join(), '请输入合法的URL地址', '1-2｜导入拒 ftp')
  eq(row('https://a.example.com').length, 0, '1-2｜导入放行 https')
  // 服务端新增：平台URL、抓取关键词必填与格式
  const base = { url: 'https://g1.example.com', keywords: '智慧城市', crawlTimes: ['02:00'] }
  const add = (d: any) => call('POST', '/admin/crm/crawler-platform/add', { data: d })
  throws(() => add({ ...base, url: '' }), '1-2｜新增拒空URL', '请输入平台URL')
  const badFtp = { ...base, url: 'ftp://g1.example.com' }
  throws(() => add(badFtp), '1-2｜新增拒ftp', '请输入合法的URL地址')
  throws(() => add({ ...base, keywords: '' }), '1-2｜新增拒空关键词', '请输入抓取关键词')
  const sepOnly = { ...base, keywords: ' ,、，' }
  throws(() => add(sepOnly), '1-2｜新增拒仅分隔符关键词', '请输入抓取关键词')
  const created = add(base)
  eq(created.name, 'https://g1.example.com', '1-1｜未关联客户名称取平台URL')
  // 服务端编辑：同口径校验，部分更新不能把 URL / 关键词改空
  const upd = (d: any) => call('PUT', '/admin/crm/crawler-platform/update', { data: d })
  const badSlash = { id: created.id, url: '//g1.example.com' }
  throws(() => upd(badSlash), '1-2｜编辑拒//', '请输入合法的URL地址')
  throws(() => upd({ id: created.id, keywords: '' }), '1-2｜编辑拒空关键词', '请输入抓取关键词')
  // 3.5.8.1-1：编辑平台URL / 客户单位后平台名称跟着重记
  upd({ id: created.id, url: 'https://g1-new.example.com' })
  const raw = () => crawler.getCrawlerPlatformByIdMock(created.id)
  eq(raw().name, 'https://g1-new.example.com', '1-1｜改URL后名称=新URL')
  const customer = getCustomerOptionsMock().find((c: any) => c.approved !== false)
  ok(!!customer, '1-1｜找到已生效客户样本')
  if (customer) {
    upd({ id: created.id, customerId: customer.id })
    eq(raw().name, customer.name, '1-1｜关联客户后名称=客户名称')
    upd({ id: created.id, url: 'https://g1-third.example.com' })
    eq(raw().name, customer.name, '1-1｜已关联客户时改URL名称仍取客户名称')
    upd({ id: created.id, customerId: null })
    eq(raw().name, 'https://g1-third.example.com', '1-1｜解除关联后名称回落平台URL')
  }
  // 只改关键词不动名称
  upd({ id: created.id, keywords: '智慧城市、大数据' })
  eq(raw().name, 'https://g1-third.example.com', '1-1｜只改关键词不改名称')
  // 停用拒收提示与删除日志用新名称
  call('PUT', '/admin/crm/crawler-platform/update-status', { data: { id: created.id, status: 0 } })
  const ingest = { platformId: created.id, customerName: 'x' }
  throws(
    () => call('POST', '/admin/crm/clue/crawler/ingest', { data: ingest }),
    '1-1｜停用拒收提示用新名称',
    '平台「https://g1-third.example.com」已停用'
  )
  // 3.5.8.1-6：详情拆分与命中计算同口径（顿号也拆）
  const split = splitCrawlerKeywords('智慧城市、大数据,运维，智慧城市').join('|')
  eq(split, '智慧城市|大数据|运维', '1-6｜三种分隔符拆分去重')
  eq(
    crawler.matchCrawlerKeywordsMock(created.id, '本项目涉及大数据平台').join('|'),
    '大数据',
    '1-6｜命中计算与详情拆分同口径'
  )
  call('DELETE', `/admin/crm/crawler-platform/delete/${created.id}`)
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'crawlerPlatform', entityId: created.id }
  }) as any[]
  ok(
    (logs || []).some((l: any) => l.summary === '删除爬虫平台「https://g1-third.example.com」'),
    '1-1｜删除日志用新名称'
  )
}
// ==================== 3.5.8.3-1 / 3.5.8.3-2 区域与市场人员映射 ====================
async function probeRegionMapping() {
  const region: any = await import('@/mock/regionMarketManager')
  const org: any = await import('@/mock/organization')
  const audit: any = await import('@/mock/auditLog')
  const { assertAssigneesExist, normalizeAssignees } = await import('@/mock/customerAssignee')
  const assigneeMod = await import('@/views/customer/archive/regionMarketAssignees')
  const { resolveRegionMarketManagers, mergeMappedAssignees } = assigneeMod
  const listAll = () =>
    call('GET', '/admin/crm/region-market-manager/list', { params: { pageSize: 100, page: 1 } })
  // 3.5.8.3-2：新增映射创建人取当前登录人，编辑保持原创建人
  audit.setAuditOperator('李四', 3)
  const saved = call('POST', '/admin/crm/region-market-manager/save', {
    data: { province: '西藏自治区', city: '拉萨市', managerId: 5 }
  })
  eq(saved.creatorName, '李四', '3-2｜新增创建人=当前登录人')
  audit.setAuditOperator('超级管理员', 1)
  const edited = call('POST', '/admin/crm/region-market-manager/save', {
    data: { id: saved.id, province: '西藏自治区', city: '拉萨市', managerId: 3 }
  })
  eq(edited.creatorName, '李四', '3-2｜编辑保持原创建人')
  // D82：创建人档案编号随新增写入、编辑保持，筛选按编号
  ok(saved.creatorId != null, '3-2｜新增写入创建人档案编号')
  eq(edited.creatorId, saved.creatorId, '3-2｜编辑保持原创建人档案编号')
  const byCreator = call('GET', '/admin/crm/region-market-manager/list', {
    params: { creatorId: saved.creatorId, pageSize: 100 }
  })
  const hitCreator = byCreator.list.some((r: any) => r.id === saved.id)
  ok(hitCreator, '3-2｜按创建人筛选可筛出')
  // 3.5.8.3-1：映射人员停用后，列表标记不在职，前端与服务端匹配都跳过，带出结果能通过协同校验
  const managerId = 3
  const target = ['西藏自治区', '拉萨市']
  org.updateUserStatusMock(managerId, 0)
  try {
    const row = listAll().list.find((r: any) => r.id === saved.id)
    eq(row?.managerActive, false, '3-1｜列表标记人员已停用')
    eq(
      region.matchRegionMarketManagerMock(target[0], target[1]).length,
      0,
      '3-1｜服务端匹配跳过停用人员'
    )
    const mapped = resolveRegionMarketManagers(listAll().list, target)
    eq(mapped.length, 0, '3-1｜客户表单匹配跳过停用人员')
    const mappedIds = mapped.map((m: any) => m.managerId)
    const assignees = normalizeAssignees(mergeMappedAssignees([], mappedIds, 1), 1)
    let error = ''
    try {
      assertAssigneesExist(assignees)
    } catch (e: any) {
      error = String(e?.message || e)
    }
    eq(error, '', '3-1｜带出的协同人员通过停用校验（新客户可保存）')
  } finally {
    org.updateUserStatusMock(managerId, 1)
  }
  const restored = resolveRegionMarketManagers(listAll().list, target)
  eq(restored.map((m: any) => m.managerId).join(), '3', '3-1｜恢复在职后重新带出')
  call('DELETE', `/admin/crm/region-market-manager/delete/${saved.id}`)
  // 3.5.8.3-6：日志字段名、服务端提示与页面叫法一致（省份/直辖市、城市、市场人员）
  const { getEntityFieldLabels } = await import('@/mock/auditFieldLabels')
  const labels = getEntityFieldLabels('regionMarketManager')
  eq(labels.province, '省份/直辖市', '3-6｜日志字段名省份/直辖市')
  eq(labels.city, '城市', '3-6｜日志字段名城市')
  eq(labels.managerId, '市场人员', '3-6｜日志字段名市场人员')
  const saveBad = () =>
    call('POST', '/admin/crm/region-market-manager/save', {
      data: { province: '西藏自治区', city: '拉萨市', managerId: 999999 }
    })
  throws(saveBad, '3-6｜服务端提示用市场人员', '请选择组织架构中已启用的市场人员')
  // 3.5.8.3-3 / 3.5.8.3-6：页面删除成功提示、筛选占位与人员加载失败提示
  const { readFileSync } = await import('node:fs')
  const pathMod = await import('node:path')
  const rel = 'src/views/system-config/region-market-manager/index.vue'
  const page = readFileSync(pathMod.resolve(process.cwd(), rel), 'utf8')
  ok(
    /deleteRegionMarketManager\(row\.id\)\s*ElMessage\.success\('删除成功'\)/.test(page),
    '3-3｜删除成功提示'
  )
  ok(page.includes('搜索并选择市场人员') && !page.includes('客户经理'), '3-6｜页面不再出现客户经理')
}

// ==================== 3.5.8.7-7 规则说明服务端限 200 字 ====================
function probeRuleRemark() {
  const long = '说'.repeat(201)
  const ok200 = '说'.repeat(200)
  const rules = [
    ['/admin/crm/contract/expiry-clue-rule', '合同到期线索'],
    ['/admin/crm/bidding/renewal-window-rule', '续标认定'],
    ['/admin/crm/bidding/loss-clue-rule', '未中标线索'],
    ['/admin/crm/bidding/open-remind-rule', '开标提醒']
  ]
  for (const [url, name] of rules) {
    const getter = reg.matchMock('GET', url)
    if (!getter) {
      ok(false, `7-7｜${name}规则读取端点未注册`)
      continue
    }
    const before = call('GET', url)
    const saveLong = () => call('PUT', url, { data: { remark: long } })
    throws(saveLong, `7-7｜${name}拒 201 字`, '规则说明不能超过 200 字')
    eq(call('GET', url).remark, before.remark, `7-7｜${name}拒绝后不改数据`)
    call('PUT', url, { data: { remark: ok200 } })
    eq(call('GET', url).remark, ok200, `7-7｜${name}放行 200 字`)
    call('PUT', url, { data: { remark: before.remark } })
  }
}
// ==================== 3.5.8.7-1 系统定时检查统一入口 ====================
const daysFromNow = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function probeScheduledChecks() {
  const sched: any = await import('@/mock/scheduledChecks')
  const { mockContracts } = await import('@/mock/contract')
  const { mockClues } = await import('@/mock/clue')
  const { mockCreditLicenses } = await import('@/mock/enterpriseCredit')
  const reminder: any = await import('@/mock/reminder')
  const stale: any = await import('@/mock/staleLeadRelease')
  const expiry: any = await import('@/mock/contractExpiryClue')
  const lic: any = await import('@/mock/licenseExpiryRule')
  // 入口注册了全部四类检查（线索/商机超时释放、合同到期线索、证照到期、开标提醒）
  ok(sched.runScheduledChecksMock() >= 5, '7-1｜统一入口执行 ≥5 项检查')
  // 各读取路径都挂了读取前检查（含此前不检查的线索/商机分配页、证照与招投标列表）
  for (const path of sched.SCHEDULED_CHECK_READ_PATHS) {
    ok(!!reg.matchMock('GET', path), `7-1｜触发路径已注册：${path}`)
  }
  // 合同到期线索：不打开合同列表，只读线索分配页也会生成
  const ruleBefore = expiry.getExpiryClueRuleMock()
  expiry.saveExpiryClueRuleMock({ enabled: true })
  const contract = mockContracts.find(
    (c: any) => !c.clueGenerated && ['审批通过', '扫描件已归档'].includes(c.status)
  )
  ok(!!contract, '7-1｜找到未生成到期线索的生效合同')
  if (contract) {
    const saved = { exp: contract.expiryDate, ext: contract.extendedExpiryDate }
    contract.extendedExpiryDate = null
    contract.expiryDate = daysFromNow(5)
    call('GET', '/admin/crm/clue/pending', { params: { page: 1, pageSize: 10 } })
    eq(contract.clueGenerated, true, '7-1｜读线索分配页即生成合同到期线索')
    contract.expiryDate = saved.exp
    contract.extendedExpiryDate = saved.ext
  }
  expiry.saveExpiryClueRuleMock(ruleBefore)
  // 线索超时释放：读商机分配页（此前不检查）也会释放
  const staleBefore = stale.getStaleLeadReleaseRuleMock()
  stale.saveStaleLeadReleaseRuleMock({ clueEnabled: true, clueDays: 30 })
  const victim: any = {
    ...mockClues.find((c: any) => c.ownerId != null && c.auditStatus !== 1 && c.auditStatus !== 3),
    id: 990901,
    ownerId: 3,
    ownerName: '李四',
    assignStatus: 2,
    auditStatus: 2,
    validStatus: 1,
    converted: false,
    convertApprovalStatus: '',
    createTime: '2020-01-01 00:00:00',
    // 源线索可能是上一步刚按规则分到人的合同到期线索，带当前时间的计时重置时间，须清掉才能超时
    claimTime: null
  }
  mockClues.push(victim)
  call('GET', '/admin/crm/opportunity-assign/pending', { params: { page: 1, pageSize: 10 } })
  eq(victim.ownerId, null, '7-1｜读商机分配页即释放超时线索')
  eq(victim.assignStatus, 1, '7-1｜释放后为待分配')
  mockClues.splice(mockClues.indexOf(victim), 1)
  stale.saveStaleLeadReleaseRuleMock(staleBefore)
  // 证照到期：读收入合同列表（不打开工作台）也会派待办
  const license = mockCreditLicenses.find(
    (l: any) => l.creatorId && lic.resolveLicenseAdvanceDays(l.licenseType) != null
  )
  ok(!!license, '7-1｜找到可提醒的证照样本')
  if (license) {
    const savedEnd = license.validEnd
    license.validEnd = daysFromNow(1)
    call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 10 } })
    ok(
      reminder.hasReminderBySourceKeyMock(`creditLicense:${license.id}:${license.validEnd}`),
      '7-1｜读合同列表即派证照到期待办'
    )
    license.validEnd = savedEnd
  }
  // 重入保护：检查进行中再次调用不嵌套执行
  let inner = -1
  sched.registerScheduledCheck(() => {
    if (inner === -1) inner = sched.runScheduledChecksMock()
  })
  sched.runScheduledChecksMock()
  eq(inner, 0, '7-1｜检查进行中再次调用不重入')
  // 单项失败不静默吞掉：记录在 getScheduledCheckErrorsMock，正常数据下应为空
  const normalErrors = JSON.stringify(sched.getScheduledCheckErrorsMock())
  eq(normalErrors, '[]', '7-1｜真实检查项无报错')
  sched.registerScheduledCheck(function g1FailingCheck() {
    throw new Error('g1 探针故意失败')
  })
  const ran = sched.runScheduledChecksMock()
  const errors = sched.getScheduledCheckErrorsMock()
  eq(errors.length, 1, '7-1｜失败检查被记录（不静默吞错）')
  eq(errors[0]?.check, 'g1FailingCheck', '7-1｜记录失败检查名')
  ok(ran >= 5, '7-1｜单项失败不阻断其余检查')
}
// ==================== 3.5.8.7-4 未中标线索按人员档案编号认人 ====================
async function probeLossClueOwner() {
  const org: any = await import('@/mock/organization')
  const { mockClues } = await import('@/mock/clue')
  const { previewClueRegionOwner } = await import('@/mock/clueAssign')
  const subs = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  const pending = (id: number) =>
    [...subs].reverse().find((a: any) => a.biddingId === id && a.status === '审批中')
  const all = () =>
    call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 1000 } }).list as any[]
  const candidates = all().filter(
    (b: any) => b.approvalStatus === '审批通过' && !b.bidResult && !b.voided && !pending(b.id)
  )
  ok(candidates.length >= 2, '7-4｜找到两个可登记结果的项目')
  if (candidates.length < 2) return
  const ruleBefore = call('GET', '/admin/crm/bidding/loss-clue-rule')
  const ruleOn = { enabled: true, assignByMarketOwner: true }
  call('PUT', '/admin/crm/bidding/loss-clue-rule', { data: ruleOn })
  // 造一位与赵六(5)同名的人员：「赵六」不再唯一，按姓名不能认人
  const dupUser = { name: '赵六', username: `g1-dup-${Date.now()}`, departmentId: 22, status: 1 }
  const dup = org.addUserMock(dupUser)
  const today = daysFromNow(0)
  /** 设置市场负责人姓名后登记未中标并审批通过，返回生成的线索 */
  const lose = (b: any, marketOwner: string) => {
    call('PUT', '/admin/crm/bidding/update', { data: { id: b.id, marketOwner } })
    const attach = [{ name: 'g1.pdf', size: 1 }]
    const resultData = { result: 2, projectEndTime: today, openSummaryAttachments: attach }
    call('POST', `/admin/crm/bidding/result/register/${b.id}`, { data: resultData })
    const apply = pending(b.id)
    if (!apply) return null
    const preview = previewClueRegionOwner(call('GET', `/admin/crm/bidding/detail/${b.id}`).region)
    const handle = { sourceType: 'biddingResultSubmit', sourceId: apply.id, action: 'approve' }
    call('POST', '/admin/crm/approval-center/handle', {
      data: { ...handle, comment: 'g1', operatorId: 1 }
    })
    const clue = mockClues.find((c: any) => c.sourceType === 4 && c.sourceRefId === b.id)
    return clue ? { clue, preview } : null
  }
  try {
    // 首位重名跳过，取下一位姓名唯一的人员（李四 id=3）
    const first = lose(candidates[0], '赵六、李四')
    ok(!!first, '7-4｜重名+唯一 生成了未中标线索')
    eq(first?.clue.ownerId, 3, '7-4｜首位重名跳过，按唯一姓名回填编号分配给李四')
    // 只有重名人员：不猜人，按线索分配规则处理（不会派给任一同名人员）
    const second = lose(candidates[1], '赵六')
    ok(!!second, '7-4｜仅重名 生成了未中标线索')
    if (second) {
      ok(second.clue.ownerId !== dup.id, '7-4｜仅重名时不派给新建同名人员')
      const byRule = second.preview?.ownerId ?? null
      eq(second.clue.ownerId ?? null, byRule, '7-4｜仅重名时按线索分配规则分配')
    }
  } finally {
    call('PUT', '/admin/crm/bidding/loss-clue-rule', {
      data: { enabled: ruleBefore.enabled, assignByMarketOwner: ruleBefore.assignByMarketOwner }
    })
  }
}

async function main() {
  reg = await boot()
  await probeCrawler()
  await probeRegionMapping()
  probeRuleRemark()
  await probeScheduledChecks()
  await probeLossClueOwner()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed} 失败：${failures.length}`)
  if (asserted < 40) out(`[空跑警告] 断言数 ${asserted} < 40，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 40 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
