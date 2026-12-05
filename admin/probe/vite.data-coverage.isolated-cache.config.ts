// 数据完整度探针的隔离缓存包装：与开发服务共用 node_modules/.vite 会清掉其预构建依赖，导致未加载过的页面一直转圈
import { defineConfig, mergeConfig } from 'vite'
import base from './vite.data-coverage.config'

export default mergeConfig(
  base,
  defineConfig({
    cacheDir: 'node_modules/.vite-probe',
    // 与 base 同值，显式写出：run-all.sh 靠 grep 本文件的 entryFileNames 找产物，继承来的值它读不到
    build: { rollupOptions: { output: { entryFileNames: 'probe.mjs' } } }
  })
)
