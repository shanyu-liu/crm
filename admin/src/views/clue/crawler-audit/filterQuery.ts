// 爬虫线索审核页筛选：表单类型、初始值（初始化/重置共用）与查询参数组装（列表/导出共用）
import type { ClueAuditListParams } from '@/api/clue'

/** 爬虫线索审核页筛选表单 */
export interface ClueCrawlerFilterForm {
  code: string
  customerUnitName: string
  contactName: string
  contactPhone: string
  contactAddress: string
  /** 命中关键词：选项为爬虫平台配置的采集关键词 */
  keywords: string
  /** 审核状态：不选则全量 */
  auditStatus: number | undefined
  /** 所在区域省市路径（[省] 或 [省, 市]）；ElCascader 清空后为 undefined */
  regionPath: string[] | undefined
  /** 抓取时间范围 [起, 止]，daterange 组件绑定；清空后为 null */
  dateRange: string[] | null
}

/**
 * 爬虫线索审核页筛选初始值：页面初始化与重置共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createClueCrawlerFilterForm(): ClueCrawlerFilterForm {
  return {
    code: '',
    customerUnitName: '',
    contactName: '',
    contactPhone: '',
    contactAddress: '',
    keywords: '',
    auditStatus: undefined,
    regionPath: [],
    dateRange: []
  }
}

/**
 * 按筛选表单组装爬虫线索审核列表查询参数（不含分页），列表查询与导出共用
 * @param form 当前筛选表单
 * @returns 爬虫线索审核列表查询参数
 */
export function buildClueCrawlerQuery(form: ClueCrawlerFilterForm): ClueAuditListParams {
  return {
    code: form.code || undefined,
    customerUnitName: form.customerUnitName || undefined,
    contactName: form.contactName || undefined,
    contactPhone: form.contactPhone || undefined,
    contactAddress: form.contactAddress || undefined,
    keywords: form.keywords || undefined,
    auditStatus: form.auditStatus,
    // ElCascader 清空后为 undefined，须用可选链判断
    regionPath: form.regionPath?.length ? form.regionPath : undefined,
    startTime: form.dateRange?.[0],
    endTime: form.dateRange?.[1]
  }
}
