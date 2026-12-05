/**
 * 开发缓存清理
 *
 * 启动兜底屏（index.html）提示"清空缓存后重试"时的自救入口。清理以下目标：
 *   1. node_modules/.vite      —— Vite 依赖预构建与转换缓存，损坏时表现为模块 504/404
 *   2. node_modules/.cache     —— vue-tsc 等工具缓存，脏缓存会伪造类型断链
 *   3. dist                    —— 上一次构建产物（--dist 时才清）
 *
 * 只删缓存与产物，不动 node_modules 本体与任何源码，可安全重复执行。
 *
 * 用法：
 *   npm run clean:dev           清理 Vite / 工具缓存
 *   npm run clean:dev -- --dist 额外清理 dist 构建产物
 */

import { rmSync, existsSync, statSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

// 与 scripts/check-audit-entries.ts 一致：从项目根运行，走 process.cwd()
const ROOT = resolve(process.cwd())
const withDist = process.argv.includes('--dist')

interface Target {
  /** 相对项目根的路径 */
  rel: string
  /** 用途说明，打印在结果里 */
  desc: string
}

const targets: Target[] = [
  { rel: 'node_modules/.vite', desc: 'Vite 依赖预构建缓存' },
  { rel: 'node_modules/.cache', desc: '构建工具缓存' }
]

if (withDist) {
  targets.push({ rel: 'dist', desc: '构建产物' })
}

/** 递归累计目录体积，用于展示清理量级；单个文件读取失败时跳过不中断 */
function dirSize(path: string): number {
  let total = 0
  let entries: string[]
  try {
    entries = readdirSync(path)
  } catch {
    return total
  }
  for (const name of entries) {
    const full = join(path, name)
    try {
      const st = statSync(full)
      total += st.isDirectory() ? dirSize(full) : st.size
    } catch {
      // 文件在遍历期间被移除或无权限读取，忽略
    }
  }
  return total
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

/** CLI 成功输出统一走 process.stdout.write（项目禁用 console 调试输出，与 check-audit-entries.ts 一致） */
function out(line: string): void {
  process.stdout.write(line + '\n')
}

out('🧹 清理开发缓存\n')

let cleaned = 0
let freed = 0
let failed = 0

for (const { rel, desc } of targets) {
  const full = join(ROOT, rel)

  if (!existsSync(full)) {
    out(`  ○ ${rel}  —— 不存在，跳过（${desc}）`)
    continue
  }

  const size = dirSize(full)

  try {
    rmSync(full, { recursive: true, force: true })
    cleaned++
    freed += size
    out(`  ✔ ${rel}  —— 已删除 ${formatSize(size)}（${desc}）`)
  } catch (e) {
    // Windows 上文件被占用是最常见失败原因，提示用户先停掉 dev server
    failed++
    console.error(`  ✘ ${rel}  —— 删除失败：${(e as Error).message}`)
  }
}

out('')

if (failed > 0) {
  console.error(`已清理 ${cleaned} 项，释放 ${formatSize(freed)}；${failed} 项失败。`)
  console.error('失败通常是文件被占用，请先停止 dev server 后重跑本命令。')
  process.exit(1)
}

out(`已清理 ${cleaned} 项，释放 ${formatSize(freed)}。`)
out('下次启动 dev server 会重新预构建依赖，首次加载会稍慢，属正常现象。')
