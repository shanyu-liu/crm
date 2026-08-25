// @ts-nocheck
/**
 * 招投标管理 Mock 数据（项目主表 + 招标文件 + 标书材料 + 投标文件 + 二次分配 + 投标结果 + 竞对）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import {
  markOpportunityWonMock,
  revertOpportunityWonMock,
  markBiddingCreatedMock,
  getOpportunityIndustryLineMock
} from './opportunity'
import { addReminderMock, resolveRemindersMock } from './reminder'
import { recordAudit, recordUpdate } from './auditLog'
import { stampBizCode, nextBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { runConversion } from './conversion/engine'
import { getEnabledConversionMock } from './entityConversion'
import { addSystemClueMock, backfillClueSourceRefCodes } from './clue'
import { getBiddingLossClueRuleMock } from './biddingLossClue'

// 注册招投标项目审计字段中文名与状态枚举
registerEntityFields(
  'bidding',
  {
    name: '项目名称',
    bidUnit: '招标单位',
    budget: '项目预算(万元)',
    bidDeadline: '投标截止时间',
    openTime: '开标时间',
    status: '投标状态',
    winAmount: '中标金额(万元)',
    winRank: '中标排名',
    score: '评标得分',
    resultRemark: '结果备注',
    projectType: '项目类型',
    region: '项目所在区域',
    announceTime: '招标公告发布时间',
    marketOwner: '市场负责人',
    failReason: '废标/流标原因',
    industryLine: '行业线',
    contractId: '关联合同',
    announcementInfo: '关联招标信息',
    ownerName: '负责人'
  },
  {
    enumMaps: {}
  }
)

// status：待审核/已立项/编标中/标书审核中/标书定稿/已投标/已中标/未中标/已流标/已废标/项目作废（merged=true 表示已合并）
// createType：商机转化/独立新建
const mockBiddings = [
  {
    id: 1,
    opportunityId: null,
    customerId: 3,
    customerName: '国家电网江苏电力公司',
    name: '国网江苏电力智能巡检系统采购',
    bidUnit: '国网江苏招标有限公司',
    createType: '独立新建',
    budget: 480,
    bidDeadline: '2026-07-25 17:00:00',
    openTime: '2026-07-26 09:30:00',
    bondAmount: 20,
    agentFee: 5,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    bidRequirement: '需具备电力行业信息化项目业绩',
    scoreRule: '技术60分+商务40分',
    description: '智能巡检系统建设采购项目',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-15 10:00:00',
    updateTime: '2026-06-28 14:00:00'
  },
  {
    id: 2,
    opportunityId: 1,
    customerId: 2,
    customerName: '中石化华东分公司',
    name: '中石化华东智慧管网数字化项目',
    bidUnit: '中石化招标中心',
    createType: '商机转化',
    budget: 850,
    bidDeadline: '2026-08-10 17:00:00',
    openTime: null,
    bondAmount: 40,
    agentFee: 8,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    bidRequirement: '',
    scoreRule: '',
    description: '由商机转化立项',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-25 09:00:00',
    updateTime: '2026-06-25 09:00:00'
  },
  {
    id: 3,
    opportunityId: null,
    customerId: 4,
    customerName: '苏州工业园区科技有限公司',
    name: '苏州园区智慧安防项目',
    bidUnit: '苏州工业园区管委会',
    createType: '独立新建',
    budget: 260,
    bidDeadline: '2026-06-20 17:00:00',
    openTime: '2026-06-21 10:00:00',
    bondAmount: 10,
    agentFee: 3,
    stage: 5,
    result: 1,
    winAmount: 255,
    winRank: '1',
    score: '92.5',
    resultRemark: '技术分领先，商务响应完整，一次性中标',
    bidRequirement: '',
    scoreRule: '',
    description: '已中标项目',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-05-20 10:00:00',
    updateTime: '2026-06-21 16:00:00'
  },
  {
    id: 4,
    opportunityId: null,
    customerId: 5,
    customerName: '南京地铁集团有限公司',
    name: '南京地铁5号线综合监控系统集成',
    bidUnit: '江苏省设备成套招标有限公司',
    createType: '独立新建',
    budget: 1200,
    bidDeadline: '2026-07-15 17:00:00',
    openTime: '2026-07-16 14:00:00',
    bondAmount: 60,
    agentFee: 12,
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备轨道交通弱电集成一级资质',
    scoreRule: '技术50分+商务30分+价格20分',
    description: '已提交投标文件，待开标',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-01 09:30:00',
    updateTime: '2026-07-15 17:30:00'
  },
  {
    id: 5,
    opportunityId: 3,
    customerId: 6,
    customerName: '江苏省人民医院',
    name: '省人民医院智慧病房信息化建设',
    bidUnit: '江苏医疗设备招标中心',
    createType: '商机转化',
    budget: 620,
    bidDeadline: '2026-07-30 17:00:00',
    openTime: null,
    bondAmount: 30,
    agentFee: 6,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    bidRequirement: '需具备医疗信息化项目实施经验',
    scoreRule: '技术55分+商务45分',
    description: '标书制作中，含护理、医嘱两大子系统',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-06-20 10:00:00',
    updateTime: '2026-07-05 11:00:00'
  },
  {
    id: 6,
    opportunityId: null,
    customerId: 7,
    customerName: '无锡市自然资源和规划局',
    name: '无锡市国土空间规划一张图平台',
    bidUnit: '无锡市公共资源交易中心',
    createType: '独立新建',
    budget: 380,
    bidDeadline: '2026-06-10 17:00:00',
    openTime: '2026-06-11 09:00:00',
    bondAmount: 15,
    agentFee: 4,
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '3',
    score: '81.5',
    resultRemark: '技术方案得分低于前两名，价格无优势',
    bidRequirement: '需具备测绘甲级资质',
    scoreRule: '技术60分+商务40分',
    description: '未中标，排名第三',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-05-10 09:00:00',
    updateTime: '2026-06-11 16:30:00'
  },
  {
    id: 7,
    opportunityId: null,
    customerId: 8,
    customerName: '常州市教育局',
    name: '常州市中小学智慧校园云平台',
    bidUnit: '常州市政府采购中心',
    createType: '独立新建',
    budget: 540,
    bidDeadline: '2026-08-20 17:00:00',
    openTime: null,
    bondAmount: 25,
    agentFee: 5,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    bidRequirement: '',
    scoreRule: '',
    description: '新立项，尚在资料准备阶段',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-07-02 15:00:00',
    updateTime: '2026-07-02 15:00:00'
  },
  {
    id: 8,
    opportunityId: 5,
    customerId: 9,
    customerName: '扬州港务集团',
    name: '扬州港智慧港口调度系统',
    bidUnit: '扬州市公共资源交易中心',
    createType: '商机转化',
    budget: 760,
    bidDeadline: '2026-05-28 17:00:00',
    openTime: '2026-05-29 10:00:00',
    bondAmount: 35,
    agentFee: 7,
    stage: 5,
    result: 1,
    winAmount: 742,
    winRank: '1',
    score: '94',
    resultRemark: '综合得分第一，已进入合同签订阶段',
    bidRequirement: '需具备港口自动化项目业绩',
    scoreRule: '技术50分+商务50分',
    description: '已中标，合同签订中',
    ownerId: 1,
    ownerName: '超级管理员',
    createTime: '2026-04-25 09:00:00',
    updateTime: '2026-05-29 17:00:00'
  },
  {
    id: 9,
    opportunityId: null,
    customerId: 10,
    customerName: '国家能源集团江苏公司',
    name: '国能江苏火电厂智能燃料管控系统',
    bidUnit: '国家能源集团招标有限公司',
    createType: '独立新建',
    budget: 920,
    bidDeadline: '2026-08-28 17:00:00',
    openTime: null,
    bondAmount: 45,
    agentFee: 9,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备电厂燃料管理信息化业绩',
    scoreRule: '技术55分+商务45分',
    description: '新立项，正在梳理招标需求',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-05 09:00:00',
    updateTime: '2026-07-05 09:00:00'
  },
  {
    id: 10,
    opportunityId: 7,
    customerId: 11,
    customerName: '华能南通电厂',
    name: '华能南通电厂脱硫脱硝环保改造',
    bidUnit: '华能招标（北京）有限公司',
    createType: '商机转化',
    budget: 1350,
    bidDeadline: '2026-09-05 17:00:00',
    openTime: null,
    bondAmount: 65,
    agentFee: 13,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备环保工程总承包一级资质',
    scoreRule: '技术50分+商务30分+价格20分',
    description: '商机转化立项，环保改造类项目',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-07-06 10:30:00',
    updateTime: '2026-07-06 10:30:00'
  },
  {
    id: 11,
    opportunityId: null,
    customerId: 12,
    customerName: '江苏方天电力技术有限公司',
    name: '江苏电网调度自动化系统升级',
    bidUnit: '江苏省电力设备招标中心',
    createType: '独立新建',
    budget: 680,
    bidDeadline: '2026-08-12 17:00:00',
    openTime: null,
    bondAmount: 32,
    agentFee: 7,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备电力调度系统集成经验',
    scoreRule: '技术60分+商务40分',
    description: '标书制作中，调度自动化升级',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-28 14:00:00',
    updateTime: '2026-07-08 11:00:00'
  },
  {
    id: 12,
    opportunityId: null,
    customerId: 13,
    customerName: '大唐淮南发电厂',
    name: '大唐淮南电厂智慧安全管控平台',
    bidUnit: '大唐集团招标有限公司',
    createType: '独立新建',
    budget: 560,
    bidDeadline: '2026-07-18 17:00:00',
    openTime: '2026-07-19 09:30:00',
    bondAmount: 28,
    agentFee: 6,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备电力安全生产信息化业绩',
    scoreRule: '技术55分+商务45分',
    description: '标书制作阶段，含风险预警子系统',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-22 09:00:00',
    updateTime: '2026-07-09 15:00:00'
  },
  {
    id: 13,
    opportunityId: 9,
    customerId: 14,
    customerName: '国网安徽电力公司',
    name: '国网安徽配电网自动化改造工程',
    bidUnit: '安徽电力设备招标有限公司',
    createType: '商机转化',
    budget: 1080,
    bidDeadline: '2026-07-12 17:00:00',
    openTime: '2026-07-13 14:00:00',
    bondAmount: 55,
    agentFee: 11,
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备配电网自动化一级资质',
    scoreRule: '技术50分+商务30分+价格20分',
    description: '已提交投标文件，等待开标',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-05 09:30:00',
    updateTime: '2026-07-12 17:30:00'
  },
  {
    id: 14,
    opportunityId: null,
    customerId: 15,
    customerName: '浙江省电力设计院',
    name: '浙江海上风电场智能运维平台',
    bidUnit: '浙江省招标投标中心',
    createType: '独立新建',
    budget: 1450,
    bidDeadline: '2026-06-30 17:00:00',
    openTime: '2026-07-01 10:00:00',
    bondAmount: 70,
    agentFee: 14,
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备海上风电运维项目业绩',
    scoreRule: '技术60分+商务40分',
    description: '已投标，等待评标结果',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-25 09:00:00',
    updateTime: '2026-07-01 12:00:00'
  },
  {
    id: 15,
    opportunityId: null,
    customerId: 16,
    customerName: '国网山东电力公司',
    name: '国网山东新能源功率预测系统',
    bidUnit: '山东电力招标有限公司',
    createType: '独立新建',
    budget: 720,
    bidDeadline: '2026-06-25 17:00:00',
    openTime: '2026-06-26 09:30:00',
    bondAmount: 36,
    agentFee: 7,
    stage: 4,
    result: 1,
    winAmount: 698,
    winRank: '1',
    score: '91',
    resultRemark: '技术与商务综合第一，等待发放中标通知书',
    bidRequirement: '需具备新能源功率预测软件著作权',
    scoreRule: '技术55分+商务45分',
    description: '已开标，评标结果为第一名',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-05-18 09:00:00',
    updateTime: '2026-06-26 16:00:00'
  },
  {
    id: 16,
    opportunityId: null,
    customerId: 17,
    customerName: '中国华电集团湖北公司',
    name: '华电湖北水电站群集中监控系统',
    bidUnit: '华电招标有限公司',
    createType: '独立新建',
    budget: 890,
    bidDeadline: '2026-06-22 17:00:00',
    openTime: '2026-06-23 10:00:00',
    bondAmount: 44,
    agentFee: 9,
    stage: 4,
    result: 2,
    winAmount: null,
    winRank: '2',
    score: '86.5',
    resultRemark: '综合排名第二，与第一名相差2分',
    bidRequirement: '需具备水电站监控系统集成业绩',
    scoreRule: '技术50分+商务50分',
    description: '已开标，暂列第二名',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-15 09:00:00',
    updateTime: '2026-06-23 16:30:00'
  },
  {
    id: 17,
    opportunityId: null,
    customerId: 18,
    customerName: '国网冀北电力公司',
    name: '国网冀北张家口储能电站管理系统',
    bidUnit: '冀北电力招标中心',
    createType: '独立新建',
    budget: 640,
    bidDeadline: '2026-05-30 17:00:00',
    openTime: '2026-05-31 09:30:00',
    bondAmount: 30,
    agentFee: 6,
    stage: 5,
    result: 1,
    winAmount: 625,
    winRank: '1',
    score: '93.5',
    resultRemark: '技术分领先，已签订合同',
    bidRequirement: '需具备储能电站信息化项目业绩',
    scoreRule: '技术55分+商务45分',
    description: '已中标结束，合同已签订',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-04-28 09:00:00',
    updateTime: '2026-06-05 16:00:00'
  },
  {
    id: 18,
    opportunityId: null,
    customerId: 19,
    customerName: '广东电网有限责任公司',
    name: '广东电网智能计量终端采购项目',
    bidUnit: '广东省招标中心',
    createType: '独立新建',
    budget: 430,
    bidDeadline: '2026-05-22 17:00:00',
    openTime: '2026-05-23 09:00:00',
    bondAmount: 20,
    agentFee: 4,
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '4',
    score: '78',
    resultRemark: '价格竞争激烈，排名第四未中标',
    attribution: {
      types: ['价格偏高', '技术方案'],
      reason: '报价高于中标方约8%，且智能算法阐述不够深入。',
      suggestion: '优化成本结构，加强技术方案先进性论证。'
    },
    bidRequirement: '需具备电力计量设备供货业绩',
    scoreRule: '技术40分+商务20分+价格40分',
    description: '未中标结束，已登记归因',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-04-20 09:00:00',
    updateTime: '2026-05-23 16:30:00'
  },
  {
    id: 19,
    opportunityId: null,
    customerId: 20,
    customerName: '国网河南电力公司',
    name: '国网河南变电站智能巡视机器人采购',
    bidUnit: '河南电力招标有限公司',
    createType: '独立新建',
    budget: 510,
    bidDeadline: '2026-05-16 17:00:00',
    openTime: '2026-05-17 10:00:00',
    bondAmount: 25,
    agentFee: 5,
    stage: 5,
    result: 4,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '因有效投标不足三家，招标方宣布废标',
    bidRequirement: '需具备电力巡检机器人制造资质',
    scoreRule: '技术60分+商务40分',
    description: '废标项目，招标方将重新组织招标',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-04-12 09:00:00',
    updateTime: '2026-05-17 15:00:00'
  },
  {
    id: 20,
    opportunityId: null,
    customerId: 21,
    customerName: '国网四川电力公司',
    name: '国网四川特高压换流站运维系统',
    bidUnit: '四川电力设备招标中心',
    createType: '独立新建',
    budget: 1620,
    bidDeadline: '2026-04-30 17:00:00',
    openTime: '2026-05-01 09:30:00',
    bondAmount: 80,
    agentFee: 16,
    stage: 5,
    result: 4,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '招标文件重大修改，本轮废标后重新发标',
    bidRequirement: '需具备特高压换流站信息化业绩',
    scoreRule: '技术55分+商务45分',
    description: '废标结束，等待重新招标公告',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-04-01 09:00:00',
    updateTime: '2026-05-01 15:30:00'
  },
  {
    id: 21,
    opportunityId: 11,
    customerId: 22,
    customerName: '中广核工程有限公司',
    name: '中广核核电站辐射监测数据平台',
    bidUnit: '中广核招标有限公司',
    createType: '商机转化',
    budget: 980,
    bidDeadline: '2026-08-18 17:00:00',
    openTime: null,
    bondAmount: 48,
    agentFee: 10,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备核安全相关信息系统资质',
    scoreRule: '技术60分+商务40分',
    description: '标书制作中，含辐射数据采集子系统',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-30 10:00:00',
    updateTime: '2026-07-08 09:00:00'
  },
  {
    id: 22,
    opportunityId: null,
    customerId: 23,
    customerName: '国网天津电力公司',
    name: '国网天津综合能源服务管理平台',
    bidUnit: '天津市公共资源交易中心',
    createType: '独立新建',
    budget: 750,
    bidDeadline: '2026-08-15 17:00:00',
    openTime: null,
    bondAmount: 38,
    agentFee: 8,
    stage: 6,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备综合能源服务平台建设业绩',
    scoreRule: '技术55分+商务45分',
    description: '已合并至国网天津主项目',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-18 10:00:00',
    updateTime: '2026-07-04 14:00:00'
  },
  {
    id: 23,
    opportunityId: null,
    customerId: 23,
    customerName: '国网天津电力公司',
    name: '国网天津能源大数据中心一期',
    bidUnit: '天津市公共资源交易中心',
    createType: '独立新建',
    budget: 1180,
    bidDeadline: '2026-08-22 17:00:00',
    openTime: null,
    bondAmount: 58,
    agentFee: 12,
    stage: 6,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备能源大数据平台建设业绩',
    scoreRule: '技术60分+商务40分',
    description: '已合并至国网天津主项目',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-19 10:00:00',
    updateTime: '2026-07-04 14:10:00'
  },
  {
    id: 24,
    opportunityId: 13,
    customerId: 24,
    customerName: '国投电力控股股份有限公司',
    name: '国投雅砻江水风光互补调度系统',
    bidUnit: '国投招标有限公司',
    createType: '商机转化',
    budget: 1520,
    bidDeadline: '2026-09-10 17:00:00',
    openTime: null,
    bondAmount: 75,
    agentFee: 15,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备多能互补调度系统业绩',
    scoreRule: '技术60分+商务40分',
    description: '商机转化新立项，多能互补方向',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-07 09:00:00',
    updateTime: '2026-07-07 09:00:00'
  },
  {
    id: 25,
    opportunityId: null,
    customerId: 25,
    customerName: '国网江西电力公司',
    name: '国网江西电力营销稽查分析系统',
    bidUnit: '江西省公共资源交易中心',
    createType: '独立新建',
    budget: 390,
    bidDeadline: '2026-08-08 17:00:00',
    openTime: null,
    bondAmount: 18,
    agentFee: 4,
    stage: 2,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备电力营销信息化业绩',
    scoreRule: '技术55分+商务45分',
    description: '标书制作中，营销稽查分析方向',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-06-26 09:00:00',
    updateTime: '2026-07-07 11:00:00'
  },
  {
    id: 26,
    opportunityId: null,
    customerId: 26,
    customerName: '国网湖南电力公司',
    name: '国网湖南输电线路在线监测系统',
    bidUnit: '湖南省招标投标中心',
    createType: '独立新建',
    budget: 660,
    bidDeadline: '2026-07-10 17:00:00',
    openTime: '2026-07-11 09:30:00',
    bondAmount: 33,
    agentFee: 7,
    stage: 3,
    result: 3,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备输电线路监测系统业绩',
    scoreRule: '技术50分+商务30分+价格20分',
    description: '已投标，等待开标结果',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-06-08 09:30:00',
    updateTime: '2026-07-10 17:30:00'
  },
  {
    id: 27,
    opportunityId: null,
    customerId: 27,
    customerName: '三峡能源股份有限公司',
    name: '三峡能源陆上风电集控中心建设',
    bidUnit: '三峡集团招标有限公司',
    createType: '独立新建',
    budget: 1280,
    bidDeadline: '2026-06-18 17:00:00',
    openTime: '2026-06-19 10:00:00',
    bondAmount: 62,
    agentFee: 13,
    stage: 4,
    result: 1,
    winAmount: 1245,
    winRank: '1',
    score: '95.5',
    resultRemark: '技术商务综合第一，待发中标通知书',
    bidRequirement: '需具备风电集控中心建设业绩',
    scoreRule: '技术55分+商务45分',
    description: '已开标，排名第一',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-12 09:00:00',
    updateTime: '2026-06-19 16:00:00'
  },
  {
    id: 28,
    opportunityId: null,
    customerId: 28,
    customerName: '国家电投集团上海公司',
    name: '国电投上海分布式光伏运维平台',
    bidUnit: '国家电投招标有限公司',
    createType: '独立新建',
    budget: 470,
    bidDeadline: '2026-06-15 17:00:00',
    openTime: '2026-06-16 09:30:00',
    bondAmount: 22,
    agentFee: 5,
    stage: 5,
    result: 1,
    winAmount: 458,
    winRank: '1',
    score: '90.5',
    resultRemark: '综合第一，已进入合同签订阶段',
    bidRequirement: '需具备分布式光伏运维业绩',
    scoreRule: '技术55分+商务45分',
    description: '已中标结束，转合同处理中',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-05-08 09:00:00',
    updateTime: '2026-06-16 16:30:00'
  },
  {
    id: 29,
    opportunityId: null,
    customerId: 29,
    customerName: '国网陕西电力公司',
    name: '国网陕西电能质量监测治理项目',
    bidUnit: '陕西省公共资源交易中心',
    createType: '独立新建',
    budget: 580,
    bidDeadline: '2026-06-08 17:00:00',
    openTime: '2026-06-09 10:00:00',
    bondAmount: 28,
    agentFee: 6,
    stage: 5,
    result: 2,
    winAmount: null,
    winRank: '3',
    score: '82.5',
    resultRemark: '技术响应完整但价格无优势，排名第三',
    attribution: {
      types: ['价格偏高'],
      reason: '报价高于中标方约10%，价格竞争力不足。',
      suggestion: '联合供应商优化设备采购成本。'
    },
    bidRequirement: '需具备电能质量治理项目业绩',
    scoreRule: '技术50分+商务50分',
    description: '未中标结束，已登记归因',
    ownerId: 3,
    ownerName: '李娜',
    createTime: '2026-05-02 09:00:00',
    updateTime: '2026-06-09 16:30:00'
  },
  {
    id: 30,
    opportunityId: 15,
    customerId: 30,
    customerName: '中核集团核工业西南研究院',
    name: '中核西南院实验室能源计量系统',
    bidUnit: '中核集团招标有限公司',
    createType: '商机转化',
    budget: 340,
    bidDeadline: '2026-09-15 17:00:00',
    openTime: null,
    bondAmount: 16,
    agentFee: 3,
    stage: 1,
    result: null,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    bidRequirement: '需具备科研机构计量系统业绩',
    scoreRule: '技术60分+商务40分',
    description: '商机转化新立项，实验室计量方向',
    ownerId: 2,
    ownerName: '张伟',
    createTime: '2026-07-08 09:00:00',
    updateTime: '2026-07-08 09:00:00'
  }
]

const biddingScenarioNames = [
  '城市运行管理服务平台采购',
  '新能源场站集中监控系统建设',
  '轨道交通智能运维平台升级',
  '政务数据共享交换平台项目',
  '制造执行系统数字化改造',
  '智慧水务生产调度系统采购',
  '园区综合能源管理平台建设'
]
const biddingRegions = ['华北', '华东', '华南', '西南', '西北', '东北', '华中']

mockBiddings.push(
  ...Array.from({ length: 17 }, (_, index) => ({
    ...mockBiddings[index % 15],
    id: index + 33,
    opportunityId: index % 2 === 0 ? (index % 19) + 37 : null,
    name: `${biddingScenarioNames[index % biddingScenarioNames.length]}-${String(index + 1).padStart(2, '0')}`,
    bidUnit: `${biddingRegions[index % biddingRegions.length]}公共资源交易中心`,
    createType: index % 2 === 0 ? '商机转化' : '独立新建',
    budget: 260 + index * 40,
    stage: (index % 5) + 1,
    result: [1, 2, 3, 4][index % 4],
    bidDeadline: `2026-08-${String((index % 25) + 1).padStart(2, '0')} 17:00:00`,
    openTime: `2026-08-${String((index % 25) + 2).padStart(2, '0')} 09:30:00`,
    ownerId: (index % 5) + 1,
    ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
    createTime: `2026-0${(index % 6) + 1}-15 10:00:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 由旧双字段 stage(1-6)+result(1-4) 推导单字段 status（十一值）
// result=2(未中标) 拆为独立「未中标」态；已合并(stage=6)由 merged 布尔承载
// 旧种子均为已建项目，stage<=1 映射为「已立项」（新态「待审核」仅新建时进入）
function deriveStatus(stage, result) {
  if (stage <= 1) return '已立项'
  if (stage === 2) return '编标中'
  // stage 3/4/5：已投标及之后，看结果
  if (result === 1) return '已中标'
  if (result === 2) return '未中标'
  if (result === 4) return '已废标'
  return '已投标' // result 为 null 或 3(待定)
}

// 招标单位关键词 → 地区（演示用，供未中标线索按地域自动分配命中）
const BID_UNIT_REGION_RULES = [
  { kw: ['江苏', '苏州', '南京', '无锡', '常州'], region: '江苏省南京市' },
  { kw: ['广东', '广州', '深圳'], region: '广东省广州市' },
  { kw: ['北京'], region: '北京市' },
  { kw: ['浙江', '杭州', '宁波'], region: '浙江省杭州市' },
  { kw: ['山东', '济南', '青岛'], region: '山东省济南市' }
]

/** 从招标单位名称推导地区文本，无匹配返回空串 */
function deriveRegionFromBidUnit(bidUnit) {
  const name = String(bidUnit || '')
  for (const rule of BID_UNIT_REGION_RULES) {
    if (rule.kw.some((k) => name.includes(k))) return rule.region
  }
  return ''
}

