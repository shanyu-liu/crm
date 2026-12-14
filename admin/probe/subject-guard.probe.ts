// 合同主体 / 投标单位主体疑点修复探针（3.5.8.4-1/2/3/4/7、3.5.8.5-1/3/4/5）
// mock 全 @ts-nocheck，静态检查查不出校验与引用口径，必须实跑；断言数低于阈值判空跑不可采信
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(a: unknown, e: unknown, label: string) {
  ok(a === e, `${label}｜期望=${String(e)} 实际=${String(a)}`)
}
function throws(fn: () => unknown, re: RegExp, label: string) {
  try {
    fn()
    ok(false, `${label}｜应抛错未抛`)
  } catch (err: any) {
    ok(re.test(String(err?.message ?? err)), `${label}｜报错文案=${err?.message}`)
  }
}
function noThrow(fn: () => unknown, label: string) {
  try {
    fn()
    ok(true, label)
  } catch (err: any) {
    ok(false, `${label}｜意外报错=${err?.message}`)
  }
}
async function rejects(p: Promise<unknown>, re: RegExp, label: string) {
  try {
    await p
    ok(false, `${label}｜应失败未失败`)
  } catch (err: any) {
    ok(re.test(String(err?.message ?? err)), `${label}｜报错文案=${err?.message}`)
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url }) as any
}
const CS = '/admin/crm/contract-subject'
const BU = '/admin/crm/bidding-unit-subject'
const BIZ_CODE_RE = /^ZT-\d{6}-\d{4,}-\d$/
// 短调用：合同主体（cs*）与投标单位主体（bu*）的增改删查
const csAdd = (data: any) => () => call('POST', `${CS}/add`, { data })
const csUpd = (data: any) => () => call('PUT', `${CS}/update`, { data })
const csDel = (id: number) => () => call('DELETE', `${CS}/delete/${id}`)
const buAdd = (data: any) => () => call('POST', `${BU}/add`, { data })
const buUpd = (data: any) => () => call('PUT', `${BU}/update`, { data })
const buDel = (id: number) => () => call('DELETE', `${BU}/delete/${id}`)
const csAll = () => call('GET', `${CS}/list`, { params: { page: 1, pageSize: 9999 } }).list
const buList = (q: any = {}) =>
  call('GET', `${BU}/list`, { params: { page: 1, pageSize: 9999, ...q } }).list

// ==================== 3.5.8.4-1：合同主体服务端校验 ====================
async function probeContractSubjectValidate() {
  const base = { registerPlace: '浙江省杭州市', status: 1 }
  const LEN = /^合同主体名称长度为2-100个字符$/
  throws(csAdd({ ...base }), /^请输入合同主体名称$/, 'CS新增名称必填')
  throws(csAdd({ ...base, subjectName: '  ' }), /^请输入合同主体名称$/, 'CS新增名称纯空格')
  throws(csAdd({ ...base, subjectName: '甲' }), LEN, 'CS新增名称过短')
  throws(csAdd({ ...base, subjectName: '甲'.repeat(101) }), LEN, 'CS新增名称过长')
  throws(csAdd({ subjectName: '探针主体A' }), /^请输入注册地$/, 'CS新增注册地必填')
  throws(csAdd({ ...base, subjectName: '杭州佐依' }), /^合同主体名称已存在$/, 'CS新增名称重名')
  const a = csAdd({ ...base, subjectName: ' 探针主体A ' })()
  eq(a.subjectName, '探针主体A', 'CS新增名称去首尾空格')
  throws(csUpd({ id: a.id, subjectName: '' }), /^请输入合同主体名称$/, 'CS编辑名称必填')
  throws(csUpd({ id: a.id, subjectName: '甲' }), LEN, 'CS编辑名称过短')
  throws(csUpd({ id: a.id, registerPlace: '' }), /^请输入注册地$/, 'CS编辑注册地必填')
  throws(csUpd({ id: a.id, subjectName: '杭州佐依' }), /^合同主体名称已存在$/, 'CS编辑改成他人名称')
  noThrow(csUpd({ id: a.id, subjectName: '探针主体A', remark: 'x' }), 'CS编辑保留自身名称不判重')
  // 批量导入：名称长度由编排 validation 预校验；系统内重名在提交时由服务端拦
  const cs = await import('@/views/system-config/contract-subject/importConfig')
  const { validateField } = await import('@/composables/useExcelImport')
  const fields = await cs.loadSubjectImportFields()
  const nameField = fields.find((f: any) => f.prop === 'subjectName')
  ok(!!nameField, '样本：CS导入有名称列')
  eq(nameField?.rules?.minLength, 2, 'CS导入名称最短2')
  eq(nameField?.rules?.maxLength, 100, 'CS导入名称最长100')
  if (nameField) {
    ok(!!validateField(nameField, '甲').error, 'CS导入名称过短被拦')
    ok(!!validateField(nameField, '甲'.repeat(101)).error, 'CS导入名称过长被拦')
    eq(validateField(nameField, '甲乙').error, '', 'CS导入名称2字通过')
  }
  const dup = cs.submitSubjectRow({ subjectName: '杭州佐依', registerPlace: '杭州', status: 1 })
  await rejects(dup, /合同主体名称已存在/, 'CS导入系统内重名提交失败')
  csDel(a.id)()
}

