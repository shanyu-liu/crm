// 菜单列表导出配置：配置驱动主表列(跟随「权限管理/菜单信息」编排增删)。
// 数据源为菜单树拍平结果，由页面传入 fetchAll（复用页面内的过滤/拍平逻辑）。
import { ref } from 'vue'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 菜单类型映射：0 目录 / 1 菜单 / 2 按钮
const MENU_TYPE_MAP: Record<number, string> = { 0: '目录', 1: '菜单', 2: '按钮' }

// 导出格式化器：类型/显隐/缓存转中文，文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  parentId: (v) => (v == null ? '-' : String(v)),
  type: (v) => MENU_TYPE_MAP[v as number] || '-',
  icon: (v) => (v ? String(v) : '-'),
  router: (v) => (v ? String(v) : '-'),
  viewPath: (v) => (v ? String(v) : '-'),
  perms: (v) => (v ? String(v) : '-'),
  isShow: (v) => (v === 1 ? '显示' : '隐藏'),
  keepAlive: (v) => (v === 1 ? '是' : '否')
}
// 固定前置列：菜单ID(不参与编排)
const menuLeadColumns: ExportColumn[] = [{ prop: 'id', label: '菜单ID' }]
// 固定尾部列：创建/更新时间(不参与编排)
const menuTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 菜单导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取全量菜单（树拍平后的扁平数组），由页面传入
 */
export function useMenuExport(fetchAll: () => Promise<Record<string, unknown>[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...menuLeadColumns,
    ...exportMainColumns.value,
    ...menuTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '菜单列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'permission', subPage: 'perm_menu', subModule: 'menu_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
