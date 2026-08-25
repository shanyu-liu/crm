// 企业资信库导出配置：基本信息(credit_basic)/资质证照(credit_license)两个 Tab 各一套
// 配置驱动主体列(跟随字段编排增删) + 固定前后系统列，从 Tab 组件抽离控制文件行数
import { ref } from 'vue'
import {
  getBasicList,
  getLicenseList,
  type CreditBasic,
  type CreditLicense
} from '@/api/enterpriseCredit'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 文件字段统一格式化：有值显示「已上传」，空显示「未上传」（导出为文本可读态）
const fileText = (v: unknown) => (v ? '已上传' : '未上传')

/* ============ 基本信息 Tab（credit_basic） ============ */

/** 基本信息导出格式化器：文件字段转「已上传/未上传」 */
const basicFormatters: ExportFormatterMap = {
  licenseFile: fileText,
  leaseFile: fileText,
  introFile: fileText
}
// 固定前置列：系统字段(不参与编排)
const basicLeadColumns: ExportColumn[] = [{ prop: 'code', label: '信用档案编号' }]
// 固定尾部列：时间(不属于 credit_basic 编排)
const basicTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 企业基本信息导出组合式：配置驱动主体列(跟随 credit_basic 编排增删) + 固定前后列
 * @param getFilterName 取当前公司名筛选值（导出时按筛选拉全量）
 */
export function useCreditBasicExport(getFilterName: () => string) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...basicLeadColumns,
    ...exportMainColumns.value,
    ...basicTailColumns
  ]

  const { exporting, handleExport } = useExcelExport<CreditBasic>({
    fetchAll: async () => {
      const { data } = await getBasicList({
        companyName: getFilterName() || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '企业基础信息'
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_credit', subModule: 'credit_basic' },
      basicFormatters
    )
  }

  return { exporting, handleExport, loadExportColumns }
}

/* ============ 资质证照 Tab（credit_license） ============ */

/** 资质证照导出格式化器：归属主体取名、证照扫描件转上传态 */
const licenseFormatters: ExportFormatterMap = {
  subjectId: (_v, row) => (row.subjectName as string) ?? '',
  licenseFile: fileText
}
// 固定前置列：系统字段(不参与编排)
const licenseLeadColumns: ExportColumn[] = [{ prop: 'id', label: '证照ID' }]
// 固定尾部列：时间(不属于 credit_license 编排)
const licenseTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 资质证照导出组合式：配置驱动主体列(跟随 credit_license 编排增删) + 固定前后列
 * @param getFilter 取当前主体/证照类型筛选值（导出时按筛选拉全量）
 */
export function useCreditLicenseExport(
  getFilter: () => { subjectId?: number; licenseType?: string }
) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...licenseLeadColumns,
    ...exportMainColumns.value,
    ...licenseTailColumns
  ]

  const { exporting, handleExport } = useExcelExport<CreditLicense>({
    fetchAll: async () => {
      const f = getFilter()
      const { data } = await getLicenseList({
        subjectId: f.subjectId,
        licenseType: f.licenseType || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '资质与证照'
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_credit', subModule: 'credit_license' },
      licenseFormatters
    )
  }

  return { exporting, handleExport, loadExportColumns }
}
