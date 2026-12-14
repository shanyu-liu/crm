// @ts-nocheck
/**
 * 投标费用管理 Mock 数据（费用记录 + 延期申请子表）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate, diffFields, getAuditOperator } from './auditLog'
import { registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { FEE_EXTENSION_CC_ROLES, FEE_PAYEE_TYPE_OPTIONS } from '@/api/biddingFee'
import { nowDateTime } from '@/utils/dataprocess/format'
// 关联实体编号反查：本模块无人 import（仅 index.ts 的 HTTP 层消费），不构成循环依赖
import { getBiddingCodeByIdMock, getBiddingDetailMock, getBiddingNameByIdMock } from './bidding'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
// 部门名称反查：organization 不 import 任何业务模块，无循环依赖
import {
  backfillPersonIdsByUniqueName,
  backfillHandlerIdsByUniqueName,
  getDepartmentNameByIdMock,
  getUserNameByIdMock,
  uniqueUserIdByName
} from './organization'
// 按人筛选：人员档案编号参数解析与精确匹配（D83）
import { parsePersonIdParam, samePersonId } from './personFilter'
// 报销表单清洗/校验：仅依赖 organization 的叶子模块
import { assertReimburseExpense, normalizeReimburseExpense } from './data/reimburseForm'
// 承诺发票提醒待办：reminder 只依赖 organization/日志模块，无循环依赖
import {
  addReminderMock,
  findReminderBySourceMock,
  completeReminderBySourceMock,
  markFeeRefundRemindersReplacedMock,
  registerReminderCustomerResolver,
  relativeDateTime,
  isCurrentUserFeeRefundCc
} from './reminder'
// 作废项目写入守卫：走零依赖叶子模块（见 biddingEditGuard.ts 注释）
import {
  assertBiddingWritable,
  assertBiddingDataAccess,
  canAccessBiddingData
} from './biddingEditGuard'
import { getContractCodeByIdMock, getContractListMock, mockContracts } from './contract'
import { EFFECTIVE_STATUSES, DYING_PENDING_ACTIONS } from '@/config/contractRules'
import {
  assertActiveUser,
  assertApprover,
  currentUser,
  SUPER_ADMIN_ID,
  SUPER_ADMIN_NAME
} from './currentUser'
import { getNodeApprover } from './approverConfig'
// 商机详情只在函数体内调用（取业务类型），模块顶层不求值；bidding.ts 已 import 商机模块，不新增依赖边
import { getOpportunityDetailMock } from './opportunity'
import { mockBusinessUnits, mockUnitDeliveryProjects } from './customerBusinessUnit.seed'
// 作废注册表与状态派生：零 import 叶子
import { registerVoidTarget, deriveVoidState } from './data/biddingVoid.store'
// 保证金超期反馈：该模块不 import 本文件，费用数据由下方 bindFeeOverdueSource 注入
import { bindBondOverdueReportSource } from './bidBondOverdueReport'
import {
  bindFeeOverdueSource,
  deriveFeeOverdue,
  getOverdueFeedbackListMock,
  overdueFlowsOf,
  FEE_OVERDUE_FLOW_ID_BASE,
  getOverdueFlowApplicationMock,
  handleOverdueFlowMock,
  withdrawOverdueFeedbackMock,
  isOverdueFlowId
} from './biddingFeeOverdue'

// 注册投标费用审计字段中文名
registerEntityFields('biddingFee', {
  biddingName: '关联招投标项目',
  contractName: '关联合同',
  projectCategory: '项目类别',
  businessSegment: '投标负责人部门',
  businessType: '业务类型',
  industryLine: '行业线',
  feeType: '费用类型',
  amount: '申请金额(含税)',
  applyDeptId: '申请部门',
  payerUnit: '出款单位',
  payoutDate: '出款时间',
  promisedInvoiceDate: '承诺提供发票时间',
  expectedRefundDate: '预计回款时间',
  accounts: '账号清单',
  remark: '备注',
  attachments: '附件',
  applyStatus: '费用申请状态',
  payoutStatus: '出款状态',
  approveTime: '审核通过时间',
  approver: '审批人',
  approveComment: '审批意见',
  transferFeeType: '转费用类型',
  transferredAmount: '已转金额(含税)',
  lastTransferTime: '最后结转时间',
  repaidAmount: '还款金额',
  lastRepayTime: '最后还款时间',
  unconfirmedAmount: '未确认金额(含流程中)',
  confirmingAmount: '确认流程中金额',
  payDate: '缴纳日期',
  originalDueDate: '原到期日',
  currentDueDate: '当前到期日',
  status: '费用状态',
  refundDate: '退款日期',
  refundAmount: '退款金额(元)',
  refundVoucher: '退款凭证',
  submitTime: '提交时间',
  updateTime: '最后更新时间'
})

// 费用记录（保证金类追踪回款，文件/代理费类结转成本）
// 覆盖 4 种费用类型 × 5 种状态，关联多个不同阶段的招投标项目
const mockFees = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 200000,
    payDate: '2026-06-20',
    originalDueDate: '2026-09-20',
    currentDueDate: '2026-09-20',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-20 10:30:00'
  },
  {
    id: 2,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 800,
    payDate: '2026-06-18',
    originalDueDate: null,
    currentDueDate: null,
    status: '已核销',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-18 09:00:00'
  },
  {
    id: 3,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 30000,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '待缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-07-01 14:20:00'
  },
  {
    id: 4,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 100000,
    payDate: '2026-06-05',
    originalDueDate: '2026-06-21',
    currentDueDate: '2026-06-21',
    status: '已回款',
    refundDate: '2026-06-28',
    refundAmount: 100000,
    refundVoucher: '保证金退还回单.pdf',
    applicant: '超级管理员',
    createTime: '2026-06-05 09:15:00'
  },
  {
    id: 5,
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 600000,
    payDate: '2026-07-08',
    originalDueDate: '2026-07-16',
    currentDueDate: '2026-08-16',
    status: '待回款',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-07-08 16:40:00'
  },
  {
    id: 6,
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 1500,
    payDate: '2026-06-02',
    originalDueDate: null,
    currentDueDate: null,
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-02 10:00:00'
  },
  {
    id: 7,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 60000,
    payDate: '2026-06-25',
    originalDueDate: null,
    currentDueDate: null,
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-25 13:20:00'
  },
  {
    id: 8,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 500,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '待缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-07-06 09:00:00'
  },
  {
    id: 9,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 150000,
    payDate: '2026-05-20',
    originalDueDate: '2026-06-11',
    currentDueDate: '2026-06-11',
    status: '已回款',
    refundDate: '2026-06-18',
    refundAmount: 150000,
    refundVoucher: '保证金退还凭证.pdf',
    applicant: '超级管理员',
    createTime: '2026-05-20 11:30:00'
  },
  {
    id: 10,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 350000,
    payDate: '2026-05-10',
    originalDueDate: '2026-05-29',
    currentDueDate: '2026-05-29',
    status: '已回款',
    refundDate: '2026-06-05',
    refundAmount: 350000,
    refundVoucher: '港口保证金退还.pdf',
    applicant: '超级管理员',
    createTime: '2026-05-10 08:50:00'
  },
  {
    id: 11,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    // 挂本项目（8）的签约合同 53；原挂 12 是合同重做前的旧引用（12 现属项目 21）
    contractId: 53,
    contractName: '扬州港智慧调度系统建设合同',
    feeType: '履约保证金',
    amount: 370000,
    payDate: '2026-06-10',
    originalDueDate: '2027-06-10',
    currentDueDate: '2027-06-10',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-10 15:00:00'
  },
  {
    id: 12,
    biddingId: 2,
    biddingName: '中石化华东智慧管网数字化项目',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 80000,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '待缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-07-03 10:10:00'
  },
  {
    id: 13,
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    contractId: null,
    contractName: '',
    feeType: '履约保证金',
    amount: 240000,
    payDate: '2026-07-09',
    originalDueDate: '2026-07-12',
    currentDueDate: '2026-07-12',
    status: '待回款',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-07-09 09:40:00'
  },
  {
    id: 14,
    biddingId: 9,
    biddingName: '国能江苏火电厂智能燃料管控系统',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 1200,
    payDate: '2026-07-06',
    originalDueDate: null,
    currentDueDate: null,
    status: '已核销',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-06 10:00:00'
  },
  {
    id: 15,
    biddingId: 11,
    biddingName: '江苏电网调度自动化系统升级',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 320000,
    payDate: '2026-07-02',
    originalDueDate: '2026-08-13',
    currentDueDate: '2026-08-13',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-02 10:00:00'
  },
  {
    id: 16,
    biddingId: 12,
    biddingName: '大唐淮南电厂智慧安全管控平台',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 28000,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '待缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '李娜',
    createTime: '2026-07-07 09:00:00'
  },
  {
    id: 17,
    biddingId: 13,
    biddingName: '国网安徽配电网自动化改造工程',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 550000,
    payDate: '2026-07-04',
    originalDueDate: '2026-07-13',
    currentDueDate: '2026-08-13',
    status: '待回款',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-04 09:30:00'
  },
  {
    id: 18,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 360000,
    payDate: '2026-06-18',
    originalDueDate: '2026-06-26',
    currentDueDate: '2026-06-26',
    status: '已回款',
    refundDate: '2026-07-02',
    refundAmount: 360000,
    refundVoucher: '山东功率预测保证金退还.pdf',
    applicant: '张伟',
    createTime: '2026-06-18 10:00:00'
  },
  {
    id: 19,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    // 本项目（15）下的合同是 5；原挂 15 是合同重做前的旧引用
    contractId: 5,
    contractName: '华能山东风电场运维支撑服务框架合同',
    feeType: '履约保证金',
    amount: 350000,
    payDate: '2026-07-01',
    originalDueDate: '2027-07-01',
    currentDueDate: '2027-07-01',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-01 14:00:00'
  },
  {
    id: 20,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 440000,
    payDate: '2026-06-15',
    originalDueDate: '2026-06-23',
    currentDueDate: '2026-06-23',
    status: '待回款',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '李娜',
    createTime: '2026-06-15 09:00:00'
  },
  {
    id: 21,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 300000,
    payDate: '2026-05-22',
    originalDueDate: '2026-05-31',
    currentDueDate: '2026-05-31',
    status: '已回款',
    refundDate: '2026-06-08',
    refundAmount: 300000,
    refundVoucher: '冀北储能保证金退还.pdf',
    applicant: '张伟',
    createTime: '2026-05-22 09:00:00'
  },
  {
    id: 22,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    // 挂本项目（17）的签约合同 54；原挂 17 是合同重做前的旧引用
    contractId: 54,
    contractName: '冀北储能电站管理系统建设合同',
    feeType: '履约保证金',
    amount: 310000,
    payDate: '2026-06-10',
    originalDueDate: '2027-06-10',
    currentDueDate: '2027-06-10',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-06-10 15:00:00'
  },
  {
    id: 23,
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 1500,
    payDate: '2026-07-01',
    originalDueDate: null,
    currentDueDate: null,
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-01 10:00:00'
  },
  {
    id: 24,
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 45000,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '待缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-07-02 10:00:00'
  },
  {
    id: 25,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    contractId: null,
    contractName: '',
    feeType: '投标保证金',
    amount: 620000,
    payDate: '2026-06-12',
    originalDueDate: '2026-06-19',
    currentDueDate: '2026-06-19',
    status: '待回款',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '李娜',
    createTime: '2026-06-12 09:00:00'
  },
  {
    id: 26,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    // 挂本项目（28）的签约合同 55；原挂 28 是合同重做前的旧引用
    contractId: 55,
    contractName: '国电投上海光伏运维平台建设合同',
    feeType: '履约保证金',
    amount: 230000,
    payDate: '2026-06-18',
    originalDueDate: '2027-06-18',
    currentDueDate: '2027-06-18',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '张伟',
    createTime: '2026-06-18 15:00:00'
  },
  {
    id: 27,
    biddingId: 6,
    biddingName: '无锡市国土空间规划一张图平台',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 600,
    payDate: '2026-05-12',
    originalDueDate: null,
    currentDueDate: null,
    status: '已核销',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-05-12 09:00:00'
  },
  {
    id: 28,
    biddingId: 25,
    biddingName: '国网江西电力营销稽查分析系统',
    contractId: null,
    contractName: '',
    feeType: '招标代理费',
    amount: 22000,
    payDate: '2026-06-28',
    originalDueDate: null,
    currentDueDate: null,
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '李娜',
    createTime: '2026-06-28 10:00:00'
  },
  {
    id: 29,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    // 挂本项目（3）的签约合同 52；原挂 3 是合同重做前的旧引用（3 现属项目 12）
    contractId: 52,
    contractName: '苏州园区智慧安防建设合同',
    feeType: '履约保证金',
    amount: 130000,
    payDate: '2026-06-30',
    originalDueDate: '2027-06-30',
    currentDueDate: '2027-06-30',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-06-30 15:00:00'
  },
  {
    id: 30,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    contractId: null,
    contractName: '',
    feeType: '招标文件费',
    amount: 900,
    payDate: '2026-04-26',
    originalDueDate: null,
    currentDueDate: null,
    status: '已核销',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    applicant: '超级管理员',
    createTime: '2026-04-26 09:00:00'
  }
]

// 延期申请子表（覆盖 通过/待审核/驳回 三种状态）
const mockExtensions = [
  {
    id: 1,
    feeId: 1,
    newDueDate: '2026-12-20',
    reason: '项目开标时间延后，保证金需相应延期至新开标日后。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-06-25 16:00:00',
    reviewComment: '同意延期',
    applicant: '超级管理员',
    applyTime: '2026-06-24 11:00:00'
  },
  {
    id: 2,
    feeId: 5,
    newDueDate: '2026-08-16',
    reason: '地铁项目开标推迟，招标方要求保证金有效期顺延一个月。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-10 09:20:00',
    reviewComment: '同意，附招标方延期通知',
    applicant: '超级管理员',
    applyTime: '2026-07-09 17:00:00'
  },
  {
    id: 3,
    feeId: 11,
    newDueDate: '2027-12-10',
    reason: '合同履约期延长半年，履约保证金需同步延期。',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '超级管理员',
    applyTime: '2026-07-08 14:30:00'
  },
  {
    id: 4,
    feeId: 13,
    newDueDate: '2026-09-12',
    reason: '拟申请延长履约保证金退还期限。',
    status: '已驳回',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-09 15:00:00',
    reviewComment: '延期理由不充分，请按原到期日办理退还',
    applicant: '超级管理员',
    applyTime: '2026-07-09 11:00:00'
  },
  {
    id: 5,
    feeId: 17,
    newDueDate: '2026-08-13',
    reason: '安徽配网项目开标后评标周期延长，保证金需顺延至评标结束。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-05 10:00:00',
    reviewComment: '同意延期，附招标方通知',
    applicant: '张伟',
    applyTime: '2026-07-04 16:00:00'
  },
  {
    id: 6,
    feeId: 15,
    newDueDate: '2026-09-13',
    reason: '调度升级项目开标时间推迟，投标保证金申请延期。',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '张伟',
    applyTime: '2026-07-08 10:00:00'
  },
  {
    id: 7,
    feeId: 20,
    newDueDate: '2026-08-23',
    reason: '华电湖北项目未中标，保证金退还流程延后，申请延长记录有效期。',
    status: '已驳回',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-06 15:00:00',
    reviewComment: '应催办招标方尽快退还，不予延期。',
    applicant: '李娜',
    applyTime: '2026-07-05 11:00:00'
  },
  {
    id: 8,
    feeId: 25,
    newDueDate: '2026-07-31',
    reason: '三峡风电已中标，保证金转履约保证金手续办理中，申请延期退还。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-06-25 09:00:00',
    reviewComment: '同意，待履约保证金到账后办理。',
    applicant: '李娜',
    applyTime: '2026-06-24 14:00:00'
  },
  {
    id: 9,
    feeId: 22,
    newDueDate: '2027-12-10',
    reason: '冀北储能合同履约期延长，履约保证金同步延期。',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '张伟',
    applyTime: '2026-07-08 15:00:00'
  },
  {
    id: 10,
    feeId: 11,
    newDueDate: '2028-06-10',
    reason: '扬州港项目二期启动，申请延长履约保证金期限。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-02 16:00:00',
    reviewComment: '同意延期至二期履约期满。',
    applicant: '超级管理员',
    applyTime: '2026-07-01 11:00:00'
  },
  {
    id: 11,
    feeId: 5,
    newDueDate: '2026-10-16',
    reason: '地铁项目开标再次推迟，保证金需继续延期。',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '超级管理员',
    applyTime: '2026-07-09 09:00:00'
  },
  {
    id: 12,
    feeId: 26,
    newDueDate: '2027-09-18',
    reason: '国电投光伏运维合同履约期调整，履约保证金申请延期。',
    status: '已驳回',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-01 15:00:00',
    reviewComment: '合同尚未变更，暂不受理延期。',
    applicant: '张伟',
    applyTime: '2026-06-30 11:00:00'
  },
  {
    id: 13,
    feeId: 29,
    newDueDate: '2028-06-30',
    reason: '苏州安防项目进入运维延续期，履约保证金申请延期。',
    status: '已通过',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-03 10:00:00',
    reviewComment: '同意延期至运维期满。',
    applicant: '超级管理员',
    applyTime: '2026-07-02 14:00:00'
  },
  {
    id: 14,
    feeId: 19,
    newDueDate: '2027-12-01',
    reason: '山东功率预测项目履约期延长半年，申请同步延期。',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '张伟',
    applyTime: '2026-07-09 16:00:00'
  },
  {
    id: 15,
    feeId: 13,
    newDueDate: '2026-10-12',
    reason: '再次申请延长履约保证金退还期限，配合项目验收。',
    status: '已驳回',
    reviewer: SUPER_ADMIN_NAME,
    handlerId: SUPER_ADMIN_ID,
    reviewTime: '2026-07-10 10:00:00',
    reviewComment: '验收已完成，应按期退还，不予延期。',
    applicant: '超级管理员',
    applyTime: '2026-07-09 15:00:00'
  }
]

mockFees.push(
  ...Array.from({ length: 15 }, (_, index) => ({
    ...mockFees[index % 15],
    id: index + 31,
    biddingId: (index % 17) + 33,
    // 原写死「区域招投标费用场景N」与 biddingId 对应项目名对不上；项目 33-49 的名称由 bidding.ts
    // 按公式生成，模块顶层反查会撞循环依赖的 TDZ，故不落快照，由 withFeeRefCodes 读取时派生
    biddingName: '',
    feeType: ['招标文件费', '投标保证金', '招标代理费', '履约保证金'][index % 4],
    amount: 1.5 + index * 2.25,
    status: ['待缴纳', '已缴纳', '待回款', '已回款', '已核销'][index % 5],
    dueDate: `2026-08-${String((index % 25) + 1).padStart(2, '0')}`,
    ownerName: ['超级管理员', '张伟', '李娜'][index % 3],
    createTime: `2026-07-${String((index % 10) + 1).padStart(2, '0')} 09:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// ==================== 枚举归一化迁移 ====================
// 费用类型按新字段表定为 招标文件费/投标保证金/招标代理费/履约保证金（推翻此前改名为投标报名费/投标代理费）
const FEE_TYPE_MIGRATE = { 投标报名费: '招标文件费', 投标代理费: '招标代理费' }
// 费用状态迁移：旧(待缴纳/已缴纳/待回款/已回款/已核销)→新(已缴纳/履约中/已申请延期/已回款/已核销/已逾期)
// 保守映射：待缴纳→已缴纳、待回款→已回款；其余保持
const FEE_STATUS_MIGRATE = { 待缴纳: '已缴纳', 待回款: '已回款' }
const isBondFeeType = (t) => t === '投标保证金' || t === '履约保证金'

mockFees.forEach((f, i) => {
  f.feeType = FEE_TYPE_MIGRATE[f.feeType] || f.feeType
  f.status = FEE_STATUS_MIGRATE[f.status] || f.status
  // 为演示新增状态：保证金类的部分「已缴纳」记录展示 履约中 / 已申请延期，个别展示 已逾期
  if (isBondFeeType(f.feeType) && f.status === '已缴纳') {
    if (i % 7 === 3) f.status = '履约中'
    else if (i % 7 === 5) f.status = '已申请延期'
    else if (i % 11 === 9) f.status = '已逾期'
  }
  // 补齐最后更新时间（原仅 createTime）
  if (f.updateTime == null) f.updateTime = f.createTime || nowDateTime()
})

// ==================== 新字段种子补齐 ====================
// 按 id 轮转确定性补值（演示用）；状态/金额类字段的流转规则待定，此处只铺展示样本
// 申请部门存部门档案 id（市场部/销售部/技术部），名称读取时反查
const SEED_DEPT_IDS = [22, 33, 21]
const SEED_INDUSTRY = ['电信', '联通', '邮政', '移动', '中小聚类']
const SEED_PAYERS = ['中城工联', '中工经联人才浙江', '上海共志']
const SEED_PAYEES = [
  ['北京诚公管理咨询有限公司', '中国工商银行'],
  ['中通服项目管理咨询有限公司', '中国建设银行'],
  ['华信咨询设计研究院有限公司', '招商银行']
]
const SEED_PAYOUT_DAYS = ['2026-06-20', '2026-06-25', '2026-07-01', '2026-07-08']
const SEED_INVOICE_DAYS = ['2026-07-20', '2026-07-31', '2026-08-15']
/**
 * 申请状态 → 未确认 / 确认流程中金额
 * - 未提交：都为 0
 * - 已提交 / 审批中（尚未审批通过）：申请金额整笔在「确认流程中」，未确认金额含流程中故同额
 * - 审批通过：流程办结，确认流程中归 0，申请金额留在「未确认」，此后可申请还款/结转
 */
