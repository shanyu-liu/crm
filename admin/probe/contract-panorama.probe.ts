// 合同全景交付项目探针
//
// 被测对象：/admin/crm/contract/panorama/:id 返回的 deliveryProjects 与交付统计，
// 以及「合同全景/交付项目列」(delivery_column) 的列编排。
//
// 为什么必须实跑：contractPanorama.ts / fieldPlacements.ts 全 @ts-nocheck，
// 取错关联组、反查成快照、统计口径写错都不会被 vue-tsc / eslint 捕获。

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

/** 经注册表调用端点；未注册时直接失败而不是静默跳过 */
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const unwrap = (res: any) => (res && 'data' in res && 'code' in res ? res.data : res)
const panorama = (id: number) => unwrap(call('GET', `/admin/crm/contract/panorama/${id}`))

// ==================== 1. delivery_column 列编排 ====================

function probeColumns() {
  const res = unwrap(
    call('GET', '/admin/sys/dict/placement/fields-by-location', {
      params: { menu: 'contract', subPage: 'contract_panorama', subModule: 'delivery_column' }
    })
  )
  const cols = (res?.list || [])
    .filter((c: any) => c.nodeType === 'column' && c.status !== 0 && c.visible !== 0)
    .sort((a: any, b: any) => (a.orderNum || 0) - (b.orderNum || 0))
  eq(
    cols.map((c: any) => c.dictCode).join(','),
    // 字典一码一名：编码带实体前缀，记录属性名由 dataKey 指回（下方单独断言数据键）
    'deliveryProjectName,contractCode,businessUnitName,deliveryCategory,deliveryProjectAmount,managerName,serviceHeadcount,startDate,deliveryProjectStatus',
    'delivery_column 列顺序'
  )
  // 记录属性名未变：每列的数据键必须仍指向 deliveryProjects 行上的原属性
  eq(
    cols.map((c: any) => c.dataKey || c.dictCode).join(','),
    'name,contractCode,businessUnitName,deliveryCategory,amount,managerName,serviceHeadcount,startDate,status',
    'delivery_column 列数据键'
  )
  // 已删除的开票明细位置不得残留
  const invoice = unwrap(
    call('GET', '/admin/sys/dict/placement/fields-by-location', {
      params: { menu: 'contract', subPage: 'contract_panorama', subModule: 'invoice_column' }
    })
  )
  eq((invoice?.list || []).length, 0, '合同全景 invoice_column 位置已清空')
}

// ==================== 2. 每个关联组的交付项目与统计 ====================

let contracts: any[] = []
let seedProjects: any[] = []
let units: any[] = []
let isVoided: (s: string) => boolean
const cover = { groups: 0, multiProject: 0, voidedProject: 0, nonRunning: 0 }

function probeGroup(c: any) {
  const p = panorama(c.id)
  const groupIds = new Set((p.relatedContracts || []).map((r: any) => r.id))
  ok(groupIds.has(c.id), `合同${c.id} 关联组包含自身`)
  // 真相来自种子：组内合同挂的全部交付项目，不多不少
  const expected = seedProjects.filter((s) => groupIds.has(s.contractId))
  const got = p.deliveryProjects || []
  const gotIds = got.map((x: any) => x.id).join(',')
  eq(gotIds, expected.map((x) => x.id).join(','), `合同${c.id} 交付项目集合`)
  if (!expected.length) return
  cover.groups++
  if (expected.length > 1) cover.multiProject++

  got.forEach((x: any) => {
    const contract = contracts.find((k) => k.id === x.contractId)
    eq(x.contractCode, contract.code, `项目${x.id} contractCode 反查`)
    eq(x.contractName, contract.name, `项目${x.id} contractName 反查`)
    const unitName = units.find((u) => u.id === x.businessUnitId)?.name
    eq(x.businessUnitName, unitName, `项目${x.id} 经营单元名称`)
    eq(x.contractVoided, isVoided(contract.status), `项目${x.id} contractVoided`)
    if (x.contractVoided) cover.voidedProject++
    if (x.status !== '进行中') cover.nonRunning++
  })

  // 统计口径：作废合同下的项目不计入；在岗人数只算进行中
  const counted = got.filter((x: any) => !x.contractVoided)
  const s = p.stats
  eq(s.deliveryProjectCount, counted.length, `合同${c.id} 交付项目数`)
  const sum = (list: any[], key: string) => list.reduce((a: number, x: any) => a + x[key], 0)
  const statusSum = Object.values(s.deliveryStatusCount || {}).reduce(
    (a: number, b: any) => a + b,
    0
  )
  eq(statusSum, counted.length, `合同${c.id} 状态分布之和=项目数`)
  const running = counted.filter((x: any) => x.status === '进行中')
  eq(s.serviceHeadcount, sum(running, 'serviceHeadcount'), `合同${c.id} 在岗人数只算进行中`)
  eq(s.deliveryAmount, sum(counted, 'amount'), `合同${c.id} 项目金额合计`)
}

// ==================== 3. 非快照：改源再读 + 不写回种子 ====================

function probeLiveDerive() {
  const sample = seedProjects[0]
  const contract = contracts.find((k) => k.id === sample.contractId)
  const unit = units.find((u) => u.id === sample.businessUnitId)
  const oldName = contract.name
  const oldUnit = unit.name
  contract.name = `${oldName}__探针改名`
  unit.name = `${oldUnit}__探针改名`
  const row = panorama(contract.id).deliveryProjects.find((x: any) => x.id === sample.id)
  eq(row?.contractName, contract.name, '合同改名后交付项目合同名称跟随')
  eq(row?.businessUnitName, unit.name, '单元改名后交付项目单元名称跟随')
  contract.name = oldName
  unit.name = oldUnit
  ok(!('contractName' in sample) && !('businessUnitName' in sample), '派生字段未写回种子')
}

async function main() {
  reg = await boot()
  contracts = (await import('@/mock/contract')).mockContracts as any[]
  const seed: any = await import('@/mock/customerBusinessUnit.seed')
  seedProjects = seed.mockUnitDeliveryProjects
  units = seed.mockBusinessUnits
  isVoided = (await import('@/config/contractRules')).isVoidedStatus as any

  probeColumns()
  contracts.forEach(probeGroup)
  probeLiveDerive()

  out(`断言：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const { groups, multiProject, voidedProject, nonRunning } = cover
  out(
    `覆盖：有交付项目的合同=${groups} 多项目组=${multiProject} 作废合同下项目=${voidedProject} 非进行中=${nonRunning}`
  )
  // 防空跑：合同或交付种子为空时「失败=0」毫无意义
  const thin = asserted < 200 || !cover.groups || !cover.multiProject || !cover.nonRunning
  if (thin) out('[空跑警告] 断言数或样本覆盖不足，本次结果不可采信')
  if (failures.length) {
    out('失败明细：')
    failures.slice(0, 30).forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length || thin ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
