// @ts-nocheck
/**
 * 投标费用管理 Mock 数据（费用记录 + 延期申请子表 + 用印申请）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { stampBizCode, nextBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'

// 注册投标费用审计字段中文名
registerEntityFields('biddingFee', {
  biddingName: '关联招投标项目',
  contractName: '关联合同',
  feeType: '费用类型',
  amount: '费用金额(元)',
  payDate: '缴纳日期',
  originalDueDate: '原到期日',
  currentDueDate: '当前到期日',
  status: '费用状态',
  refundDate: '退款日期',
  refundAmount: '退款金额(元)',
  payVoucher: '缴纳凭证',
  refundVoucher: '退款凭证',
  overdueNote: '逾期说明',
  updateTime: '最后更新时间'
})

// 注册用印申请审计字段中文名（独立 entityType，避免与费用 id 冲突串数据）
registerEntityFields('sealApply', {
  biddingName: '关联招投标项目',
  reason: '用印事由',
  sealType: '印章类型',
  copies: '用印份数',
  attachment: '附件',
  status: '审批状态',
  applicant: '申请人'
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
    payVoucher: '保证金缴纳回单.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '文件费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '保证金缴纳回单.pdf',
    refundVoucher: '保证金退还回单.pdf',
    overdueNote: '',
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
    payVoucher: '地铁项目保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '开标后30日内退还',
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
    payVoucher: '文件费电子发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '代理费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '规划项目保证金回单.pdf',
    refundVoucher: '保证金退还凭证.pdf',
    overdueNote: '',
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
    payVoucher: '港口保证金回单.pdf',
    refundVoucher: '港口保证金退还.pdf',
    overdueNote: '',
    applicant: '超级管理员',
    createTime: '2026-05-10 08:50:00'
  },
  {
    id: 11,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    contractId: 12,
    contractName: '扬州港智慧调度系统建设合同',
    feeType: '履约保证金',
    amount: 370000,
    payDate: '2026-06-10',
    originalDueDate: '2027-06-10',
    currentDueDate: '2027-06-10',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    payVoucher: '履约保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '合同履约期满后退还',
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
    payVoucher: '',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '履约保证金缴纳回单.pdf',
    refundVoucher: '',
    overdueNote: '已逾期3天，需财务催办退还',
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
    payVoucher: '燃料管控文件费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '调度升级保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '安徽配网保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '开标后已申请延期退还',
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
    payVoucher: '山东功率预测保证金回单.pdf',
    refundVoucher: '山东功率预测保证金退还.pdf',
    overdueNote: '',
    applicant: '张伟',
    createTime: '2026-06-18 10:00:00'
  },
  {
    id: 19,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    contractId: 15,
    contractName: '国网山东功率预测系统建设合同',
    feeType: '履约保证金',
    amount: 350000,
    payDate: '2026-07-01',
    originalDueDate: '2027-07-01',
    currentDueDate: '2027-07-01',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    payVoucher: '山东功率预测履约保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '合同履约期满后退还',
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
    payVoucher: '华电湖北保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '未中标，等待招标方退还',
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
    payVoucher: '冀北储能保证金回单.pdf',
    refundVoucher: '冀北储能保证金退还.pdf',
    overdueNote: '',
    applicant: '张伟',
    createTime: '2026-05-22 09:00:00'
  },
  {
    id: 22,
    biddingId: 17,
    biddingName: '国网冀北张家口储能电站管理系统',
    contractId: 17,
    contractName: '冀北储能电站管理系统建设合同',
    feeType: '履约保证金',
    amount: 310000,
    payDate: '2026-06-10',
    originalDueDate: '2027-06-10',
    currentDueDate: '2027-06-10',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    payVoucher: '冀北储能履约保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '中广核文件费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '三峡风电保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '已中标，待转履约保证金后退还',
    applicant: '李娜',
    createTime: '2026-06-12 09:00:00'
  },
  {
    id: 26,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    contractId: 28,
    contractName: '国电投上海光伏运维平台建设合同',
    feeType: '履约保证金',
    amount: 230000,
    payDate: '2026-06-18',
    originalDueDate: '2027-06-18',
    currentDueDate: '2027-06-18',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    payVoucher: '国电投履约保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '无锡规划文件费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '江西营销代理费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
    applicant: '李娜',
    createTime: '2026-06-28 10:00:00'
  },
  {
    id: 29,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    contractId: 3,
    contractName: '苏州园区智慧安防建设合同',
    feeType: '履约保证金',
    amount: 130000,
    payDate: '2026-06-30',
    originalDueDate: '2027-06-30',
    currentDueDate: '2027-06-30',
    status: '已缴纳',
    refundDate: null,
    refundAmount: null,
    payVoucher: '苏州安防履约保证金回单.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    payVoucher: '扬州港文件费发票.pdf',
    refundVoucher: '',
    overdueNote: '',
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
    status: '通过',
    reviewer: '财务经理',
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
    status: '通过',
    reviewer: '财务经理',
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
    status: '驳回',
    reviewer: '财务总监',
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
    status: '通过',
    reviewer: '财务经理',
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
    status: '驳回',
    reviewer: '财务总监',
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
    status: '通过',
    reviewer: '财务经理',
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
    status: '通过',
    reviewer: '财务总监',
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
    status: '驳回',
    reviewer: '财务总监',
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
    status: '通过',
    reviewer: '财务经理',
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
    status: '驳回',
    reviewer: '财务总监',
    reviewTime: '2026-07-10 10:00:00',
    reviewComment: '验收已完成，应按期退还，不予延期。',
    applicant: '超级管理员',
    applyTime: '2026-07-09 15:00:00'
  }
]

// 用印申请（覆盖 审批中/已通过/已驳回 三种状态，多种印章类型）
const mockSeals = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    reason: '投标文件需加盖公章后提交招标方',
    sealType: '公章',
    copies: 3,
    attachment: '投标文件正本.pdf',
    status: '已通过',
    applicant: '超级管理员',
    applyTime: '2026-06-22 09:30:00'
  },
  {
    id: 2,
    biddingId: 4,
    biddingName: '南京地铁5号线综合监控系统集成',
    reason: '投标保证金银行保函需加盖财务专用章',
    sealType: '财务专用章',
    copies: 2,
    attachment: '保函申请材料.pdf',
    status: '已通过',
    applicant: '超级管理员',
    applyTime: '2026-07-05 10:15:00'
  },
  {
    id: 3,
    biddingId: 5,
    biddingName: '省人民医院智慧病房信息化建设',
    reason: '投标授权委托书需加盖公章及法人章',
    sealType: '法人章',
    copies: 1,
    attachment: '法人授权委托书.pdf',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: '2026-07-07 16:20:00'
  },
  {
    id: 4,
    biddingId: 2,
    biddingName: '中石化华东智慧管网数字化项目',
    reason: '联合体投标协议需加盖合同专用章',
    sealType: '合同专用章',
    copies: 4,
    attachment: '联合体协议.pdf',
    status: '已驳回',
    applicant: '超级管理员',
    applyTime: '2026-07-04 11:00:00'
  },
  {
    id: 5,
    biddingId: 8,
    biddingName: '扬州港智慧港口调度系统',
    reason: '中标后合同签订需加盖合同专用章',
    sealType: '合同专用章',
    copies: 2,
    attachment: '港口项目合同.pdf',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: '2026-07-08 09:00:00'
  },
  {
    id: 6,
    biddingId: 9,
    biddingName: '国能江苏火电厂智能燃料管控系统',
    reason: '投标报名登记表需加盖公章',
    sealType: '公章',
    copies: 2,
    attachment: '燃料管控报名登记表.pdf',
    status: '已通过',
    applicant: '张伟',
    applyTime: '2026-07-06 09:00:00'
  },
  {
    id: 7,
    biddingId: 11,
    biddingName: '江苏电网调度自动化系统升级',
    reason: '投标保证金转账凭证需加盖财务专用章',
    sealType: '财务专用章',
    copies: 1,
    attachment: '调度升级保证金凭证.pdf',
    status: '已通过',
    applicant: '张伟',
    applyTime: '2026-07-02 09:30:00'
  },
  {
    id: 8,
    biddingId: 12,
    biddingName: '大唐淮南电厂智慧安全管控平台',
    reason: '投标授权委托书需加盖法人章',
    sealType: '法人章',
    copies: 1,
    attachment: '淮南项目法人授权书.pdf',
    status: '审批中',
    applicant: '李娜',
    applyTime: '2026-07-08 10:00:00'
  },
  {
    id: 9,
    biddingId: 13,
    biddingName: '国网安徽配电网自动化改造工程',
    reason: '投标文件正本需加盖公章',
    sealType: '公章',
    copies: 3,
    attachment: '安徽配网投标文件正本.pdf',
    status: '已通过',
    applicant: '张伟',
    applyTime: '2026-07-04 09:00:00'
  },
  {
    id: 10,
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    reason: '核安全资质承诺函需加盖公章及法人章',
    sealType: '法人章',
    copies: 2,
    attachment: '中广核资质承诺函.pdf',
    status: '已驳回',
    applicant: '张伟',
    applyTime: '2026-07-03 11:00:00'
  },
  {
    id: 11,
    biddingId: 15,
    biddingName: '国网山东新能源功率预测系统',
    reason: '中标合同签订需加盖合同专用章',
    sealType: '合同专用章',
    copies: 2,
    attachment: '山东功率预测合同.pdf',
    status: '已通过',
    applicant: '张伟',
    applyTime: '2026-06-30 10:00:00'
  },
  {
    id: 12,
    biddingId: 16,
    biddingName: '华电湖北水电站群集中监控系统',
    reason: '投标文件副本需加盖公章',
    sealType: '公章',
    copies: 4,
    attachment: '华电湖北投标文件副本.pdf',
    status: '已通过',
    applicant: '李娜',
    applyTime: '2026-06-15 09:00:00'
  },
  {
    id: 13,
    biddingId: 25,
    biddingName: '国网江西电力营销稽查分析系统',
    reason: '资信证明文件需加盖财务专用章',
    sealType: '财务专用章',
    copies: 2,
    attachment: '江西营销资信证明.pdf',
    status: '审批中',
    applicant: '李娜',
    applyTime: '2026-07-07 10:00:00'
  },
  {
    id: 14,
    biddingId: 27,
    biddingName: '三峡能源陆上风电集控中心建设',
    reason: '中标通知确认函需加盖公章',
    sealType: '公章',
    copies: 1,
    attachment: '三峡风电确认函.pdf',
    status: '已通过',
    applicant: '李娜',
    applyTime: '2026-06-20 09:00:00'
  },
  {
    id: 15,
    biddingId: 28,
    biddingName: '国电投上海分布式光伏运维平台',
    reason: '合同签订需加盖合同专用章',
    sealType: '合同专用章',
    copies: 3,
    attachment: '国电投光伏合同.pdf',
    status: '已通过',
    applicant: '张伟',
    applyTime: '2026-06-17 10:00:00'
  },
  {
    id: 16,
    biddingId: 24,
    biddingName: '国投雅砻江水风光互补调度系统',
    reason: '联合体投标协议需加盖法人章',
    sealType: '法人章',
    copies: 2,
    attachment: '雅砻江联合体协议.pdf',
    status: '审批中',
    applicant: '张伟',
    applyTime: '2026-07-08 11:00:00'
  },
  {
    id: 17,
    biddingId: 10,
    biddingName: '华能南通电厂脱硫脱硝环保改造',
    reason: '资格预审申请文件需加盖财务专用章',
    sealType: '财务专用章',
    copies: 2,
    attachment: '南通环保资审文件.pdf',
    status: '已驳回',
    applicant: '李娜',
    applyTime: '2026-07-06 14:00:00'
  },
  {
    id: 18,
    biddingId: 30,
    biddingName: '中核西南院实验室能源计量系统',
    reason: '投标报名材料需加盖公章',
    sealType: '公章',
    copies: 1,
    attachment: '中核西南院报名材料.pdf',
    status: '审批中',
    applicant: '张伟',
    applyTime: '2026-07-08 15:00:00'
  }
]

mockFees.push(
  ...Array.from({ length: 15 }, (_, index) => ({
    ...mockFees[index % 15],
    id: index + 31,
    biddingId: (index % 17) + 33,
    biddingName: `区域招投标费用场景${index + 1}`,
    feeType: ['招标文件费', '投标保证金', '招标代理费', '履约保证金'][index % 4],
    amount: 1.5 + index * 2.25,
    status: ['待缴纳', '已缴纳', '待回款', '已回款', '已核销'][index % 5],
    dueDate: `2026-08-${String((index % 25) + 1).padStart(2, '0')}`,
    ownerName: ['超级管理员', '张伟', '李娜'][index % 3],
    createTime: `2026-07-${String((index % 10) + 1).padStart(2, '0')} 09:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockSeals.push(
  ...Array.from({ length: 6 }, (_, index) => ({
    ...mockSeals[index % 12],
    id: index + 19,
    biddingId: (index % 17) + 33,
    biddingName: `区域项目用印申请${index + 1}`,
    status: ['审批中', '已通过', '已驳回'][index % 3],
    applicant: ['张伟', '李娜', '王强'][index % 3],
    applyTime: `2026-07-${String(index + 4).padStart(2, '0')} 10:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// ==================== 枚举归一化迁移 ====================
// 费用类型改名：招标文件费→投标报名费、招标代理费→投标代理费
const FEE_TYPE_MIGRATE = { 招标文件费: '投标报名费', 招标代理费: '投标代理费' }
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
  if (f.updateTime == null) f.updateTime = f.createTime || new Date().toLocaleString('zh-CN')
})

// 延期子表状态改名：通过→已通过、驳回→已驳回
const EXT_STATUS_MIGRATE = { 通过: '已通过', 驳回: '已驳回' }
mockExtensions.forEach((e) => {
  e.status = EXT_STATUS_MIGRATE[e.status] || e.status
})

// 业务编号补齐（FY-年月-流水-校验位）
stampBizCode(mockFees, 'fee')

let nextFeeId = 46
let nextExtId = 16
let nextSealId = 25

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 费用列表 */
export function getFeeListMock(params = {}) {
  const { biddingName, feeType, status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockFees]
  if (biddingName) list = list.filter((f) => f.biddingName.includes(biddingName))
  if (feeType) list = list.filter((f) => f.feeType === feeType)
  if (status) list = list.filter((f) => f.status === status)
  return paginate(list, page, pageSize)
}

