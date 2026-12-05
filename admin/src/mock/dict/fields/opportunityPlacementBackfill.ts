/**
 * 一码一名拆分 · 补定义（opportunity）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const opportunityListListColumn = loc('opportunity', 'opportunity_list', 'list_column')
const opportunityPendingListColumn = loc('opportunity', 'opportunity_pending', 'list_column')
const opportunitySeaListColumn = loc('opportunity', 'opportunity_sea', 'list_column')

export const opportunityPlacementBackfillFields = [
  bf(84400, opportunityListListColumn, 'opportunityCode', '商机编号', 'input', { dataKey: 'code' }),
  bf(84401, opportunityListListColumn, 'opportunityName', '商机名称', 'text', { dataKey: 'name' }),
  bf(84402, opportunityListListColumn, 'customerName', '客户名称', 'text'),
  bf(84403, opportunityListListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84404, opportunityListListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84405, opportunityListListColumn, 'customerCode', '客户编号', 'text'),
  bf(84406, opportunityListListColumn, 'stage', '商机状态', 'select'),
  bf(84407, opportunityListListColumn, 'opportunitySource', '商机来源', 'select', {
    dataKey: 'source'
  }),
  bf(84408, opportunityListListColumn, 'leadLevel', '商机等级', 'select'),
  bf(84409, opportunityListListColumn, 'businessTypes', '项目类型', 'multiSelect'),
  bf(84410, opportunityListListColumn, 'opportunityOwnerName', '负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84411, opportunityListListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84412, opportunityListListColumn, 'creatorName', '创建人', 'text'),
  bf(84413, opportunityListListColumn, 'creatorCode', '创建人工号', 'text'),
  bf(84414, opportunityListListColumn, 'nextFollowTime', '下次跟进', 'date'),
  bf(84415, opportunityListListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84416, opportunityListListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84417, opportunityListListColumn, 'voidReason', '作废原因', 'select'),
  bf(84418, opportunityPendingListColumn, 'opportunityCode', '商机编号', 'input', {
    dataKey: 'code'
  }),
  bf(84419, opportunityPendingListColumn, 'opportunityName', '商机名称', 'text', {
    dataKey: 'name'
  }),
  bf(84420, opportunityPendingListColumn, 'customerName', '客户名称', 'text'),
  bf(84421, opportunityPendingListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84422, opportunityPendingListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84423, opportunityPendingListColumn, 'customerCode', '客户编号', 'text'),
  bf(84424, opportunityPendingListColumn, 'stage', '商机状态', 'select'),
  bf(84425, opportunityPendingListColumn, 'opportunitySource', '商机来源', 'select', {
    dataKey: 'source'
  }),
  bf(84426, opportunityPendingListColumn, 'leadLevel', '商机等级', 'select'),
  bf(84427, opportunityPendingListColumn, 'businessTypes', '项目类型', 'multiSelect'),
  bf(84428, opportunityPendingListColumn, 'creatorName', '创建人', 'text'),
  bf(84429, opportunityPendingListColumn, 'creatorCode', '创建人工号', 'text'),
  bf(84430, opportunityPendingListColumn, 'opportunityOwnerName', '负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84431, opportunityPendingListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84432, opportunityPendingListColumn, 'nextFollowTime', '下次跟进', 'date'),
  bf(84433, opportunityPendingListColumn, 'assignStatus', '分配状态', 'select'),
  bf(84434, opportunityPendingListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84435, opportunityPendingListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84436, opportunitySeaListColumn, 'opportunityCode', '商机编号', 'input', { dataKey: 'code' }),
  bf(84437, opportunitySeaListColumn, 'opportunityName', '商机名称', 'text', { dataKey: 'name' }),
  bf(84438, opportunitySeaListColumn, 'customerName', '客户名称', 'text'),
  bf(84439, opportunitySeaListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84440, opportunitySeaListColumn, 'opportunityOwnerName', '负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84441, opportunitySeaListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84442, opportunitySeaListColumn, 'customerCode', '客户编号', 'text'),
  bf(84443, opportunitySeaListColumn, 'opportunitySource', '商机来源', 'select', {
    dataKey: 'source'
  }),
  bf(84444, opportunitySeaListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84445, opportunitySeaListColumn, 'updateTime', '更新时间', 'datetime')
]
