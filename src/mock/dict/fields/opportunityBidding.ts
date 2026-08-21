// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 商机/招投标衍生模块字段定义：认领冲突/立项分配两实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：认领冲突 1010-1014，立项分配 1040-1065。
 */
export const opportunityBiddingFields = [
  // ===== 商机管理 / 认领冲突处理 / 冲突记录信息 =====
  { id: 1010, dictCode: 'primaryOpportunityName', dictName: '主商机', ...loc('opportunity', 'opportunity_conflict', 'conflict_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1011, dictCode: 'opportunities', dictName: '涉及商机', ...loc('opportunity', 'opportunity_conflict', 'conflict_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1012, dictCode: 'claimants', dictName: '涉及负责人', ...loc('opportunity', 'opportunity_conflict', 'conflict_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1013, dictCode: 'conflictTime', dictName: '冲突时间', ...loc('opportunity', 'opportunity_conflict', 'conflict_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1014, dictCode: 'status', dictName: '状态', ...loc('opportunity', 'opportunity_conflict', 'conflict_basic'), fieldType: 'select', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // ===== 招投标管理 / 立项分配 / 立项分配信息 =====
  { id: 1040, dictCode: 'name', dictName: '商机名称', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1041, dictCode: 'customerName', dictName: '客户单位', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1042, dictCode: 'contactName', dictName: '联系人姓名', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1043, dictCode: 'contactPhone', dictName: '联系人电话', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'phone', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1044, dictCode: 'contactAddress', dictName: '联系地址', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1045, dictCode: 'businessRegion', dictName: '业务区域', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1046, dictCode: 'industryLine', dictName: '所属行业线', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1047, dictCode: 'stage', dictName: '商机状态', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'select', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1048, dictCode: 'source', dictName: '商机来源', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'select', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1049, dictCode: 'leadLevel', dictName: '线索等级', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'select', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1050, dictCode: 'businessTypes', dictName: '项目类型', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'multiSelect', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1051, dictCode: 'budget', dictName: '商机金额(万元)', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'number', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1052, dictCode: 'leadObtainDate', dictName: '线索获取日期', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1053, dictCode: 'biddingName', dictName: '立项名称', ...loc('bidding', 'bidding_assign', 'assign_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // PART_ASSIGN2
]
