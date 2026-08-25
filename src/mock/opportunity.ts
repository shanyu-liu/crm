// @ts-nocheck
/**
 * 商机管理 Mock 数据（商机主表 + 跟进记录 + 成本测算）
 * - 商机：id/name/customerId/customerName/contactName/contactPhone/contactAddress
 *   /businessRegion/industryLine/relatedTenderUrl/stage/source/leadLevel/leadObtainDate
 *   /ownerId/ownerName/deptId/deptName/budget/nextFollowTime/auditStatus/invalidReason
 *   /invalidReasonDesc/crawlerPlatform/crawlerKeywords/costEstimation/createTime
 * - 跟进记录：id/opportunityId/followType/content/stage/nextPlan/nextFollowTime/operator/createTime
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { addReminderMock, resolveRemindersMock } from './reminder'
import { stampBizCode, nextBizCode } from './bizCode'
import { recordAudit, recordUpdate } from './auditLog'
import { getUserNameByIdMock } from './organization'

// stage：1待跟进 2跟进中 3谈判中 4转招投标 5已赢单 6已输单 7已终止 8无效
// source（商机来源）：1客户转介绍 3线下展会 4其他（2招投标平台已废弃；5线索转化为系统生成）
// leadLevel（线索等级）：A高价值 / B中价值 / C低价值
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
// 无效原因值→文案，供置无效时状态调整留痕拼接（与 api/opportunity.ts 的 INVALID_REASON_OPTIONS 对齐）
const INVALID_REASON_LABELS = {
  1: '重复商机',
  2: '非目标行业',
  3: '预算不符',
  4: '信息不全',
  5: '已结束'
}
const mockOpportunities = [
  {
    id: 1,
    name: '中石化华东分公司-支撑型项目-管网巡检运维人员派驻',
    customerId: 2,
    customerName: '中石化华东分公司',
    stage: 3,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 850,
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
    name: '国家电网江苏电力公司-紧密型项目-营销系统升级开发',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 2,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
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
    name: '苏州工业园区科技有限公司-支撑型项目-智慧园区平台运维驻场',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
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
    name: '华能集团山东发电公司-紧密型项目-火电厂智能运维系统建设',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 480,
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
    name: '大唐新能源甘肃分公司-紧密型项目-风光储一体化管控系统',
    customerId: 12,
    customerName: '大唐新能源甘肃分公司',
    stage: 1,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 720,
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
    name: '北京中科软件技术股份有限公司-支撑型项目-项目管理平台开发人力外包',
    customerId: 13,
    customerName: '北京中科软件技术股份有限公司',
    stage: 2,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 260,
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
    name: '工商银行江苏省分行-紧密型项目-数据中台一期建设',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 980,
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
    name: '南方电网广东电网公司-紧密型项目-输电线路在线监测',
    customerId: 10,
    customerName: '南方电网广东电网公司',
    stage: 3,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1350,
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
    name: '中建三局集团有限公司-紧密型项目-智慧工地平台二期',
    customerId: 25,
    customerName: '中建三局集团有限公司',
    stage: 3,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 560,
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
    name: '中石化胜利油田分公司-紧密型项目-油田生产数字化改造',
    customerId: 6,
    customerName: '中石化胜利油田分公司',
    stage: 4,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1680,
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
    name: '徐工集团工程机械股份有限公司-紧密型项目-设备远程运维平台',
    customerId: 35,
    customerName: '徐工集团工程机械股份有限公司',
    stage: 4,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 920,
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
    // 立项演示：已由超级管理员创建招投标项目(种子 #21)，处于「已立项」态并关联项目，供待立项页展示已立项行+跳转
    biddingAssigneeId: 1,
    biddingAssigneeName: '超级管理员',
    biddingAssignStatus: '已立项',
    biddingId: 21,
    biddingName: '中广核核电站辐射监测数据平台',
    createTime: '2026-04-15 10:00:00',
    updateTime: '2026-06-16 11:00:00'
  },
  {
    id: 12,
    name: '国家电网浙江电力公司-紧密型项目-配电自动化系统改造',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    stage: 5,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 1120,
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
    name: '成都天府云计算有限公司-紧密型项目-云计算资源采购',
    customerId: 14,
    customerName: '成都天府云计算有限公司',
    stage: 5,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 340,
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
    name: '平安科技深圳研发中心-支撑型项目-风控平台优化技术外包',
    customerId: 20,
    customerName: '平安科技深圳研发中心',
    stage: 6,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 430,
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
    name: '招商局港口集团深圳分公司-紧密型项目-港口调度系统建设',
    customerId: 18,
    customerName: '招商局港口集团深圳分公司',
    stage: 6,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 380,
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
    name: '深圳前海数科信息服务有限公司-支撑型项目-数据服务合作驻场',
    customerId: 15,
    customerName: '深圳前海数科信息服务有限公司',
    stage: 7,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 150,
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
    name: '兰州石化催化剂厂-紧密型项目-生产信息化系统建设',
    customerId: 29,
    customerName: '兰州石化催化剂厂',
    stage: 7,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 200,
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
    name: '青岛特锐德电气股份有限公司-紧密型项目-充电桩运营平台建设',
    customerId: 31,
    customerName: '青岛特锐德电气股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 400,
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
    name: '潍柴动力股份有限公司-紧密型项目-能耗监测系统采购',
    customerId: 23,
    customerName: '潍柴动力股份有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 280,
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
    name: '合肥智慧交通科技有限公司-紧密型项目-交通信号优化系统',
    customerId: 30,
    customerName: '合肥智慧交通科技有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 180,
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
    name: '宁波海天精工机械有限公司-紧密型项目-设备联网改造',
    customerId: 24,
    customerName: '宁波海天精工机械有限公司',
    stage: 1,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 220,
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
    name: '中海油天津化工研究院-支撑型项目-科研信息化技术支持',
    customerId: 8,
    customerName: '中海油天津化工研究院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 320,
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
    name: '广铁集团物流信息中心-紧密型项目-货运信息化平台建设',
    customerId: 17,
    customerName: '广铁集团物流信息中心',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 460,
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
    name: '杭州联合农商银行-紧密型项目-核心业务系统升级',
    customerId: 21,
    customerName: '杭州联合农商银行',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 1500,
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
    name: '苏州建工市政设计院-紧密型项目-设计协同平台建设',
    customerId: 27,
    customerName: '苏州建工市政设计院',
    stage: 1,
    source: 1,
    ownerId: null,
    ownerName: '',
    budget: 130,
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
    name: '苏州工业园区科技有限公司-支撑型项目-智慧园区平台运维驻场（重复）',
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 300,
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
    name: '味多多餐饮连锁-支撑型项目-点餐系统开发运维外包',
    customerId: null,
    customerName: '味多多餐饮连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 60,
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
    name: '临江镇政府-紧密型项目-乡镇视频监控采购',
    customerId: null,
    customerName: '临江镇政府',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 15,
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
    name: '育才中学-紧密型项目-校园网络升级改造',
    customerId: null,
    customerName: '育才中学',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 25,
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
    name: '未知招标单位-紧密型项目-系统集成需求（信息缺失）',
    customerId: null,
    customerName: '未知招标单位',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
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
    name: '信息不详-支撑型项目-平台开发需求（描述残缺）',
    customerId: null,
    customerName: '信息不详',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 0,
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
    name: '安居物业管理公司-紧密型项目-老旧小区智能化改造（已结束）',
    customerId: null,
    customerName: '安居物业管理公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 90,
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
    name: '滨海科技园管委会-紧密型项目-园区安防监控建设（已定标）',
    customerId: null,
    customerName: '滨海科技园管委会',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 210,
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
    name: '国家电网江苏电力公司-紧密型项目-营销系统升级开发（重复抓取）',
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 620,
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
    name: '雅美美容连锁-支撑型项目-会员管理系统开发外包',
    customerId: null,
    customerName: '雅美美容连锁',
    stage: 8,
    source: 1,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 45,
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
    name: '中石化销售华南分公司-紧密型项目-加油站智慧运营平台建设',
    customerId: 34,
    customerName: '中石化销售华南分公司',
    stage: 2,
    source: 3,
    ownerId: 1,
    ownerName: '超级管理员',
    budget: 540,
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
  name: '中石化集团有限公司-紧密型项目-数字化转型总体平台建设',
  customerId: 1,
  customerName: '中石化集团有限公司',
  stage: 2,
  source: 1,
  ownerId: 1,
  ownerName: '超级管理员',
  budget: 2600,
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

// 线索转化而来的商机（source=5），供商机列表按「线索转化」筛选演示，可追溯来源线索
mockOpportunities.push({
  id: 68,
  name: '北京数字政务服务中心-紧密型项目-政务服务平台建设（线索转化）',
  customerId: 4,
  customerName: '北京数字政务服务中心',
  businessRegion: '北京市',
  stage: 1,
  source: 5,
  // 追溯来源线索（对应线索 mock 中 id=4 的手工线索）
  sourceClueId: 4,
  sourceClueName: '北京数字政务服务中心',
  ownerId: 6,
  ownerName: '',
  budget: 180,
  nextFollowTime: '2026-08-12 10:00:00',
  auditStatus: null,
  invalidReason: null,
  invalidReasonDesc: '',
  crawlerPlatform: '',
  crawlerKeywords: '',
  costEstimation: null,
  createTime: '2026-08-06 09:30:00',
  updateTime: '2026-08-06 09:30:00'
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
  // 负责人姓名按 ownerId 反查补齐（覆盖只填 ownerId 留空 ownerName 的种子，如线索转化商机）
  if (opp.ownerId && !opp.ownerName) opp.ownerName = getUserNameByIdMock(opp.ownerId) || ''
  // 补齐招投标立项分配字段：已转招投标(stage=4)的历史数据默认「待分配」，其余留空
  if (opp.biddingAssigneeId === undefined) opp.biddingAssigneeId = null
  if (opp.biddingAssigneeName === undefined) opp.biddingAssigneeName = ''
  if (opp.biddingAssignStatus === undefined) {
    opp.biddingAssignStatus = opp.stage === 4 ? '待分配' : ''
  }
  // 转化出的招投标项目 ID：立项后回写，历史数据默认未关联
  if (opp.biddingId === undefined) opp.biddingId = null
  if (opp.biddingName === undefined) opp.biddingName = null
  // 补齐商机基础新增字段：联系人/区域/行业线/招标公示/线索等级/分配部门/线索获取日期
  if (opp.contactName === undefined) opp.contactName = ''
  if (opp.contactPhone === undefined) opp.contactPhone = ''
  if (opp.contactAddress === undefined) opp.contactAddress = ''
  if (opp.businessRegion === undefined) opp.businessRegion = ''
  if (opp.industryLine === undefined) opp.industryLine = ''
  if (opp.relatedTenderUrl === undefined) opp.relatedTenderUrl = ''
  // 线索等级：历史数据按 id 轮流给 A/B/C，保证列表演示有分布
  if (opp.leadLevel === undefined) opp.leadLevel = ['A', 'B', 'C'][opp.id % 3]
  if (opp.deptId === undefined) opp.deptId = null
  if (opp.deptName === undefined) opp.deptName = ''
  // 线索获取日期：历史数据缺省取创建时间的日期部分
  if (opp.leadObtainDate === undefined) {
    opp.leadObtainDate = (opp.createTime || '').slice(0, 10)
  }
  // 商机来源兜底：合法录入值 1客户转介绍/3线下展会/4其他，5线索转化为系统生成来源；
  // 已废弃的 2招投标平台、空值、越界值统一兜底为「其他(4)」
  const VALID_SOURCES = [1, 3, 4, 5]
  if (!VALID_SOURCES.includes(opp.source)) {
    opp.source = 4
  }
})

// 演示数据：为前 5 条商机补齐联系人/区域/行业线/分配部门等，保证详情页有内容展示
const oppoDemoBasics = [
  {
    contactName: '刘建国',
    contactPhone: '13805100001',
    contactAddress: '上海市浦东新区世纪大道100号',
    businessRegion: '华东',
    industryLine: '能源石化',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: 'https://www.chinabidding.com/notice/2026-hd-001'
  },
  {
    contactName: '陈晓芳',
    contactPhone: '13805100002',
    contactAddress: '江苏省南京市玄武区中山路8号',
    businessRegion: '华东',
    industryLine: '电信',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: ''
  },
  {
    contactName: '王志明',
    contactPhone: '13805100003',
    contactAddress: '江苏省苏州市工业园区星湖街',
    businessRegion: '华东',
    industryLine: '移动',
    source: 1,
    deptId: 3,
    deptName: '华东大区',
    relatedTenderUrl: 'https://ggzy.suzhou.gov.cn/notice/2026-sz-018'
  },
  {
    contactName: '赵丽华',
    contactPhone: '13805100004',
    contactAddress: '山东省济南市历下区经十路',
    businessRegion: '华北',
    industryLine: '能源石化',
    source: 3,
    deptId: 2,
    deptName: '华北大区',
    relatedTenderUrl: ''
  },
  {
    contactName: '孙国庆',
    contactPhone: '13805100005',
    contactAddress: '甘肃省兰州市城关区南昌路',
    businessRegion: '西北',
    industryLine: '联通',
    source: 4,
    deptId: 4,
    deptName: '西北大区',
    relatedTenderUrl: ''
  }
]
oppoDemoBasics.forEach((demo, i) => {
  const opp = mockOpportunities[i]
  if (opp) Object.assign(opp, demo)
})

// 立项分配演示：部分已转招投标商机预置为「已分配」，保证列表两种状态都有内容
const mockBiddingAssignRecords = []
let nextBiddingAssignRecordId = 1
// 已分配演示：分批归属两名投标负责人（超级管理员 id=1 / 张伟 id=2），
// 保证默认登录人(admin,id=1)在「招投标待立项」页开箱即有专属任务
const biddingAssigneeRotation = [
  { id: 1, name: '超级管理员' },
  { id: 2, name: '张伟' }
]
let assignedSeq = 0
mockOpportunities
  .filter((o) => o.stage === 4)
  .forEach((o, index) => {
    if (index % 3 === 0) {
      const assignee = biddingAssigneeRotation[assignedSeq % biddingAssigneeRotation.length]
      assignedSeq++
      o.biddingAssigneeId = assignee.id
      o.biddingAssigneeName = assignee.name
      o.biddingAssignStatus = '已分配'
      mockBiddingAssignRecords.push({
        id: nextBiddingAssignRecordId++,
        opportunityId: o.id,
        assigneeId: assignee.id,
        assigneeName: assignee.name,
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
    creatorId: 2,
    creatorName: '张伟'
  },
  {
    name: '交付反馈：某能源集团设备监测系统商机',
    customerId: 11,
    customerName: '华能集团山东发电公司',
    budget: 520,
    creatorId: 3,
    creatorName: '李娜'
  },
  {
    name: '交付反馈：某银行数据治理二期商机',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    budget: 780,
    creatorId: 2,
    creatorName: '张伟'
  }
].map((item, index) => ({
  id: 200 + index,
  name: item.name,
  customerId: item.customerId,
  customerName: item.customerName,
  stage: 1,
  source: 1,
  ownerId: 1,
  ownerName: '超级管理员',
  creatorId: item.creatorId,
  creatorName: item.creatorName,
  assignStatus: 1,
  budget: item.budget,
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

// ==================== 爬虫商机原始数据归档 ====================
// 为爬虫来源商机（source===1）补齐抓取归档字段：来源URL、发布时间、正文快照、附件。
// 原始招标公告与附件抓取时一并存入系统，原网站后续删除公告/附件不影响系统内查看。

/** 各来源平台对应的公告详情页基础域名，用于合成溯源 URL */
const CRAWLER_PLATFORM_DOMAINS = {
  中国招标投标公共服务平台: 'https://www.cebpubservice.com',
  中国政府采购网: 'http://www.ccgp.gov.cn',
  全国公共资源交易平台: 'https://www.ggzy.gov.cn'
}

