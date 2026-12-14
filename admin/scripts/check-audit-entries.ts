/**
 * 操作日志一致性守卫
 *
 * 多向校验，任一失败退出码 1，阻断构建：
 *   1. 埋点 ⊆ 注册表  —— mock 里出现但未登记的 entityType
 *   2. 注册表 ⊆ 埋点  —— 登记了但没有任何埋点的僵尸配置
 *   3. exposed 有入口 —— 标记暴露但界面无任何引用（日志在写、用户查不到）
 *   4. 入口处数与登记的 entryCount 吻合
 *   5. 界面引用的 entityType 必须已登记
 *   6. 豁免实体不该有界面入口
 *   7. 有入口的实体必须登记基线派生 —— 否则大部分记录点开抽屉是空的
 *   8. 登记基线的实体名必须在注册表内（拼错会静默不生效）
 *   9. derive 返回的 action 必须是合法操作类型（mock 全 @ts-nocheck，类型系统管不住）
 *  10. derive 静态链长 ≤ DERIVE_SLOTS-1（超出会导致基线 id 段串号）
 *  11. 实体组自身合法 —— 界面引用的组已登记、组成员已登记、组非空且无僵尸组
 *  12. 每个写接口都可达日志埋点（调用图，见 audit-route-coverage.ts）
 *
 * 实体组（AUDIT_ENTITY_GROUPS）入口会被展开计入各成员的入口处数，因此成员的
 * exposed / entryCount 校验对组入口同样生效 —— 组入口被删或成员被移出组都会被拦下。
 *
 * 用法：npx tsx scripts/check-audit-entries.ts
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AUDIT_ENTITIES, AUDIT_ENTITY_GROUPS } from '../src/config/auditEntities'
import { DERIVE_SLOTS } from '../src/mock/auditBaseline'
import { checkRouteCoverage } from './audit-route-coverage'

// 与 scripts/verify-mock-coverage.ts 一致：从项目根运行，走 process.cwd()
const ROOT = resolve(process.cwd())
const MOCK_DIR = join(ROOT, 'src/mock')
const UI_DIRS = [join(ROOT, 'src/views'), join(ROOT, 'src/components')]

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

/**
 * 把注释与字符串/模板/正则的「内容」替换成等长空格，只保留代码骨架与引号本身。
 * 长度与原文严格一致，因此在屏蔽版上算出的下标可以直接回原文取值。
 *
 * 必须做这一步：本脚本靠正则识别 `action:`、`derive:` 与括号配对，若直接跑在原文上，
 * 注释里的一个 ASCII 单引号（如「owner's」）会被当成字符串起点，之后所有花括号都被
 * 当字符串内容跳过 —— 括号配不上 → 整个实体从校验 9/10 里静默消失（漏检）；
 * 反过来注释或摘要文案里写了「action:」又会被当成非字面量 action → 构建无故失败（误报）。
 */
function maskNonCode(src: string): string {
  const out = src.split('')
  const blank = (from: number, to: number) => {
    for (let k = from; k < to && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '
  }
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      const end = src.indexOf('\n', i)
      blank(i, end === -1 ? src.length : end)
      i = end === -1 ? src.length : end
    } else if (ch === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2)
      blank(i, end === -1 ? src.length : end + 2)
      i = end === -1 ? src.length : end + 1
    } else if (ch === "'" || ch === '"' || ch === '`') {
      // 引号保留、内容清空：校验 9 仍需靠引号判断 action 值是不是字面量
      let j = i + 1
      for (; j < src.length; j++) {
        if (src[j] === '\\') j++
        else if (src[j] === ch) break
        else if (ch !== '`' && src[j] === '\n') break // 未闭合的引号不吃掉整个文件
      }
      blank(i + 1, j)
      i = j
    } else if (ch === '/' && isRegexStart(src, i)) {
      // 正则字面量里的括号/引号会把配对算错，同样清空内容
      let j = i + 1
      for (; j < src.length; j++) {
        if (src[j] === '\\') j++
        else if (src[j] === '[') {
          while (j < src.length && src[j] !== ']') j++
        } else if (src[j] === '/' || src[j] === '\n') break
      }
      blank(i + 1, j)
      i = j
    }
  }
  return out.join('')
}

