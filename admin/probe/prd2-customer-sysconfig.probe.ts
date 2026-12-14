// 疑点修复探针：客户管理 1/2/3/4/6 + 系统配置 3/5/6/7/9/11/12 的运行时口径
// mock 全 @ts-nocheck，静态检查查不出数据关系，必须实跑；断言数低于阈值判空跑不可采信
import { boot, PROBE_APPROVER } from './entry'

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
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url }) as any
}
// ==================== 客户 1：全景经营数据按客户真实汇总 ====================
async function probePanorama() {
  const { mockContracts, mockPayments } = await import('../src/mock/contract')
  const { getOpportunitiesByCustomerMock } = await import('../src/mock/opportunity')
  const { getVisitsByCustomerMock } = await import('../src/mock/visit')
  const EXCL = ['未提交', '已驳回', '流程作废', '合同作废']
  let nonZero = 0
  for (const id of [1, 2, 3, 6, 9, 12]) {
    const s = call('GET', `/admin/crm/customer/panorama/stats/${id}`)
    const opps = getOpportunitiesByCustomerMock(id).filter((o: any) => o.stage !== 8)
    const cs = mockContracts.filter((c: any) => c.customerId === id && !EXCL.includes(c.status))
    const ids = cs.map((c: any) => c.id)
    const received = mockPayments
      .filter((p: any) => ids.includes(p.contractId) && p.status === '已收款')
      .reduce((n: number, p: any) => n + (p.actualAmount ?? p.planAmount), 0)
    eq(s.opportunityCount, opps.length, `客户${id} 商机数`)
    eq(s.contractCount, cs.length, `客户${id} 合同数`)
    // 签约额只算已生效合同（审批通过、扫描件已归档），合同数仍排除草稿/作废
    eq(
      s.totalAmount,
      cs
        .filter((c: any) => ['审批通过', '扫描件已归档'].includes(c.status))
        .reduce((n: number, c: any) => n + (Number(c.amount) || 0), 0),
      `客户${id} 签约额`
    )
    eq(s.receivedAmount, received, `客户${id} 回款`)
    eq(s.visitCount, getVisitsByCustomerMock(id).length, `客户${id} 拜访数`)
    if (s.contractCount && s.receivedAmount) nonZero++
  }
  // 两次请求同一客户结果一致：不再是随机数
  const a = call('GET', '/admin/crm/customer/panorama/stats/2')
  const b = call('GET', '/admin/crm/customer/panorama/stats/2')
  eq(JSON.stringify(a), JSON.stringify(b), '同一客户两次统计一致')
  ok(nonZero > 0, '至少一个样本客户合同数与回款均非 0（防样本空跑）')
}

