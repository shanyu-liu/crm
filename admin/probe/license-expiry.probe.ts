// 证照到期提醒 + 证照类型存编码 + 字典项引用计数 探针
//
// 被测对象（全是运行时数据关系，mock 全 @ts-nocheck，四种静态检查零感知）：
//   1) 证照存字典项编码：列表派生名称、字典改名后自动跟随、按一级大类筛选能命中其下细类
//   2) 字典项引用计数实时计算：被引用禁删、禁改编码，未引用可删
//   3) 提醒规则：二级沿用一级、非法规则整表拒绝且不落半截
//   4) 到期待办：窗口内派给创建人、重复读不重派、续期关闭旧待办、删除证照关闭待办
//   6) 负责人：同时派给负责人、同一人只派一条、换人关闭旧待办、停用人员被拒
import { boot } from './entry'

let passed = 0
const failures: string[] = []
let asserted = 0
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
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
// boot 后才动态加载：切换登录人、按姓名反查人员档案编号
let auditMock: any
let orgMock: any
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 期望抛错：返回错误信息，未抛错返回空串 */
function throws(fn: () => unknown): string {
  try {
    fn()
    return ''
  } catch (e: any) {
    return String(e?.message || e || 'error')
  }
}

const licenses = () =>
  call('GET', '/admin/crm/credit/license/list', { params: { page: 1, pageSize: 9999 } })
    .list as any[]
const dictItems = () =>
  call('GET', '/admin/sys/dict/item/list', { params: { dictCode: 'licenseType' } }).list as any[]
const reminders = () => call('GET', '/admin/crm/reminder/list') as any[]
const licenseReminders = (id: number) =>
  reminders().filter((r) => r.sourceType === 'creditLicense' && r.sourceId === id)
const fmt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const daysFromNow = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return fmt(d)
}
/** 1) 存编码 + 派生名称 + 筛选 */
function checkCodeStorage() {
  const all = licenses()
  ok(all.length >= 30, `证照总数≥30（实际 ${all.length}）`)
  const codes = new Set(dictItems().map((it) => it.itemCode))
  eq(all.filter((l) => !codes.has(l.licenseType)).length, 0, '全部证照类型都是字典编码')
  eq(all.filter((l) => !l.licenseTypeName).length, 0, '全部证照都派生出类型名称')
  const l3 = all.find((l) => l.id === 3)
  eq(l3?.licenseType, 'lic_safety_construction', '证照3 存编码')
  eq(l3?.licenseTypeName, '安全生产许可证/建筑施工', '证照3 派生名称')
  eq(all.filter((l) => !l.creatorId).length, 0, '全部证照都有创建人 ID')
  eq(all.find((l) => l.id === 3)?.creatorId, 1, '证照3 创建人对齐为超级管理员 id=1')
  // 一级大类筛选命中其下全部细类，细类筛选只命中自身
  const safety = call('GET', '/admin/crm/credit/license/list', {
    params: { licenseType: 'lic_safety', page: 1, pageSize: 9999 }
  }).list as any[]
  const expectSafety = all.filter((l) => l.licenseType.startsWith('lic_safety')).length
  ok(expectSafety >= 3, `安全生产许可证样本≥3（实际 ${expectSafety}）`)
  eq(safety.length, expectSafety, '一级大类筛选命中全部细类')
  ok(
    safety.some((l) => l.licenseType === 'lic_safety_hazchem') &&
      safety.some((l) => l.licenseType === 'lic_safety_construction'),
    '一级大类筛选同时含两个细类'
  )
  const hazchem = call('GET', '/admin/crm/credit/license/list', {
    params: { licenseType: 'lic_safety_hazchem', page: 1, pageSize: 9999 }
  }).list as any[]
  ok(
    hazchem.length >= 1 && hazchem.every((l) => l.licenseType === 'lic_safety_hazchem'),
    '细类筛选只命中自身'
  )
  const detail = call('GET', '/admin/crm/credit/license/detail/3')
  eq(detail.licenseTypeName, '安全生产许可证/建筑施工', '详情接口派生名称')
  eq(detail.licenseStatus, '已过期', '详情接口带证照状态')
}