function confirmPatchOf(applyStatus, amount) {
  const a = Math.round((Number(amount) || 0) * 100) / 100
  if (!applyStatus || applyStatus === '未提交') return { unconfirmedAmount: 0, confirmingAmount: 0 }
  if (applyStatus === '审批通过') return { unconfirmedAmount: a, confirmingAmount: 0 }
  return { unconfirmedAmount: a, confirmingAmount: a }
}

// 申请状态与出款状态成对轮转：未审批通过的不会进入财务出款
const SEED_STATUS_PAIRS = [
  ['审批通过', '出款成功'],
  ['审批通过', '财务出款中'],
  ['已提交', '业务单审核中'],
  ['审批中', '业务单审核中'],
  ['未提交', '业务单填写中']
]
mockFees.forEach((f) => {
  const k = f.id
  const [applyStatus, payoutStatus] = SEED_STATUS_PAIRS[k % SEED_STATUS_PAIRS.length]
  const approved = applyStatus === '审批通过'
  Object.assign(f, {
    projectCategory: '投标项目',
    // 投标负责人部门读取时按项目反查，种子不落值
    businessSegment: '',
    businessType: k % 2 ? '业务分包（紧密型）' : '服务外包（支撑型）',
    industryLine: SEED_INDUSTRY[k % SEED_INDUSTRY.length],
    applyDeptId: SEED_DEPT_IDS[k % SEED_DEPT_IDS.length],
    payerUnit: SEED_PAYERS[k % SEED_PAYERS.length],
    payoutDate: SEED_PAYOUT_DAYS[k % SEED_PAYOUT_DAYS.length],
    expectedRefundDate: isBondFeeType(f.feeType) ? f.currentDueDate || f.originalDueDate : null,
    // 账号清单单行，金额即原申请金额，使「申请金额 = 账号金额合计」在种子上也成立
    accounts: [
      {
        accountName: SEED_PAYEES[k % SEED_PAYEES.length][0],
        bankName: SEED_PAYEES[k % SEED_PAYEES.length][1],
        branchName: `${SEED_PAYEES[k % SEED_PAYEES.length][1]}北京分行营业部`,
        accountNo: `6222${String(100000000000 + k * 7919).slice(-12)}`,
        amount: Number(f.amount) || 0,
        payeeType: '企业',
        isBasicAccount: k % 4 ? '是' : '否',
        payRemark: k % 3 ? '' : `${f.feeType}款`
      }
    ],
    // 招标代理费演示承诺开票日（出款时间后一个月左右）
    promisedInvoiceDate:
      f.feeType === '招标代理费' ? SEED_INVOICE_DAYS[k % SEED_INVOICE_DAYS.length] : null,
    remark: '',
    attachments: [],
    applyStatus,
    payoutStatus,
    approveTime: approved ? f.createTime : null,
    transferFeeType: '',
    transferredAmount: 0,
    lastTransferTime: null,
    repaidAmount: 0,
    lastRepayTime: null,
    // 金额口径见 confirmPatchOf：已提交未审批通过 → 全额在确认流程中；审批通过 → 转为未确认；草稿为 0
    ...confirmPatchOf(applyStatus, f.amount)
  })
})

// 已提交的履约保证金选了合同时须为本项目已生效、客户一致的合同（见 assertBondContract）：
// 轮转出来的已提交样本原挂在无合同/未中标项目上，改挂到有已生效合同的项目；
// 合同只属履约保证金，其他类型（含沿用模板带来的值）一律清空
const SEED_BOND_CONTRACT = {
  13: [3, 52, '苏州园区智慧安防建设合同'],
  38: [17, 54, '冀北储能电站管理系统建设合同'],
  42: [28, 55, '国电投上海光伏运维平台建设合同']
}
mockFees.forEach((f) => {
  const hit = SEED_BOND_CONTRACT[f.id]
  if (hit) {
    Object.assign(f, {
      biddingId: hit[0],
      biddingName: '',
      contractId: hit[1],
      contractName: hit[2]
    })
  }
  if (f.feeType !== '履约保证金') Object.assign(f, { contractId: null, contractName: '' })
})

// ==================== 已出款演示种子（审批通过 + 出款成功） ====================
// 四种费用各 5 条，供还款 / 转化 / 报销 / 延期等「出款成功后才能操作」的入口演示。
// 放在状态轮转之后，否则 applyStatus/payoutStatus 会被按 id 轮转覆盖；
// 项目避开已作废的（1/2/13/25，作废项目下费用不可操作）；履约保证金一律挂本项目已生效、客户一致的合同。
// 每条 [费用类型, 招投标id, 项目名, 合同id, 合同名, 金额, 预计回款时间, 出款时间]
// 合同取 contract.ts 里 biddingId 指向本项目的合同（延期申请会按项目校验关联合同）
const C3 = '南方电网广东配网自动化建设框架合同'
const C5 = '华能山东风电场运维支撑服务框架合同'
const C52 = '苏州园区智慧安防建设合同'
const C23 = '国网上海电力储能电站接入订单合同'
const C53 = '扬州港智慧调度系统建设合同'
const SEED_PAID_OUT = [
  ['招标文件费', 8, '扬州港智慧港口调度系统', null, '', 1000, null, '2026-07-02'],
  ['招标文件费', 4, '南京地铁5号线综合监控系统集成', null, '', 1800, null, '2026-07-06'],
  ['招标文件费', 9, '国能江苏火电厂智能燃料管控系统', null, '', 1200, null, '2026-07-10'],
  ['招标文件费', 15, '国网山东新能源功率预测系统', null, '', 800, null, '2026-07-15'],
  ['招标文件费', 21, '中广核核电站辐射监测数据平台', null, '', 1500, null, '2026-07-20'],
  ['投标保证金', 8, '扬州港智慧港口调度系统', null, '', 180000, '2026-12-20', '2026-07-03'],
  ['投标保证金', 4, '南京地铁5号线综合监控系统集成', null, '', 420000, '2026-12-28', '2026-07-08'],
  ['投标保证金', 11, '江苏电网调度自动化系统升级', null, '', 260000, '2027-01-10', '2026-07-12'],
  ['投标保证金', 16, '华电湖北水电站群集中监控系统', null, '', 380000, '2027-01-18', '2026-07-18'],
  ['投标保证金', 27, '三峡能源陆上风电集控中心建设', null, '', 500000, '2027-02-05', '2026-07-22'],
  ['招标代理费', 3, '苏州园区智慧安防项目', null, '', 26000, null, '2026-07-04'],
  ['招标代理费', 5, '省人民医院智慧病房信息化建设', null, '', 52000, null, '2026-07-09'],
  ['招标代理费', 12, '大唐淮南电厂智慧安全管控平台', null, '', 31000, null, '2026-07-14'],
  ['招标代理费', 21, '中广核核电站辐射监测数据平台', null, '', 40000, null, '2026-07-19'],
  ['招标代理费', 17, '国网冀北张家口储能电站管理系统', null, '', 24000, null, '2026-07-24'],
  ['履约保证金', 12, '大唐淮南电厂智慧安全管控平台', 3, C3, 280000, '2027-03-10', '2026-07-05'],
  ['履约保证金', 15, '国网山东新能源功率预测系统', 5, C5, 300000, '2027-03-20', '2026-07-11'],
  // 原挂 合同8（未提交）/ 合同13（已提交）/ 无合同，不符合「已签合同」规则，改挂已生效合同
  ['履约保证金', 3, '苏州园区智慧安防项目', 52, C52, 260000, '2027-04-01', '2026-07-16'],
  ['履约保证金', 30, '中核西南院实验室能源计量系统', 23, C23, 210000, '2027-04-15', '2026-07-21'],
  ['履约保证金', 8, '扬州港智慧港口调度系统', 53, C53, 200000, '2027-05-08', '2026-07-25'],
  // 超期反馈演示：预计回款时间已过、未还的保证金（追加在末尾，不改既有种子 id）
  ['投标保证金', 9, '国能江苏火电厂智能燃料管控系统', null, '', 150000, '2026-09-30', '2026-06-28'],
  ['投标保证金', 21, '中广核核电站辐射监测数据平台', null, '', 230000, '2026-10-15', '2026-07-01'],
  ['履约保证金', 12, '大唐淮南电厂智慧安全管控平台', 3, C3, 180000, '2026-10-25', '2026-06-30']
]
const seedPaidOutBaseId = Math.max(...mockFees.map((f) => f.id)) + 1
SEED_PAID_OUT.forEach(
  ([feeType, biddingId, biddingName, contractId, contractName, amount, due, payoutDate], i) => {
    const k = seedPaidOutBaseId + i
    // 以同类型首条种子为模板，继承其余展示字段，再覆盖本条差异
    const tpl = mockFees.find((f) => f.feeType === feeType) || mockFees[0]
    const payee = SEED_PAYEES[k % SEED_PAYEES.length]
    const createTime = `${payoutDate} 09:30:00`
    mockFees.push({
      ...tpl,
      id: k,
      biddingId,
      biddingName,
      contractId,
      contractName,
      feeType,
      amount,
      payDate: payoutDate,
      originalDueDate: due,
      currentDueDate: due,
      expectedRefundDate: due,
      status: isBondFeeType(feeType) ? (i % 2 ? '履约中' : '已缴纳') : '已核销',
      // 展示字段按本条重算，不沿用模板
      businessType: k % 2 ? '业务分包（紧密型）' : '服务外包（支撑型）',
      industryLine: SEED_INDUSTRY[k % SEED_INDUSTRY.length],
      attachments: [],
      refundDate: null,
      refundAmount: null,
      applyDeptId: SEED_DEPT_IDS[k % SEED_DEPT_IDS.length],
      payerUnit: SEED_PAYERS[k % SEED_PAYERS.length],
      payoutDate,
      accounts: [
        {
          ...tpl.accounts[0],
          accountName: payee[0],
          bankName: payee[1],
          branchName: `${payee[1]}北京分行营业部`,
          accountNo: `6222${String(100000000000 + k * 7919).slice(-12)}`,
          amount,
          payRemark: `${feeType}款`
        }
      ],
      promisedInvoiceDate:
        feeType === '招标代理费' ? SEED_INVOICE_DAYS[k % SEED_INVOICE_DAYS.length] : null,
      applyStatus: '审批通过',
      payoutStatus: '出款成功',
      approveTime: createTime,
      createTime,
      updateTime: createTime,
      ...confirmPatchOf('审批通过', amount)
    })
  }
)

