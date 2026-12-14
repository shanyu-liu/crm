import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('客户档案关联明细、审批列和同税号申请按生效状态处理', async () => {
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
    server: { middlewareMode: true, hmr: false },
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
    const customer = await vite.ssrLoadModule('/src/mock/customer.ts')
    const placements = await vite.ssrLoadModule('/src/mock/dictionaryPlacement.ts')
    const relations = customer.getCustomerRelationsMock(1)
    assert.ok(Array.isArray(relations.subCustomers))
    assert.ok(Array.isArray(relations.parentCustomers))
    assert.ok(relations.clues.length > 0)
    assert.ok(relations.opportunities.length > 0)
    for (const record of [...relations.clues, ...relations.opportunities]) {
      assert.equal(Object.hasOwn(record, 'customerGrade'), false)
      assert.equal(Object.hasOwn(record, 'customerCode'), false)
      assert.equal(Object.hasOwn(record, 'customerUnitCode'), false)
    }
    for (const clue of relations.clues) {
      assert.equal(Object.hasOwn(clue, 'customerUnitName'), false)
    }
    const clueColumns = placements
      .getFieldsByPlacementMock({
        menu: 'customer',
        subPage: 'customer_detail',
        subModule: 'rel_clue'
      })
      .list.map((column: { dictCode: string }) => column.dictCode)
    const opportunityColumns = placements
      .getFieldsByPlacementMock({
        menu: 'customer',
        subPage: 'customer_detail',
        subModule: 'rel_opportunity'
      })
      .list.map((column: { dictCode: string }) => column.dictCode)
    // 编码带实体前缀（一码一名），记录属性名由数据键承载，列取值仍读 code/name/region/source
    assert.deepEqual(clueColumns, [
      'clueCode',
      'clueName',
      'clueRegion',
      'clueSource',
      'createTime',
      'assignStatus'
    ])
    assert.deepEqual(opportunityColumns, [
      'opportunityCode',
      'opportunityName',
      'opportunityRegion',
      'opportunitySource',
      'createTime',
      'stage'
    ])
    const dataKeysOf = (subModule: string) =>
      placements
        .getFieldsByPlacementMock({ menu: 'customer', subPage: 'customer_detail', subModule })
        .list.map((column: { dataKey: string }) => column.dataKey)
    const relKeys = ['code', 'name', 'region', 'source', 'createTime']
    assert.deepEqual(dataKeysOf('rel_clue'), [...relKeys, 'assignStatus'])
    assert.deepEqual(dataKeysOf('rel_opportunity'), [...relKeys, 'stage'])
    const approval = await vite.ssrLoadModule('/src/mock/customerApproval.ts')
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/adapters/customer.ts')
    const taxNumber = '91310101DEMO12345X'
    const add = (name: string) => customer.addCustomerMock({ name, ownerId: 1, taxNumber })
    const first = add('审批税号甲')
    const second = add('审批税号乙')
    const requestFor = (id: number) =>
      approval
        .listCustomerApprovalRequests()
        .find(
          (r: { targetId: number; targetType: string }) =>
            r.targetId === id && r.targetType === 'customer'
        )
    const handle = (id: number) =>
      center.handleCustomerTask(requestFor(id).id, 'approve', '', { id: 1 })
    handle(first.id)
    assert.throws(() => handle(second.id), /税号已存在/)
    assert.equal(requestFor(second.id).status, '审批中')
    assert.equal(
      center.customerDetail(requestFor(first.id).id).form.entity.approvalStatus,
      '审批通过'
    )
    assert.throws(() => add('审批税号丙'), /税号已存在/)
    center.handleCustomerTask(requestFor(second.id).id, 'reject', '请核对税号', { id: 1 })
    const change = { id: first.id, remark: '修改档案说明' }
    approval.requestUpdateApproval('customer', first.id, change)
    const pendingChange = center.customerDetail(requestFor(first.id).id).form.entity
    assert.equal(pendingChange.approvalStatus, '审批通过')
    assert.equal(pendingChange.pendingChange, true)
    center.handleCustomerTask(requestFor(first.id).id, 'reject', '暂缓变更', { id: 1 })
    const effective = center.customerDetail(requestFor(first.id).id).form.entity
    assert.equal(effective.approvalStatus, '审批通过')
    assert.equal(effective.pendingChange, false)
    const approved = customer.getCustomerListMock({
      approvalStatus: '审批通过',
      pageSize: 9999
    }).list
    assert.ok(approved.some((row: { id: number }) => row.id === first.id))
    assert.ok(!approved.some((row: { id: number }) => row.id === second.id))
    const listFields = placements
      .getFieldsByPlacementMock({
        menu: 'customer',
        subPage: 'customer_list',
        subModule: 'list_column'
      })
      .list.map((field: { dictCode: string }) => field.dictCode)
    assert.equal(listFields[listFields.indexOf('customerGrade') + 1], 'approvalStatus')
  } finally {
    await vite.close()
  }
})
