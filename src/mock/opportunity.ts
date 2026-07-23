// @ts-nocheck
/**
 * 商机管理 Mock 数据（商机主表 + 跟进记录 + 成本测算）
 * - 商机：id/name/customerId/customerName/stage/source/ownerId/ownerName/budget
 *   /projectType/expectedCloseDate/projectCycle/staffRequirement/description
 *   /nextFollowTime/auditStatus/invalidReason/invalidReasonDesc/crawlerPlatform
 *   /crawlerKeywords/costEstimation/createTime
 * - 跟进记录：id/opportunityId/followType/content/stage/nextPlan/nextFollowTime/operator/createTime
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { addReminderMock, resolveRemindersMock } from './reminder'
import { recordAudit, recordUpdate } from './auditLog'

// stage：1待跟进 2跟进中 3谈判中 4转招投标 5已赢单 6已输单 7已终止 8无效
// source：1爬虫抓取 2手动录入 3合同到期生成
// auditStatus：1待审核 2有效 3无效（爬虫商机专用）

// 阶段值→文案，供状态调整留痕拼接文案使用
const STAGE_LABELS = {
  1: '待跟进',
  2: '跟进中',
  3: '谈判中',
  4: '转招投标',
  5: '已赢单',
  6: '已输单',
  7: '已终止',
  8: '无效'
}
const stageLabel = (stage) => STAGE_LABELS[stage] || '未知'
const mockOpportunities = [
  {
    id: 1,
    name: '中石化华东智慧管网数字化项目',
    customerId: 2,
    customerName: '中石化华东分公司',
    stage: 3,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 850,
    projectType: 1,
    businessTypes: [1],
    supportFields: {
      laborServiceTypes: [1, 2],
      servicePostTypes: [2, 6],
      staffScale: 30,
      arrivalPeriod: '签约后 15 个工作日内到岗',
      serviceContractPeriod: '1 年，可续签',
      socialSecurityReq: '按当地社平工资基数足额缴纳五险一金',
      salaryStandard: '基本工资 + 绩效 + 项目补贴',
      salaryStandardFile: '薪酬福利标准表.xlsx',
      staffMgmtReq: '统一考勤，月度考核，支持退换人',
      staffMgmtFile: '',
      serviceLocations: [['江苏省', '南京市'], ['上海市']],
      stationedStaffCount: '南京驻点 20 人'
    },
    compactFields: null,
    expectedCloseDate: '2026-09-30',
    projectCycle: 12,
    staffRequirement: '项目经理1名、开发8名、实施3名',
    description: '管网数据采集与可视化平台建设',
    nextFollowTime: '2026-07-10 10:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 320,
      hardware: 180,
      other: 50,
      total: 550,
      remark: '按12个月人力估算',
      status: 2
    },
    createTime: '2026-05-10 10:00:00',
    updateTime: '2026-06-20 15:00:00'
  },
  {
    id: 2,
    name: '国网江苏电力营销系统升级',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 2,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
    projectType: 3,
    businessTypes: [2],
    supportFields: null,
    compactFields: {
      subcontractTypes: [2],
      projectLocations: [['江苏省', '苏州市']],
      totalDuration: '180 个日历天',
      engineeringListFile: '核心工程量清单.xlsx',
      qualityStandard: '符合国家电力工程验收规范 GB 50168',
      qualityStandardFile: '质量验收标准.pdf',
      economicResponsibility: 2
    },
    expectedCloseDate: '2026-10-15',
    projectCycle: 8,
    staffRequirement: '开发6名、测试2名',
    description: '营销系统功能扩容与性能优化',
    nextFollowTime: '2026-07-05 14:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-01 09:30:00',
    updateTime: '2026-06-25 11:00:00'
  },
  {
    id: 3,
    name: '苏州工业园区智慧园区平台招标',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
    projectType: 1,
    expectedCloseDate: '2026-08-20',
    projectCycle: 6,
    staffRequirement: '',
    description: '智慧园区综合管理平台',
    nextFollowTime: '2026-07-02 09:00:00',
    auditStatus: 1,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧园区,数字化平台',
    costEstimation: null,
    createTime: '2026-06-18 08:45:00',
    updateTime: '2026-06-18 08:45:00'
  },
  {
    id: 4,
    name: '华能山东火电厂智能运维平台',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    stage: 1,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 480,
    projectType: 2,
    expectedCloseDate: '2026-11-10',
    projectCycle: 10,
    staffRequirement: '开发5名、实施2名',
    description: '火电机组状态监测与智能预警平台',
    nextFollowTime: '2026-07-12 10:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-20 09:00:00',
    updateTime: '2026-06-22 10:00:00'
  },
  {
    id: 5,
    name: '大唐甘肃风光储一体化管控系统',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    stage: 1,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 720,
    projectType: 3,
    expectedCloseDate: '2026-12-20',
    projectCycle: 14,
    staffRequirement: '项目经理1名、开发7名',
    description: '风光储协同调度与能量管理系统',
    nextFollowTime: '2026-07-15 14:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-21 10:30:00',
    updateTime: '2026-06-23 09:00:00'
  },
  {
    id: 6,
    name: '中科软件项目管理平台建设',
    customerId: 13,
    customerName: '北京中科软件技术股份有限公司',
    stage: 2,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 260,
    projectType: 2,
    expectedCloseDate: '2026-10-25',
    projectCycle: 7,
    staffRequirement: '开发4名、测试1名',
    description: '企业级项目全生命周期管理平台',
    nextFollowTime: '2026-07-11 09:30:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-05 09:00:00',
    updateTime: '2026-06-24 15:00:00'
  },
  {
    id: 7,
    name: '工行江苏数据中台一期',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 980,
    projectType: 2,
    expectedCloseDate: '2027-01-15',
    projectCycle: 15,
    staffRequirement: '项目经理1名、开发10名、测试3名',
    description: '金融数据中台与指标体系建设',
    nextFollowTime: '2026-07-14 10:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 520,
      hardware: 200,
      other: 80,
      total: 800,
      remark: '按15个月投入估算',
      status: 1
    },
    createTime: '2026-06-06 09:30:00',
    updateTime: '2026-06-26 11:00:00'
  },
  {
    id: 8,
    name: '南方电网广东输电线路监测项目',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    stage: 3,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1350,
    projectType: 1,
    expectedCloseDate: '2026-11-30',
    projectCycle: 16,
    staffRequirement: '项目经理1名、开发9名、实施4名',
    description: '输电线路在线监测与故障预警系统',
    nextFollowTime: '2026-07-13 14:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 600,
      hardware: 420,
      other: 120,
      total: 1140,
      remark: '含硬件采集设备',
      status: 2
    },
    createTime: '2026-05-20 09:00:00',
    updateTime: '2026-06-27 16:00:00'
  },
  {
    id: 9,
    name: '中建三局智慧工地平台二期',
    customerId: 25,
    customerName: '中建三局集团有限公司',
    stage: 3,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 560,
    projectType: 3,
    expectedCloseDate: '2026-10-30',
    projectCycle: 9,
    staffRequirement: '开发6名、实施3名',
    description: '智慧工地视频AI与人员管理扩展',
    nextFollowTime: '2026-07-16 09:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 300,
      hardware: 120,
      other: 40,
      total: 460,
      remark: '二期扩展预算',
      status: 3
    },
    createTime: '2026-05-25 10:00:00',
    updateTime: '2026-06-28 14:00:00'
  },
  {
    id: 10,
    name: '中石化胜利油田数字化改造项目',
    customerId: 6,
    customerName: '中石化胜利油田分公司',
    stage: 4,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1680,
    projectType: 3,
    expectedCloseDate: '2026-09-15',
    projectCycle: 18,
    staffRequirement: '项目经理1名、开发12名、实施5名',
    description: '油田生产数据采集与智能分析平台',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 780,
      hardware: 500,
      other: 150,
      total: 1430,
      remark: '已通过审批，转招投标',
      status: 2
    },
    createTime: '2026-04-10 09:00:00',
    updateTime: '2026-06-15 15:00:00'
  },
  {
    id: 11,
    name: '徐工集团设备远程运维平台',
    customerId: 35,
    customerName: '徐工集团工程机械股份有限公司',
    stage: 4,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 920,
    projectType: 1,
    expectedCloseDate: '2026-09-20',
    projectCycle: 12,
    staffRequirement: '项目经理1名、开发8名、实施3名',
    description: '工程机械物联网远程运维与诊断平台',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 450,
      hardware: 280,
      other: 90,
      total: 820,
      remark: '审批通过',
      status: 2
    },
    createTime: '2026-04-15 10:00:00',
    updateTime: '2026-06-16 11:00:00'
  },
  {
    id: 12,
    name: '国网浙江配电自动化项目',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    stage: 5,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1120,
    projectType: 1,
    expectedCloseDate: '2026-06-30',
    projectCycle: 14,
    staffRequirement: '项目经理1名、开发10名、实施4名',
    description: '配电网自动化改造与调度系统',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 560,
      hardware: 360,
      other: 100,
      total: 1020,
      remark: '已赢单，项目实施中',
      status: 2
    },
    createTime: '2026-03-10 09:00:00',
    updateTime: '2026-06-30 17:00:00'
  },
  {
    id: 13,
    name: '成都天府云资源采购项目',
    customerId: 14,
    customerName: '成都天府云计算有限公司',
    stage: 5,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 340,
    projectType: 1,
    expectedCloseDate: '2026-05-20',
    projectCycle: 6,
    staffRequirement: '实施2名',
    description: '云计算资源采购与迁移服务',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 120,
      hardware: 180,
      other: 20,
      total: 320,
      remark: '已成交',
      status: 2
    },
    createTime: '2026-02-01 09:00:00',
    updateTime: '2026-05-20 16:00:00'
  },
  {
    id: 14,
    name: '平安科技风控平台优化项目',
    customerId: 20,
    customerName: '平安科技深圳研发中心',
    stage: 6,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 430,
    projectType: 2,
    expectedCloseDate: '2026-06-10',
    projectCycle: 8,
    staffRequirement: '开发5名',
    description: '风控模型优化与实时决策引擎',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 260,
      hardware: 60,
      other: 30,
      total: 350,
      remark: '竞标失利，已输单',
      status: 2
    },
    createTime: '2026-03-05 09:00:00',
    updateTime: '2026-06-10 16:00:00'
  },
  {
    id: 15,
    name: '招商港口调度系统项目',
    customerId: 18,
    customerName: '招商局港口集团深圳分公司',
    stage: 6,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 380,
    projectType: 2,
    expectedCloseDate: '2026-05-30',
    projectCycle: 7,
    staffRequirement: '开发4名、实施2名',
    description: '港口智能调度与作业管理系统',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: {
      labor: 200,
      hardware: 90,
      other: 20,
      total: 310,
      remark: '价格未达预期，输单',
      status: 2
    },
    createTime: '2026-02-20 09:00:00',
    updateTime: '2026-05-30 16:00:00'
  },
  {
    id: 16,
    name: '深圳前海数科合作项目',
    customerId: 15,
    customerName: '深圳前海数科信息服务有限公司',
    stage: 7,
    source: 2,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 150,
    projectType: 2,
    expectedCloseDate: '2026-04-30',
    projectCycle: 5,
    staffRequirement: '开发2名',
    description: '小微数据服务合作，客户方终止',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-01-15 09:00:00',
    updateTime: '2026-04-30 16:00:00'
  },
  {
    id: 17,
    name: '兰州石化催化剂厂信息化项目',
    customerId: 29,
    customerName: '兰州石化催化剂厂',
    stage: 7,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 200,
    projectType: 3,
    expectedCloseDate: '2026-03-31',
    projectCycle: 6,
    staffRequirement: '开发3名',
    description: '生产信息化改造，因预算取消终止',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2025-12-20 09:00:00',
    updateTime: '2026-03-31 16:00:00'
  },
  {
    id: 18,
    name: '青岛特锐德充电桩运营平台招标',
    customerId: 31,
    customerName: '青岛特锐德电气股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 400,
    projectType: 1,
    expectedCloseDate: '2026-09-25',
    projectCycle: 8,
    staffRequirement: '',
    description: '充电桩运营监控与结算平台',
    nextFollowTime: '2026-07-08 09:00:00',
    auditStatus: 1,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '充电桩,运营平台',
    costEstimation: null,
    createTime: '2026-06-19 08:30:00',
    updateTime: '2026-06-19 08:30:00'
  },
  {
    id: 19,
    name: '潍柴动力能耗监测系统采购',
    customerId: 23,
    customerName: '潍柴动力股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 280,
    projectType: 1,
    expectedCloseDate: '2026-08-30',
    projectCycle: 6,
    staffRequirement: '',
    description: '工厂能耗采集与监测系统',
    nextFollowTime: '2026-07-06 09:00:00',
    auditStatus: 1,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '能耗监测,工厂',
    costEstimation: null,
    createTime: '2026-06-20 08:40:00',
    updateTime: '2026-06-20 08:40:00'
  },
  {
    id: 20,
    name: '合肥智慧交通信号优化项目',
    customerId: 30,
    customerName: '合肥智慧交通科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 180,
    projectType: 2,
    expectedCloseDate: '2026-08-15',
    projectCycle: 5,
    staffRequirement: '',
    description: '城市交通信号智能优化服务',
    nextFollowTime: '2026-07-07 09:00:00',
    auditStatus: 1,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧交通,信号优化',
    costEstimation: null,
    createTime: '2026-06-21 08:20:00',
    updateTime: '2026-06-21 08:20:00'
  },
  {
    id: 21,
    name: '宁波海天设备联网改造招标',
    customerId: 24,
    customerName: '宁波海天精工机械有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 220,
    projectType: 3,
    expectedCloseDate: '2026-09-10',
    projectCycle: 7,
    staffRequirement: '',
    description: '数控设备联网与数据采集改造',
    nextFollowTime: '2026-07-09 09:00:00',
    auditStatus: 1,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '设备联网,数据采集',
    costEstimation: null,
    createTime: '2026-06-22 08:10:00',
    updateTime: '2026-06-22 08:10:00'
  },
  {
    id: 22,
    name: '中海油天津化工研究院信息化招标',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 320,
    projectType: 3,
    expectedCloseDate: '2026-09-05',
    projectCycle: 8,
    staffRequirement: '',
    description: '化工研究院实验数据管理平台',
    nextFollowTime: null,
    auditStatus: 2,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '化工,数据管理',
    costEstimation: null,
    createTime: '2026-06-15 08:00:00',
    updateTime: '2026-06-24 10:00:00'
  },
  {
    id: 23,
    name: '广铁集团货运信息化平台招标',
    customerId: 17,
    customerName: '广铁集团物流信息中心',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 460,
    projectType: 2,
    expectedCloseDate: '2026-10-05',
    projectCycle: 9,
    staffRequirement: '',
    description: '铁路货运全流程信息化平台',
    nextFollowTime: null,
    auditStatus: 2,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '货运,信息化',
    costEstimation: null,
    createTime: '2026-06-16 08:00:00',
    updateTime: '2026-06-25 10:00:00'
  },
  {
    id: 24,
    name: '杭州联合农商银行核心系统招标',
    customerId: 21,
    customerName: '杭州联合农商银行',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 1500,
    projectType: 2,
    expectedCloseDate: '2027-02-28',
    projectCycle: 20,
    staffRequirement: '',
    description: '银行核心业务系统升级建设',
    nextFollowTime: null,
    auditStatus: 2,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '核心系统,银行',
    costEstimation: null,
    createTime: '2026-06-17 08:00:00',
    updateTime: '2026-06-26 10:00:00'
  },
  {
    id: 25,
    name: '苏州建工市政设计协同平台招标',
    customerId: 27,
    customerName: '苏州建工市政设计院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 130,
    projectType: 2,
    expectedCloseDate: '2026-08-25',
    projectCycle: 5,
    staffRequirement: '',
    description: '市政设计图纸协同管理平台',
    nextFollowTime: null,
    auditStatus: 2,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '市政设计,协同',
    costEstimation: null,
    createTime: '2026-06-18 08:00:00',
    updateTime: '2026-06-27 10:00:00'
  },
  {
    id: 26,
    name: '苏州工业园区智慧园区平台（重复）',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
    projectType: 1,
    expectedCloseDate: '2026-08-20',
    projectCycle: 6,
    staffRequirement: '',
    description: '与已有商机重复的抓取记录',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 1,
    invalidReasonDesc: '与商机#3内容重复',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '智慧园区',
    costEstimation: null,
    createTime: '2026-06-18 08:50:00',
    updateTime: '2026-06-28 09:00:00'
  },
  {
    id: 27,
    name: '某餐饮连锁点餐系统招标',
    customerId: null,
    customerName: '味多多餐饮连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 60,
    projectType: 2,
    expectedCloseDate: '2026-08-01',
    projectCycle: 3,
    staffRequirement: '',
    description: '餐饮点餐系统，非目标行业',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 2,
    invalidReasonDesc: '餐饮行业非目标客户',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '点餐系统',
    costEstimation: null,
    createTime: '2026-06-19 09:10:00',
    updateTime: '2026-06-29 09:00:00'
  },
  {
    id: 28,
    name: '某乡镇小型监控采购',
    customerId: null,
    customerName: '临江镇政府',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 15,
    projectType: 1,
    expectedCloseDate: '2026-07-30',
    projectCycle: 2,
    staffRequirement: '',
    description: '预算规模过小，不符合承接标准',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 3,
    invalidReasonDesc: '预算15万，低于承接门槛',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '监控采购',
    costEstimation: null,
    createTime: '2026-06-20 09:20:00',
    updateTime: '2026-06-30 09:00:00'
  },
  {
    id: 29,
    name: '某校园网络升级项目',
    customerId: null,
    customerName: '育才中学',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 25,
    projectType: 3,
    expectedCloseDate: '2026-08-10',
    projectCycle: 2,
    staffRequirement: '',
    description: '预算过低无法覆盖成本',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 3,
    invalidReasonDesc: '预算不足以覆盖实施成本',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '校园网络',
    costEstimation: null,
    createTime: '2026-06-21 09:30:00',
    updateTime: '2026-06-30 10:00:00'
  },
  {
    id: 30,
    name: '某企业系统集成招标（信息缺失）',
    customerId: null,
    customerName: '未知招标单位',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
    projectType: 2,
    expectedCloseDate: '',
    projectCycle: null,
    staffRequirement: '',
    description: '抓取信息不完整，无法判断',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 4,
    invalidReasonDesc: '缺少招标单位及预算信息',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '系统集成',
    costEstimation: null,
    createTime: '2026-06-22 09:40:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 31,
    name: '某平台开发需求（描述残缺）',
    customerId: null,
    customerName: '信息不详',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
    projectType: 2,
    expectedCloseDate: '',
    projectCycle: null,
    staffRequirement: '',
    description: '抓取字段残缺无有效联系方式',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 4,
    invalidReasonDesc: '联系方式与需求描述缺失',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '平台开发',
    costEstimation: null,
    createTime: '2026-06-23 09:50:00',
    updateTime: '2026-07-01 10:00:00'
  },
  {
    id: 32,
    name: '某物业老旧改造项目（已结束）',
    customerId: null,
    customerName: '安居物业管理公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 90,
    projectType: 3,
    expectedCloseDate: '2026-05-01',
    projectCycle: 4,
    staffRequirement: '',
    description: '抓取时招标已截止',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 5,
    invalidReasonDesc: '招标已于5月截止',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '老旧改造',
    costEstimation: null,
    createTime: '2026-06-24 10:00:00',
    updateTime: '2026-07-02 09:00:00'
  },
  {
    id: 33,
    name: '某园区安防项目（已定标）',
    customerId: null,
    customerName: '滨海科技园管委会',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 210,
    projectType: 1,
    expectedCloseDate: '2026-04-20',
    projectCycle: 5,
    staffRequirement: '',
    description: '项目已完成定标，无参与机会',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 5,
    invalidReasonDesc: '项目已定标结束',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '园区安防',
    costEstimation: null,
    createTime: '2026-06-25 10:10:00',
    updateTime: '2026-07-02 10:00:00'
  },
  {
    id: 34,
    name: '国网江苏营销系统（重复抓取）',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
    projectType: 2,
    expectedCloseDate: '2026-10-15',
    projectCycle: 8,
    staffRequirement: '',
    description: '与商机#2重复的抓取记录',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 1,
    invalidReasonDesc: '与商机#2重复',
    crawlerPlatform: '中国招标投标公共服务平台',
    crawlerKeywords: '营销系统',
    costEstimation: null,
    createTime: '2026-06-26 10:20:00',
    updateTime: '2026-07-03 09:00:00'
  },
  {
    id: 35,
    name: '某美容连锁会员系统招标',
    customerId: null,
    customerName: '雅美美容连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 45,
    projectType: 2,
    expectedCloseDate: '2026-08-05',
    projectCycle: 3,
    staffRequirement: '',
    description: '美容行业非目标客户',
    nextFollowTime: null,
    auditStatus: 3,
    invalidReason: 2,
    invalidReasonDesc: '美容连锁非目标行业',
    crawlerPlatform: '中国政府采购网',
    crawlerKeywords: '会员系统',
    costEstimation: null,
    createTime: '2026-06-27 10:30:00',
    updateTime: '2026-07-03 10:00:00'
  },
  {
    id: 36,
    name: '中石化销售华南加油站智慧运营平台',
    customerId: 34,
    customerName: '中石化销售华南分公司',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 540,
    projectType: 2,
    expectedCloseDate: '2026-11-20',
    projectCycle: 10,
    staffRequirement: '开发6名、实施2名',
    description: '由到期合同续约生成的新商机',
    nextFollowTime: '2026-07-17 10:00:00',
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimation: null,
    createTime: '2026-06-19 09:00:00',
    updateTime: '2026-06-29 15:00:00'
  }
]

const opportunityRegions = ['华北', '华东', '华南', '西南', '西北', '东北', '华中']

const primaryOpportunityScenarios = Array.from({ length: 19 }, (_, index) => ({
  ...mockOpportunities[index % 12],
  id: index + 37,
  name: `${opportunityRegions[index % opportunityRegions.length]}区域数字化建设项目${String(index + 1).padStart(2, '0')}`,
  stage: (index % 7) + 1,
  source: index % 3 === 0 ? 3 : 2,
  ownerId: (index % 5) + 1,
  ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
  auditStatus: index % 3 === 0 ? 2 : null,
  invalidReason: null,
  invalidReasonDesc: '',
  budget: 180 + index * 35,
  nextFollowTime:
    index % 4 === 0 ? null : `2026-07-${String(11 + (index % 18)).padStart(2, '0')} 10:00:00`,
  createTime: `2026-0${(index % 6) + 1}-${String((index % 20) + 1).padStart(2, '0')} 09:00:00`,
  updateTime: '2026-07-10 09:00:00'
}))

const crawlerAuditScenarios = Array.from({ length: 5 }, (_, index) => ({
  ...mockOpportunities[index],
  id: index + 56,
  name: `公共资源交易平台待审核项目${index + 1}`,
  stage: 1,
  source: 1,
  ownerId: null,
  ownerName: '',
  auditStatus: 1,
  crawlerPlatform: ['全国公共资源交易平台', '中国政府采购网'][index % 2],
  crawlerKeywords: ['数字政府', '智慧园区', '数据治理'][index % 3],
  invalidReason: null,
  invalidReasonDesc: '',
  createTime: `2026-07-${String(index + 5).padStart(2, '0')} 08:30:00`,
  updateTime: '2026-07-10 09:00:00'
}))

const seaPoolScenarios = Array.from({ length: 6 }, (_, index) => ({
  ...mockOpportunities[index + 5],
  id: index + 61,
  name: `公开认领商机场景${index + 1}`,
  stage: 1,
  source: index % 2 === 0 ? 1 : 3,
  ownerId: null,
  ownerName: '',
  auditStatus: 2,
  invalidReason: null,
  invalidReasonDesc: '',
  createTime: `2026-06-${String(index + 20).padStart(2, '0')} 10:00:00`,
  updateTime: '2026-07-10 09:00:00'
}))

mockOpportunities.push(
  ...primaryOpportunityScenarios,
  ...crawlerAuditScenarios,
  ...seaPoolScenarios
)

// 中石化集团（customerId=1）集团级商机，供客户详情"关联商机"展示
mockOpportunities.push({
  id: 67,
  name: '中石化集团数字化转型总体平台建设',
  customerId: 1,
  customerName: '中石化集团有限公司',
  stage: 2,
  source: 2,
  ownerId: 1,
  ownerName: '超级管理员',
  budget: 2600,
  projectType: 1,
  expectedCloseDate: '2026-12-20',
  projectCycle: 18,
  staffRequirement: '项目总监1名、架构师2名、开发15名、实施5名',
  description: '面向集团及各分子公司的统一数字化平台，含数据中台与智慧管网基础能力',
  nextFollowTime: '2026-07-20 10:00:00',
  auditStatus: null,
  invalidReason: null,
  invalidReasonDesc: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimation: {
    labor: 1200,
    hardware: 600,
    other: 200,
    total: 2000,
    remark: '按18个月人力估算',
    status: 2
  },
  createTime: '2026-06-28 10:00:00',
  updateTime: '2026-07-10 15:00:00'
})

// 成本测算文件版本自增 ID
let nextCostFileId = 1

/**
 * 归一化成本测算数据：将旧的数值测算对象(costEstimation)转换为文件版本数组(costEstimations)。
 * 原型数据历史遗留为单个数值对象，统一转成一个初始文件版本，保证与新数据结构一致。
 */