{
  const applyPayout = {
    未提交: '业务单填写中',
    已提交: '业务单审核中',
    审批中: '财务出款中',
    审批通过: '财务出款中',
    已驳回: '业务单填写中'
  }
  let nextId = Math.max(...mockFees.map((fee) => fee.id)) + 1
  for (const applyStatus of Object.keys(applyPayout)) {
    const matching = mockFees.filter((fee) => fee.applyStatus === applyStatus)
    const template = matching[0] || mockFees[0]
    for (let index = matching.length; index < 10; index++) {
      const id = nextId++
      const amount = 1200 + id * 137
      const payoutStatus = applyPayout[applyStatus]
      mockFees.push({
        ...template,
        id,
        code: '',
        biddingId: 3 + (id % 30),
        biddingName: '',
        feeType: ['招标文件费', '投标保证金', '招标代理费', '履约保证金'][id % 4],
        amount,
        applyStatus,
        payoutStatus,
        // 审核通过时间只在审批通过后才有：审批中的申请尚未通过，不能带通过时间
        approveTime: applyStatus === '审批通过' ? '2026-10-15 14:00:00' : null,
        accounts: (template.accounts || []).map((account) => ({ ...account, amount })),
        attachments: (template.attachments || []).map((attachment) => ({ ...attachment })),
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 14:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 14:00:00`,
        ...confirmPatchOf(applyStatus, amount)
      })
    }
  }
  for (const payoutStatus of [
    '业务单填写中',
    '业务单审核中',
    '财务出款中',
    '出款成功',
    '无需出款',
    '已终止'
  ]) {
    const matching = mockFees.filter((fee) => fee.payoutStatus === payoutStatus)
    const target = 10
    const template = matching[0] || mockFees[0]
    for (let index = matching.length; index < target; index++) {
      const id = nextId++
      const applyStatus =
        payoutStatus === '业务单填写中'
          ? '未提交'
          : payoutStatus === '业务单审核中'
            ? '已提交'
            : '审批通过'
      const amount = 1800 + id * 113
      mockFees.push({
        ...template,
        id,
        code: '',
        biddingId: 3 + (id % 30),
        biddingName: '',
        amount,
        applyStatus,
        payoutStatus,
        accounts: (template.accounts || []).map((account) => ({ ...account, amount })),
        attachments: (template.attachments || []).map((attachment) => ({ ...attachment })),
        createTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 15:00:00`,
        updateTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 15:00:00`,
        ...confirmPatchOf(applyStatus, amount)
      })
    }
  }
  const terminatedTemplate = mockFees.find((fee) => fee.applyStatus === '审批通过') || mockFees[0]
  while (mockFees.filter((fee) => fee.payoutStatus === '已终止').length < 10) {
    const id = nextId++
    const amount = 2100 + id * 109
    mockFees.push({
      ...terminatedTemplate,
      id,
      code: '',
      biddingId: 3 + (id % 30),
      biddingName: '',
      feeType: '投标保证金',
      amount,
      applyStatus: '审批通过',
      payoutStatus: '已终止',
      accounts: (terminatedTemplate.accounts || []).map((account) => ({ ...account, amount })),
      attachments: (terminatedTemplate.attachments || []).map((attachment) => ({ ...attachment })),
      createTime: '2026-10-18 15:00:00',
      updateTime: '2026-10-18 15:00:00',
      ...confirmPatchOf('审批通过', amount)
    })
  }
}

// 履约保证金延期月报、季报演示。以合同 ID 和原回款日定位已出款费用，按审批时间排列。
const SEED_BOND_EXTENSIONS = {
  '3:2027-03-10': [
    ['2026-08-11', '2027-03-25', '张伟', '现场联调窗口调整，配合新验收计划顺延。'],
    ['2026-09-14', '2027-04-20', '张伟', '安全管控平台增加试运行周期。'],
    ['2026-10-10', '2027-05-15', '张伟', '业主调整了安全验收批次。'],
    ['2026-10-28', '2027-06-05', '张伟', '补充设备联动测试，需等待联合验收。']
  ],
  '5:2027-03-20': [
    ['2026-08-19', '2027-04-02', '李娜', '需补齐新能源场站的历史数据后开展验收。'],
    ['2026-09-18', '2027-04-30', '李娜', '功率预测指标考核增加一个数据采集周期。'],
    ['2026-10-13', '2027-05-20', '李娜', '新增场站接入安排延后，考核周期同步后移。'],
    ['2026-10-29', '2027-06-18', '李娜', '联合验收时间已按客户复函调整。']
  ],
  '52:2027-04-01': [
    ['2026-08-25', '2027-04-21', '王强', '园区分批移交，需等待最后一批点位核验。'],
    ['2026-09-22', '2027-05-18', '王强', '新增门禁点位需纳入统一验收。'],
    ['2026-10-15', '2027-06-02', '王强', '弱电联调延后，等待第三方检测结果。'],
    ['2026-10-30', '2027-06-25', '王强', '园区安排统一办理验收和退款。']
  ],
  '23:2027-04-15': [
    ['2026-08-27', '2027-05-05', '陈晨', '实验室设备分批到场，调整计量验收安排。'],
    ['2026-09-24', '2027-05-30', '陈晨', '仪表校准资料需随最终验收文件归档。'],
    ['2026-10-19', '2027-06-30', '陈晨', '实验室停机窗口变更，复测工作顺延。'],
    ['2026-10-27', '2027-07-20', '陈晨', '附加计量回路需完成多工况复测。']
  ],
  '53:2027-05-08': [
    ['2026-08-31', '2027-05-31', '张伟', '港口生产窗口缩短，调度系统切换推迟。'],
    ['2026-09-28', '2027-06-21', '张伟', '港区分阶段试运行，需延长考核期。'],
    ['2026-10-21', '2027-07-18', '张伟', '跨码头调度接口按新排期联调。'],
    ['2026-10-26', '2027-08-12', '张伟', '港区新增高峰工况验收，退还手续随验收后移。']
  ]
}

let nextExtId = Math.max(...mockExtensions.map((extension) => extension.id)) + 1
for (const fee of mockFees) {
  if (fee.id < seedPaidOutBaseId || fee.feeType !== '履约保证金' || fee.payoutStatus !== '出款成功')
    continue
  const extensions = SEED_BOND_EXTENSIONS[`${fee.contractId}:${fee.originalDueDate}`] ?? []
  for (const [approvedOn, newDueDate, applicant, reason] of extensions) {
    const reviewTime = `${approvedOn} 15:30:00`
    mockExtensions.push({
      id: nextExtId++,
      feeId: fee.id,
      oldDueDate: fee.expectedRefundDate,
      newDueDate,
      reason,
      contractId: fee.contractId,
      contractName: fee.contractName,
      status: '已通过',
      reviewer: SUPER_ADMIN_NAME,
      handlerId: SUPER_ADMIN_ID,
      reviewTime,
      reviewComment: '同意按调整后的回款计划延期。',
      applicant,
      // 只在姓名唯一时补编号，重名取首个会把延期单归到同名的另一个人
      applicantId: uniqueUserIdByName(applicant),
      applyTime: `${approvedOn} 09:30:00`
    })
    fee.expectedRefundDate = newDueDate
    fee.currentDueDate = newDueDate
    fee.updateTime = reviewTime
  }
}

// 已出款且未回款的履约保证金，由扫描器生成单笔超期反馈待办。
const performanceBondReminderFees = mockFees.filter(
  (fee) =>
    fee.id >= seedPaidOutBaseId &&
    fee.feeType === '履约保证金' &&
    SEED_BOND_EXTENSIONS[`${fee.contractId}:${fee.originalDueDate}`]
)
const reminderFeeBaseId = Math.max(...mockFees.map((fee) => fee.id)) + 1
for (let index = 0; index < 10; index++) {
  const template = performanceBondReminderFees[index % performanceBondReminderFees.length]
  const id = reminderFeeBaseId + index
  const amount = 55000 + index * 17000
  const daysOverdue = 3 + index * 5
  const due = relativeDateTime(-daysOverdue).slice(0, 10)
  const payoutDate = relativeDateTime(-daysOverdue - 60).slice(0, 10)
  const createTime = `${payoutDate} 09:30:00`
  mockFees.push({
    ...template,
    id,
    code: '',
    applicant: '超级管理员',
    applicantId: 1,
    amount,
    accounts: template.accounts.map((account) => ({ ...account, amount })),
    status: '已逾期',
    payDate: payoutDate,
    payoutDate,
    originalDueDate: due,
    currentDueDate: due,
    expectedRefundDate: due,
    approveTime: createTime,
    createTime,
    updateTime: createTime,
    ...confirmPatchOf('审批通过', amount)
  })
}

// 业务编号补齐（FY-年月-流水-校验位）
stampBizCode(mockFees, 'fee')

// 按种子最大 id 续号（已出款演示种子追加在 45 之后）
let nextFeeId = Math.max(...mockFees.map((f) => f.id)) + 1

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/**
 * 给费用记录补关联实体业务编号：招投标项目 / 合同
 *
 * 读取时派生而非落种子快照：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，
 * 反查恒等于现值。返回浅拷贝，不把派生字段写回 mockFees 种子。
 */
/** 关联项目名称：按 biddingId 实时派生（改名即时跟随），反查不到（项目已删）才回落快照 */
function feeBiddingName(f) {
  return getBiddingNameByIdMock(Number(f?.biddingId)) || f?.biddingName || ''
}

/** 费用审计实体名「项目名-费用类型」：项目名走实时派生，种子 31-45 无快照也不会落成「-xx费」 */
function feeAuditName(f) {
  return `${feeBiddingName(f)}-${f?.feeType ?? ''}`
}

/** 日志明细值转文本：空值归一为空串，数字按千分位 */
const auditText = (v) =>
  v == null || v === '' ? '' : typeof v === 'number' ? v.toLocaleString() : String(v)

/**
 * 费用上的申请/审批动作日志：明细 = 申请单字段（extra，手工列出）+ 费用记录字段前后差异。
 * 申请单（还款/结转/转化/延期等）不是登记实体，其状态、金额、意见只能手工列行
 * @param fee 费用记录（动作后）
 * @param before 动作前费用拷贝
 * @param summary 摘要
 * @param extra 申请单明细 [field, label, before, after]
 */
function logFeeAction(fee, before, summary, extra = []) {
  const rows = extra
    .map(([field, label, b, a]) => ({ field, label, before: auditText(b), after: auditText(a) }))
    .filter((r) => r.before !== r.after)
  // updateTime 每次动作都变，不出行
  const feeRows = diffFields('biddingFee', before, { ...fee, updateTime: before.updateTime })
  recordAudit({
    entityType: 'biddingFee',
    entityId: fee.id,
    entityName: feeAuditName(fee),
    action: 'action',
    summary,
    changes: [...rows, ...feeRows]
  })
}

// 超期反馈模块取数 / 记日志：只在其函数体内调用，顶层注入不触发求值
bindFeeOverdueSource({ getFees: () => mockFees, biddingName: feeBiddingName })
bindBondOverdueReportSource({
  getFees: () => mockFees,
  getExtensions: () => mockExtensions,
  biddingName: feeBiddingName,
  getDetail: feeReportDetail
})

registerReminderCustomerResolver(
  ['biddingFeeInvoice', 'biddingFeeRefund', 'biddingFeeOverdue'],
  (reminder) => {
    const fee = mockFees.find((item) => item.id === Number(reminder.sourceId))
    if (!fee?.biddingId) return ''
    try {
      return getBiddingDetailMock(Number(fee.biddingId))?.customerName || ''
    } catch {
      return ''
    }
  }
)

/**
 * 草稿保存日志：草稿存在 Map 里不在登记表内，按 specs 手工比对前后草稿
 * @param specs [field, label, getter(draft)]；旧草稿不存在时前值按空
 */
function logFeeDraft(fee, summary, prev, next, specs) {
  const changes = specs
    .map(([field, label, get]) => ({
      field,
      label,
      before: prev ? auditText(get(prev)) : '',
      after: auditText(get(next))
    }))
    .filter((r) => r.before !== r.after)
  recordAudit({
    entityType: 'biddingFee',
    entityId: fee.id,
    entityName: feeAuditName(fee),
    action: 'update',
    summary: changes.length ? summary : `${summary}（内容无变化）`,
    changes
  })
}

/** 附件数组 → 文件名拼接 */
const fileNames = (list) => (list || []).map((f) => f.name).join('、')
/** 明细行含税金额合计 */
const itemsTotal = (items) =>
  Math.round((items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0) * 100) / 100

function withFeeRefCodes(f) {
  if (!f) return f
  return {
    ...f,
    biddingName: feeBiddingName(f),
    biddingCode: getBiddingCodeByIdMock(f.biddingId),
    contractCode: getContractCodeByIdMock(f.contractId),
    // 投标负责人部门按关联项目实时反查（改派负责人/部门改名即时跟随），项目已删回退存量值
    businessSegment: findBiddingSafe(f.biddingId)?.ownerDeptName ?? f.businessSegment ?? '',
    // 投标结果实时反查：转化菜单按是否中标启用（开标结果可改，不落快照）
    biddingResult: biddingResultOf(f.biddingId),
    // 申请部门名称按 id 实时反查（部门改名即时跟随）；收款账户由账号清单帐户名拼接
    applyDeptName: getDepartmentNameByIdMock(f.applyDeptId),
    payeeAccount: (f.accounts || [])
      .map((a) => a.accountName)
      .filter(Boolean)
      .join('、')
  }
}

// 费用申请表单可写键：其余（状态、审核时间、结转/还款/确认金额等）由系统维护，不接受前端回传
const FEE_WRITABLE_KEYS = [
  'biddingId',
  'feeType',
  'payoutDate',
  'promisedInvoiceDate',
  'expectedRefundDate',
  'contractId',
  'applyDeptId',
  'remark',
  'attachments'
]

const AGENCY_FEE_TYPE = '招标代理费'

/** 今天（本地日期 YYYY-MM-DD），日期下限校验用 */
function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * 招标代理费提交后给发起人生成「承诺提供发票」提醒待办，截止为承诺日 18:00；
 * 同一费用只保留一条待处理待办（重复提交不重复派发）
 */
function remindPromisedInvoice(fee) {
  if (fee.feeType !== AGENCY_FEE_TYPE || !fee.promisedInvoiceDate) return
  if (findReminderBySourceMock('biddingFeeInvoice', fee.id)) return
  addReminderMock({
    type: '费用处理',
    content: `招标代理费「${fee.code}」承诺 ${fee.promisedInvoiceDate} 提供发票，请按时跟进`,
    project: feeBiddingName(fee),
    deadline: `${fee.promisedInvoiceDate} 18:00`,
    assigner: '系统提醒',
    // 认人只按编号：费用记录的申请人编号；只记了姓名的存量按唯一姓名回填，重名不猜人
    assigneeId: fee.applicantId ?? uniqueUserIdByName(fee.applicant),
    assigneeName: fee.applicant,
    priority: 'medium',
    path: '/bidding/fee',
    sourceType: 'biddingFeeInvoice',
    sourceId: fee.id,
    sourceTodoId: fee.id
  })
}

mockFees
  .filter((fee) => fee.feeType === AGENCY_FEE_TYPE && fee.applyStatus === '审批通过')
  .slice(0, 8)
  .forEach((fee, index) => {
    fee.promisedInvoiceDate =
      fee.promisedInvoiceDate || `2026-12-${String(index + 5).padStart(2, '0')}`
    remindPromisedInvoice(fee)
  })

/** 本项目关联的某份合同（不存在或不属于本项目返回 undefined） */
function projectContract(biddingId, contractId) {
  if (!biddingId || contractId == null) return undefined
  return getContractListMock({ biddingId, page: 1, pageSize: 9999 }).list.find(
    (x) => x.id === Number(contractId)
  )
}

/** 取招投标项目详情（含 ownerDeptName 派生），不存在返回 null 而不抛错 */
function findBiddingSafe(id) {
  try {
    return getBiddingDetailMock(Number(id))
  } catch {
    return null
  }
}

/** 关联项目当前投标结果（未登记或项目已删返回空串） */
function biddingResultOf(id) {
  return findBiddingSafe(id)?.bidResult || ''
}

/**
 * 费用申请保存归一：可写键白名单 + 账号清单归一 + 申请金额按账号金额重算 +
 * 投标负责人部门/出款单位/行业线取关联项目（负责人部门 / 投标单位 / 行业线）
 * @param data 前端提交数据
 * @param base 编辑时的原记录（新建为 {}）
 */
function normalizeFeeSave(data, base = {}) {
  const out = {}
  FEE_WRITABLE_KEYS.forEach((k) => {
    if (k in data) out[k] = data[k]
  })
  // 未回传的键沿用原记录（编辑时局部提交不应把已有值清空）
  const pick = (k) => (k in out ? out[k] : base[k])
  const toId = (v) => (v == null || v === '' ? null : Number(v))
  out.biddingId = toId(pick('biddingId'))
  out.applyDeptId = toId(pick('applyDeptId'))
  out.feeType = pick('feeType') || ''
  out.payoutDate = pick('payoutDate') || null
  // 预计回款时间只属于投标保证金/履约保证金，改成其它费用类型时清空
  out.expectedRefundDate = isBondFeeType(out.feeType) ? pick('expectedRefundDate') || null : null
  // 承诺提供发票时间只属于招标代理费，改成其它费用类型时清空
  out.promisedInvoiceDate =
    out.feeType === AGENCY_FEE_TYPE ? pick('promisedInvoiceDate') || null : null
  // 关联合同：仅履约保证金可选，且须为本项目关联的合同（一个项目可关联多份）；
  // 未选的履约保证金归项目首份合同汇总
  out.contractId = out.feeType === '履约保证金' ? toId(pick('contractId')) : null
  if (out.contractId != null) {
    const c = projectContract(out.biddingId, out.contractId)
    if (!c) throw new Error('关联合同须为本投标项目下的合同')
    out.contractName = c.name
  } else {
    out.contractName = ''
  }
  out.remark = String(out.remark ?? base.remark ?? '')
  out.attachments = Array.isArray(out.attachments) ? out.attachments : base.attachments || []
  const accounts = Array.isArray(data.accounts) ? data.accounts : base.accounts || []
  out.accounts = accounts.map((a) => ({
    accountName: String(a.accountName || '').trim(),
    bankName: a.bankName || '',
    branchName: String(a.branchName || '').trim(),
    accountNo: String(a.accountNo || '').trim(),
    amount: Math.max(0, Number(a.amount) || 0),
    payeeType: a.payeeType || '',
    // 是否基本户默认「是」；打款备注限 100 字
    isBasicAccount: a.isBasicAccount === '否' ? '否' : '是',
    payRemark: String(a.payRemark || '')
      .trim()
      .slice(0, 100)
  }))
  // 申请金额 = 账号金额合计（按分取整避免浮点尾差）
  out.amount = Math.round(out.accounts.reduce((s, a) => s + a.amount * 100, 0)) / 100
  const bidding = out.biddingId ? findBiddingSafe(out.biddingId) : null
  Object.assign(out, {
    biddingName: bidding?.name || base.biddingName || '',
    businessSegment: bidding ? bidding.ownerDeptName || '' : base.businessSegment || '',
    payerUnit: bidding ? bidding.bidderUnit || '' : base.payerUnit || '',
    industryLine: bidding ? bidding.industryLine || '' : base.industryLine || '',
    // 项目已删时沿用原记录的值
    ...(bidding
      ? projectTypesOf(bidding)
      : { projectCategory: base.projectCategory || '', businessType: base.businessType || '' })
  })
  return out
}

/**
 * 履约保证金提交校验：关联合同选填（未选归项目首份合同汇总）；选了则须为本项目已签
 * （审批通过 / 扫描件已归档）合同、客户与项目客户一致。
 * 草稿保存不校验（允许分次填写）；转化拆出的履约保证金不走此入口（转化弹窗不选合同）
 */
function assertBondContract(r) {
  if (r.contractId == null) return
  const c = projectContract(r.biddingId, r.contractId)
  if (!c) throw new Error('关联合同须为本投标项目下的合同')
  if (!EFFECTIVE_STATUSES.includes(c.status))
    throw new Error('关联合同须为已签订（审批通过）的合同')
  // 作废/终止审批中的合同即将失效，与合同模块「不能再被新挂靠」同口径
  if (DYING_PENDING_ACTIONS.includes(c.pendingAction || ''))
    throw new Error(`关联合同${c.pendingAction}，不能作为履约保证金的关联合同`)
  const bidding = findBiddingSafe(r.biddingId)
  if (bidding && bidding.customerId == null) throw new Error('投标项目未填写所属客户')
  if (bidding && Number(c.customerId) !== Number(bidding.customerId))
    throw new Error('关联合同的客户须与投标项目的所属客户一致')
}

/**
 * 项目类别 / 业务类型：申请时从关联项目带出。
 * 项目类别取投标项目的项目类型；业务类型取来源商机的项目类型（支撑型 / 紧密型），独立新建的项目无来源商机时为空
 */
const BUSINESS_TYPE_OF = { 1: '服务外包（支撑型）', 2: '业务分包（紧密型）' }
function projectTypesOf(bidding) {
  if (!bidding) return { projectCategory: '', businessType: '' }
  let opp = null
  try {
    opp = bidding.opportunityId ? getOpportunityDetailMock(bidding.opportunityId) : null
  } catch {
    opp = null
  }
  const types = Array.isArray(opp?.businessTypes) ? opp.businessTypes : []
  return {
    projectCategory: bidding.projectType || '',
    businessType: types
      .map((t) => BUSINESS_TYPE_OF[Number(t)])
      .filter(Boolean)
      .join('、')
  }
}

/** 提交校验：与表单必填同口径（费用类型/出款单位/出款时间/行业线 + 账号清单） */
function assertFeeSubmittable(r) {
  if (!r.biddingId) throw new Error('请选择投标项目')
  if (!r.feeType) throw new Error('费用类型不能为空')
  if (!r.payerUnit) throw new Error('出款单位不能为空（关联项目未填写投标单位）')
  if (!r.payoutDate) throw new Error('出款时间不能为空')
  if (r.payoutDate < todayStr()) throw new Error('出款时间只能选择当日及以后')
  if (isBondFeeType(r.feeType)) {
    if (!r.expectedRefundDate) throw new Error('预计回款时间不能为空')
    if (r.expectedRefundDate < todayStr()) throw new Error('预计回款时间只能选择当日及以后')
  }
  if (r.feeType === AGENCY_FEE_TYPE) {
    if (!r.promisedInvoiceDate) throw new Error('承诺提供发票时间不能为空')
    if (r.promisedInvoiceDate < todayStr()) throw new Error('承诺提供发票时间只能选择当日及以后')
  }
  if (!r.industryLine) throw new Error('行业线不能为空（关联项目未填写行业线）')
  if (r.feeType === '履约保证金') assertBondContract(r)
  // 整行空白的账号行不计入（与前端提交前剔除空行同口径）
  const filled = r.accounts.filter(
    (a) => a.accountName || a.bankName || a.branchName || a.accountNo || a.amount > 0 || a.payeeType
  )
  if (!filled.length) throw new Error('账号清单至少填写一条')
  if (
    filled.some(
      (a) => !a.accountName || !a.bankName || !a.branchName || !a.accountNo || !(a.amount > 0)
    )
  )
    throw new Error('账号的帐户、总行、开户行、银行账号、金额（大于 0）须填写完整')
  if (filled.some((a) => !a.payeeType)) throw new Error('收款对象不能为空')
  if (filled.some((a) => !FEE_PAYEE_TYPE_OPTIONS.includes(a.payeeType)))
    throw new Error('收款对象只能选择个人或企业')
  if (!(r.amount > 0)) throw new Error('申请金额必须大于 0')
}

/**
 * 按招投标项目汇总履约保证金（元）：一个项目可有多条（补缴/延期），全部计入。
 * 口径是「合同约定的保证金额」而非未退余额，故不排除已回款/已核销记录。
 * 无项目或无记录返回 0。
 */
/**
 * 汇总履约保证金（元）。一个项目可关联多份收入合同，按费用指定的合同计：
 * - 只传 biddingId：项目下全部履约保证金
 * - 传 opts.contractId：只计指定了该合同的费用；opts.isPrimary=true 时再加上未指定合同的费用（归项目首份合同）
 * - opts.projectContractIds：本项目关联的合同 id；费用指定的合同不在其中（存量错挂）按未指定处理
 * 已作废的费用记录是录错/撤销的留痕，不计入
 */
export function sumPerformanceBondByBiddingMock(biddingId, opts = {}) {
  if (!biddingId) return 0
  const { contractId = null, isPrimary = false, projectContractIds = null } = opts
  const ownerOf = (f) =>
    f.contractId != null &&
    (!projectContractIds || projectContractIds.includes(Number(f.contractId)))
      ? Number(f.contractId)
      : null
  return mockFees
    .filter((f) => f.feeType === '履约保证金' && Number(f.biddingId) === Number(biddingId))
    .filter((f) => deriveVoidState('fee', f.id).voidStatus !== '已作废')
    .filter((f) => {
      if (contractId == null) return true
      const owner = ownerOf(f)
      return owner != null ? owner === Number(contractId) : isPrimary
    })
    .reduce((sum, f) => sum + (Number(f.amount) || 0), 0)
}

/** 时间值归一为 YYYY-MM-DD（兼容「2026-06-20 10:30:00」与「2026/10/5 9:03:00」），空值返回空串 */
function ymdOf(v) {
  const m = String(v || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 费用列表 */
export function getFeeListMock(params = {}) {
  const {
    code,
    biddingId,
    biddingName,
    feeType,
    status,
    applyStatus,
    payoutStatus,
    applyDeptId,
    industryLine,
    applicantId,
    payerUnit,
    payeeAccount,
    voidStatus,
    splitType,
    applyStart,
    applyEnd,
    approveStart,
    approveEnd,
    refundStart,
    refundEnd,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = mockFees.filter((fee) => {
    try {
      return currentUserCanAccessData(getBiddingDetailMock(fee.biddingId)?.ownerId)
    } catch {
      return false
    }
  })
  if (code) list = list.filter((f) => matchBizCode(f.code, code))
  // biddingId 精确匹配：项目详情按它取本项目费用。用 biddingName 模糊匹配会把
  // 「XX项目二期」的费用也带进「XX项目」，行级编辑/删除就会打到别的项目上。
  // 用真值守卫而非 != null：空串也能过 != null 且 Number('') 为 0，会让列表静默变空；
  // 项目 id 恒 ≥ 1，不需要为 0 留口，与同函数其余筛选项口径一致
  if (biddingId) list = list.filter((f) => Number(f.biddingId) === Number(biddingId))
  // 项目名按 biddingId 实时派生（见 withFeeRefCodes），筛选必须基于派生名，不能读种子快照
  if (biddingName) {
    list = list.filter((f) =>
      (getBiddingNameByIdMock(Number(f.biddingId)) || f.biddingName || '').includes(biddingName)
    )
  }
  if (feeType) list = list.filter((f) => f.feeType === feeType)
  if (status) list = list.filter((f) => f.status === status)
  if (applyStatus) list = list.filter((f) => f.applyStatus === applyStatus)
  if (payoutStatus) list = list.filter((f) => f.payoutStatus === payoutStatus)
  if (applyDeptId) list = list.filter((f) => Number(f.applyDeptId) === Number(applyDeptId))
  // 行业线 / 出款单位按列表展示值（申请保存时取自关联项目落库）筛选，保证所见即所筛
  if (industryLine) list = list.filter((f) => f.industryLine === industryLine)
  // 发起人按所选人员的人员档案编号精确匹配（D83），缺编号的历史记录不命中，非法编号按未选处理
  const wantedApplicant = parsePersonIdParam(applicantId)
  if (wantedApplicant != null) {
    list = list.filter((f) => samePersonId(f.applicantId, wantedApplicant))
  }
  if (payerUnit) list = list.filter((f) => String(f.payerUnit || '').includes(payerUnit))
  // 收款账户按账号清单的帐户名模糊匹配（列表「收款账户」即各帐户名拼接）
  if (payeeAccount) {
    list = list.filter((f) =>
      (f.accounts || []).some((a) => String(a.accountName || '').includes(payeeAccount))
    )
  }
  if (voidStatus) list = list.filter((f) => deriveVoidState('fee', f.id).voidStatus === voidStatus)
  // 拆分类型读取时按 sourceFeeId 派生（拆分关系唯一真相在拆出费用的 sourceFeeId 上）
  if (splitType) {
    const parents = splitParentIds()
    list = list.filter((f) => splitTypeOf(f, parents) === splitType)
  }
  // 日期区间（含起止当日）：存量时间为「YYYY-MM-DD HH:mm:ss」，运行时为 toLocaleString 的「YYYY/M/D H:mm:ss」，统一归一后比较
  const inRange = (v, start, end) => {
    const d = ymdOf(v)
    if (!d) return false
    return (!start || d >= start) && (!end || d <= end)
  }
  if (applyStart || applyEnd) list = list.filter((f) => inRange(f.createTime, applyStart, applyEnd))
  if (approveStart || approveEnd) {
    list = list.filter((f) => inRange(f.approveTime, approveStart, approveEnd))
  }
  if (refundStart || refundEnd) {
    list = list.filter((f) => inRange(f.expectedRefundDate, refundStart, refundEnd))
  }
  // 关联编号只对当页记录派生，避免整表反查
  const paged = paginate(list, page, pageSize)
  // 作废状态读取时派生（费用不提供删除，作废后保留留痕）
  paged.list = paged.list.map((f) => ({
    ...withFeeRefCodes(f),
    ...deriveVoidState('fee', f.id),
    ...splitInfoOf(f),
    ...deriveFeeOverdue(f)
  }))
  return paged
}

/**
 * 转化申请被驳回的拆出费用只留痕：显式拦截，不依赖「可用额度为 0」间接挡住
 * （还款 / 结转 / 转化 / 报销经 assertNotTerminating 调用，延期单独调用）
 */
function assertNotRejected(fee) {
  if (fee.applyStatus === FEE_REJECTED) throw new Error('该费用转化申请已驳回，不可操作')
}

/** 转化 / 报销 / 结转的前置：费用申请审批通过且出款成功（还款、延期走 assertRepayable） */
function assertPaidOut(fee) {
  if (fee.applyStatus !== '审批通过' || fee.payoutStatus !== '出款成功')
    throw new Error('费用申请审批通过且出款成功后才能操作')
}

/**
 * 还款 / 延期前置：同 assertPaidOut，另放行由投标保证金转化来的履约保证金（无需出款）——
 * 款项已随原投标保证金付出，审批通过即可还款、申请延期（与 biddingFeeOverdue 超期判定 paidOut 同口径）
 */
function assertRepayable(fee) {
  if (
    fee.feeType === '履约保证金' &&
    fee.applyStatus === '审批通过' &&
    fee.payoutStatus === '无需出款'
  )
    return
  assertPaidOut(fee)
}

/**
 * 探针专用：出款流转规则未定（审批通过只到「财务出款中」），无端点能推到「出款成功」，
 * 探针用它把样本置为审批通过 + 出款成功，金额口径同审批通过
 */
export function markFeePaidOutForProbe(id) {
  const fee = mockFees.find((f) => f.id === Number(id))
  if (!fee) throw new Error('费用记录不存在')
  if (fee.applyStatus !== '审批通过') Object.assign(fee, confirmPatchOf('审批通过', fee.amount))
  Object.assign(fee, { applyStatus: '审批通过', payoutStatus: '出款成功' })
}

/** 拆分类型：未拆分 / 已拆分（从它拆出过费用）/ 拆分生成（由转化拆出），与 api FEE_SPLIT_TYPES 同序 */
const FEE_SPLIT_TYPES = ['未拆分', '已拆分', '拆分生成']

/** 拆出过费用的源费用 ID 集合（筛选时一次算好，避免逐条反查） */
function splitParentIds() {
  return new Set(mockFees.filter((x) => x.sourceFeeId).map((x) => x.sourceFeeId))
}

function splitTypeOf(f, parents = splitParentIds()) {
  if (f.sourceFeeId) return FEE_SPLIT_TYPES[2]
  return parents.has(f.id) ? FEE_SPLIT_TYPES[1] : FEE_SPLIT_TYPES[0]
}

/**
 * 拆分关系派生（列表 / 详情同口径）：拆出的费用带源费用编号，源费用带拆出的费用；
 * 关联费用 = 拆出的费用指回源费用、源费用列出拆出的费用
 */
function splitInfoOf(f) {
  const src = f.sourceFeeId ? mockFees.find((x) => x.id === f.sourceFeeId) : null
  const splitFees = mockFees
    .filter((x) => x.sourceFeeId === f.id)
    .sort((a, b) => a.id - b.id)
    .map((x) => ({
      id: x.id,
      code: x.code,
      feeType: x.feeType,
      amount: x.amount,
      applyStatus: x.applyStatus,
      createTime: x.createTime
    }))
  const relatedFees = src
    ? [{ id: src.id, code: src.code }]
    : splitFees.map((x) => ({ id: x.id, code: x.code }))
  return {
    // 已有本行的拆出列表，直接据此判断，不必再全表重建源费用集合
    splitType: src ? FEE_SPLIT_TYPES[2] : FEE_SPLIT_TYPES[splitFees.length ? 1 : 0],
    sourceFeeCode: src ? src.code : '',
    sourceFeeType: src ? src.feeType : '',
    splitFees,
    relatedFees,
    // 关联费用ID 纯文本（导出 / 列表兜底用），「、」拼接
    relatedFeeCodes: relatedFees.map((x) => x.code).join('、')
  }
}

/** 费用详情：与列表同口径派生（项目快照/部门名/作废状态） */
export function getFeeDetailMock(id) {
  const f = mockFees.find((x) => x.id === Number(id))
  if (!f) throw new Error('费用记录不存在')
  assertFeeReadAccess(f)
  return { ...feeDetailFields(f), ...deriveFeeOverdue(f) }
}

function feeDetailFields(f) {
  return {
    ...withFeeRefCodes(f),
    ...deriveVoidState('fee', f.id),
    ...splitInfoOf(f)
  }
}

/** 财务报表已检查期间和单号的可见范围，再从此处读取详情。 */
function feeReportDetail(f) {
  return {
    fee: feeDetailFields(f),
    extensions: getExtensionListMock(f.id, { internal: true }),
    repayments: getRepayListMock(f.id, { internal: true }),
    feedbacks: getOverdueFeedbackListMock(f.id, { internal: true }),
    flows: getBiddingFeeApprovalFlows(f.id, { internal: true })
  }
}

/** 费用及所有子申请继承招投标项目负责人的组织数据范围。 */
function assertFeeDataAccess(fee) {
  if (!fee) throw new Error('费用记录不存在')
  assertBiddingDataAccess(fee.biddingId, '费用记录')
  return fee
}

/**
 * 费用详情及子记录的只读访问：费用回款待办、超期反馈抄送通知的抄送人可在数据范围外查看，其余沿用项目负责人的数据范围。
 * 仅用于读取接口；审批、还款、延期等写操作仍走 assertFeeDataAccess，抄送人不会被放开。
 */
function assertFeeReadAccess(fee) {
  if (!fee) throw new Error('费用记录不存在')
  if (isCurrentUserFeeRefundCc(fee.id)) return fee
  return assertFeeDataAccess(fee)
}

// ==================== 投标费用审批流（读取时派生，申请/延期记录是唯一真相） ====================
/** 号段：费用申请 620000、延期申请 630000（避开往来付款 600000 / 立项 700000 / 客户 800000） */
export const FEE_APPLY_FLOW_ID_BASE = 620000
export const FEE_EXT_FLOW_ID_BASE = 630000
// 延期申请状态为 已通过/已驳回（D29），还款/结转/转化仍为 通过/驳回，两套写法共用同一映射
const EXT_TO_FLOW = {
  待审核: '审批中',
  通过: '审批通过',
  已通过: '审批通过',
  驳回: '已退回',
  已驳回: '已退回',
  已撤回: '已撤回'
}
const EXT_TO_RESULT = {
  待审核: '审批中',
  通过: '通过',
  已通过: '通过',
  驳回: '退回',
  已驳回: '退回',
  已撤回: '撤回'
}

/**
 * 某条费用的审批流：费用申请（提交后生成）+ 各次延期申请（handleable 供工作台审批中心判定；费用详情侧由 approvalFlow 置为只读）
 * 作废审批由 approvalFlow 按作废申请记录统一派生
 */
export function getBiddingFeeApprovalFlows(feeId, { internal = false } = {}) {
  const f = mockFees.find((x) => x.id === Number(feeId))
  if (!f) return []
  if (!internal) assertFeeReadAccess(f)
  const flows = []
  // 转化拆出的费用不走费用申请审批：展示源费用上那张转化单的审批（可就地处理）
  if (f.convertId) {
    flows.push(
      ...conversionFlowsOf(f.sourceFeeId, { internal }).filter(
        (x) => x.id === FEE_CONVERT_FLOW_ID_BASE + f.convertId
      )
    )
  } else if (f.applyStatus && f.applyStatus !== '未提交') {
    const id = FEE_APPLY_FLOW_ID_BASE + f.id
    const done = f.applyStatus === '审批通过'
    const withdrawn = f.applyStatus === '已撤回'
    // 已驳回是终态：审批流跟随为「已退回」（审批流侧词表），不可再处理
    const rejected = f.applyStatus === '已驳回'
    const time = f.submitTime || f.createTime || ''
    flows.push({
      id,
      entityType: 'biddingFee',
      entityId: f.id,
      category: '投标费用申请',
      serialNo: f.code,
      flowName: '投标费用申请审批',
      status: done ? '审批通过' : withdrawn ? '已撤回' : rejected ? '已退回' : '审批中',
      initiator: f.applicant,
      initiatorId: f.applicantId ?? null,
      initiateTime: time,
      subject: `${f.feeType} ${Number(f.amount || 0).toLocaleString()} 元`,
      // 已提交/审批中的费用申请可在审批记录里就地审批（演示环境审批人为超级管理员）
      approverId: 1,
      handleable:
        !done && !withdrawn && !rejected && deriveVoidState('fee', f.id).voidStatus === '正常',
      nodes: [
        {
          id: id * 100,
          seq: 0,
          nodeName: '提交申请',
          approver: f.applicant,
          result: '通过',
          comment: `申请${f.feeType}，金额 ${Number(f.amount || 0).toLocaleString()} 元`,
          time
        },
        {
          id: id * 100 + 1,
          seq: 1,
          nodeName: '业务单审核',
          approver: done || rejected ? f.approver || '超级管理员' : '',
          // 处理人编号：审批中心「我已审批」只按它认人
          handlerId: done || rejected ? (f.handlerId ?? null) : null,
          result: done ? '通过' : withdrawn ? '撤回' : rejected ? '退回' : '审批中',
          comment: done ? f.approveComment || '' : '',
          time: done ? f.approveTime || null : rejected ? f.updateTime || null : null
        }
      ]
    })
  }
  const extApprover = getNodeApprover('feeExtension', '延期审批')
  mockExtensions
    .filter((e) => e.feeId === f.id)
    .forEach((e) => {
      const id = FEE_EXT_FLOW_ID_BASE + e.id
      const contract = e.contractName
        ? `；关联合同：${e.contractName}`
        : e.noContractReason
          ? `；无法关联合同：${e.noContractReason}`
          : ''
      flows.push({
        id,
        entityType: 'biddingFee',
        entityId: f.id,
        category: '费用延期',
        serialNo: `YQ-${String(e.id).padStart(4, '0')}`,
        flowName: '费用延期审批',
        status: EXT_TO_FLOW[e.status] || '审批中',
        initiator: e.applicant,
        initiatorId: e.applicantId ?? null,
        initiateTime: e.applyTime,
        subject: `预计回款时间 ${e.oldDueDate || '-'} → ${e.newDueDate}`,
        // 审批人取审批流程配置（费用延期审批）；工作台按 approverName 是否为空决定是否只放行超管
        approverId: extApprover.id,
        approverName: extApprover.name,
        handleable: e.status === '待审核',
        nodes: [
          {
            id: id * 100,
            seq: 0,
            nodeName: '发起申请',
            approver: e.applicant,
            result: '通过',
            comment: `延期原因：${e.reason}${contract}`,
            time: e.applyTime
          },
          {
            id: id * 100 + 1,
            seq: 1,
            nodeName: '延期审批',
            approver: e.reviewer || '',
            handlerId: e.handlerId ?? null,
            result: EXT_TO_RESULT[e.status] || '审批中',
            comment: e.reviewComment || '',
            time: e.reviewTime || null
          }
        ]
      })
    })
  return [
    ...flows,
    ...repayFlowsOf(f.id, { internal }),
    ...transferFlowsOf(f.id, { internal }),
    ...conversionFlowsOf(f.id, { internal }),
    // 入口已按项目数据范围/抄送人校验过读权限；超期反馈列表另按申请人范围二次校验，
    // 与项目范围口径不一致会让汇总页整体抛错，故此处沿用入口校验结果
    ...overdueFlowsOf(f.id, { internal: true })
  ]
}

/**
 * 审批费用申请：通过→「审批通过 / 财务出款中」，金额从确认流程中转为未确认（此后可申请还款/结转）；
 * 驳回须填意见→退回「未提交 / 业务单填写中」，金额清零，发起人修改后可重新提交
 */
export function reviewFeeApplyMock(data = {}) {
  const fee = mockFees.find((f) => f.id === Number(data.id))
  if (!fee) throw new Error('费用记录不存在')
  assertFeeDataAccess(fee)
  if (!['已提交', '审批中'].includes(fee.applyStatus)) throw new Error('该费用申请不在审批中')
  if (fee.convertId) throw new Error('该费用由转化拆出，随转化申请审批')
  assertFeeNotVoided(fee.id)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  const before = { ...fee }
  const now = nowDateTime()
  if (pass) {
    Object.assign(fee, {
      applyStatus: '审批通过',
      payoutStatus: '财务出款中',
      approveTime: now,
      approver: getAuditOperator() || '超级管理员',
      // 处理人人员档案编号：「我已审批」只按它认人
      handlerId: currentUser().id,
      approveComment: comment,
      ...confirmPatchOf('审批通过', fee.amount)
    })
  } else {
    Object.assign(fee, {
      applyStatus: '未提交',
      payoutStatus: '业务单填写中',
      submitTime: null,
      ...confirmPatchOf('未提交', fee.amount)
    })
  }
  fee.updateTime = now
  // 驳回意见不落费用记录，单列一行留痕（通过意见已随 approveComment 字段出差异）
  logFeeAction(
    fee,
    before,
    `费用申请「业务单审核」节点${pass ? '审批通过' : '驳回，退回修改'}${comment ? `，审批意见：${comment}` : ''}`,
    pass ? [] : [['rejectComment', '驳回意见', '', comment]]
  )
  return fee
}

/**
 * 全部费用的审批流（工作台审批中心只读汇总用），附带所属项目名
 * 跳过转化拆出的子费用：其审批流就是源费用上那张转化单，源费用已带出，不跳会重复
 */
export function listAllFeeApprovalFlowsMock() {
  return mockFees
    .filter((f) => !f.convertId && canAccessBiddingData(f.biddingId))
    .flatMap((f) =>
      getBiddingFeeApprovalFlows(f.id).map((flow) => ({ ...flow, biddingName: feeBiddingName(f) }))
    )
}

/**
 * 审批流 id → 发起时提交的申请单（工作台审批单按发起表单回显用），按号段区分来源
 * @returns {{ kind: 'apply'|'extension'|'repay'|'transfer'|'conversion', record }} 或 null
 */
export function getFeeFlowApplicationMock(flowId) {
  const id = Number(flowId)
  // 超期反馈号段 590000 在费用申请段之前，先于下方按下限分段判定
  if (isOverdueFlowId(id)) {
    const result = getOverdueFlowApplicationMock(id)
    if (result) assertFeeDataAccess(mockFees.find((f) => f.id === result.record.feeId))
    return result
  }
  const pick = (list, base, kind) => {
    const record = list.find((r) => r.id === id - base)
    return record ? { kind, record: { ...record } } : null
  }
  if (id < FEE_EXT_FLOW_ID_BASE) {
    const fee = mockFees.find((f) => f.id === id - FEE_APPLY_FLOW_ID_BASE)
    if (fee) assertFeeDataAccess(fee)
    return fee ? { kind: 'apply', record: { ...fee } } : null
  }
  let result
  if (id >= FEE_CONVERT_FLOW_ID_BASE)
    result = pick(mockConversions, FEE_CONVERT_FLOW_ID_BASE, 'conversion')
  else if (id >= FEE_TRANSFER_FLOW_ID_BASE)
    result = pick(mockTransfers, FEE_TRANSFER_FLOW_ID_BASE, 'transfer')
  else if (id >= FEE_REPAY_FLOW_ID_BASE)
    result = pick(mockRepayments, FEE_REPAY_FLOW_ID_BASE, 'repay')
  else result = pick(mockExtensions, FEE_EXT_FLOW_ID_BASE, 'extension')
  if (result) assertFeeDataAccess(mockFees.find((f) => f.id === result.record.feeId))
  return result
}

/**
 * 费用类审批处理入口：approval-flow/handle（详情就地：申请 / 还款 / 转出 / 结转 / 超期反馈）
 * 与审批中心 handleFeeTask 共用；延期分支只由审批中心进入，通用路由已拦截 630000 段
 */
export function handleFeeExtensionFlowMock(flowId, data = {}) {
  const id = Number(flowId)
  const pass = data.result === '通过'
  if (isOverdueFlowId(id)) return handleOverdueFlowMock(id, data)
  if (id < FEE_EXT_FLOW_ID_BASE) {
    return reviewFeeApplyMock({ id: id - FEE_APPLY_FLOW_ID_BASE, pass, comment: data.comment })
  }
  if (id >= FEE_CONVERT_FLOW_ID_BASE) {
    return reviewConversionMock({ id: id - FEE_CONVERT_FLOW_ID_BASE, pass, comment: data.comment })
  }
  if (id >= FEE_TRANSFER_FLOW_ID_BASE) {
    return reviewTransferMock({ id: id - FEE_TRANSFER_FLOW_ID_BASE, pass, comment: data.comment })
  }
  if (id >= FEE_REPAY_FLOW_ID_BASE) {
    return reviewRepayMock({ id: id - FEE_REPAY_FLOW_ID_BASE, pass, comment: data.comment })
  }
  return reviewExtensionMock({ id: id - FEE_EXT_FLOW_ID_BASE, pass, comment: data.comment })
}

// ==================== 投标还款申请（四种费用都可申请） ====================
/** 还款审批流号段 640000（紧随延期 630000 段） */
export const FEE_REPAY_FLOW_ID_BASE = 640000
const mockRepayments = []
let nextRepayId = 1
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

/** 可申请还款金额 = 未确认金额 − 确认流程中金额（未确认含流程中，在途的不能重复申请） */
export function repayableOf(fee) {
  return round2((Number(fee?.unconfirmedAmount) || 0) - (Number(fee?.confirmingAmount) || 0))
}

/** 指定费用的还款申请记录（新的在前） */
export function getRepayListMock(feeId, { internal = false } = {}) {
  if (!internal) assertFeeReadAccess(mockFees.find((f) => f.id === Number(feeId)))
  return mockRepayments
    .filter((r) => r.feeId === Number(feeId))
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : -1))
}

/**
 * 未确认金额归 0 时联动关闭费用回款待办。
 * 投标保证金与履约保证金同一口径，不分费用类型：还款、结转、转化、终止任一途径归 0 都关闭。
 * 回款待办只在延期审批通过时派给保证金，其他费用没有这类待办，命中不到即无操作。
 */
function closeRefundReminderIfSettled(fee) {
  if ((Number(fee.unconfirmedAmount) || 0) === 0) {
    completeReminderBySourceMock('biddingFeeRefund', fee.id)
  }
}

/** 还款通过：计入还款金额、冲减未确认 */
function applyRepayPass(fee, amount, at) {
  // 字段差异由 reviewRepayMock 的审批日志统一带出，此处不单独记
  fee.repaidAmount = round2((Number(fee.repaidAmount) || 0) + amount)
  fee.unconfirmedAmount = round2(Math.max(0, (Number(fee.unconfirmedAmount) || 0) - amount))
  fee.lastRepayTime = at
  closeRefundReminderIfSettled(fee)
}

/**
 * 提交还款申请：直接填写金额（> 0 且 ≤ 可还款金额），提交即进入「确认流程中」待审批。
 * 与往来款无任何关联：不选到款、不占用到款余额
 */
export function addRepayMock(data = {}) {
  const fee = mockFees.find((f) => f.id === Number(data.feeId))
  if (!fee) throw new Error('费用记录不存在')
  assertBiddingWritable(fee.biddingId)
  assertFeeNotVoided(fee.id)
  assertNotTerminating(fee)
  assertRepayable(fee)
  const amount = round2(data.amount)
  if (!(amount > 0)) throw new Error('还款金额须大于 0')
  const max = repayableOf(fee)
  if (amount > max) throw new Error(`还款金额不能超过可还款金额 ${max.toLocaleString()} 元`)
  const remark = toText(data.remark, 500)
  const attachments = toFiles(data.attachments)
  const id = nextRepayId++
  const now = nowDateTime()
  const r = {
    id,
    code: `HK-${String(id).padStart(4, '0')}`,
    feeId: fee.id,
    amount,
    // 申请时的未确认金额快照：审批时对照
    unconfirmedSnapshot: round2(fee.unconfirmedAmount),
    remark,
    attachments,
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，账号 3 会撞上档案 3 李四
    applicantId: currentUser().id,
    applyTime: now
  }
  const before = { ...fee }
  mockRepayments.unshift(r)
  fee.confirmingAmount = round2((Number(fee.confirmingAmount) || 0) + amount)
  logFeeAction(fee, before, `提交还款申请 ${r.code} ${amount.toLocaleString()} 元，待审批`, [
    ['repayAmount', '本次还款金额', '', amount],
    ['repayStatus', '还款申请状态', '', r.status],
    ['repayRemark', '还款备注', '', remark],
    ['repayAttachments', '还款附件', '', fileNames(attachments)]
  ])
  return r
}

/** 审批还款申请：通过→计入还款金额、冲减未确认金额；驳回须填意见，释放确认流程中金额 */
export function reviewRepayMock(data = {}) {
  const r = mockRepayments.find((x) => x.id === Number(data.id))
  if (!r) throw new Error('还款申请不存在')
  if (r.status !== '待审核') throw new Error('该还款申请已审批')
  const fee = mockFees.find((f) => f.id === r.feeId)
  if (!fee) throw new Error('费用记录不存在')
  assertFeeDataAccess(fee)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  const beforeStatus = r.status
  Object.assign(r, {
    status: pass ? '通过' : '驳回',
    reviewer: getAuditOperator() || '超级管理员',
    handlerId: currentUser().id,
    reviewTime: nowDateTime(),
    reviewComment: comment
  })
  const before = { ...fee }
  fee.confirmingAmount = round2(Math.max(0, (Number(fee.confirmingAmount) || 0) - r.amount))
  if (pass) applyRepayPass(fee, r.amount, r.reviewTime)
  logFeeAction(
    fee,
    before,
    `还款申请 ${r.code} ${r.amount.toLocaleString()} 元「还款审批」节点${pass ? '审批通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`,
    [
      ['repayStatus', '还款申请状态', beforeStatus, r.status],
      ['reviewComment', '审批意见', '', comment]
    ]
  )
  return r
}

/** 还款申请 → 审批流实例（审批记录「费用还款」类别，可就地审批） */
function repayFlowsOf(feeId, options) {
  return getRepayListMock(feeId, options).map((r) => {
    const id = FEE_REPAY_FLOW_ID_BASE + r.id
    return {
      id,
      entityType: 'biddingFee',
      entityId: r.feeId,
      category: '费用还款',
      serialNo: r.code,
      flowName: '投标还款审批',
      status: EXT_TO_FLOW[r.status] || '审批中',
      initiator: r.applicant,
      initiatorId: r.applicantId ?? null,
      initiateTime: r.applyTime,
      subject: `还款 ${r.amount.toLocaleString()} 元`,
      approverId: 1,
      handleable: r.status === '待审核',
      nodes: [
        {
          id: id * 100,
          seq: 0,
          nodeName: '发起申请',
          approver: r.applicant,
          result: '通过',
          comment: `本次还款 ${r.amount.toLocaleString()} 元${r.remark ? `；备注：${r.remark}` : ''}`,
          time: r.applyTime
        },
        {
          id: id * 100 + 1,
          seq: 1,
          nodeName: '还款审批',
          approver: r.reviewer || '',
          handlerId: r.handlerId ?? null,
          result: EXT_TO_RESULT[r.status] || '审批中',
          comment: r.reviewComment || '',
          time: r.reviewTime || null
        }
      ]
    }
  })
}

// ==================== 费用转项目成本（招标文件费 / 履约保证金 / 招标代理费） ====================
/** 结转审批流号段 650000（紧随还款 640000 段） */
export const FEE_TRANSFER_FLOW_ID_BASE = 650000
/** 可转项目成本的费用类型 */
export const TRANSFER_COST_FEE_TYPES = ['招标文件费', '履约保证金', '招标代理费']
/** 转入的项目类型（紧密型拆公司承担 / 下游承担） */
export const TRANSFER_PROJECT_TYPES = [
  '支撑型项目（公司承担）',
  '支撑型项目（客户承担）',
  '自营型项目',
  '紧密型项目（公司承担）',
  '紧密型项目（下游承担）'
]
const mockTransfers = []
let nextTransferId = 1

/**
 * 项目类型 → 结转表单种类（与 @/api/biddingFee TRANSFER_FORM_KIND 同口径）：
 * 公司承担 → 其他支出，不占额度；客户/下游承担、自营型 → 通用结算支出，占用交付立项现金流额度
 */
const TRANSFER_KIND = {
  '支撑型项目（公司承担）': 'other',
  '紧密型项目（公司承担）': 'other',
  '支撑型项目（客户承担）': 'general',
  自营型项目: 'general',
  '紧密型项目（下游承担）': 'general'
}

/** 投标结果：已中标（招标文件费转招标代理费 / 转项目成本须项目未作废且已中标） */
const BID_WON = '已中标'

/**
 * 交付立项现金流额度（元）：演示口径取交付项目金额的 30%。
 * 真实额度来自交付立项，接入后替换这里
 */
const CASH_QUOTA_RATIO = 0.3
function cashQuotaOf(p) {
  return round2((Number(p.amount) || 0) * CASH_QUOTA_RATIO)
}

/** 交付项目已占用额度：占额度类型的结转申请（待审核 + 通过）在该项目上的结算金额合计 */
function cashUsedOf(projectId) {
  return round2(
    mockTransfers
      .filter(
        (t) => t.expense && t.expense.kind === 'general' && ['待审核', '通过'].includes(t.status)
      )
      .flatMap((t) => t.expense.items)
      .filter((it) => it.projectId === projectId)
      .reduce((s, it) => s + it.amount, 0)
  )
}

/**
 * 招标文件费转项目成本 / 转招标代理费的前提：关联项目未作废且投标结果为已中标
 * 作废必须显式拦截：作废项目仍保留「已中标」结果，只看结果会放行
 */
function assertBidWonForDocFee(fee, action) {
  if (fee.feeType !== '招标文件费') return
  if (findBiddingSafe(fee.biddingId)?.voided) throw new Error(`项目已作废，招标文件费不能${action}`)
  if (biddingResultOf(fee.biddingId) !== BID_WON)
    throw new Error(`招标文件费须项目中标后才能${action}`)
}
/** 结转草稿：key = 费用ID|项目类型；提交成功后清掉 */
const transferDrafts = new Map()
const draftKey = (feeId, projectType) => `${Number(feeId)}|${projectType}`

const toBool = (v) => v === true
const toFiles = (v) =>
  Array.isArray(v)
    ? v.filter((f) => f && f.name).map((f) => ({ name: String(f.name), size: Number(f.size) || 0 }))
    : []
const toText = (v, max) =>
  String(v ?? '')
    .trim()
    .slice(0, max)

/** 结转表单入参清洗：只留已知字段、数字/布尔归一，种类由项目类型决定不信前端 */
function normalizeTransferExpense(e = {}, projectType) {
  const kind = TRANSFER_KIND[projectType] || 'other'
  const items = (Array.isArray(e.items) ? e.items : []).map((it = {}) => {
    const amount = round2(Number(it.amount) || 0)
    const isVatSpecial = toBool(it.isVatSpecial)
    return {
      projectId: Number(it.projectId) || null,
      content: kind === 'general' ? toText(it.content, 200) : '',
      isVatSpecial,
      deductCost: toBool(it.deductCost),
      amount,
      // 进项增值税税率仅通用结算支出的专票有
      taxRate: kind === 'general' && isVatSpecial ? toText(it.taxRate, 10) : '',
      // 税金仅专票可填；钳到 [0, 含税金额]，防止不含税金额为负
      tax: isVatSpecial
        ? Math.min(Math.max(round2(Number(it.tax) || 0), 0), Math.max(amount, 0))
        : 0
    }
  })
  return {
    kind,
    payContent: kind === 'other' ? toText(e.payContent, 200) : '',
    applyDeptId: Number(e.applyDeptId) || null,
    payDate: toText(e.payDate, 10),
    payMethod: kind === 'general' ? toText(e.payMethod, 20) || '转账' : '',
    promisedInvoiceDate: kind === 'general' ? toText(e.promisedInvoiceDate, 10) : '',
    isCoManagedAccount: toBool(e.isCoManagedAccount),
    isDelayPay: projectType === '支撑型项目（客户承担）' && toBool(e.isDelayPay),
    allElectronicInvoice: toBool(e.allElectronicInvoice),
    isOtherPayout: projectType === '支撑型项目（客户承担）' && toBool(e.isOtherPayout),
    contractIds: (Array.isArray(e.contractIds) ? e.contractIds : [])
      .map(Number)
      .filter((x) => x > 0),
    // 结转不实际出款：账号固定一行「1111不需支付」，不采信请求体里的帐户/总行/开户行/银行账号
    accounts: [(Array.isArray(e.accounts) && e.accounts[0]) || {}].map((a) => ({
      accountName: NO_PAY,
      bankName: NO_PAY,
      branchName: NO_PAY,
      accountNo: NO_PAY,
      amount: kind === 'other' ? 0 : round2(Number(a.amount) || 0),
      payeeType: kind === 'other' ? '企业' : toText(a.payeeType, 20)
    })),
    items,
    remark: toText(e.remark, 500),
    attachments: toFiles(e.attachments),
    otherAttachments: toFiles(e.otherAttachments)
  }
}

/** 提交时的必填校验（与前端同口径；草稿不走） */
function assertTransferExpense(e) {
  if (e.kind === 'other' && !e.payContent) throw new Error('付款内容不能为空')
  if (!e.applyDeptId) throw new Error('申请部门不能为空')
  if (!e.payDate) throw new Error(e.kind === 'other' ? '出款日期不能为空' : '出款期限不能为空')
  if (e.kind === 'general' && !e.payMethod) throw new Error('付款方式不能为空')
  if (!e.items.length) throw new Error('结算明细至少一条')
  e.items.forEach((it, i) => {
    const n = `结算明细第 ${i + 1} 条`
    if (!it.projectId) throw new Error(`${n}：请选择项目名称`)
    if (!mockUnitDeliveryProjects.some((p) => p.id === it.projectId))
      throw new Error(`${n}：项目不存在`)
    if (e.kind === 'general' && !it.content) throw new Error(`${n}：结算内容不能为空`)
    if (!(it.amount > 0)) throw new Error(`${n}：结算金额须大于 0`)
  })
  // 通用结算支出占用交付立项现金流额度：同一项目多行合并后不得超过剩余额度
  if (e.kind === 'general') {
    const byProject = new Map()
    e.items.forEach((it) =>
      byProject.set(it.projectId, round2((byProject.get(it.projectId) || 0) + it.amount))
    )
    byProject.forEach((sum, pid) => {
      const p = mockUnitDeliveryProjects.find((x) => x.id === pid)
      const remaining = round2(cashQuotaOf(p) - cashUsedOf(pid))
      if (sum > remaining)
        throw new Error(
          `项目「${p.name}」结算金额 ${sum.toLocaleString()} 元超出现金流剩余额度 ${remaining.toLocaleString()} 元`
        )
    })
  }
}

/** 结转可选交付项目：按交付类别过滤，带出项目部（交付单元）与客户单位（按合同反查） */
export function getTransferProjectsMock(params = {}) {
  const category = String(params.deliveryCategory || '')
  return mockUnitDeliveryProjects
    .filter((p) => !category || p.deliveryCategory === category)
    .map((p) => {
      const contract = mockContracts.find((c) => c.id === p.contractId)
      return {
        id: p.id,
        name: p.name,
        deliveryCategory: p.deliveryCategory,
        unitName: mockBusinessUnits.find((u) => u.id === p.businessUnitId)?.name || '',
        customerName: contract?.customerName || '',
        ...(() => {
          const cashQuota = cashQuotaOf(p)
          const cashUsed = cashUsedOf(p.id)
          return { cashQuota, cashUsed, cashRemaining: round2(cashQuota - cashUsed) }
        })()
      }
    })
}

/** 读结转草稿 */
export function getTransferDraftMock(params = {}) {
  assertFeeDataAccess(mockFees.find((f) => f.id === Number(params.feeId)))
  return transferDrafts.get(draftKey(params.feeId, String(params.projectType || ''))) || null
}

/** 存结转草稿：只清洗不校验必填，不占可结转额度 */
export function saveTransferDraftMock(data = {}) {
  const fee = mockFees.find((f) => f.id === Number(data.feeId))
  if (!fee) throw new Error('费用记录不存在')
  assertBiddingWritable(fee.biddingId)
  assertFeeNotVoided(fee.id)
  const projectType = String(data.projectType || '')
  if (!TRANSFER_PROJECT_TYPES.includes(projectType)) throw new Error('请选择项目类型')
  const expense = normalizeTransferExpense(data.expense, projectType)
  const key = draftKey(fee.id, projectType)
  const prev = transferDrafts.get(key) || null
  transferDrafts.set(key, expense)
  logFeeDraft(fee, `保存转项目成本草稿（${projectType}）`, prev, expense, [
    ['projectType', '项目类型', () => projectType],
    ['payContent', '付款内容', (e) => e.payContent],
    ['applyDeptId', '申请部门', (e) => getDepartmentNameByIdMock(e.applyDeptId)],
    ['payDate', payDateLabelOf(expense), (e) => e.payDate],
    ['payMethod', '付款方式', (e) => e.payMethod],
    ['promisedInvoiceDate', '承诺提供发票时间', (e) => e.promisedInvoiceDate],
    ['itemCount', '结算明细条数', (e) => e.items.length],
    ['itemsTotal', '付款金额（结算明细合计）', (e) => itemsTotal(e.items)],
    ['remark', '备注', (e) => e.remark],
    ['attachments', '附件1', (e) => fileNames(e.attachments)],
    ['otherAttachments', '附件2(其他)', (e) => fileNames(e.otherAttachments)]
  ])
  return expense
}

/** 结转表单出款日期标签：其他支出叫出款日期，通用结算支出叫出款期限（与表单一致） */
const payDateLabelOf = (e) => (e.kind === 'other' ? '出款日期' : '出款期限')

/** 指定费用的转项目成本申请记录（新的在前） */
export function getTransferListMock(feeId, { internal = false } = {}) {
  if (!internal) assertFeeDataAccess(mockFees.find((f) => f.id === Number(feeId)))
  return mockTransfers
    .filter((r) => r.feeId === Number(feeId))
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : -1))
}

/**
 * 提交转项目成本申请：与还款共用可用额度（未确认 − 确认流程中），金额进入确认流程中，
 * 审批通过才计入已转金额并冲减未确认金额
 */
export function addTransferMock(data = {}) {
  const fee = mockFees.find((f) => f.id === Number(data.feeId))
  if (!fee) throw new Error('费用记录不存在')
  assertBiddingWritable(fee.biddingId)
  assertFeeNotVoided(fee.id)
  if (!TRANSFER_COST_FEE_TYPES.includes(fee.feeType))
    throw new Error('仅招标文件费、履约保证金、招标代理费可转项目成本')
  assertBidWonForDocFee(fee, '转项目成本')
  assertNotTerminating(fee)
  assertPaidOut(fee)
  const projectType = String(data.projectType || '')
  if (!TRANSFER_PROJECT_TYPES.includes(projectType)) throw new Error('请选择项目类型')
  // 带结转表单时金额按结算明细合计重算，不信前端传的 amount
  const expense = data.expense ? normalizeTransferExpense(data.expense, projectType) : null
  if (expense) assertTransferExpense(expense)
  const amount = expense
    ? round2(expense.items.reduce((s, it) => s + it.amount, 0))
    : round2(data.amount)
  const max = repayableOf(fee)
  if (!(amount > 0)) throw new Error('本次结转金额须大于 0')
  if (amount > max) throw new Error(`本次结转金额不能超过可结转金额 ${max.toLocaleString()} 元`)
  const r = {
    id: nextTransferId++,
    feeId: fee.id,
    projectType,
    amount,
    unconfirmedSnapshot: round2(fee.unconfirmedAmount),
    // 申请时可结转额度（审批单回显「本次可结转」用，通过后实时值会被扣减）
    repayableSnapshot: max,
    remark: String(expense ? expense.remark : data.remark || '')
      .trim()
      .slice(0, 500),
    attachments: expense
      ? expense.attachments
      : Array.isArray(data.attachments)
        ? data.attachments
        : [],
    expense,
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，账号 3 会撞上档案 3 李四
    applicantId: currentUser().id,
    applyTime: nowDateTime()
  }
  const before = { ...fee }
  mockTransfers.unshift(r)
  transferDrafts.delete(draftKey(fee.id, projectType))
  fee.confirmingAmount = round2((Number(fee.confirmingAmount) || 0) + amount)
  logFeeAction(fee, before, `提交转项目成本申请（${projectType}）${amount.toLocaleString()} 元`, [
    ['projectType', '项目类型', '', projectType],
    ['transferAmount', '本次结转金额', '', amount],
    ['transferStatus', '结转申请状态', '', r.status],
    ['itemCount', '结算明细条数', '', expense ? expense.items.length : ''],
    ['transferRemark', '备注', '', r.remark]
  ])
  return r
}

/** 审批转项目成本：通过→计入已转金额、冲减未确认、记转费用类型与结转时间；驳回须填意见，释放在途 */
export function reviewTransferMock(data = {}) {
  const r = mockTransfers.find((x) => x.id === Number(data.id))
  if (!r) throw new Error('转项目成本申请不存在')
  if (r.status !== '待审核') throw new Error('该申请已审批')
  const fee = mockFees.find((f) => f.id === r.feeId)
  if (!fee) throw new Error('费用记录不存在')
  assertFeeDataAccess(fee)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  // 审批人取「投标费用交付立项现金流审批」配置（方案 J），超管可代审（方案 F）
  const reviewer = assertApprover(getNodeApprover('feeCashflow', '审批'))
  const beforeStatus = r.status
  Object.assign(r, {
    status: pass ? '通过' : '驳回',
    reviewer,
    // 代审时 reviewer 为「XX（代 YY）」，编号仍取登录人本人
    handlerId: currentUser().id,
    reviewTime: nowDateTime(),
    reviewComment: comment
  })
  const before = { ...fee }
  fee.confirmingAmount = round2(Math.max(0, (Number(fee.confirmingAmount) || 0) - r.amount))
  if (pass) {
    fee.transferredAmount = round2((Number(fee.transferredAmount) || 0) + r.amount)
    fee.unconfirmedAmount = round2(Math.max(0, (Number(fee.unconfirmedAmount) || 0) - r.amount))
    fee.transferFeeType = `项目成本（${r.projectType}）`
    fee.lastTransferTime = r.reviewTime
    closeRefundReminderIfSettled(fee)
  }
  logFeeAction(
    fee,
    before,
    `转项目成本（${r.projectType}）${r.amount.toLocaleString()} 元「结转审批」节点${pass ? '审批通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`,
    [
      ['transferStatus', '结转申请状态', beforeStatus, r.status],
      ['reviewComment', '审批意见', '', comment]
    ]
  )
  return r
}

/** 转项目成本申请 → 审批流实例（审批记录「费用结转」类别，可就地审批） */
function transferFlowsOf(feeId, options) {
  const cashflowApprover = getNodeApprover('feeCashflow', '审批')
  return getTransferListMock(feeId, options).map((r) => {
    const id = FEE_TRANSFER_FLOW_ID_BASE + r.id
    return {
      id,
      entityType: 'biddingFee',
      entityId: r.feeId,
      category: '费用结转',
      serialNo: `JZ-${String(r.id).padStart(4, '0')}`,
      flowName: '费用转项目成本审批',
      status: EXT_TO_FLOW[r.status] || '审批中',
      initiator: r.applicant,
      initiatorId: r.applicantId ?? null,
      initiateTime: r.applyTime,
      subject: `转${r.projectType} ${r.amount.toLocaleString()} 元`,
      // 审批人按「投标费用交付立项现金流审批」配置取，换人不改代码
      approverId: cashflowApprover.id,
      approverName: cashflowApprover.name,
      handleable: r.status === '待审核',
      nodes: [
        {
          id: id * 100,
          seq: 0,
          nodeName: '发起申请',
          approver: r.applicant,
          result: '通过',
          comment: `转${r.projectType} ${r.amount.toLocaleString()} 元${r.remark ? `；备注：${r.remark}` : ''}`,
          time: r.applyTime
        },
        {
          id: id * 100 + 1,
          seq: 1,
          nodeName: '结转审批',
          approver: r.reviewer || '',
          handlerId: r.handlerId ?? null,
          result: EXT_TO_RESULT[r.status] || '审批中',
          comment: r.reviewComment || '',
          time: r.reviewTime || null
        }
      ]
    }
  })
}

// ==================== 费用转化 / 经营费用报销 / 终止支付 ====================
/** 转化审批流号段 660000（紧随结转 650000 段） */
export const FEE_CONVERT_FLOW_ID_BASE = 660000
/** 转化生成的费用不实际出款，账号固定「1111不需支付」 */
const NO_PAY = '1111不需支付'
const PAYOUT_NO_PAY = '无需出款'
const PAYOUT_TERMINATED = '已终止'
/** 拆出费用随转化申请被驳回后的申请状态（保留留痕，不可再操作） */
const FEE_REJECTED = '已驳回'
/** 源费用类型 → 可转化的目标费用类型 */
const CONVERT_TARGETS = {
  投标保证金: ['招标代理费', '履约保证金'],
  招标文件费: ['招标代理费']
}
/** 报销草稿：key = 费用ID|报销类型；提交成功后清掉 */
const reimburseDrafts = new Map()
const KIND_META = {
  fee: { category: '费用转化', flowName: '费用转化审批', prefix: 'ZH' },
  reimburse: { category: '经营费用报销', flowName: '经营费用报销审批', prefix: 'BX' },
  terminate: { category: '终止支付', flowName: '终止支付审批', prefix: 'ZZ' }
}
const mockConversions = []
let nextConversionId = 1

/** 指定费用的转化 / 报销 / 终止支付记录（新的在前） */
export function getConversionListMock(feeId, { internal = false } = {}) {
  if (!internal) assertFeeDataAccess(mockFees.find((f) => f.id === Number(feeId)))
  return mockConversions
    .filter((c) => c.feeId === Number(feeId))
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : -1))
}

