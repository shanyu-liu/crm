// 拜访列表导出配置：配置驱动主表列(跟随编排增删) + 一对多子明细 Sheet 定义
// 从 index.vue 抽离，控制页面文件行数（fetch 内联取用拜访对象上的附件/待办）
import { ref } from 'vue'
import { getVisitList, type Visit } from '@/api/visit'
import { gradeTagMap } from '@/api/customer'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 拜访列表筛选表单（与列表页 filterForm 同构） */
export interface VisitFilterForm {
  customerName: string
  applicant: string
  visitMethod: string
  dateRange: string[]
  /** 申请人部门 */
  applicantDept?: string
  /** 客户等级 */
  customerGrade?: 'A' | 'B' | 'C' | undefined
  /** 关键人职级 */
  jobLevel?: string
}

// 导出格式化器：按 dictCode 注入（关联对象取名、等级转文案），与详情页取值口径一致
const exportFormatters: ExportFormatterMap = {
  applicantDeptId: (_v, row) => (row.applicantDept as string) ?? '',
  customerId: (_v, row) => (row.customerName as string) ?? '',
  customerGrade: (v) => (v ? gradeTagMap[v as string]?.label || String(v) : '-')
}
// 固定前置列：系统字段(不参与编排)
const visitLeadColumns: ExportColumn[] = [{ prop: 'code', label: '拜访编号' }]
// 固定尾部列：附件/待办数量 + 时间(均不属于 visit_basic 编排)
const visitTailColumns: ExportColumn[] = [
  {
    prop: 'attachments',
    label: '附件数',
    formatter: (v) => `${Array.isArray(v) ? v.length : 0} 个`
  },
  {
    prop: 'todoList',
    label: 'TO DO清单',
    formatter: (v) => `${Array.isArray(v) ? v.length : 0} 项`
  },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]
// 明细表统一的主记录关联列：拜访编号 + 客户名称
const visitParentColumns = [
  { prop: 'code', label: '拜访编号' },
  { prop: 'customerName', label: '客户名称' }
]
// 待办状态文案映射
const todoStatusMap: Record<string, string> = { pending: '待反馈', done: '已反馈完成' }

/**
 * 拜访导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
export function useVisitExport(filterForm: VisitFilterForm) {
  // 配置驱动的主体列：跟随「页面字段编排 / 拜访记录 / 拜访基本信息」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...visitLeadColumns,
    ...exportMainColumns.value,
    ...visitTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Visit>({
    fetchAll: async () => {
      const { data } = await getVisitList({
        customerName: filterForm.customerName || undefined,
        applicant: filterForm.applicant || undefined,
        applicantDept: filterForm.applicantDept || undefined,
        visitMethod: filterForm.visitMethod || undefined,
        customerGrade: filterForm.customerGrade,
        jobLevel: filterForm.jobLevel || undefined,
        startDate: filterForm.dateRange?.[0],
        endDate: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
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
          { prop: 'size', label: '大小(KB)' }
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
          { prop: 'dueDate', label: '截止日期' },
          {
            prop: 'status',
            label: '处理状态',
            formatter: (v: unknown) => (v ? todoStatusMap[v as string] || '-' : '-')
          },
          { prop: 'feedback', label: '反馈结果' },
          { prop: 'feedbackTime', label: '反馈时间' }
        ]
      }
    ]
  })

  // 拉取配置驱动的导出主体列(跟随基本信息编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'customer', subPage: 'visit_record', subModule: 'visit_basic' },
      exportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