// ==================== 3.5.8.4-3 / 3.5.8.4-4：数据项代码缺省、实际操作人 ====================
async function probeContractSubjectDefaults() {
  const { setAuditOperator } = await import('@/mock/auditLog')
  // 直调 handler 不过接口权限守卫，可临时换成无档案的探针操作员，验证创建人/修改人取实际操作人
  setAuditOperator('探针操作员', null)
  try {
    const a = csAdd({ subjectName: '探针主体B', registerPlace: '上海' })()
    eq(a.dataCode, '探针主体B', 'CS新增数据项代码缺省为名称')
    eq(a.creatorName, '探针操作员', 'CS创建人为实际操作人')
    eq(a.updaterName, '探针操作员', 'CS修改人为实际操作人')
    ok(BIZ_CODE_RE.test(a.code), `CS新增编号格式｜${a.code}`)
    eq(csUpd({ id: a.id, dataCode: '' })().dataCode, '探针主体B', 'CS编辑清空数据项代码保存为名称')
    csDel(a.id)()
    const b = buAdd({ subjectName: '探针投标单位B' })()
    eq(b.creatorName, '探针操作员', 'BU创建人为实际操作人')
    call('PUT', `${BU}/update-status`, { data: { id: b.id, status: 0 } })
    const after = buList().find((x: any) => x.id === b.id)
    eq(after?.updaterName, '探针操作员', 'BU启停修改人为实际操作人')
    buDel(b.id)()
  } finally {
    // 恢复登录会话：探针操作员无人员档案，后续经 http 层的提交会被接口权限守卫拦下
    await loginProbeSession()
  }
  // 批量导入经 http 请求层提交，须在已登录会话下进行
  const cs = await import('@/views/system-config/contract-subject/importConfig')
  const r: any = await cs.submitSubjectRow({ subjectName: '探针主体C', registerPlace: '上海' })
  const row = r?.data ?? r
  eq(row?.dataCode, '探针主体C', 'CS导入数据项代码缺省为名称（与表单同口径）')
  if (row?.id) csDel(row.id)()
}
// ==================== 3.5.8.4-2 / 3.5.8.5-1：引用保护挂到正确档案 ====================
async function probeReferenceGuard() {
  const { getBiddingRowsForMockAudit } = await import('@/mock/bidding')
  const { mockContracts } = await import('@/mock/contract')
  const biddings = (getBiddingRowsForMockAudit() as any[]).filter((b) => !b.merged)
  const byBidder = (name: string) => biddings.filter((b) => b.bidderUnit === name).length
  const byContract = (id: number) => mockContracts.filter((c: any) => c.signSubjectId === id).length
  const csList = csAll()
  const bus = buList()
  // 合同主体：与投标单位同名、但无收入合同引用的主体，删除/改名不再被招投标误拦
  const csFree = csList.find((s: any) => byBidder(s.subjectName) > 0 && byContract(s.id) === 0)
  ok(!!csFree, '样本：存在与投标单位同名且无合同引用的合同主体')
  if (csFree) {
    const oldName = csFree.subjectName
    noThrow(csUpd({ id: csFree.id, subjectName: `${oldName}探针` }), 'CS同名投标单位不再拦改名')
    csUpd({ id: csFree.id, subjectName: oldName })()
  }
  // 合同主体被收入合同引用：删除提示只列合同，不再带招投标；改名放行（合同按 ID 引用）
  const csUsed = csList.find((s: any) => byContract(s.id) > 0)
  ok(!!csUsed, '样本：存在被合同引用的合同主体')
  if (csUsed) {
    const re = new RegExp(`^该合同主体已被 ${byContract(csUsed.id)} 份合同引用，仅可停用$`)
    throws(csDel(csUsed.id), re, 'CS被合同引用禁删且只列合同')
    const renamed = `${csUsed.subjectName}探针`
    noThrow(csUpd({ id: csUsed.id, subjectName: renamed }), 'CS被合同引用可改名')
    csUpd({ id: csUsed.id, subjectName: csUsed.subjectName })()
  }
  // 投标单位主体：被招投标引用（含作废项目）时禁删、禁改名
  const buUsed = bus.find((s: any) => byBidder(s.subjectName) > 0)
  ok(!!buUsed, '样本：存在被招投标引用的投标单位主体')
  if (buUsed) {
    const n = byBidder(buUsed.subjectName)
    const delRe = new RegExp(`^该投标单位主体已被 ${n} 个招投标项目引用，仅可停用$`)
    const renRe = new RegExp(`^该投标单位主体已被 ${n} 个招投标项目引用，不可改名$`)
    throws(buDel(buUsed.id), delRe, 'BU被招投标引用禁删')
    throws(buUpd({ id: buUsed.id, subjectName: `${buUsed.subjectName}探针` }), renRe, 'BU禁改名')
    const same = { id: buUsed.id, subjectName: buUsed.subjectName, remark: buUsed.remark }
    noThrow(buUpd(same), 'BU被引用时不改名可保存')
  }
  const voided = biddings.find((b) => b.voided && b.bidderUnit)
  const voidTarget = voided && bus.find((s: any) => s.subjectName === voided.bidderUnit)
  if (voidTarget) throws(buDel(voidTarget.id), /仅可停用/, 'BU作废项目也算引用')
  // 无引用的投标单位主体可改名、可删除
  const fresh = buAdd({ subjectName: '探针投标单位D' })()
  noThrow(buUpd({ id: fresh.id, subjectName: '探针投标单位E' }), 'BU无引用可改名')
  noThrow(buDel(fresh.id), 'BU无引用可删除')
  // 字段定义说明
  const { biddingFields } = await import('@/mock/dict/fields/bidding')
  const bidderDef = (biddingFields as any[]).find((f) => f.dictCode === 'bidderUnit')
  eq(bidderDef?.remark, '我方参与本次投标的单位主体，取自投标单位主体', '投标单位字段说明')
  // 3.5.8.5-2：字段定义占位与页面一致
  eq(bidderDef?.placeholder, '请选择投标单位主体', '投标单位字段占位与页面一致')
}