/** 是否有在途（待审核）的还款 / 结转 / 转化申请 */
function hasPendingFlow(feeId) {
  const pending = (r) => r.feeId === feeId && r.status === '待审核'
  return (
    mockRepayments.some(pending) || mockTransfers.some(pending) || mockConversions.some(pending)
  )
}

/** 终止支付审批中 / 已终止：钱没付出去，不可再还款、结转或转化 */
function assertNotTerminating(fee) {
  assertNotRejected(fee)
  if (fee.payoutStatus === PAYOUT_TERMINATED) throw new Error('该费用已终止支付，不可操作')
  if (
    mockConversions.some(
      (c) => c.feeId === fee.id && c.kind === 'terminate' && c.status === '待审核'
    )
  )
    throw new Error('该费用终止支付审批中，暂不可操作')
}

/** 转化/报销共用前置：费用存在、可编辑、未作废、未终止，返回费用 */
function convertibleFee(feeId) {
  const fee = mockFees.find((f) => f.id === Number(feeId))
  if (!fee) throw new Error('费用记录不存在')
  assertBiddingWritable(fee.biddingId)
  assertFeeNotVoided(fee.id)
  assertNotTerminating(fee)
  return fee
}

/** 落一条转化记录，金额 > 0 时进入确认流程中 */
function pushConversion(fee, kind, patch) {
  const id = nextConversionId++
  const r = {
    id,
    code: `${KIND_META[kind].prefix}-${String(id).padStart(4, '0')}`,
    feeId: fee.id,
    kind,
    amount: 0,
    reason: '',
    attachments: [],
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，账号 3 会撞上档案 3 李四
    applicantId: currentUser().id,
    applyTime: nowDateTime(),
    // 申请时定格：审批单按发起弹窗回显「申请单未确认金额 / 可冲销金额」，通过后实时值会被扣减
    unconfirmedSnapshot: round2(fee.unconfirmedAmount),
    repayableSnapshot: repayableOf(fee),
    ...patch
  }
  mockConversions.unshift(r)
  if (r.amount > 0) fee.confirmingAmount = round2((Number(fee.confirmingAmount) || 0) + r.amount)
  return r
}
/**
 * 费用转化：投标保证金 → 招标代理费 / 履约保证金，招标文件费（须中标）→ 招标代理费。
 * 弹窗只填一个金额（接口仍收账单数组），合计 ≤ 可用额度；提交即拆出新费用（审批中）
 */