mockOpportunities.forEach((opp) => {
  const legacy = opp.costEstimation
  if (legacy && typeof legacy === 'object') {
    opp.costEstimations = [
      {
        id: nextCostFileId++,
        version: 1,
        fileName: `${opp.name}-成本测算V1.xlsx`,
        fileSize: 260 + (opp.id % 40) * 8,
        remark: legacy.remark || '',
        uploader: opp.ownerName || '超级管理员',
        uploadTime: opp.updateTime || opp.createTime
      }
    ]
  } else {
    opp.costEstimations = []
  }
  delete opp.costEstimation
  // 补齐创建人与分配状态：历史数据统一视为「已分配」，创建人回填为负责人
  if (opp.creatorId === undefined) opp.creatorId = opp.ownerId ?? null
  if (opp.creatorName === undefined) opp.creatorName = opp.ownerName || ''
  if (opp.assignStatus === undefined) opp.assignStatus = 2
  // 补齐招投标立项分配字段：已转招投标(stage=4)的历史数据默认「待分配」，其余留空
  if (opp.biddingAssigneeId === undefined) opp.biddingAssigneeId = null
  if (opp.biddingAssigneeName === undefined) opp.biddingAssigneeName = ''
  if (opp.biddingAssignStatus === undefined) {
    opp.biddingAssignStatus = opp.stage === 4 ? '待分配' : ''
  }
})

