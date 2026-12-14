// 导入导出字段全量核对探针：主表导出列、明细 Sheet、导入模板字段逐列实跑核对
//
// 为什么必须实跑：mock 全 @ts-nocheck，导出列 prop 写错或数据键漂移时，
// Excel 那一列整列为空，vue-tsc / eslint / 单测都看不出来。
//
// 口径：
// 1) 主表导出：按页面同一入口（DynamicTable 的列加载口径 + 页面 exportConfig）生成导出列，
//    再用页面同一取数接口拉全量数据，逐列统计填充率；整列全空的列单独列出复核。
// 2) 改码前后：对比改码前（编排/定义还原成旧码）与改码后的导出列 prop/表头，以及导入模板字段。
// 3) 导入模板：每个模板的表头无重复、prop 无重复、枚举列有可选项；
//    合成一行合法数据走页面同一套校验与 enrich，确认字段能落到提交负载上。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const notes: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => process.stdout.write(s + '\n')
function eq(actual: unknown, expected: unknown, label: string) {
  ok(actual === expected, `${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}

await boot()
const { ref } = await import('vue')
// 截获消息提示：导出/导入组合式失败时只弹 ElMessage，node 里无 DOM，改为记录下来供判断
{
  const ep: any = await import('element-plus')
  const msgs: { type: string; text: string }[] = ((globalThis as any).__probeMessages ||= [])
  for (const t of ['success', 'warning', 'error', 'info']) {
    ep.ElMessage[t] = (p: unknown) =>
      msgs.push({ type: t, text: typeof p === 'string' ? p : String((p as any)?.message ?? '') })
  }
}
const { getFieldsByPlacement } = await import('@/api/dictionary')
const { fieldKey } = await import('@/components/DynamicForm/fieldKey')
const { poolSourcesFor, excludedCodesFor, toPlacementKey } = await import('@/config/fieldPool')
const { mockFieldPlacements } = await import('@/mock/dict/fieldPlacements')
const { mockDictDefinitions } = await import('@/mock/dictionary')
const { readFileSync } = await import('node:fs')

// ---------- 列表列加载：与 DynamicTable.load + buildCandidates 同口径 ----------
async function loadListColumns(menu: string, subPage: string, subModule: string) {
  const { data } = await getFieldsByPlacement({ menu, subPage, subModule })
  const configured = (data?.list || [])
    .filter((c: any) => c.nodeType === 'column' && c.status !== 0 && c.visible !== 0)
    .sort((a: any, b: any) => (a.orderNum || 0) - (b.orderNum || 0))
  const selfKey = toPlacementKey(menu, subPage, subModule)
  const sources = poolSourcesFor(selfKey)
  const excluded = excludedCodesFor(selfKey)
  const seen = new Set(configured.map((c: any) => fieldKey(c)))
  const candidates: any[] = []
  let order = Math.max(0, ...configured.map((c: any) => c.orderNum || 0))
  for (const key of sources) {
    const [m, s, sm] = key.split('/')
    const list =
      (await getFieldsByPlacement({ menu: m, subPage: s, subModule: sm })).data?.list || []
    for (const item of list as any[]) {
      const isField = item.nodeType === 'field' || item.nodeType === 'column'
      if (!isField || item.status === 0 || item.columnFormat === 'index') continue
      const isExcluded = excluded.has(item.dictCode) || excluded.has(fieldKey(item))
      if (!item.dictCode || seen.has(fieldKey(item)) || isExcluded) continue
      seen.add(fieldKey(item))
      order += 1
      const label = item.columnLabel || item.title || item.dictName
      candidates.push(
        item.nodeType === 'column'
          ? { ...item, orderNum: order, visible: 1 }
          : {
              ...item,
              nodeType: 'column',
              orderNum: order,
              visible: 1,
              columnLabel: label,
              columnFormat: 'text'
            }
      )
    }
  }
  return { configured, candidates, all: [...configured, ...candidates] }
}

/** 拉全量：分页接口 { list, pagination } 或数组 */
async function fetchAll(fn: (p: any) => Promise<any>, params: any = {}) {
  const res = await fn({ ...params, page: 1, pageSize: 100 })
  const d = res?.data
  if (Array.isArray(d)) return d
  const first = d?.list || []
  const total = d?.pagination?.total ?? first.length
  const rows = [...first]
  for (let page = 2; rows.length < total && page < 200; page++) {
    const more = (await fn({ ...params, page, pageSize: 100 })).data?.list || []
    if (!more.length) break
    rows.push(...more)
  }
  return rows
}

const isBlank = (v: unknown) => v == null || v === '' || v === '-'

// ---------- 截获下载：页面导出/模板下载调 saveAs 后从这里回读真实 xlsx ----------
const XLSX = await import('xlsx')
const saved: { name: string; blob: Blob }[] = ((globalThis as any).__probeSaved ||= [])
const auditSheets: { fileName: string; sheets: any[] }[] = ((globalThis as any).__probeExports ||=
  [])
const messages: { type: string; text: string }[] = ((globalThis as any).__probeMessages ||= [])
async function readWorkbook(blob: Blob) {
  const wb = XLSX.read(new Uint8Array(await blob.arrayBuffer()), { type: 'array' })
  return wb.SheetNames.map((name) => ({
    name,
    aoa: XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], { header: 1, defval: '' })
  }))
}

/** 跑一次页面导出组合式，返回生成的 xlsx 各 Sheet（表头+数据） */
async function runExport(handleExport: () => Promise<void>) {
  const before = saved.length
  const msgBefore = messages.length
  await handleExport()
  const errs = messages.slice(msgBefore).filter((m) => m.type === 'error' || m.type === 'warning')
  if (saved.length === before) return { sheets: [] as any[], errs }
  return { sheets: await readWorkbook(saved[saved.length - 1].blob), errs }
}

// ---------- 导出用例：与各页面传参一致（筛选全空 = 导出全量） ----------
const opp: any = await import('@/api/opportunity')
const clueApi: any = await import('@/api/clue')
const cust: any = await import('@/api/customer')
const { getUserList } = await import('@/api/organization')
const { getRoleList, getMenuTree } = await import('@/api/permission')
const { getDepartmentTree } = await import('@/api/organization')
const { getArchiveList } = await import('@/api/contractFlow')
const { getDocReviewList } = await import('@/api/bidDocument')
const { getContractSubjectList } = await import('@/api/contractSubject')
const { getCrawlerPlatformList } = await import('@/api/crawlerConfig')
const { getKeyPersonList } = await import('@/api/customerKeyPerson')
const { fetchAllPages } = await import('@/utils/http/pagination')
const { useExcelExport } = await import('@/composables/useExcelExport')
const { listToExportColumns } = await import('@/components/DynamicForm/exportColumns')
const { flattenMenus } = await import('@/views/permission/menu/filterUtils')

const oppTags = { stage: opp.stageTagMap, assignStatus: opp.assignStatusMap }
const oppSeaTags = { ...oppTags, leadLevel: opp.leadLevelTagMap }
const clueTags = {
  customerGrade: cust.gradeTagMap,
  validStatus: clueApi.clueValidStatusMap,
  assignStatus: clueApi.clueAssignStatusMap,
  auditStatus: clueApi.clueAuditStatusMap
}
const flatTree = (tree: any[]): any[] => tree.flatMap((n) => [n, ...flatTree(n.children || [])])

/** 页面导出入口：build(listColumns, hiddenCodes) 返回 handleExport */
type Case = {
  name: string
  loc: string
  build: (cols: any, hidden: any) => Promise<() => Promise<void>>
}
const generic =
  (fileName: string, fetchAll: () => Promise<any[]>, tagMaps: any = {}) =>
  (cols: any, hidden: any) =>
    Promise.resolve(
      useExcelExport({
        fetchAll,
        columns: () => listToExportColumns(cols.value, hidden.value, {}, tagMaps),
        fileName
      }).handleExport
    )

const CASES: Case[] = [
  {
    name: '客户档案',
    loc: 'customer/customer_list/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/customer/archive/exportConfig')
      const f = {
        code: '',
        name: '',
        taxNumber: '',
        industryLine: '',
        category: '',
        customerType: '',
        customerStatus: undefined,
        approvalStatus: '',
        customerGrade: undefined,
        source: undefined,
        ownerId: undefined,
        dateRange: []
      }
      return m.useCustomerExport(f, c, h).handleExport
    }
  },
  {
    name: '合同列表',
    loc: 'contract/contract_list/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/contract/list/exportConfig')
      const q: any = await import('@/views/contract/list/filterQuery')
      return m.useContractExport(q.createContractFilterForm(), c, h).handleExport
    }
  },
  {
    name: '线索列表',
    loc: 'clue/clue_list/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/clue/list/exportConfig')
      // 筛选表单取列表页同一工厂：手写字面量会随筛选项演进而缺键（曾缺 ownerIds 致导出崩溃）
      const q: any = await import('@/views/clue/list/filterQuery')
      const f = q.createClueFilterForm()
      return m.useClueExport(f, { listColumns: c, hiddenCodes: h, tagMaps: clueTags }, () => 1)
        .handleExport
    }
  },
  {
    name: '线索分配',
    loc: 'clue/clue_pending/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/clue/list/exportConfig')
      return m.useClueDerivedExport({
        fetchAll: () => fetchAllPages((p: any) => clueApi.getCluePendingList({ ...p })),
        fileName: '线索分配',
        source: { listColumns: c, hiddenCodes: h, tagMaps: clueTags }
      }).handleExport
    }
  },
  {
    name: '线索公海池',
    loc: 'clue/clue_sea/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/clue/list/exportConfig')
      return m.useClueDerivedExport({
        fetchAll: () => fetchAllPages((p: any) => clueApi.getClueSeaPoolList({ ...p })),
        fileName: '线索公海池',
        source: { listColumns: c, hiddenCodes: h, tagMaps: clueTags }
      }).handleExport
    }
  },
  {
    name: '爬虫线索审核',
    loc: 'clue/clue_crawler_audit/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/clue/list/exportConfig')
      return m.useClueDerivedExport({
        fetchAll: () => fetchAllPages((p: any) => clueApi.getClueCrawlerAuditList({ ...p })),
        fileName: '爬虫线索审核',
        source: { listColumns: c, hiddenCodes: h, tagMaps: clueTags, rawSource: true }
      }).handleExport
    }
  },
  {
    name: '商机列表',
    loc: 'opportunity/opportunity_list/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/opportunity/list/exportConfig')
      // 与列表页同一筛选初始值工厂，避免手写字面量缺键
      const q: any = await import('@/views/opportunity/list/listHelpers')
      const f = q.createOpportunityFilterForm()
      return m.useOpportunityExport(
        f,
        { listColumns: c, hiddenCodes: h, tagMaps: oppTags, slotCodes: m.OPP_LIST_SLOT_CODES },
        () => false
      ).handleExport
    }
  },
  {
    name: '商机待分配',
    loc: 'opportunity/opportunity_pending/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/opportunity/pending-assign/exportConfig')
      // 与待分配页同一筛选初始值工厂，避免手写字面量缺键
      const q: any = await import('@/views/opportunity/pending-assign/queryHelpers')
      const f = q.createPendingAssignFilterForm()
      return m.usePendingAssignExport(f, {
        listColumns: c,
        hiddenCodes: h,
        tagMaps: oppTags,
        slotCodes: ['source', 'leadLevel', 'businessTypes', 'attachments', 'budget']
      }).handleExport
    }
  },
  {
    name: '商机公海池',
    loc: 'opportunity/opportunity_sea/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/opportunity/sea-pool/exportConfig')
      return m.useSeaPoolExport(
        { name: '', source: undefined },
        {
          listColumns: c,
          hiddenCodes: h,
          tagMaps: oppSeaTags,
          slotCodes: [
            'source',
            'convertStatus',
            'leadLevel',
            'businessTypes',
            'relatedTenderUrl',
            'attachments',
            'budget'
          ]
        }
      ).handleExport
    }
  },
  {
    name: '拜访记录',
    loc: 'customer/visit_record/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/visit/exportConfig')
      const f = {
        customerName: '',
        applicantId: null,
        visitMethod: '',
        dateRange: [],
        createTimeRange: []
      }
      return m.useVisitExport(f, c, h).handleExport
    }
  },
  {
    name: '招投标列表',
    loc: 'bidding/bidding_list/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/bidding/list/exportConfig')
      const f = {
        code: '',
        name: '',
        customerName: '',
        ownerId: null,
        deliveryOwnerId: null,
        marketOwnerId: null,
        status: undefined,
        approvalStatus: '',
        createType: '',
        createMode: '',
        bidType: '',
        deadlineRange: undefined
      }
      return m.useBiddingExport(f, c, h, () => false).handleExport
    }
  },
  {
    name: '投标费用',
    loc: 'bidding/bidding_fee/fee_list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/bidding/fee/exportConfig')
      return m.useFeeExport(m.emptyFeeFilter(), c, h).handleExport
    }
  },
  {
    name: '立项分配',
    loc: 'bidding/bidding_assign/list_column',
    build: async (c, h) => {
      const s: any = await import('@/views/bidding/shared/assignExportColumns')
      return useExcelExport({
        fetchAll: () => fetchAllPages((p: any) => opp.getBiddingAssignList({ ...p })),
        columns: () =>
          listToExportColumns(
            c.value,
            h.value,
            s.buildAssignExportFormatters('待分配'),
            oppSeaTags
          ),
        fileName: '招投标立项分配'
      }).handleExport
    }
  },
  {
    name: '待立项',
    loc: 'bidding/bidding_assign/list_column',
    build: async (c, h) => {
      const s: any = await import('@/views/bidding/shared/assignExportColumns')
      return useExcelExport({
        fetchAll: () => fetchAllPages((p: any) => opp.getBiddingPendingInitList({ ...p })),
        columns: () =>
          listToExportColumns(
            c.value,
            h.value,
            s.buildAssignExportFormatters('已分配'),
            oppSeaTags
          ),
        fileName: '招投标待立项'
      }).handleExport
    }
  },
  {
    name: '标书审核',
    loc: 'bidding/bidding_doc_review/review_list_column',
    build: async (c, h) => {
      const s: any = await import('@/views/bidding/doc-review/constants')
      return useExcelExport({
        fetchAll: () => fetchAllPages((p: any) => getDocReviewList({ ...p })),
        columns: () => listToExportColumns(c.value, h.value, s.reviewExportFormatters),
        fileName: '标书审核'
      }).handleExport
    }
  },
  {
    name: '企业信用-基础信息',
    loc: 'bidding/bidding_credit/basic_list_column',
    build: async (c) => {
      const m: any = await import('@/views/bidding/credit/exportConfig')
      return m.useCreditBasicExport(() => '', c).handleExport
    }
  },
  {
    name: '企业信用-证照',
    loc: 'bidding/bidding_credit/license_list_column',
    build: async (c) => {
      const m: any = await import('@/views/bidding/credit/exportConfig')
      return m.useCreditLicenseExport(() => ({}), c).handleExport
    }
  },
  {
    name: '合同归档',
    loc: 'contract/contract_archive/list_column',
    build: async (c, h) => {
      const m: any = await import('@/views/contract/archive/exportConfig')
      return m.useArchiveExport(() => fetchAllPages((p: any) => getArchiveList({ ...p })), c, h)
        .handleExport
    }
  },
  {
    name: '岗位',
    loc: 'organization/org_position/position_list',
    build: async (c, h) => {
      const m: any = await import('@/views/organization/position/exportConfig')
      return m.usePositionExport({ keyword: '' }, c, h).handleExport
    }
  },
  {
    name: '用户',
    loc: 'organization/org_user/user_list',
    build: async (c, h) => {
      const m: any = await import('@/views/organization/user/exportConfig')
      return m.useUserExport(() => fetchAllPages((p: any) => getUserList({ ...p })), c, h)
        .handleExport
    }
  },
  {
    name: '部门',
    loc: 'organization/org_department/dept_list',
    build: async (c, h) => {
      const m: any = await import('@/views/organization/department/exportConfig')
      const tags = {
        type: { 省公司: { label: '省公司' }, 分公司: { label: '分公司' }, 部门: { label: '部门' } }
      }
      return m.useDepartmentExport(
        async () => flatTree((await getDepartmentTree()).data || []),
        c,
        h,
        tags
      ).handleExport
    }
  },
  {
    name: '角色',
    loc: 'permission/perm_role/role_list',
    build: async (c, h) => {
      const m: any = await import('@/views/permission/role/exportConfig')
      return m.useRoleExport(() => fetchAllPages((p: any) => getRoleList({ ...p })), c, h)
        .handleExport
    }
  },
  {
    name: '菜单',
    loc: 'permission/perm_menu/menu_list',
    build: async (c, h) => {
      const m: any = await import('@/views/permission/menu/exportConfig')
      const tags = {
        type: { '0': { label: '目录' }, '1': { label: '菜单' }, '2': { label: '按钮' } }
      }
      return m.useMenuExport(async () => flattenMenus((await getMenuTree()).data || []), c, h, tags)
        .handleExport
    }
  },
  {
    name: '合同主体',
    loc: 'system_config/sys_contract_subject/subject_list',
    build: async (c, h) => {
      const m: any = await import('@/views/system-config/contract-subject/exportConfig')
      const tags = { status: { '1': { label: '启用' }, '0': { label: '停用' } } }
      return m.useContractSubjectExport(
        () => fetchAllPages((p: any) => getContractSubjectList({ ...p })),
        c,
        h,
        tags
      ).handleExport
    }
  },
  {
    name: '投标单位主体',
    loc: 'system_config/sys_bidding_unit_subject/subject_list',
    build: async (c, h) => {
      const m: any = await import('@/views/system-config/bidding-unit-subject/exportConfig')
      const { getBiddingUnitSubjectList } = await import('@/api/biddingUnitSubject')
      const tags = { status: { '1': { label: '启用' }, '0': { label: '停用' } } }
      return m.useBiddingUnitSubjectExport(
        () => fetchAllPages((p: any) => getBiddingUnitSubjectList({ ...p })),
        c,
        h,
        tags
      ).handleExport
    }
  },
  {
    name: '爬虫平台',
    loc: 'system_config/sys_crawler/crawler_list',
    build: async (c, h) => {
      const m: any = await import('@/views/crawler-config/exportConfig')
      const tags = {
        customerGrade: cust.gradeTagMap,
        status: { '1': { label: '启用' }, '0': { label: '停用' } }
      }
      return m.useCrawlerExport(
        () => fetchAllPages((p: any) => getCrawlerPlatformList({ ...p })),
        c,
        h,
        tags
      ).handleExport
    }
  },
  {
    name: '关键人',
    loc: 'customer/customer_detail/rel_keyperson',
    build: (c, h) =>
      generic('关键人', async () => {
        const ids = (await fetchAll(cust.getCustomerList)).map((x: any) => x.id)
        const all: any[] = []
        for (const id of ids) all.push(...((await getKeyPersonList({ customerId: id })).data || []))
        return all
      })(c, h)
  }
]

// ---------- 改码前状态：把编排/定义还原为旧码，供前后对比 ----------
const OLD = process.env.OLD_STATE ? JSON.parse(readFileSync(process.env.OLD_STATE, 'utf8')) : null
const snapshot = {
  placements: (mockFieldPlacements as any[]).map((p) => [p, p.dictCode]),
  defs: (mockDictDefinitions as any[]).map((d) => [d, d.dictCode, d.dataKey, 'dataKey' in d])
}
function applyOld() {
  const defIds = new Set(OLD.defIds)
  for (const d of mockDictDefinitions as any[]) {
    if (!defIds.has(d.id)) continue
    d.dictCode = d.dataKey
    delete d.dataKey
  }
  for (const p of mockFieldPlacements as any[])
    if (OLD.placements[p.id]) p.dictCode = OLD.placements[p.id]
}
function restoreNew() {
  for (const [p, code] of snapshot.placements as any[]) p.dictCode = code
  for (const [d, code, key, had] of snapshot.defs as any[]) {
    d.dictCode = code
    if (had) d.dataKey = key
    else delete d.dataKey
  }
}

/** 跑全部导出用例：返回 { 用例名: { header, fill, rows, sheets } } */
async function runAllExports() {
  const res: Record<string, any> = {}
  for (const c of CASES) {
    try {
      const [m, s, sm] = c.loc.split('/')
      const { all, candidates } = await loadListColumns(m, s, sm)
      // 页面默认：候选列不勾选 → 进 hiddenCodes；导出默认保留全部业务列
      const cols = ref(all)
      const hidden = ref(candidates.map((x: any) => fieldKey(x)))
      const handle = await c.build(cols, hidden)
      const { sheets, errs } = await runExport(handle)
      if (!sheets.length) {
        res[c.name] = { error: errs.map((e) => e.text).join('；') || '未生成文件' }
        continue
      }
      const main = sheets[0]
      const header: string[] = main.aoa[0] || []
      const data = main.aoa.slice(1)
      const fill = header.map((_, i) => data.filter((r: any[]) => !isBlank(r[i])).length)
      // 整列空的成因：列 prop 在记录上一次都没出现 = 取错属性；出现过但全为空 = 数据本身没有
      const audit = auditSheets.at(-1)
      const mainAudit = audit?.sheets?.[0]
      const why = (sheetAudit: any, label: string) => {
        const col = sheetAudit?.columns?.find((x: any) => x.label === label)
        if (!col) return '?'
        if (col.formatter) return 'formatter'
        const present = (sheetAudit.rows || []).some((row: any) => col.prop in row)
        return present ? '数据为空' : `属性缺失:${col.prop}`
      }
      res[c.name] = {
        header,
        fill,
        rows: data.length,
        whyEmpty: Object.fromEntries(
          header.filter((_, i) => fill[i] === 0).map((h) => [h, why(mainAudit, h)])
        ),
        detailWhy: (audit?.sheets || []).slice(1).map((sa: any, si: number) => {
          const sh = sheets[si + 1]
          const hd = sh?.aoa?.[0] || []
          return Object.fromEntries(
            hd
              .filter((_: any, i: number) => sh.aoa.slice(1).every((r: any[]) => isBlank(r[i])))
              .map((h: string) => [h, why(sa, h)])
          )
        }),
        sheets: sheets.slice(1).map((sh) => ({
          name: sh.name,
          header: sh.aoa[0] || [],
          rows: sh.aoa.length - 1,
          fill: (sh.aoa[0] || []).map(
            (_: any, i: number) => sh.aoa.slice(1).filter((r: any[]) => !isBlank(r[i])).length
          )
        }))
      }
    } catch (e: any) {
      res[c.name] = { error: e?.message || String(e) }
    }
  }
  return res
}

// 已核实的「种子数据没有、但新建时会写入」的列：不是取错属性，只记说明不判失败
const KNOWN_SEED_EMPTY: Record<string, string> = {
  '投标费用/延期记录/无法关联合同原因':
    '新建延期未关联合同时写入（mock/biddingFee.ts），种子延期都关联了合同'
}

out('========== 一、导出 Excel ==========')
const now = await runAllExports()
let prev: Record<string, any> | null = null
if (OLD) {
  applyOld()
  prev = await runAllExports()
  restoreNew()
}
for (const c of CASES) {
  const r = now[c.name]
  if (r.error) {
    ok(false, `${c.name} 导出失败：${r.error}`)
    out(`✖ ${c.name}：${r.error}`)
    continue
  }
  ok(r.rows > 0, `${c.name} 导出行数 > 0（实得 ${r.rows}）`)
  ok(new Set(r.header).size === r.header.length, `${c.name} 主表表头无重复`)
  const fmt = (m: Record<string, string>) =>
    Object.entries(m)
      .map(([h, w]) => `${h}(${w})`)
      .join('、')
  const empty = fmt(r.whyEmpty)
  out(`${c.name}：${r.rows} 行 × ${r.header.length} 列${empty ? `，整列为空：${empty}` : ''}`)
  for (const [h, w] of Object.entries(r.whyEmpty)) {
    ok(!String(w).startsWith('属性缺失'), `${c.name} 主表「${h}」整列为空且记录上无此属性（${w}）`)
  }
  r.sheets.forEach((sh: any, si: number) => {
    const m = sh.rows ? r.detailWhy[si] || {} : {}
    out(
      `   └ 明细「${sh.name}」：${sh.rows} 行 × ${sh.header.length} 列${Object.keys(m).length ? `，整列为空：${fmt(m)}` : ''}`
    )
    for (const [h, w] of Object.entries(m)) {
      const known = KNOWN_SEED_EMPTY[`${c.name}/${sh.name}/${h}`]
      if (known) {
        notes.push(`${c.name} 明细「${sh.name}」「${h}」整列为空：${known}`)
        continue
      }
      ok(
        !String(w).startsWith('属性缺失'),
        `${c.name} 明细「${sh.name}」「${h}」整列为空且记录上无此属性（${w}）`
      )
    }
  })
  if (prev) {
    const p = prev[c.name]
    if (p?.error) {
      notes.push(`${c.name} 改码前导出失败：${p.error}`)
      continue
    }
    ok(
      JSON.stringify(p.header) === JSON.stringify(r.header),
      `${c.name} 改码前后表头一致｜前=${p.header.join(',')}｜后=${r.header.join(',')}`
    )
    ok(p.rows === r.rows, `${c.name} 改码前后行数一致（${p.rows}→${r.rows}）`)
    r.header.forEach((h: string, i: number) => {
      const j = p.header.indexOf(h)
      if (j >= 0)
        ok(
          p.fill[j] === r.fill[i],
          `${c.name}「${h}」改码前后有值行数一致（${p.fill[j]}→${r.fill[i]}）`
        )
    })
    ok(
      JSON.stringify(p.sheets.map((s: any) => [s.name, s.header, s.rows, s.fill])) ===
        JSON.stringify(r.sheets.map((s: any) => [s.name, s.header, s.rows, s.fill])),
      `${c.name} 明细 Sheet 改码前后一致`
    )
  }
}

// ========== 二、导入模板 ==========
// 每个导入：用页面同一字段定义生成真实模板 → 回读表头 → 按种子真实值填一行 → 走页面 preload/校验/enrich，
// 拦截 submitRow 拿到最终提交负载，核对每个已填字段都落到了负载上（不真正入库）
out('')
out('========== 二、导入模板 ==========')
const { useExcelImport } = await import('@/composables/useExcelImport')
const { generateImportTemplate } = await import('@/utils/importExcel')
const ExcelJS: any = (await import('exceljs')).default

type ImportCase = {
  name: string
  load: () => Promise<any[]>
  sample: () => Promise<Record<string, string>>
  hooks: () => Promise<{ preload?: any; enrich?: any; notice?: string[] }>
}
const firstOf = async (fn: () => Promise<any>) => {
  const d = (await fn()).data
  return (Array.isArray(d) ? d : d?.list || [])[0] || {}
}
/** 全部人员（含停用） */
const allUsers = () => fetchAll((p) => getUserList(p))
/** 取一名姓名在全体人员中唯一的启用人员 */
async function uniqueActiveUserName(): Promise<string> {
  const users = await allUsers()
  const names = users.map((u: any) => u.name)
  return (
    users.find((u: any) => u.status === 1 && names.filter((n: string) => n === u.name).length === 1)
      ?.name || ''
  )
}
const IMPORTS: ImportCase[] = [
  {
    name: '客户档案',
    load: async () =>
      (await import('@/views/customer/archive/importConfig')).loadCustomerImportFields(),
    sample: async () => {
      const dept = (await getDepartmentTree()).data?.[0]
      const user = await firstOf(() => getUserList({ page: 1, pageSize: 1 }))
      const parent = await firstOf(() =>
        cust.getCustomerList({ page: 1, pageSize: 1, approvalStatus: '审批通过' })
      )
      // 所属部门须与客户经理所在部门一致；交付负责人填一名唯一姓名的启用人员
      const delivery = await uniqueActiveUserName()
      return {
        客户名称: '探针导入客户甲',
        客户简称: '探针甲',
        客户税号: '91310101PROBE0001X',
        所在地: '浙江省/杭州市',
        详细地址: '某路1号',
        所属部门: user.department?.name || '',
        客户经理: user.name || '',
        协同归属: `${user.name || ''}、${dept?.name || ''}(部门)`,
        上级客户: parent.name || '',
        交付负责人: delivery,
        客户备注: '探针备注',
        人力资源服务业务需求: '探针需求'
      }
    },
    hooks: async () => {
      const m: any = await import('@/views/customer/archive/importConfig')
      return { preload: m.preloadCustomerRefs, enrich: m.enrichCustomerRow }
    }
  },
  {
    name: '合同',
    load: async () =>
      (await import('@/views/contract/draft/importConfig')).loadContractImportFields(),
    // 合同交付信息 70+ 列按交付类别分支、条件必填，合成样例不能代表真实填写；只核对模板结构与改码前后一致
    sample: async () => ({
      __skip: '交付信息按类别条件必填，不合成样例，只核对模板结构与改码前后一致'
    }),
    hooks: async () => {
      const m: any = await import('@/views/contract/draft/importConfig')
      return { preload: m.preloadContractRefs, enrich: m.enrichContractRow }
    }
  },
  {
    name: '线索',
    load: async () => (await import('@/views/clue/list/clueImportFields')).CLUE_IMPORT_FIELDS,
    sample: async () => {
      const c = await firstOf(() =>
        cust.getCustomerList({ page: 1, pageSize: 1, approvalStatus: '审批通过' })
      )
      return {
        所属客户: c.name || '',
        联系人姓名: '探针联系人',
        联系人电话: '13800000000',
        联系人地址: '某路2号',
        区域: '浙江省/杭州市',
        线索详情: '探针线索详情'
      }
    },
    hooks: async () => {
      const m: any = await import('@/views/clue/list/importConfig')
      return { preload: m.preloadClueRefs, enrich: m.enrichClueRow }
    }
  },
  {
    name: '商机',
    load: async () =>
      (await import('@/views/opportunity/list/importConfig')).OPPORTUNITY_IMPORT_FIELDS,
    // 只填必填列 + 所选项目类型（支撑型）分组的全部列
    sample: async () => {
      const c = await firstOf(() =>
        cust.getCustomerList({ page: 1, pageSize: 1, approvalStatus: '审批通过' })
      )
      return {
        __requiredOnly: '1',
        __group: '支撑型/自营型项目信息',
        所属客户: c.name || '',
        联系人电话: '13800000000',
        区域: '浙江省/杭州市',
        项目类型: '支撑型/自营型',
        项目服务地点: '浙江省/杭州市'
      }
    },
    hooks: async () => {
      const m: any = await import('@/views/opportunity/list/importConfig')
      return { preload: m.preloadOpportunityRefs, enrich: m.enrichOpportunityRow }
    }
  },
  {
    name: '拜访记录',
    load: async () => (await import('@/views/visit/importConfig')).VISIT_IMPORT_FIELDS,
    sample: async () => {
      const c = await firstOf(() =>
        cust.getCustomerList({ page: 1, pageSize: 1, approvalStatus: '审批通过' })
      )
      // 拜访日期导入时限制不早于今天往前 14 天，取当天
      return { 所属客户: c.name || '', 拜访日期: new Date().toISOString().slice(0, 10) }
    },
    hooks: async () => {
      const m: any = await import('@/views/visit/importConfig')
      return { preload: m.preloadVisitRefs, enrich: m.enrichVisitRow }
    }
  },
  {
    name: '合同主体',
    load: async () =>
      (
        await import('@/views/system-config/contract-subject/importConfig')
      ).loadSubjectImportFields(),
    sample: async () => ({ 启用状态: '启用' }),
    hooks: async () => {
      const m: any = await import('@/views/system-config/contract-subject/importConfig')
      return { enrich: m.enrichSubjectRow }
    }
  },
  {
    name: '投标单位主体',
    load: async () =>
      (
        await import('@/views/system-config/bidding-unit-subject/importConfig')
      ).loadBiddingUnitSubjectImportFields(),
    sample: async () => ({ 启用状态: '启用' }),
    hooks: async () => {
      const m: any = await import('@/views/system-config/bidding-unit-subject/importConfig')
      return { enrich: m.enrichBiddingUnitSubjectRow }
    }
  },
  {
    name: '爬虫平台',
    load: async () => (await import('@/views/crawler-config/importFields')).CRAWLER_IMPORT_FIELDS,
    // 页面 enrich 写在组件内（依赖组件内客户选项），无法脱离组件调用；只核对模板结构
    sample: async () => ({ __skip: '反查逻辑写在页面组件内，只核对模板结构' }),
    hooks: async () => ({})
  },
  {
    name: '区域市场人员',
    load: async () =>
      (await import('@/views/system-config/region-market-manager/importConfig'))
        .REGION_MARKET_IMPORT_FIELDS,
    sample: async () => {
      const users = await fetchAll((p) => getUserList(p))
      const names = users.filter((u: any) => u.status !== 0).map((u: any) => u.name)
      const unique =
        names.find((n: string) => names.filter((x: string) => x === n).length === 1) || ''
      return { 配置范围: '市级', 省份: '西藏自治区', 城市: '拉萨市', 市场人员: unique }
    },
    hooks: async () => {
      const m: any = await import('@/views/system-config/region-market-manager/importConfig')
      return { preload: m.preloadRegionMarketImport, enrich: m.enrichRegionMarketImportRow }
    }
  },
  {
    name: '地域分配规则',
    load: async () =>
      (await import('@/views/system-config/assign-rule/regionAssignmentExcel'))
        .REGION_ASSIGNMENT_FIELDS,
    // 已有 regionAssignmentExcel.test 覆盖解析/合并；这里只核对模板结构
    sample: async () => ({ __skip: '已有单测覆盖解析与合并，只核对模板结构' }),
    hooks: async () => ({})
  }
]

/** 用真实模板生成函数出模板，回读「数据填写」页的第 2 行表头（第 1 行是分组） */
async function templateHeaders(objectName: string, fields: any[], notice?: string[]) {
  const before = saved.length
  await generateImportTemplate({ objectName, fields, notice })
  if (saved.length === before) return null
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await saved[saved.length - 1].blob.arrayBuffer())
  const ws = wb.getWorksheet('数据填写')
  const hd: string[] = []
  ws.getRow(2).eachCell({ includeEmpty: false }, (cell: any) => hd.push(String(cell.value ?? '')))
  const lists: Record<string, number> = {}
  fields.forEach((f, i) => {
    const dv = ws.getCell(3, i + 1).dataValidation
    if (dv?.type === 'list') lists[f.label] = 1
  })
  return { hd, lists, guide: !!wb.getWorksheet('填写说明') }
}

/** 把一行 { 表头: 值 } 写成导入文件（与模板同结构：分组行 + 表头行） */
async function fileOf(fields: any[], row: Record<string, string>) {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('数据填写')
  ws.addRow(fields.map((f) => f.group || '字段信息'))
  ws.addRow(fields.map((f) => (f.required ? `*${f.label}` : f.label)))
  ws.addRow(fields.map((f) => row[f.label] ?? ''))
  ws.mergeCells(1, 1, 1, Math.max(2, fields.length))
  const buf = await wb.xlsx.writeBuffer()
  return new File([buf], 'probe.xlsx')
}

for (const ic of IMPORTS) {
  let fields: any[] = []
  try {
    fields = await ic.load()
  } catch (e: any) {
    ok(false, `${ic.name} 导入字段加载失败：${e?.message}`)
    continue
  }
  ok(fields.length > 0, `${ic.name} 导入字段非空`)
  const labels = fields.map((f) => f.label)
  const props = fields.map((f) => f.prop)
  ok(
    new Set(labels).size === labels.length,
    `${ic.name} 模板表头无重复（${labels.filter((l, i) => labels.indexOf(l) !== i)}）`
  )
  ok(
    new Set(props).size === props.length,
    `${ic.name} 入库字段无重复（${props.filter((p, i) => props.indexOf(p) !== i)}）`
  )
  const enumNoOpt = fields
    .filter((f) => (f.type === 'enum' || f.type === 'multiEnum') && !f.options?.length)
    .map((f) => f.label)
  ok(!enumNoOpt.length, `${ic.name} 枚举列都有可选项（缺：${enumNoOpt.join('、')}）`)

  const tpl = await templateHeaders(ic.name, fields)
  ok(!!tpl, `${ic.name} 模板文件生成成功`)
  if (tpl) {
    const expected = fields.map((f) => (f.required ? `*${f.label}` : f.label))
    ok(
      JSON.stringify(tpl.hd) === JSON.stringify(expected),
      `${ic.name} 模板表头=字段定义｜模板=${tpl.hd.join(',')}`
    )
    ok(tpl.guide, `${ic.name} 模板含填写说明页`)
    // 下载的模板原样上传：表头校验必须通过（空模板解析出 0 行是正常的，不能抛「模板列不匹配/重复」）
    const { parseImportFile } = await import('@/utils/importExcel')
    let parseErr = ''
    try {
      await parseImportFile(
        new File([await saved[saved.length - 1].blob.arrayBuffer()], 't.xlsx'),
        labels,
        fields.filter((f) => f.allowMissingHeader).map((f) => f.label)
      )
    } catch (e: any) {
      parseErr = e?.message || String(e)
    }
    ok(!parseErr, `${ic.name} 下载的模板原样上传可通过表头校验（${parseErr}）`)
    const singleEnum = fields
      .filter((f) => f.type === 'enum' && f.options?.length)
      .map((f) => f.label)
    const noList = singleEnum.filter((l) => !tpl.lists[l])
    if (noList.length)
      notes.push(
        `${ic.name} 单选枚举列未挂下拉（选项含逗号或超长时按设计跳过）：${noList.join('、')}`
      )
  }

  // 改码前后：导入字段定义一致
  if (OLD) {
    applyOld()
    let oldFields: any[] = []
    try {
      oldFields = await ic.load()
    } catch {
      /* 记为空 */
    }
    restoreNew()
    const pick = (fs: any[]) =>
      fs.map((f) => [
        f.prop,
        f.label,
        f.required,
        f.type,
        (f.options || []).map((o: any) => o.label).join('|'),
        f.unique ?? false,
        JSON.stringify(f.rules ?? null)
      ])
    ok(
      JSON.stringify(pick(oldFields)) === JSON.stringify(pick(fields)),
      `${ic.name} 改码前后导入字段一致｜前=${oldFields.map((f) => f.prop).join(',')}｜后=${props.join(',')}`
    )
  }

  // 一行真实样例走完整校验链：样例里填了的列，必须原样进到提交负载（或被 enrich 转成对应 ID）
  // 样例：用例给的真实反查值优先，其余列按类型补一个合法值（填满全部列，才能核对每列都进负载）
  // __requiredOnly 时还要补分组必填：所选项目类型对应分组里的列在 enrich 里条件必填
  const given = await ic.sample()
  if (given.__skip) {
    out(`${ic.name}：模板 ${fields.length} 列（${labels.join('、')}）｜样例：${given.__skip}`)
    continue
  }
  const sample: Record<string, string> = {}
  for (const f of fields) {
    if (f.label in given) {
      sample[f.label] = given[f.label]
      continue
    }
    if (!f.required && given.__requiredOnly && !(given.__group && f.group === given.__group))
      continue
    if (f.type === 'enum' || f.type === 'multiEnum') sample[f.label] = f.options?.[0]?.label ?? ''
    else if (f.type === 'date') sample[f.label] = '2026-11-02'
    else if (f.type === 'number') sample[f.label] = String(Math.max(1, f.rules?.min ?? 1))
    else if (f.type === 'region') sample[f.label] = '浙江省/杭州市'
    else
      sample[f.label] = `探针${f.label}`
        .slice(0, f.rules?.maxLength ?? 50)
        .padEnd(f.rules?.minLength ?? 0, '甲')
  }
  for (const k of Object.keys(sample)) if (sample[k] === '') delete sample[k]
  const hooks = await ic.hooks()
  let payload: any = null
  const imp = useExcelImport({
    objectName: ic.name,
    fields,
    notice: hooks.notice,
    preload: hooks.preload,
    enrich: hooks.enrich,
    submitRow: async (p: any) => {
      payload = p
    }
  })
  const msgAt = messages.length
  const parsed = await imp.parseAndValidate(await fileOf(fields, sample))
  const row = imp.validatedRows.value[0]
  ok(
    parsed && !!row,
    `${ic.name} 样例文件解析成功（${messages
      .slice(msgAt)
      .map((m) => m.text)
      .join('；')}）`
  )
  if (row) {
    ok(!row.errors.length, `${ic.name} 样例行校验通过（${row.errors.join('；')}）`)
    if (!row.errors.length) {
      await imp.submit()
      // 商机分组列 _support_xxx / _compact_xxx 由 enrich 收进 supportFields / compactFields 子对象
      const nested = (prop: string) => {
        const m = /^_(support|compact)_(\w+)$/.exec(prop)
        return m ? payload?.[`${m[1]}Fields`]?.[m[2]] : undefined
      }
      const filled = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && !v.length)
      const missing = fields
        .filter((f) => sample[f.label])
        .filter((f) => {
          const keys = [
            f.prop,
            f.prop.replace(/Name$/, 'Id'),
            f.prop.replace(/Names$/, 'Ids'),
            f.prop.replace(/Text$/, '')
          ]
          return !keys.some((k) => payload && filled(payload[k])) && !filled(nested(f.prop))
        })
        .map((f) => `${f.label}(${f.prop})`)
      // region 类会被拆成 province/city；enrich 会删掉名称列只留 ID：这两类单独认
      const really = missing.filter(
        (m) => !/region|regionPath/.test(m) || !(payload?.province || payload?.regionPath)
      )
      ok(!really.length, `${ic.name} 已填字段都进入提交负载（缺：${really.join('、')}）`)
    }
  }
  out(`${ic.name}：模板 ${fields.length} 列（${labels.join('、')}）`)
}

// ========== 三、客户导入 C 批：交付负责人转换 / 部门一致 / 客户经理必填 ==========
{
  const m: any = await import('@/views/customer/archive/importConfig')
  const fields = await m.loadCustomerImportFields()
  const users = await allUsers()
  const names = users.map((u: any) => u.name)
  const owner = users.find(
    (u: any) => u.department?.name && names.filter((n: string) => n === u.name).length === 1
  )
  const otherDept = flatTree((await getDepartmentTree()).data || []).find(
    (d: any) => d.name !== owner?.department?.name
  )
  // 交付负责人取与客户经理不同的唯一姓名启用人员（重名用例只会让它变得不唯一，不影响客户经理）
  const delivery =
    users.find(
      (u: any) =>
        u.status === 1 &&
        u.name !== owner?.name &&
        names.filter((n: string) => n === u.name).length === 1
    )?.name || ''
  // 重名用例：造一名与交付负责人同名的人员
  const dupName = delivery
  const orgMock: any = await import('@/mock/organization')
  const dupBefore = users.filter((u: any) => u.name === dupName).length
  // 必填枚举列由 runRow 取首个可选项补齐
  const rowBase = { 客户简称: '探针C导', 客户税号: '91310101PROBEC0001', 所在地: '浙江省/杭州市' }
  /** 走页面同一 preload + 校验 + enrich，返回首行的错误与提交负载 */
  async function runRow(row: Record<string, string>) {
    let payload: any = null
    const filled: Record<string, string> = {}
    for (const f of fields) {
      if (f.label in row) filled[f.label] = row[f.label]
      else if (f.required && (f.type === 'enum' || f.type === 'multiEnum'))
        filled[f.label] = f.options?.[0]?.label ?? ''
    }
    const imp = useExcelImport({
      objectName: '客户档案',
      fields,
      preload: m.preloadCustomerRefs,
      enrich: m.enrichCustomerRow,
      submitRow: async (p: any) => {
        payload = p
      }
    })
    await imp.parseAndValidate(await fileOf(fields, filled))
    const r = imp.validatedRows.value[0]
    if (r && !r.errors.length) await imp.submit()
    return { errors: (r?.errors || []) as string[], payload }
  }
  ok(
    !!owner && !!otherDept && !!delivery,
    'C批导入｜探针前提：唯一姓名客户经理/其他部门/唯一启用人员'
  )
  ok(
    fields.find((f: any) => f.prop === 'ownerName')?.required === true,
    'C批导入｜模板客户经理列为必填'
  )
  ok(
    fields.some((f: any) => f.prop === 'deliveryOwnerNames' && f.label === '交付负责人'),
    'C批导入｜模板含交付负责人名称列'
  )

  const okRow = await runRow({
    ...rowBase,
    客户名称: '探针C导入正常',
    客户经理: owner.name,
    交付负责人: delivery
  })
  eq(okRow.errors.join('；'), '', 'C批导入｜交付负责人+客户经理正常行通过')
  const deliveryId = users.find((u: any) => u.name === delivery)?.id
  eq(
    JSON.stringify(okRow.payload?.deliveryOwnerIds),
    JSON.stringify([deliveryId]),
    'C批导入｜交付负责人姓名转换成人员 ID'
  )
  eq(okRow.payload?.departmentId, owner.department?.id, 'C批导入｜未填部门时取客户经理所在部门')

  const badDelivery = await runRow({
    ...rowBase,
    客户名称: '探针C导入错交付',
    客户经理: owner.name,
    交付负责人: '查无此人C'
  })
  ok(
    badDelivery.errors.some((e) => e === '交付负责人「查无此人C」在系统中不存在或已停用'),
    `C批导入｜交付负责人查不到报错（${badDelivery.errors.join('；')}）`
  )

  const badDept = await runRow({
    ...rowBase,
    客户名称: '探针C导入错部门',
    客户经理: owner.name,
    所属部门: otherDept.name
  })
  const deptMsg = `所属部门「${otherDept.name}」与客户经理「${owner.name}」所在部门「${owner.department.name}」不一致`
  ok(
    badDept.errors.includes(deptMsg),
    `C批导入｜所属部门不一致报错（${badDept.errors.join('；')}）`
  )
  const sameDept = await runRow({
    ...rowBase,
    客户名称: '探针C导入同部门',
    客户经理: owner.name,
    所属部门: owner.department.name
  })
  eq(sameDept.errors.join('；'), '', 'C批导入｜所属部门与客户经理一致时通过')

  const noOwner = await runRow({ ...rowBase, 客户名称: '探针C导入无经理' })
  ok(
    noOwner.errors.includes('「客户经理」为必填项'),
    `C批导入｜不填客户经理被拒（${noOwner.errors.join('；')}）`
  )

  // 重名放最后：造一名与交付负责人同名的人员后，其他用例的人员反查不再唯一
  orgMock.addUserMock({
    name: dupName,
    username: `probe-dup-${Date.now()}`,
    phone: '13900009999',
    departmentId: 1,
    status: 1
  })
  const dupAfter = (await allUsers()).filter((u: any) => u.name === dupName).length
  ok(dupAfter === dupBefore + 1, 'C批导入｜重名用例前提：已造出同名人员')
  const dup = await runRow({
    ...rowBase,
    客户名称: '探针C导入重名',
    客户经理: owner.name,
    交付负责人: dupName
  })
  ok(
    // 文案以 utils/importPerson.ts 统一口径为准：「存在同名人员，请改填「姓名（工号）」或工号」
    dup.errors.some((e) => e.includes(`交付负责人「${dupName}」存在同名人员`)),
    `C批导入｜交付负责人重名报错（${dup.errors.join('；')}）`
  )
  out(`客户导入 C 批：交付负责人=${delivery} 客户经理=${owner?.name} 其他部门=${otherDept?.name}`)
}

out('')
out(`断言执行数：${asserted}`)
out(`通过：${passed}`)
out(`失败：${failures.length}`)
failures.forEach((f) => out('  ✖ ' + f))
notes.forEach((n) => out('  · ' + n))
if (asserted < 50) {
  out('断言数过少，结果不可采信')
  process.exit(1)
}
process.exit(failures.length ? 1 : 0)