// 一次性归一化：旧种子数据 → 新数据模型（补齐新增字段、剥离已废弃字段）
// 演示用作废项目 id 集合（在 normalize 阶段统一置「项目作废」）
// 选型约束：避开被合同 biddingId 回指、被线索 sourceRefId 溯源、以及已合并(stage=6)的项目，
// 保证每种作废前状态在默认列表中仍有剩余样本
const VOID_BIDDING_IDS = [1, 2, 7, 10, 13, 25]

mockBiddings.forEach((b) => {
  b.status = deriveStatus(b.stage, b.result)
  b.merged = b.stage === 6
  // 废标/流标/未中标原因沿用原结果说明
  b.failReason = ['已废标', '已流标', '未中标'].includes(b.status) ? b.resultRemark || '' : ''
  // 剥离已废弃的客户字段（招投标项目通过关联商机间接承载客户来源）
  delete b.customerId
  delete b.customerName
  delete b.customerCategory
  // 剥离已废弃的项目描述字段（截图无此字段，全链路移除）
  delete b.description
  // 基础信息新增字段默认值
  b.announcementId = b.announcementId ?? null
  b.projectType = b.projectType ?? '其他'
  // region 演示数据：从招标单位名称推导地区（供未中标→线索按地域自动分配命中）
  b.region = b.region ?? deriveRegionFromBidUnit(b.bidUnit)
  b.announceTime = b.announceTime ?? null
  b.marketOwner = b.marketOwner ?? ''
  b.contractId = b.contractId ?? null
  // 行业线：优先沿用自身值，否则从关联商机带出（无关联商机则留空待手动补选）
  b.industryLine =
    b.industryLine ??
    (b.opportunityId != null ? getOpportunityIndustryLineMock(b.opportunityId) : '')
  // 关联招标信息：手填文本字段，历史种子默认空
  b.announcementInfo = b.announcementInfo ?? ''
  // 作废前状态：历史种子均非作废态，默认 null
  b.preVoidStatus = b.preVoidStatus ?? null
  // 演示数据：批量置为「项目作废」，留存作废前状态供恢复演示
  // 覆盖「已立项 / 编标中 / 已投标」三种作废前状态，避开被合同、线索溯源引用的项目
  if (VOID_BIDDING_IDS.includes(b.id) && b.status !== '项目作废') {
    b.preVoidStatus = b.status
    b.status = '项目作废'
  }
  // 已进入结果态的项目补齐开标结果模块明细种子
  const isResultState = ['已中标', '未中标', '已流标', '已废标'].includes(b.status)
  b.openResult = isResultState
    ? {
        openTime: b.openTime ?? null,
        // 项目周期：以开标日为项目起点；未中标项目结束期压在近 30 天内，便于演示「结束天数」生成门槛
        projectStartTime: b.openTime ? String(b.openTime).slice(0, 10) : null,
        projectEndTime: b.openTime
          ? b.status === '未中标'
            ? '2026-08-25'
            : `2027-${String((b.id % 12) + 1).padStart(2, '0')}-15`
          : null,
        openPlace: `${b.bidUnit || '公共资源交易中心'}开标厅`,
        participants: '我方、其他投标单位若干',
        ourQuote: b.budget != null ? Math.round(b.budget * 0.95 * 100) / 100 : null,
        score: b.score ?? null,
        ourRank: b.winRank ?? null,
        candidateList:
          b.status === '已中标' ? '第一名：我方；第二名：其他单位' : '第一名：其他单位',
        winnerUnit: b.status === '已中标' ? '我方' : '其他单位',
        winAmount: b.winAmount ?? null,
        resultStatus: b.status,
        failReason: b.failReason || '',
        publishTime: b.openTime ?? null,
        publishLink: '开标结果公示.pdf',
        recorder: b.ownerName || '超级管理员',
        recordTime: b.updateTime || b.createTime || null,
        updateTime: b.updateTime || b.createTime || null,
        remark: b.resultRemark || ''
      }
    : null
  // 剥离已废弃字段
  delete b.stage
  delete b.result
  delete b.bondAmount
  delete b.agentFee
  delete b.bidRequirement
  delete b.scoreRule
})

