// @ts-nocheck
/**
 * 通用审批流 Mock
 * - 全系统各业务详情共用：按 entityType + entityId 查询该记录的审批流实例
 * - 为后续接入真实审批流引擎预留数据形态，现阶段提供多状态演示数据
 */

import type { ApprovalFlowInstance } from '@/api/approvalFlow'

// 审批流实例存储（内存，演示种子）。key 语义：entityType + entityId 唯一定位一条业务记录的审批流。
const APPROVAL_FLOWS: ApprovalFlowInstance[] = [
  // 合同：审批中（法务节点待审）——同一合同挂多条审批流的第 1 条
  {
    id: 1, entityType: 'contract', entityId: 1, category: '合同审批',
    serialNo: 'SP-2026-0720-001', flowName: '合同审批流程', status: '审批中',
    initiator: '张伟', initiateTime: '2026-07-20 09:30',
    nodes: [
      { id: 101, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '合同条款已与客户确认，提交审批', time: '2026-07-20 09:30' },
      { id: 102, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '同意，金额在授权范围内', time: '2026-07-20 14:12' },
      { id: 103, seq: 3, nodeName: '法务审核', approver: '王芳', result: '审批中', comment: '', time: null },
      { id: 104, seq: 4, nodeName: '总经理', approver: '赵敏', result: '待审批', comment: '', time: null }
    ]
  },
  // 合同：审批通过——同一合同的第 2 条（合同变更审批）
  {
    id: 8, entityType: 'contract', entityId: 1, category: '合同变更',
    serialNo: 'SP-2026-0802-014', flowName: '合同变更审批流程', status: '审批通过',
    initiator: '李强', initiateTime: '2026-08-02 10:20',
    nodes: [
      { id: 801, seq: 1, nodeName: '发起申请', approver: '李强', result: '通过', comment: '客户追加采购，申请变更合同金额与交付周期', time: '2026-08-02 10:20' },
      { id: 802, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '变更金额核算无误', time: '2026-08-02 14:05' },
      { id: 803, seq: 3, nodeName: '总经理', approver: '赵敏', result: '通过', comment: '同意变更', time: '2026-08-03 09:10' }
    ]
  },
  // 合同：审批中（部门经理待审）——同一合同的第 3 条（合同续期审批）
  {
    id: 9, entityType: 'contract', entityId: 1, category: '合同续期',
    serialNo: 'SP-2026-0815-022', flowName: '合同续期审批流程', status: '审批中',
    initiator: '张伟', initiateTime: '2026-08-15 16:40',
    nodes: [
      { id: 901, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '合同即将到期，客户有续签意向，申请续期审批', time: '2026-08-15 16:40' },
      { id: 902, seq: 2, nodeName: '部门经理', approver: '李强', result: '审批中', comment: '', time: null }
    ]
  },
  // 商机：审批通过（成本测算审批完成）
  {
    id: 2, entityType: 'opportunity', entityId: 1, category: '成本测算',
    serialNo: 'SP-2026-0715-006', flowName: '商机成本测算审批', status: '审批通过',
    initiator: '陈杰', initiateTime: '2026-07-15 10:05',
    nodes: [
      { id: 201, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '成本测算已完成，申请立项', time: '2026-07-15 10:05' },
      { id: 202, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '毛利率达标', time: '2026-07-15 16:40' },
      { id: 203, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '通过', comment: '同意立项', time: '2026-07-16 09:20' }
    ]
  },
  // 招投标：已退回
  {
    id: 3, entityType: 'bidding', entityId: 1, category: '投标立项',
    serialNo: 'SP-2026-0718-009', flowName: '投标立项审批', status: '已退回',
    initiator: '周涛', initiateTime: '2026-07-18 11:00',
    nodes: [
      { id: 301, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '申请参与该项目投标', time: '2026-07-18 11:00' },
      { id: 302, seq: 2, nodeName: '标书评审', approver: '吴敏', result: '退回', comment: '资质材料不齐全，请补充后重新提交', time: '2026-07-18 15:30' }
    ]
  },
  // 客户：审批通过（客户等级调整审批）
  {
    id: 4, entityType: 'customer', entityId: 1, category: '等级调整',
    serialNo: 'SP-2026-0710-003', flowName: '客户等级调整审批', status: '审批通过',
    initiator: '张伟', initiateTime: '2026-07-10 09:00',
    nodes: [
      { id: 401, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '客户成交额提升，申请上调等级', time: '2026-07-10 09:00' },
      { id: 402, seq: 2, nodeName: '销售总监', approver: '赵敏', result: '通过', comment: '同意上调至 A 级', time: '2026-07-10 11:30' }
    ]
  },
  // 无合同报备审批：审批通过（对应列表种子 id=1）
  {
    id: 5, entityType: 'blankDraftApproval', entityId: 1, category: '无合同报备',
    serialNo: 'SP-2026-0720-011', flowName: '无合同报备审批流程', status: '审批通过',
    initiator: '李慧敏', initiateTime: '2026-07-20 10:00',
    nodes: [
      { id: 501, seq: 1, nodeName: '发起申请', approver: '李慧敏', result: '通过', comment: '客户紧急抢修，无标准合同文本，申请无合同报备', time: '2026-07-20 10:00' },
      { id: 502, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '情况属实，同意先行起拟', time: '2026-07-20 15:20' }
    ]
  },
  // 无合同报备审批：审批中（对应列表种子 id=3）
  {
    id: 6, entityType: 'blankDraftApproval', entityId: 3, category: '无合同报备',
    serialNo: 'SP-2026-0725-018', flowName: '无合同报备审批流程', status: '审批中',
    initiator: '超级管理员', initiateTime: '2026-07-25 09:15',
    nodes: [
      { id: 601, seq: 1, nodeName: '发起申请', approver: '超级管理员', result: '通过', comment: '新业务方向探索，尚无标准合同模板', time: '2026-07-25 09:15' },
      { id: 602, seq: 2, nodeName: '部门经理', approver: '李强', result: '审批中', comment: '', time: null }
    ]
  },
  // 无合同报备审批：已驳回（对应列表种子 id=4）
  {
    id: 7, entityType: 'blankDraftApproval', entityId: 4, category: '无合同报备',
    serialNo: 'SP-2026-0728-025', flowName: '无合同报备审批流程', status: '已退回',
    initiator: '李慧敏', initiateTime: '2026-07-28 16:00',
    nodes: [
      { id: 701, seq: 1, nodeName: '发起申请', approver: '李慧敏', result: '通过', comment: '零星技术服务，客户要求快速起拟', time: '2026-07-28 16:00' },
      { id: 702, seq: 2, nodeName: '部门经理', approver: '李强', result: '退回', comment: '金额较小可走标准模板，无需无合同报备', time: '2026-07-29 09:40' }
    ]
  },
  // 招投标#2：投标立项审批通过
  {
    id: 10, entityType: 'bidding', entityId: 2, category: '投标立项',
    serialNo: 'SP-2026-0705-031', flowName: '投标立项审批', status: '审批通过',
    initiator: '周涛', initiateTime: '2026-07-05 09:20',
    nodes: [
      { id: 1001, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '拟参与该项目投标，申请立项', time: '2026-07-05 09:20' },
      { id: 1002, seq: 2, nodeName: '标书评审', approver: '吴敏', result: '通过', comment: '资质齐全，符合投标条件', time: '2026-07-05 14:30' },
      { id: 1003, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '通过', comment: '同意立项参标', time: '2026-07-06 10:00' }
    ]
  },
  // 招投标#3：投标报价审批中（总经理待审）
  {
    id: 11, entityType: 'bidding', entityId: 3, category: '投标报价',
    serialNo: 'SP-2026-0712-037', flowName: '投标报价审批流程', status: '审批中',
    initiator: '周涛', initiateTime: '2026-07-12 15:10',
    nodes: [
      { id: 1101, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '报价方案已编制完成，申请审批', time: '2026-07-12 15:10' },
      { id: 1102, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '报价测算无误，毛利达标', time: '2026-07-13 09:40' },
      { id: 1103, seq: 3, nodeName: '总经理', approver: '赵敏', result: '审批中', comment: '', time: null }
    ]
  },
  // 招投标#5：投标立项已退回
  {
    id: 12, entityType: 'bidding', entityId: 5, category: '投标立项',
    serialNo: 'SP-2026-0716-042', flowName: '投标立项审批', status: '已退回',
    initiator: '周涛', initiateTime: '2026-07-16 11:20',
    nodes: [
      { id: 1201, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '申请参与该项目投标', time: '2026-07-16 11:20' },
      { id: 1202, seq: 2, nodeName: '标书评审', approver: '吴敏', result: '退回', comment: '项目预算与我方成本倒挂，建议放弃', time: '2026-07-16 16:50' }
    ]
  },
  // 商机#2：立项审批中（分管副总待审）
  {
    id: 13, entityType: 'opportunity', entityId: 2, category: '成本测算',
    serialNo: 'SP-2026-0708-033', flowName: '商机成本测算审批', status: '审批中',
    initiator: '陈杰', initiateTime: '2026-07-08 10:30',
    nodes: [
      { id: 1301, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '成本测算完成，申请立项', time: '2026-07-08 10:30' },
      { id: 1302, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '毛利率符合要求', time: '2026-07-08 15:20' },
      { id: 1303, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '审批中', comment: '', time: null }
    ]
  },
  // 商机#3：报价审批通过
  {
    id: 14, entityType: 'opportunity', entityId: 3, category: '报价审批',
    serialNo: 'SP-2026-0710-035', flowName: '商机报价审批流程', status: '审批通过',
    initiator: '陈杰', initiateTime: '2026-07-10 09:15',
    nodes: [
      { id: 1401, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '客户要求正式报价，申请审批', time: '2026-07-10 09:15' },
      { id: 1402, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '价格策略合理', time: '2026-07-10 14:00' },
      { id: 1403, seq: 3, nodeName: '销售总监', approver: '赵敏', result: '通过', comment: '同意对外报价', time: '2026-07-11 09:30' }
    ]
  },
  // 合同#2：合同审批通过
  {
    id: 15, entityType: 'contract', entityId: 2, category: '合同审批',
    serialNo: 'SP-2026-0722-051', flowName: '合同审批流程', status: '审批通过',
    initiator: '张伟', initiateTime: '2026-07-22 09:00',
    nodes: [
      { id: 1501, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '合同条款已确认，提交审批', time: '2026-07-22 09:00' },
      { id: 1502, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '同意', time: '2026-07-22 11:30' },
      { id: 1503, seq: 3, nodeName: '法务审核', approver: '王芳', result: '通过', comment: '条款无风险', time: '2026-07-22 16:00' },
      { id: 1504, seq: 4, nodeName: '总经理', approver: '赵敏', result: '通过', comment: '同意签署', time: '2026-07-23 10:20' }
    ]
  },
  // 合同#3：合同审批中（总经理待审）
  {
    id: 16, entityType: 'contract', entityId: 3, category: '合同审批',
    serialNo: 'SP-2026-0724-055', flowName: '合同审批流程', status: '审批中',
    initiator: '李强', initiateTime: '2026-07-24 14:00',
    nodes: [
      { id: 1601, seq: 1, nodeName: '发起申请', approver: '李强', result: '通过', comment: '框架合同提交审批', time: '2026-07-24 14:00' },
      { id: 1602, seq: 2, nodeName: '法务审核', approver: '王芳', result: '通过', comment: '条款审核通过', time: '2026-07-25 09:10' },
      { id: 1603, seq: 3, nodeName: '总经理', approver: '赵敏', result: '审批中', comment: '', time: null }
    ]
  },
  // 客户#2：客户等级调整审批中
  {
    id: 17, entityType: 'customer', entityId: 2, category: '等级调整',
    serialNo: 'SP-2026-0718-047', flowName: '客户等级调整审批', status: '审批中',
    initiator: '张伟', initiateTime: '2026-07-18 10:00',
    nodes: [
      { id: 1701, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '客户合作稳定，申请上调等级', time: '2026-07-18 10:00' },
      { id: 1702, seq: 2, nodeName: '销售总监', approver: '赵敏', result: '审批中', comment: '', time: null }
    ]
  },
  // 客户#3：客户信用额度审批通过
  {
    id: 18, entityType: 'customer', entityId: 3, category: '信用额度',
    serialNo: 'SP-2026-0715-044', flowName: '客户信用额度审批', status: '审批通过',
    initiator: '刘洋', initiateTime: '2026-07-15 09:30',
    nodes: [
      { id: 1801, seq: 1, nodeName: '发起申请', approver: '刘洋', result: '通过', comment: '客户申请授信，申请审批', time: '2026-07-15 09:30' },
      { id: 1802, seq: 2, nodeName: '财务经理', approver: '孙丽', result: '通过', comment: '信用评估良好', time: '2026-07-15 15:00' },
      { id: 1803, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '通过', comment: '同意授信 50 万', time: '2026-07-16 10:00' }
    ]
  },
  // 拜访#1：出差费用报销审批通过
  {
    id: 19, entityType: 'visit', entityId: 1, category: '费用报销',
    serialNo: 'SP-2026-0720-061', flowName: '拜访费用报销审批', status: '审批通过',
    initiator: '陈杰', initiateTime: '2026-07-20 17:30',
    nodes: [
      { id: 1901, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '客户拜访差旅费用报销', time: '2026-07-20 17:30' },
      { id: 1902, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '费用真实合理', time: '2026-07-21 09:20' },
      { id: 1903, seq: 3, nodeName: '财务审核', approver: '孙丽', result: '通过', comment: '票据齐全，准予报销', time: '2026-07-21 14:00' }
    ]
  },
  // 拜访#2：拜访计划审批中
  {
    id: 20, entityType: 'visit', entityId: 2, category: '拜访计划',
    serialNo: 'SP-2026-0722-064', flowName: '重点客户拜访审批', status: '审批中',
    initiator: '陈杰', initiateTime: '2026-07-22 08:50',
    nodes: [
      { id: 2001, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '拟拜访重点客户，申请审批', time: '2026-07-22 08:50' },
      { id: 2002, seq: 2, nodeName: '部门经理', approver: '李强', result: '审批中', comment: '', time: null }
    ]
  },
  // 拜访#3：招待费用审批已退回
  {
    id: 21, entityType: 'visit', entityId: 3, category: '招待费用',
    serialNo: 'SP-2026-0724-068', flowName: '客户招待费用审批', status: '已退回',
    initiator: '周涛', initiateTime: '2026-07-24 18:00',
    nodes: [
      { id: 2101, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '客户商务招待费用报销', time: '2026-07-24 18:00' },
      { id: 2102, seq: 2, nodeName: '部门经理', approver: '李强', result: '退回', comment: '超出招待标准，请拆分后重新提交', time: '2026-07-25 10:30' }
    ]
  },
  // 合同#5：合同续期审批通过
  {
    id: 22, entityType: 'contract', entityId: 5, category: '合同续期',
    serialNo: 'SP-2026-0805-072', flowName: '合同续期审批流程', status: '审批通过',
    initiator: '张伟', initiateTime: '2026-08-05 09:40',
    nodes: [
      { id: 2201, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '客户确认续签，申请续期审批', time: '2026-08-05 09:40' },
      { id: 2202, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '同意续期', time: '2026-08-05 15:10' },
      { id: 2203, seq: 3, nodeName: '总经理', approver: '赵敏', result: '通过', comment: '同意续签一年', time: '2026-08-06 10:00' }
    ]
  },
  // 商机#5：立项审批已退回
  {
    id: 23, entityType: 'opportunity', entityId: 5, category: '成本测算',
    serialNo: 'SP-2026-0712-039', flowName: '商机成本测算审批', status: '已退回',
    initiator: '陈杰', initiateTime: '2026-07-12 11:00',
    nodes: [
      { id: 2301, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '成本测算完成，申请立项', time: '2026-07-12 11:00' },
      { id: 2302, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '退回', comment: '毛利率偏低，请重新核算成本', time: '2026-07-12 16:20' }
    ]
  },
  // 客户#5：客户等级调整审批通过
  {
    id: 24, entityType: 'customer', entityId: 5, category: '等级调整',
    serialNo: 'SP-2026-0720-049', flowName: '客户等级调整审批', status: '审批通过',
    initiator: '张伟', initiateTime: '2026-07-20 09:00',
    nodes: [
      { id: 2401, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '客户成交额提升，申请上调等级', time: '2026-07-20 09:00' },
      { id: 2402, seq: 2, nodeName: '销售总监', approver: '赵敏', result: '通过', comment: '同意上调至 A 级', time: '2026-07-20 14:30' }
    ]
  },
  // 合同#4：合同审批中（法务待审，4 节点长流程）
  {
    id: 25, entityType: 'contract', entityId: 4, category: '合同审批',
    serialNo: 'SP-2026-0808-081', flowName: '合同审批流程', status: '审批中',
    initiator: '张伟', initiateTime: '2026-08-08 09:10',
    nodes: [
      { id: 2501, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '大额采购合同，条款已与客户确认', time: '2026-08-08 09:10' },
      { id: 2502, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '金额较大，建议法务重点审核付款条款', time: '2026-08-08 14:30' },
      { id: 2503, seq: 3, nodeName: '法务审核', approver: '王芳', result: '审批中', comment: '', time: null },
      { id: 2504, seq: 4, nodeName: '总经理', approver: '赵敏', result: '待审批', comment: '', time: null }
    ]
  },
  // 合同#6：合同审批通过
  {
    id: 26, entityType: 'contract', entityId: 6, category: '合同审批',
    serialNo: 'SP-2026-0730-078', flowName: '合同审批流程', status: '审批通过',
    initiator: '李强', initiateTime: '2026-07-30 10:00',
    nodes: [
      { id: 2601, seq: 1, nodeName: '发起申请', approver: '李强', result: '通过', comment: '标准服务合同，提交审批', time: '2026-07-30 10:00' },
      { id: 2602, seq: 2, nodeName: '法务审核', approver: '王芳', result: '通过', comment: '采用标准模板，条款无风险', time: '2026-07-30 15:40' },
      { id: 2603, seq: 3, nodeName: '总经理', approver: '赵敏', result: '通过', comment: '同意签署', time: '2026-07-31 09:20' }
    ]
  },
  // 合同#2：合同变更审批中（同一合同的第 2 条）
  {
    id: 27, entityType: 'contract', entityId: 2, category: '合同变更',
    serialNo: 'SP-2026-0810-085', flowName: '合同变更审批流程', status: '审批中',
    initiator: '张伟', initiateTime: '2026-08-10 11:00',
    nodes: [
      { id: 2701, seq: 1, nodeName: '发起申请', approver: '张伟', result: '通过', comment: '客户调整交付范围，申请变更合同内容', time: '2026-08-10 11:00' },
      { id: 2702, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '审批中', comment: '', time: null }
    ]
  },
  // 商机#4：报价审批中（销售总监待审）
  {
    id: 28, entityType: 'opportunity', entityId: 4, category: '报价审批',
    serialNo: 'SP-2026-0714-041', flowName: '商机报价审批流程', status: '审批中',
    initiator: '陈杰', initiateTime: '2026-07-14 10:00',
    nodes: [
      { id: 2801, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '客户要求正式报价，申请审批', time: '2026-07-14 10:00' },
      { id: 2802, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '价格测算无误', time: '2026-07-14 15:30' },
      { id: 2803, seq: 3, nodeName: '销售总监', approver: '赵敏', result: '审批中', comment: '', time: null }
    ]
  },
  // 商机#1：报价审批通过（同一商机的第 2 条，成本测算之后的报价）
  {
    id: 29, entityType: 'opportunity', entityId: 1, category: '报价审批',
    serialNo: 'SP-2026-0718-045', flowName: '商机报价审批流程', status: '审批通过',
    initiator: '陈杰', initiateTime: '2026-07-18 09:00',
    nodes: [
      { id: 2901, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '立项后编制正式报价，申请审批', time: '2026-07-18 09:00' },
      { id: 2902, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '报价合理', time: '2026-07-18 14:20' },
      { id: 2903, seq: 3, nodeName: '销售总监', approver: '赵敏', result: '通过', comment: '同意对外报价', time: '2026-07-19 09:40' }
    ]
  },
  // 招投标#4：投标报价审批通过
  {
    id: 30, entityType: 'bidding', entityId: 4, category: '投标报价',
    serialNo: 'SP-2026-0714-040', flowName: '投标报价审批流程', status: '审批通过',
    initiator: '周涛', initiateTime: '2026-07-14 09:30',
    nodes: [
      { id: 3001, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '报价方案编制完成，申请审批', time: '2026-07-14 09:30' },
      { id: 3002, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '报价测算无误', time: '2026-07-14 14:10' },
      { id: 3003, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '通过', comment: '同意该报价', time: '2026-07-15 10:30' }
    ]
  },
  // 招投标#2：投标报价审批中（同一项目的第 2 条，立项后报价，总经理待审）
  {
    id: 31, entityType: 'bidding', entityId: 2, category: '投标报价',
    serialNo: 'SP-2026-0709-034', flowName: '投标报价审批流程', status: '审批中',
    initiator: '周涛', initiateTime: '2026-07-09 10:00',
    nodes: [
      { id: 3101, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '立项后编制投标报价，申请审批', time: '2026-07-09 10:00' },
      { id: 3102, seq: 2, nodeName: '商务负责人', approver: '刘洋', result: '通过', comment: '毛利达标', time: '2026-07-09 15:20' },
      { id: 3103, seq: 3, nodeName: '总经理', approver: '赵敏', result: '审批中', comment: '', time: null }
    ]
  },
  // 客户#4：信用额度审批中（分管副总待审）
  {
    id: 32, entityType: 'customer', entityId: 4, category: '信用额度',
    serialNo: 'SP-2026-0722-053', flowName: '客户信用额度审批', status: '审批中',
    initiator: '刘洋', initiateTime: '2026-07-22 09:00',
    nodes: [
      { id: 3201, seq: 1, nodeName: '发起申请', approver: '刘洋', result: '通过', comment: '客户申请提高授信额度', time: '2026-07-22 09:00' },
      { id: 3202, seq: 2, nodeName: '财务经理', approver: '孙丽', result: '通过', comment: '信用评估通过', time: '2026-07-22 14:40' },
      { id: 3203, seq: 3, nodeName: '分管副总', approver: '孙磊', result: '审批中', comment: '', time: null }
    ]
  },
  // 客户#1：信用额度审批已退回（同一客户的第 2 条）
  {
    id: 33, entityType: 'customer', entityId: 1, category: '信用额度',
    serialNo: 'SP-2026-0724-057', flowName: '客户信用额度审批', status: '已退回',
    initiator: '刘洋', initiateTime: '2026-07-24 10:20',
    nodes: [
      { id: 3301, seq: 1, nodeName: '发起申请', approver: '刘洋', result: '通过', comment: '客户申请授信 100 万', time: '2026-07-24 10:20' },
      { id: 3302, seq: 2, nodeName: '财务经理', approver: '孙丽', result: '退回', comment: '近半年回款账期偏长，建议降低授信额度后重报', time: '2026-07-24 16:00' }
    ]
  },
  // 拜访#4：拜访计划审批通过
  {
    id: 34, entityType: 'visit', entityId: 4, category: '拜访计划',
    serialNo: 'SP-2026-0726-071', flowName: '重点客户拜访审批', status: '审批通过',
    initiator: '陈杰', initiateTime: '2026-07-26 09:00',
    nodes: [
      { id: 3401, seq: 1, nodeName: '发起申请', approver: '陈杰', result: '通过', comment: '拟拜访战略客户，申请审批', time: '2026-07-26 09:00' },
      { id: 3402, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '同意拜访安排', time: '2026-07-26 11:30' }
    ]
  },
  // 拜访#5：费用报销审批中
  {
    id: 35, entityType: 'visit', entityId: 5, category: '费用报销',
    serialNo: 'SP-2026-0728-074', flowName: '拜访费用报销审批', status: '审批中',
    initiator: '周涛', initiateTime: '2026-07-28 17:00',
    nodes: [
      { id: 3501, seq: 1, nodeName: '发起申请', approver: '周涛', result: '通过', comment: '客户拜访差旅费用报销', time: '2026-07-28 17:00' },
      { id: 3502, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '费用合理', time: '2026-07-29 09:10' },
      { id: 3503, seq: 3, nodeName: '财务审核', approver: '孙丽', result: '审批中', comment: '', time: null }
    ]
  },
  // 无合同报备审批#2：审批通过（对应列表种子 id=2）
  {
    id: 36, entityType: 'blankDraftApproval', entityId: 2, category: '无合同报备',
    serialNo: 'SP-2026-0722-020', flowName: '无合同报备审批流程', status: '审批通过',
    initiator: '李慧敏', initiateTime: '2026-07-22 09:30',
    nodes: [
      { id: 3601, seq: 1, nodeName: '发起申请', approver: '李慧敏', result: '通过', comment: '客户定制化需求，无标准合同文本', time: '2026-07-22 09:30' },
      { id: 3602, seq: 2, nodeName: '部门经理', approver: '李强', result: '通过', comment: '情况属实，同意起拟', time: '2026-07-22 15:00' },
      { id: 3603, seq: 3, nodeName: '法务审核', approver: '王芳', result: '通过', comment: '拟定文本无风险', time: '2026-07-23 10:00' }
    ]
  }
]

/**
 * 查询某条业务记录的审批流实例列表（同一记录可能挂多条审批流）
 * @param params entityType + entityId
 * @returns 匹配的审批流实例数组；无则返回空数组（表示未发起任何审批）
 */
export function getApprovalFlowsMock(params: { entityType?: string; entityId?: number | string }) {
  const { entityType, entityId } = params || {}
  return APPROVAL_FLOWS.filter(
    (f) => f.entityType === entityType && String(f.entityId) === String(entityId)
  )
}
