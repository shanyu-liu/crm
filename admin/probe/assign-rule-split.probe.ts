// 线索分配规则探针（爬虫线索规则已并入线索分配规则、不再单独配置；商机分配规则已移除）
//
// mock 全 @ts-nocheck，tsc/eslint/build 对以下运行时关系零感知，只能实跑：
//   1) 线索规则：按地域分配，未命中进待分配，客户单位不参与分配
//   2) 商机不再按规则分配：普通商机归属当前登录人（请求里的创建人不采信）；作废商机不可手动/批量分配
//   3) 线索转商机沿用线索负责人，不归属转化操作人
//   4) 线索规则停用只影响线索；保存留操作日志（clueAssignRule）
//   5) 原爬虫线索规则读写接口已下线（审核有效的爬虫线索与其余线索共用线索规则）

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const CLUE_CFG = '/admin/crm/clue/assign-rule/config'
// 原爬虫线索规则接口：已下线，仅用于断言未注册
const CRAWLER_CFG = '/admin/crm/clue/crawler-assign/config'
const getCfg = (url: string) => call('GET', url) as any
const saveCfg = (url: string, patch: any) =>
  call('PUT', url, { data: { ...getCfg(url), ...patch } })
// 线索新增服务端必填客户单位（须审批通过），默认取客户选项里的第一个，启动后在 main 里赋值
let unitId = 0
let clueMod: any
// 地域分配规则只作用于系统生成线索（合同到期/投标未中标衍生）；手工录入线索一律归属创建人
const sysClue = (regionPath: string[], extra: any = {}) =>
  clueMod.addSystemClueMock(
    { regionPath, detail: '探针系统线索', customerId: unitId, ...extra },
    { source: '探针系统衍生', sourceType: 3 }
  ) as any
const addClue = (regionPath: string[], extra: any = {}) =>
  call('POST', '/admin/crm/clue/add', {
    // 线索详情服务端必填（疑点二-10），探针须带非空详情
    data: {
      customerName: '探针线索',
      customerId: unitId,
      regionPath,
      detail: '探针线索详情',
      ...extra
    }
  }) as any
// 新增接口服务端校验必填（疑点三-6），样本须带齐表单必填项
const OPP_REQUIRED = {
  name: '探针商机',
  customerId: 999999,
  contactName: '探针联系人',
  contactPhone: '13800000000',
  budget: 10,
  businessTypes: [1],
  businessRegion: '北京市/北京市',
  source: 4,
  leadLevel: 'A',
  leadObtainDate: '2026-01-01'
}
// 新增商机按「客户单位 + 联系人」判重、命中即拒：每条样本用不同联系人，避免互相判重
let oppSeq = 0
const addOpp = (data: any) =>
  call('POST', '/admin/crm/opportunity/add', {
    data: { ...OPP_REQUIRED, contactName: `探针联系人${++oppSeq}`, ...data }
  }) as any
