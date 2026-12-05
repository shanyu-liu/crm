/**
 * 操作日志守卫校验 12：每个写接口都必须落日志
 *
 * 做法：用 TypeScript 编译器解析 src/mock 全部源码，建「函数 → 其调用的函数」调用图，
 * 再从 mock/index.ts 每个非 GET 的 mockRoute 处理函数出发，判断能否走到 recordAudit / recordUpdate。
 * mock 全 @ts-nocheck，类型系统管不住漏埋点，只能靠调用图兜底。
 *
 * 能力边界：
 * - 只判「可达」不判「每个分支都记」：一个函数只在某个 if 分支里记日志也算可达。分支级缺口靠探针实跑。
 * - 动态分发（处理函数存进对象再按键取用，如审批中心 HANDLERS）：函数体引用了该对象，
 *   且对象里的函数成员**全部**可达，才算可达。
 * - 按名字建图、按文件就近解析：调用方文件里有同名定义只取本文件的（模块私有 log 等），
 *   否则视为跨文件导入取全部同名定义，须**全部**可达才算，宁可误报不漏判。
 * - 属性调用 `x.save()` 只取方法名，按上条规则解析。
 */
import ts from 'typescript'

/** 会写日志的汇点函数 */
const SINKS = new Set(['recordAudit', 'recordUpdate', 'recordLoginAudit', 'recordClientAuditMock'])

/**
 * 不需要落日志的写接口：必须写明原因，改动即成为一行可 review 的 diff。
 * 键为「方法 路径」
 */
export const ROUTE_AUDIT_EXEMPT: Record<string, string> = {
  'POST /admin/crm/approval-center/handle':
    '审批中心统一入口由各业务审批处理器分别记录业务审计日志',
  'POST /admin/open/refreshToken': '令牌续期是前端自动行为，非用户操作',
  'POST /admin/crm/contract/archive/batch-recognize': '纯展示型 OCR 识别模拟，不改任何数据',
  'POST /admin/crm/contract/import/resolve-refs': '导入前按名称批量反查 ID，只读',
  'POST /admin/sys/import/resolve-refs': '导入前按名称批量反查 ID，只读'
}

interface FnInfo {
  calls: Set<string>
  refs: Set<string>
  /** 定义所在文件，用于同名函数按模块作用域就近解析 */
  file: string
}

/** 收集节点内的调用名与标识符引用 */
function scan(node: ts.Node): Omit<FnInfo, 'file'> {
  const calls = new Set<string>()
  const refs = new Set<string>()
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const e = n.expression
      if (ts.isIdentifier(e)) calls.add(e.text)
      else if (ts.isPropertyAccessExpression(e)) calls.add(e.name.text)
    } else if (ts.isIdentifier(n)) {
      refs.add(n.text)
    }
    ts.forEachChild(n, visit)
  }
  visit(node)
  return { calls, refs }
}

/**
 * 校验写接口日志可达性
 * @param files mock 源码文件（绝对路径 + 内容）
 * @param indexFile mock 路由注册文件路径
 * @returns errors 报错文案；routeCount 核对过的写接口数（防空跑）
 */
