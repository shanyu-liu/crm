import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('拜访记录可见范围适用于列表、详情和关联数据', async () => {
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

    const visits = await vite.ssrLoadModule('/src/mock/visit.ts')
    const rows = visits.getVisitListMock({ page: 1, pageSize: 1000 }).list
    assert.ok(rows.length > 0)
    assert.ok(rows.every((row: any) => !('approvalStatus' in row)))
    assert.ok(rows.every((row: any) => !('approvalHistory' in row)))
    assert.ok(rows.every((row: any) => row.visibility === 'superiors'))

    const audit = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    const reminders = await vite.ssrLoadModule('/src/mock/reminder.ts')
    const org = await vite.ssrLoadModule('/src/mock/organization.ts')
    const owner = org.getUserIdByNameMock('张伟')
    const superior = org.getUserIdByNameMock('赵六')
    assert.ok(owner != null)
    assert.ok(org.isUserSubordinateMock(superior, owner))
    audit.setAuditOperator('张伟', owner)
    const createdPrivate = visits.addVisitMock({ customerId: 2, visibility: 'private' })
    assert.equal(createdPrivate.visibility, 'private')
    assert.equal(visits.getVisitDetailMock(createdPrivate.id).visibility, 'private')
    assert.throws(() => visits.addVisitMock({ visibility: 'invalid' }), /无效的可见范围/)
    audit.setAuditOperator('赵六', superior)
    assert.throws(() => visits.getVisitDetailMock(createdPrivate.id), /无权访问/)
    audit.setAuditOperator('超级管理员', 1)
    assert.equal(visits.getVisitDetailMock(createdPrivate.id).canChangeVisibility, false)
    audit.setAuditOperator('张伟', owner)
    const record = visits.addVisitMock({
      customerId: 2,
      // 认人只按编号：待办负责人传人员编号，姓名由服务端取档案
      todoList: [{ content: '私密拜访待办', assigneeId: owner, dueDate: '2026-12-01' }]
    })
    const list = (visibility: string) =>
      visits
        .getVisitListMock({ code: record.code, visibility, pageSize: 100 })
        .list.map((row: any) => row.id)
    assert.deepEqual(list('superiors'), [record.id])
    assert.deepEqual(list('private'), [])
    const reminder = reminders
      .getReminderListMock({ type: '拜访待办' })
      .find((row: any) => row.sourceId === record.id)
    assert.ok(reminder)

    audit.setAuditOperator('赵六', superior)
    assert.deepEqual(list('superiors'), [record.id])
    audit.setAuditOperator('超级管理员', 1)
    assert.equal(visits.getVisitDetailMock(record.id).canChangeVisibility, false)
    assert.throws(() => visits.updateVisitVisibilityMock(record.id, 'private'), /仅申请人/)
    visits.updateVisitMock(record.id, { visibility: 'private', applicantId: 1 })
    assert.equal(visits.getVisitDetailMock(record.id).visibility, 'superiors')

    audit.setAuditOperator('张伟', owner)
    assert.equal(visits.getVisitDetailMock(record.id).canChangeVisibility, true)
    visits.updateVisitVisibilityMock(record.id, 'private')
    assert.deepEqual(list('private'), [record.id])
    assert.deepEqual(list('superiors'), [])

    audit.setAuditOperator('赵六', superior)
    assert.deepEqual(list('private'), [])
    assert.throws(() => visits.getVisitDetailMock(record.id), /无权访问/)
    audit.setAuditOperator('超级管理员', 1)
    assert.deepEqual(list('private'), [record.id])
    const detail = visits.getVisitDetailMock(record.id)
    assert.equal(detail.visibility, 'private')
    assert.equal(detail.canChangeVisibility, false)
    assert.throws(() => visits.updateVisitVisibilityMock(record.id, 'superiors'), /仅申请人/)
    assert.throws(() => visits.updateVisitMock(record.id, { communication: '更新' }), /无权/)
    assert.throws(() => visits.deleteVisitMock(record.id), /无权/)
    assert.throws(() => visits.addVisitTodoMock(record.id, {}), /无权/)
    assert.ok(visits.getVisitsByCustomerMock(2).some((row: any) => row.id === record.id))
    assert.ok(audit.getAuditLogsMock({ entityType: 'visit', entityId: record.id }).length > 0)
    assert.ok(
      reminders
        .getReminderListMock({ type: '拜访待办' })
        .some((row: any) => row.id === reminder.id && row.readOnly)
    )
    assert.throws(() => reminders.completeReminderMock(reminder.id), /无权/)
    assert.ok(audit.getAuditLogsMock({ entityType: 'reminder', entityId: reminder.id }).length > 0)

    audit.setAuditOperator('张伟', owner)
    visits.updateVisitVisibilityMock(record.id, 'superiors')
    audit.setAuditOperator('赵六', superior)
    assert.deepEqual(list('superiors'), [record.id])

    audit.setAuditOperator('张伟', owner)
    visits.updateVisitVisibilityMock(record.id, 'private')
    visits.deleteVisitMock(record.id)
    audit.setAuditOperator('超级管理员', 1)
    assert.ok(audit.getAuditLogsMock({ entityType: 'visit', entityId: record.id }).length > 0)

    // 存量记录首次切换时固化申请人 ID，随后新增同名档案也不会改变归属。
    audit.setAuditOperator('张伟', owner)
    visits.updateVisitVisibilityMock(1, 'private')
    const namesake = org.addUserMock({ name: '张伟', username: 'visit-owner-namesake' })
    audit.setAuditOperator('张伟', namesake.id)
    assert.throws(() => visits.getVisitDetailMock(1), /无权访问/)
    audit.setAuditOperator('张伟', owner)
    assert.equal(visits.getVisitDetailMock(1).visibility, 'private')
  } finally {
    await vite.close()
  }
})
