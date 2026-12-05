// 合同到期线索按市场人员分配探针
//
// mock 全 @ts-nocheck，分配归属只能实跑：
//   1) 市场人员在职：线索分配给市场人员本人
//   2) 市场人员离职（账号禁用）：分配给所在部门负责人
//   3) 部门负责人也离职：继续上溯到上一级部门负责人
//   4) 本人就是部门负责人：跳过自己，取上一级部门负责人
//   5) 整条链无在职人员 / 合同无市场人员：退回地域规则（与原口径一致）

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

// 组织种子：市场部(22,负责人赵六 id5) → 北京分公司(2,负责人李四 id3) → 总公司(1,负责人张三不在档案)
const ZHENG_XY = 19
const ZHAO_LIU = 5
const LI_SI = 3

async function main() {
  await boot()
  const contractMod: any = await import('@/mock/contract')
  const clueMod: any = await import('@/mock/clue')
  const org: any = await import('@/mock/organization')
  const { mockContracts, generateClueFromContractMock } = contractMod
  const { mockClues } = clueMod
  const expiryRule: any = await import('@/mock/contractExpiryClue')
  // 规则默认「按线索分配规则分配」；本探针验证按市场负责人分配，须显式打开开关，结束时还原
  const ruleBefore = expiryRule.getExpiryClueRuleMock().assignByMarketOwner
  expiryRule.saveExpiryClueRuleMock({ assignByMarketOwner: true })

  // 取一份已生效、可走转换引擎的合同作模板，每个用例复制出独立合同避免幂等标记互相干扰
  const template = mockContracts.find((c: any) => {
    if (c.clueGenerated) return false
    try {
      const copy = { ...c, id: 990000 }
      mockContracts.push(copy)
      generateClueFromContractMock(copy.id)
      return true
    } catch {
      return false
    } finally {
      const i = mockContracts.findIndex((x: any) => x.id === 990000)
      if (i >= 0) mockContracts.splice(i, 1)
    }
  })
  if (!template) throw new Error('找不到可生成到期线索的合同模板')

  let seq = 990001
  /** 以指定市场人员生成一条到期线索，返回线索 */
  const gen = (marketUserId: number | null) => {
    const id = seq++
    mockContracts.push({ ...template, id, marketUserId, clueGenerated: false })
    const { clueId } = generateClueFromContractMock(id)
    return mockClues.find((c: any) => c.id === clueId)
  }
  const setStatus = (id: number, s: number) => org.updateUserStatusMock(id, s)

  // 地域规则基线：无市场人员时的归属，用于断言「退回地域规则」
  const regionClue = gen(null)
  const regionOwner = regionClue.ownerId
  // 基线不能恰好落在上溯链上的人，否则「退回地域规则」与「转上级」无法区分
  if ([ZHENG_XY, ZHAO_LIU, LI_SI].includes(regionOwner)) {
    failures.push(`地域基线负责人 ${regionOwner} 与上溯链重合，用例无区分度`)
  }

  eq(gen(ZHENG_XY).ownerId, ZHENG_XY, '1 在职市场人员归本人')

  setStatus(ZHENG_XY, 0)
  eq(gen(ZHENG_XY).ownerId, ZHAO_LIU, '2 离职转部门负责人赵六')

  setStatus(ZHAO_LIU, 0)
  eq(gen(ZHENG_XY).ownerId, LI_SI, '3 负责人也离职转北京分公司负责人李四')
  // 4 赵六本人是市场部负责人：跳过自己取李四
  eq(gen(ZHAO_LIU).ownerId, LI_SI, '4 本人是负责人跳过自己')

  setStatus(LI_SI, 0)
  eq(gen(ZHENG_XY).ownerId, regionOwner, '5a 整条链无在职人员退回地域规则')
  eq(org.resolveActiveSuperiorMock(ZHENG_XY), null, '5b 上溯到顶层返回 null')
  eq(gen(null).ownerId, regionOwner, '5c 无市场人员走地域规则')

  setStatus(ZHENG_XY, 1)
  setStatus(ZHAO_LIU, 1)
  setStatus(LI_SI, 1)
  expiryRule.saveExpiryClueRuleMock({ assignByMarketOwner: ruleBefore })

  // 空跑守卫：断言数不足说明用例被提前跳过，结论不可采信
  if (asserted < 7) failures.push(`断言数 ${asserted} 低于 7，探针空跑`)
  failures.forEach((f) => out(`FAIL ${f}`))
  out(`expiry-clue-owner: ${passed}/${asserted} passed, ${failures.length} failed`)
  process.exit(failures.length ? 1 : 0)
}

main().catch((e) => {
  out(`CRASH ${e?.stack || e}`)
  process.exit(1)
})
