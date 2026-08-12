// @ts-nocheck
/**
 * 合同流程 Mock 数据（提交审批 + 审批待办/历史 + 档案归档 + 续签顺延）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit } from './auditLog'
import { isBlankDraftApproved } from './blankDraftApproval'
import { addReminderMock, resolveRemindersMock } from './reminder'

// 审批待办（当前节点：部门经理/法务/总经理）
const mockApprovals = [
  {
    id: 1,
    contractId: 2,
    contractCode: 'CT2026002',
    contractName: '国网江苏电力营销系统升级订单合同',
    customerName: '国家电网江苏电力公司',
    amount: 620,
    initiator: '超级管理员',
    initiateTime: '2026-06-18 14:00:00',
    currentNode: '部门经理',
    status: '审批中'
  },
  {
    id: 2,
    contractId: 7,
    contractCode: 'CT2026007',
    contractName: '中石化华东智慧管网运维范围补充协议',
    customerName: '中石化华东分公司',
    amount: 120,
    initiator: '超级管理员',
    initiateTime: '2026-06-26 15:30:00',
    currentNode: '法务',
    status: '审批中'
  },
  {
    id: 3,
    contractId: 13,
    contractCode: 'CT2026011',
    contractName: '国网浙江电力调度系统改造订单合同',
    customerName: '国家电网浙江电力公司',
    amount: 430,
    initiator: '李慧敏',
    initiateTime: '2026-06-05 15:30:00',
    currentNode: '总经理',
    status: '审批中'
  },
  {
    id: 4,
    contractId: 20,
    contractCode: 'CT2026016',
    contractName: '国电投黄河水电光伏电站巡检订单合同',
    customerName: '黄河上游水电开发有限责任公司',
    amount: 320,
    initiator: '李慧敏',
    initiateTime: '2026-05-25 15:30:00',
    currentNode: '部门经理',
    status: '审批中'
  },
  {
    id: 5,
    contractId: 25,
    contractCode: 'CT2026019',
    contractName: '中广核广西信息化服务外包子合同',
    customerName: '中广核广西防城港核电有限公司',
    amount: 160,
    initiator: '王建国',
    initiateTime: '2026-04-25 15:30:00',
    currentNode: '法务',
    status: '审批中'
  },
  {
    id: 6,
    contractId: 40,
    contractCode: 'CT2026030',
    contractName: '国网湖北电力智能变电站改造框架合同',
    customerName: '国家电网湖北电力公司',
    amount: 580,
    initiator: '王建国',
    initiateTime: '2026-07-08 10:00:00',
    currentNode: '总经理',
    status: '审批中'
  },
  {
    id: 7,
    contractId: 41,
    contractCode: 'CT2026031',
    contractName: '华能陕西风电场技术支撑订单合同',
    customerName: '华能陕西发电有限公司',
    amount: 260,
    initiator: '李慧敏',
    initiateTime: '2026-07-08 14:00:00',
    currentNode: '部门经理',
    status: '审批中'
  }
]

// 审批历史
const mockHistories = [
  {
    id: 1,
    contractId: 1,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '同意',
    approveTime: '2026-06-12 10:00:00'
  },
  {
    id: 2,
    contractId: 1,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '通过',
    comment: '条款合规',
    approveTime: '2026-06-13 15:00:00'
  },
  {
    id: 3,
    contractId: 1,
    seq: 3,
    node: '总经理',
    approver: '总经理',
    result: '通过',
    comment: '批准生效',
    approveTime: '2026-06-14 09:00:00'
  },
  {
    id: 4,
    contractId: 2,
    seq: 1,
    node: '部门经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 5,
    contractId: 7,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '范围合理，同意',
    approveTime: '2026-06-27 09:30:00'
  },
  {
    id: 6,
    contractId: 7,
    seq: 2,
    node: '法务',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 7,
    contractId: 13,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '预算内，同意',
    approveTime: '2026-06-06 09:00:00'
  },
  {
    id: 8,
    contractId: 13,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '通过',
    comment: '条款无异议',
    approveTime: '2026-06-07 10:00:00'
  },
  {
    id: 9,
    contractId: 13,
    seq: 3,
    node: '总经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 10,
    contractId: 20,
    seq: 1,
    node: '部门经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 11,
    contractId: 25,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '子合同拆分合理',
    approveTime: '2026-04-26 09:00:00'
  },
  {
    id: 12,
    contractId: 25,
    seq: 2,
    node: '法务',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 13,
    contractId: 40,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '改造方案可行',
    approveTime: '2026-07-08 11:00:00'
  },
  {
    id: 14,
    contractId: 40,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '通过',
    comment: '合同条款合规',
    approveTime: '2026-07-09 10:00:00'
  },
  {
    id: 15,
    contractId: 40,
    seq: 3,
    node: '总经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 16,
    contractId: 41,
    seq: 1,
    node: '部门经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  },
  {
    id: 17,
    contractId: 22,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '检修需求明确',
    approveTime: '2025-02-08 10:00:00'
  },
  {
    id: 18,
    contractId: 22,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '退回',
    comment: '安全责任条款不明确，请补充后再报',
    approveTime: '2025-02-09 14:00:00'
  },
  {
    id: 19,
    contractId: 19,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '同意',
    approveTime: '2026-03-29 09:00:00'
  },
  {
    id: 20,
    contractId: 19,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '通过',
    comment: '外包责任划分清晰',
    approveTime: '2026-03-30 10:00:00'
  },
  {
    id: 21,
    contractId: 19,
    seq: 3,
    node: '总经理',
    approver: '总经理',
    result: '通过',
    comment: '批准生效',
    approveTime: '2026-03-31 09:00:00'
  },
  {
    id: 22,
    contractId: 3,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '同意',
    approveTime: '2026-05-28 09:00:00'
  },
  {
    id: 23,
    contractId: 3,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '通过',
    comment: '合规',
    approveTime: '2026-05-29 10:00:00'
  },
  {
    id: 24,
    contractId: 3,
    seq: 3,
    node: '总经理',
    approver: '总经理',
    result: '通过',
    comment: '批准',
    approveTime: '2026-05-30 09:00:00'
  },
  {
    id: 25,
    contractId: 18,
    seq: 1,
    node: '部门经理',
    approver: '部门经理',
    result: '通过',
    comment: '同意上报',
    approveTime: '2026-07-04 14:00:00'
  },
  {
    id: 26,
    contractId: 18,
    seq: 2,
    node: '法务',
    approver: '法务专员',
    result: '退回',
    comment: '缺少主合同关联条款，退回补充',
    approveTime: '2026-07-05 10:00:00'
  }
]

// 归档记录
const mockArchives = [
  {
    id: 1,
    contractId: 1,
    contractCode: 'CT2026001',
    contractName: '中石化华东智慧管网数字化服务框架合同',
    customerName: '中石化华东分公司',
    archivist: '档案管理员',
    applyNote: '框架合同正本归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026001',
    location: 'A区档案柜03-15',
    archiveNote: '已核对无误',
    status: '已归档',
    applyTime: '2026-06-21 09:00:00',
    archiveTime: '2026-06-22 16:00:00'
  },
  {
    id: 2,
    contractId: 3,
    contractCode: 'CT2026003',
    contractName: '南方电网广东配网自动化建设框架合同',
    customerName: '南方电网广东电网公司',
    archivist: '档案管理员',
    applyNote: '框架合同及附件正本归档',
    paperCount: 3,
    receivedCount: 3,
    archiveNo: 'DA2026002',
    location: 'A区档案柜03-16',
    archiveNote: '核对齐全',
    status: '已归档',
    applyTime: '2026-06-02 09:00:00',
    archiveTime: '2026-06-03 15:00:00'
  },
  {
    id: 3,
    contractId: 4,
    contractCode: 'CT2026004',
    contractName: '大唐国际发电厂智能巡检机器人采购订单合同',
    customerName: '大唐国际发电股份有限公司',
    archivist: '张丽',
    applyNote: '采购合同正本归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026003',
    location: 'A区档案柜04-01',
    archiveNote: '已核对',
    status: '已归档',
    applyTime: '2026-05-02 09:00:00',
    archiveTime: '2026-05-03 10:00:00'
  },
  {
    id: 4,
    contractId: 9,
    contractCode: 'CT2025051',
    contractName: '国投电力甘肃新能源数据平台运维订单合同',
    customerName: '国投电力控股股份有限公司',
    archivist: '档案管理员',
    applyNote: '到期合同归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026004',
    location: 'B区档案柜01-08',
    archiveNote: '到期封存',
    status: '已归档',
    applyTime: '2026-01-05 09:00:00',
    archiveTime: '2026-01-06 14:00:00'
  },
  {
    id: 5,
    contractId: 6,
    contractCode: 'CT2026006',
    contractName: '中石化华东智慧管网二期子项建设合同',
    customerName: '中石化华东分公司',
    archivist: '李强',
    applyNote: '子合同正本待归档',
    paperCount: 2,
    receivedCount: null,
    archiveNo: '',
    location: '',
    archiveNote: '',
    status: '待归档',
    applyTime: '2026-07-02 09:00:00',
    archiveTime: null
  },
  {
    id: 6,
    contractId: 23,
    contractCode: 'CT2026017',
    contractName: '国网上海电力储能电站接入订单合同',
    customerName: '国家电网上海电力公司',
    archivist: '张丽',
    applyNote: '接入合同待归档',
    paperCount: 1,
    receivedCount: null,
    archiveNo: '',
    location: '',
    archiveNote: '',
    status: '待归档',
    applyTime: '2026-06-29 09:00:00',
    archiveTime: null
  },
  {
    id: 7,
    contractId: 27,
    contractCode: 'CT2026021',
    contractName: '国家电投内蒙古风光储一体化订单合同',
    customerName: '国家电投内蒙古能源有限公司',
    archivist: '档案管理员',
    applyNote: '一体化项目合同待归档',
    paperCount: 3,
    receivedCount: null,
    archiveNo: '',
    location: '',
    archiveNote: '',
    status: '待归档',
    applyTime: '2026-06-16 09:00:00',
    archiveTime: null
  },
  {
    id: 8,
    contractId: 12,
    contractCode: 'CT2026010',
    contractName: '三峡新能源海上风电人力支撑框架合同',
    customerName: '三峡新能源发电有限公司',
    archivist: '李强',
    applyNote: '续签框架合同正本归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026005',
    location: 'A区档案柜05-02',
    archiveNote: '已核对',
    status: '已归档',
    applyTime: '2026-03-16 09:00:00',
    archiveTime: '2026-03-17 10:00:00'
  },
  {
    id: 9,
    contractId: 19,
    contractCode: 'CT2026015',
    contractName: '中广核广西核电站信息化服务外包框架合同',
    customerName: '中广核广西防城港核电有限公司',
    archivist: '张丽',
    applyNote: '涉密合同专柜归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026006',
    location: 'C区涉密柜01-03',
    archiveNote: '涉密封存',
    status: '已归档',
    applyTime: '2026-04-21 09:00:00',
    archiveTime: '2026-04-22 15:00:00'
  },
  {
    id: 10,
    contractId: 24,
    contractCode: 'CT2026018',
    contractName: '大唐甘肃风电场自营运营服务框架合同',
    customerName: '大唐甘肃发电有限公司',
    archivist: '档案管理员',
    applyNote: '运营托管合同归档',
    paperCount: 2,
    receivedCount: 2,
    archiveNo: 'DA2026007',
    location: 'A区档案柜06-04',
    archiveNote: '已核对',
    status: '已归档',
    applyTime: '2026-03-26 09:00:00',
    archiveTime: '2026-03-27 11:00:00'
  }
]

// 合同延期记录（续签/顺延）
const mockRenewals = [
  {
    id: 1,
    contractId: 1,
    contractCode: 'CT2026001',
    contractName: '中石化华东智慧管网数字化服务框架合同',
    renewType: '续签',
    newName: '中石化华东智慧管网数字化服务续签合同',
    newAmount: 900,
    newExpiryDate: '2028-06-30',
    contractFile: '续签合同正本.pdf',
    note: '客户满意度高，续签一年',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: '2026-07-05 10:00:00'
  },
  {
    id: 2,
    contractId: 3,
    contractCode: 'CT2026003',
    contractName: '南方电网广东配网自动化建设框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2028-11-30',
    contractFile: '',
    note: '项目进度延后，顺延到期日期6个月',
    status: '审批通过',
    applicant: '王建国',
    applyTime: '2026-06-10 10:00:00'
  },
  {
    id: 3,
    contractId: 5,
    contractCode: 'CT2026005',
    contractName: '华能山东风电场运维支撑服务框架合同',
    renewType: '续签',
    newName: '华能山东风电场运维支撑服务续签合同',
    newAmount: 820,
    newExpiryDate: '2028-03-31',
    contractFile: '华能续签合同正本.pdf',
    note: '服务评价优良，续签一年',
    status: '审批通过',
    applicant: '王建国',
    applyTime: '2026-06-20 10:00:00'
  },
  {
    id: 4,
    contractId: 12,
    contractCode: 'CT2026010',
    contractName: '三峡新能源海上风电人力支撑框架合同',
    renewType: '续签',
    newName: '三峡新能源海上风电人力支撑续签合同',
    newAmount: 1200,
    newExpiryDate: '2029-03-14',
    contractFile: '三峡续签合同正本.pdf',
    note: '继续合作，续签一年',
    status: '审批中',
    applicant: '王建国',
    applyTime: '2026-07-06 09:00:00'
  },
  {
    id: 5,
    contractId: 19,
    contractCode: 'CT2026015',
    contractName: '中广核广西核电站信息化服务外包框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-10-19',
    contractFile: '',
    note: '因客户预算审批延后，顺延到期日期6个月',
    status: '审批中',
    applicant: '王建国',
    applyTime: '2026-07-07 10:00:00'
  },
  {
    id: 6,
    contractId: 10,
    contractCode: 'CT2025052',
    contractName: '华电福建燃机电厂DCS改造框架合同',
    renewType: '续签',
    newName: '华电福建燃机电厂DCS运维续签合同',
    newAmount: 400,
    newExpiryDate: '2027-03-31',
    contractFile: '华电续签合同.pdf',
    note: '主合同已终止，续签申请被驳回',
    status: '已驳回',
    applicant: '李慧敏',
    applyTime: '2026-01-20 10:00:00'
  },
  {
    id: 7,
    contractId: 24,
    contractCode: 'CT2026018',
    contractName: '大唐甘肃风电场自营运营服务框架合同',
    renewType: '续签',
    newName: '大唐甘肃风电场自营运营服务续签合同',
    newAmount: 780,
    newExpiryDate: '2028-03-24',
    contractFile: '大唐续签合同正本.pdf',
    note: '运营效果良好，续签一年',
    status: '审批通过',
    applicant: '李慧敏',
    applyTime: '2026-06-15 10:00:00'
  },
  {
    id: 8,
    contractId: 1,
    contractCode: 'CT2026001',
    contractName: '中石化华东智慧管网数字化服务框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-12-31',
    contractFile: '',
    note: '二期建设需要，顺延主合同到期日期6个月',
    status: '审批通过',
    applicant: '超级管理员',
    applyTime: '2026-06-28 10:00:00'
  },
  {
    id: 9,
    contractId: 29,
    contractCode: 'CT2024088',
    contractName: '国网安徽电力老旧计量装置改造框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2025-11-30',
    contractFile: '',
    note: '改造范围扩大，顺延申请被驳回',
    status: '已驳回',
    applicant: '王建国',
    applyTime: '2025-04-20 10:00:00'
  },
  {
    id: 10,
    contractId: 27,
    contractCode: 'CT2026021',
    contractName: '国家电投内蒙古风光储一体化订单合同',
    renewType: '续签',
    newName: '国家电投内蒙古风光储一体化运维续签合同',
    newAmount: 500,
    newExpiryDate: '2028-12-31',
    contractFile: '国家电投续签合同.pdf',
    note: '一期完成后续签运维',
    status: '审批中',
    applicant: '王建国',
    applyTime: '2026-07-08 10:00:00'
  },
  {
    id: 11,
    contractId: 23,
    contractCode: 'CT2026017',
    contractName: '国网上海电力储能电站接入订单合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-12-27',
    contractFile: '',
    note: '并网调试延后，顺延到期日期',
    status: '审批通过',
    applicant: '王建国',
    applyTime: '2026-06-30 10:00:00'
  }
]

mockArchives.push(
  ...Array.from({ length: 8 }, (_, index) => ({
    ...mockArchives[index % 8],
    id: index + 11,
    contractId: (index % 15) + 31,
    contractCode: `CT2026${String((index % 15) + 31).padStart(3, '0')}`,
    contractName: `合同归档演示场景${index + 1}`,
    status: index % 2 === 0 ? '待归档' : '已归档',
    applicant: ['张伟', '李娜', '王强'][index % 3],
    applyTime: `2026-07-${String(index + 2).padStart(2, '0')} 10:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockRenewals.push(
  ...Array.from({ length: 7 }, (_, index) => ({
    ...mockRenewals[index % 8],
    id: index + 12,
    contractId: (index % 15) + 31,
    contractCode: `CT2026${String((index % 15) + 31).padStart(3, '0')}`,
    contractName: `合同续签顺延场景${index + 1}`,
    renewType: index % 2 === 0 ? '续签' : '顺延',
    status: ['审批中', '审批通过', '已驳回'][index % 3],
    applicant: ['张伟', '李娜', '王强'][index % 3],
    applyTime: `2026-07-${String(index + 3).padStart(2, '0')} 10:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

let nextApprovalId = 8
let nextHistoryId = 27
let nextArchiveId = 19
let nextRenewalId = 19

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 提交审批 ====================

/** 提交合同审批：创建审批待办与首个审批节点 */
export function submitApprovalMock(contractId, data) {
  const exists = mockApprovals.find((a) => a.contractId === contractId && a.status === '审批中')
  if (exists) throw new Error('该合同已在审批流程中')
  // 无合同报备：必须关联一条真实且已通过的无合同报备审批（服务端侧强制，防止绕过前端校验）
  if (data.draftMode === 'blank') {
    if (!data.blankDraftApprovalId) {
      throw new Error('无合同报备需关联已通过的无合同报备审批后方可提交合同审批')
    }
    if (!isBlankDraftApproved(data.blankDraftApprovalId)) {
      throw new Error('关联的无合同报备审批不存在或未通过审批')
    }
  }
  const newTask = {
    id: nextApprovalId++,
    contractId,
    contractCode: data.contractCode || `CT${contractId}`,
    contractName: data.contractName || '',
    customerName: data.customerName || '',
    amount: data.amount ?? 0,
    initiator: '超级管理员',
    initiateTime: new Date().toLocaleString('zh-CN'),
    currentNode: '部门经理',
    status: '审批中'
  }
  mockApprovals.unshift(newTask)
  mockHistories.push({
    id: nextHistoryId++,
    contractId,
    seq: 1,
    node: '部门经理',
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  })
  // 记录提交审批操作日志（无合同报备携带关联的无合同报备审批 ID）
  const blankNote = data.blankDraftApprovalId
    ? `（关联无合同报备审批 #${data.blankDraftApprovalId}）`
    : ''
  recordAudit({
    entityType: 'contract',
    entityId: contractId,
    entityName: newTask.contractName,
    action: 'action',
    summary: `提交合同审批，进入「${newTask.currentNode}」节点${blankNote}`
  })
  // 无合同报备提交审批：按合同预计签订时间生成「补齐合同」到期提醒
  // 携带溯源字段(sourceType/sourceId)，供合同正式补齐后按来源关闭，避免僵尸待办
  if (data.draftMode === 'blank' && data.expectedSignDate) {
    addReminderMock({
      type: '到期预警',
      content: `无合同报备合同「${newTask.contractName}」预计签订时间 ${data.expectedSignDate}，请及时补齐正式合同`,
      project: newTask.contractName,
      deadline: `${data.expectedSignDate} 00:00`,
      assigner: '系统提醒',
      assigneeId: 1,
      assigneeName: '超级管理员',
      path: '/contract/list',
      sourceType: 'blankDraftContract',
      sourceId: contractId
    })
  }
  return newTask
}

