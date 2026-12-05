/**
 * 字段池一致性守卫
 *
 * 「字段配置」弹窗的候选字段 = 本列表已配列 + 同实体其它编排位置补来的候选列
 * （src/config/fieldPool.ts 登记池，DynamicTable 运行时合成）。以下校验任一失败
 * 退出码 1 阻断构建：
 *   1. 池内位置真实存在      —— 位置写错/被删 → 候选列静默少一批，页面无报错
 *   2. 同实体同字段标签一致  —— 同字段在详情叫「客户单位」列表叫「客户名称」→ 勾选清单出现两种叫法
 *   3. 补列位置的宿主有入口  —— 登记进 lists 却没「字段配置」按钮 → 候选列凭空多出且关不掉
 *   4. 带入口的列表位置已登记 —— 新增列表页漏登记 → 该页勾不出同实体其它字段
 *   5. 位置不跨池重复登记    —— 一个位置只能属于一个实体
 *   6. aliases/excludeCodes 非僵尸 —— 字段改名后清单静默失效，排除/映射不再生效
 *   7. 字典定义位置在目录内    —— loc() 查不到位置只返回空名称，字段在数据字典页无法定位/编排
 *   8. 编排记录位置在目录内    —— 编排记录硬编码位置，业务页面照样取到列，但该位置在字典页编不出来
 *   9. 编排记录名称与目录一致  —— 编排记录自带的位置名会直接渲染，与目录漂移则同一位置两处显示不同名
 *  10. 编排 dictCode 是实体数据键 —— 拼错字段名/接口改名后编排僵尸化，页面取值恒 undefined 显 '-'
 *  11. 页面渲染的字段都已编排   —— 新增业务字段忘了进字典，则该字段在数据字典页不可见、不可配
 *  12. 编排记录 id 全局唯一     —— CRUD 按 id 定位，重复则改 A 位置实际改了 B 位置（静默串位）
 *  13. 字段定义 id 不新增重复   —— 同上；存量重复已成事实，故以基线清单兜住、只阻断新增
 *
 * 用法：npx tsx scripts/check-field-consistency.ts
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  FIELD_POOLS,
  allPositionsOf,
  coveredKeysOf,
  type FieldPoolMeta
} from '../src/config/fieldPool'
import { mockFieldPlacements } from '../src/mock/dict/fieldPlacements'
import { PLACEMENT_CATALOG } from '../src/mock/dict/placementCatalog'
import { dataKeyOf, resolvePlacementDefinition } from '../src/mock/dict/resolveDefinition'
import { mockDictDefinitions } from '../src/mock/dictionary'

// 与 scripts/check-audit-entries.ts 一致：从项目根运行，走 process.cwd()
const ROOT = resolve(process.cwd())
const VIEWS_DIR = join(ROOT, 'src/views')

/** 递归收集指定扩展名的文件路径 */
function collectFiles(dir: string, exts: string[]): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      out.push(...collectFiles(full, exts))
    } else if (exts.some((e) => name.endsWith(e))) {
      out.push(full)
    }
  }
  return out
}

const errors: string[] = []
const posKey = (p: { menu: string; subPage: string; subModule: string }) =>
  `${p.menu}/${p.subPage}/${p.subModule}`

// ==================== 数据准备 ====================

/** 目录树里真实存在的叶子位置 → nodeKind */
const catalogPositions = new Map<string, string>()
/** 同一批遍历里记下目录侧的权威三段名称，供校验 9 比对编排记录自带的名称 */
const catalogNames = new Map<
  string,
  { menuName: string; subPageName: string; subModuleName: string }
>()
for (const menu of PLACEMENT_CATALOG) {
  for (const sp of menu.children || []) {
    for (const sm of sp.children || []) {
      const key = `${menu.value}/${sp.value}/${sm.value}`
      catalogPositions.set(key, sm.nodeKind || 'form')
      catalogNames.set(key, {
        menuName: menu.label,
        subPageName: sp.label,
        subModuleName: sm.label
      })
    }
  }
}

/** 字段/列绑定按位置聚合（跳过 group/columns/tabs 布局容器） */
const bindingsByPos = new Map<string, typeof mockFieldPlacements>()
for (const b of mockFieldPlacements) {
  // nodeType 缺省视为字段，与 fieldGroups.ts 的关联口径一致
  if (b.nodeType && b.nodeType !== 'field' && b.nodeType !== 'column') continue
  const k = posKey(b)
  if (!bindingsByPos.has(k)) bindingsByPos.set(k, [])
  bindingsByPos.get(k)!.push(b)
}

