import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('线索和商机的负责人所属部门由组织架构实时派生', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'data-only-http',
        enforce: 'pre',
        resolveId(id) {
          if (/^(?:@|.*\/src)\/utils\/http(?:\/index(?:\.ts)?)?$/.test(id.replaceAll('\\', '/')))
            return '\0test-http'
        },
        load(id) {
          if (id === '\0test-http' || /\/utils\/http\/index\.ts$/.test(id))
            return 'export default {}'
        }
      }
    ],
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('../', import.meta.url)),
        '@imgs': fileURLToPath(new URL('../assets/img', import.meta.url))
      }
    },
    server: { middlewareMode: true },
    appType: 'custom'
  })

  try {
    const microtasks: VoidFunction[] = []
    const enqueue = globalThis.queueMicrotask
    globalThis.queueMicrotask = (callback) => {
      microtasks.push(callback)
    }
    try {
      await vite.ssrLoadModule('/src/mock/index.ts')
    } finally {
      globalThis.queueMicrotask = enqueue
    }
    microtasks.forEach((callback) => callback())

    const [clues, opportunities, organization] = await Promise.all([
      vite.ssrLoadModule('/src/mock/clue.ts'),
      vite.ssrLoadModule('/src/mock/opportunity.ts'),
      vite.ssrLoadModule('/src/mock/organization.ts')
    ])

    for (const list of [
      clues.getClueListMock({ page: 1, pageSize: 10000 }).list,
      opportunities.getOpportunityListMock({ page: 1, pageSize: 10000 }).list
    ]) {
      const ownedRecord = list.find((record: any) => record.ownerId != null)
      assert.ok(ownedRecord, '存在已分配负责人的记录')
      assert.equal(
        ownedRecord.ownerDeptName,
        organization.getUserDepartmentMock(ownedRecord.ownerId)?.name || ''
      )
    }

    const [auditLog, currentUser, customer] = await Promise.all([
      vite.ssrLoadModule('/src/mock/auditLog.ts'),
      vite.ssrLoadModule('/src/mock/currentUser.ts'),
      vite.ssrLoadModule('/src/mock/customer.ts')
    ])
    const clueAssign = await vite.ssrLoadModule('/src/mock/clueAssign.ts')
    const account = organization
      .getUserListMock({ page: 1, pageSize: 1000 })
      .list.find((user: any) => user.name === '李四')
    assert.ok(account, '测试账号存在人员档案')
    auditLog.setAuditOperator(account.name, account.id)
    try {
      const me = currentUser.currentUser()
      const customerOption = customer.getCustomerOptionsMock()[0]
      const regions = [['江苏省'], ['广东省', '广州市'], ['北京市']]
      const regionPath = regions.find(
        (region) => clueAssign.previewClueRegionOwner(region)?.ownerId !== me.id
      )
      assert.ok(regionPath, '存在分配给其他人员的地域规则')
      const created = clues.addClueMock({
        customerId: customerOption.id,
        regionPath,
        detail: '当前账号负责人回归验证'
      })
      assert.equal(created.ownerId, me.id)
      assert.equal(created.ownerName, me.name)
      assert.equal(
        clues.getClueDetailMock(created.id).ownerDeptName,
        organization.getUserDepartmentMock(me.id)?.name || ''
      )
    } finally {
      auditLog.clearAuditOperator()
    }
  } finally {
    await vite.close()
  }
})
