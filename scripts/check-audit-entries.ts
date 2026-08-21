/**
 * 操作日志一致性守卫
 *
 * 三向校验，任一失败退出码 1，阻断构建：
 *   1. 埋点 ⊆ 注册表  —— mock 里出现但未登记的 entityType
 *   2. 注册表 ⊆ 埋点  —— 登记了但没有任何埋点的僵尸配置
 *   3. exposed 有入口 —— 标记暴露但界面无任何引用（日志在写、用户查不到）
 *
 * 用法：npx tsx scripts/check-audit-entries.ts
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AUDIT_ENTITIES } from '../src/config/auditEntities'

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

/** mock 源码全文，只读一次，供埋点提取与字面量兜底共用 */
const MOCK_SOURCES = collectFiles(MOCK_DIR, ['.ts']).map((f) => readFileSync(f, 'utf8'))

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
 * 从界面源码提取被引用的 entityType（属性写法 + 函数调用写法）
 * @returns entityType → 命中的文件路径列表（同一文件命中多次则重复计入，用于计数比对）
 */
function collectExposed(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  const patterns = [
    /entity-type=["']([A-Za-z][A-Za-z0-9]*)["']/g,
    // 覆盖 openHistory / openAuditHistory 等 composable 调用（含解构重命名的别名）
    /open\w*History\(\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g,
    /historyType\.value\s*=\s*['"]([A-Za-z][A-Za-z0-9]*)['"]/g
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

const instrumented = collectInstrumented()
const exposedInUI = collectExposed()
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

if (errors.length) {
  console.error('\n操作日志一致性校验未通过：\n')
  errors.forEach((e) => console.error('  ' + e))
  console.error(`\n共 ${errors.length} 项问题。请修正后重试。\n`)
  process.exit(1)
}

const exemptCount = registered.filter((t) => !AUDIT_ENTITIES[t].exposed).length
// CLI 校验脚本的成功输出：用 process.stdout.write 而非 console.log，遵守项目禁用 console.log 规范
process.stdout.write(
  `操作日志一致性校验通过：${registered.length} 个实体已登记（${registered.length - exemptCount} 个有界面入口，${exemptCount} 个显式豁免）\n`
)