/** 2) 字典项引用计数、禁删、禁改编码、改名跟随、停用 */
function checkDictUsage() {
  const byCode = (c: string) => dictItems().find((it) => it.itemCode === c)
  const safety = byCode('lic_safety')
  ok(
    (safety?.referencedCount ?? 0) >= 3,
    `一级「安全生产许可证」引用数含下级（实际 ${safety?.referencedCount}）`
  )
  eq(safety?.referenced, 1, '一级被引用标记=1')
  const design = byCode('lic_qual_design')
  eq(design?.referencedCount, 0, '无证照使用的「设计资质」引用数=0')
  eq(design?.referenced, 0, '「设计资质」被引用标记=0（种子写死的值不再生效）')
  ok(
    throws(() => call('DELETE', `/admin/sys/dict/item/delete/${safety.id}`)).includes('条证照'),
    '被引用字典项禁删并提示条数'
  )
  ok(!!byCode('lic_safety'), '禁删后字典项仍在')
  const added = call('POST', '/admin/sys/dict/item/add', {
    data: {
      dictCode: 'licenseType',
      itemCode: 'lic_probe_tmp',
      itemName: '探针临时',
      parentItemId: null
    }
  })
  eq(
    throws(() => call('DELETE', `/admin/sys/dict/item/delete/${added.id}`)),
    '',
    '未引用字典项可删'
  )
  ok(!byCode('lic_probe_tmp'), '删除后字典项消失')
  const constr = byCode('lic_safety_construction')
  ok(
    throws(() =>
      call('PUT', '/admin/sys/dict/item/update', { data: { id: constr.id, itemCode: 'lic_x' } })
    ).includes('不可修改编码'),
    '被引用字典项禁改编码'
  )
  call('PUT', '/admin/sys/dict/item/update', { data: { id: constr.id, itemName: '建筑施工企业' } })
  eq(
    licenses().find((l) => l.id === 3)?.licenseTypeName,
    '安全生产许可证/建筑施工企业',
    '字典改名后旧证照名称跟随'
  )
  call('PUT', '/admin/sys/dict/item/update', { data: { id: constr.id, itemName: '建筑施工' } })
  // 停用：新证照不能选，旧证照改别的字段不受影响
  const hz = byCode('lic_safety_hazchem')
  call('PUT', '/admin/sys/dict/item/update-status', { data: { id: hz.id, status: 0 } })
  ok(
    throws(() =>
      call('POST', '/admin/crm/credit/license/add', {
        data: { licenseType: 'lic_safety_hazchem', licenseName: 'x', subjectId: 1 }
      })
    ).includes('已停用'),
    '停用类型不能用于新证照'
  )
  const l14 = licenses().find((l) => l.id === 14)
  eq(
    throws(() =>
      call('PUT', '/admin/crm/credit/license/update', {
        data: { ...l14, licenseName: '危险化学品经营许可证' }
      })
    ),
    '',
    '类型已停用的旧证照仍可编辑其他字段'
  )
  eq(
    licenses().find((l) => l.id === 14)?.licenseTypeName,
    '安全生产许可证/危化品经营',
    '停用类型仍显示名称'
  )
  call('PUT', '/admin/sys/dict/item/update-status', { data: { id: hz.id, status: 1 } })
  ok(
    throws(() =>
      call('POST', '/admin/crm/credit/license/add', {
        data: { licenseType: 'lic_nope', licenseName: 'x', subjectId: 1 }
      })
    ).includes('不存在'),
    '不存在的类型编码被拒'
  )
}
/** 规则树按 itemCode 拍平 */
function ruleMap() {
  const map = new Map<string, any>()
  const walk = (nodes: any[]) =>
    nodes.forEach((n) => {
      map.set(n.itemCode, n)
      walk(n.children || [])
    })
  walk(call('GET', '/admin/crm/credit/license-expiry-rule'))
  return map
}
/** 规则表整表提交（只改 patch 指定的行） */
function saveRules(patch: Record<string, { mode: string; advanceDays: number | null }>) {
  const rows = [...ruleMap().values()].map((n) => ({
    itemId: n.itemId,
    mode: n.mode,
    advanceDays: n.advanceDays,
    ...(patch[n.itemCode] || {})
  }))
  return call('PUT', '/admin/crm/credit/license-expiry-rule', { data: { rules: rows } })
}

