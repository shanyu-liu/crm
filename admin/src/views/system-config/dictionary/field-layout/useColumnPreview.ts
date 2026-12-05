import { computed, type Ref } from 'vue'
import type { PlacementFieldItem } from '@/api/dictionary'
import { fieldKey } from '@/components/DynamicForm/fieldKey'

/**
 * 列表列编排器的实时表格预览：显示列、自适应填充列、预览列宽、示例行。
 * 从 ListColumnDesigner.vue 抽离，遵循单文件 ≤500 行硬性规则。
 */
export function useColumnPreview(columns: Ref<PlacementFieldItem[]>) {
  // 预览只渲染显示列
  const visibleColumns = computed(() => columns.value.filter((c) => c.visible !== 0))

  /**
   * 自适应填充列 id：与运行时 DynamicTable 兜底逻辑一致，保证预览与真实表格表现同步。
   * 当所有可见列都填了固定 columnWidth（无自适应列）时，右侧会留白；此处挑一列转 min-width 撑满。
   * 有任一列未填宽度（本就自适应）时返回 null 不干预。
   */
  const fillColumnId = computed<number | null>(() => {
    const cols = visibleColumns.value
    if (!cols.length) return null
    // 已有未设宽度的自适应列则不干预
    if (cols.some((c) => !c.columnWidth)) return null
    // 候选池排除序号列（columnFormat=index）：序号列走 type=index、不应被拉伸，
    // 与运行时 DynamicTable 的 dataColumns 过滤保持一致
    const dataCols = cols.filter((c) => c.columnFormat !== 'index')
    if (!dataCols.length) return null
    // 只按格式挑文本列，不看对齐（与运行时 DynamicTable 一致）
    const textCols = dataCols.filter((c) => (c.columnFormat || 'text') === 'text')
    const target = textCols.length ? textCols[textCols.length - 1] : dataCols[dataCols.length - 1]
    return target.id
  })

  /** 预览列固定宽度：填充列不占固定宽（由 min-width 接管撑满） */
  function previewWidth(col: PlacementFieldItem): number | string | undefined {
    return col.id === fillColumnId.value ? undefined : col.columnWidth || undefined
  }

  /** 预览列最小宽度：填充列以原固定宽为下限，保底不被压缩 */
  function previewMinWidth(col: PlacementFieldItem): number | string | undefined {
    return col.id === fillColumnId.value ? col.columnWidth || 120 : undefined
  }

  // 预览示例行：每列填字段名占位，让表头列宽/对齐直观可见
  const previewRows = computed(() => {
    const row: Record<string, unknown> = {}
    columns.value.forEach((c) => {
      // 按数据键拼示例行，与 ListColumnDesigner 取值、运行时 DynamicTable 同口径
      row[fieldKey(c)] = `示例${c.columnLabel || c.dictName || c.dictCode}`
    })
    return [row]
  })

  return { visibleColumns, previewWidth, previewMinWidth, previewRows }
}
