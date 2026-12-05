// 隔离打包包装：PROBE_CFG=<探针名> 时加载 probe/vite.<探针名>.config.ts，只把产物目录改到
// probe/dc-out/<探针名>/dist。用于与其他会话并发跑探针——原配置共用 probe/dist 且 emptyOutDir，
// 并发时互相清空产物。末段叫 dist 才会被 .gitignore 忽略。
// 用 vite 自己的 loadConfigFromFile 加载：直接 import .ts 配置拿不到 vite 注入的 __dirname
import path from 'path'
import { loadConfigFromFile } from 'vite'

export default async (env) => {
  const name = process.env.PROBE_CFG
  if (!name) throw new Error('需要 PROBE_CFG=<探针名>')
  const loaded = await loadConfigFromFile(env, path.resolve(__dirname, `vite.${name}.config.ts`))
  const base = loaded?.config || {}
  return {
    ...base,
    build: {
      ...base.build,
      outDir: path.resolve(__dirname, 'dc-out', name, 'dist'),
      emptyOutDir: true
    }
  }
}
