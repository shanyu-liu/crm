import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('标书材料库和资信库不按组织范围过滤，审批仍遵循角色权限', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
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
  let cleanup: (() => void) | undefined
  try {
    ;(await vite.ssrLoadModule('/src/mock/auditLog.ts')).clearAuditOperator()
    const api = await vite.ssrLoadModule('/src/mock/biddingMaterial.ts')
    const credit = await vite.ssrLoadModule('/src/mock/enterpriseCredit.ts')
    // 登录人要切在业务模块真正引用的 auditLog 实例上：Windows 下工作目录盘符可能是小写 f:，
    // 按「/src/mock/auditLog.ts」加载会得到与业务模块（路径是 F:）不同的另一份实例
    const auditId = [...vite.moduleGraph.idToModuleMap.values()].find(
      (m) => m.id?.endsWith('/mock/auditLog.ts') && m.importers.size > 0
    )?.id
    assert.ok(auditId, '应能取到业务模块引用的 auditLog 实例')
    const audit = await vite.ssrLoadModule(auditId)
    audit.clearAuditOperator()
    const { setAuditOperator } = audit
    const permission = await vite.ssrLoadModule('/src/mock/permission.ts')
    const originalRoleMenus = permission.getRoleMenusMock(6)
    cleanup = () => {
      permission.setRoleMenusMock(6, originalRoleMenus)
      audit.clearAuditOperator()
    }

    // 登录人用人员档案里的真实（编号, 姓名）：currentUser 有编号就只按编号认人，编号与姓名对不上时解析为空
    setAuditOperator('张伟', 205)
    const materialTotal = api.getMaterialListMock({ pageSize: 1000 }).pagination.total
    assert.ok(materialTotal > 1)

    const approvedAuditRecords = api.getAuditListMock({
      auditStatus: '已通过',
      pageSize: 1000
    })
    assert.ok(approvedAuditRecords.pagination.total > 0)
    assert.ok(approvedAuditRecords.list.every((record: any) => record.auditStatus === '已通过'))

    setAuditOperator('李娜', 207)
    assert.equal(api.getMaterialListMock({ pageSize: 1000 }).pagination.total, materialTotal)
    assert.equal(
      api.updateMaterialMock(3, { materialName: '公开材料字段修改' }).materialName,
      '公开材料字段修改'
    )

    const creditTotal = credit.getLicenseListMock({ pageSize: 1000 }).pagination.total
    assert.ok(creditTotal > 1)
    assert.equal(
      credit.getLicenseSubjectStatsMock().reduce((sum: number, row: any) => sum + row.total, 0),
      creditTotal
    )
    assert.doesNotThrow(() => credit.getLicenseDetailMock(1))

    assert.throws(() => api.auditMaterialMock(6, { pass: true }), /无材料审核按钮权限/)
    assert.throws(() => api.approveBorrowMock(7, { pass: true }), /无借阅审批按钮权限/)
    assert.throws(() => api.getRecycleListMock(), /无回收站按钮权限/)

    // 按角色菜单树授予三项按钮后，普通业务角色即可操作；权限撤销后立即失效。
    permission.setRoleMenusMock(6, [...originalRoleMenus, 4, 41, 411, 412, 413, 42])
    assert.equal(api.getMaterialCurrentUserMock().canAudit, true)
    assert.equal(api.getMaterialCurrentUserMock().canRecycle, true)
    assert.equal(api.getMaterialCurrentUserMock().canBorrowApprove, true)
    assert.doesNotThrow(() => api.getRecycleListMock())
    // D79 驳回理由不超过 200 字：201 字被拒，材料仍待审核（下一行通过依赖待审核状态）
    assert.throws(
      () => api.auditMaterialMock(6, { pass: false, auditRemark: '驳'.repeat(201) }),
      /驳回理由不能超过 200 字/
    )
    assert.equal(api.auditMaterialMock(6, { pass: true }).auditStatus, '已通过')
    setAuditOperator('李娜', 207)
    assert.equal(api.approveBorrowMock(7, { pass: true }).status, '已借出')
    permission.setRoleMenusMock(6, originalRoleMenus)
    assert.throws(() => api.getRecycleListMock(), /无回收站按钮权限/)
  } finally {
    cleanup?.()
    await vite.close()
  }
})
