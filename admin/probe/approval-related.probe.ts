// 审批单「关联业务信息」探针：mock 全 @ts-nocheck，字段名写错 tsc 零感知，只能实跑
//   1) 各来源详情都带 related 数组，块结构为 { kind, title, entity }
//   2) 每类关联块真的取到被审对象（关键字段有值、附件随块返回），不是空壳
//   3) 作废审批按作废对象类型取到对应子记录，且就是申请里的那条（id 对得上）
//   4) 关联记录被删时该块 entity 为 null，详情不报错

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const list = (view: string) =>
  call('GET', '/admin/crm/approval-center/list', {
    params: { view, current: '1', size: '1000', operatorId: '1' }
  }) as any
const detailOf = (t: any) =>
  call('GET', '/admin/crm/approval-center/detail', {
    params: { sourceType: t.sourceType, sourceId: String(t.sourceId), operatorId: '1' }
  }) as any
const handle = (data: any) =>
  call('POST', '/admin/crm/approval-center/handle', { data: { operatorId: 1, ...data } })
const filled = (v: unknown) =>
  v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)

/** 全部视角去重后的任务 */
function allTasks() {
  const seen = new Map<string, any>()
  for (const view of ['pending', 'handled', 'initiated']) {
    list(view).records.forEach((t: any) => seen.set(t.key, t))
  }
  return [...seen.values()]
}

