/**
 * 商机列表页的纯逻辑辅助：列可见性规则、作废恢复判定、列渲染取值
 * 抽出以控制 index.vue 体量，且这些规则不依赖组件状态、可被其他入口复用
 */

/**

 * 进行中 Tab 这几列恒为空值，故在非作废 Tab 隐藏
 */
export const VOID_ONLY_COLUMNS = ['voidReason']

/** 商机列表筛选表单（与列表页 filterForm 同构） */
export interface OpportunityFilterForm {
  code: string
  name: string
  customerName: string
  /** 所在区域省市路径，空数组表示不限 */
  regionPath: string[]
  stage: number | undefined
  source: number | undefined
  convertStatus: string | undefined
  leadLevel: string | undefined
  /** 负责人多选，空数组表示不限 */
  ownerIds: number[]
  creatorId: number | undefined
  dateRange: string[]
  recentFollowDateRange: string[]
}

/**
 * 商机列表筛选初始值：页面初始化、切换 Tab 与重置共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createOpportunityFilterForm(): OpportunityFilterForm {
  return {
    code: '',
    name: '',
    customerName: '',
    regionPath: [],
    stage: undefined,
    source: undefined,
    convertStatus: undefined,
    leadLevel: undefined,
    ownerIds: [],
    creatorId: undefined,
    dateRange: [],
    recentFollowDateRange: []
  }
}

/**
 * 商机列表查询参数（列表查询与导出拉全量共用，避免导出漏传筛选条件）
 * @param filterForm 当前筛选表单
 * @returns 不含分页的查询参数
 */
export function buildOpportunityQuery(filterForm: OpportunityFilterForm) {
  return {
    code: filterForm.code || undefined,
    name: filterForm.name || undefined,
    customerName: filterForm.customerName || undefined,
    regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
    stage: filterForm.stage,
    source: filterForm.source,
    convertStatus: filterForm.convertStatus,
    leadLevel: filterForm.leadLevel,
    ownerIds: filterForm.ownerIds.length ? filterForm.ownerIds : undefined,
    creatorId: filterForm.creatorId,
    startTime: filterForm.dateRange?.[0],
    endTime: filterForm.dateRange?.[1],
    recentFollowStartTime: filterForm.recentFollowDateRange?.[0],
    recentFollowEndTime: filterForm.recentFollowDateRange?.[1]
  }
}

/**
 * 判断下次跟进时间是否逾期（逾期项在列表以危险色标示）
 * @param time 下次跟进时间，空值视为未设置、不算逾期
 */
export function isOverdue(time: string | null) {
  return !!time && new Date(time).getTime() < Date.now()
}