// ==================== 审批 ====================

/** 待审批列表 */
export function getApprovalListMock(params = {}) {
  const { contractName, customerName, page = 1, pageSize = 20 } = params || {}
  let list = mockApprovals.filter((a) => a.status === '审批中')
  if (contractName) list = list.filter((a) => a.contractName.includes(contractName))
  if (customerName) list = list.filter((a) => a.customerName.includes(customerName))
  return paginate(list, page, pageSize)
}

/** 审批操作：通过按节点流转，退回则驳回 */
export function handleApprovalMock(id, data) {
  const task = mockApprovals.find((a) => a.id === id)
  if (!task) throw new Error('审批任务不存在')
  // 前置守卫：仅「审批中」任务可处理，防止已通过/已驳回任务被重复处理（重复流转、重复记日志、重复关闭待办）
  if (task.status !== '审批中') throw new Error('该审批任务已处理完成，不能重复操作')
  const nodeOrder = ['部门经理', '法务', '总经理']
  // 记录当前节点结果
  const curHistory = mockHistories.find(
    (h) => h.contractId === task.contractId && h.node === task.currentNode && h.result === '待审批'
  )
  if (curHistory) {
    curHistory.result = data.result
    curHistory.approver = task.currentNode
    curHistory.comment = data.comment || ''
    curHistory.approveTime = new Date().toLocaleString('zh-CN')
  }
  if (data.result === '退回') {
    task.status = '已驳回'
    // 记录审批退回操作日志
    recordAudit({
      entityType: 'contract',
      entityId: task.contractId,
      entityName: task.contractName,
      action: 'action',
      summary: `「${task.currentNode}」审批退回${data.comment ? `：${data.comment}` : ''}`
    })
    return { status: '已驳回' }
  }
  // 通过：流转到下一节点
  const curIndex = nodeOrder.indexOf(task.currentNode)
  const nextNode = nodeOrder[curIndex + 1]
  if (!nextNode) {
    task.status = '审批通过'
    // 记录审批通过（终审）操作日志
    recordAudit({
      entityType: 'contract',
      entityId: task.contractId,
      entityName: task.contractName,
      action: 'action',
      summary: `「${task.currentNode}」审批通过，合同审批完成`
    })
    // 合同正式签订完成：关闭该合同「补齐合同」到期提醒（仅无合同报备合同有此待办，其余无匹配无副作用）
    resolveRemindersMock(
      (r) => r.sourceType === 'blankDraftContract' && r.sourceId === task.contractId
    )
    return { status: '审批通过' }
  }
  const prevNode = task.currentNode
  task.currentNode = nextNode
  // 记录审批通过并流转操作日志
  recordAudit({
    entityType: 'contract',
    entityId: task.contractId,
    entityName: task.contractName,
    action: 'action',
    summary: `「${prevNode}」审批通过，流转至「${nextNode}」`
  })
  const maxSeq = Math.max(
    ...mockHistories.filter((h) => h.contractId === task.contractId).map((h) => h.seq),
    0
  )
  mockHistories.push({
    id: nextHistoryId++,
    contractId: task.contractId,
    seq: maxSeq + 1,
    node: nextNode,
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  })
  return { status: '审批中', currentNode: nextNode }
}