// 业务编号补齐（ZB-年月-流水-校验位）
stampBizCode(mockBiddings, 'bidding')

// 回填未中标衍生线索(sourceType=4)的溯源编号快照：本模块编号已就绪，线索模块先于此执行故无法自取
backfillClueSourceRefCodes(4, (id) => mockBiddings.find((b) => b.id === id)?.code || '')

let nextBiddingId = 50

// 招标文件数据（docType：招标公告/招标文件/补充文件/答疑文件）
const mockDocuments = [
  {
    id: 1,
    biddingId: 1,
    docType: '招标文件',
    fileName: '国网江苏智能巡检招标文件.pdf',
    fileSize: 2048,
    description: '正式招标文件',
    ocrConfidence: 0.85,
    uploadTime: '2026-06-16 10:00:00'
  },
  {
    id: 2,
    biddingId: 1,
    docType: '招标公告',
    fileName: '国网江苏智能巡检招标公告.pdf',
    fileSize: 512,
    description: '公开招标公告',
    ocrConfidence: 0.92,
    uploadTime: '2026-06-15 14:00:00'
  },
  {
    id: 3,
    biddingId: 1,
    docType: '补充文件',
    fileName: '国网江苏智能巡检补充文件.pdf',
    fileSize: 768,
    description: '资质要求补充说明',
    ocrConfidence: 0.79,
    uploadTime: '2026-06-20 11:00:00'
  },
  {
    id: 4,
    biddingId: 1,
    docType: '答疑文件',
    fileName: '国网江苏智能巡检答疑纪要.pdf',
    fileSize: 640,
    description: '投标人问题答疑汇总',
    ocrConfidence: 0.81,
    uploadTime: '2026-06-24 16:00:00'
  },
  {
    id: 5,
    biddingId: 5,
    docType: '招标文件',
    fileName: '省人民医院智慧病房招标文件.pdf',
    fileSize: 2560,
    description: '正式招标文件',
    ocrConfidence: 0.87,
    uploadTime: '2026-06-21 10:00:00'
  },
  {
    id: 6,
    biddingId: 5,
    docType: '招标公告',
    fileName: '省人民医院智慧病房招标公告.pdf',
    fileSize: 480,
    description: '公开招标公告',
    ocrConfidence: 0.9,
    uploadTime: '2026-06-20 09:00:00'
  },
  {
    id: 7,
    biddingId: 11,
    docType: '招标文件',
    fileName: '江苏调度自动化升级招标文件.pdf',
    fileSize: 3072,
    description: '正式招标文件',
    ocrConfidence: 0.84,
    uploadTime: '2026-06-29 10:00:00'
  },
  {
    id: 8,
    biddingId: 11,
    docType: '答疑文件',
    fileName: '江苏调度自动化升级答疑.pdf',
    fileSize: 560,
    description: '技术参数澄清',
    ocrConfidence: 0.77,
    uploadTime: '2026-07-04 15:00:00'
  },
  {
    id: 9,
    biddingId: 12,
    docType: '招标文件',
    fileName: '大唐淮南安全管控招标文件.pdf',
    fileSize: 2200,
    description: '正式招标文件',
    ocrConfidence: 0.86,
    uploadTime: '2026-06-23 10:00:00'
  },
  {
    id: 10,
    biddingId: 12,
    docType: '补充文件',
    fileName: '大唐淮南安全管控补充文件.pdf',
    fileSize: 700,
    description: '评分办法调整说明',
    ocrConfidence: 0.8,
    uploadTime: '2026-06-28 14:00:00'
  },
  {
    id: 11,
    biddingId: 21,
    docType: '招标公告',
    fileName: '中广核辐射监测招标公告.pdf',
    fileSize: 520,
    description: '公开招标公告',
    ocrConfidence: 0.91,
    uploadTime: '2026-06-30 11:00:00'
  },
  {
    id: 12,
    biddingId: 21,
    docType: '招标文件',
    fileName: '中广核辐射监测招标文件.pdf',
    fileSize: 2800,
    description: '正式招标文件',
    ocrConfidence: 0.83,
    uploadTime: '2026-07-01 10:00:00'
  },
  {
    id: 13,
    biddingId: 21,
    docType: '答疑文件',
    fileName: '中广核辐射监测答疑纪要.pdf',
    fileSize: 610,
    description: '核安全资质答疑',
    ocrConfidence: 0.76,
    uploadTime: '2026-07-06 16:00:00'
  },
  {
    id: 14,
    biddingId: 25,
    docType: '招标文件',
    fileName: '江西营销稽查招标文件.pdf',
    fileSize: 1900,
    description: '正式招标文件',
    ocrConfidence: 0.88,
    uploadTime: '2026-06-27 10:00:00'
  },
  {
    id: 15,
    biddingId: 25,
    docType: '补充文件',
    fileName: '江西营销稽查补充文件.pdf',
    fileSize: 540,
    description: '数据接口要求补充',
    ocrConfidence: 0.78,
    uploadTime: '2026-06-30 14:00:00'
  },
  {
    id: 16,
    biddingId: 2,
    docType: '招标公告',
    fileName: '中石化华东智慧管网招标公告.pdf',
    fileSize: 496,
    description: '公开招标公告',
    ocrConfidence: 0.9,
    uploadTime: '2026-06-26 09:30:00'
  },
  {
    id: 17,
    biddingId: 2,
    docType: '招标文件',
    fileName: '中石化华东智慧管网招标文件.pdf',
    fileSize: 3320,
    description: '正式招标文件',
    ocrConfidence: 0.85,
    uploadTime: '2026-06-27 10:00:00'
  },
  {
    id: 18,
    biddingId: 4,
    docType: '招标文件',
    fileName: '南京地铁5号线综合监控招标文件.pdf',
    fileSize: 4200,
    description: '正式招标文件，含技术规格书',
    ocrConfidence: 0.82,
    uploadTime: '2026-06-02 10:00:00'
  },
  {
    id: 19,
    biddingId: 4,
    docType: '答疑文件',
    fileName: '南京地铁5号线综合监控答疑纪要.pdf',
    fileSize: 720,
    description: '弱电集成资质答疑',
    ocrConfidence: 0.79,
    uploadTime: '2026-06-30 15:00:00'
  },
  {
    id: 20,
    biddingId: 3,
    docType: '招标文件',
    fileName: '苏州园区智慧安防招标文件.pdf',
    fileSize: 1860,
    description: '正式招标文件',
    ocrConfidence: 0.88,
    uploadTime: '2026-05-21 10:00:00'
  },
  {
    id: 21,
    biddingId: 8,
    docType: '招标文件',
    fileName: '扬州港智慧港口调度招标文件.pdf',
    fileSize: 2680,
    description: '正式招标文件',
    ocrConfidence: 0.86,
    uploadTime: '2026-04-26 10:00:00'
  },
  {
    id: 22,
    biddingId: 8,
    docType: '补充文件',
    fileName: '扬州港智慧港口调度补充文件.pdf',
    fileSize: 640,
    description: '港口自动化业绩要求补充',
    ocrConfidence: 0.8,
    uploadTime: '2026-05-02 14:00:00'
  },
  {
    id: 23,
    biddingId: 9,
    docType: '招标公告',
    fileName: '国能江苏智能燃料管控招标公告.pdf',
    fileSize: 520,
    description: '公开招标公告',
    ocrConfidence: 0.91,
    uploadTime: '2026-07-06 09:00:00'
  },
  {
    id: 24,
    biddingId: 13,
    docType: '招标文件',
    fileName: '国网安徽配电网自动化招标文件.pdf',
    fileSize: 3080,
    description: '正式招标文件',
    ocrConfidence: 0.84,
    uploadTime: '2026-06-06 10:00:00'
  },
  {
    id: 25,
    biddingId: 15,
    docType: '招标文件',
    fileName: '国网山东新能源功率预测招标文件.pdf',
    fileSize: 2240,
    description: '正式招标文件',
    ocrConfidence: 0.87,
    uploadTime: '2026-05-19 10:00:00'
  },
  {
    id: 26,
    biddingId: 27,
    docType: '招标文件',
    fileName: '三峡能源陆上风电集控招标文件.pdf',
    fileSize: 3560,
    description: '正式招标文件',
    ocrConfidence: 0.83,
    uploadTime: '2026-05-13 10:00:00'
  },
  {
    id: 27,
    biddingId: 27,
    docType: '答疑文件',
    fileName: '三峡能源陆上风电集控答疑纪要.pdf',
    fileSize: 680,
    description: '集控中心建设业绩答疑',
    ocrConfidence: 0.77,
    uploadTime: '2026-05-30 16:00:00'
  }
]

