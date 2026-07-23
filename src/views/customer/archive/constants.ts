/** 客户档案模块共享枚举与字典（列表筛选、新增/编辑表单共用） */

/** 行业选项 */
export const INDUSTRY_OPTIONS = [
  '能源化工',
  '电力能源',
  '信息技术',
  '交通运输',
  '金融服务',
  '制造业',
  '建筑工程'
]

/** 客户规模选项 */
export const SCALE_OPTIONS = ['大型', '中型', '小型', '微型']

/** 客户状态选项 */
export const STATUS_OPTIONS = [
  { label: '潜在', value: 1 },
  { label: '意向', value: 2 },
  { label: '成交', value: 3 },
  { label: '流失', value: 4 }
]

/** 客户来源选项 */
export const SOURCE_OPTIONS = [
  { label: '爬虫抓取', value: 1 },
  { label: '自主开发', value: 2 },
  { label: '老客户转介绍', value: 3 },
  { label: '渠道合伙', value: 4 }
]

type TagType = 'info' | 'primary' | 'success' | 'danger' | 'warning'

/** 客户规模标签样式 */
export const scaleTagMap: Record<string, TagType> = {
  大型: 'primary',
  中型: 'success',
  小型: 'warning',
  微型: 'info'
}

/** 客户状态标签样式与文案 */
export const statusTagMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '潜在', tagType: 'info' },
  2: { label: '意向', tagType: 'primary' },
  3: { label: '成交', tagType: 'success' },
  4: { label: '流失', tagType: 'danger' }
}

/** 客户来源文案映射 */
export const sourceMap: Record<number, string> = {
  1: '爬虫抓取',
  2: '自主开发',
  3: '老客户转介绍',
  4: '渠道合伙'
}
