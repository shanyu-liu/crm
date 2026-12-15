// @ts-nocheck
/**
 * 客户管理 Mock 数据（客户档案）
 * 字段与页面消费保持一致（重构后新字段）：
 * - 客户：id/code/customerStatus/name/shortName/taxNumber/category/customerType
 *   /province/city/address/industryLine
 *   /parentId/parentName/level/departmentId/departmentName/ownerId/ownerName
 *   /customerGrade/source/hrServiceDemand/budgetInfo/competitionInfo/cooperationInfo
 *   /attachments/remark/hasContract/createTime
 * - customerStatus：1 潜在客户 / 2 合作客户
 * - source：1 领导推荐 / 2 主动陌拜 / 3 老客户推荐 / 4 合作渠道推荐 / 5 客户主动来访
 *   / 6 线上获取 / 7 市场活动获取 / 8 其他
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 组织树返回嵌套数组（含 children）
 * - 原始种子仍以旧字段书写，模块加载时经 normalizeCustomer 统一转为新字段结构
 */

import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { getOpportunitiesByCustomerMock } from './opportunity'
import { getContractsByCustomerMock } from './contract'
import { getBiddingsByCustomerMock } from './bidding'
// 与上一行的 contract 同属既有环路（customer ↔ contract），调用全在函数体内故不撞顶层 TDZ
import {
  countDeliveryProjectsByCustomerMock,
  removeUnitsByCustomerMock,
  snapshotUnitsForCustomerDelete
} from './customerBusinessUnit'
import { getVisitsByCustomerMock, hasVisitsByCustomerMock } from './visit'
import { hasOverdueVisitTodos, isTaskOverdue, getVisitTodoDeadline } from '@/utils/taskDeadline'
import {
  backfillClueCustomers,
  getCluesByCustomerMock,
  getCluesByCustomerWithDerivedMock,
  seedInflightClueConvertApprovalsMock
} from './clue'
import { bindCrawlerCustomerArchive, hasCrawlerPlatformForCustomerMock } from './crawlerConfig'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserCanAccessCustomer,
  assertCurrentUserCanAccessCustomer
} from './currentDataScope'
// 人员/部门编号反查与人员 ID 对齐：organization 不 import 任何业务模块，无循环依赖
import {
  getUserCodeByIdMock,
  getDepartmentCodeByIdMock,
  getUserDepartmentMock,
  alignPersonIdsByName,
  isUserActiveMock,
  getUserNameByIdMock
} from './organization'
// 协同归属：customerAssignee 只依赖 organization，无循环依赖
import {
  normalizeAssignees,
  assertAssigneesExist,
  assigneesTextOf,
  withAssigneeNames,
  isCustomerManagedBy
} from './customerAssignee'
import { recordAudit, recordUpdate, auditCheckpoint, rollbackAuditTo } from './auditLog'
import { registerAuditReadGuard, getDeletedAuditRecord } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
// 客户审批申请：customerApproval 不 import 任何实体模块，顶层注册调用不会撞 TDZ
import {
  registerApprovalTarget,
  takeApprover,
  submitCreateApproval,
  withApprovalMeta,
  isApproved,
  assertNoPendingApprovalByCustomer,
  assertNoPendingApproval,
  pendingUpdateValues,
  seedCustomerApprovals
} from './customerApproval'
// 唯一性查重只依赖字典/编排数据，不反向 import 业务模块；只在函数体内调用
import { assertUniqueFields } from './dict/uniqueCheck'

