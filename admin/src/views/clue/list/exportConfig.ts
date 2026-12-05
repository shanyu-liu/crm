// 线索列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表 DynamicTable 已加载的列派生；
// 跟进记录子明细 Sheet 不属于列表，保持独立列定义。主列表与衍生视图（待分配/公海池/爬虫审核）共用
import type { Ref } from 'vue'
import {
  getClueList,
  getClueFollowList,
  formatClueRegion,
  sourceTypeMap,
  clueConvertStateOf,
  type Clue,
  type ClueConvertState
} from '@/api/clue'
import { fetchAllPages } from '@/utils/http/pagination'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap,
  type ExportTagMaps
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { formatRefLabel } from '@/utils/businessCode'
import { mergeExportColumns } from '@/utils/exportColumnMerge'
import { getFileExt } from '@/utils/fileAsset'

/** 线索列表筛选表单（与列表页 filterForm 同构） */
export interface ClueFilterForm {
  /** 线索编号（模糊匹配） */
  code?: string
  customerUnitName: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  sourceType: number | undefined
  /** 转化状态 */
  convertState?: ClueConvertState
  // 主列表恒为已分配，已移除分配状态筛选项、改用有效性筛选；导出跟随 validStatus
  validStatus?: number | undefined
  // 衍生视图（待分配/公海池）仍可按需传分配状态，保留可选兼容
  assignStatus?: number | undefined
  ownerId: number | undefined
  /** 创建人姓名 */
  creatorName?: string
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
  /** 最近跟进时间区间 [起, 止] */
  recentFollowDateRange?: [string, string]
}

// 导出格式化器：逐个对齐线索主列表 #col: 插槽的显示文本（链接列只取文本，tag 列只取文案）
const clueSlotFormatters: ExportFormatterMap = {
  // 地区：regionPath 数组 → 省市文本
  regionPath: (_v, row) => formatClueRegion(row.regionPath as string[]),
  // 线索来源：按 sourceType 枚举（爬虫统一显示"爬虫线索"）
  source: (_v, row) => sourceTypeMap[row.sourceType as number] || '-',
  // 关联来源：仅合同到期(3)/投标未中标(4)且有溯源 id 时显示「名称（编号）」
  sourceRef: (_v, row) => {
    const clue = row as unknown as Clue
    if ((clue.sourceType !== 3 && clue.sourceType !== 4) || !clue.sourceRefId) return '-'
    return formatRefLabel(
      { id: clue.sourceRefId, code: clue.sourceRefCode, name: clue.sourceRefName },
      clue.sourceType === 3 ? '合同' : '项目'
    )
  },
  // 转化状态：已转商机 / 转商机审批中 / 转商机已驳回（与列表同口径）
  convertStatus: (_v, row) => clueConvertStateOf(row as unknown as Clue)?.label || '未转化',
  // 关联商机：已转商机显示「商机名称（编号）」
  convertedOpportunity: (_v, row) => {
    const clue = row as unknown as Clue
    return formatRefLabel(
      {
        id: clue.convertedOpportunityId,
        code: clue.convertedOpportunityCode || '',
        name: clue.convertedOpportunityName || ''
      },
      '商机'
    )
  }
}

// 明细表关联主记录的前置列：线索编号 + 所属客户
const clueParentColumns = [
  { prop: 'code', label: '线索编号' },
  { prop: 'customerUnitName', label: '所属客户' }
]

