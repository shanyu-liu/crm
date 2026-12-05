// 合同列表扩展筛选探针的打包配置
// 复用 vite.probe.config.ts 的全部解析设置，只替换入口与产物名——探针本体与配置成对保留。
import base from './vite.probe.config'
import path from 'path'

export default {
  ...base,
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'contract-filter.probe.ts'),
      output: { entryFileNames: 'contract-filter-probe.mjs', format: 'es' }
    }
  }
}