/**
 * 界面里「挂了字段配置按钮的列表位置」：文件内出现 ColumnSettings，且逐个匹配
 * 连续的 menu/sub-page/sub-module 三元组（同一标签内必连续，故按组匹配而非各自
 * 独立取首个——招投标费用页有两个列表位置，分别取会串位）。
 * 再与目录树 nodeKind='list' 求交，剔除同页混入的 form 位置（如无合同报备审批的申请表单）。
 * 仅 1 处 DynamicTable 用变量绑定 sub-module（合同起拟交付信息，form 位置），提取不到不影响。
 */
const TRIPLE_RE = /\bmenu="([a-z_]+)"\s+sub-page="([a-z_]+)"\s+sub-module="([a-z_]+)"/g
const hostsByPos = new Map<string, string[]>()
for (const file of collectFiles(VIEWS_DIR, ['.vue'])) {
  const src = readFileSync(file, 'utf8')
  if (!src.includes('ColumnSettings')) continue
  const rel = file.replace(ROOT + '\\', '').replace(/\\/g, '/')
  for (const m of src.matchAll(TRIPLE_RE)) {
    const k = `${m[1]}/${m[2]}/${m[3]}`
    if (catalogPositions.get(k) !== 'list') continue
    if (!hostsByPos.has(k)) hostsByPos.set(k, [])
    hostsByPos.get(k)!.push(rel)
  }
}

// ==================== 校验 1：池内位置真实存在 ====================
for (const pool of FIELD_POOLS) {
  for (const key of allPositionsOf(pool)) {
    if (!catalogPositions.has(key)) {
      errors.push(
        `[位置不存在] 「${pool.label}」池登记的位置「${key}」在 placementCatalog 中查不到\n` +
          `      位置被改名/删除则同步改 src/config/fieldPool.ts；拼写有误则改正`
      )
    } else if (!bindingsByPos.has(key)) {
      errors.push(
        `[位置无字段] 「${pool.label}」池登记的位置「${key}」没有任何字段/列绑定\n` +
          `      该位置对候选池零贡献，确认位置是否写错，或从 fieldPool.ts 移除`
      )
    }
  }
}

// ==================== 校验 5：位置不跨池重复登记 ====================
const ownerOfPos = new Map<string, string>()
for (const pool of FIELD_POOLS) {
  for (const key of allPositionsOf(pool)) {
    const prev = ownerOfPos.get(key)
    if (prev && prev !== pool.label) {
      errors.push(
        `[位置跨池重复] 位置「${key}」同时登记在「${prev}」与「${pool.label}」两个池\n` +
          `      一个位置只能属于一个实体，否则候选列会混入另一实体的字段`
      )
    }
    ownerOfPos.set(key, pool.label)
  }
}

// ==================== 校验 2：同实体同 dictCode 标签一致 ====================
// 标签取运行时实际显示的叫法：绑定 columnLabel/title > 本位置字段定义 dictName > 同页面同编码定义 dictName
// （详情绑定 title 为空、运行时退 dictName，必须补上，否则列表列头与详情标签永远不会被比较）。
// aliases 的 id 侧（如详情 customerId）与 name 侧（列表 customerName）是同一字段，按 name 侧编码合并比较。
const defLabelOf = (code: string, menu: string, subPage: string, subModule: string) => {
  const sameSub = mockDictDefinitions.filter(
    (d) => d.dictCode === code && d.menu === menu && d.subPage === subPage
  )
  return (sameSub.find((d) => d.subModule === subModule) || sameSub[0])?.dictName || ''
}
for (const pool of FIELD_POOLS) {
  const labelsByCode = new Map<string, Map<string, string[]>>()
  const aliases = pool.aliases || {}
  for (const key of allPositionsOf(pool)) {
    for (const b of bindingsByPos.get(key) || []) {
      const label =
        b.columnLabel || b.title || defLabelOf(b.dictCode, b.menu, b.subPage, b.subModule)
      if (!label) continue
      const code = aliases[b.dictCode] || b.dictCode
      if (!labelsByCode.has(code)) labelsByCode.set(code, new Map())
      const m = labelsByCode.get(code)!
      if (!m.has(label)) m.set(label, [])
      m.get(label)!.push(key)
    }
  }
  for (const [code, m] of labelsByCode) {
    if (m.size <= 1) continue
    const detail = [...m.entries()]
      .map(([label, keys]) => `      - 「${label}」@ ${keys.join(', ')}`)
      .join('\n')
    errors.push(
      `[标签不一致] 「${pool.label}」的字段「${code}」有 ${m.size} 种叫法：\n${detail}\n` +
        `      同一字段在同实体各处须同名，否则「字段配置」勾选清单出现两种叫法`
    )
  }
}

