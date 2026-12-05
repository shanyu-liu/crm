import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

type ApprovalCenterListResult = {
  records: Array<{ sourceType: string; status: string }>
  typeCounts: Array<{ sourceType: string; count: number }>
}

test('合同变更 mock 提供多条不同状态的审批任务', async () => {
  const vite = await createServer({
    configFile: './vite.config.ts',
    ssr: { noExternal: ['element-plus'] },
    plugins: [
      {
        name: 'contract-change-test-request-source',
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
    const deferred: Array<() => void> = []
    ;(
      globalThis as typeof globalThis & { __approvalTestInit?: typeof deferred }
    ).__approvalTestInit = deferred
    await vite.ssrLoadModule('/src/mock/index.ts')
    deferred.forEach((initialize) => initialize())
    const center = (await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')) as {
      listApprovalCenterMock: (params: Record<string, unknown>) => ApprovalCenterListResult
    }
    const result = center.listApprovalCenterMock({
      view: 'pending',
      operatorId: 1,
      size: 1000
    }) as ApprovalCenterListResult
    const changeTasks = result.records.filter((task) => task.sourceType === 'contractChange')

    assert.ok(changeTasks.length >= 2, '合同变更至少应有两条待审批任务')
    assert.ok(
      (result.typeCounts.find((item) => item.sourceType === 'contractChange')?.count ?? 0) >= 2,
      '合同变更分类数量应同步增加'
    )

    const allViews = ['pending', 'handled', 'initiated'].flatMap((view) =>
      center
        .listApprovalCenterMock({ view, operatorId: 1, size: 1000 })
        .records.filter((task) => task.sourceType === 'contractChange')
    )
    assert.ok(
      allViews.some((task) => task.status === '已通过'),
      '应包含已通过合同变更'
    )
    assert.ok(
      allViews.some((task) => task.status === '已驳回'),
      '应包含已驳回合同变更'
    )
  } finally {
    await vite.close()
    delete (globalThis as typeof globalThis & { __approvalTestInit?: unknown }).__approvalTestInit
  }
})
