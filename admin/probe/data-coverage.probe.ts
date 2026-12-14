// 种子数据完整度体检探针
//
// 被测对象：各主列表接口返回的记录，在其「列表列」位置绑定的每个字段上的空值率。
// mock 全 @ts-nocheck，种子缺字段时页面只显示「-」，四种静态检查全盲，只能实跑统计。
// 模式：DUMP=1 只列出全部列表列位置；否则按 ENDPOINTS 逐个统计空值率。

import { boot } from './entry'

const out = (s: string) => process.stdout.write(s + '\n')

/** 位置 key → 列表接口（GET，统一拉大页） */
const ENDPOINTS: Record<string, { url: string; params?: any }> = {
  'customer/customer_list/list_column': { url: '/admin/crm/customer/list' },
  'organization/org_department/dept_list': { url: '/admin/sys/department/list' },
  'organization/org_user/user_list': { url: '/admin/sys/user/list' },
  'organization/org_position/position_list': { url: '/admin/sys/position/list' },
  'permission/perm_role/role_list': { url: '/admin/sys/role/list' },
  'opportunity/opportunity_list/list_column': { url: '/admin/crm/opportunity/list' },
  'opportunity/opportunity_pending/list_column': { url: '/admin/crm/opportunity-assign/pending' },
  'opportunity/opportunity_sea/list_column': { url: '/admin/crm/opportunity-sea/list' },
  'contract/contract_list/list_column': { url: '/admin/crm/contract/list' },
  'contract/contract_archive/list_column': { url: '/admin/crm/contract/archive/list' },
  'contract/contract_blank_draft_approval/list_column': {
    url: '/admin/crm/contract/blank-draft-approval/list'
  },
  'bidding/bidding_list/list_column': { url: '/admin/crm/bidding/list' },
  'bidding/bidding_assign/list_column': { url: '/admin/crm/opportunity/bidding-assign/list' },
  'bidding/bidding_fee/fee_list_column': { url: '/admin/crm/bidding/fee/list' },
  'bidding/bidding_doc_review/review_list_column': { url: '/admin/crm/bidding/doc/review/list' },
  'bidding/bidding_init_approval/approval_list_column': {
    url: '/admin/crm/bidding/init-approval/list'
  },
  'bidding/bidding_material/material_list_column': { url: '/admin/crm/bidding/material/list' },
  'bidding/bidding_material/material_audit_column': {
    url: '/admin/crm/bidding/material/audit/list'
  },
  'bidding/bidding_material/borrow_audit_column': {
    url: '/admin/crm/bidding/material/borrow/list'
  },
  'bidding/bidding_material/recycle_bin_column': {
    url: '/admin/crm/bidding/material/recycle/list'
  },
  'bidding/bidding_credit/basic_list_column': { url: '/admin/crm/credit/basic/list' },
  'bidding/bidding_credit/license_list_column': { url: '/admin/crm/credit/license/list' },
  'clue/clue_list/list_column': { url: '/admin/crm/clue/list' },
  'clue/clue_pending/list_column': { url: '/admin/crm/clue/pending', params: { assignStatus: 1 } },
  'clue/clue_sea/list_column': { url: '/admin/crm/clue-sea/list' },
  'clue/clue_crawler_audit/list_column': { url: '/admin/crm/clue-crawler/list' },
  'customer/visit_record/list_column': { url: '/admin/crm/visit/list' },
  'system_config/sys_crawler/crawler_list': { url: '/admin/crm/crawler-platform/list' },
  'system_config/sys_contract_subject/subject_list': { url: '/admin/crm/contract-subject/list' }
}

function isEmpty(v: any) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
}

/** 列表接口返回形态不统一：{list}/{records}/数组 */
function pickRows(res: any): any[] {
  if (Array.isArray(res)) return res
  return res?.list || res?.records || res?.rows || res?.data?.list || []
}

