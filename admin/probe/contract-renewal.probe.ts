// 合同续签/顺延/送审完整性/详情审批流可见 探针
//
// 覆盖 2026-11 一批修复：顺延接入「合同顺延」审批（通过回写顺延到期日期、驳回不改、审批结束可再发起）；
// 续签改为由原合同起拟一份新合同（renewSourceId，同一原合同可多次续签）；
// 提交审批按编排+联动规则核对必填；合同详情「审批流程」可见审批/作废/终止/顺延全部审批单。
// mock 全 @ts-nocheck，上述行为四种静态检查都查不出，必须实跑。

import { boot, completeContractBase } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')

function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let completeBase: Record<string, unknown> = {}

function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜错误文案不含「${includes}」：${msg}`)
    else passed++
  }
}

const POST = (url: string, data: unknown = {}) => call('POST', url, { data })
const detail = (id: number) => call('GET', `/admin/crm/contract/detail/${id}`)
const current = (id: number) => call('GET', `/admin/crm/contract/approval/current/${id}`)
const flows = (id: number) =>
  call('GET', '/admin/sys/approval-flow/list', { params: { entityType: 'contract', entityId: id } })
const renewals = (id: number) =>
  call('GET', '/admin/crm/contract/renewal/list', {
    params: { contractId: id, page: 1, pageSize: 100 }
  }).list

/** 发起顺延（原因满足 10 字） */
const extend = (id: number, newExpiryDate: string) =>
  POST('/admin/crm/contract/renewal/extend', {
    contractId: id,
    newExpiryDate,
    note: '探针顺延原因说明文字'
  })

/** 新建合同（未提交） */
function create(patch: Record<string, unknown> = {}): number {
  const res = POST('/admin/crm/contract/add', {
    ...completeBase,
    contractType: '单项合同',
    name: '探针续签合同',
    renewFlag: '新签',
    amount: 1000000,
    grossProfit: 100000,
    renewMode: '无',
    effectiveDate: '2026-01-01',
    expiryDate: '2026-12-31',
    terms: '服务内容：探针',
    ...patch
  })
  return typeof res === 'number' ? res : res?.id
}
/** 把在途审批逐节点处理完 */
function runApproval(id: number, result: '通过' | '驳回' = '通过') {
  let task = current(id)
  let guard = 0
  while (task && guard++ < 10) {
    POST(`/admin/crm/contract/approval/handle/${task.id}`, {
      result,
      comment: result === '驳回' ? '探针驳回' : ''
    })
    task = current(id)
  }
}
/** 新建并审批通过（已生效） */
function createEffective(patch: Record<string, unknown> = {}): number {
  const id = create(patch)
  POST(`/admin/crm/contract/submit-approval/${id}`)
  runApproval(id)
  return id
}

// ==================== 1. 送审完整性 ====================
function checkCompleteness() {
  // 缺主体/部门/交付信息的最小负载：能保存草稿，不能送审
  const res = POST('/admin/crm/contract/add', {
    contractType: '单项合同',
    name: '探针缺项合同',
    renewFlag: '新签',
    customerId: completeBase.customerId,
    amount: 1000,
    renewMode: '无',
    effectiveDate: '2026-01-01',
    expiryDate: '2026-12-31',
    deliveryCategory: '支撑型/自营型'
  })
  const id = typeof res === 'number' ? res : res?.id
  eq(detail(id).status, '未提交', '缺项合同可保存为未提交')
  let msg = ''
  throws(
    () => {
      try {
        POST(`/admin/crm/contract/submit-approval/${id}`)
      } catch (e: any) {
        msg = String(e?.message || e)
        throw e
      }
    },
    '缺项合同送审被拦',
    '合同信息不完整'
  )
  for (const label of ['我方合同主体', '合同经办部门', '交付部门', '市场人员']) {
    ok(msg.includes(label), `缺项提示列出「${label}」`)
  }
  // 关联招投标项目选「无」存为 null（不关联），是合法选择，送审完整性不判缺项
  ok(!msg.includes('关联招投标项目'), '缺项提示不列「关联招投标项目」（null 即选了「无」）')
  ok(msg.includes('交付信息-'), '缺项提示列出交付信息缺项')
  eq(detail(id).status, '未提交', '送审被拦后状态不变')
  eq(current(id), null, '送审被拦后不生成审批单')
  // 补齐后可送审
  call('PUT', '/admin/crm/contract/update', {
    data: { ...detail(id), ...completeBase, grossProfit: 100, terms: '服务内容：探针', id }
  })
  POST(`/admin/crm/contract/submit-approval/${id}`)
  eq(detail(id).status, '已提交', '补齐后可送审')
}

// ==================== 2. 顺延审批 ====================
function checkExtend() {
  const id = createEffective({ name: '探针顺延合同' })
  const before = detail(id)
  throws(() => extend(id, '2026-06-30'), '顺延日期不晚于当前到期日被拒', '须晚于')
  POST('/admin/crm/contract/renewal/extend', {
    contractId: id,
    newExpiryDate: '2027-06-30',
    note: '项目验收延后，申请顺延'
  })
  eq(detail(id).pendingAction, '顺延审批中', '发起顺延挂在审标记')
  eq(current(id)?.flowType, '合同顺延', '发起顺延生成合同顺延审批单')
  eq(renewals(id).find((r: any) => r.renewType === '顺延')?.status, '审批中', '顺延记录审批中')
  throws(() => extend(id, '2027-12-31'), '审批中不能再发起顺延', '审批中')
  // 详情审批流可见、可就地处理
  const f = flows(id).find((x: any) => x.category === '合同顺延')
  ok(!!f && f.status === '审批中' && f.handleable, '详情审批流可见顺延单且可处理')
  ok(String(f?.subject || '').includes('2027-06-30'), '顺延审批流摘要含新到期日期')
  runApproval(id, '驳回')
  const rejected = detail(id)
  eq(rejected.pendingAction ?? null, null, '驳回清在审标记')
  eq(rejected.extendedExpiryDate ?? null, before.extendedExpiryDate ?? null, '驳回不改顺延到期日期')
  eq(rejected.expiryDate, before.expiryDate, '驳回不改原结束日期')
  eq(renewals(id).find((r: any) => r.renewType === '顺延')?.status, '已驳回', '顺延记录回写已驳回')
  // 审批结束后可再次发起，通过回写
  POST('/admin/crm/contract/renewal/extend', {
    contractId: id,
    newExpiryDate: '2027-09-30',
    note: '重新申请顺延到期日期'
  })
  runApproval(id, '通过')
  const passedC = detail(id)
  eq(passedC.extendedExpiryDate, '2027-09-30', '通过回写顺延到期日期')
  eq(passedC.expiryDate, before.expiryDate, '通过不改原结束日期')
  eq(passedC.pendingAction ?? null, null, '通过清在审标记')
  const recs = renewals(id).filter((r: any) => r.renewType === '顺延')
  eq(recs.length, 2, '两次顺延各一条记录')
  const passedRec = recs.some((r: any) => r.status === '审批通过')
  ok(passedRec, '第二次顺延记录审批通过')
  // 再顺延须晚于已顺延日期
  throws(() => extend(id, '2027-08-31'), '再顺延须晚于已顺延日期', '2027-09-30')
  extendedId = id
}

// ==================== 2b. 顺延后列表/导出/筛选按有效到期日 ====================
let extendedId = 0
const PAGE_ALL = { page: 1, pageSize: 99999 }
async function checkExtendedDueDate() {
  const id = extendedId
  ok(id > 0, '[顺延到期] 顺延段已产出样本合同')
  const d = detail(id)
  eq(d.extendedExpiryDate, '2027-09-30', '[顺延到期] 样本已顺延至 2027-09-30')
  const q: any = await import('@/views/contract/list/filterQuery')
  const rules: any = await import('@/config/contractRules')
  const NEW_DUE = '2027-09-30'
  const range = (v: string) => ({ expiryRange: [v, v] })
  const listOf = (patch: Record<string, unknown>) => {
    const query = q.buildContractQuery({ ...q.createContractFilterForm(), ...patch })
    return call('GET', '/admin/crm/contract/list', { params: { ...query, ...PAGE_ALL } })
      .list as any[]
  }
  const ids = (list: any[]) => list.map((c) => c.id).sort()
  // 列表列：#col:expiryDate 与导出格式化器共用 contractDueDate
  eq(rules.contractDueDate(d), NEW_DUE, '[顺延到期] 列表到期日期列取顺延后日期')
  // 筛选：按新日期能命中，按原结束日期不再命中
  const hitNew = listOf(range(NEW_DUE))
  const hitNewIds = hitNew.map((c) => c.id)
  ok(hitNewIds.includes(id), '[顺延到期] 按新日期筛选命中')
  const hitOld = listOf(range(d.expiryDate))
  ok(!hitOld.some((c) => c.id === id), '[顺延到期] 按原结束日期筛选不再命中')
  // 全量口径：筛选命中集合 = 有效到期日落在区间内的合同
  const want = ids(listOf({}).filter((c) => rules.contractDueDate(c) === NEW_DUE))
  const got = ids(hitNew).join(',')
  eq(got, want.join(','), '[顺延到期] 筛选命中集合与有效到期日口径一致')
  // 导出：走页面同一导出组合式（列表列 + buildContractQuery），回读真实 xlsx 的到期日期列
  const { ref } = await import('vue')
  const { getFieldsByPlacement } = await import('@/api/dictionary')
  const exp: any = await import('@/views/contract/list/exportConfig')
  const loc = { menu: 'contract', subPage: 'contract_list', subModule: 'list_column' }
  const cols = (await getFieldsByPlacement(loc as any)).data?.list || []
  const form = { ...q.createContractFilterForm(), ...range(NEW_DUE) }
  const saved: { blob: Blob }[] = ((globalThis as any).__probeSaved ||= [])
  // 截获消息提示：node 里无 DOM，ElMessage 渲染会抛错，改为记录下来（同 import-export 探针）
  const ep: any = await import('element-plus')
  const msgs: string[] = []
  for (const t of ['success', 'warning', 'error', 'info']) {
    ep.ElMessage[t] = (p: unknown) =>
      msgs.push(`${t}:${typeof p === 'string' ? p : String((p as any)?.message ?? '')}`)
  }
  const before = saved.length
  await exp.useContractExport(form, ref(cols), ref([])).handleExport()
  ok(saved.length > before, `[顺延到期] 导出生成文件｜提示：${msgs.join('；')}`)
  if (saved.length > before) {
    const XLSX: any = await import('xlsx')
    const buf = new Uint8Array(await saved[saved.length - 1].blob.arrayBuffer())
    const wb = XLSX.read(buf, { type: 'array' })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const aoa: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })
    const header = aoa[0] || []
    const codeIdx = header.indexOf('合同编号')
    const dueIdx = header.indexOf('到期日期')
    ok(codeIdx >= 0 && dueIdx >= 0, '[顺延到期] 导出含合同编号与到期日期列')
    const row = aoa.slice(1).find((r) => r[codeIdx] === d.code)
    ok(!!row, '[顺延到期] 按新日期筛选的导出含样本合同')
    eq(row?.[dueIdx], NEW_DUE, '[顺延到期] 导出到期日期为顺延后日期')
    eq(aoa.length - 1, want.length, '[顺延到期] 导出行数与列表筛选一致')
  }
}

// ==================== 3. 续签 = 起拟新合同 ====================
function checkRenew() {
  const src = createEffective({ name: '探针续签原合同' })
  const draft = create({ name: '探针续签原合同（续签）', renewSourceId: src, renewFlag: '新签' })
  const d = detail(draft)
  eq(d.renewSourceId, src, '续签合同落原合同关联')
  eq(d.renewFlag, '续签', '续签合同新续固定为续签')
  eq(d.renewSourceName, '探针续签原合同', '续签合同派生原合同名称')
  const row = renewals(src).find((r: any) => r.renewType === '续签')
  eq(row?.renewContractId, draft, '原合同续签 Tab 出现续签合同行')
  eq(row?.status, '未提交', '续签行状态取续签合同状态')
  // 同一原合同可多次续签：已有未失效续签合同时仍可再起拟一份
  const second = create({ name: '第二份续签', renewSourceId: src })
  ok(Number(second) > 0, '同一原合同可多次续签')
  // 编辑不能改关联
  call('PUT', '/admin/crm/contract/update', { data: { ...detail(draft), renewSourceId: 99999 } })
  eq(detail(draft).renewSourceId, src, '编辑不能改续签关联')
  // 续签合同走普通合同审批
  POST(`/admin/crm/contract/submit-approval/${draft}`)
  eq(current(draft)?.flowType, '合同审批', '续签合同送合同审批')
  runApproval(draft, '通过')
  // 多份续签并存，按续签合同 id 取本条行
  const renewRow = renewals(src).find((r: any) => r.renewContractId === draft)
  eq(renewRow?.status, '审批通过', '续签行随合同审批通过')
  // 续签合同作废后可再续签
  POST(`/admin/crm/contract/apply-void/${draft}`, { voidReason: 1, voidReasonDesc: '探针作废' })
  runApproval(draft, '通过')
  eq(detail(draft).status, '合同作废', '续签合同作废')
  const again = create({ name: '再次续签', renewSourceId: src })
  ok(Number(again) > 0, '续签合同作废后可再次续签')
  // 未生效原合同不能续签
  const unsub = create({ name: '未生效原合同' })
  throws(() => create({ name: 'x', renewSourceId: unsub }), '未生效合同不能续签', '仅审批通过')
}

// ==================== 4. 详情审批流覆盖全部审批单 ====================
async function checkFlowsVisible() {
  const { listContractApprovalTasksMock } = await import('@/mock/contractFlow')
  const byContract = new Map<number, number>()
  for (const a of listContractApprovalTasksMock() as any[]) {
    byContract.set(a.contractId, (byContract.get(a.contractId) || 0) + 1)
  }
  let mismatch = 0
  const cats = new Set<string>()
  for (const [cid, n] of byContract) {
    const list = flows(cid)
    list.forEach((f: any) => cats.add(f.category))
    if (list.length !== n) mismatch++
  }
  ok(byContract.size > 20, `有审批单的合同样本充足（${byContract.size}）`)
  eq(mismatch, 0, '每份合同详情审批流条数 = 该合同审批单数')
  for (const c of ['合同审批', '合同作废', '合同终止', '合同顺延']) {
    ok(cats.has(c), `详情审批流覆盖「${c}」`)
  }
  ok(!cats.has('合同续期'), '静态演示「合同续期」已移除')
  // 作废单可在详情就地处理
  const id = createEffective({ name: '探针作废可见' })
  POST(`/admin/crm/contract/apply-void/${id}`, { voidReason: 1, voidReasonDesc: '探针' })
  const f = flows(id).find((x: any) => x.category === '合同作废' && x.status === '审批中')
  ok(!!f?.handleable, '作废单详情可见且可处理')
  if (f) {
    for (let i = 0; i < 5 && detail(id).status !== '合同作废'; i++) {
      const cur = flows(id).find((x: any) => x.category === '合同作废' && x.status === '审批中')
      if (!cur) break
      POST('/admin/sys/approval-flow/handle', { id: cur.id, result: '通过', operatorId: 1 })
    }
    eq(detail(id).status, '合同作废', '详情就地审批作废单生效')
  }
}

async function main() {
  reg = await boot()
  completeBase = await completeContractBase(call)
  for (const [name, fn] of [
    ['送审完整性', checkCompleteness],
    ['顺延审批', checkExtend],
    ['顺延后到期日期', checkExtendedDueDate],
    ['续签起拟', checkRenew],
    ['审批流可见', checkFlowsVisible]
  ] as const) {
    try {
      await fn()
    } catch (e: any) {
      failures.push(`[${name}段崩溃] ${e?.message || e}`)
    }
  }
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 40
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 40，本次结果不可采信`)
  if (failures.length) {
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length || empty ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
