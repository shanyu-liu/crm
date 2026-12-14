// 拜访操作权限探针片段（用户 2026-12-08 口径），由 visit-scope.probe.ts 调用：
//   - 编辑/删除/修改可见范围/布置待办/废弃待办：只有申请人本人；上级只能查看
//   - 填写待办反馈：只有该待办负责人（按人员编号）
//   - 待办负责人可只读查看自己负责的待办所在的拜访（含「仅自己可见」、不在数据范围内的），只能反馈本人待办
//   - 导出：超时状态为中文、附件大小为 KB；导入与服务端：拜访日期不早于 14 天、字段长度按表单上限

type Ctx = { call: any; audit: any; org: any; ok: (c: boolean, l: string) => void }

/** 执行 fn 并断言抛错且信息含 pattern */
function rejects(ok: Ctx['ok'], fn: () => unknown, pattern: string, label: string) {
  try {
    fn()
    ok(false, `${label}｜未被拒绝`)
  } catch (e: any) {
    ok(String(e?.message).includes(pattern), `${label}｜提示=${e?.message}`)
  }
}

/** 以指定身份执行，结束后切回超管 */
function as<T>(audit: any, org: any, id: number, fn: () => T): T {
  audit.setAuditOperator(org.getUserNameByIdMock(id), id)
  try {
    return fn()
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}

/** 挑选申请人 A、其部门负责人（上级）S、与 A 无上下级关系的负责人 O */
function pickActors(org: any) {
  const users = (org.getUserListMock({ status: 1, pageSize: 9999 }).list || []) as any[]
  const named = users.filter((u) => u.id !== 1 && org.uniqueUserIdByName(u.name) === u.id)
  for (const a of named) {
    // 上级：按组织上下级判定找一个（getUserDepartmentMock 不带负责人，不能从部门取）
    const s = named.find((u) => org.isUserSubordinateMock(u.id, a.id))?.id
    if (s == null) continue
    const o = named.find(
      (u) =>
        u.id !== a.id &&
        u.id !== s &&
        !org.isUserSubordinateMock(u.id, a.id) &&
        !org.isUserSubordinateMock(a.id, u.id)
    )
    if (o) return { A: a.id as number, S: Number(s), O: o.id as number }
  }
  return null
}

export async function probeVisitPermissions({ call, audit, org, ok }: Ctx): Promise<string> {
  const actors = pickActors(org)
  ok(!!actors, '权限｜找到申请人/上级/无关负责人三个身份')
  if (!actors) return '无样本'
  const { A, S, O } = actors
  const today = new Date().toISOString().slice(0, 10)
  const due = `${today.slice(0, 4)}-12-31 18:00`
  const base = {
    visitDate: today,
    customerId: 2,
    customerName: '探针权限客户',
    visitMethod: '电话'
  }
  const add = (data: any) => call('POST', '/admin/crm/visit/add', { data: { ...base, ...data } })
  const detail = (id: number) => call('GET', `/admin/crm/visit/detail/${id}`)
  const listIds = () => {
    const res = call('GET', '/admin/crm/visit/list', { params: { page: '1', pageSize: '10000' } })
    return new Set((res.list || []).map((v: any) => Number(v.id)))
  }
  // 越权写操作：断言被拒且提示含指定文案
  const deny = (method: string, url: string, data: any, pattern: string, label: string) =>
    rejects(ok, () => call(method, url, data === undefined ? {} : { data }), pattern, label)
  const todoOf = (v: any, assigneeId: number) =>
    (v.todoList || []).find((t: any) => Number(t.assigneeId) === assigneeId)

  // 申请人 A 新建三条：V1 本人及上级可见（待办派给 O 和 A）；V2 仅自己可见（待办派给 O）；V3 仅自己可见（只派给 A）
  const [V1, V2, V3] = as(audit, org, A, () => [
    add({
      communication: '探针：上级可见',
      todoList: [
        { content: '探针O待办', assigneeId: O, dueDate: due },
        { content: '探针A待办', assigneeId: A, dueDate: due }
      ]
    }),
    add({
      visibility: 'private',
      communication: '探针：私密含O待办',
      todoList: [
        { content: '探针O私密待办', assigneeId: O, dueDate: due },
        { content: '探针S私密待办', assigneeId: S, dueDate: due }
      ]
    }),
    add({
      visibility: 'private',
      communication: '探针：私密不含O',
      todoList: [{ content: '探针A私密待办', assigneeId: A, dueDate: due }]
    })
  ])
  ok(!!V1?.id && !!V2?.id && !!V3?.id, '权限｜申请人新增三条样本拜访')

  // 申请人本人：可管理，反馈只限本人负责的待办
  as(audit, org, A, () => {
    const d = detail(V1.id)
    ok(d.canEdit === true, '权限｜申请人 canEdit=true')
    ok(todoOf(d, A)?.canFeedback === true, '权限｜申请人可反馈本人负责的待办')
    ok(todoOf(d, O)?.canFeedback === false, '权限｜申请人不可反馈他人负责的待办')
    rejects(
      ok,
      () =>
        call('POST', '/admin/crm/visit/todo/feedback', {
          data: { visitId: V1.id, todoId: todoOf(d, O).id, feedback: 'x' }
        }),
      '仅待办负责人可填写反馈',
      '权限｜申请人填写他人待办反馈被拒'
    )
  })

  // 上级 S：能看到 V1，但所有写操作都被拒
  as(audit, org, S, () => {
    ok(listIds().has(V1.id), '权限｜上级列表能看到下属拜访')
    const d = detail(V1.id)
    ok(d.canEdit === false && d.canChangeVisibility === false, '权限｜上级 canEdit=false')
    ok(
      (d.todoList || []).every((t: any) => t.canFeedback === false),
      '权限｜上级对下属待办 canFeedback 全为 false'
    )
    const oTodo = todoOf(d, O)
    deny(
      'PUT',
      '/admin/crm/visit/update',
      { id: V1.id, communication: '上级改' },
      '仅申请人本人可编辑该拜访记录',
      '权限｜上级编辑被拒'
    )
    deny(
      'DELETE',
      `/admin/crm/visit/delete/${V1.id}`,
      undefined,
      '仅申请人本人可删除该拜访记录',
      '权限｜上级删除被拒'
    )
    deny(
      'PUT',
      '/admin/crm/visit/visibility',
      { id: V1.id, visibility: 'private' },
      '仅申请人本人可修改可见范围',
      '权限｜上级修改可见范围被拒'
    )
    deny(
      'POST',
      '/admin/crm/visit/todo/add',
      { visitId: V1.id, content: '上级布置', assigneeId: S, dueDate: due },
      '仅申请人本人可布置待办',
      '权限｜上级布置待办被拒'
    )
    deny(
      'POST',
      '/admin/crm/visit/todo/discard',
      { visitId: V1.id, todoId: oTodo.id },
      '仅申请人本人可废弃待办',
      '权限｜上级废弃待办被拒'
    )
    deny(
      'POST',
      '/admin/crm/visit/todo/feedback',
      { visitId: V1.id, todoId: oTodo.id, feedback: '上级代填' },
      '仅待办负责人可填写反馈',
      '权限｜上级代填反馈被拒'
    )
  })

  // 负责人 O：不在数据范围内也能看到 V1、V2（含私密），看不到 V3；只能反馈本人待办
  as(audit, org, O, () => {
    const ids = listIds()
    ok(ids.has(V1.id), '权限｜负责人列表能看到数据范围外、含本人待办的拜访')
    ok(ids.has(V2.id), '权限｜负责人列表能看到含本人待办的「仅自己可见」拜访')
    ok(!ids.has(V3.id), '权限｜负责人看不到不含本人待办的「仅自己可见」拜访')
    rejects(ok, () => detail(V3.id), '无权访问', '权限｜负责人打开无关私密拜访被拒')
    const d2 = detail(V2.id)
    const myTodo = todoOf(d2, O)
    const othersTodo = todoOf(detail(V1.id), A)
    ok(
      d2.canEdit === false && d2.canChangeVisibility === false,
      '权限｜负责人对私密拜访 canEdit=false'
    )
    ok(myTodo?.canFeedback === true, '权限｜负责人对本人待办 canFeedback=true')
    ok(othersTodo?.canFeedback === false, '权限｜负责人对他人待办 canFeedback=false')
    deny(
      'PUT',
      '/admin/crm/visit/update',
      { id: V2.id, communication: '负责人改' },
      '仅申请人本人可编辑该拜访记录',
      '权限｜负责人编辑拜访被拒'
    )
    deny(
      'DELETE',
      `/admin/crm/visit/delete/${V2.id}`,
      undefined,
      '仅申请人本人可删除该拜访记录',
      '权限｜负责人删除拜访被拒'
    )
    deny(
      'POST',
      '/admin/crm/visit/todo/discard',
      { visitId: V2.id, todoId: myTodo.id },
      '仅申请人本人可废弃待办',
      '权限｜负责人废弃待办被拒'
    )
    deny(
      'POST',
      '/admin/crm/visit/todo/feedback',
      { visitId: V1.id, todoId: othersTodo.id, feedback: 'x' },
      '仅待办负责人可填写反馈',
      '权限｜负责人填写他人待办被拒'
    )
    // 工作台：私密拜访的待办派给负责人后可见、可操作（非只读）
    const reminders = call('GET', '/admin/crm/reminder/list', {
      params: { type: '拜访待办' }
    }) as any[]
    const rm = (reminders || []).find(
      (r: any) => r.sourceId === V2.id && Number(r.assigneeId) === O
    )
    ok(!!rm && !rm.readOnly, '权限｜负责人工作台能看到私密拜访的本人待办且非只读')
    // 同一私密拜访里别人（S）负责的待办：按待办判定负责人，不因整条拜访有我的待办而放开
    ok(
      !(reminders || []).some((r: any) => r.sourceId === V2.id && Number(r.assigneeId) === S),
      '权限｜负责人工作台看不到同一私密拜访里他人负责的待办'
    )
    const saved = call('POST', '/admin/crm/visit/todo/feedback', {
      data: { visitId: V2.id, todoId: myTodo.id, feedback: '负责人反馈' }
    })
    ok(saved?.status === 'done', '权限｜负责人填写本人待办反馈成功')
  })

  // 超管：他人私密拜访只读（沿用原口径）
  const d2s = detail(V2.id)
  ok(d2s.canEdit === false, '权限｜超管对他人私密拜访 canEdit=false')
  const d1s = detail(V1.id)
  ok(d1s.canEdit === true, '权限｜超管对他人非私密拜访 canEdit=true（保持原口径）')

  await probeExportImport({ call, audit, org, ok })
  as(audit, org, A, () => {
    ;[V1, V2, V3].forEach((v) => call('DELETE', `/admin/crm/visit/delete/${v.id}`))
  })
  return `A#${A}/S#${S}/O#${O}`
}

/** 导出中文/KB 口径 + 导入与服务端的拜访日期、长度校验 */
async function probeExportImport({ call, ok }: Ctx) {
  const exp: any = await import('@/views/visit/exportConfig')
  ok(exp.exportFormatters.overdue(true) === '已超时', '导出｜超时状态 true → 已超时')
  ok(exp.exportFormatters.overdue(false) === '否', '导出｜超时状态 false → 否')
  ok(exp.formatVisitAttachmentKb(245760) === 240, '导出｜大小 245760 字节 → 240 KB')
  ok(exp.formatVisitAttachmentKb(250000) === 244.1, '导出｜大小 250000 字节 → 244.1 KB')
  const dateUtil: any = await import('@/utils/visitDate')
  const slashOld = new Date(Date.now() - 20 * 86400000)
  ok(
    dateUtil.isVisitDateTooEarly(
      `${slashOld.getFullYear()}/${slashOld.getMonth() + 1}/${slashOld.getDate()}`
    ),
    '日期｜斜杠格式的过早日期同样判为过早'
  )

  const old = new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10)
  const imp: any = await import('@/views/visit/importConfig')
  await imp.preloadVisitRefs([], imp.VISIT_IMPORT_FIELDS)
  const errs: string[] = imp.enrichVisitRow(
    {
      visitDate: old,
      customerName: '探针不存在客户',
      keyContact: '甲'.repeat(51),
      communication: '乙'.repeat(1001)
    },
    {}
  )
  ok(errs.includes('拜访日期不能早于今天往前 14 天'), `导入｜早于 14 天报错｜${errs.join('；')}`)
  ok(
    errs.some((e) => e.startsWith('「客户关键人」至多50个字符')),
    '导入｜客户关键人超长报错'
  )
  ok(
    errs.some((e) => e.startsWith('「沟通内容」至多1000个字符')),
    '导入｜沟通内容超长报错'
  )

  const base = { customerId: 2, customerName: '探针校验客户', visitMethod: '电话' }
  const today = new Date().toISOString().slice(0, 10)
  const tooEarly = '拜访日期不能早于今天往前 14 天'
  const addCall = (data: any) => () => call('POST', '/admin/crm/visit/add', { data })
  rejects(ok, addCall({ ...base, visitDate: old }), tooEarly, '服务端｜新增早于 14 天被拒')
  rejects(
    ok,
    addCall({ ...base, visitDate: today, keyContact: '甲'.repeat(51) }),
    '「客户关键人」至多50个字符',
    '服务端｜新增关键人超长被拒'
  )
  const v = call('POST', '/admin/crm/visit/add', { data: { ...base, visitDate: today } })
  rejects(
    ok,
    () => call('PUT', '/admin/crm/visit/update', { data: { id: v.id, visitDate: old } }),
    tooEarly,
    '服务端｜编辑改成早于 14 天被拒'
  )
  call('DELETE', `/admin/crm/visit/delete/${v.id}`)
}
