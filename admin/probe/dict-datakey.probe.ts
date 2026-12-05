// 字典 dataKey 契约探针：所有带 dataKey 的字段定义，取数接口必须原样带出同一个 dataKey
//
// 为什么必须实跑：mock 全 @ts-nocheck，定义里写错 dataKey 或编排位置对不上，静态检查零感知；
// 回显探针只按「过半字段有值」判断，拆分字段取错键只会少算一个，所以这里逐个断言。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => process.stdout.write(s + '\n')

const reg: any = await boot()
const call = (url: string, params: any) => {
  const handler = reg.matchMock('GET', url)
  if (!handler) throw new Error(`端点未注册：GET ${url}`)
  return handler({ params, url })
}

// 收集全部带 dataKey 的字段定义（与审计脚本同口径：各文件导出数组里带 dictCode 的项）
// 经 vite 的 import.meta.glob 随探针一起打包（Node 直接 import 源码 .ts 会因无扩展名的相对导入解析失败）
// 不能 eager：静态 import 会抢在 boot() 前求值，制造假的循环依赖（见 entry.ts 约束 1）
const fieldModules = import.meta.glob('../src/mock/dict/fields/*.ts') as Record<
  string,
  () => Promise<any>
>
const withKey: any[] = []
for (const [p, load] of Object.entries(fieldModules)) {
  if (p.includes('.test.')) continue
  const f = p.split('/').pop()
  const mod = await load()
  for (const v of Object.values(mod)) {
    if (!Array.isArray(v)) continue
    for (const d of v) if (d && d.dictCode && d.dataKey) withKey.push({ ...d, file: f })
  }
}
out(`带 dataKey 的定义 ${withKey.length} 条`)
ok(withKey.length >= 10, `带 dataKey 的定义数 ${withKey.length} ≥ 10`)

let found = 0
const seen = new Set<string>()
for (const d of withKey) {
  const where = `${d.menu}/${d.subPage}/${d.subModule}`
  const res: any = call('/admin/sys/dict/placement/fields-by-location', {
    menu: d.menu,
    subPage: d.subPage,
    subModule: d.subModule
  })
  const items = (res?.list || []).filter((i: any) => i.dictCode === d.dictCode)
  const tag = `${d.dictCode}@${where}(定义${d.id})`
  if (!items.length) {
    // 定义存在但本位置没有编排：不算失败，单独记数，避免静默跳过
    out(`  未编排（仅有定义）：${tag}`)
    continue
  }
  found++
  seen.add(d.dictCode)
  for (const it of items) {
    ok(it.dataKey === d.dataKey, `${tag} 取数 dataKey=${it.dataKey} 期望=${d.dataKey}`)
    ok(it.dataKey !== it.dictCode, `${tag} dataKey 与编码必须不同（否则拆分无意义）`)
  }
}
out(`已编排并核对的定义 ${found}/${withKey.length}，涉及编码 ${seen.size} 个`)
ok(found >= Math.floor(withKey.length / 2), `核对覆盖 ${found} ≥ 一半`)

out(`断言执行数：${asserted}\n通过：${passed}\n失败：${failures.length}`)
if (asserted < 20) out(`[空跑警告] 实际断言数 ${asserted} < 20，本次结果不可采信`)
failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
process.exit(failures.length || asserted < 20 ? 1 : 0)