// 立项分配演示：部分已转招投标商机预置为「已分配」，保证列表两种状态都有内容
const mockBiddingAssignRecords = []
let nextBiddingAssignRecordId = 1
mockOpportunities
  .filter((o) => o.stage === 4)
  .forEach((o, index) => {
    if (index % 3 === 0) {
      o.biddingAssigneeId = 2
      o.biddingAssigneeName = '张伟'
      o.biddingAssignStatus = '已分配'
      mockBiddingAssignRecords.push({
        id: nextBiddingAssignRecordId++,
        opportunityId: o.id,
        assigneeId: 2,
        assigneeName: '张伟',
        remark: '按行业归口分配立项',
        operator: '超级管理员',
        createTime: '2026-07-06 10:00:00'
      })
    }
  })

// 待分配演示数据：指派给超级管理员(id=1)待其二次分配，保证待分配菜单有内容
const pendingAssignScenarios = [
  {
    name: '交付反馈：某市政集团智慧水务平台商机',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    budget: 360,
    projectType: 1,
    expectedCloseDate: '2026-10-18',
    projectCycle: 8,
    description: '交付同事现场收集，待市场负责人二次分配跟进人',
    creatorId: 2,
    creatorName: '张伟'
  },
  {
    name: '交付反馈：某能源集团设备监测系统商机',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    budget: 520,
    projectType: 2,
    expectedCloseDate: '2026-11-05',
    projectCycle: 10,
    description: '客户现场交付时了解到的扩容需求，待分配',
    creatorId: 3,
    creatorName: '李娜'
  },
  {
    name: '交付反馈：某银行数据治理二期商机',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    budget: 780,
    projectType: 3,
    expectedCloseDate: '2027-01-20',
    projectCycle: 12,
    description: '一期交付过程中客户提出的二期意向，待分配',
    creatorId: 2,
    creatorName: '张伟'
  }
].map((item, index) => ({
  id: 200 + index,
  name: item.name,
  customerId: item.customerId,
  customerName: item.customerName,
  stage: 1,
  source: 2,
  ownerId: 1,
  ownerName: '超级管理员',
  creatorId: item.creatorId,
  creatorName: item.creatorName,
  assignStatus: 1,
  budget: item.budget,
  projectType: item.projectType,
  expectedCloseDate: item.expectedCloseDate,
  projectCycle: item.projectCycle,
  staffRequirement: '',
  description: item.description,
  nextFollowTime: null,
  auditStatus: null,
  invalidReason: null,
  invalidReasonDesc: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimations: [],
  createTime: '2026-07-15 09:00:00',
  updateTime: '2026-07-15 09:00:00'
}))
mockOpportunities.push(...pendingAssignScenarios)