// 为其余尚无文件的项目批量补充招标文件，确保多数项目选中后均有数据
const docCoveredIds = [...new Set(mockDocuments.map((d) => d.biddingId))]
const docTypesPool = ['招标公告', '招标文件', '补充文件', '答疑文件']
let docSeq = 28
mockBiddings
  .filter((b) => !b.merged && !docCoveredIds.includes(b.id))
  .slice(0, 30)
  .forEach((b, index) => {
    const typeCount = (index % 2) + 2 // 每个项目补 2~3 份文件
    for (let i = 0; i < typeCount; i++) {
      mockDocuments.push({
        id: docSeq,
        biddingId: b.id,
        docType: docTypesPool[i % docTypesPool.length],
        fileName: `${b.name}${docTypesPool[i % docTypesPool.length]}.pdf`,
        fileSize: 600 + ((docSeq * 137) % 3200),
        description: `${docTypesPool[i % docTypesPool.length]}（系统补充）`,
        ocrConfidence: Number((0.76 + ((docSeq * 7) % 20) / 100).toFixed(2)),
        uploadTime: `2026-07-${String((docSeq % 27) + 1).padStart(2, '0')} 10:00:00`
      })
      docSeq++
    }
  })

let nextDocumentId = docSeq

// 标书材料已迁出至独立知识库模块（src/mock/biddingMaterial.ts）

