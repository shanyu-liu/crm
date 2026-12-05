import type { ExportFormatterMap } from '@/components/DynamicForm/exportColumns'

/**
 * 标书审核导出格式化器：主表导出列由列表列派生，此处只对齐列表 #col 插槽的显示口径
 * （reviewStatus 插槽原样显示值，无需 formatter）
 */
export const reviewExportFormatters: ExportFormatterMap = {
  // #col:biddingName：有关联项目显示项目名、名称缺失显示「查看项目」，无关联显示 -
  biddingName: (v, row) => (row.biddingId != null ? (v as string) || '查看项目' : '-'),
  // #col:formatCheckStatus / requiredCheckStatus：空值显示「未校验」
  formatCheckStatus: (v) => (v as string) || '未校验',
  requiredCheckStatus: (v) => (v as string) || '未校验',
}
