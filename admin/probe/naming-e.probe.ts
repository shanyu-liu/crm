// E 组命名/文案统一探针（2026-12-09，3.5.8.7 / 3.5.8.8）
// 覆盖：3.5.8.7-8 规则日志名称与字段名同页面 / 3.5.8.7-9 改判生成线索的日志措辞 /
//       3.5.8.8-14 字段定义的日志字段名、摘要、实体名与表单一致；页面文案（7-5、8-10、8-11、8-14）读源码核对
// mock 全 @ts-nocheck，文案写错 vue-tsc/eslint 查不出，必须实跑
import { readFileSync } from 'node:fs'
import path from 'node:path'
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
function ok(cond: boolean, label: string) {
  eq(!!cond, true, label)
}

let reg: Awaited<ReturnType<typeof boot>>
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const h = reg.matchMock(method, url)
  if (!h) throw new Error(`端点未注册：${method} ${url}`)
  return h({ ...ctx, url }) as any
}
const logsOf = (entityType: string, entityId: number | string) =>
  (call('GET', '/admin/sys/audit-log/list', { params: { entityType, entityId } }) as any[]) || []
// 源码按项目根定位：产物在 probe/dc-out/<名>/dist 下，cwd 由 run-all.sh 固定为 admin 根
const src = (rel: string) => readFileSync(path.resolve(process.cwd(), 'src', rel), 'utf8')

// ==================== 3.5.8.7-8 规则名称与字段名 ====================
async function probeRuleNames() {
  const { AUDIT_ENTITIES } = await import('@/config/auditEntities')
  const names: [string, string][] = [
    ['expiryClueRule', '合同到期线索规则'],
    ['biddingLossClueRule', '招投标未中标线索规则'],
    ['staleLeadReleaseRule', '超时释放规则']
  ]
  for (const [t, name] of names) {
    eq((AUDIT_ENTITIES as any)[t]?.label, name, `7-8｜${t} 日志模块名=菜单名`)
    const init = logsOf(t, 1).find((l: any) => l.action === 'create')
    eq(init?.entityName, name, `7-8｜${t} 初始配置日志记录名=菜单名`)
  }
  // 保存一次分配方式，日志字段名与取值同页面「按市场人员分配」
  const rules: [string, string][] = [
    ['/admin/crm/contract/expiry-clue-rule', 'expiryClueRule'],
    ['/admin/crm/bidding/loss-clue-rule', 'biddingLossClueRule']
  ]
  for (const [url, t] of rules) {
    const before = call('GET', url)
    call('PUT', url, { data: { assignByMarketOwner: !before.assignByMarketOwner } })
    const log = logsOf(t, 1)[0]
    const change = (log?.changes || []).find((c: any) => c.field === 'assignByMarketOwner')
    eq(change?.label, '按市场人员分配', `7-8｜${t} 日志字段名=页面字段名`)
    ok(
      [change?.before, change?.after].includes('按市场人员分配'),
      `7-8｜${t} 开关取值显示为「按市场人员分配」`
    )
    eq(log?.entityName, (names.find((n) => n[0] === t) || [])[1], `7-8｜${t} 保存日志记录名`)
    call('PUT', url, { data: { assignByMarketOwner: before.assignByMarketOwner } })
  }
  // 页面标题与菜单名一致；合同侧提示用合同字段叫法「市场人员」
  const expiryVue = src('views/system-config/expiry-clue-rule/index.vue')
  ok(expiryVue.includes('<span class="card-title">合同到期线索规则</span>'), '7-8｜合同到期页标题')
  ok(expiryVue.includes('分配给合同上的市场人员；'), '7-8｜合同到期提示用「市场人员」')
  ok(!expiryVue.includes('合同上的市场负责人'), '7-8｜合同到期提示不再写「市场负责人」')
  const lossVue = src('views/system-config/bidding-loss-clue-rule/index.vue')
  ok(lossVue.includes('<span class="card-title">招投标未中标线索规则</span>'), '7-8｜未中标页标题')
  const staleVue = src('views/system-config/stale-lead-release-rule/index.vue')
  ok(staleVue.includes('<span class="card-title">超时释放规则</span>'), '7-8｜超时释放页标题')
  // 3.5.8.7-5：提示补明顺延到期日口径
  ok(
    expiryVue.includes('顺延审批通过的合同以最近一次顺延到期日期为准，否则取合同结束日期'),
    '7-5｜到期前提前天数提示补明顺延到期日'
  )
}