let nextOpportunityId = 68

// 跟进记录数据
const mockFollows = [
  {
    id: 1,
    opportunityId: 1,
    followType: '面谈',
    content: '与客户技术负责人深入沟通需求，确认平台核心功能范围，客户对方案认可度高',
    stage: 3,
    nextPlan: '准备详细技术方案和报价',
    nextFollowTime: '2026-07-10 10:00:00',
    operator: '超级管理员',
    createTime: '2026-06-20 15:00:00'
  },
  {
    id: 2,
    opportunityId: 1,
    followType: '电话',
    content: '首次电话沟通，了解客户初步预算和采购时间线',
    stage: 2,
    nextPlan: '安排上门拜访',
    nextFollowTime: '2026-06-20 10:00:00',
    operator: '超级管理员',
    createTime: '2026-05-15 09:00:00'
  },
  {
    id: 3,
    opportunityId: 8,
    followType: '面谈',
    content: '与南网技术部确认监测点位与硬件选型，客户认可整体方案',
    stage: 3,
    nextPlan: '提交正式报价并推进合同评审',
    nextFollowTime: '2026-07-13 14:00:00',
    operator: '超级管理员',
    createTime: '2026-06-27 16:00:00'
  },
  {
    id: 4,
    opportunityId: 8,
    followType: '电话',
    content: '电话回访客户，确认预算已获内部批复',
    stage: 3,
    nextPlan: '安排面谈敲定细节',
    nextFollowTime: '2026-06-27 14:00:00',
    operator: '超级管理员',
    createTime: '2026-06-15 10:00:00'
  },
  {
    id: 5,
    opportunityId: 6,
    followType: '微信',
    content: '微信沟通项目管理平台的角色权限需求',
    stage: 2,
    nextPlan: '整理需求清单发客户确认',
    nextFollowTime: '2026-07-11 09:30:00',
    operator: '超级管理员',
    createTime: '2026-06-24 15:00:00'
  },
  {
    id: 6,
    opportunityId: 7,
    followType: '邮件',
    content: '邮件发送数据中台一期建设方案与成本测算说明',
    stage: 2,
    nextPlan: '等待客户立项审批反馈',
    nextFollowTime: '2026-07-14 10:00:00',
    operator: '超级管理员',
    createTime: '2026-06-26 11:00:00'
  },
  {
    id: 7,
    opportunityId: 10,
    followType: '面谈',
    content: '现场确认数字化改造范围，成本测算已通过审批，具备转招投标条件',
    stage: 4,
    nextPlan: '推进招投标立项',
    nextFollowTime: null,
    operator: '超级管理员',
    createTime: '2026-06-15 15:00:00'
  }
]