// ==================== 客户 2/3：关键人交付项目回源 + 录入人取登录人 ====================
async function probeKeyPerson() {
  const { mockUnitDeliveryProjects } = await import('../src/mock/customerBusinessUnit.seed')
  const r = call('GET', '/admin/crm/customer/key-person/delivery-projects', {
    params: { keyPersonId: 1 }
  })
  eq(r.list.length, 3, '关键人1 关联交付项目数')
  r.list.forEach((p: any) => {
    const src = mockUnitDeliveryProjects.find((x: any) => x.id === p.id)
    ok(!!src && src.name === p.name && src.amount === p.amount, `项目${p.id} 与经营单元同一份数据`)
    ok(!!p.contractCode, `项目${p.id} 合同编号回源非空`)
  })
  const list = call('GET', '/admin/crm/customer/key-person/list', { params: { customerId: 1 } })
  eq(list.find((p: any) => p.id === 1)?.deliveryProjectCount, 3, '列表交付项目数与明细一致')
  // 改单元侧项目名，关键人侧立即可见（证明不是快照）
  const src = mockUnitDeliveryProjects.find((x: any) => x.id === 46)
  const old = src.name
  src.name = old + '-改名'
  const again = call('GET', '/admin/crm/customer/key-person/delivery-projects', {
    params: { keyPersonId: 1 }
  })
  ok(
    again.list.some((p: any) => p.name === old + '-改名'),
    '单元侧改名后关键人侧同步'
  )
  src.name = old
  const added = call('POST', '/admin/crm/customer/key-person/add', {
    data: {
      ...PROBE_APPROVER,
      customerId: 1,
      name: '探针关键人',
      creatorName: '伪造',
      creatorDept: '伪造部'
    }
  })
  const kp = call('GET', '/admin/crm/customer/key-person/list', { params: { customerId: 1 } }).find(
    (p: any) => p.name === '探针关键人'
  )
  ok(!!added && !!kp, '新增关键人落库')
  eq(kp?.creatorName, '超级管理员', '录入人取登录人而非前端传值')
  eq(kp?.creatorDept, '总公司', '录入部门取登录人档案部门')
}
// ==================== 客户 6：拜访人/待办负责人不能选停用人员 ====================
async function probeVisit() {
  // 被测模块一律动态导入（探针约束，见 entry.ts）
  const { uniqueUserIdByName } = await import('../src/mock/organization')
  // 拜访日期服务端限制不早于今天往前 14 天，取当天，避免写死日期随时间失效
  const base = {
    visitDate: new Date().toISOString().slice(0, 10),
    customerId: 2,
    customerName: '探针客户'
  }
  // 拜访人改为一律取当前登录人、忽略请求体：传停用人员姓名也不会落成拜访人
  const forged = call('POST', '/admin/crm/visit/add', { data: { ...base, applicant: '周八' } })
  ok(
    !!forged?.applicant && forged.applicant !== '周八',
    `拜访人取登录人、不采用请求体传入的停用人员｜实际=${forged?.applicant}`
  )
  throws(
    () =>
      call('POST', '/admin/crm/visit/add', {
        // 认人只按编号：传停用人员「周八」的人员编号
        data: {
          ...base,
          applicant: '张伟',
          todoList: [
            { content: 'x', assigneeId: uniqueUserIdByName('周八'), dueDate: '2026-12-31' }
          ]
        }
      }),
    /已停用/,
    '停用人员不能做待办负责人'
  )
  const v = call('POST', '/admin/crm/visit/add', { data: { ...base, applicant: '张伟' } })
  ok(!!v?.id, '启用人员可正常新增拜访')
}

// ==================== 系统配置 3：删除字段定义 ====================
function probeDeleteDefinition() {
  const loc = {
    menu: 'customer',
    menuName: '客户管理',
    subPage: 'customer_detail',
    subPageName: '客户详情',
    subModule: 'key_person',
    subModuleName: '关键人'
  }
  const def = call('POST', '/admin/sys/dict/definition/add', {
    data: { dictCode: 'probeDelField', dictName: '探针字段', fieldType: 'select', ...loc }
  })
  call('POST', '/admin/sys/dict/item/add', {
    data: { dictCode: 'probeDelField', itemCode: 'a', itemName: 'A' }
  })
  call('POST', '/admin/sys/dict/placement/add', { data: { dictCode: 'probeDelField', ...loc } })
  call('DELETE', `/admin/sys/dict/definition/delete/${def.id}`)
  const items = call('GET', '/admin/sys/dict/item/list', { params: { dictCode: 'probeDelField' } })
  eq(items.list.length, 0, '无共用编码时删定义一并删字典项')
  const left = call('GET', '/admin/sys/dict/placement/list', {
    params: { dictCode: 'probeDelField' }
  })
  eq(left.list.length, 0, '删定义清理本位置编排记录')
  // 被其他位置编排引用（列表列降级到本定义）的定义不可删。
  // 字典一码一名改造后种子编排均精确命中本位置定义、已无降级借用，故自建「外部位置编排降级到本定义」的样本
  const ref = call('POST', '/admin/sys/dict/definition/add', {
    data: { dictCode: 'probeRefField', dictName: '探针被引用字段', fieldType: 'text', ...loc }
  })
  const listLoc = {
    menu: 'customer',
    menuName: '客户管理',
    subPage: 'customer_list',
    subPageName: '客户档案',
    subModule: 'list_column',
    subModuleName: '列表列'
  }
  const extPlacement = call('POST', '/admin/sys/dict/placement/add', {
    data: { dictCode: 'probeRefField', nodeType: 'column', ...listLoc }
  })
  throws(
    () => call('DELETE', `/admin/sys/dict/definition/delete/${ref.id}`),
    /仅可停用/,
    '被其他编排引用的定义禁止删除'
  )
  const still = call('GET', `/admin/sys/dict/definition/detail/${ref.id}`)
  eq(still?.id, ref.id, '拦截后定义仍在')
  // 撤掉外部引用后可删，确认拦截原因确为外部编排引用
  call('DELETE', `/admin/sys/dict/placement/delete/${extPlacement.id}`)
  call('DELETE', `/admin/sys/dict/definition/delete/${ref.id}`)
  ok(
    !call('GET', '/admin/sys/dict/definition/list', {
      params: { page: 1, pageSize: 9999 }
    }).list.some((d: any) => d.id === ref.id),
    '撤掉外部引用后定义可删'
  )
}

