/**
 * 招投标立项分配 / 待立项页共享的 Excel 导出列定义
 * 两页数据同源（Opportunity + 立项分配历史），列定义统一在此维护，避免双处同步易漏改
 */
import {
  stageTagMap,
  sourceMap,
  leadLevelTagMap,
  mapMultiLabels,
  formatRegionsText,
  invalidReasonMap,
  assignStatusMap,
  BUSINESS_TYPE_OPTIONS,
  type Opportunity
} from '@/api/opportunity'

/**
 * 导出主表列：Opportunity 字段（枚举/多选转中文）
 * 与列表列口径严格一致——不含商机负责人 ownerName（已与投标负责人合并为单列）
 */
export const assignExportColumns = [
  { prop: 'code', label: '商机编号' },
  { prop: 'name', label: '商机名称' },
  { prop: 'customerName', label: '客户单位' },
  { prop: 'contactName', label: '联系人姓名' },
  { prop: 'contactPhone', label: '联系人电话' },
  { prop: 'contactAddress', label: '联系地址' },
  { prop: 'businessRegion', label: '业务区域' },
  { prop: 'industryLine', label: '所属行业线' },
  {
    prop: 'stage',
    label: '商机状态',
    formatter: (v: unknown) => stageTagMap[v as number]?.label || '-'
  },
  {
    prop: 'source',
    label: '商机来源',
    formatter: (v: unknown) => sourceMap[v as number] || '-'
  },
  {
    prop: 'leadLevel',
    label: '线索等级',
    formatter: (v: unknown) => leadLevelTagMap[v as string]?.label || '-'
  },
  {
    prop: 'businessTypes',
    label: '项目类型',
    formatter: (_v: unknown, row: Record<string, unknown>) =>
      mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[]) || '-'
  },
  { prop: 'budget', label: '商机金额(万元)' },
  { prop: 'leadObtainDate', label: '线索获取日期' },
  {
    prop: 'businessRegions',
    label: '项目服务/施工地点',
    formatter: (_v: unknown, row: Record<string, unknown>) =>
      formatRegionsText(row as Partial<Opportunity>)
  },
  { prop: 'relatedTenderUrl', label: '关联招标公示' },
  // 注：不导出商机负责人 ownerName——与「投标负责人」biddingAssigneeName 语义重复，
  // 已按列表口径合并为单列，导出与列表保持严格一致
  { prop: 'deptName', label: '分配部门' },
  { prop: 'creatorName', label: '创建人' },
  {
    prop: 'assignStatus',
    label: '分配状态',
    formatter: (v: unknown) => assignStatusMap[v as number]?.label || '-'
  },
  { prop: 'biddingAssigneeName', label: '投标负责人' },
  {
    prop: 'biddingAssignStatus',
    label: '立项分配状态',
    formatter: (v: unknown) => (v as string) || '待分配'
  },
  { prop: 'biddingName', label: '立项名称' },
  {
    prop: 'invalidReason',
    label: '无效原因',
    formatter: (v: unknown) => (v == null ? '' : invalidReasonMap[v as number] || '-')
  },
  { prop: 'invalidReasonDesc', label: '无效原因说明' },
  { prop: 'crawlerPlatform', label: '爬取平台' },
  { prop: 'crawlerKeywords', label: '爬取关键词' },
  { prop: 'nextFollowTime', label: '下次跟进' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/** 立项分配历史明细的主记录关联列：商机编号 + 商机名称 */
export const assignParentColumns = [
  { prop: 'code', label: '商机编号' },
  { prop: 'name', label: '商机名称' }
]