/** 客户基本信息表单位置（唯一性查重按该位置的字段配置） */
const CUSTOMER_FORM_LOC = { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' }
import { nowDateTime } from '@/utils/dataprocess/format'
// 客户所在地筛选与线索、商机、区域市场人员映射共用同一套省市字典
import { matchRegionPath } from '@/utils/constants/chinaRegion'
// 关联商机/线索列展示需将来源编码、地区路径预转为文案
import { customerApprovalLabel } from '@/api/customerApproval'
import { pruneHiddenNonSoeFields } from '@/api/customer'
import { sourceMap as opportunitySourceMap } from '@/api/opportunity'
import { sourceTypeMap as clueSourceTypeMap, formatClueRegion } from '@/api/clue'

// ==================== 客户数据（原始种子，旧字段书写） ====================
// 旧种子：scale 规模、industry 行业、creditCode 信用代码、旧 4 值状态/4 值来源
// 模块加载时由 normalizeCustomer 统一映射为新字段，页面消费只见新结构
const mockCustomers = [
  {
    id: 1,
    name: '中石化集团有限公司',
    creditCode: '91110000100000001X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '北京市朝阳区朝阳门北大街22号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '战略级集团客户',
    hasContract: true,
    createTime: '2025-03-01 10:00:00',
    updateTime: '2025-06-01 10:00:00'
  },
  {
    id: 2,
    name: '中石化华东分公司',
    creditCode: '91320000200000002X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 3,
    source: 3,
    parentId: 1,
    parentName: '中石化集团有限公司',
    level: 2,
    address: '上海市浦东新区世纪大道100号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '',
    hasContract: false,
    createTime: '2025-03-05 09:30:00',
    updateTime: '2025-05-20 15:30:00'
  },
  {
    id: 3,
    name: '国家电网江苏电力公司',
    creditCode: '91320100300000003X',
    industry: '电力能源',
    scale: '大型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '江苏省南京市鼓楼区中山北路1号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向采购数字化平台',
    hasContract: false,
    createTime: '2025-04-10 14:00:00',
    updateTime: '2025-06-10 11:20:00'
  },
  {
    id: 4,
    name: '苏州工业园区科技有限公司',
    creditCode: '91320500400000004X',
    industry: '信息技术',
    scale: '中型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '江苏省苏州市工业园区星湖街328号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取自动创建的潜在客户',
    hasContract: false,
    createTime: '2025-05-18 08:45:00',
    updateTime: '2025-05-18 08:45:00'
  },
  {
    id: 5,
    name: '杭州智联信息服务有限公司',
    creditCode: '91330100500000005X',
    industry: '信息技术',
    scale: '小型',
    customerStatus: 4,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '浙江省杭州市西湖区文三路90号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '合同到期未续约，已流失',
    hasContract: false,
    createTime: '2024-11-20 16:00:00',
    updateTime: '2025-05-01 09:00:00'
  },
  {
    id: 6,
    name: '中石化胜利油田分公司',
    creditCode: '91370000600000006X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 3,
    source: 3,
    parentId: 1,
    parentName: '中石化集团有限公司',
    level: 2,
    address: '山东省东营市东营区南一路88号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '油田数字化改造重点客户',
    hasContract: true,
    createTime: '2025-02-12 10:20:00',
    updateTime: '2025-06-15 14:00:00'
  },
  {
    id: 7,
    name: '陕西延长石油集团',
    creditCode: '91610000700000007X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '陕西省西安市雁塔区科技二路17号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向智能巡检系统',
    hasContract: false,
    createTime: '2025-04-22 11:00:00',
    updateTime: '2025-06-18 09:40:00'
  },
  {
    id: 8,
    name: '中海油天津化工研究院',
    creditCode: '91120000800000008X',
    industry: '能源化工',
    scale: '中型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '天津市滨海新区大港油田街道',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取的招标信息线索',
    hasContract: false,
    createTime: '2025-05-30 08:30:00',
    updateTime: '2025-05-30 08:30:00'
  },
  {
    id: 9,
    name: '国家电网浙江电力公司',
    creditCode: '91330000900000009X',
    industry: '电力能源',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '浙江省杭州市上城区环城北路168号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '已签配电自动化项目合同',
    hasContract: true,
    createTime: '2025-01-15 09:10:00',
    updateTime: '2025-06-05 16:20:00'
  },
  {
    id: 10,
    name: '南方电网广东电网公司',
    creditCode: '91440000A00000010X',
    industry: '电力能源',
    scale: '大型',
    customerStatus: 2,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省广州市越秀区东风东路757号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '渠道合伙人推荐，意向输电线路监测',
    hasContract: false,
    createTime: '2025-04-01 10:30:00',
    updateTime: '2025-06-12 11:15:00'
  },
  {
    id: 11,
    name: '华能集团山东发电公司',
    creditCode: '91370000B00000011X',
    industry: '电力能源',
    scale: '大型',
    customerStatus: 3,
    source: 3,
    parentId: null,
    parentName: '',
    level: 1,
    address: '山东省济南市历下区经十路9999号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '火电厂智能运维老客户',
    hasContract: true,
    createTime: '2024-12-08 14:20:00',
    updateTime: '2025-05-28 10:00:00'
  },
  {
    id: 12,
    name: '大唐新能源甘肃分公司',
    creditCode: '91620000C00000012X',
    industry: '电力能源',
    scale: '中型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '甘肃省酒泉市肃州区新能源大道1号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '风光储一体化潜在线索',
    hasContract: false,
    createTime: '2025-06-02 09:00:00',
    updateTime: '2025-06-02 09:00:00'
  },
  {
    id: 13,
    name: '北京中科软件技术股份有限公司',
    creditCode: '91110000D00000013X',
    industry: '信息技术',
    scale: '中型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '北京市海淀区中关村软件园8号楼',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向采购项目管理平台',
    hasContract: false,
    createTime: '2025-05-06 13:40:00',
    updateTime: '2025-06-08 15:00:00'
  },
  {
    id: 14,
    name: '成都天府云计算有限公司',
    creditCode: '91510000E00000014X',
    industry: '信息技术',
    scale: '小型',
    customerStatus: 3,
    source: 3,
    parentId: null,
    parentName: '',
    level: 1,
    address: '四川省成都市高新区天府大道1388号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '已成交云资源采购项目',
    hasContract: true,
    createTime: '2025-01-28 10:50:00',
    updateTime: '2025-05-19 09:30:00'
  },
  {
    id: 15,
    name: '深圳前海数科信息服务有限公司',
    creditCode: '91440300F00000015X',
    industry: '信息技术',
    scale: '微型',
    customerStatus: 4,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省深圳市南山区前海路99号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '合作意向搁置，已流失',
    hasContract: false,
    createTime: '2024-10-11 16:20:00',
    updateTime: '2025-04-15 11:00:00'
  },
  {
    id: 16,
    name: '中国中车株洲电力机车研究所',
    creditCode: '91430200G00000016X',
    industry: '交通运输',
    scale: '大型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '湖南省株洲市石峰区时代路169号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向轨道交通能源管理系统',
    hasContract: false,
    createTime: '2025-03-19 09:20:00',
    updateTime: '2025-06-14 10:10:00'
  },
  {
    id: 17,
    name: '广铁集团物流信息中心',
    creditCode: '91440100H00000017X',
    industry: '交通运输',
    scale: '中型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省广州市越秀区人民北路896号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取的货运信息化线索',
    hasContract: false,
    createTime: '2025-06-05 08:40:00',
    updateTime: '2025-06-05 08:40:00'
  },
  {
    id: 18,
    name: '招商局港口集团深圳分公司',
    creditCode: '91440300I00000018X',
    industry: '交通运输',
    scale: '小型',
    customerStatus: 3,
    source: 3,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省深圳市南山区蛇口港湾大道',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '港口调度系统成交客户',
    hasContract: true,
    createTime: '2025-02-25 11:30:00',
    updateTime: '2025-05-22 14:40:00'
  },
  {
    id: 19,
    name: '工商银行江苏省分行',
    creditCode: '91320000J00000019X',
    industry: '金融服务',
    scale: '大型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '江苏省南京市玄武区中山路1号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向数据中台建设',
    hasContract: false,
    createTime: '2025-04-18 09:50:00',
    updateTime: '2025-06-16 10:20:00'
  },
  {
    id: 20,
    name: '平安科技深圳研发中心',
    creditCode: '91440300K00000020X',
    industry: '金融服务',
    scale: '中型',
    customerStatus: 3,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省深圳市福田区益田路5033号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '渠道推荐成交风控平台项目',
    hasContract: true,
    createTime: '2025-01-10 10:00:00',
    updateTime: '2025-05-30 15:30:00'
  },
  {
    id: 21,
    name: '杭州联合农商银行',
    creditCode: '91330100L00000021X',
    industry: '金融服务',
    scale: '小型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '浙江省杭州市江干区钱江路1366号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取核心系统招标线索',
    hasContract: false,
    createTime: '2025-06-07 08:20:00',
    updateTime: '2025-06-07 08:20:00'
  },
  {
    id: 22,
    name: '三一重工股份有限公司',
    creditCode: '91430100M00000022X',
    industry: '制造业',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '湖南省长沙市经开区三一工业城',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '智能制造MES系统成交客户',
    hasContract: true,
    createTime: '2024-12-20 09:30:00',
    updateTime: '2025-05-25 11:00:00'
  },
  {
    id: 23,
    name: '潍柴动力股份有限公司',
    creditCode: '91370700N00000023X',
    industry: '制造业',
    scale: '大型',
    customerStatus: 2,
    source: 3,
    parentId: null,
    parentName: '',
    level: 1,
    address: '山东省潍坊市高新区福寿东街197号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '老客户转介绍，意向能耗监测',
    hasContract: false,
    createTime: '2025-03-28 10:40:00',
    updateTime: '2025-06-11 09:20:00'
  },
  {
    id: 24,
    name: '宁波海天精工机械有限公司',
    creditCode: '91330200O00000024X',
    industry: '制造业',
    scale: '中型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '浙江省宁波市北仑区海天路1688号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取设备联网改造线索',
    hasContract: false,
    createTime: '2025-06-09 08:10:00',
    updateTime: '2025-06-09 08:10:00'
  },
  {
    id: 25,
    name: '中建三局集团有限公司',
    creditCode: '91420100P00000025X',
    industry: '建筑工程',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '湖北省武汉市江岸区解放大道888号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '智慧工地平台成交客户',
    hasContract: true,
    createTime: '2025-02-08 10:00:00',
    updateTime: '2025-05-27 14:20:00'
  },
  {
    id: 26,
    name: '中铁建设集团华南分公司',
    creditCode: '91440000Q00000026X',
    industry: '建筑工程',
    scale: '中型',
    customerStatus: 2,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省广州市天河区珠江新城华夏路10号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '渠道推荐，意向工程管理系统',
    hasContract: false,
    createTime: '2025-04-30 09:40:00',
    updateTime: '2025-06-13 11:30:00'
  },
  {
    id: 27,
    name: '苏州建工市政设计院',
    creditCode: '91320500R00000027X',
    industry: '建筑工程',
    scale: '微型',
    customerStatus: 1,
    source: 3,
    parentId: null,
    parentName: '',
    level: 1,
    address: '江苏省苏州市姑苏区人民路2000号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '老客户转介绍的小微设计院',
    hasContract: false,
    createTime: '2025-05-14 10:30:00',
    updateTime: '2025-05-14 10:30:00'
  },
  {
    id: 28,
    name: '国网江苏电力南京供电分公司',
    creditCode: '91320100S00000028X',
    industry: '电力能源',
    scale: '中型',
    customerStatus: 3,
    source: 3,
    parentId: 3,
    parentName: '国家电网江苏电力公司',
    level: 2,
    address: '江苏省南京市秦淮区中华路50号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '省公司下属供电分公司，配网项目成交',
    hasContract: true,
    createTime: '2025-03-12 09:00:00',
    updateTime: '2025-06-04 15:10:00'
  },
  {
    id: 29,
    name: '兰州石化催化剂厂',
    creditCode: '91620100T00000029X',
    industry: '能源化工',
    scale: '小型',
    customerStatus: 4,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '甘肃省兰州市西固区玉门街1号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '预算不足，暂无合作意向，已流失',
    hasContract: false,
    createTime: '2024-09-18 14:00:00',
    updateTime: '2025-03-20 10:00:00'
  },
  {
    id: 30,
    name: '合肥智慧交通科技有限公司',
    creditCode: '91340100U00000030X',
    industry: '交通运输',
    scale: '微型',
    customerStatus: 2,
    source: 4,
    parentId: null,
    parentName: '',
    level: 1,
    address: '安徽省合肥市高新区望江西路800号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '渠道合伙人引入的初创企业',
    hasContract: false,
    createTime: '2025-05-25 11:20:00',
    updateTime: '2025-06-17 09:00:00'
  },
  {
    id: 31,
    name: '青岛特锐德电气股份有限公司',
    creditCode: '91370200V00000031X',
    industry: '电力能源',
    scale: '中型',
    customerStatus: 2,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '山东省青岛市崂山区株洲路188号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向充电桩运营平台',
    hasContract: false,
    createTime: '2025-04-15 10:10:00',
    updateTime: '2025-06-10 14:30:00'
  },
  {
    id: 32,
    name: '西安隆基绿能科技股份有限公司',
    creditCode: '91610100W00000032X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '陕西省西安市高新区上林苑一路8号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '光伏生产管理系统成交客户',
    hasContract: true,
    createTime: '2025-01-22 09:40:00',
    updateTime: '2025-05-31 10:50:00'
  },
  {
    id: 33,
    name: '广州小微科技工作室',
    creditCode: '91440100X00000033X',
    industry: '信息技术',
    scale: '微型',
    customerStatus: 1,
    source: 1,
    parentId: null,
    parentName: '',
    level: 1,
    address: '广东省广州市海珠区新港中路397号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '爬虫抓取的小微企业线索',
    hasContract: false,
    createTime: '2025-06-08 08:50:00',
    updateTime: '2025-06-08 08:50:00'
  },
  {
    id: 34,
    name: '中石化销售华南分公司',
    creditCode: '91440000Y00000034X',
    industry: '能源化工',
    scale: '大型',
    customerStatus: 2,
    source: 3,
    parentId: 1,
    parentName: '中石化集团有限公司',
    level: 2,
    address: '广东省广州市天河区体育东路138号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '意向加油站智慧运营平台',
    hasContract: false,
    createTime: '2025-04-08 09:30:00',
    updateTime: '2025-06-19 10:40:00'
  },
  {
    id: 35,
    name: '徐工集团工程机械股份有限公司',
    creditCode: '91320300Z00000035X',
    industry: '制造业',
    scale: '大型',
    customerStatus: 3,
    source: 2,
    parentId: null,
    parentName: '',
    level: 1,
    address: '江苏省徐州市经开区驼龙山路26号',
    ownerId: 1,
    ownerName: '超级管理员',
    // 原「设备远程运维平台」商机已按回指合同客户归到客户 10，本客户名下已无合同
    remark: '工程机械设备制造客户',
    hasContract: false,
    createTime: '2024-12-15 10:20:00',
    updateTime: '2025-05-26 15:00:00'
  }
]

const customerScenarioNames = [
  '华北能源数字科技有限公司',
  '长三角智慧交通股份有限公司',
  '粤港澳工业互联网有限公司',
  '西部新型电力系统研究院',
  '中原智能制造装备有限公司',
  '海峡城市运营服务有限公司',
  '东北绿色化工科技有限公司',
  '成渝数字基建发展有限公司',
  '江汉供应链管理有限公司',
  '齐鲁工程咨询集团有限公司'
]

mockCustomers.push(
  ...customerScenarioNames.map((name, index) => ({
    ...mockCustomers[index],
    id: index + 36,
    name,
    creditCode: `91320000CRM${String(index + 36).padStart(6, '0')}`,
    industry: ['能源化工', '电力能源', '信息技术', '交通运输', '金融服务', '制造业', '建筑工程'][
      index % 7
    ],
    scale: ['大型', '中型', '小型', '微型'][index % 4],
    customerStatus: (index % 4) + 1,
    source: (index % 4) + 1,
    parentId: null,
    parentName: '',
    level: 1,
    ownerId: (index % 5) + 1,
    ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
    remark: `2026年度区域重点客户场景${index + 1}`,
    hasContract: index % 3 === 0,
    createTime: `2026-0${(index % 6) + 1}-${String((index % 20) + 1).padStart(2, '0')} 09:30:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 新增审批演示客户（46-50）：审批状态由文件末尾 seedCustomerApprovals 写入，
// 审批中/已驳回的不挂任何下游业务数据（下游下拉本就选不到它们）
const approvalDemoCustomer = (id, name, address, ownerName, createTime, remark) => ({
  id,
  name,
  creditCode: `91320000SP${String(id).padStart(7, '0')}`,
  industry: '信息技术',
  scale: '中型',
  customerStatus: 1,
  source: 2,
  parentId: null,
  parentName: '',
  level: 1,
  address,
  ownerId: 1,
  ownerName,
  remark,
  hasContract: false,
  createTime,
  updateTime: createTime
})
// [id, 名称, 地址, 客户经理, 录入时间, 备注]
const APPROVAL_DEMO_CUSTOMERS = [
  [
    46,
    '苏州高铁新城数字产业有限公司',
    '江苏省苏州市相城区高铁新城南天成路58号',
    '李四',
    '2026-11-04 09:40:00',
    '拟承接驻场运维外包'
  ],
  [
    47,
    '南京江北新区人才发展集团',
    '江苏省南京市浦口区江浦街道团结路99号',
    '王五',
    '2026-11-05 14:15:00',
    '有招聘外包需求'
  ],
  [
    48,
    '无锡太湖湾智能制造有限公司',
    '江苏省无锡市滨湖区蠡园开发区滴翠路100号',
    '赵六',
    '2026-11-03 10:05:00',
    '产线劳务外包意向'
  ],
  [
    49,
    '常州天宁城市运营服务有限公司',
    '江苏省常州市天宁区青洋北路1号',
    '孙七',
    '2026-10-28 16:30:00',
    '城市运营类国企下属单位'
  ],
  [
    50,
    '扬州江广智慧城市科技有限公司',
    '江苏省扬州市广陵区文昌东路8号',
    '李四',
    '2026-11-06 08:50:00',
    '智慧城市项目人力配套'
  ]
]
mockCustomers.push(...APPROVAL_DEMO_CUSTOMERS.map((row) => approvalDemoCustomer(...row)))

// 合同到期续标链路客户（合同 29 → 线索 60 → 商机 213）：显式建档，
// 避免商机 customerId 为空导致招投标立项分配列表客户名称/等级/编号全部为空
mockCustomers.push({
  id: 51,
  name: '国家电网安徽电力公司',
  creditCode: '91340000510000051X',
  industry: '电力能源',
  scale: '大型',
  customerStatus: 3,
  source: 2,
  parentId: null,
  parentName: '',
  level: 1,
  address: '安徽省合肥市包河区黄山路9号',
  ownerId: 1,
  ownerName: '超级管理员',
  remark: '老旧计量装置改造框架合同到期，二期重新招标',
  hasContract: true,
  createTime: '2024-05-20 10:00:00',
  updateTime: '2026-08-25 15:00:00'
})

// 扩充演示数据：补充一批可被线索/商机/合同继续引用的客户档案，避免各模块只有少量样本。
// 复制前 20 条已验证字段完整的种子，只替换业务主键与唯一字段；关联模块按 customerId 追加数据。
const CUSTOMER_EXPANSION_BASE = 100
const CUSTOMER_EXPANSION_NAMES = [
  '杭州云栖数据服务有限公司',
  '宁波港航智能装备有限公司',
  '合肥科创园运营管理有限公司',
  '嘉兴禾城绿色能源有限公司',
  '苏州工业园区智造科技有限公司',
  '无锡锡山城市服务有限公司',
  '常州科教城数字运营有限公司',
  '南通江海供应链管理有限公司',
  '扬州运河文旅发展有限公司',
  '镇江新材料产业发展有限公司',
  '泰州医药高新区建设发展有限公司',
  '盐城沿海智慧能源有限公司',
  '徐州淮海工程技术有限公司',
  '连云港海州智慧交通有限公司',
  '金华婺城产业投资有限公司',
  '绍兴柯桥纺织科技有限公司',
  '湖州南太湖环境服务有限公司',
  '温州瓯江数字经济有限公司',
  '台州湾新区产业服务有限公司',
  '南京江宁软件园运营有限公司'
]
for (let i = 0; i < 20; i++) {
  const source = mockCustomers[i % mockCustomers.length]
  const id = CUSTOMER_EXPANSION_BASE + i
  mockCustomers.push({
    ...source,
    id,
    name: CUSTOMER_EXPANSION_NAMES[i],
    creditCode: `91${String(id).padStart(16, '0')}X`,
    parentId: null,
    parentName: '',
    level: 1,
    hasContract: false,
    remark: ['园区运维服务需求', '港口设备智能化改造', '园区人才服务合作', '新能源项目运营支持'][
      i % 4
    ],
    createTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 09:00:00`,
    updateTime: `2026-09-${String((i % 20) + 1).padStart(2, '0')} 09:00:00`
  })
}

/**
 * 已上市的客户名称（演示数据按真实上市主体标注）
 *
 * 逐条列名称而不是按「股份有限公司」后缀推断：后缀只是登记形式，
 * 未上市的股份公司同样用这个后缀，靠它推断会把「否」误标成「是」。
 * 名单外一律「否」——分公司/研究院/设计院/分行/工作室不具备独立上市主体资格，
 * 集团母体与未上市子公司（中石化集团、延长石油、中建三局、杭州联合农商银行）亦为「否」。
 */
const LISTED_CUSTOMER_NAMES = new Set([
  '北京中科软件技术股份有限公司',
  '三一重工股份有限公司',
  '潍柴动力股份有限公司',
  '青岛特锐德电气股份有限公司',
  '西安隆基绿能科技股份有限公司',
  '徐工集团工程机械股份有限公司',
  '长三角智慧交通股份有限公司'
])

// 客户等级：A重点客户 / B成长客户 / C普通客户
// 初始按规模映射生成默认等级（大型→A、中型→B、小型/微型→C），保证 A/B/C 均有代表数据
function defaultGradeByScale(scale) {
  if (scale === '大型') return 'A'
  if (scale === '中型') return 'B'
  return 'C'
}

// ==================== 字段迁移映射（旧 → 新） ====================
// 旧行业 → 新行业线（就近归类，无对应的落到「中小聚类」）
const INDUSTRY_TO_LINE = {
  能源化工: '能源石化',
  电力能源: '能源石化',
  信息技术: '中小聚类',
  交通运输: '交通运输',
  金融服务: '金融保险',
  制造业: '中小聚类',
  建筑工程: '商贸流通'
}
const NEW_INDUSTRY_LINES = [
  '联通',
  '电信',
  '移动',
  '铁塔',
  '邮政',
  '金融保险',
  '交通运输',
  '中小聚类',
  '商贸流通',
  '能源石化'
]
// 旧 4 值状态 → 新 2 值：潜在(1)/流失(4)→潜在(1)；意向(2)/成交(3)→合作(2)
function migrateStatus(old) {
  return old === 2 || old === 3 ? 2 : 1
}
// 旧 4 值来源 → 新 8 值：爬虫→线上获取(6)、自主→主动陌拜(2)、转介绍→老客户推荐(3)、渠道→合作渠道推荐(4)
const SOURCE_MIGRATE = { 1: 6, 2: 2, 3: 3, 4: 4 }
const CATEGORY_LIST = ['国企', '民营', '非法人']
const CUSTOMER_TYPE_LIST = ['全国级', '省级', '地市级', '县级', '乡镇级']

/** 非国企补充信息的空值基线（国企客户与未填时的统一形态） */
const EMPTY_NON_SOE_INFO = {
  establishDate: '',
  taxClearanceStatus: '',
  taxClearanceFiles: [],
  taxClearanceReason: '',
  soeProjectExperience: '',
  soeProjectExample: '',
  clientPartyAName: ''
}

/**
 * 按所属类别派生非国企补充信息演示值
 *
 * 国企客户返回空值基线：这批字段只在类别≠国企 时录入，给国企客户铺值会与
 * 「国企不显示该区块」的显隐口径矛盾（区块看不见却有数据）。
 * 非国企客户轮换三种形态，覆盖「有证明/无证明/未填」三条联动分支。
 *
 * 分支取 `index/3` 而不是 `index%3`：类别本身就按 `index % CATEGORY_LIST.length`（长度 3）轮换，
 * 两者同相位时非国企客户的 index%3 恒为 1 或 2，「有证明+附件」这一支一条样本都产不出，
 * 附件的联动分支在界面上永远演示不到。
 */
function seedNonSoeInfo(category, index) {
  if (category === '国企') return { ...EMPTY_NON_SOE_INFO }
  const branch = Math.floor(index / 3) % 3
  // 成立日期按 index 散开到 2008-2020，供「成立五年/两年」口径的演示对照
  const establishDate = `${2008 + (index % 13)}-0${(index % 9) + 1}-1${index % 9}`
  if (branch === 0) {
    return {
      ...EMPTY_NON_SOE_INFO,
      establishDate,
      taxClearanceStatus: '有',
      taxClearanceFiles: [{ name: `无欠税证明-${establishDate.slice(0, 4)}.pdf`, size: 420 }],
      soeProjectExperience: '是',
      soeProjectExample: '承接过省属能源集团人力资源外包项目，服务期 2 年',
      clientPartyAName: '国家能源集团某省分公司'
    }
  }
  if (branch === 1) {
    // 经验=否 时举例与甲方客户名称都被联动隐藏，故两项都留空：
    // 只读详情态不做联动过滤，铺了值就会出现「未承接过国企项目」却并排显示甲方客户名称的矛盾展示
    return {
      ...EMPTY_NON_SOE_INFO,
      establishDate,
      taxClearanceStatus: '无',
      taxClearanceReason: '成立不足两年，暂无法出具无欠税证明',
      soeProjectExperience: '否'
    }
  }
  // branch === 2：仅填成立时间，其余留空，覆盖「非国企但补充信息未完善」的形态
  return { ...EMPTY_NON_SOE_INFO, establishDate }
}

/**
 * 该类别下是否不该持有非国企补充信息
 *
 * 判据取「国企 或 类别未填」而不是只判「=== 国企」：界面按「类别属于非国企名单」显示区块，
 * 类别为空时区块同样不出现，只判国企会让清空类别并提交的记录把 7 个字段原值全留下——
 * 界面查不到、改不掉，之后选回民营又突然复现。
 *
 * 也不反过来按非国企白名单判（不在名单就清）：mock 层不 import 前端 constants，
 * 自己维护一份名单就会漂移，而漂移的后果是「前端显示区块、服务端落库即清」，
 * 用户填完保存就消失，比残留更糟。未填之外的类别一律按非国企对待，与前端派生名单同向。
 */
function isSoeOrUnset(category) {
  return !category || category === '国企'
}

/**
 * 解析要落库的非国企补充信息（服务端最终防线）
 *
 * 类别=国企 或未填时一律清空：前端已按类别隐藏整个区块并在提交时清键，这里兜底旁路请求。
 * 不清的后果不是「多存几个字段」——详情区块按类别显隐，国企客户的残留值看不见也改不掉，
 * 改回民营时又会突然冒出上一轮的旧数据。
 *
 * @param category 本次要落库的所属类别
 * @param data 请求体
 * @returns 要合并进记录的七个键（未传的按空值基线）
 */
function resolveNonSoeInfo(category, data) {
  if (isSoeOrUnset(category)) return { ...EMPTY_NON_SOE_INFO }
  return {
    establishDate: data.establishDate || '',
    taxClearanceStatus: data.taxClearanceStatus || '',
    taxClearanceFiles: Array.isArray(data.taxClearanceFiles) ? data.taxClearanceFiles : [],
    taxClearanceReason: data.taxClearanceReason || '',
    soeProjectExperience: data.soeProjectExperience || '',
    soeProjectExample: data.soeProjectExample || '',
    clientPartyAName: data.clientPartyAName || ''
  }
}

/** 将旧字段种子对象原地转换为新字段结构 */
function normalizeCustomer(c, index) {
  // 上市与否只用于把种子里的旧「民营」拆成民营上市 / 民营非上市，不再作为独立字段存储
  const listed = LISTED_CUSTOMER_NAMES.has(c.name)
  const oldCategory = CATEGORY_LIST[index % CATEGORY_LIST.length]
  const category = oldCategory === '民营' ? (listed ? '民营上市' : '民营非上市') : oldCategory
  const shortName = c.name.length > 6 ? c.name.slice(0, 4) : c.name
  // 从 address 解析省 + 市：普通省份取「XX省 + XX市」，直辖市（北京市/上海市/天津市/重庆市）仅省级
  const addr = String(c.address || '')
  const pcMatch = addr.match(/^(.+?(?:省|自治区|特别行政区))(.+?市)?/)
  let province = ''
  let city = ''
  if (pcMatch) {
    province = pcMatch[1]
    city = pcMatch[2] || ''
  } else {
    // 直辖市：address 以「XX市」开头，省级即市级，city 留空避免地区路径重复
    const directMatch = addr.match(/^(.+?市)/)
    province = directMatch ? directMatch[1] : ''
  }
  return {
    id: c.id,
    customerStatus: migrateStatus(c.customerStatus),
    name: c.name,
    shortName,
    // 用原信用代码推导税号（原型演示，保持唯一）
    taxNumber: c.creditCode || `TAX${String(c.id).padStart(6, '0')}`,
    category,
    customerType: CUSTOMER_TYPE_LIST[index % CUSTOMER_TYPE_LIST.length],
    province,
    city,
    address: c.address || '',
    industryLine: INDUSTRY_TO_LINE[c.industry] || '中小聚类',
    parentId: c.parentId ?? null,
    parentName: c.parentName || '',
    level: c.level,
    // 所属部门：种子不写，规范化后按客户经理的人员档案部门回填（见下方 alignPersonIdsByName 之后）
    departmentId: null,
    departmentName: '',
    ownerId: c.ownerId ?? 1,
    ownerName: c.ownerName || '超级管理员',
    // 协同归属：存量无此键视为空，演示值在 ID 对齐后按 SEED_ASSIGNEES 补
    assignees: [],
    customerGrade: c.customerGrade || defaultGradeByScale(c.scale),
    source: SOURCE_MIGRATE[c.source] || 8,
    // 非国企补充信息：只给类别非「国企」的客户铺演示值，国企客户保持空——
    // 这批字段本就只在非国企时录入，给国企客户填上会让详情区块的显隐口径自相矛盾
    ...seedNonSoeInfo(category, index),
    ...seedDemandInfo(c.name, index),
    remark: c.remark || '',
    hasContract: c.hasContract,
    createTime: c.createTime,
    updateTime: c.updateTime
  }
}

// 需求信息演示值：四段文本按序号轮换，附件每 3 个客户给 1 份（保留「无附件」形态）
const DEMAND_SAMPLES = [
  [
    '驻场运维人员派遣约 20 人，含 7×24 值守',
    '年度预算约 300 万元，已列入下年度采购计划',
    '两家同类服务商参与比选，价格竞争激烈',
    '已合作两期运维外包，续约意向明确'
  ],
  [
    '招聘外包与薪酬代发，覆盖三个地市分支',
    '预算按人头核定，约 12 万元/人·年',
    '本地人力公司为主要竞争对手',
    '首次接触，已完成需求调研'
  ],
  [
    '项目制工程劳务分包，高峰期约 80 人',
    '项目总预算约 1500 万元，分期拨付',
    '集团内部单位优先承接，需提供资质优势',
    '上一期项目验收评价良好'
  ],
  [
    '人事代理与社保代缴，员工规模约 500 人',
    '预算待集团审批，预计下季度确定',
    '暂无明确竞争对手',
    '合作中，正在商谈服务范围扩容'
  ]
]
function seedDemandInfo(name, index) {
  const [hrServiceDemand, budgetInfo, competitionInfo, cooperationInfo] =
    DEMAND_SAMPLES[index % DEMAND_SAMPLES.length]
  return {
    hrServiceDemand,
    budgetInfo,
    competitionInfo,
    cooperationInfo,
    attachments: [{ name: `${name}-需求调研纪要.pdf`, size: 204800 + index * 1024 }]
  }
}

backfillClueCustomers((clue) => {
  const existing =
    mockCustomers.find((customer) => customer.id === clue.customerId) ||
    mockCustomers.find((customer) => customer.name === clue.customerName)
  if (existing) return existing
  const customer = approvalDemoCustomer(
    2000 + clue.id,
    clue.customerName,
    clue.regionPath.join(''),
    clue.ownerName || '超级管理员',
    clue.createTime,
    ''
  )
  mockCustomers.push(customer)
  return customer
})
// 线索客户补齐后再补种在途转商机申请单，否则 customerId 缺失的线索会被候选条件挡掉
seedInflightClueConvertApprovalsMock()

// 原地规范化：转换后 mockCustomers 各项均为新字段结构
mockCustomers.splice(0, mockCustomers.length, ...mockCustomers.map(normalizeCustomer))
mockCustomers.forEach((customer, index) => {
  if (!customer.remark) customer.remark = `${customer.name}客户档案及业务跟进说明 ${index + 1}`
})

// 覆盖客户档案真实来源筛选项：每个来源独立补足 10 条，记录沿用完整规范化字段结构。
const CUSTOMER_SOURCE_DEMO_NAMES = [
  '杭州滨江智造服务有限公司',
  '宁波东海港口科技有限公司',
  '合肥新站产业运营有限公司',
  '嘉兴南湖绿色发展有限公司',
  '苏州吴中数字产业有限公司',
  '无锡惠山智能装备有限公司',
  '常州武进科创服务有限公司',
  '南通崇川城市建设有限公司',
  '扬州广陵文旅运营有限公司',
  '镇江润州能源科技有限公司'
]
const sourceCoverageBase = mockCustomers.find((customer) => customer.id === 1) || mockCustomers[0]
for (let sourceValue = 1; sourceValue <= 8; sourceValue++) {
  for (let index = 0; index < 10; index++) {
    const id = 1000 + (sourceValue - 1) * 10 + index
    const name = `${CUSTOMER_SOURCE_DEMO_NAMES[index]}（来源${sourceValue}-${index + 1}）`
    const shortName = name.slice(0, 4)
    mockCustomers.push({
      ...sourceCoverageBase,
      id,
      name,
      shortName,
      taxNumber: `91320000SOURCE${String(id).padStart(6, '0')}`,
      customerStatus: index % 2 === 0 ? 1 : 2,
      source: sourceValue,
      parentId: null,
      parentName: '',
      parentCode: '',
      level: 1,
      ownerId: 1,
      ownerName: '超级管理员',
      departmentId: null,
      departmentName: '',
      assignees: [],
      deliveryOwnerIds: [],
      hasContract: false,
      remark: `客户来源类型 ${sourceValue} 的完整演示档案 ${index + 1}`,
      createTime: `2026-10-${String(index + 1).padStart(2, '0')} 09:00:00`,
      updateTime: `2026-10-${String(index + 1).padStart(2, '0')} 09:00:00`
    })
  }
}

// 客户经理 ID 按姓名对齐真实用户档案：种子里 ownerId 与 ownerName 是两条独立写法，
// 不对齐会让客户经理工号列显示他人工号
alignPersonIdsByName(mockCustomers, [['ownerId', 'ownerName']])

// 所属部门按客户经理的人员档案部门回填：编辑表单按部门过滤客户经理候选，
// 两者取自同一份档案才不会出现「客户经理不在所属部门名下」。必须在 ID 对齐之后执行
mockCustomers.forEach((c) => {
  if (c.departmentId != null) return
  const dept = getUserDepartmentMock(c.ownerId)
  if (dept) {
    c.departmentId = dept.id
    c.departmentName = dept.name
  }
})

// 协同归属演示值（客户 id → 人员/部门），覆盖「仅人员」「仅部门」「人员+部门」三种形态。
// 必须在 ID 对齐之后：normalizeAssignees 按对齐后的 ownerId 剔除与主客户经理重复的人员
const SEED_ASSIGNEES = {
  1: [
    { type: 'user', id: 3 },
    { type: 'dept', id: 22 }
  ],
  2: [{ type: 'dept', id: 33 }],
  3: [
    { type: 'user', id: 4 },
    { type: 'user', id: 5 }
  ],
  5: [{ type: 'dept', id: 2 }]
}
mockCustomers.forEach((c) => {
  if (SEED_ASSIGNEES[c.id]) c.assignees = normalizeAssignees(SEED_ASSIGNEES[c.id], c.ownerId)
})

// 交付负责人演示值：按客户 id 确定性取 1~2 名在职人员，只补种子里没填的客户
const SEED_DELIVERY_OWNER_POOL = [
  3, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 23, 24, 200, 201, 202, 203, 205, 206,
  207, 208, 209, 210
].filter((id) => isUserActiveMock(id))
mockCustomers.forEach((c) => {
  if (Array.isArray(c.deliveryOwnerIds) && c.deliveryOwnerIds.length) return
  if (!SEED_DELIVERY_OWNER_POOL.length) return
  const size = SEED_DELIVERY_OWNER_POOL.length
  const first = SEED_DELIVERY_OWNER_POOL[(c.id * 5) % size]
  const second = SEED_DELIVERY_OWNER_POOL[(c.id * 5 + 11) % size]
  c.deliveryOwnerIds = c.id % 3 === 0 ? [first, second] : [first]
})

// 业务编号补齐（KH-年月-流水-校验位）：客户记录的唯一标识，列表/详情/关联模块展示的「客户编号」即此值
stampBizCode(mockCustomers, 'customer')

/**
 * 按客户 ID 取业务编号（供线索/商机/合同/拜访等关联模块配套展示客户编号）
 *
 * 读取时反查而非落快照：编号由 (前缀,id,createTime) 纯函数派生且客户编号生成后不可改，
 * 反查结果恒等于现值；落快照则要改动上千条种子字面量且无收益。
 * 查不到（客户档案已删）返回空串，与同组 customerName 的空值口径一致。
 */
export function getCustomerCodeByIdMock(id) {
  if (id == null) return ''
  const customer = mockCustomers.find((c) => c.id === Number(id))
  return customer ? customer.code || '' : ''
}

/** 按客户 ID 实时反查客户档案等级，客户不存在或未定级都返回空串 */
export function getCustomerGradeByIdMock(id) {
  if (id == null || id === '') return ''
  return mockCustomers.find((c) => c.id === Number(id))?.customerGrade || ''
}

/**
 * 客户档案是否存在：用来区分「客户查不到」和「客户存在但未定级」，
 * 两者在 getCustomerGradeByIdMock 里都返回空串
 */
export function customerExistsByIdMock(id) {
  if (id == null || id === '') return false
  return mockCustomers.some((c) => c.id === Number(id))
}

/** 按客户 ID 实时反查客户名称（客户可改名，引用方不落快照），查不到返回空串 */
export function getCustomerNameByIdMock(id) {
  if (id == null) return ''
  const customer = mockCustomers.find((c) => c.id === Number(id))
  return customer ? customer.name || '' : ''
}

bindCrawlerCustomerArchive((id) => {
  const customer = mockCustomers.find((item) => item.id === Number(id))
  if (!customer) return undefined
  return {
    id: customer.id,
    name: customer.name,
    customerGrade: customer.customerGrade,
    approved: isApproved(customer)
  }
})

/**
 * 按客户 ID 实时反查客户经理（客户详情展示用；客户经理可调整，不落快照）
 * 查不到客户或客户无经理返回 null
 */
export function getCustomerOwnerByIdMock(id) {
  if (id == null) return null
  const customer = mockCustomers.find((c) => c.id === Number(id))
  if (!customer || customer.ownerId == null) return null
  return { ownerId: Number(customer.ownerId), ownerName: customer.ownerName || '' }
}

/** 按客户 ID 实时反查行业线（招投标项目的行业线随所属客户带出、不落快照），查不到返回空串 */
export function getCustomerIndustryLineByIdMock(id) {
  if (id == null) return ''
  const customer = mockCustomers.find((c) => c.id === Number(id))
  return customer ? customer.industryLine || '' : ''
}

/**
 * 按客户 ID 取客户所在地省市路径（直辖市只有省级），供系统衍生线索回退区域
 * 系统内部取值不做数据范围校验；查不到或无省份返回空数组
 * @param id 客户 ID
 */
export function getCustomerRegionPathByIdMock(id) {
  if (id == null) return []
  return customerRegionPathOf(mockCustomers.find((c) => c.id === Number(id)))
}

/** 客户记录的省市路径：直辖市 city 与 province 相同或为空时只取省；无省份返回空数组 */
function customerRegionPathOf(customer) {
  if (!customer?.province) return []
  return customer.city && customer.city !== customer.province
    ? [customer.province, customer.city]
    : [customer.province]
}

/**
 * 按客户 ID 取合同表单带出的只读信息：上一级公司名称、客户所属类别
 * 上级名称按 parentId 实时反查（上级客户可改名、挂靠可调整），查不到返回空串
 */
export function getCustomerContractInfoMock(id) {
  const customer = id == null ? null : mockCustomers.find((c) => c.id === Number(id))
  if (!customer) return { parentName: '', category: '' }
  const parent = customer.parentId ? mockCustomers.find((c) => c.id === customer.parentId) : null
  return { parentName: parent?.name || '', category: customer.category || '' }
}

/**
 * 按客户 ID 取非国企补充信息（紧密型合同交付信息「非国企单位信息」组的取值来源）
 * 客户档案可编辑，故合同侧读取时实时派生、不落快照；国企/类别未填/查不到客户返回空值基线
 * （整组键都给出，覆盖合同上可能残留的旧值）；附件数组返回浅拷贝，防调用方写回种子
 */
export function getCustomerNonSoeInfoMock(id) {
  const customer = id == null ? null : mockCustomers.find((c) => c.id === Number(id))
  if (!customer || isSoeOrUnset(customer.category)) {
    return { ...EMPTY_NON_SOE_INFO, taxClearanceFiles: [] }
  }
  // 子字段按父字段取值（与合同表单 nonSoeFromCustomer 同口径），防档案残留值让详情与表单显示不一致
  const status = customer.taxClearanceStatus || ''
  const exp = customer.soeProjectExperience || ''
  return {
    establishDate: customer.establishDate || '',
    taxClearanceStatus: status,
    taxClearanceFiles:
      status === '有' ? (customer.taxClearanceFiles || []).map((f) => ({ ...f })) : [],
    taxClearanceReason: status === '无' ? customer.taxClearanceReason || '' : '',
    soeProjectExperience: exp,
    soeProjectExample: exp === '是' ? customer.soeProjectExample || '' : '',
    // 紧密型字段表里甲方客户名称常显，不随承接经验过滤
    clientPartyAName: customer.clientPartyAName || ''
  }
}

/**
 * 给客户记录补关联实体编号：上级客户编号、所属部门编码、客户经理工号
 *
 * 读取时派生而非落种子快照：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，
 * 反查恒等于现值；而 setCustomerParentMock 可改 parentId、转移客户可改 ownerId，
 * 落快照会在改挂靠/改负责人后静默过期。返回浅拷贝，不把派生字段写回 mockCustomers 种子。
 */
function withCustomerParentCode(c) {
  if (!c) return c
  return {
    // 审批派生字段（approvalStatus 兜底 + pendingChange）随同一出口挂上，列表/详情/关联三处口径一致
    ...withApprovalMeta('customer', c),
    parentCode: visibleParentCode(c.parentId),
    departmentCode: getDepartmentCodeByIdMock(c.departmentId),
    ownerCode: getUserCodeByIdMock(c.ownerId),
    // 协同归属：表单回显带名称，列表/详情/导出读展示文本（均按组织档案实时反查）
    assignees: withAssigneeNames(c.assignees),
    assigneesText: assigneesTextOf(c.assignees),
    deliveryOwnerIds: Array.isArray(c.deliveryOwnerIds) ? [...c.deliveryOwnerIds] : [],
    deliveryOwnerNames: (Array.isArray(c.deliveryOwnerIds) ? c.deliveryOwnerIds : [])
      .map((id) => getUserNameByIdMock(id))
      .filter(Boolean)
      .join('、')
  }
}

/**
 * 上级客户编号：当前登录人无权查看该上级客户时置空，只留名称（与关联列表 toRelatedCustomer 同口径）
 * @param parentId 上级客户 ID
 */
function visibleParentCode(parentId) {
  if (!parentId) return ''
  const parent = mockCustomers.find((x) => x.id === Number(parentId))
  return parent && currentUserCanAccessCustomer(parent) ? getCustomerCodeByIdMock(parent.id) : ''
}

/**
 * 审计/审批比对用形状：补协同归属展示文本
 * 记录只存 { type, id }，不补文本时日志只能显示 JSON；文本按 id 派生，改名不会产生伪变更
 */
function withAssigneesText(c) {
  return { ...c, assigneesText: assigneesTextOf(c.assignees) }
}

// 新增客户主键接在全部种子之后：种子里有显式建档的 51 与 100+/1000+/2000+ 号段，
// 写死起始值会与种子撞号，新客户被误判为已有合同/商机引用而无法删除
let nextCustomerId = Math.max(0, ...mockCustomers.map((c) => Number(c.id) || 0)) + 1

// 行业线字典（供筛选/表单下拉，替换旧 INDUSTRY_OPTIONS）
export const INDUSTRY_LINE_OPTIONS = NEW_INDUSTRY_LINES

// ==================== 客户 Mock 函数 ====================

/** 获取客户列表（分页） */
export function getCustomerListMock(params = {}) {
  const {
    code,
    name,
    taxNumber,
    industryLine,
    category,
    customerType,
    customerStatus,
    customerGrade,
    source,
    ownerId,
    ownerIds,
    parentName,
    regionPath,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  let filtered = [...mockCustomers]
  // 数据范围：主客户经理在本人范围内，或本人是协同人员 / 属于协同部门（含下级）
  filtered = filtered.filter(currentUserCanAccessCustomer)
  if (code) filtered = filtered.filter((c) => matchBizCode(c.code, code))
  if (name) filtered = filtered.filter((c) => c.name.includes(name))
  // 税号：与客户编号同口径，去首尾空格、不区分大小写、包含匹配（列表与导出共用本查询）
  if (taxNumber) filtered = filtered.filter((c) => matchBizCode(c.taxNumber, taxNumber))
  if (industryLine) filtered = filtered.filter((c) => c.industryLine === industryLine)
  if (category) filtered = filtered.filter((c) => c.category === category)
  if (customerType) filtered = filtered.filter((c) => c.customerType === customerType)
  if (customerStatus) filtered = filtered.filter((c) => c.customerStatus === Number(customerStatus))
  if (customerGrade) filtered = filtered.filter((c) => c.customerGrade === customerGrade)
  if (params.approvalStatus) {
    filtered = filtered.filter(
      (c) => customerApprovalLabel(withApprovalMeta('customer', c)) === params.approvalStatus
    )
  }
  if (source) filtered = filtered.filter((c) => c.source === Number(source))
  // 客户经理：主客户经理或协同归属（含协同部门下的在职人员）命中即算
  if (ownerId) filtered = filtered.filter((c) => isCustomerManagedBy(c, ownerId))
  // 客户经理多选：命中其中任一人即算，空数组不过滤
  if (Array.isArray(ownerIds) && ownerIds.length) {
    const ids = ownerIds.map(Number)
    filtered = filtered.filter((c) => ids.some((id) => isCustomerManagedBy(c, id)))
  }
  if (parentName) filtered = filtered.filter((c) => c.parentName.includes(parentName))
  // 客户所在地：按 province/city 组成的省市路径做前缀匹配（只选省命中该省全部客户）
  filtered = filtered.filter((c) => matchRegionPath(customerRegionPathOf(c), regionPath))
  if (startTime) filtered = filtered.filter((c) => toDateKey(c.createTime) >= toDateKey(startTime))
  if (endTime) filtered = filtered.filter((c) => toDateKey(c.createTime) <= toDateKey(endTime))
  const start = (page - 1) * pageSize
  // 上级客户编号只对当页记录派生，避免整表反查
  const list = filtered.slice(start, start + Number(pageSize)).map(withCustomerParentCode)
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 覆盖审计读取全量客户种子，不受分页、筛选与数据权限影响。 */
export function getCustomerRowsForMockAudit() {
  return mockCustomers.map((customer) => ({ ...customer }))
}

/** 获取客户详情 */
export function getCustomerDetailMock(id) {
  const customer = mockCustomers.find((c) => c.id === id)
  if (!customer) throw new Error('客户不存在')
  // 与列表同一口径：协同人员、协同部门成员也能打开详情（关键人/经营单元分区经此校验）
  assertCurrentUserCanAccessCustomer(customer)
  return withCustomerParentCode(customer)
}

/**
 * 把时间文本归一成 YYYY-MM-DD 供日期范围比较
 * 存量数据里混有 toLocaleString 产出的「2026/1/5 09:03:05」，与「2026-07-10 16:00:00」按字符串比会错位
 */
function toDateKey(v) {
  const m = String(v || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 计算客户层级深度 */
function calcCustomerLevel(parentId) {
  if (!parentId) return 1
  const parent = mockCustomers.find((c) => c.id === parentId)
  return parent ? parent.level + 1 : 1
}

/**
 * 客户名称全系统唯一（去首尾空格比较），不依赖字典页唯一性开关
 * 比对范围：全部客户（含审批中、已驳回）+ 其他客户在途变更申请里的拟改名称
 * @param name 本次提交的客户名称
 * @param excludeId 编辑时排除自身
 */
function assertCustomerNameUnique(name, excludeId = null) {
  const value = String(name ?? '').trim()
  if (!value) return
  if (isCustomerNameTaken(value, excludeId)) throw new Error(`客户名称「${value}」已存在，请检查`)
}

/**
 * 客户名称是否已被占用（全部客户含审批中/已驳回 + 其他客户在途变更的拟改名称）
 * 导入预检与写入校验共用，保证口径一致
 * @param name 已去首尾空格的名称
 * @param excludeId 排除的客户 id
 */
export function isCustomerNameTaken(name, excludeId = null) {
  return (
    mockCustomers.some((c) => c.id !== excludeId && String(c.name ?? '').trim() === name) ||
    pendingUpdateValues('customer', 'name').some(
      (p) => p.targetId !== excludeId && String(p.value ?? '').trim() === name
    )
  )
}

function assertApprovedTaxAvailable(value, excludeId) {
  const normalize = (tax) =>
    String(tax ?? '')
      .trim()
      .toUpperCase()
  const key = normalize(value)
  if (
    key &&
    mockCustomers.some((c) => c.id !== excludeId && isApproved(c) && normalize(c.taxNumber) === key)
  ) {
    throw new Error('该客户税号已存在于审批通过的客户档案，请检查')
  }
}

function validateCustomerUniqueFields(data, excludeId = null) {
  const { taxNumber, ...otherFields } = data
  assertApprovedTaxAvailable(taxNumber, excludeId)
  assertUniqueFields(CUSTOMER_FORM_LOC, otherFields, mockCustomers, excludeId)
}

/** 两个 ID 是否指向同一对象（空值互等，数字/字符串 ID 互认） */
function sameId(a, b) {
  const blank = (v) => v == null || v === ''
  if (blank(a) || blank(b)) return blank(a) && blank(b)
  return Number(a) === Number(b)
}

/**
 * 按人员档案取客户经理及其所在部门（不校验、不抛错，查不到返回 null）
 * 客户经理姓名与所属部门都以档案为准，不信请求体里的名称
 */
function ownerArchiveOf(ownerId) {
  const ownerName = getUserNameByIdMock(ownerId)
  if (!ownerName) return null
  const dept = getUserDepartmentMock(ownerId)
  return {
    ownerId: Number(ownerId),
    ownerName,
    departmentId: dept ? dept.id : null,
    departmentName: dept ? dept.name : ''
  }
}

/**
 * 校验客户经理与所属部门：客户经理必填且须在人员档案中存在；所属部门一律取客户经理所在部门，
 * 请求体带了与之不一致的部门即拒绝（手工新增、编辑、导入与旁路请求同一口径）
 * @param ownerId 客户经理 ID
 * @param departmentId 请求体里的所属部门 ID（未传即不比对）
 * @returns 档案里的客户经理姓名与所在部门
 */
function resolveOwnerAndDept(ownerId, departmentId) {
  if (ownerId == null || ownerId === '') throw new Error('请选择客户经理')
  const owner = ownerArchiveOf(ownerId)
  if (!owner) throw new Error('客户经理在系统中不存在')
  if (departmentId != null && departmentId !== '' && !sameId(departmentId, owner.departmentId)) {
    throw new Error('所属部门须与客户经理所在部门一致')
  }
  return owner
}

/**
 * 编辑时的客户经理校验：清空客户经理即拒绝；换了客户经理或改了所属部门才比对档案。
 * 整行回传里原样带回的旧部门不算改部门——换客户经理后部门由 mergeCustomerUpdate 按档案重取；
 * 只有把部门改成了别的值、且与客户经理所在部门不一致才拒绝。未改动的存量记录整行回传不受影响
 */
function assertOwnerUpdatable(current, data) {
  if (!('ownerId' in data) && !('departmentId' in data)) return
  const ownerId = 'ownerId' in data ? data.ownerId : current.ownerId
  if (ownerId == null || ownerId === '') throw new Error('请选择客户经理')
  const ownerChanged = !sameId(ownerId, current.ownerId)
  const deptChanged = 'departmentId' in data && !sameId(data.departmentId, current.departmentId)
  if (ownerChanged || deptChanged) {
    // 把部门改成空值也按"不一致"处理：部门只能取客户经理所在部门，不允许清空
    const blankDept = deptChanged && (data.departmentId == null || data.departmentId === '')
    const owner = resolveOwnerAndDept(ownerId, deptChanged ? data.departmentId : null)
    if (blankDept && owner.departmentId != null && !ownerChanged) {
      throw new Error('所属部门须与客户经理所在部门一致')
    }
  }
}

/** 客户经理与所属部门相关键：编辑请求体碰到任一键，就按人员档案重取客户经理姓名与所属部门 */
const OWNER_DEPT_KEYS = ['ownerId', 'ownerName', 'departmentId', 'departmentName']

/** 新增客户 */
export function addCustomerMock(input) {
  // 新增须审批：先拆出审批人（必选），业务字段不带审批人键
  const [approver, data] = takeApprover(input)
  assertCustomerNameUnique(data.name)
  // 字典页开启唯一性的字段：提交时对已有客户查重
  validateCustomerUniqueFields(data)
  const parent = data.parentId ? mockCustomers.find((c) => c.id === data.parentId) : null
  const level = calcCustomerLevel(data.parentId)
  if (level > 5) throw new Error('客户层级不得超过5级')
  // 客户经理必填（不再兜底成超级管理员），所属部门取客户经理所在部门
  const owner = resolveOwnerAndDept(data.ownerId, data.departmentId)
  const ownerId = owner.ownerId
  const assignees = normalizeAssignees(data.assignees, ownerId)
  assertAssigneesExist(assignees)
  const customerId = nextCustomerId++
  const createdAt = nowDateTime()
  const newCustomer = {
    id: customerId,
    code: nextBizCode('customer', customerId, createdAt),
    customerStatus: data.customerStatus ?? 1,
    // 名称去首尾空格入库，与唯一性校验口径一致
    name: String(data.name ?? '').trim(),
    shortName: data.shortName || '',
    taxNumber: data.taxNumber || '',
    category: data.category || '',
    customerType: data.customerType || '',
    province: data.province || '',
    city: data.city || '',
    address: data.address || '',
    industryLine: data.industryLine || '',
    parentId: data.parentId ?? null,
    parentName: parent ? parent.name : '',
    level,
    departmentId: owner.departmentId,
    departmentName: owner.departmentName,
    ownerId,
    ownerName: owner.ownerName,
    assignees,
    deliveryOwnerIds: Array.isArray(data.deliveryOwnerIds)
      ? [...new Set(data.deliveryOwnerIds.map(Number).filter(Boolean))]
      : [],
    customerGrade: data.customerGrade || 'C',
    source: data.source ?? 8,
    // 非国企补充信息：全部非必填，未传即空值基线；类别=国企 时由 resolveNonSoeInfo 清空。
    // 再叠一层跨字段清空：旁路请求可以带着「经验=否 + 甲方客户名称=X」进来，
    // 落库后只读详情会并排显示「未承接过国企项目」与那个甲方名，界面上改不掉
    ...(() => {
      const info = resolveNonSoeInfo(data.category || '', data)
      return { ...info, ...pruneHiddenNonSoeFields(info) }
    })(),
    hrServiceDemand: data.hrServiceDemand || '',
    budgetInfo: data.budgetInfo || '',
    competitionInfo: data.competitionInfo || '',
    cooperationInfo: data.cooperationInfo || '',
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    remark: data.remark || '',
    hasContract: false,
    createTime: createdAt,
    updateTime: createdAt
  }
  mockCustomers.unshift(newCustomer)
  // 记录新增操作日志
  recordAudit({
    entityType: 'customer',
    entityId: newCustomer.id,
    entityName: newCustomer.name,
    action: 'create',
    summary: `新增客户「${newCustomer.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: withAssigneesText(newCustomer)
  })
  // 入库即挂新增审批：状态置审批中，下游下拉在通过前取不到
  return submitCreateApproval('customer', newCustomer, approver)
}

/**
 * 客户编辑校验（名称/税号唯一、客户经理必填且部门一致、合同约束、层级上限）
 * 抽出供审批两端共用：提交变更申请时先校验、审批通过写入时再校验一次（期间别的客户可能占了税号）
 */
function assertCustomerUpdatable(id, data) {
  // 字典页开启唯一性的字段：按提交后的完整记录对已有客户查重
  const merged = { ...mockCustomers.find((c) => c.id === id), ...data }
  if ('name' in data) assertCustomerNameUnique(data.name, id)
  if ('assignees' in data) {
    // 传入当前名单：已在名单里、后来才停用的人员不拦
    assertAssigneesExist(
      normalizeAssignees(data.assignees, merged.ownerId),
      mockCustomers.find((c) => c.id === id)?.assignees
    )
  }
  validateCustomerUniqueFields(merged, id)
  const current = mockCustomers.find((c) => c.id === id)
  assertOwnerUpdatable(current, data)
  // 合作客户且有未完成合同不可改回潜在客户：实时查合同，不读静态 hasContract 种子（新签合同不会回写它）
  if (
    current.customerStatus === 2 &&
    Number(data.customerStatus) === 1 &&
    getContractsByCustomerMock(id).some((c) => !CLOSED_CONTRACT_STATUSES.includes(c.status))
  ) {
    throw new Error('该客户有未完成合同，无法改为潜在客户')
  }
  // 带了 parentId 键（含清空成 null/undefined）才算改挂靠
  if ('parentId' in data) assertParentMovable(id, data.parentId)
  assertParentApproved(data.parentId)
}

/** 已结束的合同状态：作废/终止后不再算「未完成合同」 */
const CLOSED_CONTRACT_STATUSES = ['流程作废', '合同作废', '合同终止']

/** 客户层级上限 */
const MAX_CUSTOMER_LEVEL = 5

/**
 * 子树高度：只有自己为 1，每多一层下级 +1（visited 防脏数据成环死循环）
 * @param {number} id 客户 id
 */
function calcSubtreeHeight(id, visited = new Set()) {
  if (visited.has(id)) return 0
  visited.add(id)
  const children = mockCustomers.filter((c) => c.parentId === id)
  return 1 + Math.max(0, ...children.map((c) => calcSubtreeHeight(c.id, visited)))
}

/**
 * 挂靠调整校验：不能挂到自己或自己的下级（成环），且「新深度 + 子树高度 - 1」不超过上限
 * 只校验被移动节点自身深度会漏掉下级：A 带着三层下级挂到第 3 级下，下级就到了第 6 级
 */
function assertParentMovable(id, parentId) {
  if (parentId) {
    let cursor = mockCustomers.find((c) => c.id === parentId)
    const seen = new Set()
    while (cursor && !seen.has(cursor.id)) {
      if (cursor.id === id) throw new Error('上级客户不能是自身或其下级客户')
      seen.add(cursor.id)
      cursor = cursor.parentId ? mockCustomers.find((c) => c.id === cursor.parentId) : null
    }
  }
  const level = calcCustomerLevel(parentId)
  if (level + calcSubtreeHeight(id) - 1 > MAX_CUSTOMER_LEVEL) {
    throw new Error(`客户层级不得超过${MAX_CUSTOMER_LEVEL}级（含下级客户）`)
  }
}

/**
 * 挂靠或改名后同步下级：递归重算子孙 level，并把直接下级的 parentName 刷成现名
 * parentName/level 是落在记录上的派生值，上级改名或整棵子树移动后不同步就会静默过期
 */
function syncCustomerDescendants(id, visited = new Set()) {
  if (visited.has(id)) return
  visited.add(id)
  const self = mockCustomers.find((c) => c.id === id)
  if (!self) return
  mockCustomers.forEach((c) => {
    if (c.parentId !== id) return
    const before = { ...c }
    c.parentName = self.name
    c.level = self.level + 1
    // 联动回写：上级改名/改挂靠带动下级的上级名称与层级，无实际变化不记
    recordUpdate('customer', c.id, c.name, before, c, {
      keepEmpty: false,
      summary: `上级客户「${self.name}」变更，同步上级客户与客户层级`
    })
    syncCustomerDescendants(c.id, visited)
  })
}

/** 上级客户必须已审批通过：未生效的新客户不能被挂靠（与下游不可选同一口径） */
function assertParentApproved(parentId) {
  if (!parentId) return
  const parent = mockCustomers.find((c) => c.id === parentId)
  if (parent && !isApproved(parent)) throw new Error('上级客户尚未审批通过，不能被挂靠')
}

/**
 * 计算客户编辑生效后的记录（纯函数，不写回种子）
 * 抽出供写入与审批比对共用：变更申请判改动、列变更明细必须与真实写入同一口径，
 * 否则非国企信息的联动清空会让申请明细与通过后的结果对不上
 */
function mergeCustomerUpdate(current, data) {
  // 只要带了 parentId 键就算改挂靠（含清空成 null/undefined）：按 !== undefined 判断时，
  // 清空成 undefined 会被 ...data 写进记录，parentName/level 却保留旧值
  const parentChanged = 'parentId' in data
  const parentId = parentChanged ? (data.parentId ?? null) : current.parentId
  const parent = parentId ? mockCustomers.find((c) => c.id === parentId) : null
  // 类别改成国企（或清空类别）时清空非国企补充信息（服务端兜底，口径见 isSoeOrUnset）。
  // 这里按「本次生效的类别」判断而非 data.category：局部更新可能不带 category 键。
  // 非国企时不走 resolveNonSoeInfo——它按请求体取值，局部更新会把未传的键清成空串
  const nextCategory = data.category !== undefined ? data.category : current.category
  // 协同归属：展示文本是读取时派生的，不落库；带了 assignees 或换了主客户经理都要重新规范化
  // （主客户经理换成某个协同人员时，把他从协同归属里移除）
  const { assigneesText: _derived, ...body } = data
  const nextOwnerId = 'ownerId' in body ? body.ownerId : current.ownerId
  const assignees = normalizeAssignees(
    'assignees' in body ? body.assignees : current.assignees,
    nextOwnerId
  )
  const merged = {
    ...current,
    ...body,
    assignees,
    // 名称去首尾空格入库，与唯一性校验口径一致；只改空格不算改名（预览同口径，不会单为空格提审批）
    ...('name' in data ? { name: String(data.name ?? '').trim() } : {}),
    // 请求体碰了客户经理或部门相关键：姓名与所属部门一律按人员档案重取，不信请求体里的值（与新增同口径）。
    // 覆盖清空部门、伪造 ownerName/departmentName 等旁路写入；客户经理与部门都未传时保持原值
    ...(OWNER_DEPT_KEYS.some((k) => k in body) ? ownerArchiveOf(nextOwnerId) || {} : {}),
    ...(isSoeOrUnset(nextCategory) ? { ...EMPTY_NON_SOE_INFO } : {}),
    parentId,
    parentName: parentChanged ? (parent ? parent.name : '') : current.parentName,
    level: parentChanged ? calcCustomerLevel(parentId) : current.level
  }
  // 跨字段清空作用在合并后的记录上，不能按请求体算：局部更新的请求体里可能没有
  // taxClearanceStatus / soeProjectExperience，按它判会把记录上本来合法的附件/举例误清成空
  return { ...merged, ...pruneHiddenNonSoeFields(merged) }
}

/** 更新客户 */
export function updateCustomerMock(id, data) {
  const existing = mockCustomers.find((c) => c.id === Number(id))
  if (!existing) throw new Error('客户不存在')
  assertCurrentUserCanAccessData(existing.ownerId, '客户')
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  assertCustomerUpdatable(id, data)
  const current = mockCustomers[index]
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  mockCustomers[index] = {
    ...mergeCustomerUpdate(current, data),
    updateTime: nowDateTime()
  }
  // 记录编辑操作日志：after 传更新后的记录而不是请求体 data。
  // 登记的字段里 parentName 与 level 都是这里由 parentId 算出来的，请求体里没有这两个键，
  // diffFields 只遍历 after 自身的键，传 data 时「改了上级客户」整条日志不产生。
  // 未变更的字段两侧相等，diffFields 自行过滤，不会刷成全量。
  recordUpdate(
    'customer',
    id,
    mockCustomers[index].name,
    withAssigneesText(before),
    withAssigneesText(mockCustomers[index])
  )
  // 改名或改挂靠后同步下级的 parentName/level（审批通过回放也走这里）
  if (before.name !== mockCustomers[index].name || before.level !== mockCustomers[index].level) {
    syncCustomerDescendants(id)
  }
  return true
}

/**
 * 注册客户被引用检查（返回引用条数）：bidding.ts 已 import 本模块，反向 import 会反转 ESM 求值顺序
 * 撞 TDZ，故由对方注册。存储挂在函数声明自身（声明提升），对方在本模块体执行前注册也安全
 * @param {(customerId:number)=>number} fn 返回该客户被引用的条数
 */
export function registerCustomerRefChecker(fn) {
  registerCustomerRefChecker.checkers = registerCustomerRefChecker.checkers || []
  registerCustomerRefChecker.checkers.push(fn)
}

/**
 * 注册客户删除时的级联清理（如关键人）：customerKeyPerson 模块顶层调本模块列表函数，
 * 本模块反向 import 它会撞 TDZ，故由对方注册。存储挂在函数声明自身（声明提升），同 registerCustomerRefChecker
 * @param {(customerId:number)=>(()=>void)} fn 在客户记录移除后、客户删除日志写入前调用；
 *   必须返回撤销函数，后续步骤失败时调用它整体回滚（不返回则该步无法回滚，会留下半删数据）。
 *   前提：级联全程同步执行，且只 splice 子数据、不原地改元素字段（单元快照为浅拷贝）
 */
export function registerCustomerDeleteCascade(fn) {
  registerCustomerDeleteCascade.handlers = registerCustomerDeleteCascade.handlers || []
  registerCustomerDeleteCascade.handlers.push(fn)
}

/** 实时判断客户是否被商机/合同/招投标/线索/拜访引用（删除守卫用，不读静态 hasContract 种子） */
function isCustomerReferenced(id) {
  if (getContractsByCustomerMock(id).length) return true
  if (getOpportunitiesByCustomerMock(id).length) return true
  if (getCluesByCustomerMock(id).length) return true
  if (hasCrawlerPlatformForCustomerMock(id)) return true
  if (hasVisitsByCustomerMock(id)) return true
  return (registerCustomerRefChecker.checkers || []).some((fn) => Number(fn(id)) > 0)
}

/** 删除客户 */
export function deleteCustomerMock(id) {
  const existing = mockCustomers.find((c) => c.id === Number(id))
  if (!existing) throw new Error('客户不存在')
  // 删除权只看主客户经理的数据范围：协同人员/协同部门能查看但不能删，单独提示免得误以为看不到
  if (currentUserCanAccessCustomer(existing) && !currentUserCanAccessData(existing.ownerId)) {
    throw new Error('无权删除该客户')
  }
  assertCurrentUserCanAccessData(existing.ownerId, '客户')
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  // 名下有审批中的申请（客户/关键人/经营单元）不可删除，避免审批人对已删客户点通过
  assertNoPendingApprovalByCustomer(id)
  // 存在下级客户不可删除
  if (mockCustomers.some((c) => c.parentId === id)) {
    throw new Error('该客户存在下级客户，无法删除')
  }
  // 存在关联业务数据不可删除
  if (isCustomerReferenced(id)) {
    throw new Error('该客户存在关联业务记录或爬虫配置，无法删除')
  }
  // 经营单元下挂有交付项目不可删除（不级联删交付项目）
  const projectCount = countDeliveryProjectsByCustomerMock(id)
  if (projectCount) {
    throw new Error(`该客户的经营单元下有 ${projectCount} 个交付项目，请先解除关联`)
  }
  removeCustomerWithCascade(index)
  return true
}

/**
 * 删除客户本体 + 级联子数据 + 客户删除日志，整体成功或整体回滚（不会删一半）：
 * 每步登记撤销动作，任一步抛错按逆序撤销，并撤掉本次已写的级联日志后原样抛出
 */
function removeCustomerWithCascade(index) {
  const removed = mockCustomers[index]
  const id = removed.id
  const checkpoint = auditCheckpoint()
  const undos = []
  try {
    mockCustomers.splice(index, 1)
    undos.push(() => mockCustomers.splice(index, 0, removed))
    // 级联清理该客户下的经营单元与合同归属标记，避免留下悬空引用（有交付项目的已在守卫拦下）
    undos.push(snapshotUnitsForCustomerDelete())
    removeUnitsByCustomerMock(id)
    // 级联物理删除关键人等由对方模块注册的子数据（各自逐条记操作日志；返回撤销函数）
    for (const fn of registerCustomerDeleteCascade.handlers || []) {
      const undo = fn(id)
      if (typeof undo === 'function') undos.push(undo)
    }
    // 记录删除操作日志（必写；写失败同样整体回滚）
    recordAudit({
      entityType: 'customer',
      entityId: id,
      entityName: removed.name,
      action: 'delete',
      summary: `删除客户「${removed.name}」`,
      // 删除前数据留档：日志里可见被删掉的是什么数据
      data: removed
    })
  } catch (e) {
    // 逐个撤销、互不牵连：某步撤销自身出错也要继续撤后面的，否则最先登记的「恢复客户本体」会被跳过
    const undoErrors = []
    for (const undo of undos.reverse()) {
      try {
        undo()
      } catch (undoErr) {
        undoErrors.push(undoErr?.message || String(undoErr))
      }
    }
    rollbackAuditTo(checkpoint)
    const reason = e?.message || e
    if (undoErrors.length) {
      throw new Error(
        `删除客户失败：${reason}；部分撤销失败，数据可能不完整：${undoErrors.join('；')}`
      )
    }
    throw new Error(`删除客户失败，已撤销本次删除：${reason}`)
  }
}

/** 配置客户层级关系（设置上级客户） */
export function setCustomerParentMock(id, parentId) {
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  // 层级配置不走审批（前端当前无入口），但不能与审批口径冲突：
  // 在途变更期间改上级会被审批通过时的申请内容静默覆盖；未审批通过的客户不能被挂靠
  assertNoPendingApproval('customer', id)
  assertParentApproved(parentId)
  assertParentMovable(id, parentId)
  const level = calcCustomerLevel(parentId)
  const parent = parentId ? mockCustomers.find((c) => c.id === parentId) : null
  // 改写前拷贝，供日志出「上级客户 / 客户层级」前后值
  const before = { ...mockCustomers[index] }
  mockCustomers[index].parentId = parentId ?? null
  mockCustomers[index].parentName = parent ? parent.name : ''
  mockCustomers[index].level = level
  mockCustomers[index].updateTime = nowDateTime()
  syncCustomerDescendants(id)
  // 记录设置上级客户操作日志
  recordAudit({
    entityType: 'customer',
    entityId: id,
    entityName: mockCustomers[index].name,
    action: 'action',
    summary: parent ? `设置上级客户为「${parent.name}」` : '取消上级客户',
    before,
    after: mockCustomers[index]
  })
  return true
}

/**
 * 获取客户组织树（供层级选择/组织树查看）
 * 默认只含审批通过的客户（供下游选择）；客户全景等查看场景传 includePending 取全量
 */
export function getCustomerTreeMock(params = {}) {
  const map = new Map()
  const roots = []
  // query 传输会变字符串，按字符串判等
  const all = String(params?.includePending) === 'true'
  mockCustomers
    .filter((c) => all || isApproved(c))
    .forEach((c) => map.set(c.id, { ...withApprovalMeta('customer', c), children: [] }))
  map.forEach((node) => {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId).children.push(node)
    } else {
      roots.push(node)
    }
  })
  return roots
}

/** 获取客户下拉选项（供商机/合同/招投标引用） */
export function getCustomerOptionsMock(params: { keyword?: unknown; limit?: unknown } = {}) {
  // 只给审批通过的客户：审批中/已驳回的新客户尚未生效，不能被商机/合同/线索引用
  // industryLine 供招投标「所属客户」选中后即时带出行业线
  // keyword/limit 供筛选栏远程搜索：按名称模糊匹配，limit 只接受正整数，非法值视为不限制
  const keyword = typeof params.keyword === 'string' ? params.keyword.trim() : ''
  const limit = Number(params.limit)
  let list = mockCustomers.filter(isApproved)
  if (keyword) list = list.filter((c) => (c.name || '').includes(keyword))
  if (Number.isInteger(limit) && limit > 0) list = list.slice(0, limit)
  return list.map((c) => ({
    id: c.id,
    name: c.name,
    level: c.level,
    customerGrade: c.customerGrade || '',
    industryLine: c.industryLine || ''
  }))
}

// 客户审批适配器：变更申请比对与审批通过后的写入都走这里，写入复用 updateCustomerMock 的全部校验
registerApprovalTarget('customer', {
  all: () => mockCustomers,
  find: (id) => mockCustomers.find((c) => c.id === id),
  customerIdOf: (c) => c.id,
  // 与写入共用 mergeCustomerUpdate：parentName/level 派生与非国企联动清空都按真实写入口径
  // 两侧补协同归属展示文本：变更明细（diffFields）靠它出「协同归属: A → A、B」一行；
  // 文本由 assignees 派生，判改动时与 assignees 同进同退，不会单独制造改动
  preview: (c, data) => ({
    before: withAssigneesText(c),
    after: withAssigneesText(mergeCustomerUpdate(c, data))
  }),
  // 新增审批单回显：补协同归属展示文本（记录只存 id）
  view: (c) => withAssigneesText(c),
  validateCreateApproval: (c) => assertApprovedTaxAvailable(c.taxNumber, c.id),
  validate: (c, data) => assertCustomerUpdatable(c.id, data),
  apply: (id, data) => updateCustomerMock(id, data)
})

// 审批演示种子：新增审批（46-50）+ 变更审批（存量客户），审批人均为默认审批人（超管）
seedCustomerApprovals('customer', [
  { targetId: 50, action: 'create', submitterId: 3, submitTime: '2026-11-06 08:50:00' },
  { targetId: 47, action: 'create', submitterId: 4, submitTime: '2026-11-05 14:15:00' },
  { targetId: 46, action: 'create', submitterId: 3, submitTime: '2026-11-04 09:40:00' },
  {
    targetId: 48,
    action: 'create',
    submitterId: 5,
    submitTime: '2026-11-03 10:05:00',
    status: '已驳回',
    comment: '税号与营业执照不一致，请核对后重新提交',
    handleTime: '2026-11-03 15:20:00'
  },
  {
    targetId: 49,
    action: 'create',
    submitterId: 6,
    submitTime: '2026-10-28 16:30:00',
    status: '审批通过',
    comment: '同意',
    handleTime: '2026-10-29 09:10:00'
  },
  {
    targetId: 20,
    action: 'update',
    submitterId: 3,
    submitTime: '2026-11-05 10:30:00',
    payload: { customerGrade: 'A', remark: '年度战略合作客户，研发中心扩编带来外包需求' }
  },
  {
    targetId: 27,
    action: 'update',
    submitterId: 4,
    submitTime: '2026-11-04 16:45:00',
    payload: { address: '江苏省苏州市姑苏区干将西路1288号设计大厦' }
  },
  {
    targetId: 33,
    action: 'update',
    submitterId: 5,
    submitTime: '2026-11-02 11:20:00',
    payload: { hrServiceDemand: '灵活用工 15 人，按月结算', budgetInfo: '年度预算约 40 万元' }
  },
  {
    targetId: 24,
    action: 'update',
    submitterId: 6,
    submitTime: '2026-10-25 09:00:00',
    status: '审批通过',
    payload: { remark: '设备采购意向客户' },
    comment: '同意',
    handleTime: '2026-10-25 14:30:00'
  },
  {
    targetId: 31,
    action: 'update',
    submitterId: 8,
    submitTime: '2026-10-30 13:40:00',
    status: '已驳回',
    payload: { customerGrade: 'C' },
    comment: '该客户本年度有在执行合同，不宜下调等级',
    handleTime: '2026-10-30 17:05:00'
  }
])

/**
 * 获取客户详情聚合数据（基本信息 + 关联商机/合同/拜访/下级客户）
 * 关联数据按 customerId 精确匹配组装
 */
export function getCustomerRelationsMock(id) {
  const customer = mockCustomers.find((c) => c.id === id)
  if (!customer) throw new Error('客户不存在')
  // 详情及各分区与列表同一数据范围：越权直接拒绝，不能只挡关键人/经营单元分区
  assertCurrentUserCanAccessCustomer(customer)

  // 关联商机：列展示 编号/名称/地区/来源/创建时间/状态（阶段），来源编码预转文案
  const opportunities = getOpportunitiesByCustomerMock(id).map((o) => ({
    id: o.id,
    code: o.code,
    name: o.name,
    region: o.businessRegion || '',
    source: opportunitySourceMap[o.source] || '',
    stage: o.stage,
    createTime: o.createTime,
    // 移动端关联商机卡片与商机列表同款：客户名 / 金额 / 转化状态 / 负责人 / 下次跟进 / 作废原因
    customerName: o.customerName || '',
    budget: o.budget,
    convertStatus: o.convertStatus,
    ownerName: o.ownerName || '',
    assignStatus: o.assignStatus,
    nextFollowTime: o.nextFollowTime || '',
    voidReason: o.voidReason || ''
  }))
  // 关联线索：列展示 编号/名称/地区/来源/创建时间/状态（分配状态），地区路径拼接、来源类型转文案
  const clues = getCluesByCustomerWithDerivedMock(id).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.customerName,
    region: formatClueRegion(c.regionPath),
    source: clueSourceTypeMap[c.sourceType] || '',
    assignStatus: c.assignStatus,
    createTime: c.createTime,
    // 移动端关联线索卡片与线索列表同款：状态 chip / 负责人 / 最近跟进；标题取当前客户名，不冗余投影客户单位名
    ownerId: c.ownerId ?? null,
    ownerName: c.ownerName || '',
    validStatus: c.validStatus,
    converted: Boolean(c.converted),
    convertApprovalStatus: c.convertApprovalStatus ?? null,
    recentFollowTime: c.recentFollowTime || '',
    // 原始字段直出，移动端用与线索列表相同的 clueTitle / clueRegion / sourceTypeMap 渲染，保证文案一致
    customerName: c.customerName || '',
    regionPath: c.regionPath,
    sourceType: c.sourceType
  }))
  // 合同状态、归档状态列与合同列表同口径：状态标签 + 在审流程标记、扫描件/原件归档标签，
  // 故一并带出 pendingAction 与 archiveScan/archiveOriginal
  const contracts = getContractsByCustomerMock(id).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    amount: c.amount,
    status: c.status,
    pendingAction: c.pendingAction ?? null,
    archiveScan: c.archiveScan ?? null,
    archiveOriginal: c.archiveOriginal ?? null
  }))
  // 关联招投标：按项目所属客户匹配，列展示 编号/名称/项目状态/投标负责人/投标截止时间/投标结果/创建时间
  // 投标结果取招投标侧派生值（withBiddingOwnerCode 已算好），列编排有该列，漏传则整列恒显示「—」
  const biddings = getBiddingsByCustomerMock(id).map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    ownerName: b.ownerName || '',
    bidDeadline: b.bidDeadline || '',
    // 项目状态列显示立项审批状态，作废由页面按 voided 显示「项目作废」
    approvalStatus: b.approvalStatus || '',
    voided: Boolean(b.voided),
    bidResult: b.bidResult || '',
    createTime: b.createTime
  }))
  const subCustomers = mockCustomers
    .filter((candidate) => candidate.parentId === id)
    .map(toRelatedCustomer)
  const parentCustomers = collectParentChain(customer)
  const now = new Date()
  const visits = getVisitsByCustomerMock(id).map((v) => ({
    id: v.id,
    code: v.code,
    visitDate: v.visitDate,
    applicant: v.applicant,
    visibility: v.visibility ?? 'superiors',
    canChangeVisibility: v.canChangeVisibility,
    // 当前登录人能否编辑/删除该拜访（仅申请人本人，上级与待办负责人只读）
    canEdit: v.canEdit,
    keyContact: v.keyContact,
    visitMethod: v.visitMethod,
    communication: v.communication,
    overdue: hasOverdueVisitTodos(v.todoList || [], now),
    // 带出待办清单（含反馈结果），供客户档案拜访 Tab 展示
    todoList: (v.todoList || []).map((t) => ({
      ...t,
      dueDate: getVisitTodoDeadline(t.dueDate),
      overdue: isTaskOverdue(getVisitTodoDeadline(t.dueDate), t.status, now)
    }))
  }))
  return {
    // 补关联实体编号（上级客户编号/部门编码/客户经理工号）：详情抽屉的 #append 直接读这三个
    // 派生字段，不补会恒显 '-'
    customer: withCustomerParentCode(customer),
    opportunities,
    clues,
    contracts,
    biddings,
    visits,
    subCustomers,
    parentCustomers
  }
}

/**
 * 客户档案 → 关联列表精简投影（上级/下级客户列共用同一批字段）
 * 不在当前登录人数据范围内的客户只给名称（其余列置空、accessible=false），页面据此不给打开详情
 * @param c 客户记录
 */
function toRelatedCustomer(c) {
  if (!currentUserCanAccessCustomer(c)) {
    // 键保留齐全：列编排按键取值，缺键会让整列错位；空值由表格统一显示「-」
    return {
      id: c.id,
      code: '',
      name: c.name,
      industryLine: '',
      customerStatus: null,
      customerGrade: '',
      ownerName: '',
      ownerCode: '',
      accessible: false
    }
  }
  return {
    accessible: true,
    id: c.id,
    code: c.code,
    name: c.name,
    industryLine: c.industryLine,
    customerStatus: c.customerStatus,
    customerGrade: c.customerGrade,
    ownerName: c.ownerName,
    // 负责人工号：与 ownerName 成对，按该客户当前 ownerId 从用户档案实时反查
    ownerCode: getUserCodeByIdMock(c.ownerId)
  }
}

/**
 * 逐级上溯收集上级客户链路（由近到远）
 *
 * 客户层级上限 5 级（calcCustomerLevel 把关），但种子数据与历史 setParent 都改得动
 * parentId，故仍带访问过的 id 集合兜底：万一出现环形挂靠，这里会停在重复节点而不是死循环。
 *
 * @param customer 起始客户记录
 * @returns 上级客户精简信息数组，无上级时为空数组
 */
function collectParentChain(customer) {
  const chain = []
  const visited = new Set([customer.id])
  let cursor = customer
  while (cursor?.parentId && !visited.has(cursor.parentId)) {
    visited.add(cursor.parentId)
    const parent = mockCustomers.find((c) => c.id === cursor.parentId)
    if (!parent) break
    chain.push(toRelatedCustomer(parent))
    cursor = parent
  }
  return chain
}

// 附件类字段补登记中文名：引擎对对象数组按 name 拼接显示，不登记则上传/删除附件不进日志
// （中文名：无欠税证明附件取 dict/fields/customer.ts，附件取客户编辑表单 label）
registerEntityFields('customer', {
  // 只登记展示文本不登记 assignees：后者是 {type,id} 数组，登记了日志只能显示 JSON，且同一变更出两行
  assigneesText: '协同归属',
  deliveryOwnerNames: '交付负责人',
  attachments: '附件',
  taxClearanceFiles: '无欠税证明附件'
})

// ==================== 操作日志基线登记 ====================
// 客户无独立创建人字段，创建人按客户经理（ownerName）计
/**
 * 按客户档案的状态字段反推创建之后的历史动作链。
 *
 * 客户档案的可反推信息比线索/商机少：只有 customerStatus（1 潜在 / 2 合作）
 * 与负责人归属两项状态。不硬造「更新过资料」这类无字段支撑的动作。
 *
 * @param c 客户记录
 * @returns 按时间先后排列的历史动作
 */
function deriveCustomerHistory(c) {
  const acts = []
  // 操作人口径：负责人归属由管理员指派，状态转化由负责人推动
  const ADMIN = '超级管理员'
  // 1. 负责人归属（种子客户均有 ownerId）
  if (c.ownerName) {
    acts.push({
      action: 'assign',
      operator: ADMIN,
      summary: `分配客户负责人为「${c.ownerName}」`
    })
  }
  // 2. 潜在客户(1) → 合作客户(2) 的转化
  if (Number(c.customerStatus) === 2) {
    acts.push({
      action: 'status',
      operator: c.ownerName || ADMIN,
      summary: '客户状态由「潜在客户」变更为「合作客户」'
    })
  }
  return acts
}

registerAuditBaseline('customer', {
  records: () => mockCustomers,
  id: (c) => c.id,
  name: (c) => c.name,
  operator: (c) => c.ownerName,
  time: (c) => c.createTime,
  // 演示数据的 customerStatus/负责人是写死的终态，按状态反推补齐历史动作
  derive: (c) => deriveCustomerHistory(c),
  // customerStatus 与 ownerName 的变迁由 derive 的状态变更/分配日志承载，不重复进创建快照
  snapshotExclude: ['customerStatus', 'ownerName']
})

// 操作日志读取守卫（3.5.1 通用规则）：与客户详情同口径（主客户经理数据范围 + 协同归属）；
// 已删除的客户按删除前快照判定
registerAuditReadGuard('customer', (id) =>
  currentUserCanAccessCustomer(
    mockCustomers.find((c) => c.id === Number(id)) || getDeletedAuditRecord('customer', id)
  )
)