/** 判断 src[i] 的 `/` 是正则起点而非除号：看前一个有效字符 */
function isRegexStart(src: string, i: number): boolean {
  let k = i - 1
  while (k >= 0 && /\s/.test(src[k])) k--
  if (k < 0) return true
  // 除号只会跟在值之后（标识符/数字/右括号），其余位置的 `/` 一律按正则处理
  return !/[\w$)\]]/.test(src[k])
}

/** mock 文件路径 + 源码，供 derive 静态分析定位报错文件；masked 为屏蔽注释与字面量内容后的等长副本 */
const MOCK_FILES = collectFiles(MOCK_DIR, ['.ts']).map((f) => {
  const src = readFileSync(f, 'utf8')
  return {
    file: f.replace(ROOT, '').replace(/\\/g, '/').replace(/^\//, ''),
    src,
    masked: maskNonCode(src)
  }
})

/** mock 源码全文，只读一次，供埋点提取与字面量兜底共用 */
const MOCK_SOURCES = MOCK_FILES.map((m) => m.src)

/** 从 mock 源码提取已登记基线派生（registerAuditBaseline）的 entityType 集合 */
function collectBaselined(): Set<string> {
  const found = new Set<string>()
  for (const src of MOCK_SOURCES) {
    for (const m of src.matchAll(/registerAuditBaseline\(\s*'([^']+)'/g)) found.add(m[1])
  }
  return found
}

/** 从 mock 源码提取实际埋点的 entityType 集合 */
function collectInstrumented(): Set<string> {
  const found = new Set<string>()
  // 覆盖三种写法：recordAudit({ entityType: 'x' })、recordUpdate('x', ...)、registerEntityFields('x', ...)
  const patterns = [
    /entityType:\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g,
    /recordUpdate\(\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g,
    /registerEntityFields\(\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g
  ]
  for (const src of MOCK_SOURCES) {
    for (const re of patterns) {
      for (const m of src.matchAll(re)) found.add(m[1])
    }
  }
  return found
}

/**
 * 字面量兜底：entityType 走常量映射表传参时（如 enterpriseCredit.ts 的
 * CREDIT_ENTITY.basic），上面三条正则匹配不到调用点，只要 mock 里出现过
 * 该字面量就认定已埋点，避免误报僵尸配置。
 */
function appearsInMock(entityType: string): boolean {
  return MOCK_SOURCES.some(
    (src) => src.includes(`'${entityType}'`) || src.includes(`"${entityType}"`)
  )
}

/**
 * 从界面源码提取被引用的实体组键（属性写法 + 函数调用写法）
 * @returns groupKey → 命中的文件路径列表
 */
function collectExposedGroups(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  const patterns = [
    /entity-group=["']([A-Za-z][A-Za-z0-9]*)["']/g,
    /openGroupHistory\(\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g
  ]
  for (const dir of UI_DIRS) {
    for (const file of collectFiles(dir, ['.vue', '.ts'])) {
      const src = readFileSync(file, 'utf8')
      for (const re of patterns) {
        for (const m of src.matchAll(re)) {
          const list = found.get(m[1])
          if (list) list.push(file)
          else found.set(m[1], [file])
        }
      }
    }
  }
  return found
}

/**
 * 从界面源码提取被引用的 entityType（属性写法 + 函数调用写法），
 * 并把实体组入口展开计入各成员 —— 组入口对成员而言就是一处入口，
 * 不展开的话成员会被校验 3 判成「无入口」。
 * @param groups 界面引用到的实体组
 * @returns entityType → 命中的文件路径列表（同一文件命中多次则重复计入，用于计数比对）
 */
function collectExposed(groups: Map<string, string[]>): Map<string, string[]> {
  const found = new Map<string, string[]>()
  const push = (type: string, file: string) => {
    const list = found.get(type)
    if (list) list.push(file)
    else found.set(type, [file])
  }
  const patterns = [
    /entity-type=["']([A-Za-z][A-Za-z0-9]*)["']/g,
    // 覆盖 openHistory / openAuditHistory 等 composable 调用（含解构重命名的别名）。
    // 排除 openGroupHistory：它的首参是组键而非 entityType，落进来会被判成未登记实体
    /open(?!GroupHistory)\w*History\(\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g,
    /historyType\.value\s*=\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g
  ]
  for (const dir of UI_DIRS) {
    for (const file of collectFiles(dir, ['.vue', '.ts'])) {
      const src = readFileSync(file, 'utf8')
      for (const re of patterns) {
        for (const m of src.matchAll(re)) push(m[1], file)
      }
    }
  }
  // 展开组入口：未登记的组不展开（由校验 11 报出），避免在此静默吞掉
  for (const [groupKey, hits] of groups) {
    for (const member of AUDIT_ENTITY_GROUPS[groupKey]?.members || []) {
      for (const file of hits) push(member, file)
    }
  }
  return found
}

const instrumented = collectInstrumented()
const exposedGroups = collectExposedGroups()
const exposedInUI = collectExposed(exposedGroups)
const baselined = collectBaselined()
const registered = Object.keys(AUDIT_ENTITIES)
const errors: string[] = []

// 校验 1：埋点了但没登记
for (const t of instrumented) {
  if (!AUDIT_ENTITIES[t]) {
    errors.push(`[未登记] mock 里有「${t}」的审计埋点，但 src/config/auditEntities.ts 没登记`)
  }
}

// 校验 2：登记了但没埋点
for (const t of registered) {
  if (!instrumented.has(t) && !appearsInMock(t)) {
    errors.push(`[僵尸配置] auditEntities.ts 登记了「${t}」，但 mock 里找不到对应埋点`)
  }
}

// 校验 3：标记暴露但界面无入口 / 标记豁免但缺原因
for (const t of registered) {
  const meta = AUDIT_ENTITIES[t]
  if (meta.exposed && !exposedInUI.has(t)) {
    errors.push(
      `[无入口] 「${meta.label}」(${t}) 标记 exposed:true，但 views/components 里找不到任何入口引用`
    )
  }
  if (!meta.exposed && !meta.exemptReason) {
    errors.push(`[缺豁免原因] 「${meta.label}」(${t}) 标记 exposed:false 必须填写 exemptReason`)
  }
}

// 校验 6：标记豁免的实体不该有界面入口（否则 exposed 标记与实际不符，豁免原因已失效）
for (const [t, hits] of exposedInUI) {
  const meta = AUDIT_ENTITIES[t]
  if (!meta || meta.exposed) continue
  const detail = [...new Set(hits)].map((f) => `      - ${f}`).join('\n')
  errors.push(
    `[豁免实体却有入口] 「${meta.label}」(${t}) 标记 exposed:false（豁免原因：${meta.exemptReason}），但界面已挂入口：\n${detail}\n` +
      `      确需暴露则把 exposed 改为 true 并删除 exemptReason；否则移除该入口`
  )
}

// 校验 5：界面引用的 entityType 必须已登记（拼错或漏登记会挂出点开无内容的死按钮）
for (const [t, hits] of exposedInUI) {
  if (!AUDIT_ENTITIES[t]) {
    const detail = [...new Set(hits)].map((f) => `      - ${f}`).join('\n')
    errors.push(
      `[入口引用未登记实体] 界面引用了「${t}」，但 src/config/auditEntities.ts 未登记：\n${detail}\n` +
        `      拼写有误则改正；确为新实体则先在 auditEntities.ts 登记并补埋点`
    )
  }
}

// 校验 4：入口处数与登记值吻合（多宿主实体被单侧删除时，校验 3 因另一侧仍有引用会漏检）
for (const t of registered) {
  const meta = AUDIT_ENTITIES[t]
  if (!meta.exposed) continue
  const hits = exposedInUI.get(t)
  if (!hits) continue // 完全无入口已由校验 3 报出，此处不重复报
  const expected = meta.entryCount ?? 1
  if (hits.length !== expected) {
    const detail = [...new Set(hits)].map((f) => `      - ${f}`).join('\n')
    errors.push(
      `[入口数不符] 「${meta.label}」(${t}) 登记 ${expected} 处入口，实际找到 ${hits.length} 处：\n${detail}\n` +
        `      入口被误删则补回；确为有意增删则同步修改 auditEntities.ts 的 entryCount`
    )
  }
}

// 校验 7：有界面入口的实体必须登记基线派生
// 只靠手写种子覆盖不了全量记录，未登记基线的实体会让大部分记录点开抽屉是空的
for (const t of registered) {
  const meta = AUDIT_ENTITIES[t]
  if (!meta.exposed) continue
  if (!baselined.has(t)) {
    errors.push(
      `[缺基线派生] 「${meta.label}」(${t}) 有界面入口但未登记 registerAuditBaseline，` +
        `未被手写种子覆盖的记录点开操作日志会是空的\n` +
        `      在对应 mock 模块末尾调用 registerAuditBaseline('${t}', {...})，见 src/mock/auditBaseline.ts`
    )
  }
}

// 校验 8：登记了基线但实体表里没有（拼错实体名会静默不生效）
for (const t of baselined) {
  if (!AUDIT_ENTITIES[t]) {
    errors.push(
      `[基线实体未登记] mock 里为「${t}」登记了基线派生，但 src/config/auditEntities.ts 未登记该实体`
    )
  }
}

/** 合法操作类型，与 src/mock/auditBaseline.ts 的 DerivedAuditAction['action'] 同集合 */
const VALID_ACTIONS = new Set(['create', 'update', 'delete', 'status', 'assign', 'action'])

/**
 * 从 openIdx（须指向 open 字符）起取平衡配对的片段，含首尾括号。
 * 跳过字符串与模板串内部的括号，避免摘要文案里的括号把配对算错。
 */
function extractBalanced(src: string, openIdx: number, open: string, close: string): string {
  let depth = 0
  let quote = ''
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === open) depth++
    else if (ch === close) {
      depth--
      if (depth === 0) return src.slice(openIdx, i + 1)
    }
  }
  return ''
}

/** derive 值表达式在片段内的起始下标（冒号之后），供换算文件内偏移 */
function extractDeriveExprStart(src: string, deriveIdx: number): number {
  return src.indexOf(':', deriveIdx) + 1
}

/** 取 derive 值表达式的源码文本：从 `derive:` 之后取到同级逗号/对象结尾 */
function extractDeriveExpr(src: string, deriveIdx: number): string {
  const start = extractDeriveExprStart(src, deriveIdx)
  let depth = 0
  let quote = ''
  for (let i = start; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') {
      // 降到负深度说明碰到了包裹 spec 对象的右花括号，表达式在此结束
      if (depth === 0) return src.slice(start, i)
      depth--
    } else if (ch === ',' && depth === 0) return src.slice(start, i)
  }
  return src.slice(start)
}

/** 一个待分析的 derive：实体、所在文件、用于分析的源码文本 */
interface DeriveUnit {
  entityType: string
  file: string
  /** 分析文本（原文）：委托给命名函数时是该函数体，否则是 derive 表达式本身，用于取 action 的值 */
  text: string
  /** 与 text 等长的屏蔽版（注释与字面量内容已清空），正则一律跑在它上面 */
  maskedText: string
  /** text 在所在文件中的起始下标，用于把命中位置换算成行号 */
  offset: number
  /** 所在文件的屏蔽版全文，配合 offset 换算行号 */
  maskedFileSrc: string
  /** 委托的函数名，用于报错定位；内联时为空 */
  helper: string
  /** 表达式仅为对某函数的单纯委托，但该函数在本文件找不到（分析不到内容） */
  unresolved: boolean
}

/** 把文件内下标换算成 1 起的行号 */
function lineOf(src: string, idx: number): number {
  return src.slice(0, idx).split('\n').length
}

/** 报错定位串：`文件:行号` + 可选的 helper 名 */
function whereOf(u: DeriveUnit, localIdx: number): string {
  const line = u.offset >= 0 ? `:${lineOf(u.maskedFileSrc, u.offset + localIdx)}` : ''
  return `${u.file}${line}${u.helper ? ` 的 ${u.helper}()` : ''}`
}

/**
 * 找函数体起始的 `{`：只认形参右括号后紧跟的那个（允许空白）。
 *
 * 刻意不去猜返回类型注解：`function f(r): Record<string, { a: number }> {` 里
 * 类型注解的花括号与函数体的花括号无法靠启发式可靠区分，猜错会把类型注解当函数体
 * → 数不出 action → 静默放过。定位不到就返回 -1，由调用方按「无法校验」报错。
 */
function findBodyStart(masked: string, parenClose: number): number {
  let i = parenClose + 1
  while (i < masked.length && /\s/.test(masked[i])) i++
  return masked[i] === '{' ? i : -1
}

/** 经解析路径认到的、带 derive 的站点数：与独立路径数出的 derive 出现次数比对 */
let deriveSiteCount = 0

/**
 * 收集全部 derive 并解析出可分析文本。
 * 全程在屏蔽版（masked）上做结构解析，取值时按同一下标回原文 src —— 两者等长。
 */
function collectDeriveUnits(): DeriveUnit[] {
  const units: DeriveUnit[] = []
  for (const { file, src, masked } of MOCK_FILES) {
    for (const m of masked.matchAll(/registerAuditBaseline\(\s*'/g)) {
      // 实体名在屏蔽版里已被清空，回原文按同一下标取
      const quoteIdx = m.index! + m[0].length - 1
      const closeIdx = src.indexOf("'", quoteIdx + 1)
      if (closeIdx === -1) continue
      const entityType = src.slice(quoteIdx + 1, closeIdx)
      const objStart = masked.indexOf('{', closeIdx)
      if (objStart === -1) continue
      const objMasked = extractBalanced(masked, objStart, '{', '}')
      if (!objMasked) {
        // 括号配不上说明屏蔽或配对出了问题：报错而不是当它「没有 derive」放过
        units.push({
          entityType,
          file,
          text: '',
          maskedText: '',
          offset: objStart,
          maskedFileSrc: masked,
          helper: '',
          unresolved: true
        })
        continue
      }
      // spec 对象里没有 derive 的实体不派生动作链（静态配置类），不参与本校验
      const dm = /(^|[\s,{])derive\s*:/.exec(objMasked)
      if (!dm) continue
      deriveSiteCount++
      const exprStart = extractDeriveExprStart(objMasked, dm.index + dm[1].length)
      const exprMasked = extractDeriveExpr(objMasked, dm.index + dm[1].length)
      const exprOffset = objStart + exprStart
      const base = { entityType, file, maskedFileSrc: masked }
      // 形如 `(b) => deriveBiddingHistory(b)`、`b => fn(b)`、裸引用 `deriveFoo` 的单纯委托：
      // 改分析被委托函数的函数体。放宽到多参数/带类型注解/async，漏掉的形状会落进
      // 「解析出 0 条动作」的自洽断言里报错，而不是静默按 0 条放过。
      const delegate =
        /^\s*(?:async\s+)?(?:\([^)]*\)|\w+)\s*=>\s*(\w+)\s*\(/.exec(exprMasked) ||
        /^\s*(\w+)\s*$/.exec(exprMasked)
      if (!delegate) {
        units.push({
          ...base,
          text: src.slice(exprOffset, exprOffset + exprMasked.length),
          maskedText: exprMasked,
          offset: exprOffset,
          helper: '',
          unresolved: false
        })
        continue
      }
      const helper = delegate[1]
      const fnRe = new RegExp(`function\\s+${helper}\\s*\\(`)
      const fnIdx = masked.search(fnRe)
      const parenOpen = fnIdx === -1 ? -1 : masked.indexOf('(', fnIdx)
      const params = parenOpen === -1 ? '' : extractBalanced(masked, parenOpen, '(', ')')
      const bodyStart = params ? findBodyStart(masked, parenOpen + params.length - 1) : -1
      const bodyMasked = bodyStart === -1 ? '' : extractBalanced(masked, bodyStart, '{', '}')
      if (!bodyMasked) {
        units.push({
          ...base,
          text: '',
          maskedText: '',
          offset: exprOffset,
          helper,
          unresolved: true
        })
        continue
      }
      units.push({
        ...base,
        text: src.slice(bodyStart, bodyStart + bodyMasked.length),
        maskedText: bodyMasked,
        offset: bodyStart,
        helper,
        unresolved: false
      })
    }
  }
  return units
}

const deriveUnits = collectDeriveUnits()

// 校验 9：derive 返回的 action 必须是合法操作类型
// mock 层全是 @ts-nocheck，DerivedAuditAction['action'] 的联合类型对它零约束，
// 写成 'statuss' 这类错值不会被 tsc 拦下，运行时落进日志后抽屉里显示的动作名就是空的
for (const u of deriveUnits) {
  if (u.unresolved) {
    errors.push(
      `[derive 无法校验] 「${u.entityType}」的 derive${u.helper ? ` 委托给了 ${u.helper}()，但` : ''}` +
        `在 ${u.file} 内定位不到可分析的函数体，其返回的 action 合法性无法静态核对\n` +
        `      把派生函数与 registerAuditBaseline 放在同一文件、去掉返回类型注解，或改成内联写法`
    )
    continue
  }
  // 屏蔽版里字面量内容已被清空，`action: '      '` 的引号仍在 —— 靠它判断是不是字面量，
  // 值本身按同一下标回原文 u.text 取
  let literalCount = 0
  for (const am of u.maskedText.matchAll(/action\s*:\s*(['"])\s*\1/g)) {
    literalCount++
    // 开引号与闭引号在片段内的下标，回原文同下标取中间的值
    const openQuote = am.index! + am[0].indexOf(am[1])
    const closeQuote = am.index! + am[0].length - 1
    const value = u.text.slice(openQuote + 1, closeQuote)
    if (!VALID_ACTIONS.has(value)) {
      errors.push(
        `[derive action 非法] 「${u.entityType}」的派生动作里出现 action: '${value}'，` +
          `合法值为 ${[...VALID_ACTIONS].join(' / ')}（${whereOf(u, am.index!)}）\n` +
          `      非法值会让操作日志抽屉里的动作名为空，且 mock 的 @ts-nocheck 拦不住它`
      )
    }
  }
  // 非字面量 action（变量/三元/模板串）静态核不了值，必须报出来而不是当它合法
  for (const am of u.maskedText.matchAll(/action\s*:\s*([^'"\s][^,\n}]*)/g)) {
    errors.push(
      `[derive action 非字面量] 「${u.entityType}」的派生动作里 action 写成了表达式` +
        ` \`${am[1].trim().slice(0, 40)}\`，静态无法核对取值合法性（${whereOf(u, am.index!)}）\n` +
        `      改成字面量（如 action: 'status'），让守卫能在构建期核住`
    )
  }
  // 自洽断言：解析到了文本却一条 action 都数不出，只有两种可能 —— derive 真的什么都不派生
  // （那就该删掉 derive），或者解析器失配（委托形状没覆盖到、函数体定位偏了）。
  // 两种都必须报出来：静默按「0 条动作」放过，校验 9 对该实体就等于不存在。
  if (literalCount === 0) {
    errors.push(
      `[derive 解析不出动作] 「${u.entityType}」登记了 derive，但静态分析在其中找不到任何` +
        ` action 字面量（${whereOf(u, 0)}）\n` +
        `      要么 derive 实际不派生动作（应删掉 derive），要么本脚本的委托形状/函数体定位失配（需修守卫）`
    )
  }
}

// 覆盖率断言：走「独立路径」在屏蔽版全文里数 derive 出现次数，与解析路径拿到的站点数比对。
// 必须独立数：解析路径内部的计数与单元数按构造必然相等，那样的断言是恒真的、抓不到东西。
// 这一条专抓「整个实体从校验里静默消失」—— 例如 spec 对象括号被算错导致 derive 找不到、
// registerAuditBaseline 匹配正则跟不上写法变化。只靠成功文案里的数字没人会盯。
const rawDeriveSites = MOCK_FILES.reduce(
  (n, m) => n + [...m.masked.matchAll(/(^|[\s,{])derive\s*:/g)].length,
  0
)
if (rawDeriveSites !== deriveSiteCount) {
  errors.push(
    `[derive 解析覆盖不全] 源码里出现 ${rawDeriveSites} 处 derive，` +
      `但经 registerAuditBaseline 解析只认到 ${deriveSiteCount} 处 —— 差额未被校验 9/10 覆盖\n` +
      `      本脚本的 registerAuditBaseline / derive 匹配正则需跟进 mock 侧写法变化；` +
      `若 derive 出现在 registerAuditBaseline 之外的地方，也会命中此项`
  )
}

// 校验 10：derive 的静态链长必须 ≤ DERIVE_SLOTS-1，否则基线 id 段串号
// 每条记录预留 DERIVE_SLOTS 个 id 槽（1 个「新增」+ 其余给派生动作），超出会让
// 相邻记录的日志 id 撞进同一段，两条记录的日志混进同一个抽屉。
// 局限：按 action 字面量个数计数，对 .map()/循环产出的动态链长会低估
//（那种情况由引擎在 buildBaselineLogs 里抛错兜底，见 auditBaseline.ts 的链长断言）。
const MAX_CHAIN = DERIVE_SLOTS - 1
for (const u of deriveUnits) {
  if (u.unresolved) continue
  const count = [...u.maskedText.matchAll(/action\s*:/g)].length
  if (count > MAX_CHAIN) {
    errors.push(
      `[derive 链过长] 「${u.entityType}」的派生动作静态计数 ${count} 条，超过上限 ${MAX_CHAIN}` +
        `（${whereOf(u, 0)}）\n` +
        `      每条记录只预留 ${DERIVE_SLOTS} 个基线 id 槽，超出会与相邻记录串号；` +
        `需精简派生链或调大 DERIVE_SLOTS`
    )
  }
}

// 校验 11：实体组自身合法性
// 组入口是「一个按钮查多条日志流」，配错的表现全是静默的空抽屉或漏流，
// 而非报错——组键拼错点开什么都没有，成员拼错则那一路日志无声缺席
const groupKeys = Object.keys(AUDIT_ENTITY_GROUPS)
for (const [groupKey, hits] of exposedGroups) {
  if (!AUDIT_ENTITY_GROUPS[groupKey]) {
    const detail = [...new Set(hits)].map((f) => `      - ${f}`).join('\n')
    errors.push(
      `[入口引用未登记实体组] 界面引用了实体组「${groupKey}」，但 AUDIT_ENTITY_GROUPS 未登记：\n${detail}\n` +
        `      拼写有误则改正；确为新组则先在 src/config/auditEntities.ts 登记`
    )
  }
}
for (const groupKey of groupKeys) {
  const group = AUDIT_ENTITY_GROUPS[groupKey]
  // 空组：点了没反应（useAuditHistory 的 openGroupHistory 直接 return）
  if (!group.members.length) {
    errors.push(
      `[空实体组] 实体组「${group.label}」(${groupKey}) 的 members 为空，入口点击不会有任何反应`
    )
  }
  // 成员未登记：抽屉标题取不到中文名，且该成员的埋点/基线均未过前面各项校验
  for (const member of group.members) {
    if (!AUDIT_ENTITIES[member]) {
      errors.push(
        `[实体组成员未登记] 实体组「${group.label}」(${groupKey}) 的成员「${member}」未在 AUDIT_ENTITIES 登记\n` +
          `      拼写有误则改正；确为新实体则先登记并补埋点`
      )
    }
  }
  // 成员重复：同一路日志会在抽屉里出现两遍
  const dup = group.members.filter((m, i) => group.members.indexOf(m) !== i)
  if (dup.length) {
    errors.push(
      `[实体组成员重复] 实体组「${group.label}」(${groupKey}) 的 members 里「${[...new Set(dup)].join('、')}」重复，` +
        `合流后同一条日志会展示多遍`
    )
  }
  // 僵尸组：登记了但界面没有任何入口引用
  if (!exposedGroups.has(groupKey)) {
    errors.push(
      `[僵尸实体组] AUDIT_ENTITY_GROUPS 登记了「${group.label}」(${groupKey})，但界面无任何入口引用\n` +
        `      不再使用则删除该组登记；应有入口则补 <AuditLogButton entity-group="${groupKey}" ... />`
    )
  }
}

// 校验 12：每个写接口都必须落日志（调用图可达性，实现与豁免表见 audit-route-coverage.ts）
const routeCoverage = checkRouteCoverage(
  // 排除测试文件：测试里的桩方法（如 classList.remove() {}）会与 mock 同名函数一起参与解析，造成误报
  MOCK_FILES.filter((m) => !m.file.endsWith('.test.ts')).map((m) => ({ path: m.file, src: m.src })),
  'src/mock/index.ts'
)
errors.push(...routeCoverage.errors)
// 防空跑：解析器失配会收不到路由，0 条也会「通过」
if (routeCoverage.routeCount < 100) {
  errors.push(
    `[写接口校验空跑] 只解析到 ${routeCoverage.routeCount} 个写接口（预期 180+），解析器可能失配`
  )
}

if (errors.length) {
  console.error('\n操作日志一致性校验未通过：\n')
  errors.forEach((e) => console.error('  ' + e))
  console.error(`\n共 ${errors.length} 项问题。请修正后重试。\n`)
  process.exit(1)
}

const exemptCount = registered.filter((t) => !AUDIT_ENTITIES[t].exposed).length
// CLI 校验脚本的成功输出：用 process.stdout.write 而非 console.log，遵守项目禁用 console.log 规范
// derive 覆盖数与核对过的动作数一并输出：分析器若因正则失配收不到单元，
// 这里会显示 0，避免「校验空跑也算通过」
const deriveActionCount = deriveUnits.reduce(
  (n, u) => n + [...u.maskedText.matchAll(/action\s*:/g)].length,
  0
)
process.stdout.write(
  `操作日志一致性校验通过：${registered.length} 个实体已登记（${registered.length - exemptCount} 个有界面入口，${exemptCount} 个显式豁免），${baselined.size} 个已接入基线派生；` +
    `其中 ${deriveUnits.length} 个登记了动作链派生，静态核对 ${deriveActionCount} 个派生动作；` +
    `${groupKeys.length} 个实体组已登记（覆盖 ${new Set(groupKeys.flatMap((k) => AUDIT_ENTITY_GROUPS[k].members)).size} 个成员实体）；` +
    `${routeCoverage.routeCount} 个写接口均可达日志埋点\n`
)
