// 爬虫平台列表导出配置：配置驱动主表列(跟随「系统配置/爬虫平台信息」编排增删)。
// 数据源为按当前筛选拉取的全量平台，由页面传入 fetchAll。
import { ref } from 'vue'
import type { CrawlerPlatform } from '@/api/crawlerConfig'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 抓取频率映射
const FREQUENCY_MAP: Record<string, string> = { daily: '每天', weekly: '每周' }

// 多个抓取时间点以逗号拼接，兼容历史单值字符串（与列表展示一致）
function formatCrawlTimes(times: string[] | string | undefined): string {
  const arr = Array.isArray(times) ? times : times ? [times] : []
  const cleaned = arr.map((t) => String(t).trim()).filter(Boolean)
  return cleaned.length ? cleaned.join('，') : '-'
}

// 导出格式化器：频率/抓取时间/状态转中文，密码脱敏
const exportFormatters: ExportFormatterMap = {
  frequency: (v) => FREQUENCY_MAP[v as string] || String(v ?? ''),
  crawlTimes: (v) => formatCrawlTimes(v as string[] | string | undefined),
  // 密码脱敏，与列表展示一致
  password: () => '****',
  status: (v) => (v === 1 ? '启用' : '停用')
}
// 固定前置列：平台编号(不参与编排)
const crawlerLeadColumns: ExportColumn[] = [{ prop: 'code', label: '平台编号' }]
// 固定尾部列：创建/更新时间(不参与编排)
const crawlerTailColumns: ExportColumn[] = [
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 爬虫平台导出组合式：配置驱动主体列 + 固定前后列。
 * @param fetchAll 拉取当前筛选下的全量平台，由页面传入
 */
export function useCrawlerExport(fetchAll: () => Promise<CrawlerPlatform[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...crawlerLeadColumns,
    ...exportMainColumns.value,
    ...crawlerTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<CrawlerPlatform>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '爬虫平台配置列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'system_config', subPage: 'sys_crawler', subModule: 'crawler_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
