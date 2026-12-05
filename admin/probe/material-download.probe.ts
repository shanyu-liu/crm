// 标书材料库 + 证照借阅探针：标书材料不设借阅（全员直接预览/下载）；证照借阅审批通过且今天在借阅期内才可下载，管理员豁免
//
// 被测对象（mock @ts-nocheck 故静态检查零感知）：
//   1) canAccessLicense 纯判定：管理员豁免 / 非管理员四个条件（本人、已借出、起止含两端、证照匹配）
//   2) 材料列表不再派生 canDownload；材料借阅申请被拒
//   3) 证照端到端：非管理员视角申请→待审批不可下载→审批通过且在期内可下载；驳回不可下载

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const list = () =>
  (call('GET', '/admin/crm/bidding/material/list', { params: { page: 1, pageSize: 500 } }) as any)
    .list as any[]

/** 本地今天 YYYY-MM-DD（与被测实现同口径） */
function today() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 借阅权限按人员编号匹配（档案：张伟 205 / 李娜 207 / 王强 209 / 超级管理员 1）
const ZHANG = { id: 205, name: '张伟', isAdmin: false }
const LI = { id: 207, name: '李娜', isAdmin: false }
const ADMIN = { id: 1, name: '超级管理员', isAdmin: true }

const WANG = { id: 209, name: '王强', isAdmin: false }

/** 种子：证照1 王强 已借出 2026-08-03~08-08；证照2 张伟 待审批 08-10~08-15；证照3 李娜 已驳回 07-24~07-30 */
function probePure(can: (id: number, u?: any, t?: string) => boolean) {
  eq(can(1, ADMIN, '2000-01-01'), true, '管理员任意日期豁免')
  eq(can(99, ADMIN, '2000-01-01'), true, '管理员无借阅记录也豁免')
  eq(can(1, WANG, '2026-08-03'), true, '起始日当天可下载（含端点）')
  eq(can(1, WANG, '2026-08-05'), true, '期内可下载')
  eq(can(1, WANG, '2026-08-08'), true, '截止日当天可下载（含端点）')
  eq(can(1, WANG, '2026-08-02'), false, '起始日前一天不可下载')
  eq(can(1, WANG, '2026-08-09'), false, '截止日后一天不可下载')
  eq(can(1, LI, '2026-08-05'), false, '他人的借阅记录不放行')
  eq(can(2, WANG, '2026-08-05'), false, '借阅的是别的证照不放行')
  eq(can(2, ZHANG, '2026-08-12'), false, '待审批在期内也不放行')
  eq(can(3, LI, '2026-07-26'), false, '已驳回在期内也不放行')
  eq(can(1, { id: 999, name: '王强', isAdmin: false }, '2026-08-05'), false, '同名不同编号不放行')
  eq(can(1, { id: null, name: '王强', isAdmin: false }, '2026-08-05'), false, '无档案编号不放行')
}

/** 标书材料：列表不再带下载权限标记，借阅申请一律被拒 */
function probeMaterialFree(mod: any) {
  const rows = list()
  eq(rows.length > 0, true, '材料列表非空')
  eq(
    rows.every((r) => !('canDownload' in r)),
    true,
    '材料列表不再派生 canDownload（全员可预览/下载）'
  )
  eq(typeof mod.canDownloadMaterial, 'undefined', '材料下载判定函数已移除')
  const t = today()
  for (const data of [
    { materialId: rows[0].id, purpose: 'x', startDate: t, endDate: t },
    { targetType: 'material', targetId: rows[0].id, purpose: 'x', startDate: t, endDate: t }
  ]) {
    has(
      throws(() => call('POST', '/admin/crm/bidding/material/borrow/apply', { data })),
      '无需借阅',
      `材料借阅申请被拒（${data.targetType ? '显式类型' : '缺省类型'}）`
    )
  }
  const borrows = (
    call('GET', '/admin/crm/bidding/material/borrow/list', {
      params: { page: 1, pageSize: 500 }
    }) as any
  ).list as any[]
  eq(
    borrows.length > 0 && borrows.every((b) => b.targetType === 'license'),
    true,
    '借阅记录只剩证照借阅'
  )
  const matFiltered = (
    call('GET', '/admin/crm/bidding/material/borrow/list', {
      params: { targetType: 'material', page: 1, pageSize: 500 }
    }) as any
  ).list as any[]
  eq(matFiltered.length, 0, '按材料类型筛选借阅为空')
}