/** 3) 提醒规则 */
function checkRules() {
  const m = ruleMap()
  eq(m.size, dictItems().length, '规则树覆盖全部证照类型')
  eq(m.get('lic_safety')?.effectiveDays, 90, '一级安全生产许可证 90 天')
  eq(m.get('lic_safety_construction')?.mode, 'inherit', '二级默认沿用上级')
  eq(m.get('lic_safety_construction')?.effectiveDays, 90, '二级沿用上级 90 天')
  eq(m.get('lic_business')?.effectiveDays, 30, '营业执照 30 天')
  ok(
    throws(() => saveRules({ lic_safety: { mode: 'inherit', advanceDays: null } })).includes(
      '一级'
    ),
    '一级类型沿用上级被拒'
  )
  ok(
    throws(() =>
      saveRules({
        lic_business: { mode: 'remind', advanceDays: 45 },
        lic_cert: { mode: 'remind', advanceDays: 0 }
      })
    ).includes('1-365'),
    '天数 0 被拒'
  )
  eq(ruleMap().get('lic_business')?.advanceDays, 30, '校验失败整表不落库（营业执照仍 30）')
  saveRules({ lic_safety_hazchem: { mode: 'remind', advanceDays: 10 } })
  eq(ruleMap().get('lic_safety_hazchem')?.effectiveDays, 10, '二级单独设置覆盖上级')
  eq(ruleMap().get('lic_safety_construction')?.effectiveDays, 90, '兄弟细类不受影响')
  saveRules({ lic_safety_hazchem: { mode: 'inherit', advanceDays: null } })
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'licenseExpiryRule', entityId: 1 }
  }) as any[]
  ok(
    logs.some((l) =>
      (l.changes || []).some(
        (c: any) => c.label === '安全生产许可证/危化品经营' && c.after === '提前 10 天提醒'
      )
    ),
    '规则调整记日志（按类型名称、可读文案）'
  )
}

// 证照新增服务端必填项（名称/编号/发证机关/归属主体/有效期/扫描件），各用例按需覆盖
const LIC_REQUIRED = {
  licenseNo: 'PROBE-001',
  issuer: '探针发证机关',
  // 发证日期为服务端必填（3.5.5.4-2）
  issueDate: '2020-01-01',
  validStart: '2020-01-01',
  licenseFile: '探针.pdf'
}

