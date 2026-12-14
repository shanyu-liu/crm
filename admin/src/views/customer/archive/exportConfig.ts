/**
 * 客户档案导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生；
 * 联系人明细 Sheet 不属于列表，保持独立列定义
 */
import type { Ref } from 'vue'
import { getCustomerList, gradeTagMap, type Customer } from '@/api/customer'
import { getKeyPersonList } from '@/api/customerKeyPerson'
import type { PlacementFieldItem } from '@/api/dictionary'
import { fetchAllPages } from '@/utils/http/pagination'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { mergeExportColumns } from '@/utils/exportColumnMerge'
import { customerApprovalLabel } from '@/api/customerApproval'
import { useDictOptions } from '@/composables/useDictOptions'
import { CUSTOMER_ENUM, KEY_PERSON_ENUM, toStatusTagMap } from './constants'
import { formatCustomerRegion } from './components/customerRegion'

/** 客户列表筛选表单（与列表页 filterForm 同构） */
export interface CustomerFilterForm {
  code: string
  name: string
  taxNumber: string
  industryLine: string
  category: string
  customerType: string
  customerStatus: number | undefined
  approvalStatus: string
  customerGrade: 'A' | 'B' | 'C' | undefined
  source: number | undefined
  /** 客户经理（多选），空数组表示不限 */
  ownerIds: number[]
  /** 客户所在地省市路径，空数组表示不限 */
  regionPath: string[]
  dateRange: string[]
}

/**
 * 客户导出组合式：封装导出格式化与 Excel 编排，主表列跟随列表列
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @returns exporting/progressText/handleExport
 */
export function useCustomerExport(
  filterForm: CustomerFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 状态/来源文案取枚举字典（含停用项）：导出时读当下的映射，字典改名后导出随之变化
  const { labelMap: statusLabels } = useDictOptions(CUSTOMER_ENUM.status)
  const { labelOf: sourceLabelOf } = useDictOptions(CUSTOMER_ENUM.source)
  // 导出格式化器：对齐列表 #col 插槽的显示口径（tag 列文案由 listTagMaps 自动转换）
  const exportFormatters: ExportFormatterMap = {
    approvalStatus: (_, row) => customerApprovalLabel(row),
    source: (v) => sourceLabelOf(v),
    // 客户所在地：记录按 province/city 存储，无 region 属性，与详情 #detail:region 同口径拼接
    region: (_, row) => formatCustomerRegion(row) || '-'
  }
  // 主表导出列 = 列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    mergeExportColumns(
      listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters, {
        customerGrade: gradeTagMap,
        customerStatus: toStatusTagMap(statusLabels.value)
      }),
      [
        { prop: 'code', label: '客户编号' },
        { prop: 'createTime', label: '创建时间' },
        { prop: 'updateTime', label: '更新时间' },
        { prop: 'parentCode', label: '上级客户编号' }
      ]
    )
  // 明细表统一的主记录关联列：客户编号 + 客户名称
  const customerParentColumns = [
    { prop: 'code', label: '客户编号' },
    { prop: 'name', label: '客户名称' }
  ]
  // 关键人状态文案取枚举字典（含停用项；字典拉取失败时回退显示原值而非一律「-」）
  const { labelOf: keyPersonStatusLabelOf } = useDictOptions(KEY_PERSON_ENUM.status)

  // 导出：按当前筛选拉全量后导出客户全部字段；关键人(联系人)成一个 Sheet，通过客户编号+客户名称关联主表
  const { exporting, progressText, handleExport } = useExcelExport<Customer>({
    fetchAll: () =>
      fetchAllPages((p) =>
        getCustomerList({
          code: filterForm.code || undefined,
          name: filterForm.name || undefined,
          taxNumber: filterForm.taxNumber || undefined,
          industryLine: filterForm.industryLine || undefined,
          category: filterForm.category || undefined,
          customerType: filterForm.customerType || undefined,
          customerStatus: filterForm.customerStatus,
          approvalStatus: filterForm.approvalStatus || undefined,
          customerGrade: filterForm.customerGrade,
          source: filterForm.source,
          ownerIds: filterForm.ownerIds?.length ? filterForm.ownerIds : undefined,
          regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      ),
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
          { prop: 'attitude', label: '认可度' },
          { prop: 'personality', label: '性格类型' },
          { prop: 'hobby', label: '个人爱好' },
          { prop: 'birthday', label: '生日' },
          { prop: 'creatorName', label: '录入人' },
          { prop: 'creatorDept', label: '录入部门' },
          { prop: 'createTime', label: '创建时间' },
          { prop: 'updateTime', label: '更新时间' },
          { prop: 'deliveryProjectCount', label: '关联交付项目数量' },
          {
            prop: 'status',
            label: '状态',
            formatter: (v: unknown) => keyPersonStatusLabelOf(v) || '-'
          }
        ]
      }
    ]
  })

  return { exporting, progressText, handleExport }
}
