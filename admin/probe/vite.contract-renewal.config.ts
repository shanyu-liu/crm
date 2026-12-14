// 合同续签/顺延/完整性/审批流可见探针的打包配置：复用 vite.probe.config.ts 的全部解析设置，只替换入口与产物名
// 顺延段要实跑列表导出（exportConfig → exportExcel → file-saver），故截获下载换成探针替身（同 import-export）
import base from './vite.probe.config'
import path from 'path'

const baseAlias = ((base as any).resolve?.alias || {}) as Record<string, string>

export default {
  ...base,
  resolve: {
    ...(base as any).resolve,
    // 数组形式用正则精确匹配 file-saver，其余别名原样保留
    alias: [
      { find: /^file-saver$/, replacement: path.resolve(__dirname, 'stubs/file-saver.ts') },
      ...Object.entries(baseAlias).map(([find, replacement]) => ({ find, replacement }))
    ]
  },
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'contract-renewal.probe.ts'),
      output: { entryFileNames: 'contract-renewal-probe.mjs', format: 'es' }
    }
  }
}