export function addFeeConvertMock(data = {}) {
  const fee = convertibleFee(data.feeId)
  const target = String(data.target || '')
  if (!(CONVERT_TARGETS[fee.feeType] || []).includes(target))
    throw new Error(`${fee.feeType}不可转${target || '该费用类型'}`)
  assertBidWonForDocFee(fee, '转招标代理费')
  assertPaidOut(fee)
  const raw = Array.isArray(data.bills) ? data.bills : []
  if (!raw.length) throw new Error('请至少填写一张费用账单')
  const today = todayStr()
  const bills = raw.map((b = {}, i) => {
    const n = `第 ${i + 1} 张账单`
    const amount = round2(b.amount)
    if (!(amount > 0)) throw new Error(`${n}：金额须大于 0`)
    const expectedRefundDate = target === '履约保证金' ? toText(b.expectedRefundDate, 10) : ''
    const promisedInvoiceDate = target === AGENCY_FEE_TYPE ? toText(b.promisedInvoiceDate, 10) : ''
    // 转化弹窗只填金额（2026-10-16 两张截图），预计回款 / 承诺开票时间选填，填了仍须当日及以后
    if (target === '履约保证金' && expectedRefundDate && expectedRefundDate < today)
      throw new Error(`${n}：预计回款时间只能选择当日及以后`)
    if (target === AGENCY_FEE_TYPE && promisedInvoiceDate && promisedInvoiceDate < today)
      throw new Error(`${n}：承诺提供发票时间只能选择当日及以后`)
    return { amount, expectedRefundDate, promisedInvoiceDate }
  })
  const amount = round2(bills.reduce((s, b) => s + b.amount, 0))
  const max = repayableOf(fee)
  if (amount > max) throw new Error(`账单合计不能超过可转化金额 ${max.toLocaleString()} 元`)
  const before = { ...fee }
  const r = pushConversion(fee, 'fee', {
    target,
    bills,
    createdFeeIds: [],
    amount,
    reason: toText(data.reason, 500),
    attachments: toFiles(data.attachments)
  })
  // 提交审批即拆出新费用（审批中），审批通过生效、驳回撤销；源费用详情「拆分记录」可查看
  r.createdFeeIds = bills.map((b) => createConvertedFee(fee, target, b, r).id)
  logFeeAction(
    fee,
    before,
    `提交转${target}申请 ${r.code}：${bills.length} 张账单共 ${amount.toLocaleString()} 元`,
    [
      ['convertTarget', '转化目标费用类型', '', target],
      ['convertAmount', '转化金额合计', '', amount],
      ['billCount', '账单张数', '', bills.length],
      ['convertStatus', '转化申请状态', '', r.status],
      ['convertReason', '转化说明', '', r.reason]
    ]
  )
  return r
}

