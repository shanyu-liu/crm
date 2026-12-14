// 拜访列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表 DynamicTable 已加载的列派生；
// 附件/待办一对多子明细 Sheet 不属于列表，保持独立列定义（fetch 内联取用拜访对象上的附件/待办）
import type { Ref } from 'vue'
import { getVisitList, type Visit } from '@/api/visit'
import { fetchAllPages } from '@/utils/http/pagination'
import { gradeTagMap } from '@/api/customer'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { useDictOptions } from '@/composables/useDictOptions'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { mergeExportColumns } from '@/utils/exportColumnMerge'
import { getVisitVisibilityLabel, type VisitVisibility } from '@/utils/visitVisibility'

/** 拜访列表筛选表单（与列表页 filterForm 同构） */
export interface VisitFilterForm {
  /** 拜访编号（模糊匹配，大小写不敏感） */
  code?: string
  customerName: string
  /** 申请人的人员档案编号（按编号精确匹配）；未选为 null */
  applicantId?: number | null
  visitMethod: string
  dateRange: string[]
  /** 创建时间范围（YYYY-MM-DD） */
  createTimeRange: string[]
  /** 申请人部门 */
  applicantDept?: string
  /** 客户等级 */
  customerGrade?: 'A' | 'B' | 'C' | undefined
  /** 关键人职级 */
  jobLevel?: string
  overdue?: '' | 'true' | 'false'
  visibility?: VisitVisibility
}

/** 构建列表和导出共用的查询条件。 */
export function buildVisitListFilters(
  form: VisitFilterForm
): NonNullable<Parameters<typeof getVisitList>[0]> {
  return {
    code: form.code || undefined,
    customerName: form.customerName || undefined,
    applicantId: form.applicantId ?? undefined,
    applicantDept: form.applicantDept || undefined,
    visitMethod: form.visitMethod || undefined,
    customerGrade: form.customerGrade,
    jobLevel: form.jobLevel || undefined,
    startDate: form.dateRange?.[0],
    endDate: form.dateRange?.[1],
    createStartTime: form.createTimeRange?.[0],
    createEndTime: form.createTimeRange?.[1],
    overdue: form.overdue,
    visibility: form.visibility || undefined
  }
}

/** 导出格式化器：对齐列表 #col 插槽的显示口径（导出供探针核对） */
export const exportFormatters: ExportFormatterMap = {
  // 客户等级：有值取等级文案（未命中显原值），空值「-」
  customerGrade: (v) => (v ? gradeTagMap[v as string]?.label || String(v) : '-'),
  visibility: getVisitVisibilityLabel,
  // 附件 / 待办：计数派生
  attachments: (v) => `${Array.isArray(v) ? v.length : 0} 个`,
  todoList: (v) => `${Array.isArray(v) ? v.length : 0} 项`,
  // 超时状态：与列表列同文案（超时显示「已超时」，否则「否」），不导出 TRUE/FALSE
  overdue: (v) => (v === true ? '已超时' : '否')
}

/**
 * 附件大小：PC 端存字节数，导出换算成 KB，保留 1 位小数（与附件大小展示 formatSize 的 KB 档同口径，
 * 如 245760 字节 → 240，250000 字节 → 244.1）；空值或非数字导出「-」
 */
export function formatVisitAttachmentKb(size: unknown): string | number {
  const bytes = Number(size)
  if (size == null || size === '' || !Number.isFinite(bytes)) return '-'
  return Math.round((bytes / 1024) * 10) / 10
}
// 明细表统一的主记录关联列：拜访编号 + 所属客户（与列表列同名）
const visitParentColumns = [
  { prop: 'code', label: '拜访编号' },
  { prop: 'customerName', label: '所属客户' }
]

/**
 * 拜访导出组合式：主表列跟随列表列 + 附件/待办明细 Sheet
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @returns exporting/progressText/handleExport
 */
export function useVisitExport(
  filterForm: VisitFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 待办状态名称取数据字典「待办状态」，与详情抽屉同口径；
  // 字典未加载或拉取失败时用原文兜底，不导出 pending/done 这类编码；都映射不到的旧状态原样导出
  const { labelMap: todoStatusLabels } = useDictOptions('visit_todo_status')
  const TODO_STATUS_FALLBACK: Record<string, string> = {
    pending: '待反馈',
    done: '已反馈',
    discarded: '已废弃'
  }
  const todoStatusLabelOf = (v: unknown) => {
    const key = String(v)
    return todoStatusLabels.value[key] || TODO_STATUS_FALLBACK[key] || key
  }

  // 优先沿用列表列的顺序，补齐导出需要的固定字段。
  const buildExportColumns = (): ExportColumn[] =>
    mergeExportColumns(
      listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters),
      [
        { prop: 'code', label: '拜访编号' },
        { prop: 'createTime', label: '创建时间' },
        { prop: 'updateTime', label: '更新时间' },
        { prop: 'customerCode', label: '客户编号' },
        { prop: 'visibility', label: '可见范围', formatter: getVisitVisibilityLabel }
      ]
    )

  const { exporting, progressText, handleExport } = useExcelExport<Visit>({
    fetchAll: () => {
      const filters = buildVisitListFilters(filterForm)
      return fetchAllPages((p) => getVisitList({ ...filters, ...p }))
    },
    columns: buildExportColumns,
    fileName: '客户拜访记录',
    mainSheetName: '拜访记录',
    detailSheets: [
      {
        name: '拜访附件',
        // 附件已内联在拜访对象上，直接取用无需调接口
        fetch: async (row) => (row.attachments || []) as unknown as Record<string, unknown>[],
        parentColumns: visitParentColumns,
        columns: [
          { prop: 'name', label: '文件名' },
          { prop: 'format', label: '格式' },
          { prop: 'size', label: '大小(KB)', formatter: formatVisitAttachmentKb }
        ]
      },
      {
        name: '拜访待办',
        // 待办已内联在拜访对象上，直接取用无需调接口
        fetch: async (row) => (row.todoList || []) as unknown as Record<string, unknown>[],
        parentColumns: visitParentColumns,
        columns: [
          { prop: 'content', label: '待办内容' },
          { prop: 'assignee', label: '负责人' },
          { prop: 'dueDate', label: '截止时间' },
          {
            prop: 'status',
            label: '处理状态',
            // 映射不到的旧状态原样导出，不吞成「-」
            formatter: (v: unknown) => (v ? todoStatusLabelOf(v) : '-')
          },
          { prop: 'feedback', label: '反馈结果' },
          { prop: 'feedbackTime', label: '反馈时间' },
          {
            prop: 'feedbackAttachments',
            label: '反馈附件文件名',
            formatter: (value: unknown) =>
              Array.isArray(value)
                ? value
                    .map((attachment) => (attachment as { name?: string }).name)
                    .filter(Boolean)
                    .join('、')
                : ''
          }
        ]
      }
    ]
  })

  return { exporting, progressText, handleExport }
}