/** 依据商机信息合成一段招标公告正文快照（原型演示用留存内容） */
function buildCrawlerRawContent(opp) {
  return [
    `${opp.name}`,
    '',
    `招标单位：${opp.customerName || '—'}`,
    `项目预算：${opp.budget ? opp.budget + ' 万元' : '详见招标文件'}`,
    '',
    '一、项目概况',
    '　　本项目面向相关领域开展公开招标，具体建设内容以招标文件为准。',
    '',
    '二、投标人资格要求',
    '　　1. 投标人须具备独立法人资格及相应经营范围；',
    '　　2. 具备同类项目实施业绩，财务状况良好；',
    '　　3. 法律法规规定的其他条件。',
    '',
    '三、获取招标文件',
    '　　请潜在投标人在公告发布之日起于采购平台在线获取招标文件。',
    '',
    '（本正文为系统抓取时留存的公告快照，原网站公告如被删除，可在此查阅存档内容。）'
  ].join('\n')
}

// 附件自增 ID，保证归档附件 ID 唯一
let nextCrawlerAttachmentId = 1

mockOpportunities.forEach((opp) => {
  if (opp.source !== 1) return
  const domain = CRAWLER_PLATFORM_DOMAINS[opp.crawlerPlatform] || 'https://www.ggzy.gov.cn'
  // 发布时间取抓取时间前一天，模拟"先发布、后抓取"
  const publishDate = (opp.createTime || '2026-07-01 09:00:00').slice(0, 10)
  opp.crawlerSourceUrl = `${domain}/bidding/notice/${opp.id}.html`
  opp.crawlerPublishTime = `${publishDate} 09:00:00`
  opp.crawlerRawContent = buildCrawlerRawContent(opp)
  opp.crawlerAttachments = [
    {
      id: nextCrawlerAttachmentId++,
      fileName: `${opp.name}-招标公告.pdf`,
      fileSize: 512,
      archiveTime: opp.createTime || publishDate + ' 09:00:00',
      sourceUrl: `${domain}/bidding/file/${opp.id}-notice.pdf`
    },
    {
      id: nextCrawlerAttachmentId++,
      fileName: `${opp.name}-招标文件.docx`,
      fileSize: 1024,
      archiveTime: opp.createTime || publishDate + ' 09:00:00',
      sourceUrl: `${domain}/bidding/file/${opp.id}-doc.docx`
    }
  ]
})