/** 证照借阅端到端：申请 → 待审批不可下载 → 通过且在期内可下载 → 过期不可下载；另一张驳回不可下载 */
function probeLicense(canLic: (id: number, u?: any, t?: string) => boolean) {
  const licRows = (
    call('GET', '/admin/crm/credit/license/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list as any[]
  eq(
    licRows.length > 0 && licRows.every((r) => typeof r.canDownload === 'boolean'),
    true,
    '证照列表每行派生 canDownload'
  )

  // 端到端：申请证照借阅 → 列表带借阅类型与证照编号 → 审批通过后可访问
  const t = today()
  const asUser = { id: 1, name: '超级管理员', isAdmin: false }
  // 种子里有超级管理员已借出、今天在期内的到期提醒借阅（证照 1-9、11），挑尚无可用借阅的证照，否则「不可下载」断言前提不成立
  const lic = licRows.find((r) => !canLic(r.id, asUser, t))
  eq(canLic(lic.id, asUser, t), false, '证照：申请前不可下载')
  const b = call('POST', '/admin/crm/bidding/material/borrow/apply', {
    data: { targetType: 'license', targetId: lic.id, purpose: '探针', startDate: t, endDate: t }
  }) as any
  eq(b.licenseName, lic.licenseName, '证照借阅快照证照名称')
  const licBorrows = (
    call('GET', '/admin/crm/bidding/material/borrow/list', {
      params: { targetType: 'license', page: 1, pageSize: 500 }
    }) as any
  ).list as any[]
  eq(
    licBorrows.every((r) => r.targetType === 'license' && r.targetTypeName === '资质证照'),
    true,
    '按借阅类型筛选只返回证照借阅'
  )
  eq(licBorrows.find((r) => r.id === b.id)?.licenseNo, lic.licenseNo, '证照借阅对象编号取证照编号')
  eq(canLic(lic.id, asUser, t), false, '证照：待审批不可下载')
  call('POST', `/admin/crm/bidding/material/borrow/approve/${b.id}`, { data: { pass: true } })
  eq(canLic(lic.id, asUser, t), true, '证照：审批通过且在期内可下载')
  eq(canLic(lic.id, asUser, '2999-01-01'), false, '证照：审批通过但已过期不可下载')

  const other = licRows.find((r) => r.id !== lic.id && !canLic(r.id, asUser, t))
  const b2 = call('POST', '/admin/crm/bidding/material/borrow/apply', {
    data: { targetType: 'license', targetId: other.id, purpose: '探针', startDate: t, endDate: t }
  }) as any
  call('POST', `/admin/crm/bidding/material/borrow/approve/${b2.id}`, {
    data: { pass: false, approveRemark: '不同意' }
  })
  eq(canLic(other.id, asUser, t), false, '证照：驳回不可下载')
}

/** 返回调用抛出的错误信息，未抛错返回空串 */
function throws(fn: () => unknown) {
  try {
    fn()
    return ''
  } catch (e: any) {
    return String(e?.message || e)
  }
}
const has = (msg: string, part: string, label: string) => eq(msg.includes(part), true, label)

/**
 * 服务端守卫（疑点 2/3/4/6/7/11/14）：均为抛错断言，除末尾删除两次外不改数据
 * 种子：材料6 待审核、材料8 已驳回、材料9/10 在回收站；借阅6 已借出（证照1）
 */
function probeGuards() {
  const M = '/admin/crm/bidding/material'
  const apply = (data: any) =>
    throws(() =>
      call('POST', `${M}/borrow/apply`, { data: { targetType: 'license', targetId: 1, ...data } })
    )
  const t = today()
  has(apply({ targetId: 9999, purpose: 'x', startDate: t, endDate: t }), '证照不存在', '证照不存在')
  has(apply({ purpose: ' ', startDate: t, endDate: t }), '借阅用途', '用途必填')
  has(apply({ purpose: 'x', startDate: '', endDate: t }), '使用时间', '使用时间必填')
  has(
    apply({ purpose: 'x', startDate: '2026-08-02', endDate: '2026-08-01' }),
    '不能晚于',
    '起始晚于结束被拒'
  )
  const audit = (id: number, data: any) => throws(() => call('POST', `${M}/audit/${id}`, { data }))
  has(audit(8, { pass: true }), '已被处理', '已驳回材料不能改判')
  has(audit(1, { pass: false, auditRemark: '再驳回' }), '已被处理', '已通过材料不能再驳回')
  has(audit(6, { pass: false, auditRemark: '  ' }), '驳回理由', '材料驳回理由必填')
  has(
    throws(() =>
      call('POST', `${M}/borrow/approve/6`, { data: { pass: false, approveRemark: 'x' } })
    ),
    '已被处理',
    '已借出的借阅不能改判'
  )
  has(
    throws(() => call('DELETE', `${M}/recycle/purge/1`)),
    '不在回收站',
    '正式库材料不能彻底删除'
  )
  has(
    throws(() => call('POST', `${M}/recycle/restore/1`, { data: { categoryId: 1 } })),
    '不在回收站',
    '正式库材料不能恢复'
  )
  const cat = (data: any) => throws(() => call('POST', `${M}/category/add`, { data }))
  has(cat({ name: '  ', parentId: null }), '不能为空', '分类名称必填')
  has(cat({ name: '三级', parentId: 5 }), '最多两级', '不能建第三级分类')
  has(cat({ name: '资质证书', parentId: 1 }), '同级已存在', '同级分类不重名')
  has(
    throws(() =>
      call('POST', `${M}/upload`, {
        data: { materialName: 'x', categoryId: 999, attachments: [{}] }
      })
    ),
    '所属分类',
    '上传校验分类存在'
  )
  const rows = list()
  eq(
    rows.every((r, i) => i === 0 || rows[i - 1].uploadTime >= r.uploadTime),
    true,
    '材料列表按上传时间倒序'
  )
  const kwRows = (
    call('GET', `${M}/list`, { params: { name: '  cmmi5 ', page: 1, pageSize: 50 } }) as any
  ).list
  eq(kwRows.length > 0, true, '材料搜索去空格且忽略大小写')
}

/** 删除两次：第二次被拒（放最后，会把一条材料移入回收站） */
function probeDeleteTwice() {
  const M = '/admin/crm/bidding/material'
  const target = list().find((r) => r.id !== 1 && r.id !== 4)
  call('DELETE', `${M}/delete/${target.id}`)
  has(
    throws(() => call('DELETE', `${M}/delete/${target.id}`)),
    '不能重复删除',
    '已删除材料不能再删'
  )
}

async function main() {
  reg = await boot()
  const mod: any = await import('@/mock/biddingMaterial')
  probePure(mod.canAccessLicense)
  probeMaterialFree(mod)
  probeLicense(mod.canAccessLicense)
  probeGuards()
  probeDeleteTwice()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 32) out(`[空跑警告] 断言数 ${asserted} < 32，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 32 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
