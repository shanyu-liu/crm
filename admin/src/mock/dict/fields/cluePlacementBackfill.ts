/**
 * 一码一名拆分 · 补定义（clue）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const clueListListColumn = loc('clue', 'clue_list', 'list_column')
const cluePendingListColumn = loc('clue', 'clue_pending', 'list_column')
const clueSeaListColumn = loc('clue', 'clue_sea', 'list_column')
const clueCrawlerAuditListColumn = loc('clue', 'clue_crawler_audit', 'list_column')
const clueListClueDetail = loc('clue', 'clue_list', 'clue_detail')

export const cluePlacementBackfillFields = [
  bf(84520, clueListListColumn, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84521, clueListListColumn, 'customerUnitName', '所属客户', 'text'),
  bf(84522, clueListListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84523, clueListListColumn, 'convertStatus', '转化状态', 'select'),
  bf(84524, clueListListColumn, 'customerUnitCode', '客户单位编号', 'text'),
  bf(84525, clueListListColumn, 'regionPath', '区域', 'address'),
  bf(84526, clueListListColumn, 'detail', '线索详情', 'textarea'),
  bf(84527, clueListListColumn, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84528, clueListListColumn, 'sourceRef', '关联合同/项目', 'text'),
  bf(84529, clueListListColumn, 'validStatus', '有效性', 'select'),
  bf(84530, clueListListColumn, 'convertedOpportunity', '关联商机', 'text'),
  bf(84531, clueListListColumn, 'clueOwnerName', '负责人', 'text', { dataKey: 'ownerName' }),
  bf(84532, clueListListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84533, clueListListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84534, clueListListColumn, 'creatorName', '创建人', 'text'),
  bf(84535, clueListListColumn, 'creatorCode', '创建人工号', 'text'),
  bf(84536, clueListListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84537, clueListListColumn, 'contactName', '联系人姓名', 'text'),
  bf(84538, clueListListColumn, 'contactPhone', '联系人电话', 'text'),
  bf(84539, clueListListColumn, 'contactAddress', '联系人地址', 'text'),
  bf(84540, clueListListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84541, cluePendingListColumn, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84542, cluePendingListColumn, 'customerUnitName', '所属客户', 'text'),
  bf(84543, cluePendingListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84544, cluePendingListColumn, 'customerUnitCode', '客户单位编号', 'text'),
  bf(84545, cluePendingListColumn, 'regionPath', '区域', 'address'),
  bf(84546, cluePendingListColumn, 'detail', '线索详情', 'textarea'),
  bf(84547, cluePendingListColumn, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84548, cluePendingListColumn, 'sourceRef', '关联合同/项目', 'text'),
  bf(84549, cluePendingListColumn, 'validStatus', '有效性', 'select'),
  bf(84550, cluePendingListColumn, 'clueOwnerName', '负责人', 'text', { dataKey: 'ownerName' }),
  bf(84551, cluePendingListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84552, cluePendingListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84553, cluePendingListColumn, 'creatorName', '创建人', 'text'),
  bf(84554, cluePendingListColumn, 'creatorCode', '创建人工号', 'text'),
  bf(84555, cluePendingListColumn, 'assignStatus', '分配状态', 'select'),
  bf(84556, cluePendingListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84557, cluePendingListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84558, cluePendingListColumn, 'convertStatus', '转化状态', 'select'),
  bf(84559, cluePendingListColumn, 'contactName', '联系人姓名', 'text'),
  bf(84560, cluePendingListColumn, 'contactPhone', '联系人电话', 'text'),
  bf(84561, cluePendingListColumn, 'contactAddress', '联系人地址', 'text'),
  bf(84562, clueSeaListColumn, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84563, clueSeaListColumn, 'customerUnitName', '所属客户', 'text'),
  bf(84564, clueSeaListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84565, clueSeaListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84566, clueSeaListColumn, 'regionPath', '区域', 'address'),
  bf(84567, clueSeaListColumn, 'detail', '线索详情', 'textarea'),
  bf(84568, clueSeaListColumn, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84569, clueSeaListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84570, clueSeaListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84571, clueSeaListColumn, 'contactName', '联系人姓名', 'text'),
  bf(84572, clueSeaListColumn, 'contactPhone', '联系人电话', 'text'),
  bf(84573, clueSeaListColumn, 'contactAddress', '联系人地址', 'text'),
  bf(84574, clueCrawlerAuditListColumn, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84575, clueCrawlerAuditListColumn, 'customerUnitName', '所属客户', 'text'),
  bf(84576, clueCrawlerAuditListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84577, clueCrawlerAuditListColumn, 'clueOwnerName', '负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84578, clueCrawlerAuditListColumn, 'ownerDeptName', '负责人所属部门', 'text'),
  bf(84579, clueCrawlerAuditListColumn, 'regionPath', '区域', 'address'),
  bf(84580, clueCrawlerAuditListColumn, 'detail', '线索详情', 'textarea'),
  bf(84581, clueCrawlerAuditListColumn, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84582, clueCrawlerAuditListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84583, clueCrawlerAuditListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84584, clueCrawlerAuditListColumn, 'auditStatus', '审核状态', 'text'),
  bf(84585, clueCrawlerAuditListColumn, 'contactName', '联系人姓名', 'text'),
  bf(84586, clueCrawlerAuditListColumn, 'contactPhone', '联系人电话', 'text'),
  bf(84587, clueCrawlerAuditListColumn, 'contactAddress', '联系人地址', 'text'),
  bf(84588, clueListClueDetail, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84589, clueListClueDetail, 'customerId', '所属客户', 'select', {
    searchable: 1,
    placeholder: '请选择所属客户'
  }),
  bf(84590, clueListClueDetail, 'customerGrade', '客户等级', 'select'),
  bf(84591, clueListClueDetail, 'regionPath', '区域', 'address', { placeholder: '请选择省 / 市' }),
  bf(84592, clueListClueDetail, 'contactName', '联系人姓名', 'text', {
    placeholder: '请输入联系人姓名',
    validation: { maxLength: 100 }
  }),
  bf(84593, clueListClueDetail, 'contactPhone', '联系人电话', 'text', {
    placeholder: '请输入联系人电话',
    validation: { maxLength: 50 }
  }),
  bf(84594, clueListClueDetail, 'contactAddress', '联系人地址', 'text', {
    placeholder: '请输入联系人地址',
    validation: { maxLength: 200 }
  }),
  bf(84595, clueListClueDetail, 'detail', '线索详情', 'textarea', {
    placeholder: '请输入线索详情',
    validation: { maxLength: 1000 }
  }),
  bf(84596, clueListClueDetail, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84597, clueListClueDetail, 'clueOwnerName', '负责人', 'text', { dataKey: 'ownerName' }),
  bf(84598, clueListClueDetail, 'ownerCode', '负责人工号', 'input'),
  bf(84599, clueListClueDetail, 'creatorName', '创建人', 'text'),
  bf(84600, clueListClueDetail, 'recentFollowTime', '最近跟进时间', 'date'),
  bf(84601, clueListClueDetail, 'convertStatus', '转化状态', 'select')
]
