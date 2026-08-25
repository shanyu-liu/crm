// 角色列表导出配置：配置驱动主表列(跟随「权限管理/角色信息」编排增删)。
// 数据源为角色列表，由页面传入 fetchAll（复用页面内的筛选逻辑）。
import { ref } from 'vue'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：状态转中文，文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  label: (v) => (v ? String(v) : '-'),
  remark: (v) => (v ? String(v) : '-'),
  status: (v) => (v === 1 ? '启用' : '禁用')
}
// 固定前置列：角色编号(不参与编排)
const roleLeadColumns: ExportColumn[] = [{ prop: 'code', label: '角色编号' }]
// 固定尾部列：创建/更新时间(不参与编排)
const roleTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 角色导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取全量角色列表，由页面传入
 */
export function useRoleExport(fetchAll: () => Promise<Record<string, unknown>[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  // 导出侧读 role_basic(含状态列)，前置编号+尾部时间列不参与编排，与列表位置 role_list 独立
  const buildExportColumns = (): ExportColumn[] => [
    ...roleLeadColumns,
    ...exportMainColumns.value,
    ...roleTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '角色列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'permission', subPage: 'perm_role', subModule: 'role_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