async function main() {
  const registry: any = await boot()
  // COUNT=1：各业务列表的样本量（找样本过少的页面），带首条记录的键数
  if (process.env.COUNT) {
    const urls = [
      '/admin/crm/customer/key-person/list',
      '/admin/crm/opportunity/void-list',
      '/admin/crm/opportunity/bidding-pending-init/list',
      '/admin/crm/bidding/challenge/list',
      '/admin/crm/bidding/review/list',
      '/admin/crm/bidding/doc/making/list',
      '/admin/crm/contract/renewal/list',
      '/admin/crm/reminder/list',
      '/admin/crm/approval-center/list',
      '/admin/sys/audit-log/list',
      ...Object.values(ENDPOINTS).map((e) => e.url)
    ]
    ;[...new Set(urls)].forEach((url) => {
      const h = registry.matchMock('GET', url)
      if (!h) return out(`${url}\t未注册`)
      try {
        const res = h({ url, params: { page: 1, pageSize: 9999 } })
        const rows = pickRows(res)
        const total = res?.pagination?.total ?? res?.total ?? rows.length
        out(`${String(total).padStart(4)}  ${url}`)
      } catch (e: any) {
        out(`ERR  ${url}  ${e?.message}`)
      }
    })
    return
  }
  const fp: any = await import('@/mock/dict/fieldPlacements')
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  const { dataKeyOf, resolvePlacementDefinition } = await import('@/mock/dict/resolveDefinition')
  // 记录按数据键存值：编码带实体前缀的字段，行上的属性名由 dataKey 决定
  const keyOf = (p: any): string => dataKeyOf(resolvePlacementDefinition(p, mockDictDefinitions), p)
  const cols = fp.mockFieldPlacements.filter((p: any) => p.nodeType === 'column')
  const byLoc = new Map<string, any[]>()
  cols.forEach((c: any) => {
    const k = `${c.menu}/${c.subPage}/${c.subModule}`
    if (!byLoc.has(k)) byLoc.set(k, [])
    byLoc.get(k)!.push(c)
  })

  // PEEK=<接口> KEYS=a,b：逐行打印指定字段，供补种子前看现状
  if (process.env.PEEK) {
    const url = process.env.PEEK
    const keys = (process.env.KEYS || 'id').split(',')
    const rows = pickRows(
      registry.matchMock('GET', url)({ url, params: { page: 1, pageSize: 9999 } })
    )
    rows.forEach((r: any) => out(keys.map((k) => `${k}=${JSON.stringify(r[k])}`).join(' ')))
    return
  }

  if (process.env.DUMP) {
    ;[...byLoc.entries()].forEach(([k, list]) =>
      out(`${k}\t${list[0].subPageName}/${list[0].subModuleName}\t${list.length}列`)
    )
    return
  }

  let checked = 0
  for (const [k, ep] of Object.entries(ENDPOINTS)) {
    const list = byLoc.get(k)
    if (!list) {
      out(`!! 位置不存在 ${k}`)
      continue
    }
    const h = registry.matchMock('GET', ep.url)
    if (!h) {
      out(`!! 接口未注册 ${ep.url}`)
      continue
    }
    const rows = pickRows(
      h({ url: ep.url, params: { page: 1, pageSize: 9999, ...(ep.params || {}) } })
    )
    checked++
    const gaps = list
      .filter((c) => c.visible !== 0)
      .map((c) => {
        const emptyRows = rows.filter((r) => isEmpty(r[keyOf(c)]))
        return { code: c.dictCode, label: c.columnLabel, empty: emptyRows.length, emptyRows }
      })
      .filter((g) => g.empty > 0)
    out(`\n## ${k} ${list[0].subPageName} 行数=${rows.length}`)
    gaps.forEach((g) => {
      out(
        `  ${g.code}(${g.label}) 空 ${g.empty}/${rows.length}${g.empty === rows.length ? ' ★全空' : ''}`
      )
      // DETAIL=1 时按状态分布展开空值行，判断是「该状态本就无值」还是种子缺失
      if (process.env.DETAIL) {
        const dist: Record<string, number[]> = {}
        g.emptyRows.forEach((r: any) => {
          const s = String(
            r.status ?? r.stage ?? r.auditStatus ?? r.approvalStatus ?? r.applyStatus ?? '?'
          )
          ;(dist[s] ||= []).push(r.id)
        })
        out(
          `     ${Object.entries(dist)
            .map(([s, ids]) => `[${s}]${ids.slice(0, 12).join(',')}`)
            .join(' ')}`
        )
      }
    })
  }
  out(`\n统计接口 ${checked} 个`)
  await assertFixes(registry)

  // 详情子表：每条主记录下子表有无数据（统计「零子记录」的主记录占比）
  if (process.env.SUB) {
    const SUBS: [string, string, string][] = [
      ['/admin/crm/opportunity/list', '/admin/crm/opportunity/follow/list/', '商机跟进'],
      ['/admin/crm/clue/list', '/admin/crm/clue/follow/list/', '线索跟进'],
      ['/admin/crm/bidding/list', '/admin/crm/bidding/document/list/', '招标文件'],
      ['/admin/crm/bidding/list', '/admin/crm/bidding/competitor/list/', '竞对信息'],
      ['/admin/crm/contract/list', '/admin/crm/contract/payment/list/', '合同收款'],
      ['/admin/crm/contract/list', '/admin/crm/contract/invoice/list/', '合同开票'],
      ['/admin/crm/bidding/fee/list', '/admin/crm/bidding/fee/extension/list/', '费用延期'],
      ['/admin/crm/bidding/fee/list', '/admin/crm/bidding/fee/repay/list/', '费用还款'],
      ['/admin/crm/bidding/fee/list', '/admin/crm/bidding/fee/convert/list/', '费用转换'],
      ['/admin/crm/bidding/fee/list', '/admin/crm/bidding/fee/transfer/list/', '费用结转']
    ]
    for (const [listUrl, subUrl, label] of SUBS) {
      if (!registry.matchMock('GET', subUrl + '1')) {
        out(`  ${label}: 接口未注册，跳过`)
        continue
      }
      const parents = pickRows(
        registry.matchMock('GET', listUrl)({ url: listUrl, params: { page: 1, pageSize: 9999 } })
      )
      let zero = 0
      let total = 0
      parents.forEach((p: any) => {
        const u = subUrl + p.id
        const n = pickRows(registry.matchMock('GET', u)({ url: u, params: {} })).length
        total += n
        if (!n) zero++
      })
      out(`  ${label}: 主记录 ${parents.length}，零子记录 ${zero}，子记录合计 ${total}`)
    }
  }

  // 详情表单字段：按「菜单 → 主列表接口」统计该菜单下全部表单字段在主记录上的空值率
  if (!process.env.FORM) return
  const FORM_MENUS: Record<string, string> = {
    customer: '/admin/crm/customer/list',
    opportunity: '/admin/crm/opportunity/list',
    contract: '/admin/crm/contract/list',
    bidding: '/admin/crm/bidding/list',
    clue: '/admin/crm/clue/list'
  }
  for (const [menu, url] of Object.entries(FORM_MENUS)) {
    const rows = pickRows(
      registry.matchMock('GET', url)({ url, params: { page: 1, pageSize: 9999 } })
    )
    const fields = fp.mockFieldPlacements.filter(
      (p: any) => p.menu === menu && p.nodeType === 'field' && /detail|basic|info/.test(p.subModule)
    )
    const seen = new Set<string>()
    out(`\n## 表单字段 ${menu} 行数=${rows.length}`)
    fields.forEach((f: any) => {
      const key = `${f.subModule}.${f.dictCode}`
      if (seen.has(key)) return
      seen.add(key)
      const empty = rows.filter((r) => isEmpty(r[keyOf(f)])).length
      if (empty > rows.length * 0.5)
        out(
          `  ${f.subPage}/${f.subModule} ${f.dictCode} 空 ${empty}/${rows.length}${empty === rows.length ? ' ★全空' : ''}`
        )
    })
  }
}

