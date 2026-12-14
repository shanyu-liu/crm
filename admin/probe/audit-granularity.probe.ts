// 操作日志颗粒度探针：引擎层（创建方式/无变化留痕/嵌套差异/导入来源/系统操作人）+ 登录登出 + 系统操作日志页查询
// mock 全 @ts-nocheck，口径写错 vue-tsc/eslint 查不出，必须实跑。
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const logsOf = (entityType: string, entityId: number | string) =>
  call('GET', '/admin/sys/audit-log/list', { params: { entityType, entityId } }) as any[]
const sysPage = (params: Record<string, any>) =>
  call('GET', '/admin/sys/audit-log/page', { params: { page: 1, pageSize: 100, ...params } })
const methodOf = (log: any) => log?.changes?.find((c: any) => c.field === 'createMethod')?.after

async function main() {
  reg = await boot()
  const audit: any = await import('@/mock/auditLog')
  const labels: any = await import('@/mock/auditFieldLabels')

  // ① 登录成功 / 失败 / 登出
  call('POST', '/admin/open/login', { data: { username: 'admin', password: '123456' } })
  let failed = false
  try {
    call('POST', '/admin/open/login', { data: { username: 'nobody', password: 'x' } })
  } catch {
    failed = true
  }
  ok(failed, '错误密码登录应抛错')
  call('POST', '/admin/open/logout')
  const sess = sysPage({ entityType: 'loginSession' }).list
  ok(
    sess.some((l: any) => l.summary.includes('登录成功')),
    '登录成功有日志'
  )
  const fail = sess.find((l: any) => l.summary.includes('登录失败'))
  ok(
    !!fail && fail.operator === '未登录' && fail.entityName === 'nobody',
    '登录失败：操作人=未登录，账号记在记录名'
  )
  let forged = false
  try {
    call('POST', '/admin/sys/audit-log/client', {
      data: { entityType: 'loginSession', summary: '伪造登录' }
    })
  } catch {
    forged = true
  }
  ok(forged, '前端不能上报登录日志')
  ok(!JSON.stringify(sess).includes('"x"'), '登录日志不含密码')
  const logout = sess.find((l: any) => l.summary.includes('退出登录'))
  ok(
    !!logout && logout.operator !== '' && logout.summary.includes(logout.operator),
    '登出日志记登出前的人'
  )

  // ①-b 账号停用也记登录失败（3.5.8.6-3）：停用的是账号绑定的人员档案
  const org: any = await import('@/mock/organization')
  const tryLogin = (username: string, password: string) => {
    try {
      call('POST', '/admin/open/login', { data: { username, password } })
      return ''
    } catch (e: any) {
      return String(e?.message || e)
    }
  }
  const failLogsOf = (account: string) =>
    sysPage({ entityType: 'loginSession' }).list.filter(
      (l: any) => l.entityName === account && l.summary.includes('登录失败')
    )
  org.updateUserStatusMock(214, 0)
  const disabledErr = tryLogin('user', '123456')
  ok(disabledErr.includes('账号已停用'), '档案停用后用正确密码登录应提示账号已停用')
  const disabledLog = failLogsOf('user').find((l: any) => l.summary.includes('账号已停用'))
  ok(!!disabledLog && disabledLog.operator === '未登录', '账号停用登录失败有日志，操作人=未登录')
  const wrongPwdErr = tryLogin('user', 'bad-pwd')
  ok(
    wrongPwdErr.includes('用户名或密码错误') && !wrongPwdErr.includes('停用'),
    '停用账号输错密码只报用户名或密码错误，不暴露停用状态'
  )
  org.updateUserStatusMock(214, 1)
  ok(tryLogin('user', '123456') === '', '档案重新启用后可正常登录')
  call('POST', '/admin/open/logout')

  // ①-c 验证码错误也记登录失败（3.5.8.6-3）：只在请求带验证码时校验，验证码一次性
  const captchaMod: any = await import('@/mock/captcha')
  const issueCaptcha = () => {
    const { captchaId, captchaImage } = captchaMod.mockGetCaptcha()
    const code = decodeURIComponent(captchaImage).match(/>(\d{4})</)?.[1] || ''
    return { captchaId, code }
  }
  const loginWith = (data: Record<string, any>) => {
    try {
      call('POST', '/admin/open/login', {
        data: { username: 'admin', password: '123456', ...data }
      })
      return ''
    } catch (e: any) {
      return String(e?.message || e)
    }
  }
  const c1 = issueCaptcha()
  ok(c1.code.length === 4, '验证码图片能解析出 4 位数字')
  const verifyOf = (captchaId: string, captchaCode: string) =>
    call('GET', '/api/captcha/verify', { params: { captchaId, captchaCode } })?.valid
  ok(verifyOf(c1.captchaId, c1.code) === true, '校验接口：正确验证码返回通过')
  ok(verifyOf(c1.captchaId, c1.code) === true, '校验接口：比对通过不作废')
  ok(verifyOf(c1.captchaId, '0000x') === false, '校验接口：错误验证码返回不通过')
  ok(verifyOf(c1.captchaId, c1.code) === false, '校验接口：比对失败即作废，不能再枚举')
  ok(
    verifyOf(issueCaptcha().captchaId, ['1234'] as any) === false,
    '校验接口：非字符串输入（数组）不能通过'
  )
  // 登录侧用新签发的验证码，避免与上面已作废的 c1 混在一起
  const c0 = issueCaptcha()
  const failCountBefore = failLogsOf('admin').length
  const wrongCaptchaErr = loginWith({ captchaId: c0.captchaId, captcha: '0000x' })
  ok(wrongCaptchaErr.includes('验证码错误'), '密码正确但验证码错误应提示验证码错误')
  const captchaLogs = failLogsOf('admin')
  ok(
    captchaLogs.length === failCountBefore + 1 &&
      captchaLogs.some((l: any) => l.summary.includes('验证码错误') && l.operator === '未登录'),
    '验证码错误登录失败有日志，操作人=未登录'
  )
  ok(
    loginWith({ captchaId: c0.captchaId, captcha: c0.code }).includes('验证码错误'),
    '验证码校验过一次即作废，同一张不能再用'
  )
  ok(
    loginWith({ captchaId: 'mock_captcha_forged', captcha: '1234' }).includes('验证码错误'),
    '未签发的验证码 ID 不能通过'
  )
  const c2 = issueCaptcha()
  ok(loginWith({ captchaId: c2.captchaId, captcha: c2.code }) === '', '正确验证码可正常登录')
  call('POST', '/admin/open/logout')
  call('POST', '/admin/open/login', { data: { username: 'admin', password: '123456' } })

  // ② 新增：运行时埋点带创建方式（缺省手工新增）
  const pos = call('POST', '/admin/sys/position/add', {
    data: { name: '探针职位A', code: 'PROBE_A', status: 1, sort: 99 }
  })
  const posId = pos?.id ?? pos
  const posCreate = logsOf('position', posId).find((l) => l.action === 'create')
  ok(!!posCreate, '新增职位有 create 日志')
  ok(
    methodOf(posCreate) === '手工新增',
    `新增明细首行为创建方式=手工新增，实际 ${methodOf(posCreate)}`
  )
  ok(posCreate?.changes?.[0]?.field === 'createMethod', '创建方式在明细首行')
  ok(/创建方式：手工新增/.test(posCreate?.summary || ''), '新增摘要写明创建方式')

  // ③ 批量导入来源：新增并入创建方式，非新增摘要前标注
  const reg2: any = await import('@/utils/http/mockRegistry')
  reg2.setMockRequestSource('批量导入')
  const pos2 = call('POST', '/admin/sys/position/add', {
    data: { name: '探针职位B', code: 'PROBE_B', status: 1, sort: 98 }
  })
  reg2.setMockRequestSource('')
  const pos2Create = logsOf('position', pos2?.id ?? pos2).find((l) => l.action === 'create')
  ok(
    methodOf(pos2Create) === '批量导入',
    `导入期间新增的创建方式=批量导入，实际 ${methodOf(pos2Create)}`
  )
  ok(!/【批量导入】/.test(pos2Create?.summary || ''), '新增不重复加【批量导入】前缀')

  // ④ 基线派生与手写种子的新增都带创建方式
  const anyBaseline = sysPage({ action: 'create', pageSize: 100 }).list
  ok(anyBaseline.length > 0, '系统日志页能查到新增日志')
  ok(
    anyBaseline.every((l: any) => !!methodOf(l)),
    '所有新增日志（种子/基线/运行时）都有创建方式'
  )

  // ⑤ recordUpdate：无变化默认留痕、keepEmpty:false 不记
  labels.registerEntityFields('position', { probeNested: '探针嵌套' })
  const before = audit.getAuditLogsMock({ entityType: 'position', entityId: posId }).length
  audit.recordUpdate('position', posId, '探针职位A', { name: 'a' }, { name: 'a' })
  const afterSame = audit.getAuditLogsMock({ entityType: 'position', entityId: posId })
  ok(afterSame.length === before + 1, '无变化保存默认仍记一条')
  ok(/内容无变化/.test(afterSame[0]?.summary || ''), '无变化日志摘要标明「内容无变化」')
  audit.recordUpdate(
    'position',
    posId,
    '探针职位A',
    { name: 'a' },
    { name: 'a' },
    { keepEmpty: false }
  )
  ok(
    audit.getAuditLogsMock({ entityType: 'position', entityId: posId }).length === before + 1,
    'keepEmpty:false 无变化不记'
  )

  // ⑥ 嵌套对象逐子字段出行
  const nested = audit.diffFields(
    'position',
    { probeNested: { a: 1, b: 2 } },
    { probeNested: { a: 1, b: 3, c: 4 } }
  )
  ok(nested.length === 2, `嵌套差异只出变化的子字段（期望2行），实际 ${nested.length}`)
  ok(
    nested.every((c: any) => c.label.startsWith('探针嵌套·')),
    '嵌套子字段标签带父字段名'
  )

  // ⑦ before/after 自动差异 + 系统操作人
  audit.recordAudit({
    entityType: 'position',
    entityId: posId,
    entityName: '探针职位A',
    action: 'status',
    summary: '探针状态变更',
    before: { name: '旧名' },
    after: { name: '新名' },
    operator: audit.SYSTEM_OPERATOR
  })
  const st = audit.getAuditLogsMock({ entityType: 'position', entityId: posId })[0]
  ok(
    st.changes.length === 1 && st.changes[0].before === '旧名' && st.changes[0].after === '新名',
    'before/after 自动出差异'
  )
  ok(st.operator === '系统', '系统动作操作人=系统')

  // ⑧ 前端上报：导出/导入汇总可查，伪造业务实体被拒
  call('POST', '/admin/sys/audit-log/client', {
    data: {
      entityType: 'dataExport',
      entityName: '客户档案',
      summary: '导出「客户档案」共 3 条',
      changes: [{ label: '数据·条数', after: '3' }]
    }
  })
  ok(
    sysPage({ entityType: 'dataExport' }).list.some((l: any) => l.entityName === '客户档案'),
    '导出日志可在系统日志页按模块查到'
  )
  let rejected = false
  try {
    call('POST', '/admin/sys/audit-log/client', {
      data: { entityType: 'contract', summary: '伪造' }
    })
  } catch {
    rejected = true
  }
  ok(rejected, '前端上报不允许伪造业务实体日志')

  // ⑨ 系统日志页：筛选与分页
  const all = sysPage({ pageSize: 20 })
  ok(all.pagination.total > 1000, `汇总总数应覆盖全系统基线（>1000），实际 ${all.pagination.total}`)
  const keys = all.list.map((l: any) => l.rowKey)
  ok(new Set(keys).size === keys.length, '行键全局唯一')
  const sorted = all.list.map((l: any) => l.createTime)
  ok(
    sorted.every((t: string, i: number) => i === 0 || sorted[i - 1] >= t),
    '按时间倒序'
  )
  // 操作人按档案编号精确匹配（D82）：先确认命中非空，避免空数组 every 恒真
  const opId = sysPage({}).list.find((l: any) => l.operatorId != null)?.operatorId
  ok(opId != null, '存在带操作人档案编号的日志')
  const byOperator = opId == null ? [] : sysPage({ operatorId: opId }).list
  ok(
    byOperator.length > 0 && byOperator.every((l: any) => l.operatorId === opId),
    '按操作人档案编号筛选'
  )
  // 反例：非法编号按未选处理、不存在的编号查无结果、编号为空的日志（「系统」等）不命中
  ok(sysPage({ operatorId: 'abc' }).pagination.total === all.pagination.total, '非法编号按未选')
  ok(sysPage({ operatorId: 999999 }).pagination.total === 0, '不存在的操作人编号查无结果')
  ok(!byOperator.some((l: any) => l.operatorId == null), '编号为空的日志不命中')
  ok(
    sysPage({}).list.every((l: any) => l.operator !== '系统' || l.operatorId == null),
    '「系统」操作人编号为 null'
  )
  // 固定操作人（D87）：operatorFixed=system/anonymous 只出对应且编号为空的日志；④ 段已写系统动作、① 段已写登录失败
  const bySystem = sysPage({ operatorFixed: 'system' })
  ok(
    bySystem.pagination.total > 0 &&
      bySystem.list.every((l: any) => l.operator === '系统' && l.operatorId == null),
    '选「系统」只出系统日志'
  )
  const byAnon = sysPage({ operatorFixed: 'anonymous' })
  ok(
    byAnon.pagination.total > 0 &&
      byAnon.list.every((l: any) => l.operator === '未登录' && l.operatorId == null),
    '选「未登录」只出未登录日志'
  )
  ok(
    !byOperator.some((l: any) => l.operator === '系统' || l.operator === '未登录'),
    '选人员时不混入「系统」「未登录」'
  )
  ok(
    sysPage({ operatorFixed: 'xyz' }).pagination.total === all.pagination.total,
    '固定操作人非法取值按未选'
  )
  ok(
    opId == null || sysPage({ operatorId: opId, operatorFixed: 'system' }).pagination.total === 0,
    '人员与固定项同传结果为空'
  )
  ok(
    sysPage({ action: 'delete' }).list.every((l: any) => l.action === 'delete'),
    '按操作类型筛选'
  )
  const d = sysPage({ startTime: '2026-01-01', endTime: '2026-01-31' }).list
  ok(
    d.every((l: any) => l.createTime >= '2026-01-01' && l.createTime <= '2026-01-31 23:59:59'),
    '按日期筛选'
  )

  // ⑨' 客户/关键人等走审批的编辑：无改动不生成审批单，但仍留痕
  const custList = call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 50 } })
  const cust = (custList?.list || []).find((c: any) => c.approvalStatus === '审批通过')
  ok(!!cust, '种子里有审批通过的客户')
  if (cust) {
    const n0 = logsOf('customer', cust.id).length
    const detail = call('GET', `/admin/crm/customer/detail/${cust.id}`)
    const res = call('PUT', '/admin/crm/customer/update', {
      data: { ...detail, approverId: 1, approverName: '超级管理员' }
    })
    ok(res?.pending === false, '无改动保存不转审批')
    const l = logsOf('customer', cust.id)
    ok(
      l.length === n0 + 1 && /内容无变化/.test(l[0].summary),
      '客户无改动保存记「保存（内容无变化）」'
    )
  }

  // ⑨'' 规则配置的初始记录：操作人系统 + 创建方式系统初始化，不能自相矛盾
  // 商机分配规则（assignRule）已移除，爬虫线索规则已并入线索分配规则，只剩 clueAssignRule 一份
  for (const t of [
    'clueAssignRule',
    'expiryClueRule',
    'biddingLossClueRule',
    'renewalWindowRule',
    'licenseExpiryRule',
    'biddingOpenRemindRule'
  ]) {
    const init = logsOf(t, 1).find((l) => l.action === 'create')
    ok(methodOf(init) === '系统初始化', `${t} 初始配置创建方式=${methodOf(init)}`)
  }

  // ⑨''' 拜访待办无改动保存也留痕
  const visits =
    call('GET', '/admin/crm/visit/list', { params: { page: 1, pageSize: 100 } })?.list || []
  let pendingTodo: any = null
  let todoVisit: any = null
  for (const v of visits) {
    const d = call('GET', `/admin/crm/visit/detail/${v.id}`)
    const t = (d?.todoList || []).find((x: any) => x.status === 'pending' && x.dueDate)
    if (t) {
      pendingTodo = t
      todoVisit = d
      break
    }
  }
  ok(!!pendingTodo, '种子里有待反馈的拜访待办')
  if (pendingTodo) {
    const n0 = logsOf('visit', todoVisit.id).length
    call('PUT', '/admin/crm/visit/todo/update', {
      data: {
        visitId: todoVisit.id,
        todoId: pendingTodo.id,
        content: pendingTodo.content,
        assigneeId: pendingTodo.assigneeId,
        dueDate: pendingTodo.dueDate
      }
    })
    const vl = logsOf('visit', todoVisit.id)
    ok(
      vl.length === n0 + 1 && /编辑待办（内容无变化）/.test(vl[0].summary),
      '拜访待办无改动保存记「编辑待办（内容无变化）」'
    )
  }

  // ⑨⁴ 角色授权按集合出增减；删菜单级联收回的角色权限有日志
  const roleList = call('GET', '/admin/sys/role/list', { params: { page: 1, pageSize: 50 } })
  const role =
    (roleList?.list || roleList || []).find((r: any) => (r.menuIds || []).length >= 2) ||
    (roleList?.list || roleList || [])[0]
  const oldMenus: number[] = call('GET', `/admin/sys/role/getMenus/${role.id}`) || []
  // 菜单列表是树：递归拍平后只取按钮（type=2），避免 addId 选中目录、删除时级联删掉整棵子树
  const flatMenus: any[] = []
  const walkMenus = (nodes: any[]) =>
    (nodes || []).forEach((n: any) => {
      flatMenus.push(n)
      walkMenus(n.children)
    })
  walkMenus(call('GET', '/admin/sys/menu/list') || [])
  const allMenus = flatMenus.filter((m: any) => m.type === 2).map((m: any) => m.id)
  const addId = allMenus.find((m: number) => !oldMenus.includes(m))
  const dropId = oldMenus[0]
  const nextMenus = [...oldMenus.filter((m) => m !== dropId), addId].reverse()
  call('POST', '/admin/sys/role/setMenus', { data: { roleId: role.id, menuIds: nextMenus } })
  const assign = logsOf('role', role.id)[0]
  ok(assign.changes.length === 2, `授权变更出「新增/移除」两行，实际 ${assign.changes.length}`)
  ok(/新增 1 项、移除 1 项/.test(assign.summary), `授权摘要写增减数：${assign.summary}`)
  call('POST', '/admin/sys/role/setMenus', {
    data: { roleId: role.id, menuIds: [...nextMenus].reverse() }
  })
  const reorder = logsOf('role', role.id)[0]
  ok(reorder.changes.length === 0 && /权限无变化/.test(reorder.summary), '只换顺序不算权限变更')
  call('DELETE', `/admin/sys/menu/delete/${addId}`)
  const cascade = logsOf('role', role.id)[0]
  ok(
    /因删除菜单/.test(cascade.summary) && cascade.changes[0]?.label === '移除菜单权限',
    '删菜单收回的角色权限留痕'
  )
  ok(!/菜单\d+/.test(cascade.changes[0]?.before || ''), '收回的权限显示菜单名称而非 id')

  // ⑨⁵ 联动规则日志显示字段名与可读条件
  const lk = call('POST', '/admin/sys/dict/linkage/add', {
    data: {
      menu: 'contract',
      subPage: 'contract_draft',
      subModule: 'delivery_support',
      name: '探针联动',
      targetPlacementId: null,
      action: 'show',
      logic: 'and',
      conditions: []
    }
  })
  call('PUT', '/admin/sys/dict/linkage/update', {
    data: { id: lk.id, conditions: [{ sourcePlacementId: 101, operator: 'eq', value: '是' }] }
  })
  const lkLog = logsOf('dictLinkageRule', lk.id)[0]
  const condRow = lkLog.changes.find((c: any) => c.label === '触发条件')
  ok(
    !!condRow && /等于「是」/.test(condRow.after) && !/[{}]/.test(condRow.after),
    `联动条件可读：${condRow?.after}`
  )
  ok(
    lkLog.changes.every((c: any) => c.label !== '目标字段'),
    '只改条件时不误报目标字段'
  )

  // ⑨⁶ 线索手动分配：操作类型「分配」，操作人为实际登录人，明细给出负责人前后值，系统日志页按「分配」可筛出
  const { mockClues } = await import('@/mock/clue')
  // 与 mock assignBlockReason 同口径：还要排除转商机审批锁定中的线索，否则分配被拒、探针崩溃
  const { isClueConvertLocked } = await import('@/mock/clueConvertApproval')
  const assignable = (mockClues as any[]).find(
    (c) =>
      !c.converted &&
      !isClueConvertLocked(c) &&
      c.validStatus !== 2 &&
      c.auditStatus !== 1 &&
      c.auditStatus !== 3
  )
  ok(!!assignable, '种子里有可分配的线索')
  if (assignable) {
    const users =
      call('GET', '/admin/sys/user/list', { params: { page: 1, pageSize: 100 } })?.list || []
    const target = users.find((u: any) => Number(u.status) === 1 && u.id !== assignable.ownerId)
    call('POST', '/admin/crm/clue/assign', { data: { id: assignable.id, ownerId: target.id } })
    const al = logsOf('clue', assignable.id)[0]
    ok(al.action === 'assign', `线索手动分配的操作类型=分配，实际 ${al.action}`)
    ok(
      al.operator === audit.getAuditOperator() && al.operator !== '系统',
      `分配操作人为实际登录人：${al.operator}`
    )
    ok(
      al.changes.some((c: any) => c.label === '负责人'),
      '分配明细带负责人前后值'
    )
    // 线索埋点的 entityName 取客户单位优先（与 mock/clue.ts 各 recordAudit 同口径），关键字按此构造
    const page = sysPage({
      entityType: 'clue',
      action: 'assign',
      keyword: assignable.customerUnitName || assignable.customerName
    }).list
    ok(
      page.some((l: any) => l.id === al.id),
      '系统操作日志页按「分配」能筛出线索分配'
    )
  }

  // ⑨⁷ 商机公海认领：同样归「分配」
  const seaOpps =
    call('GET', '/admin/crm/opportunity-sea/list', { params: { page: 1, pageSize: 50 } })?.list ||
    []
  const seaOpp = seaOpps.find((o: any) => !o.ownerId)
  ok(!!seaOpp, '公海里有可认领的商机')
  if (seaOpp) {
    call('POST', `/admin/crm/opportunity-sea/claim/${seaOpp.id}`)
    const cl = logsOf('opportunity', seaOpp.id)[0]
    ok(
      cl.action === 'assign' && /认领商机/.test(cl.summary),
      `商机认领操作类型=分配，实际 ${cl.action}`
    )
  }

  // ⑩ 创建方式取值正确（不只是「有这一行」）：按记录自身来源字段逐条核对基线
  const expectClue: Record<number, string> = {
    1: '系统自动生成（爬虫抓取）',
    2: '手工新增',
    3: '系统自动生成（合同到期）',
    4: '系统自动生成（投标未中标）'
  }
  const clueTypes = new Set<number>()
  for (const c of (mockClues as any[]).slice(0, 80)) {
    const create = logsOf('clue', c.id).find((l) => l.action === 'create')
    if (!create) continue
    clueTypes.add(Number(c.sourceType))
    ok(
      methodOf(create) === expectClue[Number(c.sourceType)],
      `线索 ${c.id} 来源${c.sourceType} 创建方式=${methodOf(create)}`
    )
  }
  ok(clueTypes.size >= 3, `线索样本须覆盖 ≥3 种来源，实际 ${clueTypes.size}`)
  // 商机种子数组未导出，走列表接口取（与页面同一口径）
  const oppList = call('GET', '/admin/crm/opportunity/list', { params: { page: 1, pageSize: 100 } })
  const fromClue = ((oppList?.list || []) as any[])
    .filter((o) => Number(o.source) === 5)
    .slice(0, 5)
  ok(fromClue.length > 0, '种子里有线索转化的商机')
  fromClue.forEach((o) => {
    const create = logsOf('opportunity', o.id).find((l) => l.action === 'create')
    ok(methodOf(create) === '线索转化', `商机 ${o.id} 来源线索转化，创建方式=${methodOf(create)}`)
  })
  const { mockContracts } = await import('@/mock/contract')
  const renewed = (mockContracts as any[]).filter((c) => c.renewSourceId != null).slice(0, 3)
  renewed.forEach((c) => {
    const create = logsOf('contract', c.id).find((l) => l.action === 'create')
    ok(methodOf(create) === '续签起拟', `续签合同 ${c.id} 创建方式=${methodOf(create)}`)
  })

  out(`audit-granularity: ${passed}/${asserted} passed`)
  if (asserted < 25) failures.push(`断言数 ${asserted} 过少，探针不可采信`)
  if (failures.length) {
    failures.forEach((f) => out('  FAIL ' + f))
    process.exit(1)
  }
}

main().catch((e) => {
  out('PROBE CRASH ' + (e?.stack || e))
  process.exit(1)
})