// ==================== 3.5.8.7-9 改判生成线索的日志措辞 ====================
async function probeLossClueWording() {
  const { mockClues } = await import('@/mock/clue')
  const subs = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  const pending = (id: number) =>
    [...subs].reverse().find((a: any) => a.biddingId === id && a.status === '审批中')
  const all = call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 1000 } })
    .list as any[]
  const b = all.find(
    (x: any) => x.approvalStatus === '审批通过' && !x.bidResult && !x.voided && !pending(x.id)
  )
  ok(!!b, '7-9｜找到可登记结果的项目')
  if (!b) return
  const ruleBefore = call('GET', '/admin/crm/bidding/loss-clue-rule')
  call('PUT', '/admin/crm/bidding/loss-clue-rule', { data: { enabled: true, endDays: 90 } })
  const today = new Date().toISOString().slice(0, 10)
  const attach = [{ name: 'naming-e.pdf', size: 1 }]
  /** 提交开标结果并审批通过 */
  const submit = (data: any) => {
    call('POST', `/admin/crm/bidding/result/register/${b.id}`, { data })
    const apply = pending(b.id)
    if (!apply) return
    call('POST', '/admin/crm/approval-center/handle', {
      data: {
        sourceType: 'biddingResultSubmit',
        sourceId: apply.id,
        action: 'approve',
        comment: 'naming-e',
        operatorId: 1
      }
    })
  }
  const clueLog = () =>
    logsOf('biddingResult', b.id)
      .map((l: any) => String(l.summary || ''))
      .find((s: string) => s.includes('后按「招投标未中标线索规则」生成跟进线索'))
  try {
    // 先登记流标，项目结束时间留空：不进窗口，不生成线索
    submit({ result: 3, openSummaryAttachments: attach })
    const item = (call('GET', `/admin/crm/bidding/detail/${b.id}`).openResults || [])[0]
    ok(!!item, '7-9｜流标结果已生效')
    eq(clueLog(), undefined, '7-9｜无项目结束时间不生成线索')
    if (!item) return
    // 改判为未中标并填结束时间：生成线索，日志写「改判」
    submit({
      resultId: item.id,
      result: 2,
      projectEndTime: today,
      openSummaryAttachments: attach
    })
    const summary = clueLog()
    ok(!!summary, '7-9｜改判为未中标后生成了线索')
    ok(
      !!summary?.includes('开标结果由「已流标」改判为「未中标」后按「招投标未中标线索规则」'),
      `7-9｜改判日志措辞：${summary}`
    )
    ok(!summary?.includes('登记开标结果为'), '7-9｜改判不再写「登记开标结果为」')
    ok(
      mockClues.some((c: any) => c.sourceType === 4 && c.sourceRefId === b.id),
      '7-9｜线索已生成'
    )
  } finally {
    call('PUT', '/admin/crm/bidding/loss-clue-rule', {
      data: { enabled: ruleBefore.enabled, endDays: ruleBefore.endDays }
    })
  }
}

