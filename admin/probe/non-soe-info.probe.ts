// 客户「非国企补充信息」探针
//
// 被测对象：新增的 7 个字段在三张独立数据表里的一致性（字段定义 / 位置绑定 / 联动规则），
// 以及写端点对「类别=国企」的清空兜底。
//
// 为什么必须实跑：mock 全 @ts-nocheck，vue-tsc / eslint / 三个守卫脚本对
// 「绑定 id 指向不存在的字段」「联动规则的 sourcePlacementId 不在本位置」
// 「种子给国企客户铺了非国企数据」这类错配零感知——它们全是运行时数据关系。

import { boot, approveCustomerPending, PROBE_APPROVER } from './entry'

// ==================== 断言框架 ====================

let passed = 0
const failures: string[] = []
// 防空跑：样本缺失导致分支被跳过时，「0 失败」什么都没证明，故记录实际执行的断言数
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

// ==================== 端点封装 ====================

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry

/** 经注册表调用端点；端点未注册时直接失败而不是静默跳过 */
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const NON_SOE_LOC = { menu: 'customer', subPage: 'customer_detail', subModule: 'non_soe_info' }
const BASIC_LOC = { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' }

const fieldsByLoc = (params: any) =>
  call('GET', '/admin/sys/dict/placement/fields-by-location', { params }) as any
const linkageList = (params: any) => call('GET', '/admin/sys/dict/linkage/list', { params }) as any
const placementCatalog = () => call('GET', '/admin/sys/dict/placement/catalog') as any
const customerList = (params: any = {}) =>
  call('GET', '/admin/crm/customer/list', { params }) as any
const customerDetail = (id: number) => call('GET', `/admin/crm/customer/detail/${id}`) as any
// 新增/编辑须审批：提交后代审通过再读回，本探针测的是字段落库口径而非审批
const customerAdd = (data: any) => {
  const r = call('POST', '/admin/crm/customer/add', { data: { ...PROBE_APPROVER, ...data } }) as any
  approveCustomerPending(call, r.id)
  return r
}
const customerUpdate = (data: any) => {
  const r = call('PUT', '/admin/crm/customer/update', {
    data: { ...PROBE_APPROVER, ...data }
  }) as any
  approveCustomerPending(call, data.id)
  return r
}

// 七个字段的设计口径：dictCode → [orderNum, colSpan, fieldType]
// 半宽字段按全系统抽屉 1600px 三列基线取 colSpan 8（原两列口径为 12）
const EXPECTED: Record<string, [number, number, string]> = {
  establishDate: [1, 8, 'date'],
  taxClearanceStatus: [2, 8, 'select'],
  taxClearanceFiles: [3, 24, 'file'],
  taxClearanceReason: [4, 24, 'textarea'],
  soeProjectExperience: [5, 8, 'select'],
  soeProjectExample: [6, 24, 'textarea'],
  clientPartyAName: [7, 8, 'text']
}
const NON_SOE_KEYS = Object.keys(EXPECTED)

// ==================== 1. 位置目录与字段绑定 ====================

function probePlacement() {
  // 位置没登记进目录，业务页面照样能按三段编码取到字段，
  // 只是字典页的位置树没有这个叶子——编不了、也删不掉（既有踩坑：rel_clue）
  const catalog: any = placementCatalog()
  const tree: any[] = catalog?.list ?? catalog ?? []
  const customerNode = tree.find((m: any) => m.value === 'customer')
  ok(!!customerNode, '目录｜customer 菜单节点存在')
  const detailNode = (customerNode?.children || []).find((p: any) => p.value === 'customer_detail')
  ok(!!detailNode, '目录｜customer_detail 子页节点存在')
  const leaf = (detailNode?.children || []).find((s: any) => s.value === 'non_soe_info')
  ok(!!leaf, '目录｜non_soe_info 已登记进位置目录')
  eq(leaf?.label, '非国企补充信息', '目录｜位置名称与设计一致')

  const res = fieldsByLoc(NON_SOE_LOC)
  const list: any[] = res?.list ?? []
  eq(list.length, 7, '绑定｜non_soe_info 位置下字段数')
  // 空列表会让后面每条断言都变成空跑
  if (!list.length) return { list: [] as any[] }

  // orderNum 递增顺序即表单渲染顺序
  const codes = list.map((f) => f.dictCode)
  eq(codes.join(','), NON_SOE_KEYS.join(','), '绑定｜字段顺序与设计一致')

  for (const f of list) {
    const spec = EXPECTED[f.dictCode]
    if (!spec) {
      failures.push(`绑定｜出现非设计内字段 ${f.dictCode}`)
      asserted++
      continue
    }
    const [orderNum, colSpan, fieldType] = spec
    eq(f.orderNum, orderNum, `绑定｜${f.dictCode} orderNum`)
    eq(f.colSpan, colSpan, `绑定｜${f.dictCode} colSpan`)
    // 全部非必填是用户明确要求，required=1 会把「非必填」直接改掉
    eq(Number(f.required), 0, `绑定｜${f.dictCode} 非必填`)
    eq(f.nodeType, 'field', `绑定｜${f.dictCode} nodeType`)
    eq(Number(f.status), 1, `绑定｜${f.dictCode} 启用`)
    // fieldType 来自字段定义表：defId 为空说明绑定的 dictCode 在定义表里查不到，
    // 此时 getFieldsByPlacementMock 会把 fieldType 兜底成 'text'，控件类型静默降级
    ok(f.defId != null, `定义｜${f.dictCode} 命中本位置自己的字段定义（defId 非空）`)
    eq(f.fieldType, fieldType, `定义｜${f.dictCode} 控件类型`)
    ok(!!f.dictName && f.dictName !== f.dictCode, `定义｜${f.dictCode} 有中文字段名`)
  }

  // 定义必须挂在本位置上：降级匹配（仅按 dictCode）会拿到别模块的同名定义并串位
  for (const f of list) {
    eq(f.menu, 'customer', `绑定｜${f.dictCode} menu`)
    eq(f.subPage, 'customer_detail', `绑定｜${f.dictCode} subPage`)
    eq(f.subModule, 'non_soe_info', `绑定｜${f.dictCode} subModule`)
  }

  // 这 7 个 dictCode 不能同时出现在 basic_info：两个位置都编排会在表单里渲染两遍
  const basic: any[] = fieldsByLoc(BASIC_LOC)?.list ?? []
  ok(basic.length > 0, '绑定｜basic_info 位置非空（为空说明取数口径错，下面的排重断言是空跑）')
  const dup = basic.filter((f) => NON_SOE_KEYS.includes(f.dictCode)).map((f) => f.dictCode)
  eq(dup.join(','), '', '绑定｜7 个字段未重复编排进 basic_info')

  return { list }
}

// ==================== 2. 联动规则 ====================

async function probeLinkage(list: any[]) {
  const { applyLinkage } = await import('@/components/DynamicForm/linkageEngine')

  const rules: any[] = linkageList(NON_SOE_LOC)?.list ?? []
  eq(rules.length, 4, '联动｜non_soe_info 位置下规则数')
  if (!rules.length || !list.length) return

  const idByCode = new Map<string, number>(list.map((f) => [f.dictCode, f.id]))
  const codeById = new Map<number, string>(list.map((f) => [f.id, f.dictCode]))

  for (const r of rules) {
    eq(r.action, 'hide', `联动｜规则${r.id} 动作为 hide（这批字段全非必填，不用 require）`)
    ok(r.enabled === true, `联动｜规则${r.id} 已启用`)
    // 目标与源都必须是本位置的绑定 id：源不在本位置时 valueByPlacementId 取不到值，
    // 规则恒按「源为空」求值——ne 条件永真，目标字段永久隐藏
    ok(codeById.has(r.targetPlacementId), `联动｜规则${r.id} 目标绑定 id 在本位置`)
    const conds: any[] = r.conditions || []
    eq(conds.length, 1, `联动｜规则${r.id} 条件数`)
    ok(codeById.has(conds[0]?.sourcePlacementId), `联动｜规则${r.id} 源绑定 id 在本位置`)
    eq(conds[0]?.operator, 'ne', `联动｜规则${r.id} 运算符为 ne（未选时也要隐藏）`)
  }

  // 四条规则的目标→源映射
  const mapping = rules.map(
    (r) =>
      `${codeById.get(r.targetPlacementId)}<-${codeById.get(r.conditions[0].sourcePlacementId)}:${r.conditions[0].value}`
  )
  ok(
    mapping.includes('taxClearanceFiles<-taxClearanceStatus:有'),
    `联动｜附件由「无欠税证明=有」控制（实际=${mapping.join(' | ')}）`
  )
  ok(
    mapping.includes('taxClearanceReason<-taxClearanceStatus:无'),
    `联动｜原因由「无欠税证明=无」控制（实际=${mapping.join(' | ')}）`
  )
  ok(
    mapping.includes('soeProjectExample<-soeProjectExperience:是'),
    `联动｜举例由「是否承接过国企项目=是」控制（实际=${mapping.join(' | ')}）`
  )
  ok(
    mapping.includes('clientPartyAName<-soeProjectExperience:是'),
    `联动｜甲方客户名称由「是否承接过国企项目=是」控制（实际=${mapping.join(' | ')}）`
  )

  /** 按给定表单值求生效字段的 dictCode 集合 */
  const visible = (model: Record<string, unknown>) =>
    applyLinkage(list as any, rules as any, model).map((f: any) => f.dictCode)

  const filesId = idByCode.get('taxClearanceFiles')!
  const reasonId = idByCode.get('taxClearanceReason')!

  // 未选任何值：附件/原因/举例/甲方客户名称四项都不出现
  const v0 = visible({})
  ok(!v0.includes('taxClearanceFiles'), '求值｜未选证明时附件隐藏')
  ok(!v0.includes('taxClearanceReason'), '求值｜未选证明时原因隐藏')
  ok(!v0.includes('soeProjectExample'), '求值｜未选经验时举例隐藏')
  ok(!v0.includes('clientPartyAName'), '求值｜未选经验时甲方客户名称隐藏')
  ok(
    v0.includes('establishDate') &&
      v0.includes('taxClearanceStatus') &&
      v0.includes('soeProjectExperience'),
    '求值｜无条件字段始终可见'
  )
  eq(v0.length, 3, '求值｜未选任何值时生效字段数（7-4）')

  // 选「有」：只出附件
  const v1 = visible({ taxClearanceStatus: '有' })
  ok(v1.includes('taxClearanceFiles'), '求值｜证明=有 时附件出现')
  ok(!v1.includes('taxClearanceReason'), '求值｜证明=有 时原因隐藏')

  // 选「无」：只出原因
  const v2 = visible({ taxClearanceStatus: '无' })
  ok(!v2.includes('taxClearanceFiles'), '求值｜证明=无 时附件隐藏')
  ok(v2.includes('taxClearanceReason'), '求值｜证明=无 时原因出现')

  // 清空下拉：两项重新隐藏（前端互斥清空的前提，清错一项就会留残值）
  const v3 = visible({ taxClearanceStatus: '' })
  ok(
    !v3.includes('taxClearanceFiles') && !v3.includes('taxClearanceReason'),
    '求值｜清空证明后两项都隐藏'
  )

  // 举例与甲方客户名称共用同一个源字段与同一个值，必须成对出现/成对隐藏：
  // 只命中一个说明两条规则里有一条的源或值写错了
  const v4 = visible({ soeProjectExperience: '是' })
  ok(v4.includes('soeProjectExample'), '求值｜经验=是 时举例出现')
  ok(v4.includes('clientPartyAName'), '求值｜经验=是 时甲方客户名称出现')
  const v5 = visible({ soeProjectExperience: '否' })
  ok(!v5.includes('soeProjectExample'), '求值｜经验=否 时举例隐藏')
  ok(!v5.includes('clientPartyAName'), '求值｜经验=否 时甲方客户名称隐藏')

  // 两组条件互不干扰（同位置多规则叠加时容易互相盖掉 hiddenSet）
  const v6 = visible({ taxClearanceStatus: '有', soeProjectExperience: '是' })
  ok(
    v6.includes('taxClearanceFiles') &&
      v6.includes('soeProjectExample') &&
      !v6.includes('taxClearanceReason'),
    `求值｜两组条件同时命中互不干扰（实际=${v6.join(',')}）`
  )
  eq(v6.length, 6, '求值｜两组都命中时生效字段数（7-1）')

  // 绑定 id 与规则引用的 id 必须是同一批数字，写死的 id 漂移会静默失效
  const partyAId = idByCode.get('clientPartyAName')!
  ok(
    filesId === 1852 && reasonId === 1853 && partyAId === 1856,
    `联动｜附件/原因/甲方客户名称绑定 id 与规则一致（实际=${filesId}/${reasonId}/${partyAId}）`
  )
}

// ==================== 3. 种子数据 ====================

/** 记录上这 7 个键是否全为空值基线 */
function isEmptyNonSoe(c: any) {
  return (
    !c.establishDate &&
    !c.taxClearanceStatus &&
    (!c.taxClearanceFiles || c.taxClearanceFiles.length === 0) &&
    !c.taxClearanceReason &&
    !c.soeProjectExperience &&
    !c.soeProjectExample &&
    !c.clientPartyAName
  )
}

function probeSeed() {
  const res = customerList({ page: 1, pageSize: 500 })
  const rows: any[] = res?.list ?? []
  ok(rows.length > 0, '种子｜客户列表非空（为空则后续断言全是空跑）')
  if (!rows.length) return { rows: [] as any[] }

  // 接口层必须声明这 7 个键：没声明的键在列表/详情里取不到，且配置驱动列无静态访问点、tsc 查不出
  for (const key of NON_SOE_KEYS) {
    ok(
      rows.some((r) => key in r),
      `种子｜记录上存在键 ${key}`
    )
  }

  const soe = rows.filter((r) => r.category === '国企')
  const nonSoe = rows.filter((r) => r.category === '民营' || r.category === '非法人')
  ok(soe.length > 0, '种子｜存在国企样本')
  ok(nonSoe.length > 0, '种子｜存在非国企样本')

  // 国企客户不显示该区块，铺了值就是「看不见也改不掉」的脏数据
  const dirty = soe.filter((r) => !isEmptyNonSoe(r))
  eq(dirty.length, 0, `种子｜国企客户 7 字段全空（脏数据 id=${dirty.map((r) => r.id).join(',')}）`)

  // 三条联动分支各要有样本，否则界面上永远演示不到某一支
  const hasFiles = nonSoe.filter(
    (r) => r.taxClearanceStatus === '有' && r.taxClearanceFiles?.length > 0
  )
  const hasReason = nonSoe.filter((r) => r.taxClearanceStatus === '无' && !!r.taxClearanceReason)
  const blank = nonSoe.filter((r) => !r.taxClearanceStatus && !!r.establishDate)
  ok(hasFiles.length > 0, '种子｜存在「有证明+附件」样本')
  ok(hasReason.length > 0, '种子｜存在「无证明+原因」样本')
  ok(blank.length > 0, '种子｜存在「仅填成立时间」样本')
  ok(
    nonSoe.every((r) => !!r.establishDate),
    '种子｜非国企客户均有成立时间'
  )

  // 形态自洽：选「有」不该带原因、选「无」不该带附件，否则详情里两项同时露出
  const conflict = nonSoe.filter(
    (r) =>
      (r.taxClearanceStatus === '有' && !!r.taxClearanceReason) ||
      (r.taxClearanceStatus === '无' && r.taxClearanceFiles?.length > 0)
  )
  eq(conflict.length, 0, `种子｜证明形态互斥（冲突 id=${conflict.map((r) => r.id).join(',')}）`)
  // 未选经验的记录不该带举例，也不该带甲方客户名称（两者同受经验=是 控制，隐藏了却有值即矛盾展示）
  const exConflict = nonSoe.filter((r) => r.soeProjectExperience !== '是' && !!r.soeProjectExample)
  eq(
    exConflict.length,
    0,
    `种子｜举例仅在经验=是 时存在（冲突 id=${exConflict.map((r) => r.id).join(',')}）`
  )
  const paConflict = nonSoe.filter((r) => r.soeProjectExperience !== '是' && !!r.clientPartyAName)
  eq(
    paConflict.length,
    0,
    `种子｜甲方客户名称仅在经验=是 时存在（冲突 id=${paConflict.map((r) => r.id).join(',')}）`
  )
  // 经验=是 的样本必须同时带举例与甲方客户名称，否则上面两条互斥断言是空跑
  const exYes = nonSoe.filter((r) => r.soeProjectExperience === '是')
  ok(exYes.length > 0, '种子｜存在「承接过国企项目」样本')
  ok(
    exYes.every((r) => !!r.soeProjectExample && !!r.clientPartyAName),
    '种子｜经验=是 的样本同时带举例与甲方客户名称'
  )

  // establishDate 必须是 YYYY-MM-DD：日期控件走 value-format，格式不符会显示空
  const badDate = nonSoe.filter((r) => !/^\d{4}-\d{2}-\d{2}$/.test(r.establishDate))
  eq(
    badDate.length,
    0,
    `种子｜成立时间格式为 YYYY-MM-DD（异常=${badDate.map((r) => r.establishDate).join(',')}）`
  )
  // 且必须是真实可解析日期（0 月、32 日之类的拼接错误在格式正则下能过）
  const invalidDate = nonSoe.filter((r) => {
    const [y, m, d] = r.establishDate.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    return dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d
  })
  eq(
    invalidDate.length,
    0,
    `种子｜成立时间是真实日期（异常=${invalidDate.map((r) => r.establishDate).join(',')}）`
  )

  // 列表与详情同源：详情端点另走一条派生路径，漏带这批键会出现「列表有值点进详情空白」
  const sample = nonSoe.find((r) => r.taxClearanceStatus === '有')
  if (sample) {
    const d = customerDetail(Number(sample.id))
    for (const key of NON_SOE_KEYS) {
      const a = Array.isArray(d?.[key]) ? d[key].length : d?.[key]
      const b = Array.isArray(sample[key]) ? sample[key].length : sample[key]
      eq(a, b, `详情｜${key} 与列表一致 id=${sample.id}`)
    }
  } else {
    failures.push('详情｜找不到「有证明」样本，详情一致性断言未执行')
    asserted++
  }

  return { rows, nonSoe }
}

// ==================== 4. 写路径：国企清空兜底 ====================

const FULL_PAYLOAD = {
  establishDate: '2015-06-18',
  taxClearanceStatus: '有',
  taxClearanceFiles: [{ name: '探针-无欠税证明.pdf', size: 128 }],
  taxClearanceReason: '',
  soeProjectExperience: '是',
  soeProjectExample: '探针写入的国企项目案例',
  clientPartyAName: '探针甲方客户'
}

function probeWrite(nonSoe: any[]) {
  const stamp = Date.now()

  // 新增：非国企按请求体落库
  const a = customerAdd({
    name: `探针民营客户${stamp}`,
    shortName: `探针民${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}A`,
    customerCode: `PRBA${stamp}`,
    ...FULL_PAYLOAD
  })
  ok(!!a?.id, '写入｜新增非国企客户成功')
  if (a?.id) {
    const d = customerDetail(Number(a.id))
    eq(d?.establishDate, FULL_PAYLOAD.establishDate, '写入｜非国企成立时间落库')
    eq(d?.taxClearanceStatus, '有', '写入｜非国企证明状态落库')
    eq(d?.taxClearanceFiles?.length, 1, '写入｜非国企附件落库')
    eq(d?.clientPartyAName, FULL_PAYLOAD.clientPartyAName, '写入｜非国企甲方客户名称落库')
  }

  // 新增：国企带着这批字段旁路提交 → 服务端必须清空
  const b = customerAdd({
    name: `探针国企客户${stamp}`,
    shortName: `探针国${stamp}`,
    category: '国企',
    taxNumber: `PROBE${stamp}B`,
    customerCode: `PRBB${stamp}`,
    ...FULL_PAYLOAD
  })
  ok(!!b?.id, '写入｜新增国企客户成功')
  if (b?.id) {
    const d = customerDetail(Number(b.id))
    ok(
      isEmptyNonSoe(d),
      `兜底｜国企新增时 7 字段被清空（实际 establishDate=${d?.establishDate} status=${d?.taxClearanceStatus}）`
    )
  }

  // 编辑：非国企 → 国企，残值必须被清掉（否则改回民营时旧数据突然冒出来）
  if (a?.id) {
    customerUpdate({ id: a.id, category: '国企' })
    const d = customerDetail(Number(a.id))
    eq(d?.category, '国企', '编辑｜类别改为国企生效')
    ok(
      isEmptyNonSoe(d),
      `兜底｜类别改国企后 7 字段被清空（实际 establishDate=${d?.establishDate} files=${d?.taxClearanceFiles?.length}）`
    )
  }

  // 编辑：局部更新不得把未传的键清成空串（updateCustomerMock 刻意不走 resolveNonSoeInfo 的原因）
  const c = customerAdd({
    name: `探针局改客户${stamp}`,
    shortName: `探针局${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}C`,
    customerCode: `PRBC${stamp}`,
    ...FULL_PAYLOAD
  })
  if (c?.id) {
    // 只改备注，一个非国企字段都不传
    customerUpdate({ id: c.id, remark: '探针局部更新' })
    const d = customerDetail(Number(c.id))
    eq(d?.remark, '探针局部更新', '编辑｜局部更新生效')
    eq(d?.establishDate, FULL_PAYLOAD.establishDate, '局改｜未传的成立时间未被清空')
    eq(d?.taxClearanceStatus, '有', '局改｜未传的证明状态未被清空')
    eq(d?.taxClearanceFiles?.length, 1, '局改｜未传的附件未被清空')
    eq(d?.soeProjectExample, FULL_PAYLOAD.soeProjectExample, '局改｜未传的举例未被清空')

    // 非国企客户局部改类别为「非法人」（仍属非国企）→ 不清空
    customerUpdate({ id: c.id, category: '非法人' })
    const d2 = customerDetail(Number(c.id))
    eq(d2?.establishDate, FULL_PAYLOAD.establishDate, '局改｜民营→非法人 不清空补充信息')
  }

  // 操作日志：6 个字段已登记标签，改动后必须产出可读的中文摘要
  if (c?.id) {
    customerUpdate({ id: c.id, clientPartyAName: '探针甲方客户-改后' })
    const logs: any = call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'customer', entityId: c.id }
    })
    const items: any[] = Array.isArray(logs) ? logs : (logs?.list ?? [])
    ok(items.length > 0, '日志｜客户改动产出日志条目')
    // 日志条目自带 field（英文键）+ label（中文名），界面只渲染 label，
    // 故判据是「label 不得回落成英文键」，不是整条 JSON 里不出现英文
    const changes: any[] = items.flatMap((l) => l.changes || [])
    const hit = changes.find((ch) => ch.field === 'clientPartyAName')
    ok(!!hit, '日志｜clientPartyAName 变更被记录（未登记标签则整条不产生）')
    eq(hit?.label, '客户单位的甲方客户名称', '日志｜clientPartyAName 标签为中文')
    const rawLabel = changes.filter((ch) => ch.label === ch.field)
    eq(
      rawLabel.length,
      0,
      `日志｜无标签回落成英文键的字段（${rawLabel.map((c) => c.field).join(',')}）`
    )
  }

  // 编辑：清空类别 → 同样要清（界面按「类别属于非国企名单」显示区块，类别为空时区块也不出现，
  // 不清就是「库里有值、界面查不到」，之后选回民营又突然复现）
  const e = customerAdd({
    name: `探针清类别客户${stamp}`,
    shortName: `探针清${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}E`,
    customerCode: `PRBE${stamp}`,
    ...FULL_PAYLOAD
  })
  if (e?.id) {
    customerUpdate({ id: e.id, category: '' })
    const d = customerDetail(Number(e.id))
    ok(isEmptyNonSoe(d), `兜底｜清空类别后 7 字段被清空（实际 establishDate=${d?.establishDate}）`)
  }

  // 新增：不带类别 + 旁路塞这批字段 → 同样清空（与编辑路径同口径）
  const f = customerAdd({
    name: `探针无类别客户${stamp}`,
    shortName: `探针无${stamp}`,
    taxNumber: `PROBE${stamp}F`,
    customerCode: `PRBF${stamp}`,
    ...FULL_PAYLOAD
  })
  if (f?.id) {
    const d = customerDetail(Number(f.id))
    ok(
      isEmptyNonSoe(d),
      `兜底｜新增未填类别时 7 字段被清空（实际 establishDate=${d?.establishDate}）`
    )
  }

  // 未填之外的类别一律按非国企对待：将来前端类别表加项时不能出现「界面显示区块、落库即清」
  const g = customerAdd({
    name: `探针未知类别客户${stamp}`,
    shortName: `探针未${stamp}`,
    category: '外资',
    taxNumber: `PROBE${stamp}G`,
    customerCode: `PRBG${stamp}`,
    ...FULL_PAYLOAD
  })
  if (g?.id) {
    const d = customerDetail(Number(g.id))
    eq(d?.establishDate, FULL_PAYLOAD.establishDate, '兜底｜未知类别按非国企对待，成立时间保留')
    eq(d?.taxClearanceStatus, '有', '兜底｜未知类别按非国企对待，证明状态保留')
  }

  // ===== 跨字段清空（pruneHiddenNonSoeFields）=====
  // 联动只屏渲染不屏 model，旁路请求能带着「源字段说没有、目标字段却有值」的组合进来，
  // 落库后只读详情并排显示两个互相矛盾的值，而那个字段在编辑态被隐藏、界面上改不掉

  // 新增：经验=否 却带举例与甲方客户名称 → 两项都要被清
  const h = customerAdd({
    name: `探针矛盾经验客户${stamp}`,
    shortName: `探针矛${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}H`,
    customerCode: `PRBH${stamp}`,
    ...FULL_PAYLOAD,
    soeProjectExperience: '否'
  })
  if (h?.id) {
    const d = customerDetail(Number(h.id))
    eq(d?.soeProjectExperience, '否', '跨字段｜经验=否 自身落库')
    eq(d?.soeProjectExample, '', '跨字段｜新增时经验=否 则举例被清')
    eq(d?.clientPartyAName, '', '跨字段｜新增时经验=否 则甲方客户名称被清')
    // 同请求里不受该条件约束的字段不能被连带清掉
    eq(d?.establishDate, FULL_PAYLOAD.establishDate, '跨字段｜清空不波及成立时间')
    eq(d?.taxClearanceStatus, '有', '跨字段｜清空不波及证明状态')
    eq(d?.taxClearanceFiles?.length, 1, '跨字段｜清空不波及附件')
  }

  // 新增：证明=无 却带附件 → 附件被清、原因保留（三对互斥里的另一对）
  const i = customerAdd({
    name: `探针矛盾证明客户${stamp}`,
    shortName: `探针证${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}I`,
    customerCode: `PRBI${stamp}`,
    ...FULL_PAYLOAD,
    taxClearanceStatus: '无',
    taxClearanceReason: '探针填写的无证明原因'
  })
  if (i?.id) {
    const d = customerDetail(Number(i.id))
    eq(d?.taxClearanceFiles?.length, 0, '跨字段｜新增时证明=无 则附件被清')
    eq(d?.taxClearanceReason, '探针填写的无证明原因', '跨字段｜证明=无 时原因保留')
  }

  // 编辑：局部更新只改经验为否，举例与甲方客户名称都不传 → 服务端必须按合并后的记录清掉它们
  // （按请求体判会因为请求体里没有这两个键而漏清）
  const j = customerAdd({
    name: `探针局改经验客户${stamp}`,
    shortName: `探针改${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}J`,
    customerCode: `PRBJ${stamp}`,
    ...FULL_PAYLOAD
  })
  if (j?.id) {
    // 前置：确认落库时两项都有值，否则下面的"被清空"断言是空跑
    const before = customerDetail(Number(j.id))
    eq(before?.soeProjectExample, FULL_PAYLOAD.soeProjectExample, '跨字段｜局改前举例有值')
    eq(before?.clientPartyAName, FULL_PAYLOAD.clientPartyAName, '跨字段｜局改前甲方客户名称有值')
    customerUpdate({ id: j.id, soeProjectExperience: '否' })
    const d = customerDetail(Number(j.id))
    eq(d?.soeProjectExample, '', '跨字段｜局改经验为否后举例被清')
    eq(d?.clientPartyAName, '', '跨字段｜局改经验为否后甲方客户名称被清')
  }

  // 编辑：局部更新完全不带这批键 → 不得误清记录上本来合法的值
  // （这是「按合并后的记录算」与「按请求体算」的分水岭：按请求体判会把它们全清成空）
  const k = customerAdd({
    name: `探针局改无关客户${stamp}`,
    shortName: `探针无关${stamp}`,
    category: '民营',
    taxNumber: `PROBE${stamp}K`,
    customerCode: `PRBK${stamp}`,
    ...FULL_PAYLOAD
  })
  if (k?.id) {
    customerUpdate({ id: k.id, remark: '只改备注' })
    const d = customerDetail(Number(k.id))
    eq(d?.soeProjectExample, FULL_PAYLOAD.soeProjectExample, '跨字段｜只改备注不误清举例')
    eq(d?.clientPartyAName, FULL_PAYLOAD.clientPartyAName, '跨字段｜只改备注不误清甲方客户名称')
    eq(d?.taxClearanceFiles?.length, 1, '跨字段｜只改备注不误清附件')
  }

  // 已有非国企种子客户改成国企同样被清（种子记录与新增记录走的是同一段代码，但取值来源不同）
  const seedTarget = nonSoe.find((r) => !isEmptyNonSoe(r))
  if (seedTarget) {
    customerUpdate({ id: seedTarget.id, category: '国企' })
    const d = customerDetail(Number(seedTarget.id))
    ok(isEmptyNonSoe(d), `兜底｜种子非国企客户改国企后被清空 id=${seedTarget.id}`)
  } else {
    failures.push('兜底｜找不到带值的非国企种子样本，该分支未执行')
    asserted++
  }
}

// ==================== 主流程 ====================

async function main() {
  reg = await boot()
  const { list } = probePlacement()
  await probeLinkage(list)
  // 写路径会改动种子（类别改国企），故必须在种子断言之后跑
  const { rows, nonSoe } = probeSeed()
  if (rows.length) probeWrite(nonSoe || [])

  out('')
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 防空跑守卫：断言数过少说明大量分支因样本缺失被跳过，"0 失败"没有意义
  if (asserted < 100) {
    out('')
    out(`[空跑警告] 实际断言数 ${asserted} < 100，说明多数分支未被执行，本次结果不可采信`)
  }
  if (failures.length > 0) {
    out('')
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length > 0 || asserted < 100 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
