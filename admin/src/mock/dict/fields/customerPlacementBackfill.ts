/**
 * 一码一名拆分 · 补定义（customer）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const customerDetailRelOpportunity = loc('customer', 'customer_detail', 'rel_opportunity')
const customerDetailRelClue = loc('customer', 'customer_detail', 'rel_clue')
const customerDetailRelContract = loc('customer', 'customer_detail', 'rel_contract')
const customerDetailRelBidding = loc('customer', 'customer_detail', 'rel_bidding')
const customerDetailRelHierarchy = loc('customer', 'customer_detail', 'rel_hierarchy')
const customerDetailRelVisit = loc('customer', 'customer_detail', 'rel_visit')
const customerDetailRelKeyperson = loc('customer', 'customer_detail', 'rel_keyperson')
const customerListListColumn = loc('customer', 'customer_list', 'list_column')
const visitRecordListColumn = loc('customer', 'visit_record', 'list_column')
const customerDetailDeliveryProjectColumn = loc(
  'customer',
  'customer_detail',
  'delivery_project_column'
)
const visitRecordTodoColumn = loc('customer', 'visit_record', 'todo_column')
const customerDetailVisitTodoColumn = loc('customer', 'customer_detail', 'visit_todo_column')
const customerDetailDemandInfo = loc('customer', 'customer_detail', 'demand_info')

export const customerPlacementBackfillFields = [
  bf(84228, customerDetailRelOpportunity, 'opportunityCode', '商机编号', 'input', {
    dataKey: 'code'
  }),
  bf(84229, customerDetailRelOpportunity, 'opportunityName', '商机名称', 'text', {
    dataKey: 'name'
  }),
  bf(84230, customerDetailRelOpportunity, 'opportunityRegion', '区域', 'address', {
    dataKey: 'region'
  }),
  bf(84231, customerDetailRelOpportunity, 'opportunitySource', '商机来源', 'select', {
    dataKey: 'source'
  }),
  bf(84232, customerDetailRelOpportunity, 'createTime', '创建时间', 'datetime'),
  bf(84233, customerDetailRelOpportunity, 'stage', '商机状态', 'select'),
  bf(84234, customerDetailRelClue, 'clueCode', '线索编号', 'input', { dataKey: 'code' }),
  bf(84235, customerDetailRelClue, 'clueName', '线索名称', 'text', { dataKey: 'name' }),
  bf(84236, customerDetailRelClue, 'clueRegion', '区域', 'address', { dataKey: 'region' }),
  bf(84237, customerDetailRelClue, 'clueSource', '线索来源', 'select', { dataKey: 'source' }),
  bf(84238, customerDetailRelClue, 'createTime', '创建时间', 'datetime'),
  bf(84239, customerDetailRelClue, 'assignStatus', '分配状态', 'select'),
  bf(84240, customerDetailRelContract, 'contractCode', '合同编号', 'input', { dataKey: 'code' }),
  bf(84241, customerDetailRelContract, 'contractName', '合同名称', 'text', { dataKey: 'name' }),
  bf(84242, customerDetailRelContract, 'contractAmount', '合同总金额(元)', 'amount', {
    dataKey: 'amount'
  }),
  bf(84243, customerDetailRelContract, 'contractStatus', '合同状态', 'select', {
    dataKey: 'status'
  }),
  bf(84995, customerDetailRelContract, 'archiveStatus', '归档状态', 'text'),
  bf(84244, customerDetailRelBidding, 'biddingCode', '项目编号', 'input', { dataKey: 'code' }),
  bf(84245, customerDetailRelBidding, 'biddingProjectName', '项目名称', 'text', {
    dataKey: 'name'
  }),
  // 项目状态 = 立项审批状态（作废时显示「项目作废」），选项取 bidding_init_approval_status
  bf(84246, customerDetailRelBidding, 'biddingStatus', '项目状态', 'select', {
    dataKey: 'approvalStatus'
  }),
  bf(84247, customerDetailRelBidding, 'biddingOwnerName', '投标负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84248, customerDetailRelBidding, 'bidDeadline', '投标截止时间', 'datetime'),
  bf(84249, customerDetailRelBidding, 'bidResult', '投标结果', 'text'),
  bf(84250, customerDetailRelBidding, 'createTime', '创建时间', 'datetime'),
  bf(84251, customerDetailRelHierarchy, 'relation', '关系', 'text'),
  bf(84252, customerDetailRelHierarchy, 'customerCode', '客户编号', 'input', { dataKey: 'code' }),
  bf(84253, customerDetailRelHierarchy, 'customerName', '客户名称', 'text', { dataKey: 'name' }),
  bf(84254, customerDetailRelHierarchy, 'industryLine', '行业线', 'select'),
  bf(84255, customerDetailRelHierarchy, 'customerStatus', '客户状态', 'select'),
  bf(84256, customerDetailRelVisit, 'visitCode', '拜访编号', 'input', { dataKey: 'code' }),
  bf(84257, customerDetailRelVisit, 'visitDate', '拜访日期', 'date'),
  bf(84258, customerDetailRelVisit, 'applicant', '申请人', 'select'),
  bf(84259, customerDetailRelVisit, 'visibility', '可见范围', 'text'),
  bf(84260, customerDetailRelVisit, 'keyContact', '客户关键人', 'text'),
  bf(84261, customerDetailRelVisit, 'visitMethod', '拜访方式', 'select'),
  bf(84262, customerDetailRelVisit, 'communication', '沟通内容', 'textarea'),
  bf(84263, customerDetailRelKeyperson, 'deliveryProjectCount', '交付项目数', 'number'),
  bf(84264, customerDetailRelKeyperson, 'createTime', '创建时间', 'datetime'),
  bf(84265, customerDetailRelKeyperson, 'updateTime', '更新时间', 'datetime'),
  bf(84266, customerListListColumn, 'customerCode', '客户编号', 'input', { dataKey: 'code' }),
  bf(84267, customerListListColumn, 'customerName', '客户名称', 'text', { dataKey: 'name' }),
  bf(84268, customerListListColumn, 'customerStatus', '客户状态', 'select'),
  bf(84269, customerListListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84270, customerListListColumn, 'approvalStatus', '审批状态', 'text'),
  bf(84271, customerListListColumn, 'taxNumber', '客户税号', 'text'),
  bf(84272, customerListListColumn, 'category', '所属类别', 'select'),
  bf(84273, customerListListColumn, 'industryLine', '行业线', 'select'),
  bf(84274, customerListListColumn, 'customerType', '客户类型', 'select'),
  bf(84275, customerListListColumn, 'customerSource', '客户来源', 'select', { dataKey: 'source' }),
  bf(84276, customerListListColumn, 'departmentName', '部门名称', 'text'),
  bf(84277, customerListListColumn, 'departmentCode', '部门代码', 'text'),
  bf(84278, customerListListColumn, 'parentName', '上级客户', 'text'),
  bf(84279, customerListListColumn, 'parentCode', '上级客户编号', 'text'),
  bf(84280, customerListListColumn, 'customerOwnerName', '客户经理', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84281, customerListListColumn, 'assigneesText', '协同归属', 'text'),
  bf(84282, customerListListColumn, 'deliveryOwnerNames', '交付负责人', 'text'),
  bf(84284, customerListListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84285, customerListListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84286, visitRecordListColumn, 'visitCode', '拜访编号', 'input', { dataKey: 'code' }),
  bf(84287, visitRecordListColumn, 'visitDate', '拜访日期', 'date'),
  bf(84288, visitRecordListColumn, 'applicant', '申请人', 'select'),
  bf(84289, visitRecordListColumn, 'applicantDept', '申请部门', 'text'),
  bf(84290, visitRecordListColumn, 'visibility', '可见范围', 'text'),
  bf(84291, visitRecordListColumn, 'customerName', '客户名称', 'text'),
  bf(84292, visitRecordListColumn, 'customerCode', '客户编号', 'text'),
  bf(84293, visitRecordListColumn, 'parentCustomer', '上级客户', 'text'),
  bf(84294, visitRecordListColumn, 'subCustomers', '下级客户', 'text'),
  bf(84295, visitRecordListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84296, visitRecordListColumn, 'keyContact', '客户关键人', 'text'),
  bf(84297, visitRecordListColumn, 'contactDept', '所在部门', 'text'),
  bf(84298, visitRecordListColumn, 'jobLevel', '职务层级', 'select'),
  bf(84299, visitRecordListColumn, 'visitMethod', '拜访方式', 'select'),
  bf(84300, visitRecordListColumn, 'communication', '沟通内容', 'textarea'),
  bf(84301, visitRecordListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84302, visitRecordListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84303, visitRecordListColumn, 'attachments', '附件', 'file'),
  bf(84304, visitRecordListColumn, 'todoList', 'TO DO清单', 'text'),
  bf(84305, visitRecordListColumn, 'overdue', '超时状态', 'text'),
  bf(84306, customerDetailDeliveryProjectColumn, 'deliveryProjectName', '项目名称', 'text', {
    dataKey: 'name'
  }),
  bf(84307, customerDetailDeliveryProjectColumn, 'contractName', '合同名称', 'text'),
  bf(84308, customerDetailDeliveryProjectColumn, 'contractCode', '合同编号', 'text'),
  bf(84309, customerDetailDeliveryProjectColumn, 'deliveryCategory', '交付类别', 'select'),
  bf(84310, customerDetailDeliveryProjectColumn, 'managerName', '甲方负责人', 'text'),
  bf(84311, customerDetailDeliveryProjectColumn, 'deliveryProjectStatus', '项目状态', 'select', {
    dataKey: 'status'
  }),
  bf(84312, customerDetailDeliveryProjectColumn, 'dateRange', '开始-结束日期', 'date'),
  bf(84313, visitRecordTodoColumn, 'rowIndex', '序号', 'text'),
  bf(84314, visitRecordTodoColumn, 'visitTodoContent', 'TO DO清单', 'text', { dataKey: 'content' }),
  bf(84315, visitRecordTodoColumn, 'assignee', '负责人', 'text'),
  bf(84316, visitRecordTodoColumn, 'dueDate', '截止时间', 'text'),
  bf(84317, visitRecordTodoColumn, 'visitTodoStatus', '状态', 'select', { dataKey: 'status' }),
  bf(84318, visitRecordTodoColumn, 'feedback', '反馈结果', 'textarea'),
  bf(84319, visitRecordTodoColumn, 'createTime', '创建时间', 'datetime'),
  bf(84320, visitRecordTodoColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84321, customerDetailVisitTodoColumn, 'rowIndex', '序号', 'text'),
  bf(84322, customerDetailVisitTodoColumn, 'visitTodoContent', 'TO DO清单', 'text', {
    dataKey: 'content'
  }),
  bf(84323, customerDetailVisitTodoColumn, 'assignee', '负责人', 'text'),
  bf(84324, customerDetailVisitTodoColumn, 'dueDate', '截止时间', 'text'),
  bf(84325, customerDetailVisitTodoColumn, 'visitTodoStatus', '状态', 'select', {
    dataKey: 'status'
  }),
  bf(84326, customerDetailVisitTodoColumn, 'feedback', '反馈结果', 'textarea'),
  bf(84327, customerDetailDemandInfo, 'attachments', '附件', 'file')
]