// 已作废商机(stage=8)的作废前阶段种子：id → 作废前 stage
// 无此留存时「恢复」会一律回落到「待跟进」，补齐后恢复演示可还原到真实的作废前阶段
const PRE_VOID_STAGE_SEEDS = {
  26: 2,
  27: 1,
  28: 2,
  29: 3,
  30: 1,
  31: 2,
  32: 3,
  33: 1,
  34: 4,
  35: 2
}

// 补齐作废前阶段：仅作废态(stage=8)且命中种子的写入，其余统一给 null 保持字段一致
mockOpportunities.forEach((opp) => {
  opp.preVoidStage = opp.stage === 8 ? (PRE_VOID_STAGE_SEEDS[opp.id] ?? null) : null
})

// 业务编号补齐（SJ-年月-流水-校验位），须在全部 push 之后执行
stampBizCode(mockOpportunities, 'opportunity')

// 作废原因说明里引用的重复商机改用业务编号：原文案写死「与商机#3内容重复」这类裸数字，
// 与列表不再展示数字主键的口径冲突。id → 编号在 stamp 之后回源，编号规则变更时文案自动跟随
// 作废商机 id → [被重复的商机 id, 原措辞后缀]，措辞按各条原文保留差异，不做归一
const DUP_OPP_REF_SEEDS = { 26: [3, '内容重复'], 34: [2, '重复'] }
mockOpportunities.forEach((opp) => {
  const seed = DUP_OPP_REF_SEEDS[opp.id]
  if (!seed) return
  const dup = mockOpportunities.find((o) => o.id === seed[0])
  if (dup) opp.invalidReasonDesc = `与商机 ${dup.code} ${seed[1]}`
})