/** 4) 到期待办 */
function checkReminders() {
  // 证照3：2026-06-30 截止已过期，安许 90 天 → 派给创建人 id=1
  const r3 = licenseReminders(3)
  eq(r3.length, 1, '已过期证照3 派一条待办')
  eq(r3[0]?.assigneeId, 1, '待办派给创建人')
  eq(r3[0]?.type, '到期预警', '待办类型=到期预警')
  ok(String(r3[0]?.content).includes('已于 2026-06-30 过期'), '已过期文案')
  eq(licenseReminders(3).length, 1, '重复读取不重派')
  // 截止 2030 年的营业执照（证照10）不在窗口内
  eq(licenseReminders(10).length, 0, '窗口外证照不派')
  ok(
    reminders().filter((r) => r.sourceType === 'creditLicense').length >= 5,
    '种子派出≥5条到期待办'
  )
  // 证照到期待办只能靠续期/删除证照对账关闭（见 utils/reminderFeedbackSource），手动完成必须被拒
  ok(
    throws(() => call('POST', `/admin/crm/reminder/complete/${r3[0].id}`)).includes(
      '需提交对应业务反馈后自动关闭'
    ),
    '证照到期待办不能手动完成'
  )
  eq(
    licenseReminders(3).filter((r) => r.status === 1).length,
    1,
    '手动完成被拒后仍为一条待处理、不重派'
  )
  // 新增：10 天后到期 → 立即派、中优先级、派给创建人
  // 创建人由服务端取当前登录人（addLicenseMock 不采信请求体 creatorId），故以李娜登录后新增；
  // 李娜的档案编号按姓名反查，不写死
  const linaId = orgMock.getUserIdByNameMock('李娜')
  ok(linaId != null, '人员档案里有李娜')
  auditMock.setAuditOperator('李娜', null)
  const added = call('POST', '/admin/crm/credit/license/add', {
    data: {
      ...LIC_REQUIRED,
      licenseType: 'lic_safety_construction',
      licenseName: '探针证照',
      subjectId: 1,
      subjectName: '华能建设工程集团有限公司',
      validEnd: daysFromNow(10),
      // 伪造的创建人必须被忽略
      creatorId: 99,
      creatorName: '伪造创建人'
    }
  })
  auditMock.setAuditOperator('超级管理员', 1)
  eq(added.licenseTypeName, '安全生产许可证/建筑施工', '新增返回派生名称')
  const a1 = licenseReminders(added.id)
  eq(a1.length, 1, '新增窗口内证照立即派待办')
  eq(a1[0]?.assigneeId, linaId, '新增证照待办派给创建人（登录人李娜）')
  eq(a1[0]?.priority, 'medium', '剩 10 天（>7）为中优先级')
  // 续期到窗口外：旧待办关闭、不派新的
  call('PUT', '/admin/crm/credit/license/update', {
    data: { id: added.id, validEnd: daysFromNow(400), creatorId: 99 }
  })
  const a2 = licenseReminders(added.id)
  eq(a2.length, 1, '续期到窗口外不派新待办')
  eq(a2[0]?.status, 2, '续期后旧待办自动关闭')
  eq(licenses().find((l) => l.id === added.id)?.creatorId, linaId, '编辑不能改创建人')
  // 截止日改到窗口内另一天：派新待办，旧的保持关闭
  call('PUT', '/admin/crm/credit/license/update', {
    data: { id: added.id, validEnd: daysFromNow(20) }
  })
  const a3 = licenseReminders(added.id)
  eq(a3.length, 2, '新截止日在窗口内重新派')
  eq(a3.filter((r) => r.status === 1).length, 1, '只有一条待处理')
  // 截止日改走再改回原值：系统关闭的待办不能挡住重新派
  const back = daysFromNow(20)
  call('PUT', '/admin/crm/credit/license/update', {
    data: { id: added.id, validEnd: daysFromNow(30) }
  })
  call('PUT', '/admin/crm/credit/license/update', { data: { id: added.id, validEnd: back } })
  eq(
    licenseReminders(added.id).filter((r) => r.status === 1).length,
    1,
    '截止日改回原值后重新派待办'
  )
  // 只改类型、截止日不变：新类型不提醒 → 旧待办关闭
  saveRules({ lic_equipment: { mode: 'off', advanceDays: null } })
  call('PUT', '/admin/crm/credit/license/update', {
    data: { id: added.id, licenseType: 'lic_equip_crane' }
  })
  eq(
    licenseReminders(added.id).filter((r) => r.status === 1).length,
    0,
    '改成不提醒的类型后旧待办关闭'
  )
  saveRules({ lic_equipment: { mode: 'remind', advanceDays: 60 } })
  // 删除证照：未处理待办关闭
  call('DELETE', `/admin/crm/credit/license/delete/${added.id}`)
  eq(licenseReminders(added.id).filter((r) => r.status === 1).length, 0, '删除证照后待办关闭')
  // 规则改为不提醒：窗口内的新证照不派
  saveRules({ lic_cert: { mode: 'off', advanceDays: null } })
  const off = call('POST', '/admin/crm/credit/license/add', {
    data: {
      ...LIC_REQUIRED,
      licenseType: 'lic_cert_iso9001',
      licenseName: '探针认证',
      subjectId: 1,
      validEnd: daysFromNow(5),
      creatorId: 1
    }
  })
  eq(licenseReminders(off.id).length, 0, '不提醒类型不派')
  // 恢复提醒：保存规则时立即扫描派出
  saveRules({ lic_cert: { mode: 'remind', advanceDays: 60 } })
  eq(licenseReminders(off.id).length, 1, '恢复提醒后保存规则立即派')
  // 与开标提醒同口径：改为不提醒 / 调小天数移出窗口 → 未处理待办自动关闭；再恢复时重新派
  const pendingOf = (id: number) => licenseReminders(id).filter((r) => r.status === 1).length
  saveRules({ lic_cert: { mode: 'off', advanceDays: null } })
  eq(pendingOf(off.id), 0, '改为不提醒后未处理待办自动关闭')
  saveRules({ lic_cert: { mode: 'remind', advanceDays: 60 } })
  eq(pendingOf(off.id), 1, '再恢复提醒后重新派发')
  saveRules({ lic_cert: { mode: 'remind', advanceDays: 3 } })
  eq(pendingOf(off.id), 0, '调小天数移出窗口后待办自动关闭')
  saveRules({ lic_cert: { mode: 'remind', advanceDays: 60 } })
  eq(pendingOf(off.id), 1, '调回天数后重新派发')
  // 仍在窗口内的不受影响：营业执照等其他类型的已派待办保持待处理
  ok(
    reminders().some(
      (r) => r.sourceType === 'creditLicense' && r.status === 1 && r.sourceId !== off.id
    ),
    '其他仍在窗口内的证照待办不受影响'
  )
  // 审计：证照类型记名称
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'creditLicense', entityId: off.id }
  }) as any[]
  const created = logs.find((l) => l.action === 'create')
  ok(
    (created?.changes || []).some(
      (c: any) => c.label === '证照类型' && c.after === '认证证书/ISO9001质量管理'
    ),
    '新增日志证照类型记名称'
  )
}

