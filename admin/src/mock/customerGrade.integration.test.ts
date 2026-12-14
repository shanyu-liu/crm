import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import type { Clue } from '@/api/clue'

test('历史线索、商机、招投标列表和详情带出客户档案当前等级', async () => {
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
    const bidding = await vite.ssrLoadModule('/src/mock/bidding.ts')
    const customer = await vite.ssrLoadModule('/src/mock/customer.ts')
    const clue = await vite.ssrLoadModule('/src/mock/clue.ts')
    const opportunity = await vite.ssrLoadModule('/src/mock/opportunity.ts')
    const contract = await vite.ssrLoadModule('/src/mock/contract.ts')
    const crawler = await vite.ssrLoadModule('/src/mock/crawlerConfig.ts')
    const approvedCustomers = customer.getCustomerOptionsMock()
    const platforms = crawler.getCrawlerPlatformListMock({ pageSize: 10000 }).list
    for (const platform of platforms) {
      const archive = approvedCustomers.find(
        (item: { id: number }) => item.id === platform.customerId
      )
      assert.ok(archive, `爬虫配置 ${platform.code} 缺少生效的客户档案`)
      assert.equal(platform.customerUnitName, archive.name)
      assert.equal(platform.customerGrade, archive.customerGrade)
      assert.ok(
        crawler
          .getCrawlerPlatformListMock({ name: archive.name, pageSize: 10000 })
          .list.some((item: { id: number }) => item.id === platform.id)
      )
    }
    const auditRows: Clue[] = clue.getClueCrawlerAuditListMock({ pageSize: 10000 }).list
    assert.ok(auditRows.some((row) => row.id === 542))
    for (const row of auditRows) {
      assert.ok(
        row.customerId && row.customerUnitName && row.customerGrade,
        `爬虫线索 ${row.id} 缺少客户档案、名称或等级`
      )
      const detail = clue.getClueDetailMock(row.id)
      assert.equal(row.customerUnitName, customer.getCustomerNameByIdMock(row.customerId))
      assert.equal(row.customerGrade, customer.getCustomerGradeByIdMock(row.customerId))
      assert.equal(detail.customerUnitName, row.customerUnitName)
      assert.equal(detail.customerGrade, row.customerGrade)
      assert.ok(
        clue
          .getClueCrawlerAuditListMock({ customerUnitName: row.customerUnitName, pageSize: 10000 })
          .list.some((item: { id: number }) => item.id === row.id)
      )
    }
    const auditById = new Map(auditRows.map((row) => [row.id, row]))
    for (const list of [
      clue.getClueListMock,
      clue.getCluePendingListMock,
      clue.getClueSeaPoolListMock
    ]) {
      for (const row of list({ pageSize: 10000 }).list.filter(
        (item: any) => item.sourceType === 1
      )) {
        assert.equal(row.customerUnitName, auditById.get(row.id)?.customerUnitName)
        assert.equal(row.customerGrade, auditById.get(row.id)?.customerGrade)
      }
    }
    const rows = [
      ...clue.getCluePendingListMock({ pageSize: 10000 }).list,
      ...clue.getClueListMock({ pageSize: 10000 }).list
    ]
    for (const row of rows.filter((item) => item.sourceType !== 1)) {
      assert.ok(row.customerId, `线索 ${row.id} 缺少客户档案`)
      assert.equal(row.customerUnitName, customer.getCustomerNameByIdMock(row.customerId))
      assert.ok(row.customerGrade)
      assert.ok(row.customerUnitCode)
    }
    for (const id of [520, 532]) {
      const row = clue.getClueDetailMock(id)
      const source =
        row.sourceType === 3 ? contract.getContractDetailMock : bidding.getBiddingDetailMock
      assert.equal(row.customerId, source(row.sourceRefId).customerId)
      const matches = clue.getCluePendingListMock({
        customerUnitName: row.customerUnitName,
        pageSize: 10000
      })
      assert.ok(matches.list.some((item: { id: number }) => item.id === id))
    }
    const sources = [
      [clue.getClueListMock, clue.getClueDetailMock],
      [opportunity.getOpportunityListMock, opportunity.getOpportunityDetailMock],
      [bidding.getBiddingListMock, bidding.getBiddingDetailMock]
    ] as const
    for (const [list, detail] of sources) {
      const row = list({ page: 1, pageSize: 10000 }).list.find((r: any) => r.customerId)
      assert.ok(row, '存在关联客户的历史记录')
      const archive = customer.getCustomerDetailMock(row.customerId)
      assert.equal(detail(row.id).customerGrade, archive.customerGrade)
      assert.equal(
        list({ page: 1, pageSize: 10000 }).list.find((r: any) => r.id === row.id).customerGrade,
        archive.customerGrade
      )
      try {
        const changed = archive.customerGrade === 'A' ? 'B' : 'A'
        customer.updateCustomerMock(row.customerId, { customerGrade: changed })
        assert.equal(detail(row.id).customerGrade, changed)
        assert.equal(
          list({ page: 1, pageSize: 10000 }).list.find((r: any) => r.id === row.id).customerGrade,
          changed
        )
      } finally {
        customer.updateCustomerMock(row.customerId, { customerGrade: archive.customerGrade })
      }
    }
    assert.equal(customer.getCustomerGradeByIdMock(null), '')
    assert.equal(customer.getCustomerGradeByIdMock(99999999), '')
    const center = await vite.ssrLoadModule('/src/mock/approvalCenter/index.ts')
    const tasks = center.listApprovalCenterMock({
      view: 'pending',
      size: 1000,
      operatorId: 1
    }).records
    assert.ok(
      tasks.some((task: any) => task.customerId),
      '相关审批列表包含关联客户'
    )
    for (const task of tasks.filter((task: any) => task.customerId)) {
      assert.equal(
        task.customerGrade,
        customer.getCustomerDetailMock(task.customerId).customerGrade
      )
    }
    const platform = platforms.find((item: any) => item.status === 1)
    const anotherCustomer = approvedCustomers.find(
      (item: { id: number }) => item.id !== platform.customerId
    )
    // 平台URL、抓取关键词为服务端必填，用例统一带上，只验证客户单位口径
    const platformFields = { url: 'https://example.com', keywords: '测试关键词' }
    // 客户单位选填：不传客户单位可正常新增且客户为空；传入不存在的客户档案仍须报错
    assert.throws(
      () => crawler.addCrawlerPlatformMock({ ...platformFields, customerId: 99999999 }),
      /客户档案/
    )
    const withoutCustomer = crawler.addCrawlerPlatformMock({ ...platformFields })
    try {
      assert.equal(withoutCustomer.customerId, null)
      assert.equal(withoutCustomer.customerUnitName, '')
      assert.equal(withoutCustomer.customerGrade, '')
    } finally {
      crawler.deleteCrawlerPlatformMock(withoutCustomer.id)
    }
    assert.throws(
      () => crawler.updateCrawlerPlatformMock(platform.id, { customerId: 99999999 }),
      /客户档案/
    )
    const created = crawler.addCrawlerPlatformMock({
      ...platformFields,
      customerId: anotherCustomer.id
    })
    assert.equal(created.customerId, anotherCustomer.id)
    assert.equal(created.customerUnitName, anotherCustomer.name)
    try {
      const updated = crawler.updateCrawlerPlatformMock(platform.id, {
        customerId: anotherCustomer.id
      })
      assert.equal(updated.customerUnitName, anotherCustomer.name)
      assert.equal(updated.customerGrade, anotherCustomer.customerGrade)
      // 编辑客户单位后平台名称按新增同口径重记为新客户名称
      assert.equal(updated.name, anotherCustomer.name)
      // 清空客户单位：显式传 null 后解除关联，客户名称与等级一并清空，平台名称回落为平台URL
      const cleared = crawler.updateCrawlerPlatformMock(platform.id, { customerId: null })
      assert.equal(cleared.customerId, null)
      assert.equal(cleared.customerUnitName, '')
      assert.equal(cleared.customerGrade, '')
      assert.equal(cleared.name, platform.url)
      const ingested = clue.ingestCrawlerClueMock({
        platformId: platform.id,
        customerName: anotherCustomer.name
      })
      assert.equal(ingested.customerId, anotherCustomer.id)
      assert.equal(ingested.customerGrade, anotherCustomer.customerGrade)
      // 线索来源取平台入库时的名称：此时客户单位已清空，平台名称为平台URL
      assert.equal(ingested.source, cleared.name)
      const unmatched = clue.ingestCrawlerClueMock({
        platformId: platform.id,
        customerName: '尚未建档的公告发布单位'
      })
      assert.equal(unmatched.customerId, null)
    } finally {
      crawler.updateCrawlerPlatformMock(platform.id, { customerId: platform.customerId })
      crawler.deleteCrawlerPlatformMock(created.id)
    }
  } finally {
    await vite.close()
  }
})
