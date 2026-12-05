// 上下级客户合并探针的打包配置
// 复用 vite.probe.config.ts 的全部解析设置（alias / scss / define 必须与 vite.config.ts 同步），
// 只替换入口与产物名——探针本体与配置成对保留，删一边会让另一边失效。
import base from './vite.probe.config'
import path from 'path'

export default {
  ...base,
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'hierarchy-tab.probe.ts'),
      output: { entryFileNames: 'hierarchy-probe.mjs', format: 'es' }
    }
  }
}
