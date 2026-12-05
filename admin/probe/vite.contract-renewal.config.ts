// 合同续签/顺延/完整性/审批流可见探针的打包配置：复用 vite.probe.config.ts 的全部解析设置，只替换入口与产物名
import base from './vite.probe.config'
import path from 'path'

export default {
  ...base,
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'contract-renewal.probe.ts'),
      output: { entryFileNames: 'contract-renewal-probe.mjs', format: 'es' }
    }
  }
}