// ==================== 校验 3：补列位置的宿主必须有「字段配置」入口 ====================
for (const pool of FIELD_POOLS) {
  for (const key of pool.lists) {
    if (!hostsByPos.has(key)) {
      errors.push(
        `[补列位置无入口] 「${pool.label}」池的 lists 含「${key}」，但没有页面在该位置挂「字段配置」按钮\n` +
          `      候选列会凭空多出且用户关不掉；宿主确无入口则改登记到 guardOnlyLists`
      )
    }
  }
}

// ==================== 校验 4：带入口的列表位置须登记进某个池 ====================
// 有「字段配置」按钮却不属于任何池 → 该页的候选字段永远只等于自己已配的列，
// 用户勾不出同实体其它字段（这正是本机制要解决的原始问题）。
// 例外：该位置所属实体在池中根本没有 detail 位置（如爬虫配置/角色/菜单等只有编辑
// 表单、无只读详情的实体），登记也无字段可补，故只对已建池实体的同菜单位置报错。
const pooledMenus = new Set(FIELD_POOLS.map((p) => p.detail.split('/')[0]))
for (const [key, hosts] of hostsByPos) {
  if (ownerOfPos.has(key)) continue
  if (!pooledMenus.has(key.split('/')[0])) continue
  errors.push(
    `[列表位置未登记] 位置「${key}」挂了「字段配置」按钮但未登记进任何字段池：\n` +
      hosts.map((h) => `      - ${h}`).join('\n') +
      `\n      属已有实体则加进对应池的 lists；确为独立实体则新建池或加进豁免`
  )
}

// ==================== 校验 6：aliases / excludeCodes 非僵尸配置 ====================
function codesOfPool(pool: FieldPoolMeta): Set<string> {
  const set = new Set<string>(pool.detailExtra)
  for (const key of allPositionsOf(pool)) {
    for (const b of bindingsByPos.get(key) || []) {
      set.add(b.dictCode)
      // aliases 的键与值是记录属性名：一码一名拆分后编码带实体前缀，属性名改由数据键承载
      set.add(dataKeyOf(resolvePlacementDefinition(b, mockDictDefinitions), b))
    }
  }
  return set
}
for (const pool of FIELD_POOLS) {
  const codes = codesOfPool(pool)
  for (const [idCode, nameCode] of Object.entries(pool.aliases || {})) {
    if (!codes.has(idCode)) {
      errors.push(
        `[僵尸别名] 「${pool.label}」池的 aliases 登记了「${idCode}」，但池内任何位置都没有该字段\n` +
          `      字段被改名/删除则同步改 fieldPool.ts，否则该 id 字段会重新被补成裸 id 列`
      )
    }
    if (!codes.has(nameCode)) {
      errors.push(
        `[别名指向缺失] 「${pool.label}」池的 aliases 把「${idCode}」映射到「${nameCode}」，但池内没有「${nameCode}」\n` +
          `      映射目标须是池内真实存在的列表列，否则该语义在列表里完全缺失`
      )
    }
  }
  for (const code of pool.excludeCodes || []) {
    if (!codes.has(code)) {
      errors.push(
        `[僵尸排除项] 「${pool.label}」池的 excludeCodes 含「${code}」，但池内任何位置都没有该字段\n` +
          `      字段已删则从 fieldPool.ts 移除该排除项`
      )
    }
  }
}

