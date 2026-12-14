import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('审批中心各来源保留节点人员，状态不占用处理人字段', async () => {
  // SSR 模块逐个异步求值，将业务初始化微任务延至全部种子加载后执行。
  const deferred: Array<() => void> = []
  const globals = globalThis as typeof globalThis & { __approvalTestInit?: typeof deferred }
  globals.__approvalTestInit = deferred
  const vite = await createServer({
    configFile: './vite.config.ts',
    ssr: { noExternal: ['element-plus'] },
    plugins: [
      {
        name: 'approval-test-request-source',
        enforce: 'pre',
        transform(code, id) {
          if (id.replaceAll('\\', '/').endsWith('/mock/opportunity.ts')) {
            return code.replaceAll('queueMicrotask(', 'globalThis.__approvalTestInit.push(')
          }
        },
        load(id) {
          if (id.replaceAll('\\', '/').endsWith('/utils/http/index.ts')) {
            return 'export default {};'
          }
        }
      }
    ],
    server: { middlewareMode: true },
    appType: 'custom'
  })
  try {
    await vite.ssrLoadModule('/src/mock/index.ts')
    deferred.forEach((initialize) => initialize())
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const clue = await vite.ssrLoadModule('/src/mock/approvalCenter/adapters/clue.ts')
    let pendingCount = 0
    let notStartedCount = 0
    const sources = new Set<string>()
    for (const view of ['pending', 'handled', 'initiated']) {
      const { records } = center.listApprovalCenterMock({ view, operatorId: 1, size: 1000 })
      for (const task of records) {
        sources.add(task.sourceType)
        const detail = center.getApprovalCenterDetailMock({ ...task, operatorId: 1 })
        if (task.sourceType === 'clueConvert') {
          assert.deepEqual(
            detail.history,
            clue.clueConvertDetail(task.sourceId).history,
            '线索审批人的姓名、处理结果、意见和时间应完整保留'
          )
        }
        for (const step of detail.history) {
          assert.ok(
            !['待处理', '未开始'].includes(step.operator),
            `${task.key}/${step.node}: 人员被状态覆盖`
          )
          assert.ok(
            !step.operator?.includes('（待处理）'),
            `${task.key}/${step.node}: 人员混入状态`
          )
          if (step.result === '待处理') {
            pendingCount++
            assert.ok(
              step.operator && step.operator !== '-',
              `${task.key}/${step.node}: 缺少审批人`
            )
          }
          // 未开始的节点也显示该节点对应的审批人（不显示「-」）
          if (step.result === '未开始') {
            notStartedCount++
            assert.ok(
              step.operator && step.operator !== '-',
              `${task.key}/${step.node}: 未开始节点缺少审批人`
            )
          }
        }
      }
    }
    assert.ok(pendingCount > 0)
    // 空跑守卫：未开始节点断言须真正检查到样本
    assert.ok(notStartedCount > 0, '未检查到任何未开始节点')
    assert.ok(sources.has('clueConvert'))
    assert.ok(sources.size >= 10, `仅覆盖 ${sources.size} 种审批来源`)
    console.log(`已检查 ${sources.size} 种审批来源、${pendingCount} 个待处理节点`)
  } finally {
    await vite.close()
    delete globals.__approvalTestInit
  }
})