/** 5) 截止日当天算有效、次日起过期（只比日期）；信用代码编辑也查重（排除自身） */
function checkDecisions() {
  const mk = (validEnd: string, name: string) =>
    call('POST', '/admin/crm/credit/license/add', {
      data: {
        ...LIC_REQUIRED,
        licenseType: 'lic_safety_construction',
        licenseName: name,
        subjectId: 1,
        validEnd,
        creatorId: 1
      }
    })
  const today = mk(daysFromNow(0), '探针当天截止')
  const yest = mk(daysFromNow(-1), '探针昨天截止')
  const status = (id: number) => call('GET', `/admin/crm/credit/license/detail/${id}`).licenseStatus
  eq(status(today.id), '有效', '截止日当天仍有效')
  eq(status(yest.id), '已过期', '截止日次日起已过期')
  eq(
    licenses().find((l) => l.id === today.id)?.licenseStatus,
    '有效',
    '列表状态与详情同口径（当天有效）'
  )

  const basics = call('GET', '/admin/crm/credit/basic/list', { params: { page: 1, pageSize: 999 } })
    .list as any[]
  const [b1, b2] = basics
  ok(!!b1 && !!b2 && !!b1.creditCode && !!b2.creditCode, '至少两条带信用代码的企业基础信息')
  const dup = throws(() =>
    call('PUT', '/admin/crm/credit/basic/update', {
      data: { id: b2.id, creditCode: ` ${String(b1.creditCode).toLowerCase()} ` }
    })
  )
  ok(
    dup.includes('已存在'),
    `编辑改成他人信用代码（去空格、忽略大小写）应拒绝（实际：${dup || '未抛错'}）`
  )
  eq(
    call('GET', '/admin/crm/credit/basic/list', { params: { page: 1, pageSize: 999 } }).list.find(
      (b: any) => b.id === b2.id
    )?.creditCode,
    b2.creditCode,
    '查重失败不改数据'
  )
  const self = throws(() =>
    call('PUT', '/admin/crm/credit/basic/update', {
      data: { id: b1.id, creditCode: b1.creditCode, remark: '探针编辑自身' }
    })
  )
  eq(self, '', '编辑保留自己的信用代码不算重复')
}