/** 报销的费用前置：仅招标文件费，不限投标结果 */
function reimbursableFee(feeId) {
  const fee = convertibleFee(feeId)
  if (fee.feeType !== '招标文件费') throw new Error('仅招标文件费可转经营费用报销')
  assertPaidOut(fee)
  return fee
}
const biddingExists = (id) => !!getBiddingCodeByIdMock(id)
const reimburseDraftKey = (feeId, type) => `${Number(feeId)}|${type}`

/** 读报销草稿 */
export function getReimburseDraftMock(params = {}) {
  assertFeeDataAccess(mockFees.find((f) => f.id === Number(params.feeId)))
  return reimburseDrafts.get(reimburseDraftKey(params.feeId, params.reimburseType)) || null
}

/** 存报销草稿：只清洗不校验必填，不占可用额度 */
export function saveReimburseDraftMock(data = {}) {
  const fee = reimbursableFee(data.feeId)
  const expense = normalizeReimburseExpense(data.expense)
  if (!expense) throw new Error('请选择报销类型')
  const key = reimburseDraftKey(fee.id, expense.reimburseType)
  const prev = reimburseDrafts.get(key) || null
  reimburseDrafts.set(key, expense)
  logFeeDraft(fee, `保存经营费用报销草稿（${expense.reimburseType}）`, prev, expense, [
    ['reimburseType', '报销类型', (e) => e.reimburseType],
    ['deptId', '部门', (e) => getDepartmentNameByIdMock(e.deptId)],
    ['reimburserId', '报销人', (e) => getUserNameByIdMock(e.reimburserId)],
    ['payerUnit', '出款单位', (e) => e.payerUnit],
    ['subject', '预算科目', (e) => e.subject],
    ['content', '报销内容', (e) => e.content],
    ['offsetAmount', '冲销金额', (e) => e.offsetAmount],
    ['itemCount', '报销明细条数', (e) => e.items.length],
    ['itemsTotal', '报销明细合计(含税)', (e) => itemsTotal(e.items)],
    ['remark', '备注', (e) => e.remark],
    ['attachments', '附件1', (e) => fileNames(e.attachments)],
    ['otherAttachments', '附件2（其他）', (e) => fileNames(e.otherAttachments)]
  ])
  return expense
}

/**
 * 经营费用报销（日常 / 公摊）：冲销金额 = 报销明细含税合计，≤ 可用额度；
 * 提交即进入确认流程中，审批通过计入已转金额
 */
export function addReimburseMock(data = {}) {
  const fee = reimbursableFee(data.feeId)
  const expense = normalizeReimburseExpense(data.expense)
  if (!expense) throw new Error('请选择报销类型')
  const amount = assertReimburseExpense(expense, biddingExists)
  const max = repayableOf(fee)
  if (amount > max) throw new Error(`冲销金额不能超过可冲销金额 ${max.toLocaleString()} 元`)
  const { reimburseType } = expense
  const subject =
    reimburseType === '公摊报销'
      ? expense.subject
      : [...new Set(expense.items.map((it) => it.subject))].join('、')
  const before = { ...fee }
  const r = pushConversion(fee, 'reimburse', {
    reimburseType,
    subject,
    expense,
    amount,
    reason: reimburseType === '公摊报销' ? expense.content : expense.items[0].content,
    attachments: expense.attachments
  })
  reimburseDrafts.delete(reimburseDraftKey(fee.id, reimburseType))
  logFeeAction(
    fee,
    before,
    `提交经营费用报销 ${r.code}（${reimburseType}·${subject}）${amount.toLocaleString()} 元`,
    [
      ['reimburseType', '报销类型', '', reimburseType],
      ['subject', '预算科目', '', subject],
      ['offsetAmount', '冲销金额', '', amount],
      ['itemCount', '报销明细条数', '', expense.items.length],
      ['reimburseStatus', '报销申请状态', '', r.status]
    ]
  )
  return r
}

/**
 * 终止支付：费用申请审批通过、钱还没付出去（出款状态未到「出款成功」）才可发起；
 * 有在途的还款/结转/转化时不可发起。审批通过 → 出款状态「已终止」，未确认金额清零（没出款就无需还款/结转）
 */
export function addTerminatePayMock(data = {}) {
  const fee = convertibleFee(data.feeId)
  if (fee.applyStatus !== '审批通过') throw new Error('费用申请审批通过后才能终止支付')
  if ([PAYOUT_NO_PAY, '出款成功'].includes(fee.payoutStatus))
    throw new Error('款项已付出或无需出款，不可终止支付')
  if (hasPendingFlow(fee.id)) throw new Error('该费用有审批中的还款/结转/转化申请，暂不可终止支付')
  if ((Number(fee.repaidAmount) || 0) > 0 || (Number(fee.transferredAmount) || 0) > 0)
    throw new Error('该费用已有还款或结转记录，不可终止支付')
  const reason = toText(data.reason, 500)
  if (!reason) throw new Error('请填写终止原因')
  const before = { ...fee }
  const r = pushConversion(fee, 'terminate', { reason })
  logFeeAction(fee, before, `申请终止支付 ${r.code}：${reason}`, [
    ['terminateReason', '终止原因', '', reason],
    ['terminateStatus', '终止支付申请状态', '', r.status]
  ])
  return r
}
/**
 * 提交转化时按账单拆出新费用：承接源费用的项目/部门/出款单位，账号「1111不需支付」，无需出款。
 * 先置「审批中」，未确认/流程中金额记 0（避免与源费用的确认流程中金额重复计）；审批落定由 settleConvertedFees 处理
 */
function createConvertedFee(src, target, bill, conv) {
  const f = buildConvertedFee(src, target, bill, conv, nowDateTime())
  mockFees.unshift(f)
  recordAudit({
    entityType: 'biddingFee',
    entityId: f.id,
    entityName: feeAuditName(f),
    action: 'create',
    summary: `由${src.feeType}「${src.code}」拆分生成${target} ${bill.amount.toLocaleString()} 元（审批中）`,
    data: f,
    createMethod: '费用转化拆分'
  })
  return f
}

