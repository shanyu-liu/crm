/** 客户档案模块共享枚举与字典（列表筛选、新增/编辑表单共用） */

/** 行业线选项（替换旧「所属行业」） */
export const INDUSTRY_LINE_OPTIONS = [
  '联通',
  '电信',
  '移动',
  '铁塔',
  '邮政',
  '金融保险',
  '交通运输',
  '中小聚类',
  '商贸流通',
  '能源石化'
]

/** 所属类别选项 */
export const CATEGORY_OPTIONS = ['国企', '民营', '非法人']

/** 客户类型选项（行政级别） */
export const CUSTOMER_TYPE_OPTIONS = ['全国级', '省级', '地市级', '县级', '乡镇级']

/** 客户状态选项（2 值：1 潜在客户 / 2 合作客户） */
export const STATUS_OPTIONS = [
  { label: '潜在客户', value: 1 },
  { label: '合作客户', value: 2 }
]

/** 客户来源选项（8 值） */
export const SOURCE_OPTIONS = [
  { label: '领导推荐', value: 1 },
  { label: '主动陌拜', value: 2 },
  { label: '老客户推荐', value: 3 },
  { label: '合作渠道推荐', value: 4 },
  { label: '客户主动来访', value: 5 },
  { label: '线上获取（网站、公众号、来电等）', value: 6 },
  { label: '市场活动获取（展览、展会、论坛等）', value: 7 },
  { label: '其他', value: 8 }
]

type TagType = 'info' | 'primary' | 'success' | 'danger' | 'warning'

/** 客户状态标签样式与文案（合作客户高亮，潜在客户中性） */
export const statusTagMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '潜在客户', tagType: 'info' },
  2: { label: '合作客户', tagType: 'success' }
}

/** 客户来源文案映射 */
export const sourceMap: Record<number, string> = {
  1: '领导推荐',
  2: '主动陌拜',
  3: '老客户推荐',
  4: '合作渠道推荐',
  5: '客户主动来访',
  6: '线上获取（网站、公众号、来电等）',
  7: '市场活动获取（展览、展会、论坛等）',
  8: '其他'
}
