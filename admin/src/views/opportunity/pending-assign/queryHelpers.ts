/**
 * 商机分配页的纯逻辑辅助：列表查询与导出拉全量共用同一份查询参数组装
 * 不依赖请求层与组件状态，便于单元测试
 */
import type { PendingAssignListParams } from '@/api/opportunity'
import type { PendingAssignFilterForm } from './exportConfig'

/** 不含分页的商机分配查询参数；标注返回类型后，键名拼错或多出字段会在类型检查时报错 */
export type PendingAssignQuery = Omit<PendingAssignListParams, 'page' | 'pageSize'>

/**
 * 商机分配筛选初始值：页面初始化与重置共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createPendingAssignFilterForm(): PendingAssignFilterForm {
  return {
    code: '',
    name: '',
    customerName: '',
    regionPath: [],
    stage: undefined,
    source: undefined,
    leadLevel: undefined,
    businessType: undefined,
    creatorId: undefined,
    ownerIds: [],
    assignStatus: undefined,
    createTimeRange: undefined
  }
}

/**
 * 商机分配查询参数（列表查询与导出共用，避免导出漏传筛选条件）
 * @param filterForm 当前筛选表单
 * @returns 不含分页的查询参数；空字符串、空数组视为不限，转为 undefined
 */
export function buildPendingAssignQuery(filterForm: PendingAssignFilterForm): PendingAssignQuery {
  return {
    code: filterForm.code || undefined,
    name: filterForm.name || undefined,
    customerName: filterForm.customerName || undefined,
    regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
    stage: filterForm.stage,
    source: filterForm.source,
    leadLevel: filterForm.leadLevel,
    businessType: filterForm.businessType,
    creatorId: filterForm.creatorId,
    ownerIds: filterForm.ownerIds.length ? filterForm.ownerIds : undefined,
    assignStatus: filterForm.assignStatus,
    startTime: filterForm.createTimeRange?.[0],
    endTime: filterForm.createTimeRange?.[1]
  }
}