/** 审批历史 */
export function getApprovalHistoryMock(contractId) {
  return mockHistories.filter((h) => h.contractId === contractId).sort((a, b) => a.seq - b.seq)
}

// ==================== 档案归档 ====================

/** 归档记录列表 */
export function getArchiveListMock(params = {}) {
  const { contractCode, customerName, status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockArchives]
  if (contractCode) list = list.filter((a) => a.contractCode.includes(contractCode))
  if (customerName) list = list.filter((a) => a.customerName.includes(customerName))
  if (status) list = list.filter((a) => a.status === status)
  return paginate(list, page, pageSize)
}

/** 发起归档申请 */
export function applyArchiveMock(data) {
  const newRecord = {
    id: nextArchiveId++,
    contractId: data.contractId ?? null,
    contractCode: data.contractCode || '',
    contractName: data.contractName || '',
    customerName: data.customerName || '',
    archivist: data.archivist || '',
    applyNote: data.applyNote || '',
    paperCount: data.paperCount ?? 1,
    receivedCount: null,
    archiveNo: '',
    location: '',
    archiveNote: '',
    status: '待归档',
    applyTime: new Date().toLocaleString('zh-CN'),
    archiveTime: null
  }
  mockArchives.unshift(newRecord)
  // 记录发起归档申请操作日志
  recordAudit({
    entityType: 'contract',
    entityId: newRecord.contractId,
    entityName: newRecord.contractName,
    action: 'action',
    summary: `发起归档申请，纸质份数 ${newRecord.paperCount}`
  })
  return newRecord
}