// ==================== 系统配置 5：合同主体删除前查引用 ====================
function probeContractSubject() {
  const list = call('GET', '/admin/crm/contract-subject/list', {
    params: { page: 1, pageSize: 9999 }
  })
  const subjects = list.list || []
  ok(subjects.length > 0, '样本：合同主体非空')
  // 签约主体 5013381 被合同1 引用
  const used = subjects.find((s: any) => s.id === 5013381)
  ok(!!used, '样本：合同1 的签约主体存在')
  if (used) {
    throws(
      () => call('DELETE', `/admin/crm/contract-subject/delete/${used.id}`),
      /仅可停用/,
      '被合同引用的主体禁止删除'
    )
  }
  const bidUsed = subjects.find((s: any) => s.subjectName === '杭州佐依')
  if (bidUsed) {
    throws(
      () => call('DELETE', `/admin/crm/contract-subject/delete/${bidUsed.id}`),
      /仅可停用/,
      '被招投标引用的主体禁止删除'
    )
  }
  const fresh = call('POST', '/admin/crm/contract-subject/add', {
    data: { subjectName: '探针主体', registerPlace: '上海', status: 1 }
  })
  call('DELETE', `/admin/crm/contract-subject/delete/${fresh.id}`)
  const after = call('GET', '/admin/crm/contract-subject/list', {
    params: { page: 1, pageSize: 9999 }
  })
  ok(!after.list.some((s: any) => s.id === fresh.id), '无引用主体可删除')
}
// ==================== 系统配置 6/7：线索规则服务端校验 + 到期文案 ====================
async function probeRulesAndExpiry() {
  for (const bad of [0, 366, 1.5, 'abc']) {
    throws(
      () => call('PUT', '/admin/crm/bidding/loss-clue-rule', { data: { endDays: bad } }),
      /1-365/,
      `未中标线索规则拒绝天数 ${String(bad)}`
    )
  }
  const before = call('GET', '/admin/crm/bidding/loss-clue-rule')
  call('PUT', '/admin/crm/bidding/loss-clue-rule', { data: { endDays: 30 } })
  eq(call('GET', '/admin/crm/bidding/loss-clue-rule').endDays, 30, '合法天数可保存')
  call('PUT', '/admin/crm/bidding/loss-clue-rule', { data: { endDays: before.endDays } })

  const { expiryStatusText } = await import('../src/mock/contractExpiryClue')
  eq(expiryStatusText('2026-11-11', '2026-11-01'), '将于 2026-11-11 到期（剩 10 天）', '未到期文案')
  eq(expiryStatusText('2026-10-01', '2026-11-01'), '已于 2026-10-01 到期', '已到期文案')
  eq(expiryStatusText('2026-11-01', '2026-11-01'), '已于 2026-11-01 到期', '当天到期按已到期')
  // 端到端：自动生成的到期线索详情不再一律写「已到期」
  const { mockContracts, generateClueFromContractMock } = await import('../src/mock/contract')
  const target = mockContracts.find(
    (c: any) => !c.clueGenerated && ['审批通过', '扫描件已归档'].includes(c.status)
  )
  ok(!!target, '样本：存在未生成线索的生效合同')
  if (target) {
    const saved = { exp: target.expiryDate, ext: target.extendedExpiryDate }
    target.extendedExpiryDate = null
    target.expiryDate = '2099-12-31'
    const { clueId } = generateClueFromContractMock(target.id)
    const { getClueDetailMock } = await import('../src/mock/clue')
    const clue = getClueDetailMock(clueId)
    ok(/将于 2099-12-31 到期（剩 \d+ 天）/.test(clue?.detail || ''), `到期线索文案=${clue?.detail}`)
    target.expiryDate = saved.exp
    target.extendedExpiryDate = saved.ext
  }
}

