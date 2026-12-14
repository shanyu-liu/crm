import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

// 认人只按人员档案编号：只记了姓名的历史数据，仅当姓名在档案中唯一时才认定为本人
test('同名人员不能凭姓名冒认审批人或线索负责人，唯一姓名的历史数据仍可认定', async () => {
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
    server: { middlewareMode: true, ws: false },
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

    const [org, auditLog, currentUser, clueConvert] = await Promise.all([
      vite.ssrLoadModule('/src/mock/organization.ts'),
      vite.ssrLoadModule('/src/mock/auditLog.ts'),
      vite.ssrLoadModule('/src/mock/currentUser.ts'),
      vite.ssrLoadModule('/src/mock/clueConvertApproval.ts')
    ])
    const users = org.getUserListMock({ page: 1, pageSize: 1000 }).list
    const original = users.find((u: any) => u.name === '李四')
    assert.ok(original, '种子档案存在「李四」')
    assert.equal(org.uniqueUserIdByName('李四'), original.id, '新增同名前「李四」姓名唯一')

    try {
      // 唯一姓名：只记姓名的审批节点 / 线索负责人仍认定为本人
      auditLog.setAuditOperator(original.name, original.id)
      assert.equal(currentUser.assertApprover({ name: '李四' }), '李四')
      assert.equal(clueConvert.canSubmitClueConvert({ ownerId: null, ownerName: '李四' }), true)

      // 新增同名人员后：姓名不再唯一，只记姓名的一律不认定
      const twin = org.addUserMock({
        name: '李四',
        departmentId: original.departmentId,
        positionId: original.positionId,
        status: 1
      })
      assert.equal(org.uniqueUserIdByName('李四'), null)
      assert.throws(() => currentUser.assertApprover({ name: '李四' }), /不是当前节点的审批人/)
      assert.equal(clueConvert.canSubmitClueConvert({ ownerId: null, ownerName: '李四' }), false)

      // 同名的另一人：凭姓名不能冒认原「李四」的节点，带编号时只认自己的编号
      auditLog.setAuditOperator(twin.name, twin.id)
      assert.equal(currentUser.currentUser().id, twin.id)
      assert.throws(() => currentUser.assertApprover({ name: '李四' }), /不是当前节点的审批人/)
      assert.throws(
        () => currentUser.assertApprover({ id: original.id, name: '李四' }),
        /不是当前节点的审批人/
      )
      assert.equal(currentUser.assertApprover({ id: twin.id, name: '李四' }), '李四')
      assert.equal(
        clueConvert.canSubmitClueConvert({ ownerId: original.id, ownerName: '李四' }),
        false
      )
      assert.equal(clueConvert.canSubmitClueConvert({ ownerId: twin.id, ownerName: '李四' }), true)

      // 登录人未关联档案（me.id 为空）：同名也不认定
      auditLog.setAuditOperator('档案外人员', 987654)
      assert.equal(currentUser.currentUser().id, null)
      assert.throws(
        () => currentUser.assertApprover({ name: '档案外人员' }),
        /不是当前节点的审批人/
      )
      assert.equal(
        clueConvert.canSubmitClueConvert({ ownerId: null, ownerName: '档案外人员' }),
        false
      )

      // 超管代办逻辑不变：可代任一节点处理
      auditLog.setAuditOperator(currentUser.SUPER_ADMIN_NAME, currentUser.SUPER_ADMIN_ID)
      assert.equal(
        currentUser.assertApprover({ name: '李四' }),
        `${currentUser.SUPER_ADMIN_NAME}（代 李四）`
      )
      assert.equal(clueConvert.canSubmitClueConvert({ ownerId: null, ownerName: '李四' }), true)
    } finally {
      auditLog.setAuditOperator(currentUser.SUPER_ADMIN_NAME, currentUser.SUPER_ADMIN_ID)
    }
  } finally {
    await vite.close()
  }
})