// ==================== 校验 7：字典定义的所属位置在目录内 ====================
// loc() 查不到位置时静默返回空名称（menuName/subPageName/subModuleName = ''），
// 字段照样入库、tsc 也不报错，但数据字典页的位置树无法生成该叶子 → 字段只能靠上级
// 节点勾出来，「去编排」也跳不过去。
// 白名单当前为空：原 notify_channel 已随「无合法位置可指」的定论整条删除，
// 与其挂在白名单里长期占位，不如不留这条无处安放的字段。
const POSITION_EXEMPT = new Set<string>([])
for (const def of mockDictDefinitions as {
  dictCode: string
  dictName: string
  menu: string
  subPage: string
  subModule: string
}[]) {
  const key = `${def.menu}/${def.subPage}/${def.subModule}`
  if (catalogPositions.has(key)) continue
  if (POSITION_EXEMPT.has(def.dictCode)) continue
  errors.push(
    `[位置不在目录] 字典定义「${def.dictName}」(${def.dictCode}) 的所属位置「${key}」不在 PLACEMENT_CATALOG 中\n` +
      `      loc() 会静默返回空位置名，字段在数据字典页无法按位置定位、也无法编排；\n` +
      `      改指目录内真实位置，或补进 PLACEMENT_CATALOG，确无合法位置则登记进 POSITION_EXEMPT 并注明原因`
  )
}

// ==================== 校验 8/9：编排记录的位置与名称对齐目录 ====================
// 编排记录（fieldPlacements.ts）为保持零依赖，把位置六字段硬编码成常量而不调 loc()，
// 因此目录改名不会传导过来。而这三个名称有真实渲染点（字段概览面板、位置绑定弹窗的
// 菜单/子页面/子模块三列、位置绑定的操作日志摘要），漂移后同一位置在字典页两处显示不同名。
// 位置本身写错则更隐蔽：业务页面按三段编码取列照样能取到，只是该位置在字典页编不出来。
// 去重键取「位置 + 名称三元组」而非只取位置：目前 95 个位置常量都是整体展开进每条
// 绑定记录，同一位置的名称必然相同，只按位置去重也够；但那是靠"顶层常量+展开"这个
// 写法约定撑着的，一旦有人给某条记录内联临时 location 对象，按位置去重就会放过后面
// 的记录。把名称并进键里，这个前提就不需要成立了。
const PLACEMENT_POS_SEEN = new Set<string>()
for (const p of mockFieldPlacements as {
  menu: string
  subPage: string
  subModule: string
  menuName?: string
  subPageName?: string
  subModuleName?: string
}[]) {
  const key = posKey(p)
  // 同一位置有大量绑定记录，重复的位置+名称组合只报一次，否则一处漂移刷屏几十条
  const dedupKey = `${key}##${p.menuName ?? ''}/${p.subPageName ?? ''}/${p.subModuleName ?? ''}`
  if (PLACEMENT_POS_SEEN.has(dedupKey)) continue
  PLACEMENT_POS_SEEN.add(dedupKey)

  const auth = catalogNames.get(key)
  if (!auth) {
    errors.push(
      `[编排位置不在目录] 编排记录的位置「${key}」不在 PLACEMENT_CATALOG 中\n` +
        `      业务页面按三段编码取列不受影响，但该位置在数据字典页的位置树上无叶子节点，\n` +
        `      既编排不了也定位不到；补进 PLACEMENT_CATALOG，或把编排记录改指目录内真实位置`
    )
    continue
  }
  const drifts: string[] = []
  if (p.menuName !== undefined && p.menuName !== auth.menuName)
    drifts.push(`menuName 编排「${p.menuName}」≠ 目录「${auth.menuName}」`)
  if (p.subPageName !== undefined && p.subPageName !== auth.subPageName)
    drifts.push(`subPageName 编排「${p.subPageName}」≠ 目录「${auth.subPageName}」`)
  if (p.subModuleName !== undefined && p.subModuleName !== auth.subModuleName)
    drifts.push(`subModuleName 编排「${p.subModuleName}」≠ 目录「${auth.subModuleName}」`)
  if (drifts.length) {
    errors.push(
      `[编排名称漂移] 位置「${key}」的名称与目录不一致：${drifts.join('；')}\n` +
        `      这三个名称会直接渲染到字段概览面板/位置绑定弹窗/操作日志摘要；\n` +
        `      以 PLACEMENT_CATALOG 的 label 为准改 fieldPlacements.ts 里的位置常量`
    )
  }
}

// ==================== 校验 10/11 的数据准备 ====================
const API_DIR = join(ROOT, 'src/api')

