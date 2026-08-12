// 用户列表导出配置：配置驱动主表列(跟随「组织管理/用户信息」编排增删)。
// 嵌套对象/数组字段(部门/岗位/角色)与手机号脱敏由 formatter 处理。
import { ref } from 'vue'
import type { AdminUser } from '@/api/user'
import { maskPhone } from '@/utils/dataprocess/format'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：嵌套对象取名、角色数组拼接、手机号脱敏、状态转中文
const exportFormatters: ExportFormatterMap = {
  department: (v) => (v as { name?: string })?.name || '-',
  position: (v) => (v as { name?: string })?.name || '-',
  userRoles: (v) =>
    (v as Array<{ role?: { name?: string } }>)?.map((ur) => ur.role?.name).join(', ') || '-',
  phone: (v) => maskPhone(v as string),
  email: (v) => (v ? String(v) : '-'),
  status: (v) => (v === 1 ? '启用' : '禁用')
}
// 固定前置列：用户ID(不参与编排)
const userLeadColumns: ExportColumn[] = [{ prop: 'id', label: '用户ID' }]
// 固定尾部列：创建/更新时间(不参与编排)
const userTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 用户导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取全量用户（按当前部门/筛选），由页面传入
 */
export function useUserExport(fetchAll: () => Promise<AdminUser[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...userLeadColumns,
    ...exportMainColumns.value,
    ...userTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<AdminUser>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '用户列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'organization', subPage: 'org_user', subModule: 'user_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
