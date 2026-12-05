// @ts-nocheck
/**
 * 拜访记录扩充种子（纯字面量，零 import）
 * 保留 8 条手工场景，并确定性补充 50 条，覆盖全部拜访方式与职务层级。
 * 客户名须与客户档案现名一致：customer.ts 与 visit.ts 互相 import，visit.ts 顶层反查会撞 TDZ，故写字面量。
 * TODO 清单留空——带待处理 TODO 会在工作台生成待办。
 */
export const EXTRA_VISITS = [
  {
    customerId: 10,
    customerName: '南方电网广东电网公司',
    customerGrade: 'A',
    applicant: '王强',
    applicantDept: '销售部',
    keyContact: '吴海燕',
    contactDept: '数字化部',
    jobLevel: '决策层',
    visitMethod: '上门拜访',
    communication: '介绍配网设备感知方案，客户希望下月安排技术交流会。'
  },
  {
    customerId: 11,
    customerName: '华能集团山东发电公司',
    customerGrade: 'A',
    applicant: '李娜',
    applicantDept: '市场部',
    keyContact: '韩晓东',
    contactDept: '生产技术部',
    jobLevel: '管理层',
    visitMethod: '视频会议',
    communication: '回顾火电厂智能运维需求，客户确认预算已列入下年度计划。'
  },
  {
    customerId: 13,
    customerName: '北京中科软件技术股份有限公司',
    customerGrade: 'B',
    applicant: '张伟',
    applicantDept: '市场部',
    keyContact: '郑立新',
    contactDept: '综合管理部',
    jobLevel: '执行层',
    visitMethod: '电话拜访',
    communication: '电话跟进合作意向，客户反馈正在内部比选服务商。'
  },
  {
    customerId: 16,
    customerName: '中国中车株洲电力机车研究所',
    customerGrade: 'A',
    applicant: '王强',
    applicantDept: '销售部',
    keyContact: '蒋思远',
    contactDept: '人力资源部',
    jobLevel: '决策层',
    visitMethod: '上门拜访',
    communication: '拜访人力资源部负责人，沟通研发驻场人员外包规模与考核方式。'
  },
  {
    customerId: 23,
    customerName: '潍柴动力股份有限公司',
    customerGrade: 'A',
    applicant: '李娜',
    applicantDept: '市场部',
    keyContact: '冯雅琴',
    contactDept: '信息中心',
    jobLevel: '管理层',
    visitMethod: '展会活动',
    communication: '工业博览会现场交流，客户关注设备远程运维与数据采集能力。'
  },
  {
    customerId: 25,
    customerName: '中建三局集团有限公司',
    customerGrade: 'A',
    applicant: '张伟',
    applicantDept: '市场部',
    keyContact: '沈丽娟',
    contactDept: '科技部',
    jobLevel: '管理层',
    visitMethod: '上门拜访',
    communication: '智慧工地平台二期需求调研，确认需覆盖 12 个在建项目。'
  },
  {
    customerId: 32,
    customerName: '西安隆基绿能科技股份有限公司',
    customerGrade: 'A',
    applicant: '王强',
    applicantDept: '销售部',
    keyContact: '周文斌',
    contactDept: '运营管理部',
    jobLevel: '执行层',
    visitMethod: '视频会议',
    communication: '沟通光伏电站运维人员派驻需求，客户要求提供同类案例。'
  },
  {
    customerId: 44,
    customerName: '江汉供应链管理有限公司',
    customerGrade: 'A',
    applicant: '李娜',
    applicantDept: '市场部',
    keyContact: '刘建华',
    contactDept: '采购部',
    jobLevel: '决策层',
    visitMethod: '其他',
    communication: '客户来访参观交付中心，对仓储运营外包方案表示认可。'
  }
]

const VISIT_METHODS = ['上门拜访', '电话拜访', '视频会议', '展会活动', '其他']
const VISIT_CUSTOMERS = [
  [2, '中石化华东分公司', 'A'],
  [9, '国家电网浙江电力公司', 'A'],
  [10, '南方电网广东电网公司', 'A'],
  [11, '华能集团山东发电公司', 'A'],
  [13, '北京中科软件技术股份有限公司', 'B'],
  [16, '中国中车株洲电力机车研究所', 'A'],
  [23, '潍柴动力股份有限公司', 'A'],
  [25, '中建三局集团有限公司', 'A'],
  [32, '西安隆基绿能科技股份有限公司', 'A'],
  [44, '江汉供应链管理有限公司', 'A']
]
const VISIT_APPLICANTS = [
  ['张伟', '市场部'],
  ['李娜', '销售部'],
  ['王强', '销售部'],
  ['陈晨', '市场部']
]
const VISIT_JOB_LEVELS = ['决策层', '管理层', '执行层']

EXTRA_VISITS.push(
  ...Array.from({ length: 50 }, (_, index) => {
    const methodIndex = Math.floor(index / 10)
    const [customerId, customerName, customerGrade] =
      VISIT_CUSTOMERS[index % VISIT_CUSTOMERS.length]
    const [applicant, applicantDept] = VISIT_APPLICANTS[index % VISIT_APPLICANTS.length]
    return {
      customerId,
      customerName,
      customerGrade,
      applicant,
      applicantDept,
      keyContact: ['刘建华', '周文斌', '沈丽娟', '吴海燕', '郑立新'][index % 5],
      contactDept: ['采购部', '信息中心', '科技部', '数字化部', '运营管理部'][index % 5],
      jobLevel: VISIT_JOB_LEVELS[index % VISIT_JOB_LEVELS.length],
      visitMethod: VISIT_METHODS[methodIndex],
      communication: `与${customerName}沟通业务需求，确认方案完善方向、双方责任人及后续跟进计划。`
    }
  })
)
