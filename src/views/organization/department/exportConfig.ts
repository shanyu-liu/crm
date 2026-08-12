// 部门列表导出配置：配置驱动主表列(跟随「组织管理/部门信息」编排增删)。
// 数据源为树形拍平结果，由页面传入 fetchAll（复用页面内的过滤/拍平逻辑）。
import { ref } from 'vue'
import type { Department } from '@/api/department'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：状态转中文，文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  status: (v) => (v === 1 ? '启用' : '停用'),
  code: (v) => (v ? String(v) : '-'),
  type: (v) => (v ? String(v) : '-'),
  leader: (v) => (v ? String(v) : '-'),
  phone: (v) => (v ? String(v) : '-')
}
// 固定前置列：部门ID(不参与编排)
const deptLeadColumns: ExportColumn[] = [{ prop: 'id', label: '部门ID' }]
// 固定尾部列：创建/更新时间(不参与编排)
const deptTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 部门导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取全量部门（树拍平后的扁平数组），由页面传入
 */
export function useDepartmentExport(fetchAll: () => Promise<Department[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...deptLeadColumns,
    ...exportMainColumns.value,
    ...deptTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<Department>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '部门列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'organization', subPage: 'org_department', subModule: 'dept_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
