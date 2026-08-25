// 合同主体列表导出配置：配置驱动主体列(跟随「系统配置/合同主体信息」编排增删)。
// 数据源为按当前筛选拉取的全量主体，由页面传入 fetchAll。
import { ref } from 'vue'
import type { ContractSubject } from '@/api/contractSubject'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：启用状态转中文
const exportFormatters: ExportFormatterMap = {
  status: (v) => (v === 1 ? '启用' : '停用')
}
// 固定前置列：数据项ID(不参与编排)
const subjectLeadColumns: ExportColumn[] = [{ prop: 'code', label: '主体编号' }]
// 固定尾部列：创建人/创建时间/修改人/修改时间(系统字段，不参与编排)
const subjectTailColumns: ExportColumn[] = [
  { prop: 'creatorName', label: '创建人' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updaterName', label: '修改人' },
  { prop: 'updateTime', label: '修改时间' }
]

/**
 * 合同主体导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取当前筛选下的全量主体，由页面传入
 */
export function useContractSubjectExport(fetchAll: () => Promise<ContractSubject[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...subjectLeadColumns,
    ...exportMainColumns.value,
    ...subjectTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<ContractSubject>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同主体列表'
  })
  // 拉取配置驱动主体列(跟随「合同主体信息」编排增删)，失败则仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'system_config', subPage: 'sys_contract_subject', subModule: 'subject_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