/**
 * 抽某 interface 的一级属性名。只取缩进两格的属性行，故嵌套对象字面量的内层键不会误收。
 * 解析失败（接口改名/被删）返回空集，由调用处报错而非静默跳过——静默跳过会让这条校验
 * 在接口重命名后变成永远通过的僵尸校验。
 */
function ifaceKeys(file: string, name: string): Set<string> {
  const keys = new Set<string>()
  let src = ''
  try {
    src = readFileSync(join(API_DIR, file), 'utf8')
  } catch {
    return keys
  }
  const m = src.match(new RegExp(`export interface ${name}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`))
  if (!m) return keys
  for (const line of m[1].split('\n')) {
    const k = line.match(/^ {2}(\w+)\??\s*:/)
    if (k) keys.add(k[1])
  }
  return keys
}

/**
 * 某菜单下所有位置编排过的 dictCode 全集。
 *
 * 校验 11 的判定基准用菜单级全集而非池内位置的并集：字段池只登记「详情 + 参与候选补齐的
 * 列表」，而一个实体的字段完全可以编排在池外的合法兄弟位置——招投标的中标金额/我司排名
 * 就在 bidding/bidding_detail/result（开标复盘）而非池内的 basic_info。只看池内会把这些
 * 已编排字段误报成缺口。
 *
 * 用户诉求是「字段在数据字典页能看到能配」，只要落在该实体菜单下的任一位置即满足。
 */
const codesByMenu = new Map<string, Set<string>>()
for (const b of mockFieldPlacements) {
  // nodeType 缺省视为字段，与 fieldGroups.ts 的关联口径一致
  if (b.nodeType && b.nodeType !== 'field' && b.nodeType !== 'column') continue
  if (!codesByMenu.has(b.menu)) codesByMenu.set(b.menu, new Set())
  // 取数据键而非编排编码：一码多义拆分后，编码带实体前缀而记录属性名沿用旧名（dataKey）
  codesByMenu.get(b.menu)!.add(dataKeyOf(resolvePlacementDefinition(b, mockDictDefinitions), b))
}

// ==================== 校验 10：编排 dictCode 必须是实体的数据键 ====================
// 页面按 row[dictCode] / model[dictCode] 取值，dictCode 是裸 string 而非 keyof Entity，
// 且 mock 全挂 @ts-nocheck——拼错字段名或接口改名后，编排记录变僵尸，页面静默显 '-'，
// tsc 和 vite build 都不会报。复合字段（一个编排字段对应多个数据键）走 composites 声明。
for (const pool of FIELD_POOLS) {
  if (!pool.entity) continue
  const [file, iface] = pool.entity
  const keys = ifaceKeys(file, iface)
  if (!keys.size) {
    errors.push(
      `[实体接口解析失败] ${pool.label} 的 entity 指向 src/api/${file} 的 ${iface}，未解析到任何属性\n` +
        `      接口被改名/删除，或不再是 \`export interface\` 顶层声明；\n` +
        `      修正 fieldPool.ts 里该池的 entity，否则校验 10/11 对该实体永远空跑`
    )
    continue
  }
  // 两类豁免：
  //   composites 的 key —— 展示层派生/多键合成的编排字段，本身不是数据键（sourceRef / dateRange）
  //   aliases 的 id 侧 —— 该语义在数据层只有 name 键，id 侧仅表单下拉用（applicantDeptId）
  const composed = new Set([
    ...Object.keys(pool.composites || {}),
    ...Object.keys(pool.aliases || {})
  ])
  for (const pos of allPositionsOf(pool)) {
    for (const b of bindingsByPos.get(pos) || []) {
      if (!b.dictCode) continue
      // 页面按数据键取值：定义精确命中本位置时取其 dataKey，否则退回编排编码
      const code = dataKeyOf(resolvePlacementDefinition(b, mockDictDefinitions), b)
      if (!code || keys.has(code) || composed.has(code) || composed.has(b.dictCode)) continue
      errors.push(
        `[编排字段不在实体] ${pool.label} 位置「${pos}」编排了「${code}」，但 ${iface} 无此属性\n` +
          `      页面取 row.${code} / model.${code} 恒为 undefined，列表静默显 '-'、表单填了也存不进；\n` +
          `      若是拼错改 fieldPlacements.ts；若确是多键合成的复合字段，登记进该池的 composites`
      )
    }
  }
}