/** 作废样本：每类作废对象各造一条（遍历项目取第一条能申请的） */
function seedVoids() {
  const biddings = (
    call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list as any[]
  const tryApply = (targetType: string, ids: number[]) => {
    for (const id of ids) {
      try {
        call('POST', '/admin/crm/bidding/void/apply', {
          data: { targetType, targetId: id, reason: `探针${targetType}作废` }
        })
        return id
      } catch {
        /* 守卫拦下，换下一条 */
      }
    }
    return null
  }
  const pick = (url: (id: number) => string) =>
    biddings.flatMap((b) => {
      try {
        const res = call('GET', url(b.id), { params: { biddingId: b.id, page: 1, pageSize: 50 } })
        return ((Array.isArray(res) ? res : res?.list) || []).map((r: any) => r.id)
      } catch {
        return []
      }
    })
  const fees = (
    call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list.map((f: any) => f.id)
  const RESULT_STATUSES = ['已中标', '未中标', '已废标', '已流标']
  const docIds = pick((id) => `/admin/crm/bidding/document/list/${id}`)
  const compIds = pick((id) => `/admin/crm/bidding/competitor/list/${id}`)
  // 开标结果按条目作废：targetId 取结果条目 id（一项目可多条）
  const resultIds = biddings
    .filter((b) => RESULT_STATUSES.includes(b.bidResult))
    .flatMap((b) =>
      ((call('GET', `/admin/crm/bidding/detail/${b.id}`) as any).openResults || []).map(
        (r: any) => r.id
      )
    )
  const challengeIds = pick(() => '/admin/crm/bidding/challenge/list')
  const reviewIds = pick(() => '/admin/crm/bidding/review/list')
  return {
    document: tryApply('document', docIds),
    competitor: tryApply('competitor', compIds),
    challenge: tryApply('challenge', challengeIds),
    review: tryApply('review', reviewIds),
    result: tryApply('result', resultIds),
    fee: tryApply('fee', fees)
  }
}
/** 各关联块「取到了被审对象」的判据：关键字段有值 */
const KEY_FIELD: Record<string, (e: any) => boolean> = {
  customerBrief: (e) => filled(e.name),
  opportunityBrief: (e) => filled(e.name) && filled(e.code),
  bidDocMaking: (e) => filled(e.docName) && Array.isArray(e.attachments),
  bidDocRounds: (e) => e.list.length > 0 && e.list.filter((r: any) => r.isCurrent).length === 1,
  voidDocument: (e) => filled(e.fileName),
  voidMaking: (e) => filled(e.docName),
  voidResult: (e) => !!e.openResult && filled(e.status),
  voidCompetitor: (e) => filled(e.company),
  voidChallenge: (e) => filled(e.content),
  voidReview: (e) => filled(e.name),
  voidFee: (e) => filled(e.feeType) && filled(e.amount),
  fee: (e) => filled(e.feeType) && filled(e.biddingName),
  borrowLicense: (e) => filled(e.licenseName),
  bidding: (e) => filled(e.name) && filled(e.code)
}

/** 来源 → 必须出现的关联块（按申请内容判断不了的上下文） */
const EXPECT: Record<string, string[]> = {
  // 挂在项目下的审批都要带所属项目完整基本信息
  bidDocReview: ['bidDocMaking', 'bidDocRounds', 'bidding'],
  biddingVoid: ['bidding'],
  // 标书材料不设借阅，借阅单一律是证照借阅
  materialBorrow: ['borrowLicense']
}

function probeRelated(voids: Record<string, number | null>) {
  const kindCount: Record<string, number> = {}
  let shapeBad = 0
  let emptyBad = 0
  let expectBad = 0
  let voidMismatch = 0
  for (const t of allTasks()) {
    const d = detailOf(t)
    if (!Array.isArray(d.related)) {
      shapeBad++
      continue
    }
    const kinds = d.related.map((b: any) => b.kind)
    for (const b of d.related) {
      if (!b.kind || !b.title || !('entity' in b)) shapeBad++
      kindCount[b.kind] = (kindCount[b.kind] || 0) + 1
      // 待审批单的关联对象必须还在且取到了值（已结束单的对象可能已删，允许 null）
      if (b.entity && KEY_FIELD[b.kind] && !KEY_FIELD[b.kind](b.entity)) {
        emptyBad++
        if (emptyBad <= 5) out(`  空壳 ${t.key} ${b.kind}`)
      }
      if (!b.entity && t.status === '待审批') {
        emptyBad++
        if (emptyBad <= 5) out(`  待审批单关联对象缺失 ${t.key} ${b.kind}`)
      }
    }
    const need = [...(EXPECT[t.sourceType] || [])]
    // 作废：被作废子记录 + 所属项目，恰好两块
    if (t.sourceType === 'biddingVoid' && kinds.length !== 2) expectBad++
    // 项目块必须就是任务所指项目
    const bb = d.related.find((x: any) => x.kind === 'bidding')
    if (bb?.entity && t.bizTarget?.type === 'bidding' && bb.entity.id !== t.bizTarget.id) {
      expectBad++
      if (expectBad <= 5) out(`  项目不符 ${t.key} ${bb.entity.id}≠${t.bizTarget.id}`)
    }
    if (need.some((k) => !kinds.includes(k))) {
      expectBad++
      if (expectBad <= 5) out(`  缺块 ${t.key} 需要 ${need} 实际 ${kinds}`)
    }
    // 作废：取到的就是申请里那条记录
    if (t.sourceType === 'biddingVoid') {
      const b = d.related[0]
      const id = b?.entity?.id
      const target = Object.entries(voids).find(([, v]) => v === id)
      if (b?.entity && t.title && !target && b.kind !== 'voidResult' && b.kind !== 'voidMaking') {
        // 种子作废单不在本探针造的样本里，按标签核对：标签含对象关键字段
        const label = String(t.title)
        // 改进措施的实体以 action 标识（标签为「改进措施「action」」）
        const key =
          b.entity.fileName ||
          b.entity.company ||
          b.entity.name ||
          b.entity.code ||
          b.entity.action ||
          ''
        const contentHead = String(b.entity.content || '').slice(0, 10)
        if (!(key && label.includes(key)) && !(contentHead && label.includes(contentHead))) {
          voidMismatch++
          if (voidMismatch <= 5) out(`  作废对象不符 ${t.key} ${label} ↔ ${key || contentHead}`)
        }
      }
    }
  }
  out(
    `  关联块分布：${Object.entries(kindCount)
      .map(([k, v]) => `${k}:${v}`)
      .join(' ')}`
  )
  ok(shapeBad === 0, `关联块结构完整（异常 ${shapeBad}）`)
  ok(emptyBad === 0, `关联块均取到被审对象（空壳/缺失 ${emptyBad}）`)
  ok(expectBad === 0, `各来源必备关联块齐全（缺 ${expectBad}）`)
  ok(voidMismatch === 0, `作废关联记录与申请对象一致（不符 ${voidMismatch}）`)
  // 每类都要真的跑到，否则上面的判据是空跑
  const mustSee = [
    'bidDocMaking',
    'bidDocRounds',
    'voidFee',
    'fee',
    'borrowLicense',
    'customerBrief',
    'bidding'
  ]
  Object.entries(voids).forEach(([type, id]) => {
    if (id != null) mustSee.push(`void${type[0].toUpperCase()}${type.slice(1)}`)
  })
  mustSee.forEach((k) => ok((kindCount[k] || 0) > 0, `关联块 ${k} 有样本跑到`))
}
/** 费用类发起表单样本：报销 / 结转 / 转化 / 终止各造一条（参数同 fee-convert 探针） */
async function seedFeeForms() {
  const feeMock: any = await import('@/mock/biddingFee')
  const all = () =>
    (call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } }) as any)
      .list as any[]
  const repayable = (x: any) =>
    (Number(x.unconfirmedAmount) || 0) - (Number(x.confirmingAmount) || 0)
  const today = new Date().toISOString().slice(0, 10)
  const item = { content: '标书购买', subject: '投标费用', occurDate: '2026-10-01', billCount: 1 }
  const made: Record<string, boolean> = {}
  const tryEach = (list: any[], key: string, fn: (f: any) => void) => {
    for (const f of list) {
      try {
        fn(f)
        made[key] = true
        return
      } catch {
        /* 守卫拦下，换下一条 */
      }
    }
  }
  const docFees = all().filter(
    (x) => x.feeType === '招标文件费' && x.applyStatus === '审批通过' && repayable(x) >= 1
  )
  tryEach(docFees, 'reimburse', (f) => {
    feeMock.markFeePaidOutForProbe(f.id)
    call('POST', '/admin/crm/bidding/fee/convert/reimburse', {
      data: {
        feeId: f.id,
        expense: {
          reimburseType: '日常报销',
          deptId: 1,
          reimburserId: 1,
          payerUnit: '中城工联',
          biddingId: f.biddingId,
          subject: '',
          content: '',
          mergeInvoice: false,
          allElectronicInvoice: true,
          offsetAmount: 1,
          accounts: [],
          items: [{ ...item, isVatSpecial: false, amount: 1, tax: 0, netAmount: null }],
          remark: '探针报销',
          attachments: [{ name: '发票.pdf', size: 10 }],
          otherAttachments: [{ name: '其他.pdf', size: 5 }]
        }
      }
    })
  })
  const wonFees = all().filter(
    (x) => x.applyStatus === '审批通过' && x.biddingResult === '已中标' && repayable(x) >= 1
  )
  tryEach(wonFees, 'transfer', (f) => {
    feeMock.markFeePaidOutForProbe(f.id)
    call('POST', '/admin/crm/bidding/fee/transfer/add', {
      data: {
        feeId: f.id,
        projectType: '支撑型项目（公司承担）',
        expense: {
          payContent: '探针结转',
          applyDeptId: 1,
          payDate: today,
          payMethod: '转账',
          items: [{ projectId: 2, amount: 1, content: '结转费用', tax: 0 }],
          accounts: []
        }
      }
    })
  })
  tryEach(
    all().filter((x) => x.feeType === '投标保证金' && repayable(x) >= 1),
    'convert',
    (f) => {
      feeMock.markFeePaidOutForProbe(f.id)
      call('POST', '/admin/crm/bidding/fee/convert/fee', {
        data: { feeId: f.id, target: '履约保证金', bills: [{ amount: 1 }] }
      })
    }
  )
  tryEach(
    all().filter((x) => x.applyStatus === '审批通过' && x.payoutStatus === '财务出款中'),
    'terminate',
    (f) =>
      call('POST', '/admin/crm/bidding/fee/convert/terminate', {
        data: { feeId: f.id, reason: '探针终止' }
      })
  )
  return made
}

