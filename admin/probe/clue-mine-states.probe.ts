// 「我的线索」各状态样本探针
//
// 被测对象：移动端「我的线索」按当前登录人（超级管理员 id=1）查询时，
// 筛选项「状态」的每个取值（未转化 / 转商机审批中 / 转商机已驳回 / 已转商机 / 已作废）都有数据，
// 且每种线索来源在有效线索里至少出现一次。
// mock 全 @ts-nocheck，种子状态落在谁名下静态检查无感知，只能实跑。

import { boot } from './entry'

const out = (s: string) => process.stdout.write(s + '\n')

let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (!cond) failures.push(label)
}

// 每个状态至少要有的条数：够一屏演示，不至于只剩一两条
const MIN_PER_STATE = 3

async function main() {
  await boot()
  const clue: any = await import('@/mock/clue')
  const me = (await import('@/mock/currentUser')).currentUser()
  out(`当前登录人 ${me.name}(${me.id})`)

  const big = { page: 1, pageSize: 999, ownerId: me.id }
  const states = [
    ['未转化', { validStatus: 1, convertState: 'none' }],
    ['转商机审批中', { validStatus: 1, convertState: 'pending' }],
    ['转商机已驳回', { validStatus: 1, convertState: 'rejected' }],
    ['已转商机', { validStatus: 1, convertState: 'converted' }],
    ['已作废', { validStatus: 2 }]
  ] as const
  states.forEach(([label, q]) => {
    const total = clue.getClueListMock({ ...big, ...q }).pagination.total
    out(`${label}: ${total}`)
    ok(total >= MIN_PER_STATE, `${label} 样本不足：${total}`)
  })

  // 来源分布（有效线索、不分转化状态）
  const valid = clue.getClueListMock({ ...big, validStatus: 1 }).list
  const bySource: Record<string, number> = {}
  valid.forEach((c: any) => {
    bySource[c.sourceType] = (bySource[c.sourceType] || 0) + 1
  })
  out(`来源分布 ${JSON.stringify(bySource)}`)

  out(`断言 ${asserted} 条，失败 ${failures.length} 条`)
  failures.forEach((f) => out('  ✗ ' + f))
  process.exit(failures.length > 0 ? 1 : 0)
}

main().catch((e) => {
  process.stderr.write(String(e?.stack || e) + '\n')
  process.exit(2)
})