/** 断言抛错；给了 expect 时还要求报错内容匹配，避免端点未注册、TypeError 等无关错误让断言空转 */
function throws(fn: () => unknown, label: string, expect?: RegExp) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜未抛错`)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    if (expect && !expect.test(message)) failures.push(`${label}｜报错内容不符：${message}`)
    else passed++
  }
}
const logs = (entityType: string) =>
  call('GET', '/admin/sys/audit-log/list', { params: { entityType, entityId: 1 } }) as any[]

/** 取一个客户经理不是超级管理员的客户，避免与「降级归属创建人(id=1)」混淆 */
function probeClueByRegion() {
  // 手工录入线索不走地域规则：负责人 = 当前登录人（超级管理员 id=1）
  const manual = addClue(['江苏省', '南京市'])
  eq(manual.ownerId, 1, '手工线索｜归属创建人（当前登录人）')
  eq(manual.assignStatus, 2, '手工线索｜已分配')
  const clue = sysClue(['江苏省', '南京市'])
  eq(clue.assignStatus, 2, '线索规则｜江苏线索已分配')
  ok([3, 4].includes(clue.ownerId), `线索规则｜负责人取线索地域配置人员(3/4) 实际=${clue.ownerId}`)
  // 客户单位不参与分配：线索都带客户单位，地域未命中仍进待分配
  const miss = sysClue(['甘肃省'])
  eq(miss.assignStatus, 1, '线索规则｜未命中地域进待分配（客户单位不参与分配）')
}

/** 商机分配规则已移除：普通商机始终归属当前登录人（超级管理员 id=1），请求里的创建人不采信（疑点三-10） */
function probeOppOwnerOnCreate() {
  const o = addOpp({ creatorId: 2, creatorName: '张伟' })
  eq(o.ownerId, 1, '商机归属｜归属当前登录人')
  eq(o.assignStatus, 2, '商机归属｜已分配')
  eq(o.creatorName, '超级管理员', '商机归属｜创建人不采信请求参数')
  // 带服务地点也不再按地域分配，仍归属当前登录人
  const located = addOpp({ supportFields: { serviceLocations: [['北京市']] } })
  eq(located.ownerId, 1, '商机归属｜服务地点不参与分配')
  // 已作废商机不可手动分配，批量分配跳过不计
  const voided = (
    call('GET', '/admin/crm/opportunity/void-list', {
      params: { page: 1, pageSize: 1 }
    }) as any
  ).list?.[0]
  ok(!!voided, '分配校验｜存在作废商机样本')
  if (voided) {
    throws(
      () =>
        call('POST', '/admin/crm/opportunity-assign/manual', {
          data: { id: voided.id, ownerId: 8 }
        }),
      '分配校验｜作废商机手动分配被拒',
      /已作废/
    )
    const done = call('POST', '/admin/crm/opportunity-assign/batch', {
      data: { ids: [voided.id], ownerId: 8 }
    }) as any
    eq(done?.count, 0, '分配校验｜批量分配不分配作废商机')
    ok(
      (done?.failures || []).some((f: any) => /已作废/.test(f.reason)),
      `分配校验｜批量分配逐条报出作废原因 实际=${JSON.stringify(done?.failures)}`
    )
  }
}

function probeConvertKeepsOwner() {
  // 转商机须沿用线索负责人，不归属转化操作人（当前登录人 id=1）
  const clue = sysClue(['江苏省'])
  ok(
    clue.ownerId != null && clue.ownerId !== 1,
    `转商机｜样本线索负责人≠转化操作人 实际=${clue.ownerId}`
  )
  // 转商机走审批：提交只生成申请单，超级管理员（节点审批人）通过后才生成商机
  call('POST', `/admin/crm/clue/convert/${clue.id}`, { data: {} })
  const flow = (
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'clue', entityId: clue.id }
    }) as any[]
  ).find((f: any) => f.status === '审批中')
  ok(!!flow, '转商机｜提交后有审批中的申请单')
  call('POST', '/admin/sys/approval-flow/handle', {
    data: { id: flow?.id, result: '通过', comment: '探针通过', operatorId: 1 }
  })
  const converted = call('GET', `/admin/crm/clue/detail/${clue.id}`) as any
  eq(converted.converted, true, '转商机｜审批通过后已转化')
  const opp = call(
    'GET',
    `/admin/crm/opportunity/detail/${converted.convertedOpportunityId}`
  ) as any
  eq(opp.ownerId, clue.ownerId, '转商机｜商机负责人沿用线索负责人')
  eq(opp.assignStatus, 2, '转商机｜商机已分配')
  // 补选的客户单位按档案校验：不存在的客户拒绝，且失败时线索客户单位不变、不留在途申请
  const bare = addClue(['江苏省'])
  throws(
    () => call('POST', `/admin/crm/clue/convert/${bare.id}`, { data: { customerId: 999999 } }),
    '转商机｜补选不存在的客户单位被拒',
    /所属客户不存在或未审批通过/
  )
  const bareAfter = call('GET', `/admin/crm/clue/detail/${bare.id}`) as any
  eq(bareAfter.customerId, unitId, '转商机｜失败后线索客户单位不变')
  eq(bareAfter.convertApprovalStatus ?? null, null, '转商机｜失败后不留在途申请')
}

/** 推荐负责人只读预览：连续推荐不推进轮流，自动分配仍按原轮次取人 */
function probeRecommendPreview() {
  const clue = sysClue(['江苏省'])
  const r1 = call('GET', `/admin/crm/clue/recommend-owner/${clue.id}`) as any
  const r2 = call('GET', `/admin/crm/clue/recommend-owner/${clue.id}`) as any
  eq(r1?.ownerId, r2?.ownerId, '推荐负责人｜连续推荐结果不变（不推进轮次）')
  eq(sysClue(['江苏省']).ownerId, r1?.ownerId, '推荐负责人｜自动分配取到推荐的那一位')
}

function probeClueToggleAndAudit() {
  const before = logs('clueAssignRule').length
  ok(before >= 1, '线索规则｜有初始配置基线日志')
  // 种子北京组原有已停用的周八(7)：停用规则、改说明不受阻；把周八新加到别的地域组被拒
  const seedRows = getCfg(CLUE_CFG).regionAssignments
  ok(
    seedRows.some((r: any) => r.userIds.includes(7)),
    '线索规则｜种子里有原有停用人员（周八）'
  )
  // 先定格成字符串：getCfg 已深拷贝，这里再存 JSON，原地修改也能被比出来
  const seedJson = JSON.stringify(seedRows)
  throws(
    () =>
      saveCfg(CLUE_CFG, {
        regionAssignments: [...seedRows, { regionPaths: [['甘肃省']], userIds: [7] }]
      }),
    '线索规则｜停用人员新加入别的地域组被拒',
    /甘肃省.*周八.*已停用/
  )
  // 路径覆盖放行：扩大原组地域把停用人员带到新地域被拒（堵「先扩大、再去掉原地域」的两步搬人）
  const beijing = seedRows.find((r: any) => r.userIds.includes(7))
  throws(
    () =>
      saveCfg(CLUE_CFG, {
        regionAssignments: seedRows.map((r: any) =>
          r === beijing ? { ...r, regionPaths: [...r.regionPaths, ['甘肃省']] } : r
        )
      }),
    '线索规则｜扩大原组地域带停用人员到新地域被拒',
    /周八.*已停用/
  )
  // 新加入的不存在人员被拒
  throws(
    () =>
      saveCfg(CLUE_CFG, {
        regionAssignments: [...seedRows, { regionPaths: [['甘肃省']], userIds: [99999] }]
      }),
    '线索规则｜新加入的不存在人员被拒',
    /ID 99999.*不存在/
  )
  // 请求体结构校验：格式不对直接拒绝，不落库
  throws(
    () => saveCfg(CLUE_CFG, { regionAssignments: {} }),
    '线索规则｜地域配置不是列表被拒',
    /应为地域组列表/
  )
  throws(
    () => saveCfg(CLUE_CFG, { regionAssignments: [{ regionPaths: '北京市', userIds: [3] }] }),
    '线索规则｜地域路径格式错误被拒',
    /地域格式不正确/
  )
  throws(
    () => saveCfg(CLUE_CFG, { regionAssignments: [{ regionPaths: [['北京市']] }] }),
    '线索规则｜缺少人员字段被拒',
    /人员格式不正确/
  )
  throws(
    () => saveCfg(CLUE_CFG, { regionAssignments: [{ regionPaths: [['北京市']], userIds: ['x'] }] }),
    '线索规则｜人员 ID 类型错误被拒',
    /人员格式不正确/
  )
  // 与前端同口径：空组、重复人员、不存在的地域、组间重叠一律拒绝
  throws(
    () => saveCfg(CLUE_CFG, { regionAssignments: [{ regionPaths: [], userIds: [] }] }),
    '线索规则｜空地域组被拒',
    /缺少地域或人员/
  )
  throws(
    () =>
      saveCfg(CLUE_CFG, { regionAssignments: [{ regionPaths: [['甘肃省']], userIds: [3, 3] }] }),
    '线索规则｜组内重复人员被拒',
    /人员不可重复/
  )
  throws(
    () =>
      saveCfg(CLUE_CFG, {
        regionAssignments: [{ regionPaths: [['江苏省', '甘肃省']], userIds: [3] }]
      }),
    '线索规则｜不存在的地域路径被拒',
    /不存在/
  )
  throws(
    () =>
      saveCfg(CLUE_CFG, {
        regionAssignments: [
          { regionPaths: [['江苏省']], userIds: [3] },
          { regionPaths: [['江苏省', '南京市']], userIds: [4] }
        ]
      }),
    '线索规则｜组间地域重叠被拒',
    /重复或重叠/
  )
  throws(
    () => saveCfg(CLUE_CFG, { enabled: 'false' }),
    '线索规则｜启用状态不是布尔值被拒',
    /布尔值/
  )
  eq(JSON.stringify(getCfg(CLUE_CFG).regionAssignments), seedJson, '线索规则｜被拒的保存不改动配置')
  // 放行用例：原样保存含原有停用人员（周八）的整份配置，不被拒
  ok(
    (() => {
      try {
        saveCfg(CLUE_CFG, { regionAssignments: JSON.parse(seedJson) })
        return true
      } catch {
        return false
      }
    })(),
    '线索规则｜原样保存含原有停用人员的配置放行'
  )
  saveCfg(CLUE_CFG, { enabled: false })
  ok(logs('clueAssignRule').length > before, '线索规则｜保存留操作日志')
  eq(sysClue(['江苏省']).assignStatus, 1, '线索规则停用｜线索进待分配')
  // 3.5.8.2-2：停用不等于「全部进公海」——手工录入仍归当前登录人，按市场人员分配的仍给市场负责人
  eq(addClue(['江苏省']).ownerId, 1, '线索规则停用｜手工线索仍归当前登录人')
  const byMarket = clueMod.addSystemClueMock(
    { regionPath: ['江苏省'], detail: '探针系统线索', customerId: unitId },
    { source: '探针系统衍生', sourceType: 3, preferOwnerId: 3, preferOwnerLabel: '市场人员' }
  ) as any
  eq(byMarket.ownerId, 3, '线索规则停用｜按市场人员分配的线索仍给市场负责人')
  const opp = addOpp({ supportFields: { serviceLocations: [['北京市']] } })
  eq(opp.assignStatus, 2, '线索规则停用｜不影响商机')
  saveCfg(CLUE_CFG, { enabled: true })
  eq(sysClue(['江苏省']).assignStatus, 2, '线索规则恢复｜线索已分配')
}

/** 爬虫线索规则已并入线索分配规则：旧的独立读写接口不再注册 */
function probeCrawlerMerged() {
  ok(!reg.matchMock('GET', CRAWLER_CFG), '爬虫规则｜旧读取接口已下线')
  ok(!reg.matchMock('PUT', CRAWLER_CFG), '爬虫规则｜旧保存接口已下线')
}

/** 3.5.8.2-1 / 3.5.8.2-2：适用范围提示与停用确认文案贴合实际分配行为 */
function probeRuleTipText() {
  const readSrc = (rel: string) => readFileSync(path.resolve(process.cwd(), 'src', rel), 'utf8')
  const page = readSrc('views/system-config/assign-rule/index.vue')
  const card = readSrc('views/system-config/assign-rule/components/RegionAssignRuleCard.vue')
  ok(!page.includes('适用于手工录入、批量导入'), '提示文案｜适用范围不再含手工录入、批量导入')
  ok(
    page.includes('手工录入、批量导入的线索直接归当前登录人，不按本规则分配'),
    '提示文案｜适用范围说明手工录入、批量导入归当前登录人'
  )
  ok(!card.includes('停用后新线索将全部进入公海池'), '提示文案｜停用确认不再写全部进公海')
  ok(
    card.includes('开启按市场人员分配的线索仍分给市场人员') &&
      card.includes('手工录入、批量导入的线索仍归当前登录人'),
    '提示文案｜停用确认说明市场人员与当前登录人例外'
  )
}

/** 「新增」基线快照须为可读文本（放最后跑：前面各组已改过配置） */
function probeBaselineReadable() {
  const base = logs('clueAssignRule').find((l: any) => l.action === 'create')
  const map: Record<string, string> = {}
  for (const c of base?.changes || []) map[c.label] = c.after
  // 字段标签与字典字段 2608、REGION_RULE_FIELD_LABELS 同为「地域人员配置」
  const text = map['地域人员配置'] || ''
  ok(text.includes('→') && !text.includes('{'), `clueAssignRule基线｜地域人员配置可读：${text}`)
}

async function main() {
  reg = await boot()
  const { getCustomerOptionsMock } = await import('@/mock/customer')
  unitId = getCustomerOptionsMock()[0]?.id
  clueMod = await import('@/mock/clue')
  ok(!!unitId, '样本｜存在审批通过的客户单位')
  probeClueByRegion()
  probeOppOwnerOnCreate()
  probeConvertKeepsOwner()
  probeRecommendPreview()
  probeClueToggleAndAudit()
  probeCrawlerMerged()
  probeRuleTipText()
  probeBaselineReadable()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  // 阈值 = 当前实际断言数：商机规则两组删除 38 → 37；路径覆盖放行与请求体校验 +4 → 41；
  // 爬虫规则并入线索规则：删独立读写 4 条与爬虫基线 2 条、加旧接口下线 2 条 → 37；
  // 停用例外 2 条与提示文案 4 条 → 43
  if (asserted < 43) out(`  ✗ 断言数 ${asserted} 低于阈值 43，探针疑似空跑`)
  process.exit(failures.length || asserted < 43 ? 1 : 0)
}
main()
