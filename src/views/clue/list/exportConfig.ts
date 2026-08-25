// 线索列表导出配置：配置驱动主表列(跟随编排增删) + 跟进记录子明细 Sheet
// 从 index.vue 抽离，控制页面文件行数（编排主体列跟随「线索列表/线索录入」增删）
import { ref, type Ref } from 'vue'
import {
  getClueList,
  getClueFollowList,
  formatClueRegion,
  clueAssignStatusMap,
  clueAuditStatusMap,
  sourceTypeMap,
  type Clue
} from '@/api/clue'
import { invalidReasonMap } from '@/api/opportunity'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 线索列表筛选表单（与列表页 filterForm 同构） */
export interface ClueFilterForm {
  customerName: string
  sourceType: number | undefined
  // 主列表恒为已分配，已移除分配状态筛选项、改用有效性筛选；导出跟随 validStatus
  validStatus?: number | undefined
  // 衍生视图（待分配/公海池）仍可按需传分配状态，保留可选兼容
  assignStatus?: number | undefined
  ownerId: number | undefined
  /** 创建人姓名 */
  creatorName?: string
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
}

// 导出格式化器：按 dictCode 注入（关联对象取名、地区路径拼接），与详情页取值口径一致
// 模块级导出，供线索衍生视图（待分配/公海池/爬虫审核）复用同一套 clue_basic 编排取值口径
export const clueExportFormatters: ExportFormatterMap = {
  // 客户单位列取关联客户档案名（customerUnitName），未关联留空；客户名称(customerName)为文本直接导出
  customerId: (_v, row) => (row.customerUnitName as string) || '',
  regionPath: (_v, row) => formatClueRegion(row.regionPath as string[])
}
// 固定前置列：系统字段(不参与编排)
const clueLeadColumns: ExportColumn[] = [{ prop: 'code', label: '线索编号' }]
// 固定尾部列：来源/分配/审核/转化/创建等(均不属于 clue_basic 编排)
const clueTailColumns: ExportColumn[] = [
  // 线索来源按 sourceType 枚举导出（爬虫统一显示"爬虫线索"，不导出具体平台名）
  { prop: 'sourceType', label: '线索来源', formatter: (v) => sourceTypeMap[v as number] || '-' },
  { prop: 'ownerName', label: '负责人', formatter: (v) => (v as string) || '-' },
  {
    prop: 'assignStatus',
    label: '分配状态',
    formatter: (v) => clueAssignStatusMap[v as number]?.label || '-'
  },
  {
    prop: 'auditStatus',
    label: '审核状态',
    formatter: (v) => (v == null ? '' : clueAuditStatusMap[v as number]?.label || '-')
  },
  {
    prop: 'invalidReason',
    label: '无效原因',
    formatter: (v) => (v == null ? '' : invalidReasonMap[v as number] || '-')
  },
  { prop: 'invalidReasonDesc', label: '无效原因说明' },
  { prop: 'converted', label: '转化状态', formatter: (v) => (v ? '已转商机' : '-') },
  {
    prop: 'convertedOpportunityCode',
    label: '转化商机编号',
    formatter: (v) => (v == null ? '' : String(v))
  },
  { prop: 'creatorName', label: '创建人', formatter: (v) => (v as string) || '-' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]
// 明细表关联主记录的前置列：线索编号 + 客户名称
const clueParentColumns = [
  { prop: 'code', label: '线索编号' },
  { prop: 'customerName', label: '客户名称' }
]

// 跟进记录子明细 Sheet：主列表与各衍生视图完全一致，抽为共享构造函数避免重复
function buildFollowDetailSheets() {
  return [
    {
      name: '跟进记录',
      fetch: async (row: Clue) => {
        const { data } = await getClueFollowList(row.id)
        return (data || []) as unknown as Record<string, unknown>[]
      },
      parentColumns: clueParentColumns,
      columns: [
        { prop: 'followType', label: '跟进方式' },
        { prop: 'content', label: '跟进内容' },
        { prop: 'nextPlan', label: '下次计划' },
        { prop: 'nextFollowTime', label: '下次跟进时间' },
        { prop: 'operator', label: '跟进人' },
        { prop: 'createTime', label: '跟进时间' }
      ]
    }
  ]
}

// 拉取 clue_basic 编排主体列(跟随编排增删)并写入目标 ref，失败则主体列为空、仅导出前后固定列
async function loadClueMainColumns(target: Ref<ExportColumn[]>) {
  target.value = await fetchExportColumns(
    { menu: 'clue', subPage: 'clue_list', subModule: 'clue_basic' },
    clueExportFormatters
  )
}

/**
 * 线索导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
export function useClueExport(filterForm: ClueFilterForm, getValidStatus?: () => number) {
  // 配置驱动的主体列：跟随「页面字段编排 / 线索列表 / 线索录入」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...clueLeadColumns,
    ...exportMainColumns.value,
    ...clueTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Clue>({
    fetchAll: async () => {
      const { data } = await getClueList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        // 有效性由列表页当前 Tab 决定（有效=1/作废=2），无 getter 时兼容旧口径读表单字段
        validStatus: getValidStatus ? getValidStatus() : filterForm.validStatus,
        ownerId: filterForm.ownerId,
        creatorName: filterForm.creatorName || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    // 作废 Tab 导出文件名加「-已作废」后缀区分（函数形式，导出时按当前 Tab 惰性求值）
    fileName: () => (getValidStatus && getValidStatus() === 2 ? '线索列表-已作废' : '线索列表'),
    mainSheetName: '线索',
    detailSheets: buildFollowDetailSheets()
  })

  // 拉取配置驱动的导出主体列(跟随编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    await loadClueMainColumns(exportMainColumns)
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}

/**
 * 线索衍生视图（待分配/公海池/爬虫审核）通用导出工厂
 * 三者与线索主列表同实体(Clue)，复用同一 clue_basic 编排主体列 + 同一套固定前后列与跟进记录子明细，
 * 仅数据源(fetchAll)、文件名、创建时间列语义(createTimeLabel)不同。
 * @param options.fetchAll 按当前筛选拉全量线索
 * @param options.fileName 导出文件名
 * @param options.createTimeLabel 创建时间列的显示名（如「进入公海时间」「抓取时间」）
 */
export function useClueDerivedExport(options: {
  fetchAll: () => Promise<Clue[]>
  fileName: string
  createTimeLabel: string
}) {
  const exportMainColumns = ref<ExportColumn[]>([])
  // 尾部列复用主模块定义，仅覆盖 createTime 的语义化 label
  const tailColumns = clueTailColumns.map((c) =>
    c.prop === 'createTime' ? { ...c, label: options.createTimeLabel } : c
  )
  const buildExportColumns = (): ExportColumn[] => [
    ...clueLeadColumns,
    ...exportMainColumns.value,
    ...tailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Clue>({
    fetchAll: options.fetchAll,
    columns: buildExportColumns,
    fileName: options.fileName,
    mainSheetName: '线索',
    detailSheets: buildFollowDetailSheets()
  })

  async function loadExportColumns() {
    await loadClueMainColumns(exportMainColumns)
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
