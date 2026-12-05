import type { PlacementFieldItem } from '@/api/dictionary'

/**
 * 字段在业务记录里的属性名（数据键）。
 * 读写 row / model / entity、页面插槽名（#col: / #field: / #detail:）、标签与格式化映射、隐藏列都用它；
 * 字典编码只用于识别字段和加载字典项。取数接口已带出 dataKey，设计器画布、页面自拼的列可能没有，此时退回编码。
 */
export function fieldKey(f: Pick<PlacementFieldItem, 'dictCode'> & { dataKey?: string }): string {
  return f.dataKey || f.dictCode || ''
}