// 竞对信息数据
const mockCompetitors = [
  {
    id: 1,
    biddingId: 3,
    company: '某科技股份有限公司',
    quote: 268,
    score: 88,
    rank: 2,
    isWin: false,
    remark: '报价偏高'
  },
  {
    id: 2,
    biddingId: 6,
    company: '中测新图智能测绘有限公司',
    quote: 355,
    score: 89,
    rank: 1,
    isWin: true,
    remark: '技术分领先'
  },
  {
    id: 3,
    biddingId: 6,
    company: '江苏地信空间技术公司',
    quote: 362,
    score: 85,
    rank: 2,
    isWin: false,
    remark: '商务响应完整'
  },
  {
    id: 4,
    biddingId: 8,
    company: '招商局港口科技公司',
    quote: 758,
    score: 90,
    rank: 2,
    isWin: false,
    remark: '价格略高于我方'
  },
  {
    id: 5,
    biddingId: 8,
    company: '上海振华重工电气公司',
    quote: 771,
    score: 86,
    rank: 3,
    isWin: false,
    remark: '技术方案偏保守'
  },
  {
    id: 6,
    biddingId: 3,
    company: '江苏安防科技集团',
    quote: 259,
    score: 92,
    rank: 1,
    isWin: true,
    remark: '我方中标，综合得分第一'
  },
  {
    id: 7,
    biddingId: 15,
    company: '山东电工电气研究院',
    quote: 705,
    score: 88,
    rank: 2,
    isWin: false,
    remark: '技术分接近，商务略逊'
  },
  {
    id: 8,
    biddingId: 15,
    company: '北京华电天仁电力控制公司',
    quote: 715,
    score: 84,
    rank: 3,
    isWin: false,
    remark: '报价偏高'
  },
  {
    id: 9,
    biddingId: 16,
    company: '长江勘测规划设计研究院',
    quote: 872,
    score: 89.5,
    rank: 1,
    isWin: true,
    remark: '本地化服务优势明显'
  },
  {
    id: 10,
    biddingId: 16,
    company: '南瑞集团水利水电分公司',
    quote: 885,
    score: 87,
    rank: 3,
    isWin: false,
    remark: '技术响应完整'
  },
  {
    id: 11,
    biddingId: 18,
    company: '深圳科陆电子科技公司',
    quote: 398,
    score: 90,
    rank: 1,
    isWin: true,
    remark: '价格与技术均占优'
  },
  {
    id: 12,
    biddingId: 18,
    company: '威胜信息技术股份公司',
    quote: 405,
    score: 85,
    rank: 2,
    isWin: false,
    remark: '技术方案良好'
  },
  {
    id: 13,
    biddingId: 18,
    company: '宁波三星医疗电气公司',
    quote: 412,
    score: 82,
    rank: 3,
    isWin: false,
    remark: '交付周期偏长'
  },
  {
    id: 14,
    biddingId: 27,
    company: '金风科技软件公司',
    quote: 1258,
    score: 93,
    rank: 2,
    isWin: false,
    remark: '我方中标，其排名第二'
  },
  {
    id: 15,
    biddingId: 27,
    company: '远景能源智能技术公司',
    quote: 1272,
    score: 90,
    rank: 3,
    isWin: false,
    remark: '技术方案先进但报价高'
  },
  {
    id: 16,
    biddingId: 29,
    company: '珠海许继电气公司',
    quote: 552,
    score: 88,
    rank: 1,
    isWin: true,
    remark: '价格优势明显'
  },
  {
    id: 17,
    biddingId: 29,
    company: '思源电气电能质量公司',
    quote: 565,
    score: 86,
    rank: 2,
    isWin: false,
    remark: '技术响应完整'
  },
  {
    id: 18,
    biddingId: 28,
    company: '阳光电源智慧能源公司',
    quote: 462,
    score: 89,
    rank: 2,
    isWin: false,
    remark: '我方中标，其排名第二'
  }
]
let nextCompetitorId = 19

