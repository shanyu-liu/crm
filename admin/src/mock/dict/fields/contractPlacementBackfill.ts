/**
 * 一码一名拆分 · 补定义（contract）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const contractListListColumn = loc('contract', 'contract_list', 'list_column')
const contractArchiveListColumn = loc('contract', 'contract_archive', 'list_column')
const contractBlankDraftApprovalListColumn = loc(
  'contract',
  'contract_blank_draft_approval',
  'list_column'
)
const contractPanoramaRelatedContractColumn = loc(
  'contract',
  'contract_panorama',
  'related_contract_column'
)
const contractPanoramaDeliveryColumn = loc('contract', 'contract_panorama', 'delivery_column')
const contractDetailRenewalColumn = loc('contract', 'contract_detail', 'renewal_column')

export const contractPlacementBackfillFields = [
  bf(84446, contractListListColumn, 'contractCode', '合同编号', 'input', { dataKey: 'code' }),
  bf(84447, contractListListColumn, 'contractName', '合同名称', 'text', { dataKey: 'name' }),
  bf(84448, contractListListColumn, 'contractType', '合同类型', 'select'),
  bf(84449, contractListListColumn, 'contractStatus', '合同状态', 'select', { dataKey: 'status' }),
  bf(84450, contractListListColumn, 'archiveStatus', '归档状态', 'text'),
  bf(84451, contractListListColumn, 'renewFlag', '合同新续', 'select'),
  bf(84452, contractListListColumn, 'customerName', '客户名称', 'text'),
  bf(84453, contractListListColumn, 'customerCode', '客户编号', 'text'),
  bf(84454, contractListListColumn, 'signSubjectName', '我方合同主体', 'text'),
  bf(84455, contractListListColumn, 'signSubjectCode', '我方主体编号', 'text'),
  bf(84456, contractListListColumn, 'contractAmount', '合同总金额(元)', 'amount', {
    dataKey: 'amount'
  }),
  bf(84457, contractListListColumn, 'grossProfit', '合同预估毛利(元)', 'amount'),
  bf(84458, contractListListColumn, 'effectiveDate', '生效日期', 'text'),
  bf(84459, contractListListColumn, 'expiryDate', '到期日期', 'text'),
  bf(84460, contractListListColumn, 'renewMode', '续签方式', 'select'),
  bf(84461, contractListListColumn, 'deliveryCategory', '交付类别', 'select'),
  bf(84462, contractListListColumn, 'archiveOriginal', '是否原件归档', 'select'),
  bf(84463, contractListListColumn, 'archiveScan', '是否扫描件归档', 'select'),
  bf(84464, contractListListColumn, 'deliveryDeptNames', '交付部门', 'text'),
  bf(84465, contractListListColumn, 'marketUserName', '市场人员', 'text'),
  bf(84603, contractListListColumn, 'archivistName', '归档人', 'text'),
  bf(84466, contractListListColumn, 'contractHandlerName', '合同经办人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84467, contractListListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84468, contractListListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84469, contractListListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84470, contractArchiveListColumn, 'archiveContractCode', '合同编号', 'text', {
    dataKey: 'contractCode'
  }),
  bf(84471, contractArchiveListColumn, 'archiveType', '归档类型', 'text'),
  bf(84472, contractArchiveListColumn, 'archiveContractName', '合同名称', 'text', {
    dataKey: 'contractName'
  }),
  bf(84473, contractArchiveListColumn, 'archiveCustomerName', '所属客户', 'text', {
    dataKey: 'customerName'
  }),
  bf(84474, contractArchiveListColumn, 'customerCode', '客户编号', 'text'),
  bf(84475, contractArchiveListColumn, 'archivistName', '归档人', 'text'),
  bf(84476, contractArchiveListColumn, 'paperCount', '原件数量', 'number'),
  bf(84477, contractArchiveListColumn, 'archiveNo', '归档编号', 'text'),
  // 归档不走审批：原 84478 审批状态 / 84479 是否作废已移除
  bf(84613, contractArchiveListColumn, 'archiveTime', '归档时间', 'text'),
  bf(84480, contractBlankDraftApprovalListColumn, 'blankDraftCode', '申请编号', 'input', {
    dataKey: 'code'
  }),
  bf(84481, contractBlankDraftApprovalListColumn, 'applyContent', '申请内容', 'text'),
  bf(84482, contractBlankDraftApprovalListColumn, 'applyItem', '申请事项', 'text'),
  bf(
    84483,
    contractBlankDraftApprovalListColumn,
    'blankDraftApprovalStatus',
    '审批状态',
    'select',
    { dataKey: 'status' }
  ),
  bf(84484, contractBlankDraftApprovalListColumn, 'expectedSignDate', '合同预计签订时间', 'date'),
  bf(84485, contractBlankDraftApprovalListColumn, 'unsignedReason', '未签合同原因', 'textarea'),
  bf(84486, contractBlankDraftApprovalListColumn, 'businessContent', '业务内容', 'textarea'),
  bf(84487, contractBlankDraftApprovalListColumn, 'ourSignSubject', '我方签约主体', 'select'),
  bf(84488, contractBlankDraftApprovalListColumn, 'partnerSignSubject', '贵司签约主体', 'text'),
  bf(84489, contractBlankDraftApprovalListColumn, 'invoiceContent', '开票内容', 'select'),
  bf(84490, contractBlankDraftApprovalListColumn, 'invoiceTaxRate', '开票税率', 'multiSelect'),
  bf(84491, contractBlankDraftApprovalListColumn, 'taxMgmtFeeStandard', '税金及管理费标准', 'text'),
  bf(84492, contractBlankDraftApprovalListColumn, 'settleMode', '结算模式', 'select'),
  bf(84493, contractBlankDraftApprovalListColumn, 'needAdvance', '是否垫资', 'select'),
  bf(84494, contractBlankDraftApprovalListColumn, 'advanceRemark', '垫资备注', 'textarea'),
  bf(84495, contractBlankDraftApprovalListColumn, 'images', '图片', 'image'),
  bf(84496, contractBlankDraftApprovalListColumn, 'attachments', '附件', 'file'),
  bf(84497, contractBlankDraftApprovalListColumn, 'approver', '审批人', 'text'),
  bf(84498, contractBlankDraftApprovalListColumn, 'applicant', '申请人', 'select'),
  bf(84499, contractBlankDraftApprovalListColumn, 'applyTime', '申请时间', 'text'),
  bf(84500, contractPanoramaRelatedContractColumn, 'contractCode', '合同编号', 'input', {
    dataKey: 'code'
  }),
  bf(84501, contractPanoramaRelatedContractColumn, 'contractName', '合同名称', 'text', {
    dataKey: 'name'
  }),
  bf(84502, contractPanoramaRelatedContractColumn, 'contractType', '合同类型', 'select'),
  bf(84503, contractPanoramaRelatedContractColumn, 'contractAmount', '合同总金额(元)', 'amount', {
    dataKey: 'amount'
  }),
  bf(84504, contractPanoramaRelatedContractColumn, 'contractStatus', '合同状态', 'select', {
    dataKey: 'status'
  }),
  bf(84505, contractPanoramaDeliveryColumn, 'deliveryProjectName', '项目名称', 'text', {
    dataKey: 'name'
  }),
  bf(84506, contractPanoramaDeliveryColumn, 'contractCode', '合同编号', 'text'),
  bf(84507, contractPanoramaDeliveryColumn, 'businessUnitName', '单元名称', 'text'),
  bf(84508, contractPanoramaDeliveryColumn, 'deliveryCategory', '交付类别', 'select'),
  bf(84509, contractPanoramaDeliveryColumn, 'deliveryProjectAmount', '项目金额(元)', 'amount', {
    dataKey: 'amount'
  }),
  bf(84510, contractPanoramaDeliveryColumn, 'managerName', '甲方负责人', 'text'),
  bf(84511, contractPanoramaDeliveryColumn, 'serviceHeadcount', '在岗人数', 'number'),
  bf(84512, contractPanoramaDeliveryColumn, 'startDate', '起止日期', 'text'),
  bf(84513, contractPanoramaDeliveryColumn, 'deliveryProjectStatus', '项目状态', 'select', {
    dataKey: 'status'
  }),
  bf(84514, contractDetailRenewalColumn, 'renewType', '延期方式', 'text'),
  bf(84515, contractDetailRenewalColumn, 'newName', '续签合同名称', 'text'),
  bf(84516, contractDetailRenewalColumn, 'newExpiryDate', '新到期日期', 'text'),
  bf(84517, contractDetailRenewalColumn, 'renewalStatus', '状态', 'select', { dataKey: 'status' }),
  bf(84518, contractDetailRenewalColumn, 'applicant', '申请人', 'select'),
  bf(84519, contractDetailRenewalColumn, 'applyTime', '申请时间', 'text')
]