/** 拆出费用的纯构造（不入库、无副作用）：提交拆分与演示种子共用，保证两边字段口径一致 */
function buildConvertedFee(src, target, bill, conv, now) {
  const id = nextFeeId++
  const f = {
    id,
    code: nextBizCode('fee', id, now),
    biddingId: src.biddingId,
    // 不在此反查：本函数会被模块顶层的演示拆分种子调用，反查 bidding 有 TDZ 风险；读取时 withFeeRefCodes 会派生
    biddingName: src.biddingName,
    contractId: null,
    contractName: '',
    projectCategory: src.projectCategory || '',
    businessSegment: src.businessSegment || '',
    businessType: src.businessType || '',
    industryLine: src.industryLine || '',
    feeType: target,
    amount: bill.amount,
    applyDeptId: src.applyDeptId,
    payerUnit: src.payerUnit,
    payoutDate: todayStr(),
    promisedInvoiceDate: target === AGENCY_FEE_TYPE ? bill.promisedInvoiceDate : null,
    expectedRefundDate: target === '履约保证金' ? bill.expectedRefundDate : null,
    accounts: [
      {
        accountName: NO_PAY,
        bankName: NO_PAY,
        branchName: NO_PAY,
        accountNo: NO_PAY,
        amount: bill.amount,
        payeeType: '企业',
        isBasicAccount: '否',
        payRemark: ''
      }
    ],
    remark: `由${src.feeType}「${src.code}」转化（${conv.code}）`,
    attachments: [],
    applyStatus: '审批中',
    payoutStatus: PAYOUT_NO_PAY,
    submitTime: conv.applyTime,
    approveTime: null,
    transferFeeType: '',
    transferredAmount: 0,
    lastTransferTime: null,
    repaidAmount: 0,
    lastRepayTime: null,
    unconfirmedAmount: 0,
    confirmingAmount: 0,
    // 由哪张转化单生成：审批流挂在转化单上，本费用不再派生独立的费用申请审批
    convertId: conv.id,
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    sourceFeeId: src.id,
    applicant: conv.applicant,
    applicantId: conv.applicantId ?? null,
    createTime: now,
    updateTime: now
  }
  return f
}

/**
 * 拆出的费用随转化单审批落定：通过 → 审批通过、金额转未确认；
 * 驳回 → 保留记录置「已驳回」（金额不计，不可再做任何操作），源费用拆分记录仍可查看
 */
function settleConvertedFees(r, pass) {
  ;(r.createdFeeIds || []).forEach((id) => {
    const f = mockFees.find((x) => x.id === id)
    if (!f) return
    const before = { ...f }
    Object.assign(
      f,
      pass
        ? {
            applyStatus: '审批通过',
            approveTime: r.reviewTime,
            ...confirmPatchOf('审批通过', f.amount)
          }
        : { applyStatus: FEE_REJECTED, unconfirmedAmount: 0, confirmingAmount: 0 },
      { updateTime: r.reviewTime }
    )
    if (pass) remindPromisedInvoice(f)
    logFeeAction(
      f,
      before,
      `随${KIND_META[r.kind].category}申请 ${r.code}「${KIND_META[r.kind].category}审批」节点${pass ? '审批通过而生效' : '驳回而失效'}${r.reviewComment ? `，审批意见：${r.reviewComment}` : ''}`
    )
  })
}

/** 审批转化/报销/终止：通过按种类落账；驳回须填意见，释放确认流程中金额 */
export function reviewConversionMock(data = {}) {
  const r = mockConversions.find((x) => x.id === Number(data.id))
  if (!r) throw new Error('申请不存在')
  if (r.status !== '待审核') throw new Error('该申请已审批')
  const fee = mockFees.find((f) => f.id === r.feeId)
  if (!fee) throw new Error('费用记录不存在')
  assertFeeDataAccess(fee)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  const beforeStatus = r.status
  Object.assign(r, {
    status: pass ? '通过' : '驳回',
    reviewer: getAuditOperator() || '超级管理员',
    handlerId: currentUser().id,
    reviewTime: nowDateTime(),
    reviewComment: comment
  })
  const before = { ...fee }
  if (r.amount > 0)
    fee.confirmingAmount = round2(Math.max(0, (Number(fee.confirmingAmount) || 0) - r.amount))
  if (pass && r.kind === 'terminate') {
    Object.assign(fee, { payoutStatus: PAYOUT_TERMINATED, unconfirmedAmount: 0 })
  } else if (pass) {
    fee.transferredAmount = round2((Number(fee.transferredAmount) || 0) + r.amount)
    fee.unconfirmedAmount = round2(Math.max(0, (Number(fee.unconfirmedAmount) || 0) - r.amount))
    fee.transferFeeType = r.kind === 'fee' ? r.target : `经营费用（${r.reimburseType}）`
    fee.lastTransferTime = r.reviewTime
    // 拆出的费用在提交时已生成（审批中），这里只生效
    if (r.kind === 'fee') settleConvertedFees(r, true)
  } else if (r.kind === 'fee') {
    settleConvertedFees(r, false)
  }
  // 终止清零、转经营费用/转化扣减后归 0，同样联动关闭回款待办
  if (pass) closeRefundReminderIfSettled(fee)
  const category = KIND_META[r.kind].category
  logFeeAction(
    fee,
    before,
    `${category} ${r.code}「${category}审批」节点${pass ? '审批通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`,
    [
      ['conversionStatus', `${category}申请状态`, beforeStatus, r.status],
      ['reviewComment', '审批意见', '', comment]
    ]
  )
  return r
}

/** 转化申请主题 */
function conversionSubject(r) {
  if (r.kind === 'fee')
    return `转${r.target} ${r.bills.length} 张账单共 ${r.amount.toLocaleString()} 元`
  if (r.kind === 'reimburse')
    return `${r.reimburseType}·${r.subject} ${r.amount.toLocaleString()} 元`
  return `终止支付：${r.reason}`
}

/** 转化申请明细（发起节点意见） */
function conversionDetail(r) {
  if (r.kind === 'fee')
    return (
      r.bills
        .map(
          (b, i) =>
            `账单${i + 1} ${b.amount.toLocaleString()} 元${b.expectedRefundDate ? `·预计回款 ${b.expectedRefundDate}` : ''}${b.promisedInvoiceDate ? `·承诺开票 ${b.promisedInvoiceDate}` : ''}`
        )
        .join('；') + (r.reason ? `；说明：${r.reason}` : '')
    )
  if (r.kind === 'reimburse') {
    const e = r.expense
    return `报销人：${getUserNameByIdMock(e.reimburserId)}；部门：${getDepartmentNameByIdMock(e.deptId)}；报销内容：${r.reason}；冲销 ${e.offsetAmount.toLocaleString()} 元；报销明细 ${e.items.length} 条`
  }
  return `终止原因：${r.reason}`
}

/** 转化申请 → 审批流实例（可就地审批） */
function conversionFlowsOf(feeId, options) {
  return getConversionListMock(feeId, options).map((r) => {
    const id = FEE_CONVERT_FLOW_ID_BASE + r.id
    const meta = KIND_META[r.kind]
    return {
      id,
      entityType: 'biddingFee',
      entityId: r.feeId,
      category: meta.category,
      serialNo: r.code,
      flowName: meta.flowName,
      status: EXT_TO_FLOW[r.status] || '审批中',
      initiator: r.applicant,
      initiatorId: r.applicantId ?? null,
      initiateTime: r.applyTime,
      subject: conversionSubject(r),
      approverId: 1,
      handleable: r.status === '待审核',
      nodes: [
        {
          id: id * 100,
          seq: 0,
          nodeName: '发起申请',
          approver: r.applicant,
          result: '通过',
          comment: conversionDetail(r),
          time: r.applyTime
        },
        {
          id: id * 100 + 1,
          seq: 1,
          nodeName: `${meta.category}审批`,
          approver: r.reviewer || '',
          handlerId: r.handlerId ?? null,
          result: EXT_TO_RESULT[r.status] || '审批中',
          comment: r.reviewComment || '',
          time: r.reviewTime || null
        }
      ]
    }
  })
}

/** 新增费用申请 */
export function addFeeMock(data = {}) {
  const form = normalizeFeeSave(data)
  if (!form.biddingId) throw new Error('请选择投标项目')
  assertBiddingWritable(form.biddingId)
  if (data.submit) assertFeeSubmittable(form)
  const feeId = nextFeeId++
  const createdAt = nowDateTime()
  const newFee = {
    id: feeId,
    code: nextBizCode('fee', feeId, createdAt),
    // 关联合同（contractId/contractName）由 normalizeFeeSave 归一：仅履约保证金可选、须为本项目合同
    // 项目类别/业务类型已由 normalizeFeeSave 从关联项目带出
    ...form,
    // 申请/出款状态由系统维护：提交即「已提交 / 业务单审核中」，保存为「未提交 / 业务单填写中」
    applyStatus: data.submit ? '已提交' : '未提交',
    payoutStatus: data.submit ? '业务单审核中' : '业务单填写中',
    // 提交时间：审批记录「提交申请」节点用
    submitTime: data.submit ? nowDateTime() : null,
    approveTime: null,
    transferFeeType: '',
    transferredAmount: 0,
    lastTransferTime: null,
    repaidAmount: 0,
    lastRepayTime: null,
    // 提交即整笔进入确认流程中（未审批通过）；草稿为 0
    ...confirmPatchOf(data.submit ? '已提交' : '未提交', form.amount),
    // 旧缴纳/保证金字段：新申请表单不再录入，保留空值以兼容存量展示与导出
    payDate: null,
    originalDueDate: null,
    currentDueDate: null,
    status: '',
    refundDate: null,
    refundAmount: null,
    refundVoucher: '',
    // 发起人：当前登录操作人
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，账号 3 会撞上档案 3 李四
    applicantId: currentUser().id,
    createTime: createdAt,
    updateTime: createdAt
  }
  mockFees.unshift(newFee)
  if (data.submit) remindPromisedInvoice(newFee)
  // 记录新增费用操作日志
  recordAudit({
    entityType: 'biddingFee',
    entityId: newFee.id,
    entityName: feeAuditName(newFee),
    action: 'create',
    summary: `${data.submit ? '提交' : '保存'}${newFee.feeType}费用申请`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newFee
  })
  return withFeeRefCodes(newFee)
}

/** 更新费用记录 */
export function updateFeeMock(id, data) {
  const index = mockFees.findIndex((f) => f.id === id)
  if (index === -1) throw new Error('费用记录不存在')
  assertBiddingWritable(mockFees[index].biddingId)
  assertFeeNotVoided(id)
  assertFeeDraft(mockFees[index])
  // 只落表单可写键 + 归一派生（金额/项目快照）；作废派生字段、系统状态等回传值一律不落库
  const form = normalizeFeeSave(data || {}, mockFees[index])
  if (form.biddingId !== mockFees[index].biddingId) assertBiddingWritable(form.biddingId)
  if (data?.submit) assertFeeSubmittable(form)
  // 只有未提交草稿能走到这里（assertFeeDraft）；点「提交」进入审批，此后表单锁定
  const statusPatch = data?.submit
    ? {
        applyStatus: '已提交',
        payoutStatus: '业务单审核中',
        submitTime: nowDateTime(),
        // 提交即整笔进入确认流程中（按归一后的申请金额）
        ...confirmPatchOf('已提交', form.amount)
      }
    : {}
  data = { ...form, ...statusPatch }
  // 变更前快照，用于字段级差异
  const before = { ...mockFees[index] }
  mockFees[index] = {
    ...mockFees[index],
    ...data,
    updateTime: nowDateTime()
  }
  recordUpdate('biddingFee', id, feeAuditName(mockFees[index]), before, data, {
    summary: statusPatch.applyStatus ? '提交费用申请，进入业务单审核' : '保存草稿'
  })
  if (statusPatch.applyStatus) remindPromisedInvoice(mockFees[index])
  return true
}

// 费用记录不提供删除：统一走作废审批（申请/审批端点在 bidding.ts，配置在此登记）
registerVoidTarget('fee', {
  find: (id) => mockFees.find((f) => f.id === id),
  biddingIdOf: (r) => r.biddingId,
  labelOf: (r) => `${r.feeType}费用「${r.code || r.id}」`,
  auditType: 'biddingFee',
  // 费用日志按费用自身 id 挂（与本模块其余埋点一致），不按项目聚合
  auditIdOf: (r) => r.id,
  auditNameOf: (r) => feeAuditName(r),
  notFound: '费用记录不存在',
  // 投标/履约保证金同口径：作废通过即关闭回款待办
  onApproved: (r) => {
    completeReminderBySourceMock('biddingFeeRefund', r.id)
  },
  // 作废只对未提交的申请开放：提交后进入审批/出款流程，不走作废（申请与审批两处都校验）
  guard: (r) => {
    if (r.applyStatus !== '未提交') throw new Error('费用申请已提交，不可作废')
  }
})

/** 提交后表单锁定：只有未提交的费用申请可修改/提交 */
function assertFeeDraft(r) {
  if (!['未提交', '已撤回'].includes(r.applyStatus)) throw new Error('费用申请已提交，不可修改')
}

/** 作废审批中 / 已作废的费用不可再编辑或申请延期 */
function assertFeeNotVoided(id) {
  const { voidStatus } = deriveVoidState('fee', id)
  if (voidStatus === '已作废') throw new Error('该费用记录已作废，不可再操作')
  if (voidStatus === '作废审批中') throw new Error('该费用记录作废审批中，暂不可操作')
}

/** 指定费用的延期申请记录 */
export function getExtensionListMock(feeId, { internal = false } = {}) {
  if (!internal) assertFeeReadAccess(mockFees.find((f) => f.id === Number(feeId)))
  return mockExtensions
    .filter((e) => e.feeId === feeId)
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : -1))
}

/** 日期 YYYY-MM-DD 加 n 个月（月末溢出按目标月最后一天截断，如 08-31 + 6 → 02-28） */
function addMonths(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number)
  const last = new Date(y, m - 1 + n + 1, 0).getDate()
  const t = new Date(y, m - 1 + n, Math.min(d, last))
  const p = (x) => String(x).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

/**
 * 延期可选日期区间：起点为当前预计回款时间（已过期或未填按今天），
 * 新日期须晚于起点、且不超过起点后 6 个月
 */
export function extensionRangeOf(fee) {
  const today = todayStr()
  const cur = fee?.expectedRefundDate || ''
  const base = cur && cur > today ? cur : today
  return { base, max: addMonths(base, 6) }
}

/** 提交延期申请（投标保证金 / 履约保证金；提交后待审批，通过才改预计回款时间） */
export function addExtensionMock(data = {}) {
  const feeId = Number(data.feeId)
  const target = mockFees.find((f) => f.id === feeId)
  if (!target) throw new Error('费用记录不存在')
  // 延期申请挂在费用记录上，按其所属招投标项目判定可编辑性（含立项审批在途）
  assertBiddingWritable(target.biddingId)
  assertFeeNotVoided(feeId)
  if (!isBondFeeType(target.feeType)) throw new Error('仅履约保证金、投标保证金可申请延期')
  assertNotRejected(target)
  // 与超期判定同口径：投标保证金转来的履约保证金（无需出款）也视为已付出，可申请延期
  assertRepayable(target)
  if (mockExtensions.some((e) => e.feeId === feeId && e.status === '待审核'))
    throw new Error('已有延期申请在审批中')
  const newDueDate = String(data.newDueDate || '')
  const { base, max } = extensionRangeOf(target)
  if (!newDueDate) throw new Error('请选择延期后预计回款时间')
  if (newDueDate <= base) throw new Error(`延期后日期须晚于 ${base}`)
  if (newDueDate > max) throw new Error(`延期最长 6 个月，最晚可选 ${max}`)
  const reason = String(data.reason || '').trim()
  if (!reason) throw new Error('请填写延期原因')
  // 履约保证金：须关联合同（同项目下的合同）；无法关联时写明原因并上传附件
  let contractId = null
  let contractName = ''
  let noContractReason = ''
  let attachments = []
  let ccRecipients
  if (target.feeType === '履约保证金') {
    if (data.contractId) {
      const c = projectContract(target.biddingId, data.contractId)
      if (!c) throw new Error('关联合同须为本投标项目下的合同')
      contractId = c.id
      contractName = c.name
    } else {
      noContractReason = String(data.noContractReason || '').trim()
      attachments = Array.isArray(data.attachments) ? data.attachments : []
      if (!noContractReason) throw new Error('未关联合同时请写明无法关联的原因')
      if (!attachments.length) throw new Error('未关联合同时请上传附件')
    }
    ccRecipients = Object.fromEntries(
      FEE_EXTENSION_CC_ROLES.map(({ key, label }) => {
        const selected = data.ccRecipients?.[key]
        if (!Array.isArray(selected) || !selected.length) throw new Error(`请选择${label}抄送人`)
        const ids = [...new Set(selected.map(Number))]
        ids.forEach((id) => assertActiveUser(id, `${label}抄送人`))
        return [key, ids]
      })
    )
  }
  const newExt = {
    id: nextExtId++,
    feeId,
    // 申请时的预计回款时间快照：审批时对照「原 → 新」
    oldDueDate: target.expectedRefundDate || '',
    newDueDate,
    reason,
    contractId,
    contractName,
    noContractReason,
    attachments,
    ...(ccRecipients ? { ccRecipients, applicantUserId: currentUser().id } : {}),
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，账号 3 会撞上档案 3 李四
    applicantId: currentUser().id,
    applyTime: nowDateTime()
  }
  mockExtensions.unshift(newExt)
  // 延期申请挂到所属费用记录的操作日志；提交不改费用本身，明细只列申请单字段
  logFeeAction(
    target,
    { ...target },
    `提交延期申请：预计回款时间 ${newExt.oldDueDate || '-'} → ${newDueDate}`,
    [
      ['extDueDate', '延期后预计回款时间', newExt.oldDueDate, newDueDate],
      ['extReason', '延期原因', '', reason],
      ['extContract', '延期关联合同', '', contractName],
      ['noContractReason', '无法关联合同原因', '', noContractReason],
      ['extAttachments', '延期附件', '', fileNames(attachments)],
      ['extStatus', '延期申请状态', '', newExt.status]
    ]
  )
  return newExt
}

/**
 * 审批延期申请：通过后费用预计回款时间（及当前到期日）更新为新日期，
 * 并给发起人派「到期预警」回款提醒待办（截止为新日期当日 23:59）；驳回须填意见
 */