// ==================== 校验 11：页面渲染的字段必须已编排 ====================
// 用户诉求：「数据字典的页面位置里配的字段，要和实际业务页面的字段一模一样」。
// 判定基准取实体接口声明的属性——它是业务数据契约，页面能渲染的字段必在其中。
// 逐个属性在「该实体自己的渲染目录」里找属性访问式（row.x / detail.x / form.x 等），
// 命中即视为页面渲染了它；此时若编排侧无承载，用户在数据字典页就看不到也配不了这个字段。
//
// 为什么限定 viewDirs 而非全项目扫：商机和招投标都有 ownerId，全局扫会把招投标编辑
// 组件里的 ownerId 算成商机的渲染证据（我手工审计时就踩了这个坑，得出一批假阳性）。
//
// 判定偏保守：只报「接口声明了 + 页面访问了 + 编排无承载」三者同时成立的字段。
// 同目录内其它对象的同名属性（如部门的 .name）可能造成假阳性，但那类字段基本都已编排。
const viewFileCache = new Map<string, string>()
function srcOfViewDirs(dirs: string[]): string {
  const key = dirs.join('|')
  const cached = viewFileCache.get(key)
  if (cached !== undefined) return cached
  let merged = ''
  for (const d of dirs) {
    const abs = join(VIEWS_DIR, d)
    try {
      if (!statSync(abs).isDirectory()) continue
    } catch {
      continue
    }
    for (const f of collectFiles(abs, ['.vue', '.ts'])) merged += readFileSync(f, 'utf8') + '\n'
  }
  viewFileCache.set(key, merged)
  return merged
}

for (const pool of FIELD_POOLS) {
  if (!pool.entity || !pool.viewDirs?.length) continue
  const [file, iface] = pool.entity
  const keys = ifaceKeys(file, iface)
  if (!keys.size) continue // 解析失败已由校验 10 报过，不重复
  const src = srcOfViewDirs(pool.viewDirs)
  if (!src) {
    errors.push(
      `[渲染目录为空] ${pool.label} 的 viewDirs=[${pool.viewDirs.join(', ')}] 在 src/views 下无匹配文件\n` +
        `      目录被重命名/移动，该实体的校验 11 已空跑；修正 fieldPool.ts 里的 viewDirs`
    )
    continue
  }
  // 菜单取自池的详情位置（`menu/subPage/subModule` 的第一段）
  const menu = pool.detail.split('/')[0]
  const covered = coveredKeysOf(pool, codesByMenu.get(menu) || new Set())
  const exempt = pool.renderExempt || {}
  const missing: string[] = []
  for (const k of keys) {
    if (covered.has(k) || k in exempt) continue
    // 属性访问式：.key 后不能紧跟标识符字符（避免 .codeX 命中 code）
    if (!new RegExp(`\\.${k}(?![\\w$])`).test(src)) continue
    missing.push(k)
  }
  if (missing.length) {
    errors.push(
      `[页面字段未编排] ${pool.label} 有 ${missing.length} 个字段在页面渲染但编排里没有：\n` +
        `      ${missing.join(', ')}\n` +
        `      这些字段在数据字典页的位置树上看不到、配不了，用户改不动它们的标签/顺序/显隐；\n` +
        `      到 fieldPlacements.ts 给对应位置补绑定（字段定义在 src/mock/dict/fields/）；\n` +
        `      若确属纯技术字段（内部状态、仅供跳转的裸外键），登记进该池的 renderExempt 并写明原因`
    )
  }
}

// ==================== 校验 12/13：id 唯一性 ====================
// 两侧 CRUD 都靠 `findIndex((x) => x.id === id)` 定位记录（src/mock/dictionaryPlacement.ts、
// src/mock/dictionary.ts），数组内在前者先命中。id 重复 = 在字典页编辑/停用/删除某个字段位置时，
// 实际改到的是另一个毫不相干的位置，且 tsc / vite build 全查不出（mock 挂 @ts-nocheck）。
/** 收集重复 id → 归属描述，供报错定位 */
function findDupIds(rows: { id: number }[], describe: (r: never) => string) {
  const byId = new Map<number, string[]>()
  for (const r of rows) {
    if (!byId.has(r.id)) byId.set(r.id, [])
    byId.get(r.id)!.push(describe(r as never))
  }
  return [...byId.entries()].filter(([, owners]) => owners.length > 1)
}