/** 新增费用申请 */
export function addFeeMock(data) {
  const feeId = nextFeeId++
  const createdAt = new Date().toLocaleString('zh-CN')
  const newFee = {
    id: feeId,
    code: nextBizCode('fee', feeId, createdAt),
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    contractId: data.contractId ?? null,
    contractName: data.contractName || '',
    feeType: data.feeType || '',
    amount: data.amount ?? 0,
    payDate: data.payDate || null,
    originalDueDate: data.originalDueDate || null,
    currentDueDate: data.originalDueDate || null,
    status: data.status || '已缴纳',
    refundDate: data.refundDate || null,
    refundAmount: data.refundAmount ?? null,
    payVoucher: data.payVoucher || '',
    refundVoucher: data.refundVoucher || '',
    overdueNote: '',
    applicant: '超级管理员',
    createTime: createdAt,
    updateTime: createdAt
  }
  mockFees.unshift(newFee)
  // 记录新增费用操作日志
  recordAudit({
    entityType: 'biddingFee',
    entityId: newFee.id,
    entityName: `${newFee.biddingName}-${newFee.feeType}`,
    action: 'create',
    summary: `新增${newFee.feeType}费用申请`
  })
  return newFee
}

/** 更新费用记录 */
export function updateFeeMock(id, data) {
  const index = mockFees.findIndex((f) => f.id === id)
  if (index === -1) throw new Error('费用记录不存在')
  // 变更前快照，用于字段级差异
  const before = { ...mockFees[index] }
  mockFees[index] = {
    ...mockFees[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  recordUpdate(
    'biddingFee',
    id,
    `${mockFees[index].biddingName}-${mockFees[index].feeType}`,
    before,
    data
  )
  return true
}

/** 删除费用记录 */
export function deleteFeeMock(id) {
  const index = mockFees.findIndex((f) => f.id === id)
  if (index === -1) throw new Error('费用记录不存在')
  const removed = mockFees[index]
  mockFees.splice(index, 1)
  // 记录删除费用操作日志
  recordAudit({
    entityType: 'biddingFee',
    entityId: id,
    entityName: `${removed.biddingName}-${removed.feeType}`,
    action: 'delete',
    summary: `删除${removed.feeType}费用记录`
  })
  return true
}

/** 指定费用的延期申请记录 */
export function getExtensionListMock(feeId) {
  return mockExtensions
    .filter((e) => e.feeId === feeId)
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : -1))
}