/**
 * 按 id 取商机业务编号（供线索转化快照等跨模块引用，避免别处拼裸数字主键）
 * 记录不存在时返回空串，由调用方决定降级
 */
export function getOpportunityCode(id) {
  return mockOpportunities.find((o) => o.id === Number(id))?.code || ''
}

let nextOpportunityId = 69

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
    createTime: '2026-06-20 15:00:00',
    updateTime: '2026-06-20 15:00:00'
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
    createTime: '2026-05-15 09:00:00',
    updateTime: '2026-05-15 09:00:00'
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
    createTime: '2026-06-27 16:00:00',
    updateTime: '2026-06-27 16:00:00'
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
    createTime: '2026-06-15 10:00:00',
    updateTime: '2026-06-15 10:00:00'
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
    createTime: '2026-06-24 15:00:00',
    updateTime: '2026-06-24 15:00:00'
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
    createTime: '2026-06-26 11:00:00',
    updateTime: '2026-06-26 11:00:00'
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
    createTime: '2026-06-15 15:00:00',
    updateTime: '2026-06-15 15:00:00'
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
    leadLevel,
    ownerId,
    creatorId,
    auditStatus,
    invalidReason,
    assignStatus,
    bidUnit,
    businessType,
    keywords,
    startTime,
    endTime
  } = params || {}
  let list = [...mockOpportunities]
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName) list = list.filter((o) => o.customerName.includes(customerName))
  if (stage) list = list.filter((o) => o.stage === Number(stage))
  if (source) list = list.filter((o) => o.source === Number(source))
  if (leadLevel) list = list.filter((o) => o.leadLevel === leadLevel)
  // 项目类型：单值命中商机 businessTypes 多值数组即匹配
  if (businessType)
    list = list.filter(
      (o) => Array.isArray(o.businessTypes) && o.businessTypes.includes(Number(businessType))
    )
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