/** 费用类发起表单：回显数据就是申请时提交的表单（expense 带反查名称、快照金额定格） */
function probeFeeForms(made: Record<string, boolean>) {
  const forms = allTasks()
    // 费用延期、超期反馈单列来源类型后仍走同一套费用发起表单
    .filter((t: any) => ['biddingFee', 'feeExtension', 'feeOverdue'].includes(t.sourceType))
    .map((t: any) => detailOf(t).form)
    .filter(Boolean)
  const pick = (fn: (f: any) => boolean) => forms.find(fn)
  if (made.reimburse) {
    const f = pick((x) => x.kind === 'feeConversion' && x.entity.kind === 'reimburse')
    const e = f?.entity?.expense
    ok(!!e, '报销审批｜申请表单 expense 回显')
    ok(filled(e?.deptName) && filled(e?.reimburserName), '报销审批｜部门/报销人按 id 反查名称')
    ok(e?.otherAttachments?.length === 1, '报销审批｜附件2（其他）随表单回显')
    ok(filled(f?.entity?.repayableSnapshot), '报销审批｜可冲销金额定格申请时快照')
  } else ok(false, '报销样本未造出')
  if (made.transfer) {
    const f = pick((x) => x.kind === 'feeTransfer' && !!x.entity.expense)
    ok(f?.entity?.expense?.payContent === '探针结转', '结转审批｜付款内容随表单回显')
    ok(filled(f?.entity?.expense?.applyDeptName), '结转审批｜申请部门按 id 反查名称')
    ok(
      filled(f?.entity?.expense?.items?.[0]?.projectName),
      '结转审批｜结算明细带交付项目名称（下拉回显兜底）'
    )
    ok(filled(f?.entity?.repayableSnapshot), '结转审批｜可结转金额定格申请时快照')
  } else ok(false, '结转样本未造出')
  if (made.convert) {
    // 种子拆分与运行时申请都要带快照：全部转化单逐条核对
    const convs = forms.filter((x) => x.kind === 'feeConversion' && x.entity.kind === 'fee')
    ok(
      convs.length > 0 && convs.every((x) => filled(x.entity.unconfirmedSnapshot)),
      `转化审批｜申请单未确认金额定格申请时快照（${convs.length} 单）`
    )
  } else ok(false, '转化样本未造出')
  if (made.terminate) {
    const f = pick((x) => x.kind === 'feeConversion' && x.entity.kind === 'terminate')
    ok(f?.entity?.reason === '探针终止', '终止审批｜终止原因回显')
  } else ok(false, '终止样本未造出')
}