let nextFollowId = 11

// ==================== 商机 Mock 函数 ====================

/** 通用列表筛选（供商机列表/公海池/无效池/审核复用） */
function filterOpportunities(params = {}) {
  const {
    name,
    customerName,
    stage,
    source,
    ownerId,
    creatorId,
    auditStatus,
    invalidReason,
    assignStatus,
    bidUnit,
    keywords,
    startTime,
    endTime
  } = params || {}
  let list = [...mockOpportunities]
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName) list = list.filter((o) => o.customerName.includes(customerName))
  if (stage) list = list.filter((o) => o.stage === Number(stage))
  if (source) list = list.filter((o) => o.source === Number(source))
  if (ownerId) list = list.filter((o) => o.ownerId === Number(ownerId))
  if (creatorId) list = list.filter((o) => o.creatorId === Number(creatorId))
  if (auditStatus) list = list.filter((o) => o.auditStatus === Number(auditStatus))
  if (invalidReason) list = list.filter((o) => o.invalidReason === Number(invalidReason))
  if (assignStatus) list = list.filter((o) => o.assignStatus === Number(assignStatus))
  if (keywords) list = list.filter((o) => (o.crawlerKeywords || '').includes(keywords))
  if (startTime) list = list.filter((o) => o.createTime >= startTime)
  if (endTime) list = list.filter((o) => o.createTime <= endTime + ' 23:59:59')
  return list
}

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 商机列表（排除无效、纯待审核爬虫商机、待分配商机） */
export function getOpportunityListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter(
    (o) => o.stage !== 8 && o.auditStatus !== 1 && o.assignStatus !== 1
  )
  return paginate(list, page, pageSize)
}

/** 商机详情 */
export function getOpportunityDetailMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  return opp
}

/** 按客户 ID 获取商机（供客户详情聚合使用） */
export function getOpportunitiesByCustomerMock(customerId) {
  return mockOpportunities.filter((o) => o.customerId === customerId)
}

/**
 * 新增商机
 * 创建人取入参（前端传当前登录用户）；指定他人为负责人时进入待分配，
 * 未指定或指定自己时直接归属创建人且已分配。
 */
export function addOpportunityMock(data) {
  // 创建人：前端传入当前登录用户，缺省兜底为超级管理员
  const creatorId = data.creatorId ?? 1
  const creatorName = data.creatorName || '超级管理员'
  // 指定的负责人；未指定则默认归属创建人本人
  const hasAssignee = data.ownerId != null && data.ownerId !== ''
  const ownerId = hasAssignee ? Number(data.ownerId) : creatorId
  const ownerName = hasAssignee ? data.ownerName || '指定负责人' : creatorName
  // 指定他人为负责人时进入待分配，否则视为已分配
  const assignStatus = hasAssignee && Number(data.ownerId) !== creatorId ? 1 : 2
  const newOpp = {
    id: nextOpportunityId++,
    name: data.name || '',
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    stage: 1,
    // 商机来源：取表单入参，缺省为手动录入(2)
    source: data.source ?? 2,
    ownerId,
    ownerName,
    creatorId,
    creatorName,
    assignStatus,
    budget: data.budget ?? 0,
    projectType: data.projectType ?? 1,
    // 项目类型（多选）与支撑型/紧密型专属字段组，透传表单入参，缺省为空
    businessTypes: Array.isArray(data.businessTypes) ? data.businessTypes : [],
    supportFields: data.supportFields ?? null,
    compactFields: data.compactFields ?? null,
    expectedCloseDate: data.expectedCloseDate || '',
    projectCycle: data.projectCycle ?? null,
    staffRequirement: data.staffRequirement || '',
    description: data.description || '',
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimations: [],
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockOpportunities.unshift(newOpp)
  // 记录新增操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: newOpp.id,
    entityName: newOpp.name,
    action: 'create',
    summary: `新增商机「${newOpp.name}」`
  })
  return newOpp
}

