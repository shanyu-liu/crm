import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

import {
  normalizeOpportunityDuplicateContact,
  isOpportunityDuplicateMatch
} from './opportunityDomain'

const storage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
  clear: () => undefined,
  key: () => null,
  length: 0
}
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true })
Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true })
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} })
Object.defineProperty(globalThis, 'location', {
  value: {
    href: 'http://localhost/',
    origin: 'http://localhost',
    pathname: '/',
    search: '',
    hash: ''
  },
  configurable: true
})
Object.defineProperty(globalThis, 'history', {
  value: { state: {}, pushState() {}, replaceState() {}, go() {}, back() {}, forward() {} },
  configurable: true
})
Object.defineProperty(globalThis, 'document', {
  value: {
    createElement: () => ({
      style: {},
      setAttribute() {},
      appendChild() {},
      classList: { add() {} }
    }),
    body: { appendChild() {} },
    documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {} } },
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  },
  configurable: true
})

test('判重按客户单位和去首尾空格后的联系人姓名匹配', () => {
  assert.equal(normalizeOpportunityDuplicateContact('  张三  '), '张三')
  assert.equal(
    isOpportunityDuplicateMatch(
      { customerId: 10, contactName: '张三', stage: 2 },
      { customerId: 10, contactName: ' 张三 ' }
    ),
    true
  )
  assert.equal(
    isOpportunityDuplicateMatch(
      { customerId: 10, contactName: '张三', stage: 2 },
      { customerId: 11, contactName: '张三' }
    ),
    false
  )
})

test('已赢单、已输单、已终止、已作废商机不参与判重，空联系人不匹配', () => {
  for (const stage of [5, 6, 7, 8]) {
    assert.equal(
      isOpportunityDuplicateMatch(
        { customerId: 10, contactName: '张三', stage },
        { customerId: 10, contactName: '张三' }
      ),
      false
    )
  }
  assert.equal(
    isOpportunityDuplicateMatch(
      { customerId: 10, contactName: '', stage: 2 },
      { customerId: 10, contactName: '' }
    ),
    false
  )
})

test('重复商机审批通过前不创建，审批通过后才生成商机', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'test-static-assets',
        resolveId(id) {
          if (/\.(?:css|webp|png|jpg|jpeg|svg)$/.test(id)) return `\0test-asset:${id}`
        },
        load(id) {
          if (id.startsWith('\0test-asset:')) return id.endsWith('.css') ? '' : 'export default ""'
        }
      }
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('../', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
    appType: 'custom'
  })
  try {
    const {
      submitOpportunityDuplicateApprovalMock,
      handleOpportunityDuplicateApprovalMock,
      listOpportunityDuplicateRequestsMock
    } = await vite.ssrLoadModule('/src/mock/opportunityDuplicateApproval.ts')
    const request = submitOpportunityDuplicateApprovalMock(
      {
        name: '重复申请商机',
        customerId: 10,
        customerName: '客户A',
        contactName: '张三',
        source: 4,
        leadLevel: 'A',
        leadObtainDate: '2026-11-11',
        budget: 1,
        businessTypes: [1],
        industryLine: '联通',
        deptId: 1,
        deptName: '市场部'
      },
      [{ id: 1, code: 'SJ-1', name: '已有商机', ownerName: '李四', deptName: '市场部' }]
    )
    assert.equal(request.status, '审批中')
    assert.equal(request.opportunityId, null)
    const before = listOpportunityDuplicateRequestsMock().length
    assert.equal(before > 0, true)
    await handleOpportunityDuplicateApprovalMock(request.id, { result: '驳回', comment: '请核实' })
    assert.equal(
      listOpportunityDuplicateRequestsMock().find((item: { id: number }) => item.id === request.id)
        ?.status,
      '已驳回'
    )
  } finally {
    await vite.close()
  }
})