/** 提交延期申请 */
export function addExtensionMock(data) {
  const newExt = {
    id: nextExtId++,
    feeId: data.feeId,
    newDueDate: data.newDueDate || '',
    reason: data.reason || '',
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: '超级管理员',
    applyTime: new Date().toLocaleString('zh-CN')
  }
  mockExtensions.unshift(newExt)
  // 延期申请挂到所属费用记录的操作日志
  const fee = mockFees.find((f) => f.id === data.feeId)
  recordAudit({
    entityType: 'biddingFee',
    entityId: data.feeId,
    entityName: fee ? `${fee.biddingName}-${fee.feeType}` : '费用记录',
    action: 'action',
    summary: `提交延期申请，新到期日 ${newExt.newDueDate}`
  })
  return newExt
}

/** 用印申请列表 */
export function getSealListMock(params = {}) {
  const { status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockSeals]
  if (status) list = list.filter((s) => s.status === status)
  return paginate(list, page, pageSize)
}

/** 发起用印申请 */
export function addSealMock(data) {
  const newSeal = {
    id: nextSealId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    reason: data.reason || '',
    sealType: data.sealType || '',
    copies: data.copies ?? 1,
    attachment: data.attachment || '',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: new Date().toLocaleString('zh-CN')
  }
  mockSeals.unshift(newSeal)
  // 用印申请挂到所属招投标项目的操作日志
  recordAudit({
    entityType: 'bidding',
    entityId: newSeal.biddingId,
    entityName: newSeal.biddingName,
    action: 'action',
    summary: `发起用印申请（${newSeal.sealType}）`
  })
  // 同时按用印申请自身维度记录，供用印列表查看独立操作日志
  recordAudit({
    entityType: 'sealApply',
    entityId: newSeal.id,
    entityName: newSeal.biddingName,
    action: 'create',
    summary: `发起用印申请（${newSeal.sealType} × ${newSeal.copies}份）`
  })
  return newSeal
}
