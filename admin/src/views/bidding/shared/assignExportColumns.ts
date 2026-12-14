/**
 * 招投标立项分配 / 待立项页共享的 Excel 导出配置
 * 两页列表复用同一编排位置（bidding_assign/list_column），主表导出列由列表列派生，
 * 此处只维护对齐列表 #col 插槽显示口径的 formatter 与明细 Sheet 的关联列
 */
import type { ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import {
  formatRegionsText,
  sourceMap,
  mapMultiLabels,
  BUSINESS_TYPE_OPTIONS,
  type Opportunity
} from '@/api/opportunity'

/**
 * 导出格式化器：对齐两页列表 #col 插槽的显示口径（tag 列文案由页面 listTagMaps 自动转换）
 * @param defaultAssignStatus 立项分配状态空值兜底文案（立项分配页「待分配」/ 待立项页「已分配」，与各页插槽一致）
 */
export function buildAssignExportFormatters(defaultAssignStatus: string): ExportFormatterMap {
  return {
    // #col:biddingAssignStatus：空值显示页面兜底状态
    biddingAssignStatus: (v) => (v as string) || defaultAssignStatus,
    // #col:biddingName：已立项（有 biddingId）显示项目名、名称缺失显示「查看项目」，未立项显示 -
    biddingName: (v, row) => (row.biddingId != null ? (v as string) || '查看项目' : '-'),
    // 项目服务/施工地点：展示层派生列，无同名属性，与商机列表导出同口径从两组地点拼文案
    businessRegions: (_v, row) => formatRegionsText(row as Partial<Opportunity>),
    // 候选列「商机来源」（数据键 source）：码值转中文名
    source: (v) => sourceMap[v as number] || '-',
    // 候选列「项目类型」：多值枚举转中文名
    businessTypes: (v) => mapMultiLabels(BUSINESS_TYPE_OPTIONS, v as number[]),
    // 候选列「招投标项目」：导出关联招投标项目名称，不导出招标公示链接
    relatedTenderUrl: (_v, row) =>
      row.biddingId != null ? (row.biddingName as string) || '查看项目' : '-'
  }
}

/** 立项分配历史明细的主记录关联列：商机编号 + 商机名称 */
export const assignParentColumns = [
  { prop: 'code', label: '商机编号' },
  { prop: 'name', label: '商机名称' }
]
