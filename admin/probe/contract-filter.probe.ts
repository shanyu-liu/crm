// 合同列表扩展筛选探针
//
// 被测对象：筛选表单 → buildContractQuery → GET /admin/crm/contract/list 全链路。
// 为什么必须实跑：mock 全 @ts-nocheck，参数名写错、派生字段在 enrich 前过滤（拿到空值）、
// 0 值被当未筛选，vue-tsc / eslint 都查不出。
//
// 口径：每个筛选项从种子里取一个真实值，期望结果 = 未筛选全量（已 enrich）按同一谓词过滤，
// 与接口返回的 id 集合逐一比对；并要求期望集合「非空且少于全量」，否则该项判为样本不足。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const thinItems: string[] = []

function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}

const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let build: (f: any) => any
let createForm: () => any

function call(method: string, url: string, ctx: { params?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const unwrap = (res: any) => (res && 'data' in res && 'code' in res ? res.data : res)
const ALL = { page: 1, pageSize: 99999 }
const list = (params: any) =>
  unwrap(call('GET', '/admin/crm/contract/list', { params: { ...params, ...ALL } }))

let full: any[] = []

/** 单项筛选：patch 写进表单 → 走真实 buildContractQuery → 与谓词期望比对 */
function check(label: string, patch: Record<string, any>, pred: (c: any) => boolean) {
  const form = { ...createForm(), ...patch }
  const res = list(build(form))
  const got = (res?.list || []).map((c: any) => c.id).sort((a: number, b: number) => a - b)
  const expected = full
    .filter(pred)
    .map((c) => c.id)
    .sort((a, b) => a - b)
  eq(got.join(','), expected.join(','), `${label} 命中集合`)
  eq(res?.pagination?.total, expected.length, `${label} total`)
  if (!expected.length || expected.length >= full.length) {
    thinItems.push(`${label}（期望 ${expected.length}/${full.length}）`)
  }
}

/** 取第一条该字段非空的记录的值 */
const filled = (v: any) => v != null && v !== '' && !(Array.isArray(v) && !v.length)
const pick = (fn: (c: any) => any) => full.map(fn).find(filled)
const has = (field: any, kw: string) => String(field || '').includes(kw)
const day = (d: any) => String(d || '').slice(0, 10)
const sub = (s: string) => String(s).slice(1, Math.max(3, Math.ceil(String(s).length / 2)))

let deptTree: any[] = []
let completeKeys: (tree: any[], leaves: number[]) => number[]

/** 收集子树全部 id（含自身）与叶子 id */
function collect(node: any, all: number[], leaves: number[]) {
  all.push(node.id)
  if (node.children?.length) node.children.forEach((n: any) => collect(n, all, leaves))
  else leaves.push(node.id)
}

/**
 * 父部门勾选：模拟 ElTreeSelect 非严格模式只回传叶子 → completeDeptKeys 补齐 → 查询；
 * 期望命中「经办部门落在该子树内」的合同，含直接挂在父部门上的
 */
function probeParentDept() {
  const nodes: any[] = []
  const flat = (ns: any[]) => ns.forEach((n) => (nodes.push(n), flat(n.children || [])))
  flat(deptTree)
  const used = new Set(full.flatMap((c) => c.handlerDeptIds || []))
  const parent = nodes.find((n) => n.children?.length && used.has(n.id))
  eq(Boolean(parent), true, '种子存在挂在非叶子部门上的合同')
  if (!parent) return
  const all: number[] = []
  const leaves: number[] = []
  collect(parent, all, leaves)
  const keys = completeKeys(deptTree, leaves)
  eq(keys.includes(parent.id), true, '补齐结果含父部门自身')
  check('经办部门(勾父部门)', { handlerDeptIds: keys }, (c) =>
    (c.handlerDeptIds || []).some((id: number) => all.includes(id))
  )
}

function probeAll() {
  const pa = pick((c) => c.partyAContractNo)
  const paKey = sub(pa)
  check('甲方合同号', { partyAContractNo: paKey }, (c) => has(c.partyAContractNo, paKey))
  check('合同新续=续签', { renewFlag: '续签' }, (c) => c.renewFlag === '续签')
  check('客户类别', { customerCategory: '国企' }, (c) => c.customerCategory === '国企')
  const ss = pick((c) => c.signSubjectId)
  check('签订主体', { signSubjectId: ss }, (c) => c.signSubjectId === ss)
  const hd = pick((c) => c.handlerDeptIds)[0]
  check('经办部门', { handlerDeptIds: [hd] }, (c) => (c.handlerDeptIds || []).includes(hd))
  const dd = pick((c) => c.deliveryDeptIds)[0]
  check('交付部门', { deliveryDeptIds: [dd] }, (c) => (c.deliveryDeptIds || []).includes(dd))
  const mu = pick((c) => c.marketUserId)
  check('市场人员', { marketUserId: mu }, (c) => c.marketUserId === mu)
  const pm = pick((c) => c.projectManager)
  check('项目经理', { projectManager: pm }, (c) => String(c.projectManager || '').includes(pm))
  const cc = pick((c) => c.customerContact)
  check('客户经办人', { customerContact: cc }, (c) => String(c.customerContact || '').includes(cc))
  const bn = pick((c) => c.biddingName)
  check('招投标项目', { biddingName: bn }, (c) => String(c.biddingName || '').includes(bn))
  check('原件归档=是', { archiveOriginal: '是' }, (c) => (c.archiveOriginal || '否') === '是')
  check('扫描件归档=否', { archiveScan: '否' }, (c) => (c.archiveScan || '否') === '否')
  const pAct = pick((c) => c.pendingAction)
  check('在审流程', { pendingAction: pAct }, (c) => c.pendingAction === pAct)
  check('在审流程=无', { pendingAction: '无' }, (c) => !c.pendingAction)
  const vr = pick((c) => c.voidReason)
  check('作废原因', { voidReason: vr }, (c) => c.voidReason === vr)
  // 到期日期按有效到期日筛选：顺延审批通过的顺延到期日期优先（与列表列、导出同口径）
  const due = (c: any) => c.extendedExpiryDate || c.expiryDate
  const xd = pick(due)
  check('到期日期', { expiryRange: [xd, xd] }, (c) => day(due(c)) === xd)
  // 取一份已顺延的种子：按顺延后日期能命中，按原结束日期不命中（原结束日期与顺延日期不同时）
  const ext = full.find((c) => c.extendedExpiryDate && c.extendedExpiryDate !== c.expiryDate)
  if (ext) {
    const nd = day(ext.extendedExpiryDate)
    check('到期日期=顺延后日期', { expiryRange: [nd, nd] }, (c) => day(due(c)) === nd)
    const od = day(ext.expiryDate)
    const res = list(build({ ...createForm(), expiryRange: [od, od] }))
    eq(
      (res?.list || []).some((c: any) => c.id === ext.id),
      false,
      '已顺延合同按原结束日期不命中'
    )
  } else thinItems.push('到期日期=顺延后日期（种子无已顺延合同）')
  // 组合：原始字段 + 派生字段同时生效
  check(
    '组合 续签+国企',
    { renewFlag: '续签', customerCategory: '国企' },
    (c) => c.renewFlag === '续签' && c.customerCategory === '国企'
  )
  probeParentDept()
  // 派生筛选走 enrich 分支后分页仍正确
  const paged = unwrap(
    call('GET', '/admin/crm/contract/list', {
      params: { ...build({ ...createForm(), customerCategory: '国企' }), page: 1, pageSize: 2 }
    })
  )
  const soeCount = full.filter((c) => c.customerCategory === '国企').length
  eq(paged?.list?.length, Math.min(2, soeCount), '派生筛选分页条数')
  eq(typeof paged?.list?.[0]?.customerCode, 'string', '派生筛选分支返回已 enrich 记录')
}

async function main() {
  reg = await boot()
  // 取页面实际使用的同一份映射（exportConfig 只是转出，直接引它会拖进 file-saver）
  const cfg: any = await import('@/views/contract/list/filterQuery')
  build = cfg.buildContractQuery
  createForm = cfg.createContractFilterForm
  completeKeys = cfg.completeDeptKeys
  deptTree = unwrap(call('GET', '/admin/sys/department/tree')) || []
  full = list(build(createForm()))?.list || []

  probeAll()

  out(`合同全量：${full.length}`)
  out(`断言：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (thinItems.length)
    out(`样本不足（期望集合为空或等于全量，筛选失效时无法区分）：${thinItems.join('；')}`)
  // 期望集合为空或等于全量的项无法证明筛选生效，按空跑处理
  const thin = asserted < 35 || full.length < 20 || thinItems.length > 0
  if (thin) out('[空跑警告] 断言数或样本不足，本次结果不可采信')
  if (failures.length) {
    out('失败明细：')
    failures.slice(0, 30).forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length || thin ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
