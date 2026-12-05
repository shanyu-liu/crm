// 合同全景交付项目探针的打包配置
// 复用 vite.probe.config.ts 的全部解析设置，只替换入口与产物名——探针本体与配置成对保留。
import base from './vite.probe.config'
import path from 'path'

export default {
  ...base,
  build: {
    ...(base as any).build,
    rollupOptions: {
      input: path.resolve(__dirname, 'contract-panorama.probe.ts'),
      output: { entryFileNames: 'contract-panorama-probe.mjs', format: 'es' }
    }
  }
}