export function checkRouteCoverage(
  files: Array<{ path: string; src: string }>,
  indexFile: string
): { errors: string[]; routeCount: number } {
  const fns = new Map<string, FnInfo[]>()
  // 「对象字面量常量」：名称 → 其属性值里的标识符（动态分发表），按所在文件区分
  const tables = new Map<string, Array<{ file: string; members: Set<string> }>>()
  const routes: Array<{ key: string; info: FnInfo }> = []

  for (const f of files) {
    const sf = ts.createSourceFile(f.path, f.src, ts.ScriptTarget.Latest, true)
    const isIndex = f.path.replace(/\\/g, '/') === indexFile.replace(/\\/g, '/')
    const add = (name: string, body: ts.Node | null, calls?: Set<string>) => {
      const info = body
        ? { ...scan(body), file: f.path }
        : { calls: calls!, refs: new Set<string>(), file: f.path }
      if (!fns.has(name)) fns.set(name, [])
      fns.get(name)!.push(info)
    }
    const visit = (n: ts.Node) => {
      if (ts.isFunctionDeclaration(n) && n.name && n.body) add(n.name.text, n.body)
      else if (ts.isMethodDeclaration(n) && ts.isIdentifier(n.name) && n.body)
        add(n.name.text, n.body)
      else if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name)) {
        const init = n.initializer
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) add(n.name.text, init.body)
      } else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
        const init = n.initializer
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) add(n.name.text, init.body)
        // 别名导出：export const saveXxxMock = rule.saveConfig
        else if (ts.isPropertyAccessExpression(init))
          add(n.name.text, null, new Set([init.name.text]))
        else if (ts.isObjectLiteralExpression(init)) {
          const vals = new Set<string>()
          init.properties.forEach((p) => {
            if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.initializer))
              vals.add(p.initializer.text)
            else if (ts.isShorthandPropertyAssignment(p)) vals.add(p.name.text)
          })
          if (!tables.has(n.name.text)) tables.set(n.name.text, [])
          tables.get(n.name.text)!.push({ file: f.path, members: vals })
        }
      }
      if (
        isIndex &&
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === 'mockRoute'
      ) {
        const [m, u, h] = n.arguments
        if (m && ts.isStringLiteral(m) && m.text.toUpperCase() !== 'GET' && u && h) {
          const url = ts.isStringLiteralLike(u) ? u.text : u.getText(sf)
          routes.push({ key: `${m.text.toUpperCase()} ${url}`, info: { ...scan(h), file: f.path } })
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }

  /**
   * 名字解析：调用方所在文件里有同名定义就只取本文件的（模块作用域遮蔽，如各文件私有的 log），
   * 本文件没有才视为跨文件导入，取全部同名定义——此时须**全部**可达才算，宁可误报不漏判
   */
  const resolve = <T extends { file: string }>(list: T[] | undefined, file: string): T[] => {
    if (!list) return []
    const local = list.filter((d) => d.file === file)
    return local.length ? local : list
  }
  const memo = new Map<string, boolean>()
  const reaches = (name: string, fromFile: string, stack: Set<string>): boolean => {
    if (SINKS.has(name)) return true
    const defs = resolve(fns.get(name), fromFile)
    if (!defs.length) return false
    const key = defs.map((d) => `${d.file}|${name}`).join(',')
    if (memo.has(key)) return memo.get(key)!
    if (stack.has(key)) return false
    stack.add(key)
    const ok = defs.every((d) => infoReaches(d, stack))
    stack.delete(key)
    memo.set(key, ok)
    return ok
  }
  const infoReaches = (info: FnInfo, stack: Set<string>): boolean => {
    for (const c of info.calls) if (reaches(c, info.file, stack)) return true
    // 引用了动态分发表：表里的函数成员必须全部可达（任一缺埋点即不通过），非函数成员（枚举值等）忽略
    for (const r of info.refs) {
      for (const table of resolve(tables.get(r), info.file)) {
        const members = [...table.members].filter((t) => fns.has(t) || SINKS.has(t))
        if (members.length && members.every((t) => reaches(t, table.file, stack))) return true
      }
    }
    return false
  }

  const errors: string[] = []
  const seen = new Set<string>()
  for (const r of routes) {
    seen.add(r.key)
    if (ROUTE_AUDIT_EXEMPT[r.key]) continue
    if (!infoReaches(r.info, new Set())) {
      errors.push(
        `[写接口无日志] ${r.key} 的处理链路走不到 recordAudit/recordUpdate\n` +
          `      补埋点；确实不改数据则登记到 scripts/audit-route-coverage.ts 的 ROUTE_AUDIT_EXEMPT 并写明原因`
      )
    }
  }
  // 豁免表里的接口已不存在：豁免原因失效，留着会掩盖同名新接口
  for (const key of Object.keys(ROUTE_AUDIT_EXEMPT)) {
    if (!seen.has(key))
      errors.push(`[僵尸豁免] ROUTE_AUDIT_EXEMPT 登记了「${key}」，但已无此写接口`)
  }
  return { errors, routeCount: routes.length }
}
