// 爬虫平台列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为按当前筛选拉取的全量平台，由页面传入 fetchAll。
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { CrawlerPlatform } from '@/api/crawlerConfig'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { useDictOptions } from '@/composables/useDictOptions'
import {
  listToExportColumns,
  type ExportFormatterMap,
  type ExportTagMaps
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 抓取频率原文兜底：字典未加载时使用
const FREQUENCY_FALLBACK: Record<string, string> = { daily: '每天', weekly: '每周' }

// 多个抓取时间点以逗号拼接，兼容历史单值字符串（与列表展示一致）
function formatCrawlTimes(times: string[] | string | undefined): string {
  const arr = Array.isArray(times) ? times : times ? [times] : []
  const cleaned = arr.map((t) => String(t).trim()).filter(Boolean)
  return cleaned.length ? cleaned.join('，') : '-'
}

/**
 * 爬虫平台导出组合式：主表列跟随列表列。
 * @param fetchAll 拉取当前筛选下的全量平台，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源，可传 computed，导出时取最新值）
 */
export function useCrawlerExport(
  fetchAll: () => Promise<CrawlerPlatform[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  tagMaps: MaybeRefOrGetter<ExportTagMaps>
) {
  // 抓取频率名称：取字典 crawler_frequency，查不到时原文兜底
  const { labelMap: frequencyLabels } = useDictOptions('crawler_frequency')

  // 导出格式化器：逐一对齐列表 #col:frequency/crawlTimes/password 插槽（状态列文案取 tagMaps）
  const exportFormatters: ExportFormatterMap = {
    name: (_value, row) => String(row.customerUnitName || '-'),
    frequency: (v) => frequencyLabels.value[v as string] || FREQUENCY_FALLBACK[v as string] || '-',
    crawlTimes: (v) => formatCrawlTimes(v as string[] | string | undefined),
    // 密码脱敏，与列表展示一致
    password: () => '****'
  }

  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters, toValue(tagMaps))
  const { exporting, progressText, handleExport } = useExcelExport<CrawlerPlatform>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '爬虫平台配置列表'
  })
  return { exporting, progressText, handleExport }
}
