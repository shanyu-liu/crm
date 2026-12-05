/**
 * 字段编排一致性审计：比对各模块「详情位置字段集」与「列表位置字段集」。
 * 输出每个模块：详情有而列表列缺失的字段、列表列有而详情缺失的字段。
 * 用于定位「字段配置弹窗可选项 ≠ 详情字段」的系统性缺口。
 */
import { mockFieldPlacements } from '../src/mock/dict/fieldPlacements'
import { PLACEMENT_CATALOG } from '../src/mock/dict/placementCatalog'
import { FIELD_POOLS, allPositionsOf } from '../src/config/fieldPool'

import { biddingFields } from '../src/mock/dict/fields/bidding'
import { clueFields } from '../src/mock/dict/fields/clue'
import { contractFields } from '../src/mock/dict/fields/contract'
import { contractFlowFields } from '../src/mock/dict/fields/contractFlow'
import { creditFields } from '../src/mock/dict/fields/credit'
import { customerFields } from '../src/mock/dict/fields/customer'
import { deliveryFields } from '../src/mock/dict/fields/delivery'
import { feeFields } from '../src/mock/dict/fields/fee'
import { materialFields } from '../src/mock/dict/fields/material'
import { opportunityFields } from '../src/mock/dict/fields/opportunity'
import { opportunityBiddingFields } from '../src/mock/dict/fields/opportunityBidding'
import { organizationFields } from '../src/mock/dict/fields/organization'
import { permissionFields } from '../src/mock/dict/fields/permission'
import { systemConfigFields } from '../src/mock/dict/fields/systemConfig'
import { visitFields } from '../src/mock/dict/fields/visit'

const ALL_FIELDS = [
  ...biddingFields,
  ...clueFields,
  ...contractFields,
  ...contractFlowFields,
  ...creditFields,
  ...customerFields,
  ...deliveryFields,
  ...feeFields,
  ...materialFields,
  ...opportunityFields,
  ...opportunityBiddingFields,
  ...organizationFields,
  ...permissionFields,
  ...systemConfigFields,
  ...visitFields
]

const posKey = (p: any) => `${p.menu}/${p.subPage}/${p.subModule}`

/** 字段定义按「位置+dictCode」索引，取其 dictName 作为字段中文名 */
const fieldNameByPos = new Map<string, string>()
for (const f of ALL_FIELDS) {
  fieldNameByPos.set(`${posKey(f)}::${f.dictCode}`, f.dictName)
}

/** 位置 → nodeKind（list / form），来自目录树 */
const kindByPos = new Map<string, string>()
for (const menu of PLACEMENT_CATALOG) {
  for (const sp of menu.children || []) {
    for (const sm of sp.children || []) {
      kindByPos.set(`${menu.value}/${sp.value}/${sm.value}`, sm.nodeKind || 'form')
    }
  }
}

/** 绑定按位置聚合 */
const bindingsByPos = new Map<string, any[]>()
for (const b of mockFieldPlacements) {
  if (b.nodeType !== 'field' && b.nodeType !== 'column') continue
  const k = posKey(b)
  if (!bindingsByPos.has(k)) bindingsByPos.set(k, [])
  bindingsByPos.get(k)!.push(b)
}

/** 取某个绑定的最终展示中文名 */
function labelOf(k: string, b: any) {
  return b.columnLabel || b.title || fieldNameByPos.get(`${k}::${b.dictCode}`) || ''
}

// ==================== 检查1：同实体内同 dictCode 的中文名漂移 ====================
// 按实体（FIELD_POOLS）而非按菜单聚合：同菜单下 code 本就分属项目/材料/费用等
// 不同实体，按菜单比会大量伪命中。同一实体的同一字段才要求同名。
const byEntityCode = new Map<string, Map<string, Set<string>>>()
for (const pool of FIELD_POOLS) {
  const codeMap = new Map<string, Set<string>>()
  for (const k of allPositionsOf(pool)) {
    for (const b of bindingsByPos.get(k) || []) {
      const label = labelOf(k, b)
      if (!label) continue
      if (!codeMap.has(b.dictCode)) codeMap.set(b.dictCode, new Set())
      codeMap.get(b.dictCode)!.add(`${label}  @${k}`)
    }
  }
  byEntityCode.set(pool.label, codeMap)
}

