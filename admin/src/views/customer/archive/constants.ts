/**
 * 客户档案模块共享常量（列表筛选、新增/编辑表单、详情共用）
 *
 * 业务枚举（行业线/所属类别/客户类型/客户状态/客户等级/客户来源/无欠税证明/是否承接过国企项目）
 * 已迁入枚举字典，页面一律经 useDictOptions(CUSTOMER_ENUM.xxx) 取选项与文案；
 * 本文件只保留字典表达不了的展示规则与按值判断的系统预置值。
 * 保持零运行时 import：mock 层（contractCompleteness）也引用本文件，引入业务模块会成环。
 */

/**
 * 客户详情/编辑表单三个分区共用的标签列宽
 *
 * 必须共用一个值：编辑表单的两个配置驱动分区各自按「自身最长标签」自动撑宽，
 * 各填 120px 会让基本信息算出约 120px、非国企补充信息算出 191px，两块紧邻却错开近百像素；
 * 只读详情态（DynamicDetail）默认 150px 更窄——标签列 nowrap 且不参与自动撑宽，
 * 最长标签「客户单位的甲方客户名称」(11 字约 165px) 会直接压出边框盖住取值（实测非国企补充信息区）。
 * 取 192px 是该标签的贴合值（11 字 × 15 + 26 余量 = 191），同时兜住需求区
 * 「人力资源服务业务需求」(10 字) 在 150px 下同样溢出的问题。
 */
export const CUSTOMER_LABEL_WIDTH = '192px'

/** 客户档案用到的枚举字典编码（与字段定义的 enumCode 一致） */
export const CUSTOMER_ENUM = {
  category: 'customer_category',
  status: 'customer_status',
  source: 'customer_source',
  grade: 'customer_grade',
  type: 'customer_type',
  industryLine: 'industry_line'
} as const

/** 客户关键人用到的枚举字典编码（与字段定义的 enumCode 一致） */
export const KEY_PERSON_ENUM = {
  status: 'keyperson_status'
} as const

/** 甲方经营单元用到的枚举字典编码（与字段定义的 enumCode 一致） */
export const BUSINESS_UNIT_ENUM = {
  unitType: 'unit_type'
} as const

/** 所属类别中的「国企」：customer_category 的系统预置项，不可删除/停用/改编码 */
export const SOE_CATEGORY = '国企'

/**
 * 是否需要补充非国企信息：已选所属类别且不是国企
 *
 * 判据与服务端 isSoeOrUnset 互为取反（空值或国企 → 不该有补充信息），
 * 不再用「在非国企名单里」判断：名单来自字典后，管理员新增类别（如「外资」）即自动归入非国企，
 * 界面显隐与服务端是否保留补充信息始终同向。
 * @param category 所属类别
 */
export function isNonSoeCategory(category: string | null | undefined): boolean {
  return !!category && category !== SOE_CATEGORY
}

type TagType = 'info' | 'primary' | 'success' | 'danger' | 'warning'

/** 客户状态标签配色（按状态编码）：配色属展示规则不入字典，合作客户高亮、潜在客户中性 */
const STATUS_TAG_TYPES: Record<string, TagType> = { '1': 'info', '2': 'success' }

/**
 * 客户状态字典文案 → 带配色的标签映射（DynamicTable / DynamicDetail 的 tagMaps 结构）
 * 新增的状态项没有登记配色时按中性 info 显示
 * @param labels 客户状态字典的值→名称映射（useDictOptions(CUSTOMER_ENUM.status).labelMap）
 */
export function toStatusTagMap(
  labels: Record<string, string>
): Record<string, { label: string; tagType: TagType }> {
  return Object.fromEntries(
    Object.entries(labels).map(([value, label]) => [
      value,
      { label, tagType: STATUS_TAG_TYPES[value] || 'info' }
    ])
  )
}

/** 上下级客户合并行：客户档案精简投影 + 读取时派生的关系标记 */
export type HierarchyRow<T> = T & { relation: '直接上级' | '上级' | '下级' }

/**
 * 合并上级挂靠链与直接下级为一张表的数据（客户详情「上下级客户」Tab）。
 *
 * 上级链在前（由近到远，首条即直接上级），下级在后；relation 是读取时派生的展示字段，
 * 不落库不入接口——它由记录来自哪个数组决定，不存在源字段改动后过期的问题。
 *
 * 抽成纯函数而非写在组件 computed 里：探针要验的是真实实现，
 * 在探针里复刻一份同样的逻辑等于造第二份真相，改坏组件时探针照样全过。
 *
 * @param parents 上级客户链，按由近到远排列（接口已保证该顺序）
 * @param subs 直接下级客户
 */
export function mergeHierarchyCustomers<T>(
  parents: readonly T[],
  subs: readonly T[]
): HierarchyRow<T>[] {
  return [
    ...parents.map((c, index) => ({
      ...c,
      relation: index === 0 ? ('直接上级' as const) : ('上级' as const)
    })),
    ...subs.map((c) => ({ ...c, relation: '下级' as const }))
  ]
}