/** 归档确认 */
export function confirmArchiveMock(id, data) {
  const record = mockArchives.find((a) => a.id === id)
  if (!record) throw new Error('归档记录不存在')
  record.receivedCount = data.receivedCount ?? record.paperCount
  record.archiveNo = data.archiveNo || ''
  record.location = data.location || ''
  record.archiveNote = data.archiveNote || ''
  record.status = '已归档'
  record.archiveTime = new Date().toLocaleString('zh-CN')
  // 记录归档确认操作日志
  recordAudit({
    entityType: 'contract',
    entityId: record.contractId,
    entityName: record.contractName,
    action: 'action',
    summary: `归档确认：档案编号 ${record.archiveNo || '空'}，存放位置 ${record.location || '空'}`
  })
  return true
}

/** 批量OCR识别匹配（原型模拟：奇数序识别成功匹配，末位模拟失败） */
export function batchRecognizeMock(data) {
  const fileNames = data.fileNames || []
  const recognized = fileNames.length
  const failed = fileNames.filter((_, idx) => idx === fileNames.length - 1 && fileNames.length > 1)
  const matched = recognized - failed.length
  return { recognized, matched, failed }
}

// ==================== 续签/顺延 ====================

/** 合同延期记录列表 */
export function getRenewalListMock(params = {}) {
  const { contractId, contractName, renewType, page = 1, pageSize = 20 } = params || {}
  let list = [...mockRenewals]
  if (contractId) list = list.filter((r) => r.contractId === Number(contractId))
  if (contractName) list = list.filter((r) => r.contractName.includes(contractName))
  if (renewType) list = list.filter((r) => r.renewType === renewType)
  return paginate(list, page, pageSize)
}

