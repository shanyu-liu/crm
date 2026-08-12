/**
 * 客户档案导出配置：格式化器 + 固定前后列 + 配置驱动主体列 + Excel 导出编排
 * 主体列跟随「页面字段编排 / 客户详情 / 基本信息」增删（loadExportColumns 拉取）；
 * 系统字段(客户ID/时间)与需求信息不参与编排，作为固定前置/尾部列
 */
import { ref } from 'vue'
import { getCustomerList, gradeTagMap, type Customer } from '@/api/customer'
import { getKeyPersonList } from '@/api/customerKeyPerson'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { statusTagMap, sourceMap } from './constants'

/** 客户列表筛选表单（与列表页 filterForm 同构） */
export interface CustomerFilterForm {
  name: string
  taxNumber: string
  industryLine: string
  category: string
  customerType: string
  customerStatus: number | undefined
  customerGrade: 'A' | 'B' | 'C' | undefined
  source: number | undefined
  dateRange: string[]
}

/**
 * 客户导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
export function useCustomerExport(filterForm: CustomerFilterForm) {
  // 导出格式化器：按 dictCode 注入（枚举转文案、关联对象取名、region 拼省市地址）
  // 与真实详情页取值口径一致，配置驱动主体列共用
  const exportFormatters: ExportFormatterMap = {
    customerStatus: (v) => statusTagMap[v as number]?.label || String(v ?? ''),
    customerGrade: (v) => gradeTagMap[v as string]?.label || String(v ?? ''),
    source: (v) => sourceMap[v as number] || String(v ?? ''),
    region: (_v, row) => {
      const region = [row.province, row.city].filter(Boolean).join(' / ')
      return [region, row.address].filter(Boolean).join(' · ')
    },
    businessSegmentId: (_v, row) => (row.businessSegmentName as string) ?? '',
    departmentId: (_v, row) => (row.departmentName as string) ?? '',
    ownerId: (_v, row) => (row.ownerName as string) ?? '',
    parentId: (_v, row) => (row.parentName as string) ?? ''
  }
  // 固定前置列：系统字段(不参与编排)
  const exportLeadColumns: ExportColumn[] = [{ prop: 'id', label: '客户ID' }]
  // 固定尾部列：客户需求信息 + 合同标记 + 时间(均不属于 basic_info 编排)
  const exportTailColumns: ExportColumn[] = [
    { prop: 'hrServiceDemand', label: '人力资源服务业务需求' },
    { prop: 'budgetInfo', label: '资金预算情况' },
    { prop: 'competitionInfo', label: '竞争情况' },
    { prop: 'cooperationInfo', label: '合作情况' },
    { prop: 'hasContract', label: '是否有合同', formatter: (v: unknown) => (v ? '是' : '否') },
    { prop: 'createTime', label: '创建时间' },
    { prop: 'updateTime', label: '更新时间' }
  ]
  // 配置驱动的主体列：跟随「页面字段编排 / 客户详情 / 基本信息」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...exportLeadColumns,
    ...exportMainColumns.value,
    ...exportTailColumns
  ]
  // 明细表统一的主记录关联列：客户ID + 客户名称
  const customerParentColumns = [
    { prop: 'id', label: '客户ID' },
    { prop: 'name', label: '客户名称' }
  ]
  // 关键人状态文案映射
  const keyPersonStatusMap: Record<number, string> = { 1: '启用', 0: '停用' }

  // 导出：按当前筛选拉全量后导出客户全部字段；关键人(联系人)成一个 Sheet，通过客户ID+客户名称关联主表
  const { exporting, progressText, handleExport } = useExcelExport<Customer>({
    fetchAll: async () => {
      const { data } = await getCustomerList({
        name: filterForm.name || undefined,
        taxNumber: filterForm.taxNumber || undefined,
        industryLine: filterForm.industryLine || undefined,
        category: filterForm.category || undefined,
        customerType: filterForm.customerType || undefined,
        customerStatus: filterForm.customerStatus,
        customerGrade: filterForm.customerGrade,
        source: filterForm.source,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '客户档案列表',
    mainSheetName: '客户档案',
    detailSheets: [
      {
        name: '联系人(关键人)',
        // 逐行按客户ID拉取关键人列表(组合式内部已分批并发,无需在此处理请求量)
        fetch: async (row) => {
          const { data } = await getKeyPersonList({ customerId: row.id })
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: customerParentColumns,
        columns: [
          { prop: 'name', label: '姓名' },
          { prop: 'category', label: '所属类别' },
          { prop: 'department', label: '所在部门' },
          { prop: 'title', label: '职务层级' },
          { prop: 'phone', label: '联系电话' },
          { prop: 'attitude', label: '对我方态度' },
          { prop: 'personality', label: '性格类型' },
          { prop: 'hobby', label: '个人爱好' },
          { prop: 'birthday', label: '生日' },
          { prop: 'creatorName', label: '录入人' },
          {
            prop: 'status',
            label: '状态',
            formatter: (v: unknown) => keyPersonStatusMap[v as number] || '-'
          }
        ]
      }
    ]
  })

  // 拉取配置驱动的导出主体列(跟随基本信息编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' },
      exportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