/** 6) 负责人：到期待办同时派给负责人；与创建人同一人只派一条；换人关闭旧待办；停用人员被拒 */
function checkOwner() {
  const zhangId = orgMock.getUserIdByNameMock('张伟')
  const wangId = orgMock.getUserIdByNameMock('王建国')
  const zhouId = orgMock.getUserIdByNameMock('周八')
  ok(zhangId != null && orgMock.isUserActiveMock(zhangId), '人员档案里有启用的张伟')
  ok(wangId != null && orgMock.isUserActiveMock(wangId), '人员档案里有启用的王建国')
  ok(zhouId != null && !orgMock.isUserActiveMock(zhouId), '人员档案里有已停用的周八')
  const pending = (id: number) => licenseReminders(id).filter((r) => r.status === 1)
  const update = (data: any) => call('PUT', '/admin/crm/credit/license/update', { data })
  // 登录人为超级管理员 id=1（创建人）；回传的负责人姓名必须被忽略
  const mk = (name: string, ownerId: unknown) =>
    call('POST', '/admin/crm/credit/license/add', {
      data: {
        ...LIC_REQUIRED,
        licenseType: 'lic_safety_construction',
        licenseName: name,
        subjectId: 1,
        validEnd: daysFromNow(15),
        ownerId,
        ownerName: '伪造负责人'
      }
    })
  const a = mk('探针负责人证照', zhangId)
  eq(a.ownerId, zhangId, '新增保存负责人')
  eq(a.ownerName, '张伟', '负责人姓名按档案取，不采信回传')
  const pa = pending(a.id)
  eq(pa.length, 2, '创建人、负责人各派一条')
  ok(
    pa.some((r) => r.assigneeId === 1) && pa.some((r) => r.assigneeId === zhangId),
    '待办分别派给创建人与负责人'
  )
  const b = mk('探针同一人', 1)
  eq(pending(b.id).length, 1, '负责人与创建人同一人只派一条')
  const c = mk('探针无负责人', null)
  eq(c.ownerId, null, '负责人留空存 null')
  eq(pending(c.id).length, 1, '无负责人只派创建人')
  // 换负责人：旧负责人待办关闭，新负责人立即收到
  update({ id: a.id, ownerId: wangId })
  const pa2 = pending(a.id)
  eq(pa2.length, 2, '换负责人后仍为两条待处理')
  ok(!pa2.some((r) => r.assigneeId === zhangId), '旧负责人待办关闭')
  ok(
    pa2.some((r) => r.assigneeId === wangId),
    '新负责人立即收到待办'
  )
  eq(licenses().find((l) => l.id === a.id)?.ownerName, '王建国', '换负责人后姓名按档案更新')
  // 停用人员不能指派
  ok(throws(() => mk('探针停用负责人', zhouId)).includes('已停用'), '新增指派停用人员被拒')
  ok(throws(() => update({ id: a.id, ownerId: zhouId })).includes('已停用'), '编辑换成停用人员被拒')
  eq(licenses().find((l) => l.id === a.id)?.ownerId, wangId, '被拒后负责人不变')
  eq(
    throws(() => update({ id: a.id, ownerId: wangId, issuer: '探针改发证机关' })),
    '',
    '负责人未变时保存其他字段正常'
  )
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'creditLicense', entityId: a.id }
  }) as any[]
  ok(
    logs.some((l) =>
      (l.changes || []).some(
        (ch: any) => ch.label === '负责人' && /^王建国（.+）$/.test(String(ch.after))
      )
    ),
    '换负责人记日志（姓名+工号）'
  )
  // 负责人停用即关：他名下未处理的到期待办立即关闭，创建人的不动；重新启用后再保存会补派
  orgMock.updateUserStatusMock(wangId, 0)
  const pa3 = pending(a.id)
  eq(pa3.length, 1, '负责人停用后其到期待办立即关闭')
  ok(pa3[0]?.assigneeId === 1, '负责人停用不误关创建人待办')
  orgMock.updateUserStatusMock(wangId, 1)
  update({ id: a.id, ownerId: wangId, issuer: '探针重新启用后保存' })
  ok(
    pending(a.id).some((r) => r.assigneeId === wangId),
    '负责人重新启用后补派待办'
  )
  // 编辑人员表单里改成停用，同样联动
  orgMock.updateUserMock(wangId, { status: 0 })
  eq(pending(a.id).length, 1, '编辑人员改为停用同样关闭负责人待办')
  orgMock.updateUserStatusMock(wangId, 1)
  // 清空负责人：只剩创建人的待办
  update({ id: a.id, ownerId: null })
  eq(pending(a.id).length, 1, '清空负责人后只剩创建人待办')
  ;[a, b, c].forEach((x) => call('DELETE', `/admin/crm/credit/license/delete/${x.id}`))
}

async function main() {
  reg = await boot()
  auditMock = await import('@/mock/auditLog')
  orgMock = await import('@/mock/organization')
  checkCodeStorage()
  checkDictUsage()
  checkRules()
  checkReminders()
  checkOwner()
  checkDecisions()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 断言全部无条件执行，总数固定 99；少于此数说明有分支提前崩出
  if (asserted < 99) out(`[空跑警告] 实际断言数 ${asserted} < 99，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 95 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
