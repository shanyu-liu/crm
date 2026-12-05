// 表单 ↔ 详情 编排位置对比探针（只出报告，不判失败）
//
// 有些模块的录入表单与只读详情读的是两个不同编排位置（如 credit_basic vs credit_basic_detail），
// 字段集合/顺序/标签只能靠两份编排人工对齐。此探针把每对位置按 orderNum 展开后逐项比对，
// 列出：仅表单有 / 仅详情有 / 标签不同 / 相对顺序不同。

import { boot } from './entry'

const out = (s: string) => process.stdout.write(s + '\n')
type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry

// [模块说明, 表单位置, 详情位置]
const PAIRS: [string, string, string][] = [
  [
    '资信基本信息',
    'bidding/bidding_credit/credit_basic',
    'bidding/bidding_credit/credit_basic_detail'
  ],
  [
    '资信证照',
    'bidding/bidding_credit/credit_license',
    'bidding/bidding_credit/credit_license_detail'
  ],
  [
    '投标资料',
    'bidding/bidding_material/material_edit',
    'bidding/bidding_material/material_detail'
  ],
  ['线索', 'clue/clue_list/clue_basic', 'clue/clue_list/clue_detail']
]

function fields(loc: string) {
  const [menu, subPage, subModule] = loc.split('/')
  const handler = reg.matchMock('GET', '/admin/sys/dict/placement/fields-by-location')
  const res = handler({ params: { menu, subPage, subModule }, url: '' }) as any
  return ((res?.list ?? []) as any[])
    .filter(
      (f) => f.nodeType === 'field' && f.dictStatus !== 0 && f.status !== 0 && f.visible !== 0
    )
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((f) => ({ code: f.dictCode, label: f.title || f.dictName || f.dictCode }))
}

async function main() {
  reg = await boot()
  for (const [name, formLoc, detailLoc] of PAIRS) {
    const f = fields(formLoc)
    const d = fields(detailLoc)
    const fc = f.map((x) => x.code)
    const dc = d.map((x) => x.code)
    out(`\n== ${name}  表单 ${formLoc}(${f.length})  详情 ${detailLoc}(${d.length})`)
    if (!f.length || !d.length) out('  [位置为空，检查位置名]')
    const onlyForm = f.filter((x) => !dc.includes(x.code))
    const onlyDetail = d.filter((x) => !fc.includes(x.code))
    if (onlyForm.length) out(`  仅表单：${onlyForm.map((x) => `${x.code}(${x.label})`).join('、')}`)
    if (onlyDetail.length)
      out(`  仅详情：${onlyDetail.map((x) => `${x.code}(${x.label})`).join('、')}`)
    const labelDiff = f
      .map((x) => [x, d.find((y) => y.code === x.code)] as const)
      .filter(([x, y]) => y && y.label !== x.label)
    labelDiff.forEach(([x, y]) =>
      out(`  标签不同：${x.code} 表单「${x.label}」 详情「${y!.label}」`)
    )
    const commonF = fc.filter((c) => dc.includes(c))
    const commonD = dc.filter((c) => fc.includes(c))
    if (commonF.join() !== commonD.join()) {
      out(`  顺序不同：\n    表单 ${commonF.join(',')}\n    详情 ${commonD.join(',')}`)
    }
    if (
      !onlyForm.length &&
      !onlyDetail.length &&
      !labelDiff.length &&
      commonF.join() === commonD.join()
    )
      out('  OK')
  }
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