// ==================== 3.5.8.4-7 / 3.5.8.5-4：导入「停用」不再存成启用 ====================
const STATUS_CASES: [string, number][] = [
  ['停用', 0],
  ['启用', 1],
  ['', 1]
]
async function probeImportStatus() {
  const { validateField } = await import('@/composables/useExcelImport')
  const cs = await import('@/views/system-config/contract-subject/importConfig')
  const csStatus = (await cs.loadSubjectImportFields()).find((f: any) => f.prop === 'statusText')
  ok(!!csStatus, '样本：CS导入有启用状态列')
  for (const [text, want] of STATUS_CASES) {
    const payload: any = { statusText: csStatus ? validateField(csStatus, text).value : undefined }
    cs.enrichSubjectRow(payload, {} as any)
    eq(payload.status, want, `CS导入「${text || '未填'}」→${want}`)
    ok(!('statusText' in payload), `CS导入改写后删 statusText（${text || '未填'}）`)
  }
  const bu = await import('@/views/system-config/bidding-unit-subject/importConfig')
  // 3.5.8.5-6：导入字段跟随「投标单位主体信息」编排，启用状态列改写为 statusText 枚举
  const buFields = await bu.loadBiddingUnitSubjectImportFields()
  const buStatus = buFields.find((f: any) => f.prop === 'statusText')
  ok(!!buStatus, '样本：BU导入有启用状态列（编排派生）')
  ok(
    buFields.some((f: any) => f.prop === 'subjectName' && f.required),
    'BU导入名称列必填（编排派生）'
  )
  for (const [text, want] of STATUS_CASES) {
    const payload: any = { statusText: buStatus ? validateField(buStatus, text).value : undefined }
    bu.enrichBiddingUnitSubjectRow(payload, {} as any)
    eq(payload.status, want, `BU导入「${text || '未填'}」→${want}`)
    ok(!('statusText' in payload), `BU导入改写后删 statusText（${text || '未填'}）`)
  }
  // 端到端：停用行落库为停用
  const name = '探针投标单位F'
  const payload: any = {
    subjectName: name,
    statusText: validateField(buStatus as any, '停用').value
  }
  bu.enrichBiddingUnitSubjectRow(payload, {} as any)
  await bu.submitBiddingUnitSubjectRow(payload)
  const saved = buList({ biddingSubjectName: name })[0]
  eq(saved?.status, 0, 'BU导入停用行落库为停用')
  eq(saved?.dataCode, name, 'BU导入数据项代码缺省为名称')
  if (saved) buDel(saved.id)()
}
// ==================== 3.5.8.5-3：投标主体编号为业务编号 + 服务端名称校验 ====================
async function probeBiddingUnitCode() {
  const { buildBizCode } = await import('@/utils/businessCode')
  const list = buList()
  ok(list.length >= 5, '样本：投标单位主体非空')
  ok(
    list.every((s: any) => BIZ_CODE_RE.test(s.code)),
    'BU种子编号全为业务编号格式'
  )
  const derived = list.every((s: any) => s.code === buildBizCode('subject', s.id, s.createTime))
  ok(derived, 'BU编号由(前缀,id,创建时间)派生')
  eq(new Set(list.map((s: any) => s.code)).size, list.length, 'BU编号不重复')
  const csCodes = new Set(csAll().map((s: any) => s.code))
  ok(
    list.every((s: any) => !csCodes.has(s.code)),
    'BU编号不与合同主体撞号'
  )
  const one = list[0]
  const hit = buList({ code: one.code.toLowerCase() })
  ok(
    hit.some((s: any) => s.id === one.id),
    'BU按编号筛选（不区分大小写）'
  )
  ok(one.code !== String(one.id) && one.code.startsWith('ZT-'), 'BU编号列不再是数字主键')
  eq(buList({ code: 'ZT-190001' }).length, 0, 'BU编号筛选不匹配时为空')
  const fresh = buAdd({ subjectName: '探针投标单位G', code: 'X-1' })()
  ok(BIZ_CODE_RE.test(fresh.code), `BU新增编号系统生成｜${fresh.code}`)
  const upd = buUpd({ id: fresh.id, code: 'X-2', dataCode: '' })()
  eq(upd.code, fresh.code, 'BU编辑不可改编号')
  eq(upd.dataCode, '探针投标单位G', 'BU编辑清空数据项代码保存为名称')
  const LEN = /^投标主体名称长度为2-100个字符$/
  throws(buAdd({ subjectName: '甲' }), LEN, 'BU新增名称过短')
  throws(buAdd({ subjectName: '甲'.repeat(101) }), LEN, 'BU新增名称过长')
  throws(buUpd({ id: fresh.id, subjectName: '甲' }), LEN, 'BU编辑名称过短')
  buDel(fresh.id)()
}
// ==================== 3.5.8.5-5：导出走通用规则 ====================
async function probeBiddingUnitExport() {
  const ep: any = await import('element-plus')
  const msgs: { type: string; text: string }[] = []
  for (const t of ['success', 'warning', 'error', 'info']) {
    ep.ElMessage[t] = (p: unknown) =>
      msgs.push({ type: t, text: typeof p === 'string' ? p : String((p as any)?.message ?? '') })
  }
  const XLSX: any = await import('xlsx')
  const saved: { name: string; blob: Blob }[] = ((globalThis as any).__probeSaved ||= [])
  const cfg = await import('@/views/system-config/bidding-unit-subject/exportConfig')
  const { getBiddingUnitSubjectList } = await import('@/api/biddingUnitSubject')
  const { fetchAllPages } = await import('@/utils/http/pagination')
  const { getSystemAuditLogsMock } = await import('@/mock/auditLog')
  const logQuery = { entityType: 'dataExport', page: 1, pageSize: 9999 }
  const logCount = () => getSystemAuditLogsMock(logQuery).pagination?.total ?? 0
  // 3.5.8.5-6：导出列由列表编排列派生，探针按页面口径拉 subject_list 编排列
  const { ref } = await import('vue')
  const { getFieldsByPlacement } = await import('@/api/dictionary')
  const placed = await getFieldsByPlacement({
    menu: 'system_config',
    subPage: 'sys_bidding_unit_subject',
    subModule: 'subject_list'
  })
  const listCols = (placed.data?.list || [])
    .filter((c: any) => c.nodeType === 'column' && c.status !== 0 && c.visible !== 0)
    .sort((a: any, b: any) => (a.orderNum || 0) - (b.orderNum || 0))
  ok(listCols.length >= 5, `样本：BU列表编排列非空｜${listCols.length}`)
  const tags = { status: { '1': { label: '启用' }, '0': { label: '停用' } } }
  // 字段配置隐藏任意一列，导出仍保留（导出默认保留全部业务列）
  const hidden = ref<string[]>(listCols.slice(-1).map((c: any) => c.dataKey || c.dictCode))
  const exportOf = (q: any) =>
    cfg.useBiddingUnitSubjectExport(
      () => fetchAllPages((p) => getBiddingUnitSubjectList({ ...q, ...p })),
      ref(listCols as any),
      hidden,
      tags
    )
  const logsBefore = logCount()
  const before = saved.length
  await exportOf({}).handleExport()
  eq(saved.length, before + 1, 'BU导出生成文件')
  const file = saved[saved.length - 1]
  ok(String(file?.name || '').startsWith('投标单位主体列表'), `BU导出文件名｜${file?.name}`)
  const wb = XLSX.read(new Uint8Array(await file.blob.arrayBuffer()), { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as any[][]
  // 表头 = 列表编排列表头（含被隐藏的最后一列），与列表字段/顺序一致
  const labels = listCols
    .filter((c: any) => c.columnFormat !== 'index')
    .map((c: any) => c.columnLabel || c.dictName)
    .join('|')
  eq(aoa[0].join('|'), labels, 'BU导出列与列表编排列一致（不随字段配置隐藏）')
  const si = aoa[0].indexOf('启用状态')
  const rows = aoa.slice(1)
  ok(
    rows.every((r) => r[si] === '启用' || r[si] === '停用'),
    'BU导出启用状态为中文'
  )
  ok(
    rows.every((r) => BIZ_CODE_RE.test(String(r[0]))),
    'BU导出编号为业务编号'
  )
  const success = msgs.some((m) => m.type === 'success' && /^已导出 \d+ 条数据$/.test(m.text))
  ok(success, 'BU导出成功提示')
  await new Promise((r) => setTimeout(r, 0))
  eq(logCount(), logsBefore + 1, 'BU导出记一条导出日志')
  // 无数据：提示且不出文件
  const n = saved.length
  await exportOf({ biddingSubjectName: '不存在的探针名' }).handleExport()
  eq(saved.length, n, 'BU无数据不导出空表')
  const warned = msgs.some((m) => m.type === 'warning' && m.text === '暂无可导出的数据')
  ok(warned, 'BU无数据提示')
}

/**
 * 以超管身份建立登录会话：经 http 请求层的提交要过接口权限守卫，未登录会被拦成「当前未登录」。
 * 与 syncSessionOperatorName 同口径按档案编号取当前姓名，不依赖账号密码
 */
async function loginProbeSession() {
  const { setAuditOperator } = await import('@/mock/auditLog')
  const { getUserNameByIdMock } = await import('@/mock/organization')
  const { SUPER_ADMIN_ID } = await import('@/mock/currentUser')
  setAuditOperator(String(getUserNameByIdMock(SUPER_ADMIN_ID)), SUPER_ADMIN_ID)
}

async function main() {
  reg = await boot()
  await loginProbeSession()
  // http 错误分支用自动导入的全局 ElMessage，探针打包没有该全局，补一个空桩
  const g = globalThis as any
  g.ElMessage ||= Object.assign(() => {}, { success() {}, warning() {}, error() {}, info() {} })
  const steps: [string, () => unknown][] = [
    ['合同主体校验', probeContractSubjectValidate],
    ['缺省与操作人', probeContractSubjectDefaults],
    ['引用保护', probeReferenceGuard],
    ['导入启用状态', probeImportStatus],
    ['投标主体编号', probeBiddingUnitCode],
    ['投标主体导出', probeBiddingUnitExport]
  ]
  for (const [name, fn] of steps) {
    try {
      await fn()
    } catch (e: any) {
      failures.push(`[${name}] 崩溃：${e?.stack || e}`)
    }
  }
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 70) failures.push(`断言数 ${asserted} 低于 70，判空跑`)
  out(`通过：${passed} 失败：${failures.length} 断言：${asserted}`)
  process.exit(failures.length ? 1 : 0)
}
main()