// 排查脚本的输出走 process.stdout.write（项目禁用 console 调试输出，与 scripts/ 下其他脚本一致）
const out = (s: string) => process.stdout.write(s + '\n')

out('\n========== 检查1：同实体内同 dictCode 的中文名漂移 ==========')
let driftCount = 0
for (const menu of [...byEntityCode.keys()]) {
  const codeMap = byEntityCode.get(menu)!
  for (const code of [...codeMap.keys()].sort()) {
    const entries = [...codeMap.get(code)!]
    const names = new Set(entries.map((e) => e.split('  @')[0]))
    if (names.size <= 1) continue
    driftCount++
    out(`\n[${menu}] ${code}  →  ${names.size} 种叫法`)
    for (const e of entries.sort()) out(`    ${e}`)
  }
}
out(`\n漂移字段合计：${driftCount}`)

// id 分配空间：新增字段定义/位置绑定时从 max+1 起编，避免与既有 id 撞车
const maxFieldId = Math.max(...ALL_FIELDS.map((f: any) => Number(f.id) || 0))
const maxBindingId = Math.max(...mockFieldPlacements.map((b: any) => Number(b.id) || 0))
out(`\n[id空间] 字段定义 max=${maxFieldId}  位置绑定 max=${maxBindingId}`)

// ==================== 检查2：实体级「详情字段集 vs 列表列字段集」 ====================
// 每个业务实体一个详情位置 + 一到多个列表位置。detailExtra 为 .vue 中 #append 硬编码
// 的系统字段（编排不可见），必须计入详情实际字段集才能反映用户看到的真实情况。
// 直接读 FIELD_POOLS，不另抄一份——本脚本是诊断视图，池清单以 src/config/fieldPool.ts 为唯一来源
const ENTITY_PAIRS = FIELD_POOLS.map((p) => ({
  name: p.label,
  detail: p.detail,
  detailExtra: p.detailExtra,
  // 含 guardOnlyLists：诊断要看全部列表位置的缺口，不只看参与补列的那些
  lists: [...new Set([...p.lists, ...(p.guardOnlyLists || [])])],
  aliases: p.aliases || {},
  excludeCodes: new Set(p.excludeCodes || [])
}))

out('\n\n========== 检查2：详情字段集 vs 列表列字段集 ==========')
for (const pair of ENTITY_PAIRS) {
  const dBindings = bindingsByPos.get(pair.detail) || []
  const detailCodes = new Map<string, string>()
  for (const b of dBindings) detailCodes.set(b.dictCode, labelOf(pair.detail, b))
  for (const c of pair.detailExtra) detailCodes.set(c, '(硬编码#append)')

  out(
    `\n【${pair.name}】详情 ${dBindings.length}编排 + ${pair.detailExtra.length}硬编码 = ${detailCodes.size} 字段`
  )
  for (const lk of pair.lists) {
    const lBindings = bindingsByPos.get(lk) || []
    const listCodes = new Map<string, string>()
    for (const b of lBindings) listCodes.set(b.dictCode, labelOf(lk, b))

    // 真缺口 = 列表无此 code、其 name 侧别名也不在列表、且未被显式排除
    const onlyDetail = [...detailCodes.keys()].filter((c) => {
      if (listCodes.has(c) || pair.excludeCodes.has(c)) return false
      const alias = pair.aliases[c]
      return !(alias && listCodes.has(alias))
    })
    const onlyList = [...listCodes.keys()].filter((c) => !detailCodes.has(c))
    const labelMismatch = [...listCodes.entries()].filter(
      ([c, l]) =>
        detailCodes.has(c) && detailCodes.get(c) !== '(硬编码#append)' && detailCodes.get(c) !== l
    )

    out(`  └ ${lk.split('/').slice(1).join('/')}  列${listCodes.size}项`)
    if (onlyDetail.length)
      out(`      详情有·列表无(${onlyDetail.length})：${onlyDetail.join(', ')}`)
    if (onlyList.length) out(`      列表有·详情无(${onlyList.length})：${onlyList.join(', ')}`)
    if (labelMismatch.length)
      out(
        `      标签不一致(${labelMismatch.length})：${labelMismatch
          .map(([c, l]) => `${c}[列:${l} vs 详:${detailCodes.get(c)}]`)
          .join(', ')}`
      )
  }
}