// 跟进记录子明细 Sheet：主列表与各衍生视图完全一致，抽为共享构造函数避免重复
function buildFollowDetailSheets() {
  return [
    {
      name: '线索附件',
      fetch: async (row: Clue) => (row.attachments || []) as unknown as Record<string, unknown>[],
      parentColumns: clueParentColumns,
      columns: [
        { prop: 'name', label: '文件名' },
        // type 仅在上传时记录过才有（公海池等历史附件无此属性），缺省按文件名扩展名补齐
        {
          prop: 'type',
          label: '文件类型',
          formatter: (v: unknown, row: Record<string, unknown>) =>
            (v as string) || getFileExt(row.name as string) || '-'
        },
        { prop: 'size', label: '大小(KB)' }
      ]
    },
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

/** 列表列跟随参数：列表已加载的列、当前隐藏列、tag 列文案映射 */
export interface ClueListColumnsSource {
  listColumns: Ref<PlacementFieldItem[]>
  hiddenCodes: Ref<string[]>
  tagMaps: ExportTagMaps
  /**
   * 列表按原值显示 source 的页面置 true（爬虫审核页无 #col:source，列表显示的是平台名）。
   * source 有同名属性，原值本身有意义；其余派生列无同名属性，始终套用格式化器
   */
  rawSource?: boolean
}

// 主表导出列 getter：= 列表当前显示的列（编排调整/列显隐自动跟随）
function buildListExportColumns(source: ClueListColumnsSource): () => ExportColumn[] {
  // 派生列在记录上没有同名属性（如关联商机读 convertedOpportunityId/Code/Name），
  // 衍生页（分配/公海池/审核）没有对应插槽时按原值导出会整列为空，故一律套用格式化器
  const { source: sourceFormatter, ...derived } = clueSlotFormatters
  const formatters: ExportFormatterMap = source.rawSource
    ? derived
    : { ...derived, source: sourceFormatter }
  return () =>
    mergeExportColumns(
      listToExportColumns(
        source.listColumns.value,
        source.hiddenCodes.value,
        formatters,
        source.tagMaps
      ),
      [
        { prop: 'code', label: '线索编号' },
        {
          prop: 'attachments',
          label: '附件文件名',
          formatter: (_value, row) =>
            ((row.attachments as { name?: string }[] | undefined) || [])
              .map((attachment) => attachment.name)
              .filter(Boolean)
              .join('、')
        }
      ]
    )
}

/**
 * 线索导出组合式：主表列跟随列表列 + 跟进记录子明细
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param source 列表列来源（DynamicTable columns-loaded 回传的列等）
 * @param getValidStatus 当前 Tab 的有效性（有效=1/作废=2）
 * @returns exporting/progressText/handleExport
 */
export function useClueExport(
  filterForm: ClueFilterForm,
  source: ClueListColumnsSource,
  getValidStatus?: () => number
) {
  const { exporting, progressText, handleExport } = useExcelExport<Clue>({
    fetchAll: () =>
      fetchAllPages((p) =>
        getClueList({
          code: filterForm.code || undefined,
          customerUnitName: filterForm.customerUnitName || undefined,
          contactName: filterForm.contactName || undefined,
          contactPhone: filterForm.contactPhone || undefined,
          contactAddress: filterForm.contactAddress || undefined,
          sourceType: filterForm.sourceType,
          convertState: filterForm.convertState,
          // 有效性由列表页当前 Tab 决定（有效=1/作废=2），无 getter 时兼容旧口径读表单字段
          validStatus: getValidStatus ? getValidStatus() : filterForm.validStatus,
          ownerId: filterForm.ownerId,
          creatorName: filterForm.creatorName || undefined,
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          recentFollowStartTime: filterForm.recentFollowDateRange?.[0],
          recentFollowEndTime: filterForm.recentFollowDateRange?.[1],
          ...p
        })
      ),
    columns: buildListExportColumns(source),
    // 作废 Tab 导出文件名加「-已作废」后缀区分（函数形式，导出时按当前 Tab 惰性求值）
    fileName: () => (getValidStatus && getValidStatus() === 2 ? '线索列表-已作废' : '线索列表'),
    mainSheetName: '线索',
    detailSheets: buildFollowDetailSheets()
  })

  return { exporting, progressText, handleExport }
}

/**
 * 线索衍生视图（待分配/公海池/爬虫审核）通用导出工厂
 * 主表列同样跟随各自列表列，仅数据源(fetchAll)与文件名不同，跟进记录子明细共用
 * @param options.fetchAll 按当前筛选拉全量线索
 * @param options.fileName 导出文件名
 * @param options.source 列表列来源
 */
export function useClueDerivedExport(options: {
  fetchAll: () => Promise<Clue[]>
  fileName: string
  source: ClueListColumnsSource
}) {
  const { exporting, progressText, handleExport } = useExcelExport<Clue>({
    fetchAll: options.fetchAll,
    columns: buildListExportColumns(options.source),
    fileName: options.fileName,
    mainSheetName: '线索',
    detailSheets: buildFollowDetailSheets()
  })

  return { exporting, progressText, handleExport }
}
