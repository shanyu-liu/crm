// @ts-nocheck
/**
 * 通用审批流 Mock
 * - 全系统各业务详情共用：按 entityType + entityId 查询该记录的审批流实例
 * - 为后续接入真实审批流引擎预留数据形态，现阶段提供多状态演示数据
 */

import type { ApprovalFlowInstance } from '@/api/approvalFlow'
// 标书审核种子：本模块是 mock 里的叶子（只被 index.ts barrel 引用），种子又是零 import 叶子，
// 两边都不引入新的求值顺序风险（见 data/bidDocument.seed.ts 的 TDZ 注释）
import { mockDocReviews } from './data/bidDocument.seed'
// 客户审批申请：customerApproval 不 import 任何实体模块，引入它不会反转求值顺序
import { getCustomerApprovalFlows, CUSTOMER_APPROVAL_CATEGORIES } from './customerApproval'
// 招投标立项审批申请单：只 import auditLog 的叶子，引入不改求值顺序
import { getBiddingInitApprovalFlows } from './biddingInitApproval'
// 子记录作废申请（招标文件/开标结果/竞对）：零 import 叶子，不改求值顺序
import { mockVoidApplies, VOID_CATEGORY } from './data/biddingVoid.store'
import { mockBiddingResultSubmissions } from './data/biddingResultApproval.store'
// 合同变更审批单：只在函数体内读取，且 index.ts 先于本模块求值 contractFlow，不撞 TDZ
import { getContractApprovalFlows } from './contractFlow'
// 无合同报备：审批流由报备记录读取时派生（只在函数体内调用）
import { getBlankDraftApprovalFlows } from './blankDraftApproval'
// 投标费用审批流（费用申请/延期）：只在函数体内反查费用与延期记录，引入不改求值顺序
import { getBiddingFeeApprovalFlows } from './biddingFee'
// 线索转商机审批流：申请单模块只依赖审计/审批人底座，引入不改求值顺序
import {
  getClueConvertApprovalFlows,
  getClueConvertFlowsByOpportunity
} from './clueConvertApproval'
import { getOpportunityConvertApprovalFlows } from './opportunityConvertApproval'
import { getBiddingCostApprovalFlows } from './biddingCostApproval'