/** 更新商机 */
export function updateOpportunityMock(id, data) {
  const index = mockOpportunities.findIndex((o) => o.id === id)
  if (index === -1) throw new Error('商机不存在')
  if (mockOpportunities[index].stage === 4) throw new Error('商机已转招投标，无法修改')
  // 变更前快照，用于计算字段级差异
  const before = { ...mockOpportunities[index] }
  mockOpportunities[index] = {
    ...mockOpportunities[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('opportunity', id, mockOpportunities[index].name, before, data)
  return true
}

/** 删除商机 */
export function deleteOpportunityMock(id) {
  const index = mockOpportunities.findIndex((o) => o.id === id)
  if (index === -1) throw new Error('商机不存在')
  if (mockOpportunities[index].stage === 4) throw new Error('该商机已转为招投标项目，无法删除')
  const removed = mockOpportunities[index]
  mockOpportunities.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除商机「${removed.name}」`
  })
  return true
}

// ==================== 跟进记录 Mock 函数 ====================

/** 获取商机跟进记录（按时间倒序） */
export function getFollowListMock(opportunityId) {
  return mockFollows
    .filter((f) => f.opportunityId === opportunityId)
    .sort((a, b) => (a.createTime < b.createTime ? 1 : -1))
}

/** 添加跟进记录（不再调整商机阶段，仅同步下次跟进时间） */
export function addFollowMock(data) {
  const opp = mockOpportunities.find((o) => o.id === data.opportunityId)
  const newFollow = {
    id: nextFollowId++,
    opportunityId: data.opportunityId,
    followType: data.followType || '',
    content: data.content || '',
    // 记录沿用商机当前阶段，仅用于时间轴展示，不做变更
    stage: opp ? opp.stage : 1,
    nextPlan: data.nextPlan || '',
    nextFollowTime: data.nextFollowTime || null,
    operator: '超级管理员',
    createTime: new Date().toLocaleString('zh-CN')
  }
  mockFollows.unshift(newFollow)
  // 仅同步下次跟进时间，不改变商机阶段
  if (opp) {
    opp.nextFollowTime = data.nextFollowTime || opp.nextFollowTime
    opp.updateTime = new Date().toLocaleString('zh-CN')
    // 记录跟进操作日志（截断过长内容，仅留摘要）
    const brief =
      newFollow.content.length > 30 ? `${newFollow.content.slice(0, 30)}…` : newFollow.content
    recordAudit({
      entityType: 'opportunityFollow',
      entityId: opp.id,
      entityName: opp.name,
      action: 'action',
      summary: `${newFollow.followType}跟进：${brief}`
    })
  }
  return newFollow
}

// ==================== 成本测算 Mock 函数 ====================

/** 上传成本测算文件（追加一个新版本，已有文件时即为重新测算/更新） */
export function submitCostEstimationMock(id, data) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (!data?.fileName) throw new Error('请上传成本测算文件')
  if (!Array.isArray(opp.costEstimations)) opp.costEstimations = []
  // 版本号在现有最大版本基础上递增
  const nextVersion = opp.costEstimations.reduce((max, f) => Math.max(max, f.version), 0) + 1
  const file = {
    id: nextCostFileId++,
    version: nextVersion,
    fileName: data.fileName,
    fileSize: Number(data.fileSize) || 0,
    remark: data.remark || '',
    uploader: '超级管理员',
    uploadTime: new Date().toLocaleString('zh-CN')
  }
  // 最新版本置于数组首位，便于展示当前版本
  opp.costEstimations.unshift(file)
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录成本测算操作日志（首个版本为新增，后续为重新测算/更新）
  recordAudit({
    entityType: 'opportunityCost',
    entityId: id,
    entityName: opp.name,
    action: nextVersion === 1 ? 'create' : 'update',
    summary: `${nextVersion === 1 ? '发起成本测算' : '重新测算'} V${nextVersion}：${file.fileName}`
  })
  return file
}

/** 手动调整商机状态（记录调整原因，写入跟进记录留痕） */
export function adjustOpportunityStageMock(id, data) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage === 4) throw new Error('商机已转招投标，无法手动调整状态')
  if (opp.stage === 8) throw new Error('无效商机请通过无效池流程处理')
  const target = Number(data?.stage)
  // 仅允许调整到跟进类/结果类状态，禁止手动切到转招投标/无效
  if (![1, 2, 3, 5, 6, 7].includes(target)) throw new Error('目标状态不合法')
  const from = opp.stage
  opp.stage = target
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录状态调整操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'status',
    summary: `状态由「${stageLabel(from)}」调整为「${stageLabel(target)}」`
  })
  // 写入一条跟进记录，保留状态变更轨迹与调整原因
  mockFollows.unshift({
    id: nextFollowId++,
    opportunityId: id,
    followType: '状态调整',
    content: `状态由「${stageLabel(from)}」调整为「${stageLabel(target)}」。调整原因：${data?.remark || '未填写'}`,
    stage: target,
    nextPlan: '',
    nextFollowTime: null,
    operator: '超级管理员',
    createTime: new Date().toLocaleString('zh-CN')
  })
  return true
}

/**
 * 将关联商机标记为已赢单（供招投标中标后回写调用）
 * 仅对已转招投标(stage=4)的商机生效，避免误改其他状态
 */
export function markOpportunityWonMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  if (opp.stage !== 4) return false
  opp.stage = 5
  opp.updateTime = new Date().toLocaleString('zh-CN')
  return true
}

/**
 * 撤销已赢单回退到转招投标（供招投标结果由中标改为非中标时调用）
 * 仅对由中标自动置入的已赢单(stage=5)商机生效，避免误改人工调整的赢单
 */
export function revertOpportunityWonMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  if (opp.stage !== 5) return false
  opp.stage = 4
  opp.updateTime = new Date().toLocaleString('zh-CN')
  return true
}

/** 转招投标（前置：谈判中 + 成本测算已通过） */
export function convertToBiddingMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage !== 3) throw new Error('仅谈判中的商机可转招投标')
  if (!Array.isArray(opp.costEstimations) || opp.costEstimations.length === 0) {
    throw new Error('请先上传成本测算文件，才能转招投标')
  }
  opp.stage = 4
  // 转招投标后进入立项分配列表，待招投标负责人指定下属立项
  opp.biddingAssignStatus = '待分配'
  opp.biddingAssigneeId = null
  opp.biddingAssigneeName = ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录转招投标操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'action',
    summary: '转为招投标项目'
  })
  // 生成「二次分配」待办，提醒招投标负责人指定立项负责人
  addReminderMock({
    type: '二次分配',
    content: `「${opp.name}」商机已转招投标，待指定立项负责人`,
    project: opp.name,
    deadline: opp.expectedCloseDate || new Date().toLocaleString('zh-CN'),
    assigner: '系统提醒',
    assigneeId: opp.ownerId,
    assigneeName: opp.ownerName || '',
    priority: 'high',
    path: '/bidding/assign-owner'
  })
  return true
}

// ==================== 招投标立项分配 ====================

/** 招投标立项分配列表：已转招投标(stage=4)、待/已指定立项负责人的商机（已立项移出） */
export function getBiddingAssignListMock(params = {}) {
  const { name, customerName, biddingAssignStatus } = params || {}
  let list = mockOpportunities.filter(
    (o) =>
      o.stage === 4 && (o.biddingAssignStatus === '待分配' || o.biddingAssignStatus === '已分配')
  )
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName) list = list.filter((o) => (o.customerName || '').includes(customerName))
  if (biddingAssignStatus) {
    list = list.filter((o) => o.biddingAssignStatus === biddingAssignStatus)
  }
  return list
}

/** 指定/改派立项负责人（记录历史，生成下属立项待办） */
export function assignBiddingOwnerMock(data) {
  const opp = mockOpportunities.find((o) => o.id === data.opportunityId)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage !== 4) throw new Error('仅已转招投标的商机可指定立项负责人')
  opp.biddingAssigneeId = data.assigneeId
  opp.biddingAssigneeName = data.assigneeName || ''
  opp.biddingAssignStatus = '已分配'
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 关闭该商机「待指定立项负责人」待办，避免完成分配后仍残留
  resolveRemindersMock(
    (r) => r.type === '二次分配' && r.project === opp.name && r.content.includes('待指定立项')
  )
  // 改派场景：关闭原立项负责人「请创建招投标项目」旧待办，避免其仍可代建
  resolveRemindersMock(
    (r) => r.type === '二次分配' && r.project === opp.name && r.content.includes('请创建招投标项目')
  )
  mockBiddingAssignRecords.unshift({
    id: nextBiddingAssignRecordId++,
    opportunityId: data.opportunityId,
    assigneeId: data.assigneeId,
    assigneeName: data.assigneeName || '',
    remark: data.remark || '',
    operator: '超级管理员',
    createTime: new Date().toLocaleString('zh-CN')
  })
  // 生成待办给被指派的立项负责人，跳转招投标列表并携带商机 ID 预填新建表单
  addReminderMock({
    type: '二次分配',
    content: `你已被指派为「${opp.name}」的立项负责人，请创建招投标项目并推进`,
    project: opp.name,
    deadline: opp.expectedCloseDate || new Date().toLocaleString('zh-CN'),
    assigner: '超级管理员',
    assigneeId: data.assigneeId,
    assigneeName: data.assigneeName || '',
    priority: 'high',
    path: `/bidding/list?opportunityId=${opp.id}`
  })
  return true
}

/** 招投标立项分配历史 */
export function getBiddingAssignHistoryMock(opportunityId) {
  return mockBiddingAssignRecords
    .filter((r) => r.opportunityId === opportunityId)
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
}

/** 供招投标建项后回写：标记商机已立项，关闭下属立项待办 */
export function markBiddingCreatedMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  opp.biddingAssignStatus = '已立项'
  opp.updateTime = new Date().toLocaleString('zh-CN')
  resolveRemindersMock(
    (r) => r.type === '二次分配' && r.project === opp.name && r.content.includes('请创建招投标项目')
  )
  return true
}

// ==================== 爬虫审核 / 公海 / 无效池 共享函数 ====================

/** 爬虫待审核商机列表 */
export function getCrawlerAuditListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter((o) => o.source === 1 && o.auditStatus === 1)
  return paginate(list, page, pageSize)
}

/** 标记有效（转入公海池） */
export function markValidMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.auditStatus = 2
  opp.stage = 1
  opp.ownerId = null
  opp.ownerName = ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录审核通过操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'action',
    summary: '审核标记为有效，转入公海池'
  })
  return true
}

/** 标记无效（转入无效池） */
export function markInvalidMock(id, data) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.auditStatus = 3
  opp.stage = 8
  opp.invalidReason = data?.invalidReason ?? null
  opp.invalidReasonDesc = data?.invalidReasonDesc || ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录审核无效操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'action',
    summary: `审核标记为无效，转入无效池${opp.invalidReasonDesc ? `（${opp.invalidReasonDesc}）` : ''}`
  })
  return true
}

/** 批量审核 */
export function batchAuditMock(ids = [], action, data) {
  ids.forEach((id) => {
    if (action === 'valid') markValidMock(id)
    else markInvalidMock(id, data)
  })
  return { count: ids.length }
}

/** 无效商机池列表 */
export function getInvalidListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter((o) => o.auditStatus === 3)
  return paginate(list, page, pageSize)
}

/** 重新标记有效（无效池 → 公海池） */
export function remarkValidMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.auditStatus = 2
  opp.stage = 1
  opp.invalidReason = null
  opp.invalidReasonDesc = ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  return true
}

/** 公海池列表（有效且无负责人） */
export function getSeaPoolListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter(
    (o) => o.auditStatus === 2 && !o.ownerId && o.stage === 1
  )
  return paginate(list, page, pageSize)
}

/** 认领公海商机 */
export function claimOpportunityMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.ownerId) throw new Error('该商机已被他人认领')
  opp.ownerId = 1
  opp.ownerName = '超级管理员'
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录公海认领操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'action',
    summary: '认领商机'
  })
  return true
}

// ==================== 商机分配规则配置 ====================
// ruleType：1轮流分配 2按地域 3按负载均衡 4按客户归属
// 每种规则各自独立的人员配置，互不覆盖
const mockAssignConfig = {
  enabled: true,
  ruleType: 2,
  // 轮流分配：有序参与人员
  rotationParticipants: [3, 4, 5],
  // 按地域：地域→人员映射
  regionAssignments: [
    { regionPath: ['江苏省'], userIds: [3, 4] },
    { regionPath: ['广东省', '广州市'], userIds: [5] },
    { regionPath: ['北京市'], userIds: [6, 7] }
  ],
  // 负载均衡：参与人员
  loadBalanceParticipants: [3, 4, 5, 6],
  // 客户归属：无归属时的兜底人员
  ownershipFallback: [3],
  remark: '默认按地域分配'
}

// 认领冲突记录（多条独立商机跟进后发现是同一个商机，需合并并指定唯一对接人）
// opportunityIds：冲突涉及的全部重复商机 ID；primaryOpportunityId：裁决后保留的主商机
const mockAssignConflicts = [
  {
    id: 1,
    opportunityIds: [1, 2],
    primaryOpportunityId: 1,
    conflictTime: '2026-06-30 10:20:00',
    status: 1 // 1待处理 2已裁决
  }
]
// 冲突记录自增 ID
let assignConflictSeq = 100

/** 获取分配规则配置 */
export function getAssignConfigMock() {
  return { ...mockAssignConfig }
}

/** 保存分配规则配置 */
export function saveAssignConfigMock(data) {
  mockAssignConfig.enabled = data.enabled ?? mockAssignConfig.enabled
  mockAssignConfig.ruleType = data.ruleType ?? mockAssignConfig.ruleType
  mockAssignConfig.rotationParticipants =
    data.rotationParticipants ?? mockAssignConfig.rotationParticipants
  mockAssignConfig.regionAssignments = data.regionAssignments ?? mockAssignConfig.regionAssignments
  mockAssignConfig.loadBalanceParticipants =
    data.loadBalanceParticipants ?? mockAssignConfig.loadBalanceParticipants
  mockAssignConfig.ownershipFallback = data.ownershipFallback ?? mockAssignConfig.ownershipFallback
  mockAssignConfig.remark = data.remark ?? mockAssignConfig.remark
  return true
}

/** 手动分配商机负责人 */
export function manualAssignMock(id, ownerId, ownerName) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.ownerId = ownerId
  opp.ownerName = ownerName || '指定负责人'
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录分配操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'assign',
    summary: `分配负责人为「${opp.ownerName}」`
  })
  return true
}

/**
 * 待分配商机列表：仅返回指派给当前登录人且分配状态为待分配的商机
 * 未传 currentUserId 时退化为演示默认用户(id=1)
 */
export function getPendingAssignListMock(params = {}) {
  const { page = 1, pageSize = 20, currentUserId } = params || {}
  const userId = Number(currentUserId) || 1
  const list = filterOpportunities(params).filter(
    (o) => o.assignStatus === 1 && o.ownerId === userId
  )
  return paginate(list, page, pageSize)
}

/**
 * 批量分配商机负责人（二次分配），兼容单条
 * 将选中的待分配商机负责人置为被指派人，分配状态改为已分配
 */
export function batchAssignMock(ids = [], ownerId, ownerName) {
  if (!Array.isArray(ids) || ids.length === 0) throw new Error('请先选择要分配的商机')
  if (ownerId == null || ownerId === '') throw new Error('请选择负责人')
  let count = 0
  ids.forEach((id) => {
    const opp = mockOpportunities.find((o) => o.id === Number(id))
    // 仅处理仍处于待分配状态的商机，避免重复分配
    if (opp && opp.assignStatus === 1) {
      opp.ownerId = Number(ownerId)
      opp.ownerName = ownerName || '指定负责人'
      opp.assignStatus = 2
      opp.updateTime = new Date().toLocaleString('zh-CN')
      // 记录二次分配操作日志
      recordAudit({
        entityType: 'opportunity',
        entityId: opp.id,
        entityName: opp.name,
        action: 'assign',
        summary: `二次分配负责人为「${opp.ownerName}」`
      })
      count++
    }
  })
  return { count }
}

/**
 * 把一条冲突记录实时补全为前端展示结构
 * 商机明细、负责人、认领人串都从当前商机主表实时取，避免与商机变更脱节
 */
function enrichConflict(conflict) {
  const opportunities = (conflict.opportunityIds || []).map((oid) => {
    const opp = mockOpportunities.find((o) => o.id === oid)
    return {
      opportunityId: oid,
      opportunityName: opp ? opp.name : `商机#${oid}（已删除）`,
      ownerId: opp ? opp.ownerId : null,
      ownerName: opp ? opp.ownerName : '',
      isPrimary: oid === conflict.primaryOpportunityId
    }
  })
  const primary = opportunities.find((o) => o.isPrimary)
  // 认领人：各重复商机负责人去重后拼接
  const claimants = [...new Set(opportunities.map((o) => o.ownerName).filter(Boolean))].join('、')
  return {
    id: conflict.id,
    primaryOpportunityId: conflict.primaryOpportunityId,
    primaryOpportunityName: primary ? primary.opportunityName : '',
    opportunities,
    claimants,
    conflictTime: conflict.conflictTime,
    status: conflict.status
  }
}