/** 关键人审批：所属客户摘要就是申请里那个客户 */
function probeKeyPerson() {
  const customers = (
    call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 50 } }) as any
  ).list as any[]
  const c = customers.find((x) => x.approvalStatus === '已通过') || customers[0]
  call('POST', '/admin/crm/customer/key-person/add', {
    data: {
      customerId: c.id,
      name: '探针关联关键人',
      phone: '13900000001',
      approverId: 1,
      approverName: '超级管理员'
    }
  })
  const t = list('pending').records.find(
    (x: any) => x.sourceType === 'keyPerson' && String(x.title).includes('探针关联关键人')
  )
  ok(!!t, '关键人审批样本存在')
  if (!t) return
  const d = detailOf(t)
  const b = d.related.find((x: any) => x.kind === 'customerBrief')
  ok(b?.entity?.id === c.id, `关键人审批｜所属客户为申请客户（期望 ${c.id} 实际 ${b?.entity?.id}）`)
  // 表单类型须是前端认得的 keyPerson（曾直接透传 customerKeyPerson → 申请内容整块空白）
  ok(d.form?.kind === 'keyPerson', `关键人审批｜表单类型 keyPerson（实际 ${d.form?.kind}）`)
}

/** 经营单元新增审批：表单类型 businessUnit，新增单回显带上级单元名称 */
function probeBusinessUnit() {
  // 逐个客户取已通过的经营单元树（tree 不传 customerId 直接返空），取第一个作上级
  const customers = (
    call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list as any[]
  let parent: any = null
  for (const c of customers) {
    const tree = call('GET', '/admin/crm/customer/business-unit/tree', {
      params: { customerId: c.id, approvedOnly: 'true' }
    }) as any[]
    if (tree?.length) {
      parent = tree[0]
      break
    }
  }
  ok(!!parent, '经营单元｜存在可作上级的单元')
  if (!parent) return
  const name = '探针下级单元'
  call('POST', '/admin/crm/customer/business-unit/add', {
    data: {
      customerId: parent.customerId,
      parentId: parent.id,
      name,
      unitType: parent.unitType,
      approverId: 1,
      approverName: '超级管理员'
    }
  })
  const t = list('pending').records.find(
    (x: any) => x.sourceType === 'businessUnit' && String(x.title).includes(name)
  )
  ok(!!t, '经营单元｜新增审批样本存在')
  if (!t) return
  const d = detailOf(t)
  ok(d.form?.kind === 'businessUnit', `经营单元｜表单类型 businessUnit（实际 ${d.form?.kind}）`)
  ok(
    d.form?.entity?.parentName === parent.name,
    `经营单元｜新增单回显上级单元名称（期望 ${parent.name} 实际 ${d.form?.entity?.parentName}）`
  )
}

/**
 * 证照借阅下载权限：审批通过前申请人不可下载，通过后（借阅期内）才能下载；标书材料借阅申请被拒。
 * 申请人以普通用户身份在「我发起的」视角查看自己的审批单
 */
async function probeBorrowDownload() {
  const audit: any = await import('@/mock/auditLog')
  const zhangId = 205
  const today = new Date()
  const p2 = (n: number) => String(n).padStart(2, '0')
  const ymd = `${today.getFullYear()}-${p2(today.getMonth() + 1)}-${p2(today.getDate())}`
  const lics = (
    call('GET', '/admin/crm/credit/license/list', { params: { page: 1, pageSize: 200 } }) as any
  ).list as any[]
  const target = lics.find((l) => l.licenseFile)
  ok(!!target, '借阅下载｜存在带扫描件的证照')
  if (!target) return
  audit.setAuditOperator('张伟', zhangId)
  // 标书材料不设借阅：申请材料借阅被拒
  ok(
    rejects(
      () =>
        call('POST', '/admin/crm/bidding/material/borrow/apply', {
          data: { targetType: 'material', targetId: 1, startDate: ymd, endDate: ymd, purpose: 'x' }
        }),
      '无需借阅'
    ),
    '借阅下载｜标书材料借阅申请被拒'
  )
  const applied: any = call('POST', '/admin/crm/bidding/material/borrow/apply', {
    data: {
      targetType: 'license',
      targetId: target.id,
      startDate: ymd,
      endDate: ymd,
      purpose: '探针下载'
    }
  })
  // 按申请返回的借阅单编号精确取单：按标题包含匹配会取到同名的其他借阅单，曾致整轮偶发失败
  const borrowId = applied?.id
  const mine = () =>
    (
      call('GET', '/admin/crm/approval-center/list', {
        params: { view: 'initiated', current: '1', size: '1000', operatorId: String(zhangId) }
      }) as any
    ).records.find(
      (t: any) => t.sourceType === 'materialBorrow' && Number(t.sourceId) === Number(borrowId)
    )
  const block = () => {
    const t = mine()
    return t
      ? call('GET', '/admin/crm/approval-center/detail', {
          params: {
            sourceType: t.sourceType,
            sourceId: String(t.sourceId),
            operatorId: String(zhangId)
          }
        }).related[0]
      : null
  }
  ok(borrowId != null, '借阅下载｜申请接口返回借阅单编号')
  const before = block()
  ok(!!before?.entity, '借阅下载｜申请人可在我发起的里看到审批单')
  ok(
    before?.entity?.canDownload === false,
    `借阅下载｜审批通过前申请人不可下载（单号 ${borrowId} 状态 ${mine()?.status}）`
  )
  const sourceId = mine()?.sourceId
  audit.setAuditOperator('超级管理员', 1)
  // 审批人按超管身份从待我审批取单（我发起的视角按申请人姓名判定，切身份后取不到）
  const t = list('pending').records.find(
    (x: any) => x.sourceType === 'materialBorrow' && x.sourceId === sourceId
  )
  ok(!!t, '借阅下载｜审批人待我审批里有该单')
  try {
    if (t) {
      handle({ sourceType: 'materialBorrow', sourceId: t.sourceId, action: 'approve', comment: '' })
    }
  } catch (e: any) {
    out(`  借阅审批失败：${e?.message}`)
  }
  audit.setAuditOperator('张伟', zhangId)
  const after = block()
  ok(
    after?.entity?.canDownload === true,
    `借阅下载｜审批通过且在借阅期内申请人可下载（状态 ${mine()?.status} 下载 ${after?.entity?.canDownload}）`
  )
  audit.setAuditOperator('超级管理员', 1)
}

/** 期望调用被拦截：抛错且错误信息含关键字 */
function rejects(fn: () => unknown, keyword: string) {
  try {
    fn()
    return false
  } catch (e: any) {
    return String(e?.message || '').includes(keyword)
  }
}

/**
 * 审批在途锁定：审核人看的是实时对象，在途期间被审对象不可改（否则审核人看到的不是提交时那份）
 * 1) 标书审核在途（待审核/审核中）的标书拒绝编辑，列表派生 reviewLockReason 供前端置灰
 * 2) 材料上传审核中的材料拒绝编辑、删除
 */
function probeInFlightLock() {
  const pendingReviews = list('pending').records.filter((t: any) => t.sourceType === 'bidDocReview')
  let makingHit: any = null
  for (const t of pendingReviews) {
    const block = detailOf(t).related.find((b: any) => b.kind === 'bidDocMaking')
    if (block?.entity && block.entity.voidStatus === '正常') {
      makingHit = block.entity
      break
    }
  }
  ok(!!makingHit, '在途锁定｜存在审核在途的标书样本')
  if (makingHit) {
    ok(
      !!makingHit.reviewLockReason,
      `在途锁定｜标书派生不可编辑原因（${makingHit.reviewLockReason}）`
    )
    ok(
      rejects(
        () =>
          call('PUT', '/admin/crm/bidding/doc/making/update', {
            data: { id: makingHit.id, remark: '探针改备注' }
          }),
        '审核'
      ),
      '在途锁定｜审核在途的标书拒绝编辑'
    )
  }
  const pendingMats = (
    call('GET', '/admin/crm/bidding/material/audit/list', {
      params: { auditStatus: '待审核', page: 1, pageSize: 50 }
    }) as any
  ).list as any[]
  const mat = pendingMats[0]
  ok(!!mat, '在途锁定｜存在审核中的材料样本')
  if (mat) {
    ok(
      rejects(
        () =>
          call('PUT', `/admin/crm/bidding/material/update/${mat.id}`, {
            data: { name: `${mat.name}改` }
          }),
        '审核中'
      ),
      '在途锁定｜审核中的材料拒绝编辑'
    )
    ok(
      rejects(() => call('DELETE', `/admin/crm/bidding/material/delete/${mat.id}`), '审核中'),
      '在途锁定｜审核中的材料拒绝删除'
    )
  }
}

/** 关联记录被删：借阅证照删除后该块 entity 为 null，详情不报错 */
function probeDeleted() {
  const t = allTasks().find((x: any) => {
    if (x.sourceType !== 'materialBorrow') return false
    return detailOf(x).related[0]?.kind === 'borrowLicense'
  })
  ok(!!t, '证照借阅样本存在')
  if (!t) return
  const before = detailOf(t).related[0]
  ok(!!before.entity, '删除前｜借阅证照可取到')
  call('DELETE', `/admin/crm/credit/license/delete/${before.entity.id}`)
  let after: any = null
  try {
    after = detailOf(t)
  } catch (e: any) {
    out(`  删除后详情报错：${e?.message}`)
  }
  ok(!!after, '删除后｜详情不报错')
  ok(after?.related?.[0]?.entity === null, '删除后｜借阅证照块 entity 为 null')
}

async function main() {
  reg = await boot()
  const voids = seedVoids()
  out(`作废样本：${JSON.stringify(voids)}`)
  const feeMade = await seedFeeForms()
  out(`费用表单样本：${JSON.stringify(feeMade)}`)
  // 关键人样本先造，关联块统计才能覆盖 customerBrief
  probeKeyPerson()
  probeBusinessUnit()
  probeRelated(voids)
  probeFeeForms(feeMade)
  await probeBorrowDownload()
  probeInFlightLock()
  probeDeleted()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 20) out(`  ✗ 断言数 ${asserted} 低于阈值 20，探针疑似空跑`)
  process.exit(failures.length || asserted < 20 ? 1 : 0)
}
main()