// ==================== 招投标项目 Mock 函数 ====================

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 招投标项目列表（排除已合并） */
export function getBiddingListMock(params = {}) {
  const {
    name,
    bidUnit,
    ownerName,
    status,
    createType,
    bidDeadlineStart,
    bidDeadlineEnd,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = mockBiddings.filter((b) => !b.merged)
  // 默认排除已作废项目（由列表页「已作废」Tab 单独承载）；显式传 status=项目作废 时才展示
  if (status !== '项目作废') list = list.filter((b) => b.status !== '项目作废')
  if (name) list = list.filter((b) => b.name.includes(name))
  if (bidUnit) list = list.filter((b) => b.bidUnit.includes(bidUnit))
  if (ownerName) list = list.filter((b) => b.ownerName.includes(ownerName))
  if (status) list = list.filter((b) => b.status === status)
  if (createType) list = list.filter((b) => b.createType === createType)
  // 投标截止时间区间过滤（按日期前缀比较，忽略时分秒）
  if (bidDeadlineStart)
    list = list.filter((b) => (b.bidDeadline || '').slice(0, 10) >= bidDeadlineStart)
  if (bidDeadlineEnd)
    list = list.filter((b) => (b.bidDeadline || '').slice(0, 10) <= bidDeadlineEnd)
  return paginate(list, page, pageSize)
}

/** 招投标项目详情 */
export function getBiddingDetailMock(id) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  return bidding
}