/** 获取认领冲突列表（仅待处理，实时补全商机明细） */
export function getAssignConflictListMock() {
  return mockAssignConflicts.filter((c) => c.status === 1).map(enrichConflict)
}

/**
 * 手动添加认领冲突（选择多条疑似重复商机 + 指定主商机）
 * 校验：至少 2 条商机、商机均存在且未失效、未被其他待处理冲突占用、主商机必须属于所选集合
 */
export function addAssignConflictMock(opportunityIds, primaryOpportunityId) {
  if (!Array.isArray(opportunityIds) || opportunityIds.length < 2) {
    throw new Error('冲突商机至少需要 2 条')
  }
  const ids = [...new Set(opportunityIds.map(Number))]
  if (ids.length < 2) throw new Error('冲突商机至少需要 2 条')
  const missing = ids.filter((oid) => !mockOpportunities.some((o) => o.id === oid))
  if (missing.length > 0) throw new Error('部分商机不存在')
  // 排除已失效（含已被其他冲突判定为重复）的商机，避免其重新进入冲突流程
  const invalidPicked = ids.filter((oid) => {
    const opp = mockOpportunities.find((o) => o.id === oid)
    return opp && opp.auditStatus === 3
  })
  if (invalidPicked.length > 0) throw new Error('所选商机中包含已失效商机，无法加入冲突')
  // 排他性校验：同一商机不可同时归属多个待处理冲突组
  const occupiedIds = new Set(
    mockAssignConflicts.filter((c) => c.status === 1).flatMap((c) => c.opportunityIds)
  )
  const conflicted = ids.filter((oid) => occupiedIds.has(oid))
  if (conflicted.length > 0) throw new Error('所选商机已存在待处理冲突，请先处理原冲突')
  const primaryId = Number(primaryOpportunityId)
  if (!ids.includes(primaryId)) throw new Error('主商机必须在所选冲突商机中')
  mockAssignConflicts.unshift({
    id: ++assignConflictSeq,
    opportunityIds: ids,
    primaryOpportunityId: primaryId,
    conflictTime: new Date().toLocaleString('zh-CN'),
    status: 1
  })
  return true
}

