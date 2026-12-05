// 用户列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 嵌套对象/数组字段(部门/岗位/角色)与手机号脱敏由 formatter 对齐列表 #col 插槽口径。
import type { Ref } from 'vue'
import type { AdminUser } from '@/api/user'
import type { PlacementFieldItem } from '@/api/dictionary'
import { maskPhone } from '@/utils/dataprocess/format'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：逐一对齐列表 #col:department/position/role/phone/status 插槽
const exportFormatters: ExportFormatterMap = {
  department: (v) => (v as { name?: string } | undefined)?.name || '-',
  position: (v) => (v as { name?: string } | undefined)?.name || '-',
  // 列表角色列 dictCode 为 role，实际取行上的 userRoles 数组拼接
  role: (_v, row) =>
    (row.userRoles as Array<{ role?: { name?: string } }> | undefined)
      ?.map((ur) => ur.role?.name)
      .join(', ') || '-',
  phone: (v) => maskPhone((v as string | undefined) ?? ''),
  // 列表为启用/禁用开关，导出转文案
  status: (v) => (v === 1 ? '启用' : '禁用')
}

/**
 * 用户导出组合式：主表列跟随列表列。
 * @param fetchAll 拉取全量用户（按当前部门/筛选），由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 */
export function useUserExport(
  fetchAll: () => Promise<AdminUser[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters)
  const { exporting, progressText, handleExport } = useExcelExport<AdminUser>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '用户列表'
  })
  return { exporting, progressText, handleExport }
}
