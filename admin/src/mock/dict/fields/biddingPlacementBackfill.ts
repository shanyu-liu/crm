/**
 * 一码一名拆分 · 补定义（bidding）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const biddingFeeFeeForm = loc('bidding', 'bidding_fee', 'fee_form')
const biddingAssignAssignBasic = loc('bidding', 'bidding_assign', 'assign_basic')
const biddingListListColumn = loc('bidding', 'bidding_list', 'list_column')
const biddingFeeFeeListColumn = loc('bidding', 'bidding_fee', 'fee_list_column')
const biddingAssignListColumn = loc('bidding', 'bidding_assign', 'list_column')
const biddingDetailCompetitorColumn = loc('bidding', 'bidding_detail', 'competitor_column')
const biddingFeeExtensionColumn = loc('bidding', 'bidding_fee', 'extension_column')
const biddingMaterialMaterialListColumn = loc('bidding', 'bidding_material', 'material_list_column')
const biddingMaterialMaterialAuditColumn = loc(
  'bidding',
  'bidding_material',
  'material_audit_column'
)
const biddingMaterialBorrowAuditColumn = loc('bidding', 'bidding_material', 'borrow_audit_column')
const biddingMaterialRecycleBinColumn = loc('bidding', 'bidding_material', 'recycle_bin_column')
const biddingCreditBasicListColumn = loc('bidding', 'bidding_credit', 'basic_list_column')
const biddingCreditLicenseListColumn = loc('bidding', 'bidding_credit', 'license_list_column')
const biddingDetailChallengeColumn = loc('bidding', 'bidding_detail', 'challenge_column')
const biddingDetailChallengeReplyColumn = loc('bidding', 'bidding_detail', 'challenge_reply_column')
const biddingDetailImprovementColumn = loc('bidding', 'bidding_detail', 'improvement_column')
const biddingDetailImprovementDoneColumn = loc(
  'bidding',
  'bidding_detail',
  'improvement_done_column'
)
const biddingDetailCostEstimationColumn = loc('bidding', 'bidding_detail', 'cost_estimation_column')
const biddingDetailDocumentColumn = loc('bidding', 'bidding_detail', 'document_column')
const biddingDetailBidDocSectionColumn = loc('bidding', 'bidding_detail', 'bid_doc_section_column')
const biddingCreditCreditBasicDetail = loc('bidding', 'bidding_credit', 'credit_basic_detail')
const biddingCreditCreditBasicBranchColumn = loc(
  'bidding',
  'bidding_credit',
  'credit_basic_branch_column'
)
const biddingCreditCreditBasicFinanceColumn = loc(
  'bidding',
  'bidding_credit',
  'credit_basic_finance_column'
)
const biddingCreditCreditLicenseDetail = loc('bidding', 'bidding_credit', 'credit_license_detail')
const biddingMaterialMaterialDetail = loc('bidding', 'bidding_material', 'material_detail')
const biddingDetailResult = loc('bidding', 'bidding_detail', 'result')
const biddingDocReviewReviewListColumn = loc('bidding', 'bidding_doc_review', 'review_list_column')
const biddingInitApprovalApprovalListColumn = loc(
  'bidding',
  'bidding_init_approval',
  'approval_list_column'
)

export const biddingPlacementBackfillFields = [
  bf(84000, biddingFeeFeeForm, 'expectedRefundDate', '预计回款时间', 'date', {
    placeholder: '请选择预计回款时间'
  }),
  bf(84001, biddingAssignAssignBasic, 'customerGrade', '客户等级', 'select'),
  bf(84002, biddingListListColumn, 'biddingCode', '项目编号', 'input', { dataKey: 'code' }),
  bf(84003, biddingListListColumn, 'biddingProjectName', '项目名称', 'text', { dataKey: 'name' }),
  bf(84004, biddingListListColumn, 'approvalStatus', '审批状态', 'text'),
  bf(84005, biddingListListColumn, 'customerName', '客户名称', 'text'),
  bf(84006, biddingListListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84007, biddingListListColumn, 'createType', '立项方式', 'text'),
  bf(84008, biddingListListColumn, 'createMode', '创建方式', 'text'),
  bf(84009, biddingListListColumn, 'bidType', '标的性质', 'select'),
  bf(84010, biddingListListColumn, 'originalContractName', '原合同名称', 'text'),
  bf(84011, biddingListListColumn, 'originalContractCode', '原合同编号', 'input'),
  bf(84012, biddingListListColumn, 'bidResult', '投标结果', 'text'),
  bf(84013, biddingListListColumn, 'projectType', '项目类型', 'select'),
  bf(84014, biddingListListColumn, 'biddingRegion', '所属地区', 'address', { dataKey: 'region' }),
  bf(84015, biddingListListColumn, 'marketOwner', '市场负责人', 'multiSelect'),
  bf(84016, biddingListListColumn, 'bidDeadline', '投标截止时间', 'datetime'),
  bf(84017, biddingListListColumn, 'openTime', '开标时间', 'datetime'),
  bf(84018, biddingListListColumn, 'announceTime', '公告发布时间', 'date'),
  bf(84019, biddingListListColumn, 'industryLine', '行业线', 'select'),
  bf(84020, biddingListListColumn, 'biddingOwnerName', '投标负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(84021, biddingListListColumn, 'ownerCode', '负责人工号', 'input'),
  bf(84022, biddingListListColumn, 'deliveryOwnerName', '交付负责人', 'text'),
  bf(84023, biddingListListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84024, biddingListListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84025, biddingFeeFeeListColumn, 'feeCode', '费用申请ID', 'input', { dataKey: 'code' }),
  bf(84026, biddingFeeFeeListColumn, 'biddingName', '立项名称', 'text'),
  bf(84027, biddingFeeFeeListColumn, 'projectCategory', '项目类别', 'text'),
  bf(84028, biddingFeeFeeListColumn, 'applyStatus', '费用申请状态', 'text'),
  bf(84029, biddingFeeFeeListColumn, 'payoutStatus', '出款状态', 'text'),
  bf(84030, biddingFeeFeeListColumn, 'voidStatus', '是否作废', 'text'),
  bf(84031, biddingFeeFeeListColumn, 'splitType', '拆分类型', 'text'),
  bf(84032, biddingFeeFeeListColumn, 'relatedFeeCodes', '关联费用ID', 'text'),
  bf(84033, biddingFeeFeeListColumn, 'businessSegment', '投标负责人部门', 'text'),
  bf(84034, biddingFeeFeeListColumn, 'businessType', '业务类型', 'select'),
  bf(84035, biddingFeeFeeListColumn, 'industryLine', '行业线', 'select'),
  bf(84036, biddingFeeFeeListColumn, 'feeType', '费用类型', 'select'),
  bf(84037, biddingFeeFeeListColumn, 'approveTime', '审核通过时间', 'text'),
  bf(84038, biddingFeeFeeListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84039, biddingFeeFeeListColumn, 'applyDeptName', '申请部门', 'text'),
  bf(84040, biddingFeeFeeListColumn, 'payerUnit', '出款单位', 'text'),
  bf(84041, biddingFeeFeeListColumn, 'expectedRefundDate', '预计回款时间', 'date'),
  bf(84042, biddingFeeFeeListColumn, 'payeeAccount', '收款账户', 'text'),
  bf(84043, biddingFeeFeeListColumn, 'feeAmount', '申请金额(含税)', 'amount', {
    dataKey: 'amount'
  }),
  bf(84044, biddingFeeFeeListColumn, 'transferFeeType', '转费用类型', 'text'),
  bf(84045, biddingFeeFeeListColumn, 'transferredAmount', '已转金额(含税)', 'text'),
  bf(84046, biddingFeeFeeListColumn, 'lastTransferTime', '最后结转时间', 'text'),
  bf(84047, biddingFeeFeeListColumn, 'repaidAmount', '还款金额', 'text'),
  bf(84048, biddingFeeFeeListColumn, 'lastRepayTime', '最后还款时间', 'text'),
  bf(84049, biddingFeeFeeListColumn, 'unconfirmedAmount', '未确认金额(含流程中)', 'text'),
  bf(84050, biddingFeeFeeListColumn, 'confirmingAmount', '确认流程中金额', 'text'),
  bf(84051, biddingAssignListColumn, 'opportunityCode', '商机编号', 'input', { dataKey: 'code' }),
  bf(84052, biddingAssignListColumn, 'opportunityName', '商机名称', 'text', { dataKey: 'name' }),
  bf(84053, biddingAssignListColumn, 'assignCustomerName', '所属客户', 'text', {
    dataKey: 'customerName'
  }),
  bf(84054, biddingAssignListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84055, biddingAssignListColumn, 'customerCode', '客户编号', 'text'),
  bf(84056, biddingAssignListColumn, 'biddingAssigneeName', '投标负责人', 'text'),
  bf(84057, biddingAssignListColumn, 'biddingAssigneeCode', '负责人工号', 'text'),
  bf(84058, biddingAssignListColumn, 'biddingAssignStatus', '立项分配状态', 'select'),
  bf(84059, biddingAssignListColumn, 'biddingName', '立项名称', 'text'),
  bf(84060, biddingAssignListColumn, 'biddingCode', '项目编号', 'text'),
  bf(84061, biddingAssignListColumn, 'biddingConvertTime', '转化时间', 'datetime'),
  bf(84062, biddingDetailCompetitorColumn, 'company', '投标公司', 'text'),
  bf(84063, biddingDetailCompetitorColumn, 'quote', '报价(万元)', 'text'),
  bf(84064, biddingDetailCompetitorColumn, 'score', '我司得分', 'text'),
  bf(84065, biddingDetailCompetitorColumn, 'rank', '排名', 'text'),
  bf(84066, biddingDetailCompetitorColumn, 'isWin', '是否中标', 'text'),
  bf(84067, biddingDetailCompetitorColumn, 'competitorRemark', '备注', 'textarea', {
    dataKey: 'remark'
  }),
  bf(84068, biddingDetailCompetitorColumn, 'creatorName', '创建人', 'text'),
  bf(84069, biddingDetailCompetitorColumn, 'createTime', '创建时间', 'datetime'),
  bf(84070, biddingDetailCompetitorColumn, 'voidStatus', '是否作废', 'text'),
  bf(84071, biddingFeeExtensionColumn, 'newDueDate', '延期后预计回款时间', 'date'),
  bf(84072, biddingFeeExtensionColumn, 'reason', '延期原因', 'textarea'),
  bf(84073, biddingFeeExtensionColumn, 'contractName', '合同名称', 'text'),
  bf(84074, biddingFeeExtensionColumn, 'noContractReason', '无法关联合同原因', 'text'),
  bf(84075, biddingFeeExtensionColumn, 'attachments', '附件', 'file'),
  bf(84076, biddingFeeExtensionColumn, 'feeExtensionStatus', '状态', 'select', {
    dataKey: 'status'
  }),
  bf(84077, biddingFeeExtensionColumn, 'applyTime', '申请时间', 'text'),
  bf(84078, biddingMaterialMaterialListColumn, 'materialCode', '材料编号', 'text'),
  bf(84079, biddingMaterialMaterialListColumn, 'materialName', '材料名称', 'text'),
  bf(84080, biddingMaterialMaterialListColumn, 'categoryName', '所属分类', 'text'),
  bf(84081, biddingMaterialMaterialListColumn, 'fileFormat', '文件格式', 'text'),
  bf(84082, biddingMaterialMaterialListColumn, 'fileSize', '文件大小(KB)', 'number'),
  bf(84083, biddingMaterialMaterialListColumn, 'materialDescription', '材料说明', 'textarea', {
    dataKey: 'description'
  }),
  bf(84084, biddingMaterialMaterialListColumn, 'uploader', '上传人', 'text'),
  bf(84085, biddingMaterialMaterialListColumn, 'uploadTime', '上传时间', 'datetime'),
  bf(84086, biddingMaterialMaterialAuditColumn, 'materialName', '材料名称', 'text'),
  bf(84087, biddingMaterialMaterialAuditColumn, 'categoryName', '所属分类', 'text'),
  bf(84088, biddingMaterialMaterialAuditColumn, 'fileFormat', '文件格式', 'text'),
  bf(84089, biddingMaterialMaterialAuditColumn, 'uploader', '上传人', 'text'),
  bf(84090, biddingMaterialMaterialAuditColumn, 'uploadTime', '上传时间', 'datetime'),
  bf(84091, biddingMaterialMaterialAuditColumn, 'auditStatus', '审核状态', 'text'),
  bf(84092, biddingMaterialMaterialAuditColumn, 'auditRemark', '驳回理由', 'text'),
  bf(84093, biddingMaterialBorrowAuditColumn, 'targetTypeName', '借阅类型', 'text'),
  bf(84094, biddingMaterialBorrowAuditColumn, 'licenseName', '证照名称', 'text'),
  bf(84095, biddingMaterialBorrowAuditColumn, 'licenseNo', '证照编号', 'text'),
  bf(84096, biddingMaterialBorrowAuditColumn, 'applicant', '申请人', 'select'),
  bf(84097, biddingMaterialBorrowAuditColumn, 'purpose', '借阅用途', 'text'),
  bf(84098, biddingMaterialBorrowAuditColumn, 'useDate', '使用时间', 'text'),
  bf(84099, biddingMaterialBorrowAuditColumn, 'applyTime', '申请时间', 'text'),
  bf(84100, biddingMaterialBorrowAuditColumn, 'materialBorrowStatus', '状态', 'select', {
    dataKey: 'status'
  }),
  bf(84101, biddingMaterialBorrowAuditColumn, 'approveRemark', '驳回理由', 'text'),
  bf(84102, biddingMaterialRecycleBinColumn, 'materialName', '材料名称', 'text'),
  bf(84103, biddingMaterialRecycleBinColumn, 'categoryName', '所属分类', 'text'),
  bf(84104, biddingMaterialRecycleBinColumn, 'fileFormat', '文件格式', 'text'),
  bf(84105, biddingMaterialRecycleBinColumn, 'uploader', '上传人', 'text'),
  bf(84106, biddingMaterialRecycleBinColumn, 'deleteTime', '删除时间', 'text'),
  bf(84107, biddingCreditBasicListColumn, 'creditArchiveCode', '信用档案编号', 'input', {
    dataKey: 'code'
  }),
  bf(84108, biddingCreditBasicListColumn, 'companyName', '公司名称', 'text'),
  bf(84109, biddingCreditBasicListColumn, 'creditCode', '统一社会信用代码', 'text'),
  bf(84110, biddingCreditBasicListColumn, 'legalPerson', '法定代表人', 'text'),
  bf(84111, biddingCreditBasicListColumn, 'registerCapital', '注册资本', 'text'),
  bf(84112, biddingCreditBasicListColumn, 'financeLeader', '财务负责人', 'text'),
  bf(84113, biddingCreditBasicListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84114, biddingCreditBasicListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84115, biddingCreditLicenseListColumn, 'licenseName', '证照名称', 'text'),
  bf(84116, biddingCreditLicenseListColumn, 'licenseType', '证照类型', 'cascader'),
  bf(84117, biddingCreditLicenseListColumn, 'licenseNo', '证照编号', 'text'),
  bf(84118, biddingCreditLicenseListColumn, 'subjectName', '合同主体', 'text'),
  bf(84119, biddingCreditLicenseListColumn, 'subjectCode', '归属主体编号', 'text'),
  bf(84120, biddingCreditLicenseListColumn, 'validEnd', '有效期截止', 'date'),
  bf(84121, biddingCreditLicenseListColumn, 'licenseStatus', '证照状态', 'input'),
  bf(86109, biddingCreditLicenseListColumn, 'ownerName', '负责人', 'text'),
  bf(84122, biddingCreditLicenseListColumn, 'createTime', '创建时间', 'datetime'),
  bf(84123, biddingCreditLicenseListColumn, 'updateTime', '更新时间', 'datetime'),
  bf(84124, biddingDetailChallengeColumn, 'challengeContent', '质疑内容', 'text', {
    dataKey: 'content'
  }),
  bf(84125, biddingDetailChallengeColumn, 'submitTime', '提交时间', 'text'),
  bf(84126, biddingDetailChallengeColumn, 'replyDeadline', '回复截止', 'text'),
  bf(84127, biddingDetailChallengeColumn, 'challengeReplyStatus', '回复状态', 'select', {
    dataKey: 'status'
  }),
  bf(84128, biddingDetailChallengeColumn, 'reviewer', '审核人', 'text'),
  bf(84129, biddingDetailChallengeColumn, 'creatorName', '创建人', 'text'),
  bf(84130, biddingDetailChallengeColumn, 'createTime', '创建时间', 'datetime'),
  bf(84131, biddingDetailChallengeColumn, 'voidStatus', '是否作废', 'text'),
  bf(84132, biddingDetailChallengeReplyColumn, 'rowIndex', '序号', 'text'),
  bf(84133, biddingDetailChallengeReplyColumn, 'replyContent', '回复内容', 'text'),
  bf(84134, biddingDetailChallengeReplyColumn, 'replyTime', '回复时间', 'text'),
  bf(84135, biddingDetailChallengeReplyColumn, 'replyStatus', '回复状态', 'text'),
  bf(84136, biddingDetailImprovementColumn, 'rowIndex', '序号', 'text'),
  bf(84137, biddingDetailImprovementColumn, 'action', '改进措施', 'text'),
  bf(84138, biddingDetailImprovementColumn, 'improvementOwner', '责任人', 'text', {
    dataKey: 'owner'
  }),
  bf(84139, biddingDetailImprovementColumn, 'deadline', '计划完成', 'text'),
  bf(84140, biddingDetailImprovementColumn, 'voidStatus', '是否作废', 'text'),
  bf(84141, biddingDetailImprovementDoneColumn, 'rowIndex', '序号', 'text'),
  bf(84142, biddingDetailImprovementDoneColumn, 'completionNote', '完成情况', 'text'),
  bf(84143, biddingDetailImprovementDoneColumn, 'completedTime', '完成时间', 'text'),
  bf(84144, biddingDetailImprovementDoneColumn, 'completed', '完成状态', 'text'),
  bf(84145, biddingDetailCostEstimationColumn, 'version', '版本', 'text'),
  bf(84146, biddingDetailCostEstimationColumn, 'fileName', '文件名', 'text'),
  bf(84147, biddingDetailCostEstimationColumn, 'fileSize', '文件大小(KB)', 'number'),
  bf(
    84148,
    biddingDetailCostEstimationColumn,
    'costEstimateVersionRemark',
    '版本说明',
    'textarea',
    { dataKey: 'remark' }
  ),
  bf(84149, biddingDetailCostEstimationColumn, 'uploader', '上传人', 'text'),
  bf(84150, biddingDetailCostEstimationColumn, 'uploadTime', '上传时间', 'datetime'),
  bf(84151, biddingDetailCostEstimationColumn, 'approvalStatus', '审批状态', 'text'),
  bf(84152, biddingDetailCostEstimationColumn, 'costEstimateCurrentNode', '当前审批节点', 'text', {
    dataKey: 'currentNode'
  }),
  bf(84153, biddingDetailDocumentColumn, 'docType', '文件类型', 'text'),
  bf(84154, biddingDetailDocumentColumn, 'fileName', '文件名', 'text'),
  bf(84155, biddingDetailDocumentColumn, 'voidStatus', '是否作废', 'text'),
  bf(84156, biddingDetailDocumentColumn, 'bidDeadline', '投标截止时间', 'datetime'),
  bf(84157, biddingDetailDocumentColumn, 'announceTime', '公告发布时间', 'date'),
  bf(84158, biddingDetailDocumentColumn, 'uploader', '上传人', 'text'),
  bf(84159, biddingDetailDocumentColumn, 'uploadTime', '上传时间', 'datetime'),
  bf(84160, biddingDetailBidDocSectionColumn, 'rowIndex', '序号', 'text'),
  bf(84161, biddingDetailBidDocSectionColumn, 'bidDocSectionName', '章节', 'text', {
    dataKey: 'name'
  }),
  bf(84162, biddingDetailBidDocSectionColumn, 'bidDocSectionOwner', '负责人', 'text', {
    dataKey: 'owner'
  }),
  bf(84164, biddingCreditCreditBasicDetail, 'companyName', '公司名称', 'text', {
    placeholder: '请输入公司名称',
    validation: { minLength: 2, maxLength: 100 }
  }),
  bf(84165, biddingCreditCreditBasicDetail, 'creditCode', '统一社会信用代码', 'text', {
    placeholder: '请输入18位信用代码',
    validation: { minLength: 18, maxLength: 18 }
  }),
  bf(84166, biddingCreditCreditBasicDetail, 'legalPerson', '法定代表人', 'text', {
    placeholder: '请输入法定代表人',
    validation: { maxLength: 50 }
  }),
  bf(84167, biddingCreditCreditBasicDetail, 'registerCapital', '注册资本', 'text', {
    placeholder: '请输入注册资本'
  }),
  bf(84168, biddingCreditCreditBasicDetail, 'paidCapital', '实缴资本', 'text', {
    placeholder: '请输入实缴资本'
  }),
  bf(84169, biddingCreditCreditBasicDetail, 'financeLeader', '财务负责人', 'text', {
    placeholder: '请输入财务负责人',
    validation: { maxLength: 50 }
  }),
  bf(84170, biddingCreditCreditBasicDetail, 'director', '董事', 'text', {
    placeholder: '请输入董事',
    validation: { maxLength: 200 }
  }),
  bf(84171, biddingCreditCreditBasicDetail, 'supervisor', '监事', 'text', {
    placeholder: '请输入监事',
    validation: { maxLength: 200 }
  }),
  bf(84172, biddingCreditCreditBasicDetail, 'registerAddress', '注册地址', 'text', {
    placeholder: '请输入注册地址',
    validation: { maxLength: 200 }
  }),
  bf(84173, biddingCreditCreditBasicDetail, 'officeAddress', '办公地址', 'text', {
    placeholder: '请输入办公地址',
    validation: { maxLength: 200 }
  }),
  bf(84174, biddingCreditCreditBasicDetail, 'businessScope', '经营范围', 'textarea', {
    placeholder: '请输入经营范围',
    validation: { maxLength: 2000 }
  }),
  bf(84175, biddingCreditCreditBasicBranchColumn, 'companyName', '公司名称', 'text'),
  bf(84176, biddingCreditCreditBasicBranchColumn, 'registerAddress', '注册地址', 'text'),
  bf(84177, biddingCreditCreditBasicBranchColumn, 'leader', '负责人', 'text'),
  bf(84178, biddingCreditCreditBasicBranchColumn, 'establishDate', '公司成立时间', 'date'),
  bf(84179, biddingCreditCreditBasicBranchColumn, 'province', '所属省份', 'text'),
  bf(84180, biddingCreditCreditBasicFinanceColumn, 'year', '年度', 'text'),
  bf(84181, biddingCreditCreditBasicFinanceColumn, 'totalAssets', '资产总额', 'number'),
  bf(84182, biddingCreditCreditBasicFinanceColumn, 'totalLiabilities', '负债总额', 'number'),
  bf(84183, biddingCreditCreditBasicFinanceColumn, 'revenue', '营业收入', 'number'),
  bf(84184, biddingCreditCreditBasicFinanceColumn, 'netProfit', '净利润', 'number'),
  // 财务信息列补齐其余 8 个录入项（详情展示全部 13 项），本位置自带定义，不降级借用录入表单定义
  bf(84950, biddingCreditCreditBasicFinanceColumn, 'currentAssets', '流动资产', 'number'),
  bf(84951, biddingCreditCreditBasicFinanceColumn, 'nonCurrentAssets', '非流动资产', 'number'),
  bf(84952, biddingCreditCreditBasicFinanceColumn, 'currentLiabilities', '流动负债', 'number'),
  bf(84953, biddingCreditCreditBasicFinanceColumn, 'nonCurrentLiabilities', '非流动负债', 'number'),
  bf(84954, biddingCreditCreditBasicFinanceColumn, 'totalProfit', '利润总额', 'number'),
  bf(84955, biddingCreditCreditBasicFinanceColumn, 'operatingCashFlow', '经营现金流净额', 'number'),
  bf(84956, biddingCreditCreditBasicFinanceColumn, 'auditReportFile', '近三年审计报告', 'file'),
  bf(84957, biddingCreditCreditBasicFinanceColumn, 'taxCertFile', '完税证明', 'file'),
  bf(84185, biddingCreditCreditLicenseDetail, 'licenseName', '证照名称', 'text', {
    placeholder: '请输入证照名称',
    validation: { maxLength: 100 }
  }),
  bf(84186, biddingCreditCreditLicenseDetail, 'licenseType', '证照类型', 'cascader', {
    placeholder: '请选择证照类型'
  }),
  bf(84187, biddingCreditCreditLicenseDetail, 'licenseNo', '证照编号', 'text', {
    placeholder: '请输入证照编号',
    validation: { maxLength: 50 }
  }),
  bf(84188, biddingCreditCreditLicenseDetail, 'issuer', '发证机关', 'text', {
    placeholder: '请输入发证机关',
    validation: { maxLength: 100 }
  }),
  bf(84189, biddingCreditCreditLicenseDetail, 'subjectName', '合同主体', 'text'),
  bf(84190, biddingCreditCreditLicenseDetail, 'issueDate', '发证日期', 'date', {
    placeholder: '请选择发证日期'
  }),
  bf(84191, biddingCreditCreditLicenseDetail, 'validStart', '有效期起始', 'date', {
    placeholder: '请选择有效期起始'
  }),
  bf(84192, biddingCreditCreditLicenseDetail, 'validEnd', '有效期截止', 'date', {
    placeholder: '请选择有效期截止'
  }),
  bf(84193, biddingCreditCreditLicenseDetail, 'licenseStatus', '证照状态', 'input', {
    placeholder: '按有效期自动判定'
  }),
  bf(84194, biddingMaterialMaterialDetail, 'materialDescription', '材料说明', 'textarea', {
    placeholder: '请输入材料说明',
    validation: { maxLength: 500 },
    dataKey: 'description'
  }),
  bf(84195, biddingDetailResult, 'bidResultStatus', '开标结果', 'select', { dataKey: 'status' }),
  bf(84196, biddingDetailResult, 'openTime', '开标时间', 'datetime', {
    placeholder: '请选择开标时间'
  }),
  bf(84197, biddingDetailResult, 'creatorName', '创建人', 'text'),
  bf(84198, biddingDocReviewReviewListColumn, 'biddingName', '立项名称', 'text'),
  bf(84199, biddingDocReviewReviewListColumn, 'biddingCode', '项目编号', 'text'),
  bf(84200, biddingDocReviewReviewListColumn, 'docName', '标书名称', 'text'),
  bf(84201, biddingDocReviewReviewListColumn, 'reviewVersion', '审核版本', 'text'),
  bf(84202, biddingDocReviewReviewListColumn, 'reviewType', '审核类型', 'text'),
  bf(84203, biddingDocReviewReviewListColumn, 'reviewStatus', '审核状态', 'text'),
  bf(84204, biddingDocReviewReviewListColumn, 'bidDocReviewCurrentNode', '当前节点', 'text', {
    dataKey: 'currentNode'
  }),
  bf(84205, biddingDocReviewReviewListColumn, 'currentReviewer', '当前审核人', 'text'),
  bf(84206, biddingDocReviewReviewListColumn, 'applicant', '申请人', 'select'),
  bf(84207, biddingDocReviewReviewListColumn, 'submitTime', '提交时间', 'text'),
  bf(84208, biddingDocReviewReviewListColumn, 'planDate', '计划完成', 'text'),
  bf(84209, biddingDocReviewReviewListColumn, 'formatCheckStatus', '格式校验状态', 'select'),
  bf(84210, biddingDocReviewReviewListColumn, 'requiredCheckStatus', '必填项校验状态', 'select'),
  bf(84211, biddingDocReviewReviewListColumn, 'reReviewCount', '重审次数', 'text'),
  bf(84212, biddingDocReviewReviewListColumn, 'finalReviewer', '最终审核人', 'text'),
  bf(84213, biddingDocReviewReviewListColumn, 'actualDate', '实际完成', 'text'),
  bf(84214, biddingInitApprovalApprovalListColumn, 'serialNo', '审批单号', 'text'),
  bf(84215, biddingInitApprovalApprovalListColumn, 'biddingCode', '项目编号', 'text'),
  bf(84216, biddingInitApprovalApprovalListColumn, 'biddingName', '立项名称', 'text'),
  bf(84217, biddingInitApprovalApprovalListColumn, 'biddingApprovalStatus', '审批状态', 'select', {
    dataKey: 'status'
  }),
  bf(84218, biddingInitApprovalApprovalListColumn, 'customerName', '客户名称', 'text'),
  bf(84219, biddingInitApprovalApprovalListColumn, 'createType', '立项方式', 'text'),
  bf(84220, biddingInitApprovalApprovalListColumn, 'customerGrade', '客户等级', 'select'),
  bf(84221, biddingInitApprovalApprovalListColumn, 'bidType', '标的性质', 'select'),
  bf(84222, biddingInitApprovalApprovalListColumn, 'biddingOwnerName', '投标负责人', 'text', {
    dataKey: 'ownerName'
  }),
  bf(
    84223,
    biddingInitApprovalApprovalListColumn,
    'biddingApprovalCurrentNode',
    '当前节点',
    'text',
    { dataKey: 'currentNode' }
  ),
  bf(84224, biddingInitApprovalApprovalListColumn, 'currentApprover', '当前审批人', 'text'),
  bf(84225, biddingInitApprovalApprovalListColumn, 'submitter', '提交人', 'text'),
  bf(84226, biddingInitApprovalApprovalListColumn, 'submitTime', '提交时间', 'text'),
  bf(84227, biddingInitApprovalApprovalListColumn, 'finishTime', '完成时间', 'text')
]