// ==================== 系统配置 9：级联树形选项防环 ====================
function probeCascaderItems() {
  const code = 'probeCascader'
  const p = call('POST', '/admin/sys/dict/item/add', {
    data: { dictCode: code, itemCode: 'p', itemName: '父' }
  })
  const c = call('POST', '/admin/sys/dict/item/add', {
    data: { dictCode: code, itemCode: 'c', itemName: '子', parentItemId: p.id }
  })
  throws(
    () => call('PUT', '/admin/sys/dict/item/update', { data: { id: p.id, parentItemId: c.id } }),
    /自身或其下级/,
    '上级不能是自己的下级'
  )
  throws(
    () => call('PUT', '/admin/sys/dict/item/update', { data: { id: p.id, parentItemId: p.id } }),
    /自身或其下级/,
    '上级不能是自身'
  )
}

// ==================== 系统配置 11/12：唯一性查重 + 重复列 ====================
function probeUniqueAndColumns() {
  const loc = { menu: 'customer', subPage: 'customer_detail', subModule: 'key_person' }
  const fields = call('GET', '/admin/sys/dict/placement/fields-by-location', { params: loc }).list
  // 一码一名改码后编码带实体前缀（keyPersonPhone），记录属性名仍是 phone，按 dataKey 定位
  const phone = fields.find((f: any) => f.dataKey === 'phone')
  ok(!!phone?.defId, '样本：关键人表单绑定了联系电话')
  if (phone?.defId) {
    call('PUT', '/admin/sys/dict/definition/update', {
      data: { id: phone.defId, validation: { unique: true } }
    })
    const add = (n: string) =>
      call('POST', '/admin/crm/customer/key-person/add', {
        data: { ...PROBE_APPROVER, customerId: 2, name: n, phone: '13999990001' }
      })
    add('唯一一号')
    throws(() => add('唯一二号'), /已存在，不允许重复/, '开启唯一性后新增查重')
    call('PUT', '/admin/sys/dict/definition/update', {
      data: { id: phone.defId, validation: phone.validation ?? null }
    })
    ok(!!add('唯一三号'), '关闭唯一性后不再查重')
  }
  const listLoc = { menu: 'customer', subPage: 'customer_list', subModule: 'list_column' }
  const cols = call('GET', '/admin/sys/dict/placement/fields-by-location', { params: listLoc }).list
  const anyCol = cols.find((c: any) => c.nodeType === 'column' && c.dictCode)
  ok(!!anyCol, '样本：客户列表有列')
  if (anyCol) {
    throws(
      () =>
        call('POST', '/admin/sys/dict/placement/add', {
          data: { dictCode: anyCol.dictCode, nodeType: 'column', ...listLoc }
        }),
      /该列已存在/,
      '服务端拦截重复列'
    )
  }
}

async function main() {
  reg = await boot()
  const steps: [string, () => unknown][] = [
    ['全景', probePanorama],
    ['关键人', probeKeyPerson],
    ['拜访', probeVisit],
    ['删除定义', probeDeleteDefinition],
    ['合同主体', probeContractSubject],
    ['规则与到期', probeRulesAndExpiry],
    ['级联', probeCascaderItems],
    ['唯一与列', probeUniqueAndColumns]
  ]
  for (const [name, fn] of steps) {
    try {
      await fn()
    } catch (e: any) {
      failures.push(`[${name}] 崩溃：${e?.stack || e}`)
    }
  }
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 60) failures.push(`断言数 ${asserted} 低于 60，判空跑`)
  out(`通过：${passed} 失败：${failures.length} 断言：${asserted}`)
  process.exit(failures.length ? 1 : 0)
}
main()