/** 作废商机列表（仅 stage=8 无效商机，供列表页「已作废」Tab 承载） */
export function getVoidOpportunityListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter((o) => o.stage === 8)
  return paginate(list, page, pageSize)
}

/** 恢复作废商机：stage=8 还原到作废前阶段（无留存则回待跟进 1），清空无效原因 */
export function restoreOpportunityMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage !== 8) throw new Error('该商机非作废状态，无需恢复')
  const target = opp.preVoidStage || 1
  opp.stage = target
  opp.preVoidStage = null
  opp.invalidReason = null
  opp.invalidReasonDesc = ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录恢复操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'status',
    summary: `恢复作废商机，状态还原为「${stageLabel(target)}」`
  })
  return opp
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
 * 从商机的支撑型/紧密型专属字段中合并提取地域路径
 * @param {object} opp 商机对象
 * @returns {string[][]} 去重后的省市路径数组，如 [['江苏省','南京市'],['上海市']]
 */
function extractRegions(opp) {
  const service = opp?.supportFields?.serviceLocations || []
  const project = opp?.compactFields?.projectLocations || []
  const merged = [...service, ...project].filter((p) => Array.isArray(p) && p.length > 0)
  // 按 省/市 拼接串去重
  const seen = new Set()
  const result = []
  for (const path of merged) {
    const key = path.join('/')
    if (!seen.has(key)) {
      seen.add(key)
      result.push(path)
    }
  }
  return result
}

// 按地域轮流分配的计数器：key 为命中地域串，value 为已分配次数
const regionRotationCounter = {}

/**
 * 按地域匹配分配配置，返回命中的负责人
 * 规则：配置行 regionPaths 中任一路径是商机地点的前缀即命中（省级配置命中该省任意市，市级需精确到市）；
 * 命中条目多人时按轮流计数器取一人。
 * @param {string[][]} regions 商机地点路径数组
 * @param {object} config 分配配置（含 regionAssignments）
 * @returns {{ownerId:number, ownerName:string}|null} 命中返回负责人，否则 null
 */
function matchRegionOwner(regions, config) {
  const assignments = config?.regionAssignments || []
  // 按商机地点顺序逐个匹配，取第一个命中的地点对应配置
  for (const region of regions) {
    for (const rule of assignments) {
      const rulePaths = rule.regionPaths || []
      if (rulePaths.length === 0 || !rule.userIds || rule.userIds.length === 0) continue
      // 该行配置的任一地域路径是 region 的前缀即命中
      for (const rulePath of rulePaths) {
        if (!rulePath || rulePath.length === 0) continue
        const isPrefix =
          rulePath.length <= region.length && rulePath.every((v, i) => v === region[i])
        if (isPrefix) {
          // 同地域多人时轮流分配，计数按命中的具体地域路径
          const key = rulePath.join('/')
          const idx = (regionRotationCounter[key] || 0) % rule.userIds.length
          regionRotationCounter[key] = (regionRotationCounter[key] || 0) + 1
          const ownerId = Number(rule.userIds[idx])
          return { ownerId, ownerName: getUserNameByIdMock(ownerId) || '负责人' }
        }
      }
    }
  }
  return null
}

/**
 * 新增商机时的负责人归属判定（三分支）
 * 1) 指定了负责人 → 直接归属该人，已分配
 * 2) 未指定 + 启用自动分配且规则为按地域 → 匹配商机地域：
 *    命中 → 归属命中人员，已分配；未命中/无地域 → 进入待分配（owner 置空，assignStatus=1）
 * 3) 未指定 + 未启用自动分配或规则非按地域 → 降级归属创建人，已分配
 * 注：自动分配仅在新增时跑一次，当前无重跑入口；manualAssigned 标记为防御性预留——
 * 若后续新增重跑分配路径，需在其中前置判断 manualAssigned 以免覆盖人工指派结果。
 * @returns {{ownerId:number|null, ownerName:string, assignStatus:number}}
 */