export function reviewExtensionMock(data = {}) {
  const ext = mockExtensions.find((e) => e.id === Number(data.id))
  if (!ext) throw new Error('延期申请不存在')
  if (ext.status !== '待审核') throw new Error('该延期申请已审批')
  const fee = mockFees.find((f) => f.id === ext.feeId)
  if (!fee) throw new Error('费用记录不存在')
  assertFeeDataAccess(fee)
  // 与超期反馈审批同口径：所属招投标项目已作废或立项审批在途时不可审批
  assertBiddingWritable(fee.biddingId)
  assertFeeNotVoided(fee.id)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  // 按审批流程配置校验审批人，申请人不能审批自己的延期
  const reviewer = assertApprover(getNodeApprover('feeExtension', '延期审批'))
  const beforeStatus = ext.status
  Object.assign(ext, {
    // 延期申请状态叫法：待审核/已通过/已驳回/已撤回（D29）
    status: pass ? '已通过' : '已驳回',
    reviewer,
    handlerId: currentUser().id,
    reviewTime: nowDateTime(),
    reviewComment: comment
  })
  const before = { ...fee }
  if (pass) {
    // 提交后表单锁定，延期是唯一能改预计回款时间的途径，故此处直接改存储而非走 updateFeeMock
    fee.expectedRefundDate = ext.newDueDate
    fee.currentDueDate = ext.newDueDate
    // 延期关联了合同而费用尚未指定合同时，回填到费用（履约保证金按合同汇总）
    if (ext.contractId && fee.contractId == null) {
      fee.contractId = ext.contractId
      fee.contractName = ext.contractName
    }
    fee.updateTime = ext.reviewTime
    // 旧日期的回款提醒标记为已被替换（抄送人历史中不再显示）后关闭，按新日期重新派发
    markFeeRefundRemindersReplacedMock(fee.id)
    completeReminderBySourceMock('biddingFeeRefund', fee.id)
    const assigneeId = ext.applicantUserId ?? uniqueUserIdByName(ext.applicant)
    // 只按当前抄送角色取人：改口径前提交的在途单据里残留的已下线角色（如财务）不再派发
    const ccIds = [
      ...new Set(FEE_EXTENSION_CC_ROLES.flatMap(({ key }) => ext.ccRecipients?.[key] ?? []))
    ].filter((id) => id !== assigneeId)
    const content = `${fee.feeType}「${fee.code}」延期后预计 ${ext.newDueDate} 回款，请按时跟进`
    addReminderMock({
      type: '到期预警',
      content: ext.ccRecipients
        ? `${fee.feeType}「${fee.code}」预计回款日由 ${ext.oldDueDate || '-'} 改为 ${ext.newDueDate}，未确认金额 ${Number(fee.unconfirmedAmount || 0).toLocaleString('zh-CN')} 元`
        : content,
      project: feeBiddingName(fee),
      deadline: `${ext.newDueDate} 23:59`,
      assigner: '系统提醒',
      assigneeId,
      assigneeName: ext.applicant,
      ccIds,
      priority: 'medium',
      path: '/bidding/fee',
      sourceType: 'biddingFeeRefund',
      sourceId: fee.id,
      sourceTodoId: fee.id
    })
  }
  logFeeAction(
    fee,
    before,
    `延期申请（${ext.oldDueDate || '-'} → ${ext.newDueDate}）「延期审批」节点${pass ? '审批通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`,
    [
      ['extStatus', '延期申请状态', beforeStatus, ext.status],
      ['reviewComment', '审批意见', '', comment]
    ]
  )
  return ext
}

/** 申请人撤回各类在途投标费用审批，并释放还款/结转/转化申请占用的金额。 */
export function withdrawFeeFlowMock(flowId, operatorId) {
  const id = Number(flowId)
  if (isOverdueFlowId(id)) {
    return withdrawOverdueFeedbackMock(id - FEE_OVERDUE_FLOW_ID_BASE, operatorId)
  }
  const assertApplicant = (record) => {
    // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
    const myId = currentUser().id
    // 只按编号认人：存量缺编号的记录已在加载期按唯一姓名回填，仍缺的一律拒绝，不再按姓名兜底（重名会认错人）
    if (record.applicantId == null || myId == null || Number(record.applicantId) !== Number(myId))
      throw new Error('仅申请人本人可撤回')
  }
  const feeFor = (record) => {
    if (!record) throw new Error('审批申请不存在')
    const fee = mockFees.find((item) => item.id === Number(record.feeId))
    if (!fee) throw new Error('费用记录不存在')
    assertFeeDataAccess(fee)
    assertApplicant(record)
    return fee
  }
  const finishRecord = (record, label) => {
    if (record.status !== '待审核') throw new Error('仅审批中的申请可撤回')
    const beforeStatus = record.status
    record.status = '已撤回'
    record.reviewer = getAuditOperator() || '超级管理员'
    record.handlerId = currentUser().id
    record.reviewTime = nowDateTime()
    record.reviewComment = '申请人主动撤回审批申请'
    return { beforeStatus, summary: `申请人撤回${label} ${record.code || ''}`.trim() }
  }

  if (id >= FEE_APPLY_FLOW_ID_BASE && id < FEE_EXT_FLOW_ID_BASE) {
    const fee = mockFees.find((item) => item.id === id - FEE_APPLY_FLOW_ID_BASE)
    if (!fee) throw new Error('费用记录不存在')
    assertFeeDataAccess(fee)
    assertApplicant({ applicant: fee.applicant, applicantId: fee.applicantId })
    if (!['已提交', '审批中'].includes(fee.applyStatus) || fee.convertId) {
      throw new Error('仅审批中的费用申请可撤回')
    }
    const before = { ...fee }
    fee.applyStatus = '已撤回'
    fee.payoutStatus = '业务单填写中'
    fee.approver = getAuditOperator()
    fee.handlerId = currentUser().id
    fee.approveTime = nowDateTime()
    fee.approveComment = '申请人主动撤回审批申请'
    fee.updateTime = fee.approveTime
    Object.assign(fee, confirmPatchOf('未提交', fee.amount))
    logFeeAction(fee, before, `申请人撤回投标费用申请 ${fee.code}`, [
      ['applyStatus', '费用申请状态', before.applyStatus, fee.applyStatus],
      ['approveComment', '处理意见', '', fee.approveComment]
    ])
    return true
  }

  let record
  let label
  if (id >= FEE_CONVERT_FLOW_ID_BASE) {
    record = mockConversions.find((item) => item.id === id - FEE_CONVERT_FLOW_ID_BASE)
    label = '费用转化申请'
  } else if (id >= FEE_TRANSFER_FLOW_ID_BASE) {
    record = mockTransfers.find((item) => item.id === id - FEE_TRANSFER_FLOW_ID_BASE)
    label = '费用结转申请'
  } else if (id >= FEE_REPAY_FLOW_ID_BASE) {
    record = mockRepayments.find((item) => item.id === id - FEE_REPAY_FLOW_ID_BASE)
    label = '费用还款申请'
  } else if (id >= FEE_EXT_FLOW_ID_BASE) {
    record = mockExtensions.find((item) => item.id === id - FEE_EXT_FLOW_ID_BASE)
    label = '费用延期申请'
  }
  const fee = feeFor(record)
  const before = { ...fee }
  const { beforeStatus, summary } = finishRecord(record, label || '费用申请')
  record.updateTime = record.reviewTime
  if (record.amount > 0) {
    fee.confirmingAmount = round2(Math.max(0, (Number(fee.confirmingAmount) || 0) - record.amount))
  }
  if (record.kind === 'fee') {
    ;(record.createdFeeIds || []).forEach((createdId) => {
      const child = mockFees.find((item) => item.id === createdId)
      if (!child) return
      const childBefore = { ...child }
      child.applyStatus = '已撤回'
      child.payoutStatus = '业务单填写中'
      child.approveTime = record.reviewTime
      child.approveComment = '关联申请人主动撤回审批申请'
      child.updateTime = record.reviewTime
      Object.assign(child, confirmPatchOf('未提交', child.amount))
      logFeeAction(child, childBefore, `关联转化申请撤回 ${record.code}`)
    })
  }
  const statusField =
    id < FEE_REPAY_FLOW_ID_BASE
      ? 'extStatus'
      : id < FEE_TRANSFER_FLOW_ID_BASE
        ? 'repayStatus'
        : id < FEE_CONVERT_FLOW_ID_BASE
          ? 'transferStatus'
          : 'conversionStatus'
  logFeeAction(fee, before, summary, [
    [statusField, `${label}状态`, beforeStatus, record.status],
    ['reviewComment', '处理意见', '', record.reviewComment]
  ])
  return true
}

// ==================== 操作日志基线登记 ====================
// entityName 拼「项目名-费用类型」，与本文件各埋点一致；feeType 已在加载时经
// FEE_TYPE_MIGRATE 改名，此处读的是迁移后的值
/**
 * 按投标费用的 status 反推创建之后的历史动作链。
 *
 * 费用 status 跨两个维度：
 * - 审批维度：待审核 → 通过 / 驳回
 * - 缴纳维度：待缴纳 → 已缴纳 → 待回款 → 已回款 → 已核销
 * 缴纳类状态隐含审批已通过，故先补一条审批通过再推缴纳链。
 *
 * @param f 费用记录
 * @returns 按时间先后排列的历史动作
 */
function deriveFeeHistory(f) {
  const acts = []
  const st = f.status
  // 缴纳维度的推进顺序，索引即进度
  const PAY_CHAIN = ['待缴纳', '已缴纳', '待回款', '已回款', '已核销']
  const payIdx = PAY_CHAIN.indexOf(st)
  // 操作人口径：审批由管理员执行，缴纳/回款由申请人登记
  const ADMIN = '超级管理员'
  const applicant = f.applicant || ADMIN
  // 1. 审批结果
  if (st === '通过' || payIdx >= 0) {
    acts.push({ action: 'action', operator: ADMIN, summary: `${f.feeType}费用审批通过` })
  } else if (st === '驳回') {
    acts.push({ action: 'action', operator: ADMIN, summary: `${f.feeType}费用审批驳回` })
  }
  // 2. 缴纳链逐级推进（锚定 payDate/refundDate 这类真实日期）
  for (let i = 1; i <= payIdx; i++) {
    const to = PAY_CHAIN[i]
    const at =
      to === '已缴纳' && f.payDate
        ? `${f.payDate} 10:00:00`
        : to === '已回款' && f.refundDate
          ? `${f.refundDate} 10:00:00`
          : undefined
    acts.push({ action: 'status', operator: applicant, summary: `费用状态变更为「${to}」`, at })
  }
  return acts
}

// 操作日志读取守卫（3.5.1 通用规则）：与费用详情同口径（投标负责人数据范围 + 回款待办 / 超期反馈抄送人只读）；
// 费用只作废不物理删除，记录总能查到
registerAuditReadGuard('biddingFee', (id) => {
  const fee = mockFees.find((f) => f.id === Number(id))
  if (!fee) return false
  try {
    assertFeeReadAccess(fee)
    return true
  } catch {
    return false
  }
})

registerAuditBaseline('biddingFee', {
  records: () => mockFees,
  id: (f) => f.id,
  name: (f) => feeAuditName(f),
  operator: (f) => f.applicant,
  time: (f) => f.createTime,
  // 创建方式：有源费用的是转化拆分生成，与运行时 createConvertedFee 同口径
  createMethod: (f) => (f.sourceFeeId ? '费用转化拆分' : '手工新增'),
  // 拆出的费用不是「申请」来的，基线首条写明拆分来源（与运行时提交拆分的日志口径一致）
  summary: (f) => {
    const src = f.sourceFeeId ? mockFees.find((x) => x.id === f.sourceFeeId) : null
    return src
      ? `由${src.feeType}「${src.code}」拆分生成${f.feeType} ${Number(f.amount).toLocaleString()} 元`
      : `申请${f.feeType}费用`
  },
  // 演示数据的 status 是写死的终态，按状态反推补齐审批与缴纳历史
  derive: (f) => deriveFeeHistory(f),
  // 费用状态流转与退款登记由 derive 逐条产出；updateTime 是「最后更新」，不属于创建时内容
  snapshotExclude: ['status', 'refundDate', 'refundAmount', 'refundVoucher', 'updateTime']
})

// ==================== 拆分演示种子（转招标代理费 / 转履约保证金） ====================
// 必须放文件末尾：前面的状态轮转 / 金额口径（confirmPatchOf）会整体重写 mockFees，放前面会被冲掉。
// 只用纯构造（buildConvertedFee）+ 本模块状态，不调跨模块函数（待办 / 审计 / 项目反查），免得顶层撞初始化顺序。
// 源费用只取「审批通过」的投标保证金（两种转化都允许、无需判中标），避开探针点名的费用 id。
const SEED_SPLIT_AVOID = new Set([1, 3, 6, 9, 10, 11, 15, 17, 18, 21, 25, 26, 30])
/**
 * 按源费用分组：一笔费用可多次拆分，每组依次拆出 2~5 条。
 * 每条 [转化目标, 审批结果, 转化金额占「当前剩余可用额度」的比例, 申请日]，同组按时间先后执行，额度逐条递减
 */
const SEED_SPLIT_PLAN = [
  [
    ['招标代理费', '通过', 0.2, '2026-07-12 10:20:00'],
    ['履约保证金', '通过', 0.3, '2026-07-14 09:15:00'],
    ['招标代理费', '驳回', 0.1, '2026-07-16 15:40:00'],
    ['履约保证金', '待审核', 0.25, '2026-07-21 11:00:00']
  ],
  [
    ['履约保证金', '通过', 0.4, '2026-07-15 14:05:00'],
    ['招标代理费', '通过', 0.2, '2026-07-19 10:30:00'],
    ['履约保证金', '通过', 0.3, '2026-07-26 16:10:00']
  ],
  [
    ['招标代理费', '待审核', 0.2, '2026-07-18 09:40:00'],
    ['履约保证金', '驳回', 0.4, '2026-07-20 16:30:00']
  ],
  [
    ['招标代理费', '通过', 0.15, '2026-07-22 11:10:00'],
    ['招标代理费', '通过', 0.15, '2026-07-24 09:50:00'],
    ['履约保证金', '通过', 0.3, '2026-07-27 14:20:00'],
    ['履约保证金', '驳回', 0.2, '2026-07-29 10:45:00'],
    ['招标代理费', '待审核', 0.3, '2026-08-02 15:30:00']
  ],
  [
    ['履约保证金', '待审核', 0.5, '2026-07-25 15:00:00'],
    ['招标代理费', '驳回', 0.15, '2026-07-28 10:00:00'],
    ['招标代理费', '通过', 0.2, '2026-07-30 13:25:00']
  ],
  [
    ['履约保证金', '通过', 0.35, '2026-08-01 09:30:00'],
    ['招标代理费', '通过', 0.25, '2026-08-04 11:40:00'],
    ['履约保证金', '待审核', 0.3, '2026-08-06 16:00:00']
  ]
]
// 审批人 / 审批时间 / 驳回意见：同一演示口径
const SEED_SPLIT_REVIEWER = '超级管理员'
const SEED_SPLIT_REJECT = '金额与合同约定不符，请核实后重新发起'
const seedSplitSources = mockFees
  .filter(
    (f) =>
      f.feeType === '投标保证金' &&
      f.applyStatus === '审批通过' &&
      Number(f.unconfirmedAmount) > 0 &&
      !SEED_SPLIT_AVOID.has(f.id) &&
      // 已出款演示种子保持「未转化、可全额操作」的干净样本，不当拆分源
      f.id < seedPaidOutBaseId
  )
  .sort((a, b) => a.id - b.id)
SEED_SPLIT_PLAN.forEach((group, gi) => {
  // 源费用不够时轮转复用；同组共用一笔源费用，额度按剩余可用逐条重新算
  const src = seedSplitSources[gi % Math.max(1, seedSplitSources.length)]
  if (src) group.forEach((step) => seedSplitOnce(src, step))
})

/** 对源费用执行一次演示拆分：建转化单 + 拆出费用，并按审批结果落定双方金额 */
function seedSplitOnce(src, [target, result, ratio, applyTime]) {
  const amount = round2(repayableOf(src) * ratio)
  if (!(amount > 0)) return
  const id = nextConversionId++
  const done = result !== '待审核'
  const reviewTime = done ? applyTime.replace(/ \d{2}:/, ' 17:') : null
  const conv = {
    id,
    code: `${KIND_META.fee.prefix}-${String(id).padStart(4, '0')}`,
    feeId: src.id,
    kind: 'fee',
    target,
    bills: [{ amount, expectedRefundDate: '', promisedInvoiceDate: '' }],
    createdFeeIds: [],
    amount,
    reason: '',
    attachments: [],
    status: result,
    reviewer: done ? SEED_SPLIT_REVIEWER : '',
    reviewTime,
    reviewComment: result === '驳回' ? SEED_SPLIT_REJECT : '',
    applicant: src.applicant || SEED_SPLIT_REVIEWER,
    applyTime,
    // 与 pushConversion 同口径：申请时定格未确认 / 可用额度（下方落定审批结果前取值）
    unconfirmedSnapshot: round2(src.unconfirmedAmount),
    repayableSnapshot: repayableOf(src)
  }
  mockConversions.unshift(conv)
  const child = buildConvertedFee(src, target, conv.bills[0], conv, applyTime)
  // 拆出费用状态与源费用金额按真实审批口径落定（同 reviewConversionMock / settleConvertedFees）
  if (result === '通过') {
    Object.assign(child, {
      applyStatus: '审批通过',
      approveTime: reviewTime,
      updateTime: reviewTime,
      ...confirmPatchOf('审批通过', amount)
    })
    src.transferredAmount = round2((Number(src.transferredAmount) || 0) + amount)
    src.unconfirmedAmount = round2(Math.max(0, (Number(src.unconfirmedAmount) || 0) - amount))
    src.transferFeeType = target
    src.lastTransferTime = reviewTime
    // 不在此联动关闭回款待办：本段只用本模块状态（见段首说明）。加载期没有任何回款待办
    // 指向拆分源费用：回款待办只在运行期延期审批通过时派发，种子回款待办只挂在履约保证金 11 / 13 上，
    // 而拆分源只取投标保证金。运行期的转化审批走 reviewConversionMock，那里已联动关闭
  } else if (result === '驳回') {
    Object.assign(child, { applyStatus: FEE_REJECTED, updateTime: reviewTime })
  } else {
    // 待审核：金额占用源费用的确认流程中
    src.confirmingAmount = round2((Number(src.confirmingAmount) || 0) + amount)
  }
  conv.createdFeeIds = [child.id]
  mockFees.push(child)
}

// 存量种子只记了申请人姓名：加载期一次性按唯一姓名回填编号（须在上方全部补种之后），
// 撤回等只按编号认人；重名或档案里没有此人的保持 null，宁可谁都撤不了也不认错人
;[mockFees, mockExtensions, mockRepayments, mockTransfers, mockConversions].forEach((records) =>
  backfillPersonIdsByUniqueName(records, [['applicantId', 'applicant']])
)
// 处理人同理：费用申请记 approver、其余子单记 reviewer，只回填已处理的单（代审取括号前本人）；
// 延期种子已直接写处理人编号（已有编号的记录回填跳过），这里主要补费用申请与拆分转化种子
// 已通过 / 已驳回的费用申请种子多数没记 approver，审批记录展示兜底为「超级管理员」，回填按同一兜底解析；
// 已驳回也是处理过的终态，须带处理人编号，否则处理人在「我已审批」里看不到自己驳回的单
backfillHandlerIdsByUniqueName(
  // 转化拆出的费用（有 convertId）走转化单审批流，处理人记在转化单 reviewer 上，不按费用兜底补成超管
  mockFees.filter(
    (f) => f.convertId == null && (f.applyStatus === '审批通过' || f.applyStatus === '已驳回')
  ),
  'handlerId',
  'approver',
  '超级管理员'
)
;[mockExtensions, mockRepayments, mockTransfers, mockConversions].forEach((records) =>
  backfillHandlerIdsByUniqueName(
    records.filter((r) => r.status !== '待审核'),
    'handlerId',
    'reviewer'
  )
)