// 审批流实例存储（内存，演示种子）。key 语义：entityType + entityId 唯一定位一条业务记录的审批流。
const APPROVAL_FLOWS: ApprovalFlowInstance[] = [
  // 商机：审批通过（成本测算审批完成）
  {
    id: 2,
    entityType: 'opportunity',
    entityId: 1,
    category: '成本测算',
    serialNo: 'SP-2026-0715-006',
    flowName: '商机成本测算审批',
    status: '审批通过',
    initiator: '陈杰',
    initiateTime: '2026-07-15 10:05',
    nodes: [
      {
        id: 201,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '成本测算已完成，申请立项',
        time: '2026-07-15 10:05'
      },
      {
        id: 202,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '毛利率达标',
        time: '2026-07-15 16:40'
      },
      {
        id: 203,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '通过',
        comment: '同意立项',
        time: '2026-07-16 09:20'
      }
    ]
  },
  // 招投标「投标立项」静态种子（原 id 3/10/12）已删：立项审批改由 biddingInitApproval 申请单派生，
  // 静态种子与项目实际状态矛盾（如项目已立项却显示已退回）
  // 客户：审批通过（客户等级调整审批）
  {
    id: 4,
    entityType: 'customer',
    entityId: 1,
    category: '等级调整',
    serialNo: 'SP-2026-0710-003',
    flowName: '客户等级调整审批',
    status: '审批通过',
    initiator: '张伟',
    initiateTime: '2026-07-10 09:00',
    nodes: [
      {
        id: 401,
        seq: 1,
        nodeName: '发起申请',
        approver: '张伟',
        result: '通过',
        comment: '客户成交额提升，申请上调等级',
        time: '2026-07-10 09:00'
      },
      {
        id: 402,
        seq: 2,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '通过',
        comment: '同意上调至 A 级',
        time: '2026-07-10 11:30'
      }
    ]
  },
  // 招投标#3：投标报价审批中（总经理待审）
  {
    id: 11,
    entityType: 'bidding',
    entityId: 3,
    category: '投标报价',
    serialNo: 'SP-2026-0712-037',
    flowName: '投标报价审批流程',
    status: '审批中',
    initiator: '周涛',
    initiateTime: '2026-07-12 15:10',
    nodes: [
      {
        id: 1101,
        seq: 1,
        nodeName: '发起申请',
        approver: '周涛',
        result: '通过',
        comment: '报价方案已编制完成，申请审批',
        time: '2026-07-12 15:10'
      },
      {
        id: 1102,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '报价测算无误，毛利达标',
        time: '2026-07-13 09:40'
      },
      {
        id: 1103,
        seq: 3,
        nodeName: '总经理',
        approver: '赵敏',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 商机#2：立项审批中（分管副总待审）
  {
    id: 13,
    entityType: 'opportunity',
    entityId: 2,
    category: '成本测算',
    serialNo: 'SP-2026-0708-033',
    flowName: '商机成本测算审批',
    status: '审批中',
    initiator: '陈杰',
    initiateTime: '2026-07-08 10:30',
    nodes: [
      {
        id: 1301,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '成本测算完成，申请立项',
        time: '2026-07-08 10:30'
      },
      {
        id: 1302,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '毛利率符合要求',
        time: '2026-07-08 15:20'
      },
      {
        id: 1303,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 商机#3：报价审批通过
  {
    id: 14,
    entityType: 'opportunity',
    entityId: 3,
    category: '报价审批',
    serialNo: 'SP-2026-0710-035',
    flowName: '商机报价审批流程',
    status: '审批通过',
    initiator: '陈杰',
    initiateTime: '2026-07-10 09:15',
    nodes: [
      {
        id: 1401,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '客户要求正式报价，申请审批',
        time: '2026-07-10 09:15'
      },
      {
        id: 1402,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '价格策略合理',
        time: '2026-07-10 14:00'
      },
      {
        id: 1403,
        seq: 3,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '通过',
        comment: '同意对外报价',
        time: '2026-07-11 09:30'
      }
    ]
  },
  // 客户#2：客户等级调整审批中
  {
    id: 17,
    entityType: 'customer',
    entityId: 2,
    category: '等级调整',
    serialNo: 'SP-2026-0718-047',
    flowName: '客户等级调整审批',
    status: '审批中',
    initiator: '张伟',
    initiateTime: '2026-07-18 10:00',
    nodes: [
      {
        id: 1701,
        seq: 1,
        nodeName: '发起申请',
        approver: '张伟',
        result: '通过',
        comment: '客户合作稳定，申请上调等级',
        time: '2026-07-18 10:00'
      },
      {
        id: 1702,
        seq: 2,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 客户#3：客户信用额度审批通过
  {
    id: 18,
    entityType: 'customer',
    entityId: 3,
    category: '信用额度',
    serialNo: 'SP-2026-0715-044',
    flowName: '客户信用额度审批',
    status: '审批通过',
    initiator: '刘洋',
    initiateTime: '2026-07-15 09:30',
    nodes: [
      {
        id: 1801,
        seq: 1,
        nodeName: '发起申请',
        approver: '刘洋',
        result: '通过',
        comment: '客户申请授信，申请审批',
        time: '2026-07-15 09:30'
      },
      {
        id: 1802,
        seq: 2,
        nodeName: '财务经理',
        approver: '孙丽',
        result: '通过',
        comment: '信用评估良好',
        time: '2026-07-15 15:00'
      },
      {
        id: 1803,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '通过',
        comment: '同意授信 50 万',
        time: '2026-07-16 10:00'
      }
    ]
  },
  // 商机#5：立项审批已退回
  {
    id: 23,
    entityType: 'opportunity',
    entityId: 5,
    category: '成本测算',
    serialNo: 'SP-2026-0712-039',
    flowName: '商机成本测算审批',
    status: '已退回',
    initiator: '陈杰',
    initiateTime: '2026-07-12 11:00',
    nodes: [
      {
        id: 2301,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '成本测算完成，申请立项',
        time: '2026-07-12 11:00'
      },
      {
        id: 2302,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '退回',
        comment: '毛利率偏低，请重新核算成本',
        time: '2026-07-12 16:20'
      }
    ]
  },
  // 客户#5：客户等级调整审批通过
  {
    id: 24,
    entityType: 'customer',
    entityId: 5,
    category: '等级调整',
    serialNo: 'SP-2026-0720-049',
    flowName: '客户等级调整审批',
    status: '审批通过',
    initiator: '张伟',
    initiateTime: '2026-07-20 09:00',
    nodes: [
      {
        id: 2401,
        seq: 1,
        nodeName: '发起申请',
        approver: '张伟',
        result: '通过',
        comment: '客户成交额提升，申请上调等级',
        time: '2026-07-20 09:00'
      },
      {
        id: 2402,
        seq: 2,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '通过',
        comment: '同意上调至 A 级',
        time: '2026-07-20 14:30'
      }
    ]
  },
  // 商机#4：报价审批中（销售总监待审）
  {
    id: 28,
    entityType: 'opportunity',
    entityId: 4,
    category: '报价审批',
    serialNo: 'SP-2026-0714-041',
    flowName: '商机报价审批流程',
    status: '审批中',
    initiator: '陈杰',
    initiateTime: '2026-07-14 10:00',
    nodes: [
      {
        id: 2801,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '客户要求正式报价，申请审批',
        time: '2026-07-14 10:00'
      },
      {
        id: 2802,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '价格测算无误',
        time: '2026-07-14 15:30'
      },
      {
        id: 2803,
        seq: 3,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 商机#1：报价审批通过（同一商机的第 2 条，成本测算之后的报价）
  {
    id: 29,
    entityType: 'opportunity',
    entityId: 1,
    category: '报价审批',
    serialNo: 'SP-2026-0718-045',
    flowName: '商机报价审批流程',
    status: '审批通过',
    initiator: '陈杰',
    initiateTime: '2026-07-18 09:00',
    nodes: [
      {
        id: 2901,
        seq: 1,
        nodeName: '发起申请',
        approver: '陈杰',
        result: '通过',
        comment: '立项后编制正式报价，申请审批',
        time: '2026-07-18 09:00'
      },
      {
        id: 2902,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '报价合理',
        time: '2026-07-18 14:20'
      },
      {
        id: 2903,
        seq: 3,
        nodeName: '销售总监',
        approver: '赵敏',
        result: '通过',
        comment: '同意对外报价',
        time: '2026-07-19 09:40'
      }
    ]
  },
  // 招投标#4：投标报价审批通过
  {
    id: 30,
    entityType: 'bidding',
    entityId: 4,
    category: '投标报价',
    serialNo: 'SP-2026-0714-040',
    flowName: '投标报价审批流程',
    status: '审批通过',
    initiator: '周涛',
    initiateTime: '2026-07-14 09:30',
    nodes: [
      {
        id: 3001,
        seq: 1,
        nodeName: '发起申请',
        approver: '周涛',
        result: '通过',
        comment: '报价方案编制完成，申请审批',
        time: '2026-07-14 09:30'
      },
      {
        id: 3002,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '报价测算无误',
        time: '2026-07-14 14:10'
      },
      {
        id: 3003,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '通过',
        comment: '同意该报价',
        time: '2026-07-15 10:30'
      }
    ]
  },
  // 招投标#2：投标报价审批中（同一项目的第 2 条，立项后报价，总经理待审）
  {
    id: 31,
    entityType: 'bidding',
    entityId: 2,
    category: '投标报价',
    serialNo: 'SP-2026-0709-034',
    flowName: '投标报价审批流程',
    status: '审批中',
    initiator: '周涛',
    initiateTime: '2026-07-09 10:00',
    nodes: [
      {
        id: 3101,
        seq: 1,
        nodeName: '发起申请',
        approver: '周涛',
        result: '通过',
        comment: '立项后编制投标报价，申请审批',
        time: '2026-07-09 10:00'
      },
      {
        id: 3102,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '毛利达标',
        time: '2026-07-09 15:20'
      },
      {
        id: 3103,
        seq: 3,
        nodeName: '总经理',
        approver: '赵敏',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 客户#4：信用额度审批中（分管副总待审）
  {
    id: 32,
    entityType: 'customer',
    entityId: 4,
    category: '信用额度',
    serialNo: 'SP-2026-0722-053',
    flowName: '客户信用额度审批',
    status: '审批中',
    initiator: '刘洋',
    initiateTime: '2026-07-22 09:00',
    nodes: [
      {
        id: 3201,
        seq: 1,
        nodeName: '发起申请',
        approver: '刘洋',
        result: '通过',
        comment: '客户申请提高授信额度',
        time: '2026-07-22 09:00'
      },
      {
        id: 3202,
        seq: 2,
        nodeName: '财务经理',
        approver: '孙丽',
        result: '通过',
        comment: '信用评估通过',
        time: '2026-07-22 14:40'
      },
      {
        id: 3203,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 客户#1：信用额度审批已退回（同一客户的第 2 条）
  {
    id: 33,
    entityType: 'customer',
    entityId: 1,
    category: '信用额度',
    serialNo: 'SP-2026-0724-057',
    flowName: '客户信用额度审批',
    status: '已退回',
    initiator: '刘洋',
    initiateTime: '2026-07-24 10:20',
    nodes: [
      {
        id: 3301,
        seq: 1,
        nodeName: '发起申请',
        approver: '刘洋',
        result: '通过',
        comment: '客户申请授信 100 万',
        time: '2026-07-24 10:20'
      },
      {
        id: 3302,
        seq: 2,
        nodeName: '财务经理',
        approver: '孙丽',
        result: '退回',
        comment: '近半年回款账期偏长，建议降低授信额度后重报',
        time: '2026-07-24 16:00'
      }
    ]
  },
  // 无合同报备审批的流程不再写静态种子：由 blankDraftApproval 按报备记录读取时派生（getDerivedFlows）
  // 招投标#1：项目信息变更审批中（项目仍在编标中，变更投标截止时间与预算）
  // subject 标出变更对象——同一项目可多次变更，只靠类别名无法区分
  {
    id: 37,
    entityType: 'bidding',
    entityId: 1,
    category: '项目信息变更',
    serialNo: 'SP-2026-0720-051',
    flowName: '招投标项目信息变更审批',
    status: '审批中',
    initiator: '超级管理员',
    initiateTime: '2026-07-20 10:15',
    subject: '投标截止时间 / 项目预算',
    nodes: [
      {
        id: 3701,
        seq: 1,
        nodeName: '发起申请',
        approver: '超级管理员',
        result: '通过',
        comment: '招标方发布澄清公告，截止时间顺延 3 天、预算下调至 460 万元',
        time: '2026-07-20 10:15'
      },
      {
        id: 3702,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '已核对澄清公告原文，变更内容一致',
        time: '2026-07-20 14:30'
      },
      {
        id: 3703,
        seq: 3,
        nodeName: '分管副总',
        approver: '孙磊',
        result: '审批中',
        comment: '',
        time: null
      }
    ]
  },
  // 招投标#3：中标结果确认已通过（项目已中标，确认实际中标金额）
  {
    id: 38,
    entityType: 'bidding',
    entityId: 3,
    category: '中标结果确认',
    serialNo: 'SP-2026-0805-063',
    flowName: '中标结果确认审批',
    status: '审批通过',
    initiator: '周涛',
    initiateTime: '2026-08-05 09:20',
    subject: '中标通知书核对',
    nodes: [
      {
        id: 3801,
        seq: 1,
        nodeName: '发起申请',
        approver: '周涛',
        result: '通过',
        comment: '已收到中标通知书，申请确认中标结果与实际中标金额',
        time: '2026-08-05 09:20'
      },
      {
        id: 3802,
        seq: 2,
        nodeName: '商务负责人',
        approver: '刘洋',
        result: '通过',
        comment: '通知书金额与我方报价一致',
        time: '2026-08-05 11:40'
      },
      {
        id: 3803,
        seq: 3,
        nodeName: '财务审核',
        approver: '孙丽',
        result: '通过',
        comment: '金额已入台账，可转合同签订',
        time: '2026-08-05 16:00'
      }
    ]
  }
]

/**
 * 各实体的审批类别展示顺序（越靠前越先展示）
 *
 * 顺序按业务发生的先后排，不按字母或数据量——审批流 Tab 的类别标签横排展示，
 * 顺序稳定才能让用户在不同项目间形成肌肉记忆。未登记的类别排在已登记之后，按发起时间兜底。
 */
const CATEGORY_ORDER: Record<string, string[]> = {
  // 招投标：立项 → 标书 → 报价 → 变更 → 结果确认 → 作废，即项目全生命周期
  bidding: [
    '投标立项',
    '成本测算',
    '标书审核',
    '开标结果',
    '招标文件作废',
    '标书作废',
    '开标结果作废',
    '竞对信息作废',
    '开标质疑作废',
    '开标复盘作废',
    '改进措施作废',
    '投标费用作废',
    '投标报价',
    '项目信息变更',
    '中标结果确认',
    '项目作废'
  ],
  contract: ['合同审批', '合同变更', '合同顺延', '合同作废', '合同终止'],
  // 线索转商机先于商机自身的审批发生，排最前
  opportunity: ['线索转商机', '商机转招投标', '报价审批'],
  customer: [...CUSTOMER_APPROVAL_CATEGORIES, '等级调整', '信用额度'],
  blankDraftApproval: ['无合同报备'],
  biddingFee: [
    '投标费用申请',
    '费用延期',
    '费用还款',
    '费用结转',
    '费用转化',
    '经营费用报销',
    '终止支付',
    '投标费用作废'
  ]
}

/**
 * 标书审核状态 → 审批流状态映射
 *
 * 两套词表本就并行（审核侧五值 / 审批流侧五值），这里做显式桥接而非默认同名匹配：
 * 「待审核」在审核侧表示已提交待人处理，落到审批流侧就是「审批中」——
 * 审批流侧的「未发起」语义是压根没提交，不能拿来对应
 */
const REVIEW_TO_APPROVAL_STATUS: Record<string, string> = {
  待审核: '审批中',
  审核中: '审批中',
  已通过: '审批通过',
  已驳回: '已退回',
  已撤回: '已撤回'
}

/** 审核节点状态 → 审批节点结果映射（审核侧四值，含显式「未开始」） */
const REVIEW_NODE_TO_RESULT: Record<string, string> = {
  未开始: '待审批',
  待审核: '审批中',
  通过: '通过',
  驳回: '退回'
}

/**
 * 派生实例的 id 偏移量
 *
 * 静态种子 APPROVAL_FLOWS 的 id 由手写字面量给出（当前最大 38），派生实例必须落在
 * 与之不重叠的号段，否则前端按 id 选中标签时两条记录会互相顶掉。取 90 万段留足余量。
 */
const DERIVED_ID_BASE = 900000

/**
 * 把一轮标书审核映射成一条审批流实例
 *
 * 为什么派生而不再写一份静态种子：标书审核是真实存在的业务数据（可提交/审批/撤回/删除），
 * 再写一份静态审批流会立刻出现两个真相——审核侧通过了，审批流 Tab 还显示审批中。
 * 故读取时按 mockDocReviews 现值映射，节点、意见、时间全部取审核侧原值。
 *
 * @param r 标书审核记录
 * @returns 审批流实例
 */
function docReviewToApprovalFlow(r: any): ApprovalFlowInstance {
  const flowId = DERIVED_ID_BASE + Number(r.id)
  const nodes = (Array.isArray(r.reviewFlow) ? r.reviewFlow : [])
    .slice()
    .sort((a: any, b: any) => Number(a.nodeOrder) - Number(b.nodeOrder))
    .map((n: any, i: number) => ({
      // 节点 id 由所属实例 id 派生，保证同一实例内唯一且跨实例不撞
      id: flowId * 100 + (Number(n.nodeOrder) || i + 1),
      seq: Number(n.nodeOrder) || i + 1,
      nodeName: n.node || `节点${i + 1}`,
      approver: n.reviewer || '',
      result: REVIEW_NODE_TO_RESULT[n.status] || '待审批',
      comment: n.comment || '',
      time: n.handledAt || null
    }))
  // 发起节点：审核侧不把「提交」建模成节点，这里补一条使时间轴从提交起算
  // 提交时间为空（如已撤回轮次）时回落创建时间，避免时间轴首环没有时间戳
  const submitAt = r.submitTime || r.createTime || null
  nodes.unshift({
    id: flowId * 100,
    seq: 0,
    nodeName: '提交审核',
    approver: r.applicant || '',
    result: '通过',
    comment: `提交${r.docName || '标书'}第 ${r.reviewVersion} 版送审（${r.reviewType || '内部审核'}）`,
    time: submitAt
  })
  return {
    id: flowId,
    entityType: 'bidding',
    entityId: r.biddingId,
    category: '标书审核',
    // 单号取审核轮次 id，与审核列表可对上；不另造编号避免出现第二套号
    serialNo: `BDR-${String(r.id).padStart(4, '0')}`,
    flowName: `${r.reviewType || '内部审核'}（V${r.reviewVersion}）`,
    status: (REVIEW_TO_APPROVAL_STATUS[r.reviewStatus] || '审批中') as any,
    initiator: r.applicant || '',
    initiateTime: submitAt || '',
    nodes: nodes as any,
    // 同一项目可有多份标书多轮审核，靠标书名 + 版本区分
    subject: `${r.docName || '标书'} V${r.reviewVersion}`,
    sourceModule: '标书审核',
    sourceId: r.id
  }
}

/**
 * 取某条业务记录的派生审批流实例（招投标的「标书审核」、客户名下的新增/变更申请）
 *
 * 只在函数体内读种子，不在模块顶层读：顶层读会在求值顺序上与种子模块耦合
 * @param entityType 实体类型
 * @param entityId 记录 ID
 */
function getDerivedFlows(entityType?: string, entityId?: number | string): ApprovalFlowInstance[] {
  // 客户：名下客户/关键人/经营单元的新增与变更申请，由申请单读取时派生
  if (entityType === 'customer') return getCustomerApprovalFlows(entityId)
  // 线索：转商机审批申请单读取时派生
  if (entityType === 'clue') return getClueConvertApprovalFlows(entityId)
  // 商机：线索转化而来的，带出生成它的那张转商机审批（只读，与线索侧同一张申请单）
  if (entityType === 'opportunity') {
    return [
      ...getClueConvertFlowsByOpportunity(entityId),
      ...getOpportunityConvertApprovalFlows(entityId)
    ]
  }
  // 合同：审批/变更/作废/终止/顺延五类审批单全部由 contractFlow 读取时派生（与工作台同源）
  if (entityType === 'contract') return getContractApprovalFlows(entityId)
  // 无合同报备：由报备记录派生（新发起的申请同样有流程，审批意见取记录上的处理意见）
  if (entityType === 'blankDraftApproval') return getBlankDraftApprovalFlows(entityId)
  // 投标费用：费用申请 + 延期申请（读取时派生）+ 该费用自身的作废申请
  if (entityType === 'biddingFee') {
    const voids = mockVoidApplies
      .filter((a: any) => a.targetType === 'fee' && String(a.targetId) === String(entityId))
      .map((a: any) => ({
        ...voidApplyToApprovalFlow(a),
        entityType: 'biddingFee',
        entityId: a.targetId
      }))
    return [...getBiddingFeeApprovalFlows(entityId), ...voids]
  }
  if (entityType !== 'bidding') return []
  const reviews = mockDocReviews
    .filter((r: any) => String(r.biddingId) === String(entityId))
    .map(docReviewToApprovalFlow)
  // 作废申请：招标文件/标书/开标结果/竞对 四类按 biddingId 聚合到项目审批流程
  const voids = mockVoidApplies
    .filter((a: any) => String(a.biddingId) === String(entityId))
    .map(voidApplyToApprovalFlow)
  const resultSubmissions = mockBiddingResultSubmissions
    .filter((a: any) => String(a.biddingId) === String(entityId))
    .map(resultSubmissionToApprovalFlow)
  // 投标立项：由立项审批申请单派生（静态「投标立项」种子已删，避免与申请单成为两个真相）
  return [
    ...getBiddingInitApprovalFlows(entityId),
    ...getBiddingCostApprovalFlows(entityId),
    ...reviews,
    ...resultSubmissions,
    ...voids
  ]
}

/** 开标结果提交状态 → 审批流状态 / 节点结果。 */
const RESULT_SUBMIT_STATUS = {
  审批中: ['审批中', '审批中'],
  已通过: ['审批通过', '通过'],
  已驳回: ['已退回', '退回'],
  已撤回: ['已撤回', '撤回']
}

/** 从申请快照派生开标结果提交审批流，审批记录与工作台保持同源。 */
function resultSubmissionToApprovalFlow(a: any): ApprovalFlowInstance {
  const flowId = 980000 + Number(a.id)
  const [status, result] = RESULT_SUBMIT_STATUS[a.status] || RESULT_SUBMIT_STATUS.审批中
  return {
    id: flowId,
    entityType: 'bidding',
    entityId: a.biddingId,
    category: '开标结果',
    serialNo: `BRS-${String(a.id).padStart(4, '0')}`,
    flowName: '开标结果审批',
    status: status as any,
    initiator: a.applicant || '',
    initiateTime: a.applyTime || '',
    nodes: [
      {
        id: flowId * 100,
        seq: 0,
        nodeName: '提交结果',
        approver: a.applicant || '',
        result: '通过',
        comment: a.targetLabel || '',
        time: a.applyTime || null
      },
      {
        id: flowId * 100 + 1,
        seq: 1,
        nodeName: '结果审批',
        approver: a.approver || '',
        result: result as any,
        comment: a.comment || '',
        time: a.handleTime || null
      }
    ] as any,
    subject: a.targetLabel,
    sourceModule: '开标结果',
    sourceId: a.id
  }
}

/** 作废申请状态 → 审批流状态 / 审批节点结果 */
const VOID_TO_STATUS: Record<string, string> = {
  审批中: '审批中',
  已通过: '审批通过',
  已驳回: '已退回'
}
const VOID_TO_RESULT: Record<string, string> = {
  审批中: '审批中',
  已通过: '通过',
  已驳回: '退回'
}

/**
 * 派生号段：标书审核占 900000 段，作废申请取 950000 段，两段互不重叠
 * （标书审核轮次 id 远小于 5 万，不会越段）
 */
const VOID_ID_BASE = 950000

/**
 * 把一条子记录作废申请映射成审批流实例（读取时派生，申请记录是唯一真相）
 * 类别按作废对象区分（招标文件/开标结果/竞对信息），审批流程 Tab 按类别分组
 * @param a 作废申请记录
 */
function voidApplyToApprovalFlow(a: any): ApprovalFlowInstance {
  const flowId = VOID_ID_BASE + Number(a.id)
  const category = VOID_CATEGORY[a.targetType] || '作废审批'
  return {
    id: flowId,
    entityType: 'bidding',
    entityId: a.biddingId,
    category,
    serialNo: `BDV-${String(a.id).padStart(4, '0')}`,
    flowName: `${category}审批`,
    status: (VOID_TO_STATUS[a.status] || '审批中') as any,
    initiator: a.applicant || '',
    initiateTime: a.applyTime || '',
    nodes: [
      {
        id: flowId * 100,
        seq: 0,
        nodeName: '发起申请',
        approver: a.applicant || '',
        result: '通过',
        comment: `申请作废${a.targetLabel}，原因：${a.reason}`,
        time: a.applyTime || null
      },
      {
        id: flowId * 100 + 1,
        seq: 1,
        nodeName: '作废审批',
        approver: a.approver || '',
        result: (VOID_TO_RESULT[a.status] || '审批中') as any,
        comment: a.comment || '',
        time: a.handleTime || null
      }
    ] as any,
    subject: a.targetLabel,
    sourceModule: category.replace('作废', ''),
    sourceId: a.id
  }
}

/**
 * 查询某条业务记录的审批流实例列表（同一记录可能挂多条审批流）
 *
 * 返回顺序即前端类别标签顺序：先按 CATEGORY_ORDER 登记的类别排，同类别内按发起时间升序。
 * @param params entityType + entityId
 * @returns 匹配的审批流实例数组；无则返回空数组（表示未发起任何审批）
 */
export function getApprovalFlowsMock(params: { entityType?: string; entityId?: number | string }) {
  const { entityType, entityId } = params || {}
  const seeded = APPROVAL_FLOWS.filter(
    (f) =>
      f.entityType === entityType &&
      String(f.entityId) === String(entityId) &&
      !(f.entityType === 'opportunity' && f.category === '成本测算')
  )
  const list = [...seeded, ...getDerivedFlows(entityType, entityId)]
  const order = CATEGORY_ORDER[entityType] || []
  // 未登记类别统一排到已登记之后（取 order.length 而非 -1，否则会被排到最前）
  const rank = (c: string) => {
    const i = order.indexOf(c)
    return i === -1 ? order.length : i
  }
  // 所有审批流出口统一补齐兼容状态字段，避免列表、详情、审批中心读取不同字段名后出现空状态。
  // status 是审批流标准字段；approvalStatus/approveStatus 兼容历史页面和业务详情。
  const normalized = list.map((flow: any) => ({
    ...flow,
    approvalStatus: flow.approvalStatus || flow.status,
    approveStatus: flow.approveStatus || flow.status
  }))
  return normalized.sort(
    (a, b) =>
      rank(a.category) - rank(b.category) ||
      String(a.initiateTime).localeCompare(String(b.initiateTime)) ||
      a.id - b.id
  )
}