/**
 * 裁决认领冲突（合并重复商机并指定唯一对接人）
 * 1. 把其余重复商机的跟进记录全部改挂到主商机名下
 * 2. 其余重复商机标记为无效（原因=重复商机），转入无效池
 * 3. 主商机负责人置为指定的唯一对接人，分配状态改为已分配
 */
export function resolveConflictMock(id, ownerId, ownerName) {
  const conflict = mockAssignConflicts.find((c) => c.id === id)
  if (!conflict) throw new Error('冲突记录不存在')
  if (ownerId == null || ownerId === '') throw new Error('请选择唯一对接人')
  if (conflict.status !== 1) throw new Error('该冲突已裁决，请勿重复处理')
  const primaryId = conflict.primaryOpportunityId
  const primary = mockOpportunities.find((o) => o.id === primaryId)
  if (!primary) throw new Error('主商机不存在')
  // 主商机若已被其他冲突判定为重复而失效，禁止再作主商机裁决，避免矛盾数据状态
  if (primary.auditStatus === 3) {
    throw new Error('主商机已在其他冲突中被处理，无法裁决')
  }

  // 其余重复商机：跟进记录汇集到主商机 + 标记无效（重复商机）
  const duplicateIds = conflict.opportunityIds.filter((oid) => oid !== primaryId)
  duplicateIds.forEach((dupId) => {
    const dup = mockOpportunities.find((o) => o.id === dupId)
    if (!dup) return
    // 跟进记录改挂主商机，保留原始跟进痕迹
    mockFollows.forEach((f) => {
      if (f.opportunityId === dupId) f.opportunityId = primaryId
    })
    // 标记重复商机无效，转入无效池
    dup.auditStatus = 3
    dup.stage = 8
    dup.invalidReason = 1 // 1=重复商机
    dup.invalidReasonDesc = `与主商机「${primary.name}」重复，冲突裁决合并`
    dup.updateTime = new Date().toLocaleString('zh-CN')
    recordAudit({
      entityType: 'opportunity',
      entityId: dupId,
      entityName: dup.name,
      action: 'action',
      summary: `认领冲突裁决：判定为重复商机，跟进记录已合并至「${primary.name}」，转入无效池`
    })
  })

  // 主商机指定唯一对接人
  primary.ownerId = Number(ownerId)
  primary.ownerName = ownerName || '指定对接人'
  primary.assignStatus = 2
  primary.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'opportunity',
    entityId: primaryId,
    entityName: primary.name,
    action: 'assign',
    summary: `认领冲突裁决：合并 ${duplicateIds.length} 条重复商机，指定唯一对接人为「${primary.ownerName}」`
  })

  conflict.status = 2
  return true
}