function resolveOwnerOnCreate(data, creatorId, creatorName) {
  const hasAssignee = data.ownerId != null && data.ownerId !== ''
  // 分支1：指定优先——直接归属指定负责人
  if (hasAssignee) {
    return {
      ownerId: Number(data.ownerId),
      ownerName: data.ownerName || '指定负责人',
      assignStatus: 2
    }
  }
  // 分支2：未指定 + 启用按地域自动分配——按商机地域匹配配置
  if (mockAssignConfig.enabled && mockAssignConfig.ruleType === 2) {
    const regions = extractRegions({
      supportFields: data.supportFields,
      compactFields: data.compactFields
    })
    const matched = matchRegionOwner(regions, mockAssignConfig)
    if (matched) {
      return { ownerId: matched.ownerId, ownerName: matched.ownerName, assignStatus: 2 }
    }
    // 未匹配到人员或无地域信息——进入待分配，等待管理员手动分配
    return { ownerId: null, ownerName: '', assignStatus: 1 }
  }
  // 分支3：降级——未启用自动分配或规则非按地域，归属创建人本人
  return { ownerId: creatorId, ownerName: creatorName, assignStatus: 2 }
}

/**
 * 新增商机（全员录入）
 * 负责人归属见 resolveOwnerOnCreate
 */
export function addOpportunityMock(data) {
  // 创建人：前端传入当前登录用户，缺省兜底为超级管理员
  const creatorId = data.creatorId ?? 1
  const creatorName = data.creatorName || '超级管理员'
  // 负责人归属判定（三分支，详见 resolveOwnerOnCreate）
  const { ownerId, ownerName, assignStatus } = resolveOwnerOnCreate(data, creatorId, creatorName)
  const opportunityId = nextOpportunityId++
  const createdAt = new Date().toLocaleString('zh-CN')
  const newOpp = {
    id: opportunityId,
    code: nextBizCode('opportunity', opportunityId, createdAt),
    name: data.name || '',
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    // 联系人/区域/行业线/招标公示：透传表单入参，缺省为空
    contactName: data.contactName || '',
    contactPhone: data.contactPhone || '',
    contactAddress: data.contactAddress || '',
    businessRegion: data.businessRegion || '',
    industryLine: data.industryLine || '',
    relatedTenderUrl: data.relatedTenderUrl || '',
    stage: 1,
    // 商机来源：取表单入参，缺省为其他(4)
    source: data.source ?? 4,
    // 线索等级：取表单入参，缺省为 B 级
    leadLevel: data.leadLevel || 'B',
    // 线索获取日期：取表单入参，缺省为当天
    leadObtainDate: data.leadObtainDate || new Date().toISOString().slice(0, 10),
    ownerId,
    ownerName,
    // 分配部门：透传表单入参
    deptId: data.deptId ?? null,
    deptName: data.deptName || '',
    creatorId,
    creatorName,
    assignStatus,
    budget: data.budget ?? 0,
    // 项目类型（多选）与支撑型/紧密型专属字段组，透传表单入参，缺省为空
    businessTypes: Array.isArray(data.businessTypes) ? data.businessTypes : [],
    supportFields: data.supportFields ?? null,
    compactFields: data.compactFields ?? null,
    nextFollowTime: null,
    auditStatus: null,
    invalidReason: null,
    invalidReasonDesc: '',
    // 来源线索追溯（线索转化而来时透传，普通新增为空）
    sourceClueId: data.sourceClueId ?? null,
    sourceClueName: data.sourceClueName || '',
    // 溯源实体追溯（合同到期/投标未中标线索转化时透传，供追溯原始招投标项目/合同）
    sourceRefType: data.sourceRefType ?? null,
    sourceRefId: data.sourceRefId ?? null,
    sourceRefName: data.sourceRefName || '',
    // 溯源实体编号快照：由线索转化时带入（商机不自建溯源关系，故无种子回填需求）
    sourceRefCode: data.sourceRefCode || '',
    crawlerPlatform: '',
    crawlerKeywords: '',
    costEstimations: [],
    createTime: createdAt,
    updateTime: createdAt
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
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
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
  if (opp.stage === 8) throw new Error('无效商机不可再调整状态')
  const target = Number(data?.stage)
  // 允许调整到跟进类/结果类状态，以及置为无效(8)替代删除；禁止手动切到转招投标(4)
  if (![1, 2, 3, 5, 6, 7, 8].includes(target)) throw new Error('目标状态不合法')
  // 置无效必须填写无效原因
  if (target === 8 && data?.invalidReason == null) throw new Error('请选择无效原因')
  const from = opp.stage
  // 置无效时留存作废前阶段（供恢复还原）；调整为其他状态时清空
  if (target === 8) {
    opp.preVoidStage = from
    opp.invalidReason = data.invalidReason
    opp.invalidReasonDesc = data.invalidReasonDesc || ''
  } else {
    opp.invalidReason = null
    opp.invalidReasonDesc = ''
  }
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
    content:
      target === 8
        ? `状态由「${stageLabel(from)}」调整为「无效」。无效原因：${INVALID_REASON_LABELS[data?.invalidReason] || '未填写'}${data?.invalidReasonDesc ? `（${data.invalidReasonDesc}）` : ''}`
        : `状态由「${stageLabel(from)}」调整为「${stageLabel(target)}」。调整原因：${data?.remark || '未填写'}`,
    stage: target,
    nextPlan: '',
    nextFollowTime: null,
    operator: '超级管理员',
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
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
  // 转招投标后进入立项分配列表，待商机负责人指定下属立项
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
  // 生成「二次分配」待办，提醒商机负责人指定投标负责人
  addReminderMock({
    type: '二次分配',
    content: `「${opp.name}」商机已转招投标，待指定投标负责人`,
    project: opp.name,
    deadline: new Date().toLocaleString('zh-CN'),
    assigner: '系统提醒',
    assigneeId: opp.ownerId,
    assigneeName: opp.ownerName || '',
    priority: 'high',
    path: '/bidding/assign-owner'
  })
  return true
}

// ==================== 招投标立项分配 ====================

/** 招投标立项分配列表：已转招投标(stage=4)、待/已指定投标负责人的商机（已立项移出） */
export function getBiddingAssignListMock(params = {}) {
  const { name, customerName, biddingAssignStatus } = params || {}
  // 含三态：待分配/已分配 + 已立项（已立项行保留，供商机负责人查看下属立项结果及跳转项目）
  let list = mockOpportunities.filter(
    (o) =>
      o.stage === 4 &&
      (o.biddingAssignStatus === '待分配' ||
        o.biddingAssignStatus === '已分配' ||
        o.biddingAssignStatus === '已立项')
  )
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName) list = list.filter((o) => (o.customerName || '').includes(customerName))
  if (biddingAssignStatus) {
    list = list.filter((o) => o.biddingAssignStatus === biddingAssignStatus)
  }
  return list
}

