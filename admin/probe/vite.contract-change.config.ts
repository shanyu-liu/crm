// 合同变更审批探针的打包配置：复用 vite.probe.config.ts 的全部解析设置，只替换入口与产物名
import base from './vite.probe.config'
import path from 'path'

export default {
  ...base,
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'contract-change.probe.ts'),
      output: { entryFileNames: 'contract-change-probe.mjs', format: 'es' }
    }
  }
}