const placeDups = findDupIds(
  mockFieldPlacements as { id: number }[],
  (p: { menu: string; subPage: string; subModule: string; dictCode?: string; title?: string }) =>
    `${p.menu}/${p.subPage}/${p.subModule} ${p.dictCode || p.title || '(容器)'}`
)
if (placeDups.length) {
  errors.push(
    `[编排 id 重复] fieldPlacements.ts 有 ${placeDups.length} 个 id 被多条记录复用：\n` +
      placeDups.map(([id, o]) => `      ${id} → ${o.join(' ｜ ')}`).join('\n') +
      `\n      编辑/停用/删除按 id 定位，会改到数组里在前的那条（跨模块互相污染）；\n` +
      `      给新记录换未占用 id（当前最大值 ${Math.max(...(mockFieldPlacements as { id: number }[]).map((p) => p.id))}）`
  )
}

// 字段定义 id 必须全局唯一：它是编辑/停用/删除的唯一定位依据
// （updateDictDefinition / updateDictDefinitionStatus / deleteDictDefinition 都只收 id）。
// 曾有 38 个 id 跨模块文件重复（各模块独立编号的历史产物），导致按 id 编辑会写到同 id 的第一条，
// 已全部重编为 1148-1187；此处不再保留容忍基线，任何重复直接阻断。
const defDups = findDupIds(
  mockDictDefinitions as { id: number }[],
  (d: { menu: string; subPage: string; subModule: string; dictCode: string }) =>
    `${d.menu}/${d.subPage}/${d.subModule} ${d.dictCode}`
)
if (defDups.length) {
  errors.push(
    `[字段定义 id 重复] src/mock/dict/fields/ 有 ${defDups.length} 个 id 被多条定义复用：\n` +
      defDups.map(([id, o]) => `      ${id} → ${o.join(' ｜ ')}`).join('\n') +
      `\n      各模块文件独立编号，很容易撞号；字段详情/编辑/停用/删除按 id 定位会串到别的模块；\n` +
      `      取未占用 id（当前最大值 ${Math.max(...(mockDictDefinitions as { id: number }[]).map((d) => d.id))}），不要沿用相邻模块的号段`
  )
}

// 同一位置内数据键 fieldKey 必须唯一：运行时 model / row / entity、插槽名、标签与格式化映射、
// 隐藏列都按数据键登记。两个字段落到同一数据键会互相覆盖取值，且 tsc 查不出（mock 挂 @ts-nocheck）。
// 数据键口径与 mock 接口一致：定义精确命中本位置才取其 dataKey，否则回退 dictCode。
for (const [pos, binds] of bindingsByPos) {
  const ownersByKey = new Map<string, string[]>()
  for (const b of binds) {
    if (!b.dictCode) continue
    const key = dataKeyOf(resolvePlacementDefinition(b, mockDictDefinitions), b)
    if (!ownersByKey.has(key)) ownersByKey.set(key, [])
    ownersByKey.get(key)!.push(`${b.dictCode}(id ${b.id})`)
  }
  const dups = [...ownersByKey.entries()].filter(([, o]) => o.length > 1)
  if (dups.length) {
    errors.push(
      `[数据键重复] 位置 ${pos} 有 ${dups.length} 个数据键被多个字段共用：\n` +
        dups.map(([k, o]) => `      ${k} → ${o.join(' ｜ ')}`).join('\n') +
        `\n      同一数据键会互相覆盖表单值与列取值；改编码时须显式填 dataKey 且位置内不得重复`
    )
  }
}

// ==================== 输出 ====================
if (errors.length) {
  // CLI 校验脚本走 stderr（项目禁用 console.log 调试输出，与 check-audit-entries.ts 一致）
  process.stderr.write('\n字段池一致性校验未通过：\n\n')
  errors.forEach((e) => process.stderr.write('  ' + e + '\n'))
  process.stderr.write(`\n共 ${errors.length} 项问题。请修正后重试。\n\n`)
  process.exit(1)
}

const listCount = FIELD_POOLS.reduce((n, p) => n + p.lists.length, 0)
process.stdout.write(
  `字段池一致性校验通过：${FIELD_POOLS.length} 个实体池，${listCount} 个列表位置参与候选补齐\n`
)
