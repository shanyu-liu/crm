// 招投标项目状态集中常量：单字段 status（七值），供列表/详情/编辑表单统一引用
// 状态语义：待立项→编标中→审核中→已投标→（开标后）已中标/已废标/已流标
// 「未中标」并入「已流标」，靠开标结果模块字段区分我方未中标 vs 招标方流标
// 「已合并」不占状态值，由独立布尔字段 merged 承载

export type BiddingStatus =
  | '待立项'
  | '编标中'
  | '审核中'
  | '已投标'
  | '已中标'
  | '已废标'
  | '已流标'

/** 状态下拉选项（筛选、编辑表单共用） */
export const STATUS_OPTIONS: { label: BiddingStatus; value: BiddingStatus }[] = [
  { label: '待立项', value: '待立项' },
  { label: '编标中', value: '编标中' },
  { label: '审核中', value: '审核中' },
  { label: '已投标', value: '已投标' },
  { label: '已中标', value: '已中标' },
  { label: '已废标', value: '已废标' },
  { label: '已流标', value: '已流标' }
]

type TagType = 'info' | 'primary' | 'warning' | 'success' | 'danger'

/** 状态标签色值映射 */
export const statusTagMap: Record<string, { label: string; tagType: TagType }> = {
  待立项: { label: '待立项', tagType: 'info' },
  编标中: { label: '编标中', tagType: 'primary' },
  审核中: { label: '审核中', tagType: 'warning' },
  已投标: { label: '已投标', tagType: 'warning' },
  已中标: { label: '已中标', tagType: 'success' },
  已废标: { label: '已废标', tagType: 'danger' },
  已流标: { label: '已流标', tagType: 'info' }
}

/** 已进入投标及之后阶段（关键字段冻结、可登记开标结果） */
export const SUBMITTED_STATUSES: BiddingStatus[] = ['已投标', '已中标', '已废标', '已流标']

/** 开标结果终态：只能经开标结果登记(ResultForm)进入，基本信息编辑不可直接选 */
export const RESULT_STATUSES: BiddingStatus[] = ['已中标', '已废标', '已流标']

/** 流程态：基本信息编辑可切换的状态（不含结果终态） */
export const PROCESS_STATUS_OPTIONS = STATUS_OPTIONS.filter(
  (s) => !RESULT_STATUSES.includes(s.value)
)

/** 项目类型下拉（基础信息新增字段） */
export const PROJECT_TYPE_OPTIONS = ['人力资源服务', '工程劳务分包', '其他']