/**
 * 本轮补种子的回归断言：每条对应一处已修的缺口，改回旧实现应当报错
 */
async function assertFixes(registry: any) {
  let asserted = 0
  const failures: string[] = []
  const ok = (cond: boolean, label: string) => {
    asserted++
    if (!cond) failures.push(label)
  }
  const get = (url: string, params: any = {}) =>
    registry.matchMock('GET', url)({ url, params: { page: 1, pageSize: 9999, ...params } })
  const org: any = await import('@/mock/organization')

  // 1) 证照归属主体编号：按投标主体反查，与主体列表编号一致
  const basics = pickRows(get('/admin/crm/credit/basic/list'))
  const basicCode = new Map(basics.map((b: any) => [b.id, b.code]))
  pickRows(get('/admin/crm/credit/license/list')).forEach((l: any) =>
    ok(
      !!l.subjectCode && l.subjectCode === basicCode.get(l.subjectId),
      `证照#${l.id} 归属主体编号错/空`
    )
  )

  // 2) 商机：创建人恒不为空；基础信息补齐；部门名与部门树一致；项目类型与专属字段组成对
  // 待分配接口与主列表有交集，按 id 去重
  const oppById = new Map<number, any>()
  ;[
    ...pickRows(get('/admin/crm/opportunity/list')),
    ...pickRows(get('/admin/crm/opportunity-assign/pending')),
    ...pickRows(get('/admin/crm/opportunity-sea/list'))
  ].forEach((o: any) => oppById.set(o.id, o))
  const opps = [...oppById.values()]
  opps.forEach((o: any) => {
    ok(!!o.creatorName, `商机#${o.id} 创建人为空`)
    // 创建人 id 与姓名须指同一人
    if (o.creatorId != null)
      ok(o.creatorName === org.getUserNameByIdMock(o.creatorId), `商机#${o.id} 创建人id与姓名错配`)
    ok(!!o.contactName && !!o.businessRegion && !!o.industryLine, `商机#${o.id} 基础信息缺`)
    ok(!!o.leadLevel, `商机#${o.id} 线索等级为空`)
    if (o.deptId != null)
      ok(o.deptName === org.getDepartmentNameByIdMock(o.deptId), `商机#${o.id} 部门名与部门树不符`)
    ok(Array.isArray(o.businessTypes) && o.businessTypes.length > 0, `商机#${o.id} 项目类型为空`)
    if (o.businessTypes?.includes(1)) ok(!!o.supportFields, `商机#${o.id} 支撑型缺专属字段`)
    if (o.businessTypes?.includes(2)) ok(!!o.compactFields, `商机#${o.id} 紧密型缺专属字段`)
  })

  // （种子末尾改派，创建人仍是原负责人）。按未对齐的 ownerId 反查创建人姓名时，这里会多出十余条
  // 待分配商机(assignStatus=1)的创建人是种子显式写的录入人，本就不同于临时负责人，不计入
  const ownedDrift = opps.filter(
    (o: any) => o.ownerName && o.assignStatus !== 1 && o.creatorName !== o.ownerName
  )
  ok(ownedDrift.length <= 3, `创建人≠负责人的非改派商机过多：${ownedDrift.map((o: any) => o.id)}`)

  // 3) 客户：所属部门 = 客户经理档案部门；需求信息四段齐全
  pickRows(get('/admin/crm/customer/list')).forEach((c: any) => {
    const dept = org.getUserDepartmentMock(c.ownerId)
    ok(
      !!dept && c.departmentId === dept.id && c.departmentName === dept.name,
      `客户#${c.id} 所属部门≠客户经理部门`
    )
    ok(!!c.departmentCode, `客户#${c.id} 部门编码为空`)
  })
  const cust: any = await import('@/mock/customer')
  const c1 = cust.getCustomerDetailMock(1)
  ok(
    !!(c1?.hrServiceDemand && c1.budgetInfo && c1.competitionInfo && c1.cooperationInfo),
    '客户需求信息未补齐'
  )

  // 4) 招投标：地区不空、公告日期早于投标截止；竞对名次与我方结果配对
  const biddings = pickRows(get('/admin/crm/bidding/list'))
  biddings.forEach((b: any) => {
    ok(Array.isArray(b.region) && b.region.length > 0, `招投标#${b.id} 地区为空`)
    if (b.bidDeadline)
      ok(!!b.announceTime && b.announceTime < b.bidDeadline, `招投标#${b.id} 公告日期不早于截止`)
    if (['已中标', '未中标'].includes(b.bidResult)) {
      const cs = pickRows(get(`/admin/crm/bidding/competitor/list/${b.id}`))
      ok(cs.length > 0, `招投标#${b.id} 已出结果却无竞对`)
      if (b.bidResult === '已中标')
        ok(
          cs.every((c: any) => !c.isWin),
          `招投标#${b.id} 我方中标但竞对也中标`
        )
    }
  })

  // 5) 合同主体财务编码、已归档记录档案号
  pickRows(get('/admin/crm/contract-subject/list')).forEach((s: any) => {
    if (s.status === 1) ok(!!s.financeCode, `合同主体#${s.id} 启用但无财务编码`)
  })
  pickRows(get('/admin/crm/contract/archive/list')).forEach((a: any) => {
    if (a.status === '已归档') ok(!!a.archiveNo, `归档#${a.id} 已归档却无档案编号`)
  })

  // 6) 跟进/竞对补全种子：id 唯一，操作人为线索/商机负责人
  const oppMod: any = await import('@/mock/opportunity')
  // 按直接归属的商机统计跟进记录
  const allFollows = opps.flatMap((o: any) =>
    pickRows(get(`/admin/crm/opportunity/follow/list/${o.id}`)).filter(
      (f: any) => f.opportunityId === o.id
    )
  )
  ok(new Set(allFollows.map((f: any) => f.id)).size === allFollows.length, '商机跟进 id 重复')

  // 故不能要求等于现负责人，只要求是用户档案里的真实姓名
  const userNames = new Set(pickRows(get('/admin/sys/user/list')).map((u: any) => u.name))
  allFollows
    .filter((f: any) => f.id >= 100)
    .forEach((f: any) =>
      ok(userNames.has(f.operator), `商机跟进#${f.id} 操作人不是真实用户 ${f.operator}`)
    )
  ok(allFollows.length >= 40, `商机跟进样本不足：${allFollows.length}`)
  const clueFollows = pickRows(get('/admin/crm/clue/list')).flatMap((c: any) =>
    pickRows(get(`/admin/crm/clue/follow/list/${c.id}`))
  )
  ok(new Set(clueFollows.map((f: any) => f.id)).size === clueFollows.length, '线索跟进 id 重复')
  ok(clueFollows.length >= 20, `线索跟进样本不足：${clueFollows.length}`)
  void oppMod

  // 7) 第二批：关键人每个已通过客户 ≥2；拜访客户名与档案一致；材料/借阅
  const customers = pickRows(get('/admin/crm/customer/list'))
  const custName = new Map(customers.map((c: any) => [c.id, c.name]))
  // 新增审批中/已驳回的客户尚未生效，不挂关键人，只校验已通过的
  const approvedCustomers = customers.filter((c: any) => c.approvalStatus === '审批通过')
  approvedCustomers.forEach((c: any) => {
    const kps = pickRows(get('/admin/crm/customer/key-person/list', { customerId: c.id }))
    ok(kps.length >= 2, `客户#${c.id} 关键人不足 2 位：${kps.length}`)
  })
  const visits = pickRows(get('/admin/crm/visit/list'))
  ok(visits.length >= 15, `拜访样本不足：${visits.length}`)
  ok(new Set(visits.map((v: any) => v.id)).size === visits.length, '拜访 id 重复')
  visits.forEach((v: any) =>
    ok(custName.get(v.customerId) === v.customerName, `拜访#${v.id} 客户名与档案不符`)
  )
  const mats = pickRows(get('/admin/crm/bidding/material/list'))
  ok(mats.length >= 12, `已通过材料不足：${mats.length}`)
  // 借阅只剩证照借阅（标书材料不设借阅）：materialId 是证照 id，比对证照表
  const allLic = pickRows(get('/admin/crm/credit/license/list'))
  pickRows(get('/admin/crm/bidding/material/borrow/list')).forEach((b: any) => {
    ok(b.targetType === 'license', `借阅#${b.id} 不是证照借阅`)
    const l = allLic.find((x: any) => x.id === b.materialId)
    ok(!!l && l.licenseName === b.licenseName, `借阅#${b.id} 证照不存在或名称不符`)
  })

  // 空跑守卫：断言数低于阈值说明接口返回空或提前退出，结论不可采信
  ok(asserted > 300, `断言数过少（${asserted}），疑似空跑`)
  out(`\n回归断言 ${asserted} 条，失败 ${failures.length} 条`)
  failures.slice(0, 40).forEach((f) => out('  ✗ ' + f))
  if (failures.length) process.exitCode = 1
}

main().catch((e) => {
  out('PROBE CRASH: ' + (e?.stack || e))
  process.exit(1)
})