/** 按 ID 反查招投标项目名称（供合同等关联模块回填冗余名，查不到返回 null，不抛错） */
export function getBiddingNameByIdMock(id) {
  if (id == null) return null
  const bidding = mockBiddings.find((b) => b.id === id)
  return bidding ? bidding.name : null
}

/** 新增招投标项目 */
export function addBiddingMock(data) {
  // 携带 opportunityId 表示由商机转化立项，否则为独立新建
  const fromOpportunity = data.opportunityId != null
  const biddingId = nextBiddingId++
  const createdAt = new Date().toLocaleString('zh-CN')
  const newBidding = {
    id: biddingId,
    code: nextBizCode('bidding', biddingId, createdAt),
    opportunityId: fromOpportunity ? data.opportunityId : null,
    name: data.name || '',
    bidUnit: data.bidUnit || '',
    createType: fromOpportunity ? '商机转化' : '独立新建',
    budget: data.budget ?? null,
    bidDeadline: data.bidDeadline || '',
    openTime: data.openTime || null,
    status: '待审核',
    merged: false,
    winAmount: null,
    winRank: null,
    score: null,
    resultRemark: '',
    announcementId: data.announcementId ?? null,
    projectType: data.projectType || '其他',
    region: data.region || '',
    announceTime: data.announceTime || null,
    marketOwner: data.marketOwner || '',
    failReason: '',
    contractId: data.contractId ?? null,
    industryLine: data.industryLine || '',
    announcementInfo: data.announcementInfo || '',
    // 投标负责人优先用表单提交值，未选时兜底为超级管理员
    ownerId: data.ownerId ?? 1,
    ownerName: data.ownerName || '超级管理员',
    createTime: createdAt,
    updateTime: createdAt
  }
  mockBiddings.unshift(newBidding)
  // 由商机转化立项：回写商机为「已立项」、关联本项目 ID + 名称，关闭下属立项待办
  if (fromOpportunity) markBiddingCreatedMock(data.opportunityId, newBidding.id, newBidding.name)
  // 记录新增操作日志
  recordAudit({
    entityType: 'bidding',
    entityId: newBidding.id,
    entityName: newBidding.name,
    action: 'create',
    summary: `新增招投标项目「${newBidding.name}」`
  })
  return newBidding
}

/** 更新招投标项目（已投标后关键字段冻结） */
export function updateBiddingMock(id, data) {
  const index = mockBiddings.findIndex((b) => b.id === id)
  if (index === -1) throw new Error('招投标项目不存在')
  const current = mockBiddings[index]
  // 已投标及之后冻结关键字段
  const frozen = ['已投标', '已中标', '已废标', '已流标'].includes(current.status)
  const patch = { ...data }
  if (frozen) {
    // 已投标及之后冻结投标截止时间、开标时间
    delete patch.bidDeadline
    delete patch.openTime
  }
  // 状态切换至「项目作废」时留存作废前状态，供恢复还原（非作废状态间切换不动 preVoidStatus）
  if (patch.status === '项目作废' && current.status !== '项目作废') {
    patch.preVoidStatus = current.status
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  mockBiddings[index] = { ...current, ...patch, updateTime: new Date().toLocaleString('zh-CN') }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('bidding', id, mockBiddings[index].name, before, patch)
  return true
}

/** 恢复作废项目（项目作废 → 还原作废前状态，无留存则回待审核，清空 preVoidStatus） */
export function restoreBiddingMock(id) {
  const index = mockBiddings.findIndex((b) => b.id === id)
  if (index === -1) throw new Error('招投标项目不存在')
  const bidding = mockBiddings[index]
  if (bidding.status !== '项目作废') throw new Error('该项目非作废状态，无需恢复')
  const target = bidding.preVoidStatus || '待审核'
  bidding.status = target
  bidding.preVoidStatus = null
  bidding.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'bidding',
    entityId: id,
    entityName: bidding.name,
    action: 'status',
    summary: `恢复作废项目，状态还原为「${target}」`
  })
  return true
}

// ==================== 招标文件 Mock 函数 ====================

/** 招标文件列表 */
export function getDocumentListMock(biddingId) {
  return mockDocuments.filter((d) => d.biddingId === biddingId)
}

/** 上传招标文件（附带模拟 OCR 结果） */
export function uploadDocumentMock(data) {
  const newDoc = {
    id: nextDocumentId++,
    biddingId: data.biddingId,
    docType: data.docType || '招标文件',
    fileName: data.fileName || '未命名文件.pdf',
    fileSize: data.fileSize ?? 0,
    description: data.description || '',
    ocrConfidence: 0.82,
    uploadTime: new Date().toLocaleString('zh-CN')
  }
  mockDocuments.unshift(newDoc)
  // 记录招标文件上传操作日志（挂到所属招投标项目的招标文件模块）
  const docBidding = mockBiddings.find((b) => b.id === newDoc.biddingId)
  recordAudit({
    entityType: 'biddingDocument',
    entityId: newDoc.biddingId,
    entityName: docBidding?.name || '',
    action: 'action',
    summary: `上传${newDoc.docType}「${newDoc.fileName}」`
  })
  // 模拟 OCR 识别结果
  return {
    document: newDoc,
    ocrResult: {
      bidUnit: '示例招标单位',
      amount: 500,
      bidDeadline: '2026-08-01 17:00:00',
      openTime: '2026-08-02 09:00:00',
      bondAmount: 20,
      confidence: 0.82,
      lowConfidenceFields: ['amount']
    }
  }
}

// ==================== 竞对 Mock 字段注册 ====================
// 注：标书材料审计字段注册已迁至 src/mock/biddingMaterial.ts

// 注册竞对信息审计字段中文名（竞对增删按所属招投标项目聚合，entityId=biddingId）
registerEntityFields('biddingCompetitor', {
  company: '投标公司',
  quote: '报价(万元)',
  score: '得分',
  rank: '排名',
  isWin: '是否中标',
  remark: '备注'
})

// 注：标书材料的列表/上传/删除/复用 Mock 已迁至 src/mock/biddingMaterial.ts（知识库式重构）

// ==================== 投标结果 / 竞对 Mock 函数 ====================

