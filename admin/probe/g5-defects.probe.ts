// G5 组疑似缺陷修复探针（2026-12-09）
// 覆盖：3.5.5.1-1 评审明细导出列 / 3.5.5.3-1 投标负责人只读查看商机 / 3.5.5.6-1 无需出款履约保证金可延期 /
//       3.5.3.3-2 所属客户筛选只按档案名 / 3.5.4.1-3 行业线表单显示 / 3.5.4.1-4 业务区域必填与导入列名 /
//       3.5.4.3-1 无负责人商机分配状态一律待分配
// mock 全 @ts-nocheck，规则写错 vue-tsc/eslint 查不出，必须实跑
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜文案不含「${includes}」：${msg}`)
    else passed++
  }
}
function noThrow(fn: () => unknown, label: string) {
  asserted++
  try {
    fn()
    passed++
  } catch (e: any) {
    failures.push(`${label}｜抛错：${String(e?.message || e)}`)
  }
}

async function main() {
  await boot()
  const audit: any = await import('@/mock/auditLog')
  const org: any = await import('@/mock/organization')
  const scope: any = await import('@/mock/currentDataScope')
  const opp: any = await import('@/mock/opportunity')
  const asUser = (id: number | null, name: string) => audit.setAuditOperator(name, id)
  const asAdmin = () => asUser(1, '超级管理员')
  asAdmin()

  // ===== 3.5.5.1-1 评审明细导出列与复盘表单对齐 =====
  const exp: any = await import('@/views/bidding/list/exportConfig')
  const reviewSheet = exp.biddingDetailSheets.find((s: any) => s.name === '评审')
  const labels: string[] = (reviewSheet?.columns || []).map((c: any) => c.label)
  for (const l of ['评审人', '评审意见', '复盘附件文件名'])
    eq(labels.includes(l), true, `评审明细含表单字段「${l}」`)
  for (const l of ['开始日期', '实际完成日期', '项目基本情况'])
    eq(labels.includes(l), false, `评审明细不再导出表单外字段「${l}」`)
  const attCol = reviewSheet.columns.find((c: any) => c.prop === 'attachments')
  eq(
    attCol?.formatter?.([{ name: 'a.pdf' }, { name: 'b.docx' }]),
    'a.pdf、b.docx',
    '复盘附件导出为文件名（顿号分隔）'
  )

  // ===== 3.5.5.3-1 投标负责人只读查看本人立项任务所属商机 =====
  const users: any[] = (org.getUserListMock({ page: 1, pageSize: 9999 }).list || []).filter(
    (u: any) => u.status === 1 && Number(u.id) !== 1
  )
  const assignable: any[] = opp
    .getBiddingAssignListMock({ page: 1, pageSize: 9999 })
    .list.filter((o: any) => o.stage === 4 && o.biddingAssignStatus !== '已立项')
  // 找一组（商机, 人员）：该人员不在商机负责人数据范围内
  let target: any = null
  let stranger: any = null
  for (const o of assignable) {
    for (const u of users) {
      asUser(Number(u.id), u.name)
      const outOfScope = !scope.currentUserCanAccessData(o.ownerId)
      asAdmin()
      if (outOfScope) {
        target = o
        stranger = u
        break
      }
    }
    if (target) break
  }
  eq(!!target && !!stranger, true, '找到不在商机负责人数据范围内的人员样本（防空跑）')
  if (target && stranger) {
    asUser(Number(stranger.id), stranger.name)
    throws(
      () => opp.getOpportunityDetailMock(target.id),
      '未分配前无权查看商机详情',
      '无权访问该商机'
    )
    throws(() => opp.getFollowListMock(target.id), '未分配前无权查看跟进记录', '无权访问')
    asAdmin()
    if (Number(target.biddingAssigneeId) !== Number(stranger.id)) {
      opp.assignBiddingOwnerMock({ opportunityId: target.id, assigneeId: stranger.id })
    }
    asUser(Number(stranger.id), stranger.name)
    let d: any = null
    noThrow(() => (d = opp.getOpportunityDetailMock(target.id)), '投标负责人可查看商机详情')
    eq(d?.readOnlyAccess, true, '投标负责人查看时详情标记只读（隐藏编辑、添加跟进）')
    noThrow(() => opp.getFollowListMock(target.id), '投标负责人可取到跟进记录')
    throws(
      () => opp.addFollowMock({ opportunityId: target.id, content: '探针' }),
      '投标负责人不能添加跟进（写仍按负责人数据范围）',
      '无权访问'
    )
    asAdmin()
    eq(opp.getOpportunityDetailMock(target.id).readOnlyAccess, false, '数据范围内查看不标记只读')
  }

  // ===== 3.5.5.6-1 投标保证金转来（无需出款）的履约保证金可申请延期，与超期判定同口径 =====
  asAdmin()
  const fee: any = await import('@/mock/biddingFee')
  const od: any = await import('@/mock/biddingFeeOverdue')
  const guard: any = await import('@/mock/biddingEditGuard')
  const fees: any[] = fee.getFeeListMock({ page: 1, pageSize: 9999 }).list
  const writable = (f: any) => {
    try {
      guard.assertBiddingWritable(f.biddingId)
      return true
    } catch {
      return false
    }
  }
  const noPay = fees.find(
    (f: any) =>
      f.feeType === '履约保证金' &&
      f.payoutStatus === '无需出款' &&
      f.applyStatus === '审批通过' &&
      f.voidStatus === '正常' &&
      writable(f) &&
      !fee.getExtensionListMock(f.id).some((e: any) => e.status === '待审核')
  )
  eq(!!noPay, true, '找到「无需出款」履约保证金样本（防空跑）')
  if (noPay) {
    // 超期判定口径：该类费用视为已付出（过了预计回款日即判超期）
    eq(
      od.isFeeOverdue({ ...noPay, expectedRefundDate: '2000-01-01', unconfirmedAmount: 1 }),
      true,
      '超期判定：无需出款履约保证金过预计回款日即超期'
    )
    let ext: any = null
    noThrow(
      () =>
        (ext = fee.addExtensionMock({
          feeId: noPay.id,
          newDueDate: fee.extensionRangeOf(fee.getFeeDetailMock(noPay.id)).max,
          reason: '探针：转来的履约保证金延期',
          noContractReason: '探针',
          attachments: [{ name: '说明.pdf', size: 1 }],
          ccRecipients: { delivery: [1], market: [1] }
        })),
      '无需出款履约保证金可提交延期申请'
    )
    eq(ext?.status, '待审核', '延期申请状态为待审核')
  }
  // 反例：投标保证金「无需出款」不放行（只有转来的履约保证金才视为已付出）
  const bidNoPay = fees.find(
    (f: any) =>
      f.feeType === '投标保证金' &&
      f.payoutStatus !== '出款成功' &&
      f.applyStatus === '审批通过' &&
      f.voidStatus === '正常' &&
      writable(f)
  )
  if (bidNoPay) {
    throws(
      () => fee.addExtensionMock({ feeId: bidNoPay.id, newDueDate: '2099-01-01', reason: 'x' }),
      '未出款成功的投标保证金仍不可延期',
      '费用申请审批通过且出款成功后才能操作'
    )
  }

  // ===== 3.5.3.3-2 所属客户筛选只按客户档案名，与列表显示一致 =====
  asAdmin()
  const clue: any = await import('@/mock/clue')
  const clueRows: any[] = clue.getCluePendingListMock({ page: 1, pageSize: 9999 }).list
  const orphan = clueRows.find((c: any) => !c.customerUnitName && c.customerName)
  if (orphan) {
    const hit = clue
      .getCluePendingListMock({ page: 1, pageSize: 9999, customerUnitName: orphan.customerName })
      .list.some((c: any) => c.id === orphan.id)
    eq(hit, false, '无档案名的线索不再按线索客户名称被「所属客户」筛出')
  }
  // 全量口径：每个被筛出的行，列表显示的所属客户都包含筛选值（不会出现能筛出却显示「-」）
  const named = clueRows.find((c: any) => c.customerUnitName)
  eq(!!named, true, '找到有档案名的线索样本（防空跑）')
  if (named) {
    const kw = String(named.customerUnitName).slice(0, 2)
    const hits: any[] = clue.getCluePendingListMock({
      page: 1,
      pageSize: 9999,
      customerUnitName: kw
    }).list
    eq(hits.length > 0, true, '按档案名能筛出线索')
    eq(
      hits.every((c: any) => String(c.customerUnitName || '').includes(kw)),
      true,
      '筛出行的列表「所属客户」都含筛选值'
    )
  }

  // ===== 行业线不属于商机（用户 2026-12-09 确认）/ 3.5.4.1-4 业务区域必填与导入列名 =====
  const formCfg: any = await import('@/views/opportunity/opportunityFormConfig')
  eq(
    formCfg.OPPORTUNITY_ENTRY_HIDDEN_CODES.includes('industryLine'),
    true,
    '商机新增/编辑/转商机表单不出现行业线'
  )
  const imp: any = await import('@/views/opportunity/list/importConfig')
  const regionDef = imp.OPPORTUNITY_IMPORT_FIELDS.find((f: any) => f.prop === 'businessRegion')
  eq(regionDef?.label, '业务区域', '导入列名为「业务区域」，与页面一致')
  eq(regionDef?.required, true, '导入业务区域必填')
  const industryDef = imp.OPPORTUNITY_IMPORT_FIELDS.find((f: any) => f.prop === 'industryLine')
  eq(industryDef, undefined, '商机导入不含所属行业线列')
  const sample = opp
    .getOpportunityListMock({ page: 1, pageSize: 1 })
    .list.find((o: any) => o.customerId != null)
  const baseForm = {
    name: '探针区域必填商机',
    customerId: sample?.customerId,
    contactName: '探针联系人G5',
    contactPhone: '13800000000',
    budget: 1,
    businessTypes: [1],
    source: 4,
    leadLevel: 'A',
    industryLine: '电信'
  }
  throws(
    () => opp.addOpportunityFormMock({ ...baseForm, businessRegion: '' }),
    '服务端：新增业务区域为空拒绝',
    '请填写业务区域'
  )
  const editTarget = opp
    .getOpportunityListMock({ page: 1, pageSize: 9999 })
    .list.find((o: any) => ![4, 8].includes(o.stage) && o.convertStatus !== 'pending')
  if (editTarget) {
    throws(
      () => opp.updateOpportunityMock(editTarget.id, { businessRegion: '  ' }),
      '服务端：编辑清空业务区域拒绝',
      '请填写业务区域'
    )
  }

  // ===== 3.5.4.3-1 无负责人商机分配状态一律待分配 =====
  // 登录账号无人员档案（编号与同名档案对不上 → currentUser().id 为 null）
  asUser(987654, '无档案探针账号')
  let created: any = null
  noThrow(
    () =>
      (created = opp.addOpportunityFormMock({
        ...baseForm,
        name: '探针无档案新增商机',
        contactName: '探针无档案联系人G5',
        businessRegion: '北京市/北京市'
      })),
    '无人员档案账号可新增商机'
  )
  asAdmin()
  eq(created?.ownerId ?? null, null, '无档案新增：商机无负责人')
  eq(created?.assignStatus, 1, '无档案新增：分配状态为待分配(1)')
  const sea: any[] = opp.getSeaPoolListMock({ page: 1, pageSize: 9999 }).list
  eq(
    sea.some((o: any) => o.id === created?.id),
    true,
    '无档案新增的商机进入公海池'
  )
  eq(
    sea.every((o: any) => o.assignStatus === 1),
    true,
    '公海池分配状态只有「待分配」一种值'
  )
  // 超时释放：走同一口径写待分配
  const stale: any = await import('@/mock/staleLeadRelease')
  const domain: any = await import('@/mock/opportunityDomain')
  eq(domain.opportunityAssignStatusOf(null), 1, '口径函数：无负责人→待分配')
  eq(domain.opportunityAssignStatusOf(5), 2, '口径函数：有负责人→已分配')
  const ruleBefore = stale.getStaleLeadReleaseRuleMock()
  stale.saveStaleLeadReleaseRuleMock({
    ...ruleBefore,
    opportunityEnabled: true,
    opportunityDays: 1
  })
  const fake: any[] = [
    {
      id: 990001,
      name: '探针超时商机',
      ownerId: 5,
      ownerName: '王五',
      assignStatus: 2,
      stage: 1,
      auditStatus: 2,
      createTime: '2000-01-01 00:00:00'
    }
  ]
  const released = stale.scanStaleOpportunitiesMock(fake, [])
  stale.saveStaleLeadReleaseRuleMock(ruleBefore)
  eq(released.includes(990001), true, '超时释放命中样本')
  eq(fake[0].ownerId, null, '超时释放清空负责人')
  eq(fake[0].assignStatus, 1, '超时释放分配状态为待分配(1)')

  // ===== 命名统一（2026-12-09）：3.5.4.2-3 / 3.5.4.3-3 字段定义名、枚举名与页面一致 =====
  const dictMod: any = await import('@/mock/dictionary')
  const defs: any[] = dictMod.mockDictDefinitions
  for (const id of [84402, 84420, 84438])
    eq(
      defs.find((d: any) => d.id === id)?.dictName,
      '所属客户',
      `商机列表位置定义 ${id} 名为「所属客户」`
    )
  const enums: any = await import('@/mock/dict/enumDicts')
  eq(enums.findEnumDict('lead_level')?.enumName, '商机等级', 'lead_level 枚举名为「商机等级」')

  // ===== 3.5.3.4-4 超时释放线索日志对象名与认领同口径（所属客户 → 线索编号） =====
  const staleClue: any = {
    id: 990101,
    code: 'XS-探针-0001',
    customerName: '',
    customerUnitName: '',
    ownerId: 5,
    ownerName: '王五',
    assignStatus: 2,
    auditStatus: 2,
    validStatus: 1,
    createTime: '2000-01-01 00:00:00'
  }
  const ruleBefore2 = stale.getStaleLeadReleaseRuleMock()
  stale.saveStaleLeadReleaseRuleMock({ ...ruleBefore2, clueEnabled: true, clueDays: 1 })
  stale.scanStaleCluesMock([staleClue], [])
  stale.saveStaleLeadReleaseRuleMock(ruleBefore2)
  const relLogs: any = audit.getAuditLogsMock({ entityType: 'clue', entityId: 990101 })
  const relRows: any[] = relLogs?.list ?? relLogs ?? []
  eq(relRows[0]?.entityName, 'XS-探针-0001', '超时释放：无所属客户时日志对象名为线索编号')

  // ===== 3.5.3.2-1 已作废线索审核拦截提示与页面「已作废」叫法一致 =====
  const voided = clue.mockClues.find(
    (c: any) => c.sourceType === 1 && c.validStatus === 2 && !c.converted
  )
  eq(!!voided, true, '找到已作废爬虫线索样本（防空跑）')
  if (voided) {
    throws(
      () => clue.markClueValidMock(voided.id),
      '已作废爬虫线索不可标记有效',
      '该线索已作废，不可标记有效'
    )
  }
}

main().then(
  () => {
    if (failures.length) failures.forEach((f) => out(`FAIL ${f}`))
    out(`g5-defects: ${passed}/${asserted} 通过，失败 ${failures.length}`)
    process.exit(failures.length ? 1 : 0)
  },
  (e) => {
    out(`g5-defects 崩溃：${e?.stack || e}`)
    process.exit(2)
  }
)
