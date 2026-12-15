// 探针入口：在 node 里实跑 mock 注册表
//
// 两条硬性约束（都是踩过的坑）：
// 1) 一切被测模块必须走 `await import()` 动态导入，不能用静态 import。
//    静态 import 会把探针自己插进 ESM 求值顺序，伪造出别的模块的 TDZ，
//    于是报出来的错根本不是被测代码的问题。
// 2) 必须先 await import('@/mock/index')，让 barrel 的副作用（mockRoute 注册、
//    registerEntityFields、registerAuditBaseline）真正执行，再取具体模块。
//    直接 import 单模块得到的 TDZ 是假象。

// node 24 里 navigator 只读，赋值会抛；先补齐浏览器全局再加载被测代码
function installBrowserShim() {
  const g = globalThis as any
  if (!g.window) g.window = g
  // window 指向 globalThis，而 globalThis 上没有 DOM 事件接口，vue-router 会直接调
  if (typeof g.addEventListener !== 'function') g.addEventListener = () => {}
  if (typeof g.removeEventListener !== 'function') g.removeEventListener = () => {}
  if (typeof g.dispatchEvent !== 'function') g.dispatchEvent = () => true
  if (!g.document) {
    g.document = {
      createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
      documentElement: { style: {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {} },
      body: { appendChild() {} },
      addEventListener() {},
      removeEventListener() {},
      querySelector: () => null
    }
  }
  if (!g.localStorage) {
    const store = new Map<string, string>()
    g.localStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k) : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear()
    }
  }
  if (!g.sessionStorage) g.sessionStorage = g.localStorage
  // axios 的 platform/common/utils.js 在模块求值期就读 location.href，缺了会在 import 阶段崩
  if (!g.location) {
    g.location = {
      href: 'http://localhost/',
      protocol: 'http:',
      host: 'localhost',
      hostname: 'localhost',
      origin: 'http://localhost',
      pathname: '/',
      search: '',
      hash: ''
    }
  }
  if (!g.window.location) g.window.location = g.location
  // vue-router 的 createWebHistory 在模块求值期读 history.state
  if (!g.history) {
    g.history = {
      state: {},
      length: 1,
      scrollRestoration: 'auto',
      pushState() {},
      replaceState() {},
      go() {},
      back() {},
      forward() {}
    }
  }
  if (!g.window.history) g.window.history = g.history
  if (!g.matchMedia) g.matchMedia = () => ({ matches: false, addEventListener() {} })
  // navigator 在 node 24 是只读 getter，只能 defineProperty 覆盖
  if (!g.navigator?.userAgent) {
    try {
      Object.defineProperty(g, 'navigator', {
        value: { userAgent: 'probe', language: 'zh-CN' },
        configurable: true
      })
    } catch {
      /* 已存在且不可配置时直接沿用 */
    }
  }
}

export async function boot() {
  installBrowserShim()
  // 先跑 barrel，确保副作用登记完成
  await import('@/mock/index')
  const registry = await import('@/utils/http/mockRegistry')
  return registry
}

/**
 * 客户新增/编辑已改为须审批（待生效变更）：测字段落库口径的探针提交后需代审通过才能读回新值。
 * 以超级管理员（id=1）把该客户名下全部审批中的单逐一通过。
 * @param call 探针自身的注册表调用函数
 * @param customerId 客户 id
 */
export function approveCustomerPending(
  call: (m: string, u: string, c?: any) => any,
  customerId: number
) {
  const flows = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'customer', entityId: customerId }
  }) as any[]
  flows
    .filter((f) => f.status === '审批中' && f.handleable)
    .forEach((f) =>
      call('POST', '/admin/sys/approval-flow/handle', {
        data: { id: f.id, result: '通过', operatorId: 1 }
      })
    )
}

/**
 * 合同提交审批前须过必填完整性校验（contractCompleteness）：探针手写的最小负载缺主体/部门/交付信息
 * 会被拦下。这里从种子里找一份必填齐全的已生效单项合同，取其可写字段作新建合同的基线负载，
 * 调用方只覆盖自己关心的字段即可。
 * @param call 探针自身的注册表调用函数
 * @param category 交付业务类别
 */
export async function completeContractBase(
  call: (m: string, u: string, c?: any) => any,
  category = '支撑型/自营型'
): Promise<Record<string, unknown>> {
  const { listContractMissingFields } = await import('@/mock/contractCompleteness')
  const { mockContracts } = await import('@/mock/contract')
  for (const c of mockContracts as any[]) {
    if (c.contractType !== '单项合同' || c.deliveryCategory !== category) continue
    const d = call('GET', `/admin/crm/contract/detail/${c.id}`)
    if (listContractMissingFields(d).length) continue
    const keys = [
      'signSubjectId',
      'signSubjectName',
      'handlerDeptIds',
      'deliveryDeptIds',
      'biddingId',
      'customerId',
      'customerName',
      'customerContact',
      'customerPhone',
      'marketUserId',
      'deliveryCategory',
      'deliveryInfo',
      // 新建合同须指定已启用的归档人（assertArchivist），基线一并带上
      'archivistId'
    ]
    const base: Record<string, unknown> = Object.fromEntries(keys.map((k) => [k, d[k]]))
    // 种子合同所挂项目后来可能改了状态，新建只能关联「已中标」的，换一个已中标项目
    const list = call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 9999 } })
    const won = (list?.list || []).find((b: any) => !b.voided && b.bidResult === '已中标')
    if (!won) throw new Error('种子里没有已中标的招投标项目，探针基线无法构造')
    base.biddingId = won.id
    return base
  }
  throw new Error(`种子里没有必填齐全的「${category}」单项合同，探针基线无法构造`)
}

/** 探针提交客户写操作时统一带上的审批人 */
export const PROBE_APPROVER = { approverId: 1, approverName: '超级管理员' }

export { installBrowserShim }
