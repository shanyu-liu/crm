// 字典项列表导出配置：配置驱动主表列(跟随「系统配置/字典项信息」编排增删)。
// 数据源为当前选中分类下已加载的字典项，由页面传入 fetchAll。
import { ref } from 'vue'
import type { DictItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：状态/被引用转中文，文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  parentItemName: (v) => (v ? String(v) : '-'),
  status: (v) => (v === 1 ? '启用' : '停用'),
  // referenced 为引用次数，>0 表示已被页面/映射引用
  referenced: (v) => (Number(v) > 0 ? '是' : '否')
}
// 固定前置列：字典项ID(不参与编排)
const dictLeadColumns: ExportColumn[] = [{ prop: 'id', label: '字典项ID' }]
// 固定尾部列：创建/更新时间(不参与编排)
const dictTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 字典项导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取当前分类全量字典项，由页面传入
 * @param fileName 导出文件名（含分类名，由页面动态计算）
 */
export function useDictItemExport(
  fetchAll: () => Promise<DictItem[]>,
  fileName: () => string
) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...dictLeadColumns,
    ...exportMainColumns.value,
    ...dictTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<DictItem>({
    fetchAll,
    columns: buildExportColumns,
    fileName
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'system_config', subPage: 'sys_dict', subModule: 'dict_item_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
