// 线索分配页筛选：表单类型、初始值（初始化/重置共用）与查询参数组装（列表/导出共用）
import type { CluePendingParams } from '@/api/clue'

/** 线索分配页筛选表单（不设有效性筛选：分配列表服务端固定排除作废线索） */
export interface CluePendingFilterForm {
  code: string
  customerUnitName: string
  contactName: string
  contactPhone: string
  contactAddress: string
  sourceType: number | undefined
  /** 所在区域省市路径（[省] 或 [省, 市]）；ElCascader 清空后为 undefined */
  regionPath: string[] | undefined
  /** 负责人多选，空数组表示不限 */
  ownerIds: number[]
  /** 创建人名称（含「系统爬虫」「系统」等非人员账户） */
  creatorName: string | undefined
  /** 分配状态：1待分配 2已分配（不选则全量） */
  assignStatus: number | undefined
  /** 创建时间范围 [起, 止]，daterange 组件绑定 */
  createTimeRange: [string, string] | undefined
}

/**
 * 线索分配页筛选初始值：页面初始化与重置共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createCluePendingFilterForm(): CluePendingFilterForm {
  return {
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    sourceType: undefined,
    regionPath: [],
    ownerIds: [],
    creatorName: undefined,
    assignStatus: undefined,
    createTimeRange: undefined
  }
}

/**
 * 按筛选表单组装线索分配列表查询参数（不含分页），列表查询与导出共用
 * @param form 当前筛选表单
 * @returns 线索分配列表查询参数
 */
export function buildCluePendingQuery(form: CluePendingFilterForm): CluePendingParams {
  return {
    code: form.code || undefined,
    customerUnitName: form.customerUnitName || undefined,
    contactName: form.contactName || undefined,
    contactPhone: form.contactPhone || undefined,
    contactAddress: form.contactAddress || undefined,
    sourceType: form.sourceType,
    // ElCascader 清空后为 undefined，须用可选链判断
    regionPath: form.regionPath?.length ? form.regionPath : undefined,
    ownerIds: form.ownerIds.length ? form.ownerIds : undefined,
    creatorName: form.creatorName,
    assignStatus: form.assignStatus,
    startTime: form.createTimeRange?.[0],
    endTime: form.createTimeRange?.[1]
  }
}