/**
 * 招投标待立项列表：已转招投标(stage=4)、归属指定投标负责人、「已分配 + 已立项」两态的商机
 * 与立项分配列表数据同源但维度不同：本函数含已立项态（立项后仍保留，供专员看本人任务全景），且强制按 assigneeId 过滤
 * 真实后端应从会话/Token 解析当前登录人 ID，不信任前端传入，防越权查看他人立项任务
 */
export function getBiddingPendingInitListMock(params = {}) {
  const { name, customerName, biddingAssignStatus, assigneeId } = params || {}
  let list = mockOpportunities.filter(
    (o) =>
      o.stage === 4 && (o.biddingAssignStatus === '已分配' || o.biddingAssignStatus === '已立项')
  )
  if (assigneeId != null) {
    list = list.filter((o) => o.biddingAssigneeId === Number(assigneeId))
  }
  if (name) list = list.filter((o) => o.name.includes(name))
  if (customerName) list = list.filter((o) => (o.customerName || '').includes(customerName))
  if (biddingAssignStatus) {
    list = list.filter((o) => o.biddingAssignStatus === biddingAssignStatus)
  }
  return list
}

/** 指定/改派投标负责人（记录历史，生成下属立项待办） */
export function assignBiddingOwnerMock(data) {
  const opp = mockOpportunities.find((o) => o.id === data.opportunityId)
  if (!opp) throw new Error('商机不存在')
  if (opp.stage !== 4) throw new Error('仅已转招投标的商机可指定投标负责人')
  opp.biddingAssigneeId = data.assigneeId
  opp.biddingAssigneeName = data.assigneeName || ''
  opp.biddingAssignStatus = '已分配'
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 关闭该商机「待指定投标负责人」待办，避免完成分配后仍残留（关键字须与 convertToBiddingMock 生成的待办文案一致）
  resolveRemindersMock(
    (r) => r.type === '二次分配' && r.project === opp.name && r.content.includes('待指定投标负责人')
  )
  // 改派场景：关闭原投标负责人「请创建招投标项目」旧待办，避免其仍可代建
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
  // 记录操作日志：立项分配动作纳入商机通用操作日志，与全系统口径一致（分配说明并入摘要）
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'assign',
    summary: `指定投标负责人：${data.assigneeName || ''}${data.remark ? `（分配说明：${data.remark}）` : ''}`
  })
  // 生成待办给被指派的投标负责人，跳转招投标列表并携带商机 ID 预填新建表单
  addReminderMock({
    type: '二次分配',
    content: `你已被指派为「${opp.name}」的投标负责人，请创建招投标项目并推进`,
    project: opp.name,
    deadline: new Date().toLocaleString('zh-CN'),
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

/** 供招投标建项后回写：标记商机已立项、关联招投标项目 ID/名称、关闭下属立项待办、记录操作日志 */
export function markBiddingCreatedMock(opportunityId, biddingId, biddingName) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  if (!opp) return false
  opp.biddingAssignStatus = '已立项'
  // 回写关联招投标项目 ID + 名称，供商机↔招投标项目双向跳转及列表「立项名称」展示
  if (biddingId != null) opp.biddingId = biddingId
  if (biddingName != null) opp.biddingName = biddingName
  opp.updateTime = new Date().toLocaleString('zh-CN')
  resolveRemindersMock(
    (r) => r.type === '二次分配' && r.project === opp.name && r.content.includes('请创建招投标项目')
  )
  // 记录操作日志：立项动作纳入商机通用操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: opp.id,
    entityName: opp.name,
    action: 'action',
    summary: `已创建招投标项目并立项${biddingId != null ? `（关联项目 #${biddingId}）` : ''}`
  })
  return true
}