/** 发起续签 */
export function renewContractMock(data) {
  const newRecord = {
    id: nextRenewalId++,
    contractId: data.contractId ?? null,
    contractCode: data.contractCode || '',
    contractName: data.contractName || '',
    renewType: '续签',
    newName: data.newName || '',
    newAmount: data.newAmount ?? null,
    newExpiryDate: data.newExpiryDate || '',
    contractFile: data.contractFile || '',
    note: data.note || '',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: new Date().toLocaleString('zh-CN')
  }
  mockRenewals.unshift(newRecord)
  // 记录发起续签操作日志
  recordAudit({
    entityType: 'contract',
    entityId: newRecord.contractId,
    entityName: newRecord.contractName,
    action: 'action',
    summary: `发起续签，新到期日期 ${newRecord.newExpiryDate || '空'}`
  })
  return newRecord
}

/** 发起顺延 */
export function extendContractMock(data) {
  const newRecord = {
    id: nextRenewalId++,
    contractId: data.contractId ?? null,
    contractCode: data.contractCode || '',
    contractName: data.contractName || '',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: data.newExpiryDate || '',
    contractFile: '',
    note: data.note || '',
    status: '审批中',
    applicant: '超级管理员',
    applyTime: new Date().toLocaleString('zh-CN')
  }
  mockRenewals.unshift(newRecord)
  // 记录发起顺延操作日志
  recordAudit({
    entityType: 'contract',
    entityId: newRecord.contractId,
    entityName: newRecord.contractName,
    action: 'action',
    summary: `发起顺延，新到期日期 ${newRecord.newExpiryDate || '空'}`
  })
  return newRecord
}