// ==================== 3.5.8.8-14 / 10 / 11 数据字典命名 ====================
async function probeDictNaming() {
  const { AUDIT_ENTITIES } = await import('@/config/auditEntities')
  eq((AUDIT_ENTITIES as any).dictDefinition?.label, '字段定义', '8-14｜日志模块名「字段定义」')
  const code = `naming_e_${Date.now()}`
  const base = { dictCode: code, dictName: '命名探针字段', fieldType: 'text', status: 1 }
  const loc = { menu: 'system', menuName: '系统配置', subPage: 'x', subModule: 'y' }
  const added = call('POST', '/admin/sys/dict/definition/add', { data: { ...base, ...loc } })
  try {
    const create = logsOf('dictDefinition', added.id).find((l: any) => l.action === 'create')
    // 列表摘要会追加「（创建方式：X）」，只核对前缀
    ok(
      !!create?.summary?.startsWith('新增字段定义「命名探针字段」'),
      `8-14｜新增日志摘要：${create?.summary}`
    )
    let dupMsg = ''
    try {
      call('POST', '/admin/sys/dict/definition/add', { data: { ...base, ...loc } })
    } catch (e: any) {
      dupMsg = String(e?.message || e)
    }
    eq(dupMsg, '该字段编码已存在，请检查', '8-14｜重复编码提示')
    call('PUT', '/admin/sys/dict/definition/update', {
      data: { id: added.id, dictName: '命名探针字段2', required: 1 }
    })
    const upd = logsOf('dictDefinition', added.id).find((l: any) => l.action === 'update')
    const labels = (upd?.changes || []).map((c: any) => c.label)
    ok(labels.includes('字段名称'), `8-14｜编辑日志字段名「字段名称」：${labels.join('、')}`)
    const req = (upd?.changes || []).find((c: any) => c.field === 'required')
    eq(req?.before, '非必填', '8-14｜必填取值「非必填」')
    const { getEntityFieldLabels } = await import('@/mock/auditFieldLabels')
    const fl = getEntityFieldLabels('dictDefinition')
    eq(fl.dictCode, '字段编码', '8-14｜日志字段名「字段编码」')
    eq(fl.fieldType, '控件类型', '8-14｜日志字段名「控件类型」')
  } finally {
    call('DELETE', `/admin/sys/dict/definition/delete/${added.id}`)
  }
  const del = logsOf('dictDefinition', added.id).find((l: any) => l.action === 'delete')
  ok(
    !!del?.summary?.startsWith('删除字段定义「命名探针字段2」'),
    `8-14｜删除日志摘要：${del?.summary}`
  )
  // 页面文案读源码核对
  const form = src('views/system-config/dictionary/components/CategoryFormDialog.vue')
  ok(form.includes(":title=\"isEditing ? '编辑字段定义' : '新增字段定义'\""), '8-14｜窗口标题')
  ok(form.includes('label="字段编码"') && form.includes('label="字段名称"'), '8-14｜表单标签')
  ok(form.includes('label="控件类型"'), '8-14｜表单标签「控件类型」')
  ok(form.includes("ElMessage.success('字段定义已保存')"), '8-14｜保存提示')
  ok(!/字典分类|字典名称|字典编码/.test(form.replace(/<!--[\s\S]*?-->/g, '')), '8-14｜表单无旧叫法')
  ok(
    form.includes("'下拉单选、下拉多选、单选组、多选组、级联选择需维护字典项作为选项'"),
    '8-11｜控件类型说明列全 5 种'
  )
  const page = src('views/system-config/dictionary/index.vue')
  // 按钮接入权限 v-if 后 prettier 会把闭合 > 折到下一行，按「文本 + 闭合标签」匹配
  ok(/>新增字段定义<\/ElButton\s*>/.test(page), '8-14｜按钮「新增字段定义」')
  ok(page.includes('label="含非必填位置"'), '8-14｜筛选「含非必填位置」')
  const positions = src('views/system-config/dictionary/components/FieldPlacementDialog.vue')
  ok(
    positions.includes("'必填' : '非必填'") && !positions.includes("'选填'"),
    '8-14｜出现位置「非必填」'
  )
  const panel = src('views/system-config/dictionary/components/FieldPropertyPanel.vue')
  ok(
    panel.includes('label="字段名称"') &&
      panel.includes('label="字段编码"') &&
      panel.includes('label="控件类型"'),
    '8-14｜编排属性面板标签'
  )
  const itemForm = src('views/system-config/dictionary/components/DictItemFormDialog.vue')
  ok(
    itemForm.includes('placeholder="同一字典内分级时选择（可空），跨字典对应请在枚举映射中配置"'),
    '8-10｜上级字典项提示'
  )
}

async function main() {
  reg = await boot()
  await probeRuleNames()
  await probeLossClueWording()
  await probeDictNaming()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed} 失败：${failures.length}`)
  if (asserted < 30) out(`[空跑警告] 断言数 ${asserted} < 30，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 30 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
