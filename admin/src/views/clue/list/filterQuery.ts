// 线索列表筛选：表单类型、初始值（初始化/重置/切 Tab 共用）与查询参数组装（列表/导出共用）
import type { ClueConvertState, ClueListParams } from '@/api/clue'

/** 线索列表筛选表单（与列表页 filterForm 同构） */
export interface ClueFilterForm {
  /** 线索编号（模糊匹配） */
  code?: string
  customerUnitName: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  sourceType: number | undefined
  /** 转化状态 */
  convertState?: ClueConvertState
  /** 所在区域省市路径（[省] 或 [省, 市]），清空后为 undefined */
  regionPath?: string[]
  // 主列表恒为已分配，已移除分配状态筛选项、改用有效性筛选；导出跟随 validStatus
  validStatus?: number | undefined
  // 衍生视图（待分配/公海池）仍可按需传分配状态，保留可选兼容
  assignStatus?: number | undefined
  /** 负责人多选，空数组表示不限 */
  ownerIds: number[]
  /** 创建人姓名 */
  creatorName?: string
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
  /** 最近跟进时间区间 [起, 止] */
  recentFollowDateRange?: [string, string]
}

/**
 * 线索列表筛选初始值：页面初始化、重置、切换有效性 Tab 共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createClueFilterForm(): ClueFilterForm {
  return {
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    sourceType: undefined,
    convertState: undefined,
    regionPath: [],
    ownerIds: [],
    creatorName: undefined,
    dateRange: undefined,
    recentFollowDateRange: undefined
  }
}

/**
 * 按筛选表单组装线索列表查询参数（不含分页），列表查询与导出共用
 * @param form 当前筛选表单
 * @param validStatus 有效性（有效=1/作废=2），由列表页当前 Tab 决定
 * @returns 线索列表查询参数
 */
export function buildClueListQuery(form: ClueFilterForm, validStatus?: number): ClueListParams {
  return {
    code: form.code || undefined,
    customerUnitName: form.customerUnitName || undefined,
    contactName: form.contactName || undefined,
    contactPhone: form.contactPhone || undefined,
    contactAddress: form.contactAddress || undefined,
    sourceType: form.sourceType,
    convertState: form.convertState,
    // ElCascader 清空后为 undefined，须用可选链判断
    regionPath: form.regionPath?.length ? form.regionPath : undefined,
    validStatus,
    ownerIds: form.ownerIds.length ? form.ownerIds : undefined,
    creatorName: form.creatorName || undefined,
    startTime: form.dateRange?.[0],
    endTime: form.dateRange?.[1],
    recentFollowStartTime: form.recentFollowDateRange?.[0],
    recentFollowEndTime: form.recentFollowDateRange?.[1]
  }
}