/** 登记/编辑投标结果（编辑已结束项目时不回退阶段） */
export function registerResultMock(id, data) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  // 结果码 → 状态：1中标→已中标、2未中标→未中标、3流标→已流标、4废标→已废标
  // （与 ResultForm.statusToResultCode 及 deriveStatus 口径一致，避免结果被错误分类）
  const resultStatusMap = { 1: '已中标', 2: '未中标', 3: '已流标', 4: '已废标' }
  const newStatus = resultStatusMap[data.result] || bidding.status
  const isWin = data.result === 1
  bidding.status = newStatus
  bidding.winAmount = isWin ? (data.winAmount ?? null) : null
  bidding.winRank = data.winRank ?? null
  bidding.score = data.score ?? null
  bidding.resultRemark = data.resultRemark || ''
  // 废标/流标时同步原因字段；改判为中标/其它态时清空原有废标原因，避免陈留
  if (newStatus === '已废标' || newStatus === '已流标') {
    bidding.failReason = data.resultRemark || bidding.failReason || ''
  } else {
    bidding.failReason = ''
  }
  const now = new Date().toLocaleString('zh-CN')
  bidding.updateTime = now
  // 写入/更新开标结果模块明细（保留已有明细的录入时间，仅更新最后更新时间）
  const prev = bidding.openResult || {}
  bidding.openResult = {
    openTime: data.openTime ?? bidding.openTime ?? null,
    projectStartTime: data.projectStartTime ?? prev.projectStartTime ?? null,
    projectEndTime: data.projectEndTime ?? prev.projectEndTime ?? null,
    openPlace: data.openPlace ?? prev.openPlace ?? '',
    participants: data.participants ?? prev.participants ?? '',
    ourQuote: data.ourQuote ?? prev.ourQuote ?? null,
    score: data.score ?? null,
    ourRank: data.winRank ?? null,
    candidateList: data.candidateList ?? prev.candidateList ?? '',
    winnerUnit: data.winnerUnit ?? prev.winnerUnit ?? (isWin ? '我方' : ''),
    winAmount: isWin ? (data.winAmount ?? null) : (data.winAmount ?? prev.winAmount ?? null),
    resultStatus: newStatus,
    failReason: bidding.failReason || '',
    publishTime: data.publishTime ?? prev.publishTime ?? null,
    publishLink: data.publishLink ?? prev.publishLink ?? '',
    recorder: data.recorder ?? prev.recorder ?? '超级管理员',
    recordTime: prev.recordTime ?? now,
    updateTime: now,
    remark: data.remark ?? prev.remark ?? ''
  }
  // 关联商机时同步赢单状态：中标→已赢单；由中标改为非中标→回退到转招投标
  if (bidding.opportunityId) {
    if (isWin) markOpportunityWonMock(bidding.opportunityId)
    else revertOpportunityWonMock(bidding.opportunityId)
  }
  // 记录投标结果登记操作日志
  const resultText = { 1: '中标', 2: '未中标', 3: '流标', 4: '废标' }[data.result] || '未知'
  recordAudit({
    entityType: 'biddingResult',
    entityId: id,
    entityName: bidding.name,
    action: 'action',
    summary: `登记投标结果为「${resultText}」`
  })
  return true
}

/** 提交未中标归因，项目结束 */
export function submitAttributionMock(id, data) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  bidding.attribution = {
    types: data.types || [],
    reason: data.reason || '',
    suggestion: data.suggestion || ''
  }
  // 归因同步到废标/流标原因字段
  bidding.failReason = data.reason || bidding.failReason || ''
  bidding.updateTime = new Date().toLocaleString('zh-CN')
  // 记录未中标归因提交操作日志
  recordAudit({
    entityType: 'biddingResult',
    entityId: id,
    entityName: bidding.name,
    action: 'action',
    summary: '提交未中标归因，项目结束'
  })
  // 项目结束（终态）→ 自动生成投标未中标跟进线索（由 lossClueGenerated 标记保证幂等，重复提交不再生成）
  generateClueFromBiddingMock(bidding)
  return true
}

/** 计算目标日期距今天数（负数=已过），日期非法返回 null（与合同到期口径一致） */
function daysUntil(dateStr) {
  if (!dateStr) return null
  const target = new Date(dateStr)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  target.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/**
 * 招投标未中标 → 生成跟进线索（走字段转换引擎）
 * 招投标只有 bidUnit 文本、无 customerId，地区靠 region 字段拆分（不跨实体关联）。
 * 生成门槛：读「未中标线索生成规则」，未启用则不生成；仅当项目结束时间进入
 *   「结束前 endDays 天窗口」（含已结束，daysUntil<=endDays）才生成，无结束时间不生成。
 * @param {Object} bidding 招投标项目记录
 */
function generateClueFromBiddingMock(bidding) {
  // 幂等去重：已生成过未中标线索的项目不再重复生成（归因可经「编辑归因」重复提交）
  if (bidding.lossClueGenerated) return
  // 生成门槛：规则未启用 → 不生成
  const rule = getBiddingLossClueRuleMock()
  if (!rule.enabled) return
  // 项目结束时间缺失或未进入「结束前 N 天」窗口 → 不生成
  const days = daysUntil(bidding.openResult?.projectEndTime)
  if (days == null || days > rule.endDays) return
  const config = getEnabledConversionMock('bidding', 'bidFail', 'clue')
  // 未配置启用规则则跳过，不阻断归因流程
  if (!config) return
  // 招投标无跨实体关联需求，ctx 传空对象
  const { result, hasEmptyRequired } = runConversion(config, bidding, {})
  // 空值策略 skip：存在必填空值则静默跳过，不生成线索也不阻断归因流程
  if (config.emptyStrategy === 'skip' && hasEmptyRequired) return
  const clue = addSystemClueMock(result, {
    source: '投标未中标',
    sourceType: 4,
    sourceTypeText: '投标未中标',
    sourceRefId: bidding.id,
    sourceRefName: bidding.name,
    sourceRefCode: bidding.code
  })
  // 置位去重标记，后续重复提交归因不再生成
  bidding.lossClueGenerated = true
  recordAudit({
    entityType: 'biddingResult',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    summary: `投标未中标生成跟进线索「${clue.customerName}」`
  })
}

/** 竞对列表 */
export function getCompetitorListMock(biddingId) {
  return mockCompetitors.filter((c) => c.biddingId === biddingId)
}

/** 添加竞对信息 */
export function addCompetitorMock(data) {
  const newCompetitor = {
    id: nextCompetitorId++,
    biddingId: data.biddingId,
    company: data.company || '',
    quote: data.quote ?? null,
    score: data.score ?? null,
    rank: data.rank ?? null,
    isWin: !!data.isWin,
    remark: data.remark || ''
  }
  mockCompetitors.push(newCompetitor)
  // 记录竞争对手新增操作日志（独立竞对模块，按所属招投标项目聚合）
  const compBidding = mockBiddings.find((b) => b.id === newCompetitor.biddingId)
  recordAudit({
    entityType: 'biddingCompetitor',
    entityId: newCompetitor.biddingId,
    entityName: compBidding?.name || '',
    action: 'create',
    summary: `新增竞争对手「${newCompetitor.company}」`
  })
  return newCompetitor
}

/** 删除竞对信息 */
export function deleteCompetitorMock(id) {
  const index = mockCompetitors.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('竞对信息不存在')
  const removed = mockCompetitors[index]
  mockCompetitors.splice(index, 1)
  // 记录竞争对手删除操作日志（独立竞对模块，按所属招投标项目聚合）
  const compBidding = mockBiddings.find((b) => b.id === removed.biddingId)
  recordAudit({
    entityType: 'biddingCompetitor',
    entityId: removed.biddingId,
    entityName: compBidding?.name || '',
    action: 'delete',
    summary: `删除竞争对手「${removed.company}」`
  })
  return true
}

/** 记录复盘 */
export function saveReviewMock(id, data) {
  const bidding = mockBiddings.find((b) => b.id === id)
  if (!bidding) throw new Error('招投标项目不存在')
  bidding.review = { ...data }
  bidding.updateTime = new Date().toLocaleString('zh-CN')
  // 记录项目内复盘保存操作日志（开标复盘模块）
  recordAudit({
    entityType: 'biddingReview',
    entityId: id,
    entityName: bidding.name,
    action: 'action',
    summary: '保存项目复盘记录'
  })
  return true
}
