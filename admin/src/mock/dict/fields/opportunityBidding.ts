// @ts-nocheck
import { loc } from '../placementCatalog'

/**

 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。

 * 类型口径以 api/opportunity.ts 的 Opportunity 声明为准（两页数据均派生自商机主表）。
 */
export const opportunityBiddingFields = [
  {
    id: 1790,
    dictCode: 'convertStatus',
    dictName: '转化状态',
    ...loc('opportunity', 'opportunity_list', 'list_column'),
    fieldType: 'select',
    status: 1,
    createTime: '2026-11-09 09:00:00',
    updateTime: '2026-11-09 09:00:00'
  },
  {
    id: 2245,
    dictCode: 'recentFollowTime',
    dictName: '最近跟进时间',
    ...loc('opportunity', 'opportunity_list', 'list_column'),
    fieldType: 'date',
    status: 1,
    remark: '跟进记录中最新一条记录的跟进时间',
    createTime: '2026-11-09 09:00:00',
    updateTime: '2026-11-09 09:00:00'
  },
  // ===== 招投标管理 / 立项分配 / 立项分配信息 =====
  {
    id: 1123,
    dictCode: 'opportunityName',
    dataKey: 'name',
    dictName: '商机名称',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1124,
    dictCode: 'assignCustomerName',
    dataKey: 'customerName',
    dictName: '所属客户',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1125,
    dictCode: 'contactName',
    dictName: '联系人姓名',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1126,
    dictCode: 'contactPhone',
    dictName: '联系人电话',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'phone',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1127,
    dictCode: 'biddingAssignContactAddress',
    // 记录属性名沿用旧名，编码带位置前缀以与商机、线索的地址字段区分
    dataKey: 'contactAddress',
    dictName: '联系地址',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1128,
    dictCode: 'businessRegion',
    dictName: '业务区域',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1129,
    dictCode: 'industryLine',
    dictName: '行业线',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1130,
    dictCode: 'stage',
    enumCode: 'opportunity_stage',
    dictName: '商机状态',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1131,
    dictCode: 'opportunitySource',
    dataKey: 'source',
    dictName: '商机来源',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1132,
    dictCode: 'leadLevel',
    dictName: '商机等级',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1133,
    dictCode: 'businessTypes',
    dictName: '项目类型',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'multiSelect',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1134,
    dictCode: 'biddingAssignBudget',
    // 记录属性名沿用旧名，编码带实体前缀以与商机金额、项目预算区分
    dataKey: 'budget',
    dictName: '商机金额(万元)',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    // 列表列位置的同名定义：数据键只认本位置自己的定义，列表列必须自带 dataKey
    id: 83008,
    dictCode: 'biddingAssignBudget',
    dataKey: 'budget',
    dictName: '商机金额(万元)',
    ...loc('bidding', 'bidding_assign', 'list_column'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 1135,
    dictCode: 'leadObtainDate',
    dictName: '商机获取日期',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'date',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1136,
    dictCode: 'biddingName',
    dictName: '立项名称',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1137,
    dictCode: 'businessRegions',
    dictName: '项目服务/施工地点',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    remark: '由 formatRegionsText() 从支撑型/紧密型字段派生的复合文本，无同名数据键',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1138,
    dictCode: 'relatedTenderUrl',
    dictName: '招投标项目',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1139,
    dictCode: 'deptName',
    dictName: '分配部门',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1140,
    dictCode: 'creatorName',
    dictName: '创建人',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 分配状态：数字枚举 1待分配 2已分配（ASSIGN_STATUS_OPTIONS，非字典项，页面注入选项）
  {
    id: 1141,
    dictCode: 'assignStatus',
    dictName: '分配状态',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1142,
    dictCode: 'biddingAssigneeName',
    dictName: '投标负责人',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 立项分配状态：字符串枚举「待分配 / 已分配 / 已立项」，由服务端流转写入
  {
    id: 1143,
    dictCode: 'biddingAssignStatus',
    dictName: '立项分配状态',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 商机侧作废原因是自由填写文本（区别于合同侧的数字枚举 select）
  {
    id: 1144,
    dictCode: 'voidReason',
    dictName: '作废原因',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'textarea',
    validation: { maxLength: 500 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1145,
    dictCode: 'crawlerPlatform',
    dictName: '爬取平台',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1146,
    dictCode: 'crawlerKeywords',
    dictName: '爬取关键词',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1147,
    dictCode: 'nextFollowTime',
    dictName: '下次跟进',
    ...loc('bidding', 'bidding_assign', 'assign_basic'),
    fieldType: 'date',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