/** 按商机 ID 反查所属行业线（供招投标项目从关联商机带出行业线，查不到返回空串） */
export function getOpportunityIndustryLineMock(opportunityId) {
  const opp = mockOpportunities.find((o) => o.id === opportunityId)
  return opp?.industryLine || ''
}

// ==================== 爬虫审核 / 公海 / 无效池 共享函数 ====================

/**
 * 爬虫商机审核列表
 * 保留全部爬虫来源商机（待审核/有效/无效均不消失），支持按审核状态筛选，
 * 审核状态经 filterOpportunities 的 auditStatus 参数过滤
 */
export function getCrawlerAuditListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const list = filterOpportunities(params).filter((o) => o.source === 1)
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

/** 重新标记有效（无效商机 → 公海池，在爬虫商机审核页操作） */
export function remarkValidMock(id) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.auditStatus = 2
  opp.stage = 1
  opp.ownerId = null
  opp.ownerName = ''
  opp.invalidReason = null
  opp.invalidReasonDesc = ''
  opp.updateTime = new Date().toLocaleString('zh-CN')
  // 记录重新标记有效操作日志
  recordAudit({
    entityType: 'opportunity',
    entityId: id,
    entityName: opp.name,
    action: 'action',
    summary: '重新标记为有效，转入公海池'
  })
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
// ruleType：2按地域 4按客户归属
// 每种规则各自独立的人员配置，互不覆盖
const mockAssignConfig = {
  enabled: true,
  ruleType: 2,
  // 按地域：一组地域→人员映射（每行 regionPaths 可含多个省/市，共用同一组人员）
  regionAssignments: [
    { regionPaths: [['江苏省']], userIds: [3, 4] },
    { regionPaths: [['广东省', '广州市']], userIds: [5] },
    { regionPaths: [['北京市']], userIds: [6, 7] }
  ],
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
// 业务编号补齐（RC-年月-流水-校验位）：冲突记录取 conflictTime 作年月来源，无 createTime 字段
stampBizCode(mockAssignConflicts, 'assignConflict', { timeField: 'conflictTime' })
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
  mockAssignConfig.regionAssignments = data.regionAssignments ?? mockAssignConfig.regionAssignments
  mockAssignConfig.ownershipFallback = data.ownershipFallback ?? mockAssignConfig.ownershipFallback
  mockAssignConfig.remark = data.remark ?? mockAssignConfig.remark
  return true
}

/**
 * 商机分配列表（分页）
 * 显示全量参与分配的商机（含已分配），供管理员统一调整负责人；可按 assignStatus 筛选。
 * 排除无效商机(stage===8，作废终态，分配无意义)与未过审爬虫商机(auditStatus===1)。
 * 支持按商机名称、客户名称、创建人筛选。
 */
export function getPendingAssignListMock(params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  // 透传 assignStatus 由 filterOpportunities 做可选筛选（不传则含已分配+待分配全量）
  const list = filterOpportunities(params).filter((o) => o.stage !== 8 && o.auditStatus !== 1)
  return paginate(list, page, pageSize)
}

/** 手动分配商机负责人 */
export function manualAssignMock(id, ownerId, ownerName) {
  const opp = mockOpportunities.find((o) => o.id === id)
  if (!opp) throw new Error('商机不存在')
  opp.ownerId = Number(ownerId)
  opp.ownerName = ownerName || '指定负责人'
  // 手动分配后置为已分配，商机移出待分配列表回到商机列表
  opp.assignStatus = 2
  // 打人工指派标记：此后自动分配不再覆盖其负责人
  opp.manualAssigned = true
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
 * 批量分配待分配商机负责人
 * 将多条待分配商机一次性指派给同一负责人，逐条更新并记录日志
 * @param {number[]} ids 待分配商机 ID 数组
 * @param {number} ownerId 负责人 ID
 * @param {string} ownerName 负责人姓名
 * @returns {number} 实际分配成功的商机数量
 */
export function batchAssignMock(ids, ownerId, ownerName) {
  const idList = Array.isArray(ids) ? ids : []
  let count = 0
  idList.forEach((id) => {
    const opp = mockOpportunities.find((o) => o.id === id)
    if (!opp) return
    opp.ownerId = Number(ownerId)
    opp.ownerName = ownerName || '指定负责人'
    // 批量分配后置为已分配，商机移出待分配列表回到商机列表
    opp.assignStatus = 2
    // 打人工指派标记：此后自动分配不再覆盖其负责人
    opp.manualAssigned = true
    opp.updateTime = new Date().toLocaleString('zh-CN')
    recordAudit({
      entityType: 'opportunity',
      entityId: id,
      entityName: opp.name,
      action: 'assign',
      summary: `批量分配负责人为「${opp.ownerName}」`
    })
    count += 1
  })
  return count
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
    code: conflict.code,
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
  const conflictId = ++assignConflictSeq
  const conflictTime = new Date().toLocaleString('zh-CN')
  mockAssignConflicts.unshift({
    id: conflictId,
    code: nextBizCode('assignConflict', conflictId, conflictTime),
    opportunityIds: ids,
    primaryOpportunityId: primaryId,
    conflictTime,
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
