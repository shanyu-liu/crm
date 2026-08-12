import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { exportSheetsToExcel, type ExportColumn, type ExportSheet } from '@/utils/exportExcel'

/**
 * 明细表（一对多子明细）定义
 * 每类子明细导出为独立 Sheet，通过 parentColumns 关联的主记录字段与主表对应
 */
export interface DetailSheetOptions<T = Record<string, unknown>> {
  /** Sheet 名（如「跟进记录」「收款计划」） */
  name: string
  /**
   * 逐行拉取某条主记录的子明细数组
   * 返回空数组表示该主记录无此类明细；抛错会被兜底为空数组，不阻断整体导出
   */
  fetch: (row: T) => Promise<Record<string, unknown>[]>
  /**
   * 关联列：从主记录取值，作为明细行的前置列（如「所属商机名称」）
   * 让明细表能追溯归属，避免脱离主表后无法对应
   */
  parentColumns: ExportColumn[]
  /** 明细自身的列定义 */
  columns: ExportColumn[]
}

/** useExcelExport 配置 */
export interface UseExcelExportOptions<T = Record<string, unknown>> {
  /**
   * 拉取「当前筛选条件下的全部数据」的函数
   * 各页内部用当前筛选参数 + 大 pageSize 调列表 API，返回完整行数组
   */
  fetchAll: () => Promise<T[]>
  /**
   * 主表列定义：决定列顺序、表头与格式化。
   * 可传静态数组，或传 getter（() => ExportColumn[]）以支持「页面字段编排」配置驱动的动态列——
   * getter 在每次导出时惰性求值，配置变更后无需重建 composable 即生效。
   */
  columns: ExportColumn[] | (() => ExportColumn[])
  /** 导出文件名（无需扩展名），支持传函数以便按时间等动态生成 */
  fileName: string | (() => string)
  /** 主表 Sheet 名，缺省为「数据」 */
  mainSheetName?: string
  /**
   * 一对多子明细表定义（可选）
   * 配置后会对每条主记录逐行拉取子明细，分批并发以免请求风暴
   */
  detailSheets?: DetailSheetOptions<T>[]
  /** 逐行拉取子明细时的并发批大小，缺省 10 */
  batchSize?: number
}

/**
 * 分批并发执行：将 items 按 size 切片，逐批 Promise.all，批间串行
 * 避免全量一次性并发打爆 mock/后端，同时优于纯串行
 * @param items 待处理项
 * @param size 每批并发数
 * @param handler 单项处理函数（接收项与其全局下标）
 * @param onBatchDone 每批完成回调，传入「已完成数量」用于进度提示
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  size: number,
  handler: (item: T, index: number) => Promise<R>,
  onBatchDone?: (done: number) => void
): Promise<R[]> {
  const results: R[] = []
  const step = Math.max(1, size)
  for (let start = 0; start < items.length; start += step) {
    const slice = items.slice(start, start + step)
    const batch = await Promise.all(slice.map((item, i) => handler(item, start + i)))
    results.push(...batch)
    onBatchDone?.(Math.min(start + step, items.length))
  }
  return results
}

/**
 * 列表「导出 Excel」组合式
 * 封装：拉全量数据 → （可选）逐行拉子明细 → 多 Sheet 导出 xlsx → loading/进度/异常提示
 * @returns exporting 导出中状态；progressText 进度文案；handleExport 触发导出
 */
export function useExcelExport<T = Record<string, unknown>>(
  options: UseExcelExportOptions<T>
) {
  const {
    fetchAll,
    columns,
    fileName,
    mainSheetName = '数据',
    detailSheets = [],
    batchSize = 10
  } = options

  /** 求值主表列：getter 则惰性调用（配置驱动动态列），否则用静态数组 */
  function resolveColumns(): ExportColumn[] {
    return typeof columns === 'function' ? columns() : columns
  }

  // 导出进行中状态，用于按钮 loading，避免重复点击
  const exporting = ref(false)
  // 进度文案（拉取子明细时展示「正在导出明细 30/200」），无子明细时为空
  const progressText = ref('')

  /** 汇总某类子明细：逐行拉取 + 合并主记录关联列，得到该明细 Sheet 的全部行 */
  async function buildDetailSheet(
    detail: DetailSheetOptions<T>,
    rows: T[]
  ): Promise<ExportSheet> {
    const parentProps = detail.parentColumns.map((c) => c.prop)
    const nested = await mapWithConcurrency(
      rows,
      batchSize,
      async (row) => {
        try {
          const children = await detail.fetch(row)
          if (!children || children.length === 0) return []
          // 每条明细行前置主记录关联字段，便于脱离主表后追溯归属
          const parentPart: Record<string, unknown> = {}
          for (const p of parentProps) parentPart[p] = (row as Record<string, unknown>)[p]
          // 父级关联字段优先：主记录与子明细常有同名字段（id/name/status 等），
          // 用 parentPart 覆盖 child，确保关联列展示的是主记录值而非被子明细同名字段顶掉
          return children.map((child) => ({ ...child, ...parentPart }))
        } catch {
          // 单条明细拉取失败不阻断整体导出，跳过该主记录的此类明细
          return []
        }
      },
      (done) => {
        progressText.value = `正在导出「${detail.name}」明细 ${done}/${rows.length}`
      }
    )
    return {
      name: detail.name,
      columns: [...detail.parentColumns, ...detail.columns],
      rows: nested.flat()
    }
  }

  async function handleExport(): Promise<void> {
    if (exporting.value) return
    exporting.value = true
    progressText.value = ''
    try {
      const rows = await fetchAll()
      if (!rows || rows.length === 0) {
        ElMessage.warning('暂无可导出的数据')
        return
      }
      // 主表 Sheet
      const sheets: ExportSheet[] = [
        { name: mainSheetName, columns: resolveColumns(), rows: rows as Record<string, unknown>[] }
      ]
      // 逐类拉取一对多子明细，各成一个 Sheet
      for (const detail of detailSheets) {
        sheets.push(await buildDetailSheet(detail, rows))
      }
      const name = typeof fileName === 'function' ? fileName() : fileName
      exportSheetsToExcel(name, sheets)
      ElMessage.success(`已导出 ${rows.length} 条数据`)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '导出失败'
      ElMessage.error(message)
    } finally {
      exporting.value = false
      progressText.value = ''
    }
  }

  return { exporting, progressText, handleExport }
}
