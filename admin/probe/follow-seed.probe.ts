// 跟进记录补全种子探针（商机 + 线索）
//
// 校验 opportunity.ts / clue.ts 末尾补全的跟进种子：
//   1) 商机按阶段补 3/4/5 条；阶段被招投标对齐推进后（转招投标/已赢单）条数随之续齐
//   2) 时间线连贯：中间条的下次跟进时间即下一条的时间；末条在跟进中/谈判中预设下一次计划，
//      转招投标及结果态为空；跟进阶段不倒退

//   4) 线索按 id 奇偶补 2/3 条；人工新增 id 越过种子号段

import { boot } from './entry'

const out = (s: string) => process.stdout.write(s + '\n')
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (!cond) failures.push(label)
}

/** 补全种子节奏：上一条之后 6 天的 10:00（与 mock seedFollowTimeOf 同口径） */
function nextSeedSlot(createTime: string) {
  const at = new Date(Date.parse(createTime.replace(' ', 'T')) + 6 * 86400000)
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} 10:00:00`
}

/**
 * 按时间排序后校验下次跟进时间链，返回升序列表
 * @param presetLast 末条是否预设下一次计划（商机跟进中/谈判中仍在跟进，末条带下次跟进时间）
 */
function checkChain(list: any[], tag: string, presetLast = false) {
  const asc = [...list].sort((a, b) => (a.createTime < b.createTime ? -1 : 1))
  asc.forEach((f, i) => {
    const last = i === asc.length - 1
    const expect = !last ? asc[i + 1].createTime : presetLast ? nextSeedSlot(f.createTime) : null
    ok(
      f.nextFollowTime === expect,
      `${tag} 跟进 #${f.id} 下次跟进时间应为 ${expect}，实为 ${f.nextFollowTime}`
    )
  })
  return asc
}
/** 商机补全种子 */
function probeOpportunities(opp: any) {
  const oppIds = new Set<number>()
  let seededOpps = 0
  let total = 0
  for (let id = 1; id <= 200; id++) {
    let o: any
    try {
      o = opp.getOpportunityDetailMock(id)
    } catch {
      continue
    }
    if (!o) continue
    const own = opp.getFollowListMock(id).filter((f: any) => f.opportunityId === id)
    total += own.length
    own.forEach((f: any) => {
      ok(!oppIds.has(f.id), `商机跟进 id ${f.id} 重复`)
      oppIds.add(f.id)
    })
    // 线索转化首条跟进由种子转化补写，不属于补全种子
    const seeded = own.filter(
      (f: any) => f.id >= 100 && f.followType !== '状态调整' && f.followType !== '线索转化'
    )
    if (seeded.length === 0) continue
    seededOpps++
    const expectCount = o.preVoidStage ? null : o.stage === 2 ? 3 : o.stage === 3 ? 4 : 5
    if (expectCount != null)
      ok(
        seeded.length === expectCount,
        `商机 #${id} 阶段 ${o.stage} 应补 ${expectCount} 条，实为 ${seeded.length}`
      )
    // 与 mock buildSeedFollow 同口径：跟进中/谈判中（阶段 ≤3）末条预设下一次计划，转招投标及结果态为空
    const presetLast = Number(o.preVoidStage ?? o.stage) <= 3
    const asc = checkChain(seeded, `商机 #${id}`, presetLast)
    const ownerExempt = !!o.preVoidStage
    asc.forEach((f: any, i: number) => {
      if (i > 0) ok(f.stage >= asc[i - 1].stage, `商机 #${id} 跟进阶段倒退`)
      ok(f.operator === o.ownerName || ownerExempt, `商机 #${id} 跟进操作人非负责人`)
    })
    if (expectCount != null && !o.preVoidStage) {
      ok(asc[asc.length - 1].stage === o.stage, `商机 #${id} 末条跟进应记在当前阶段 ${o.stage}`)
    }
  }
  ok(seededOpps >= 20, `补全种子商机数过少（${seededOpps}），探针可能空跑`)
  return { seededOpps, total }
}

/** 线索补全种子 */
function probeClues(clue: any) {
  const all = clue.mockClueFollows
  ok(new Set(all.map((f: any) => f.id)).size === all.length, '线索跟进 id 不唯一')
  const byClue = new Map<number, any[]>()
  all
    .filter((f: any) => f.id >= 50)
    .forEach((f: any) => {
      if (!byClue.has(f.clueId)) byClue.set(f.clueId, [])
      byClue.get(f.clueId)!.push(f)
    })
  byClue.forEach((list, cid) => {
    ok(list.length === 2 + (cid % 2), `线索 #${cid} 应补 ${2 + (cid % 2)} 条，实为 ${list.length}`)
    checkChain(list, `线索 #${cid}`)
  })
  ok(byClue.size >= 10, `补全种子线索数过少（${byClue.size}），探针可能空跑`)
  const maxId = Math.max(...all.map((f: any) => f.id))
  const added = clue.addClueFollowMock({
    clueId: 5,
    followType: '电话',
    content: '探针新增跟进记录内容足够长'
  })
  ok(added.id > maxId, `人工新增线索跟进 id ${added.id} 未越过种子最大 id ${maxId}`)
  return { clues: byClue.size, total: all.length - 1 }
}

async function main() {
  await boot()
  const opp: any = await import('@/mock/opportunity')
  const clue: any = await import('@/mock/clue')
  const o = probeOpportunities(opp)
  const c = probeClues(clue)
  out(
    `商机：补全 ${o.seededOpps} 个、跟进共 ${o.total} 条；线索：补全 ${c.clues} 条线索、跟进共 ${c.total} 条`
  )
  failures.slice(0, 20).forEach((f) => out('FAIL ' + f))
  out(`断言 ${asserted}，失败 ${failures.length}`)
  process.exit(failures.length ? 1 : 0)
}

main().catch((e) => {
  out('ERROR ' + (e?.stack || e))
  process.exit(1)
})
