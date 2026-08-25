// @ts-nocheck
/**
 * 客户管理 Mock 数据（客户档案）
 * 字段与页面消费保持一致（重构后新字段）：
 * - 客户：id/customerStatus/name/shortName/customerCode/taxNumber/category/customerType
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

import { stampBizCode, nextBizCode } from './bizCode'
import { getOpportunitiesByCustomerMock } from './opportunity'
import { getContractsByCustomerMock } from './contract'
import { getVisitsByCustomerMock } from './visit'
import { getCluesByCustomerMock } from './clue'
import { recordAudit, recordUpdate } from './auditLog'
import { getFirstLetters } from '@/utils/pinyin'
// 关联商机/线索列展示需将来源编码、地区路径预转为文案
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
    contactPerson: '张伟',
    contactPhone: '13800138001',
    contactEmail: 'zhangwei@sinopec.com',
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
    contactPerson: '李强',
    contactPhone: '13800138002',
    contactEmail: 'liqiang@sinopec.com',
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
    contactPerson: '王芳',
    contactPhone: '13800138003',
    contactEmail: 'wangfang@sgcc.com',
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
    contactPerson: '陈明',
    contactPhone: '13800138004',
    contactEmail: 'chenming@sipark.com',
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
    contactPerson: '赵丽',
    contactPhone: '13800138005',
    contactEmail: 'zhaoli@zhilian.com',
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
    contactPerson: '孙建国',
    contactPhone: '13800138006',
    contactEmail: 'sunjg@sinopec.com',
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
    contactPerson: '刘志远',
    contactPhone: '13800138007',
    contactEmail: 'liuzy@yanchang.com',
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
    contactPerson: '周敏',
    contactPhone: '13800138008',
    contactEmail: 'zhoumin@cnooc.com',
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
    contactPerson: '郑海涛',
    contactPhone: '13800138009',
    contactEmail: 'zhenght@sgcc.com',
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
    contactPerson: '黄志强',
    contactPhone: '13800138010',
    contactEmail: 'huangzq@csg.cn',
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
    contactPerson: '马丽华',
    contactPhone: '13800138011',
    contactEmail: 'malh@chng.com.cn',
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
    contactPerson: '徐光明',
    contactPhone: '13800138012',
    contactEmail: 'xugm@cdt.com.cn',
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
    contactPerson: '田晓东',
    contactPhone: '13800138013',
    contactEmail: 'tianxd@zhongkesoft.com',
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
    contactPerson: '何静',
    contactPhone: '13800138014',
    contactEmail: 'hejing@tfcloud.com',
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
    contactPerson: '林伟东',
    contactPhone: '13800138015',
    contactEmail: 'linwd@qhshuke.com',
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
    contactPerson: '谭建华',
    contactPhone: '13800138016',
    contactEmail: 'tanjh@crrc.com',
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
    contactPerson: '曾丽娟',
    contactPhone: '13800138017',
    contactEmail: 'zenglj@gtld.com',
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
    contactPerson: '许文斌',
    contactPhone: '13800138018',
    contactEmail: 'xuwb@cmport.com',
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
    contactPerson: '沈国庆',
    contactPhone: '13800138019',
    contactEmail: 'shengq@icbc.com.cn',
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
    contactPerson: '罗清',
    contactPhone: '13800138020',
    contactEmail: 'luoqing@pingan.com',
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
    contactPerson: '章丽萍',
    contactPhone: '13800138021',
    contactEmail: 'zhanglp@hzucb.com',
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
    contactPerson: '贺永强',
    contactPhone: '13800138022',
    contactEmail: 'heyq@sany.com.cn',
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
    contactPerson: '姜卫国',
    contactPhone: '13800138023',
    contactEmail: 'jiangwg@weichai.com',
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
    contactPerson: '范志刚',
    contactPhone: '13800138024',
    contactEmail: 'fanzg@haitian.com',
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
    contactPerson: '邓建平',
    contactPhone: '13800138025',
    contactEmail: 'dengjp@cscec3b.com',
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
    contactPerson: '袁立军',
    contactPhone: '13800138026',
    contactEmail: 'yuanlj@crcc.cn',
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
    contactPerson: '汪敏',
    contactPhone: '13800138027',
    contactEmail: 'wangmin@szjg.com',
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
    contactPerson: '柏松',
    contactPhone: '13800138028',
    contactEmail: 'baisong@sgcc.com',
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
    contactPerson: '康乐',
    contactPhone: '13800138029',
    contactEmail: 'kangle@lzsh.com',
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
    contactPerson: '钱程',
    contactPhone: '13800138030',
    contactEmail: 'qiancheng@hfzhjt.com',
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
    contactPerson: '于海波',
    contactPhone: '13800138031',
    contactEmail: 'yuhb@tld.com.cn',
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
    contactPerson: '钟明辉',
    contactPhone: '13800138032',
    contactEmail: 'zhongmh@longi.com',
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
    contactPerson: '梁俊',
    contactPhone: '13800138033',
    contactEmail: 'liangjun@gzxwkj.com',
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
    contactPerson: '汤海峰',
    contactPhone: '13800138034',
    contactEmail: 'tanghf@sinopec.com',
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
    contactPerson: '严振东',
    contactPhone: '13800138035',
    contactEmail: 'yanzd@xcmg.com',
    address: '江苏省徐州市经开区驼龙山路26号',
    ownerId: 1,
    ownerName: '超级管理员',
    remark: '设备远程运维平台成交客户',
    hasContract: true,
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
    contactPerson: ['周敏', '吴强', '郑洁', '冯磊', '蒋欣'][index % 5],
    contactPhone: `1391000${String(index + 360).padStart(4, '0')}`,
    contactEmail: `contact${index + 36}@crm-demo.example.com`,
    ownerId: (index % 5) + 1,
    ownerName: ['超级管理员', '张伟', '李娜', '王强', '陈晨'][index % 5],
    remark: `2026年度区域重点客户场景${index + 1}`,
    hasContract: index % 3 === 0,
    createTime: `2026-0${(index % 6) + 1}-${String((index % 20) + 1).padStart(2, '0')} 09:30:00`,
    updateTime: '2026-07-10 09:00:00'
  }))
)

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
  '联通', '电信', '移动', '铁塔', '邮政',
  '金融保险', '交通运输', '中小聚类', '商贸流通', '能源石化'
]
// 旧 4 值状态 → 新 2 值：潜在(1)/流失(4)→潜在(1)；意向(2)/成交(3)→合作(2)
function migrateStatus(old) {
  return old === 2 || old === 3 ? 2 : 1
}
// 旧 4 值来源 → 新 8 值：爬虫→线上获取(6)、自主→主动陌拜(2)、转介绍→老客户推荐(3)、渠道→合作渠道推荐(4)
const SOURCE_MIGRATE = { 1: 6, 2: 2, 3: 3, 4: 4 }
const CATEGORY_LIST = ['国企', '民营', '非法人']
const CUSTOMER_TYPE_LIST = ['全国级', '省级', '地市级', '县级', '乡镇级']

// 已用编码集合，保证规范化阶段客户编码唯一
const usedCodes = new Set()
/** 生成唯一客户编码：简称拼音首字母，冲突时追加序号 */
function genCustomerCode(shortName) {
  const base = getFirstLetters(shortName) || 'KH'
  let code = base
  let i = 1
  while (usedCodes.has(code)) {
    code = `${base}${i++}`
  }
  usedCodes.add(code)
  return code
}

/** 将旧字段种子对象原地转换为新字段结构 */
function normalizeCustomer(c, index) {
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
    customerCode: genCustomerCode(shortName),
    // 用原信用代码推导税号（原型演示，保持唯一）
    taxNumber: c.creditCode || `TAX${String(c.id).padStart(6, '0')}`,
    category: CATEGORY_LIST[index % CATEGORY_LIST.length],
    customerType: CUSTOMER_TYPE_LIST[index % CUSTOMER_TYPE_LIST.length],
    province,
    city,
    address: c.address || '',
    industryLine: INDUSTRY_TO_LINE[c.industry] || '中小聚类',
    parentId: c.parentId ?? null,
    parentName: c.parentName || '',
    level: c.level,
    departmentId: null,
    departmentName: '',
    ownerId: c.ownerId ?? 1,
    ownerName: c.ownerName || '超级管理员',
    customerGrade: c.customerGrade || defaultGradeByScale(c.scale),
    source: SOURCE_MIGRATE[c.source] || 8,
    hrServiceDemand: '',
    budgetInfo: '',
    competitionInfo: '',
    cooperationInfo: '',
    attachments: [],
    remark: c.remark || '',
    hasContract: c.hasContract,
    createTime: c.createTime,
    updateTime: c.updateTime
  }
}

// 原地规范化：转换后 mockCustomers 各项均为新字段结构
mockCustomers.splice(0, mockCustomers.length, ...mockCustomers.map(normalizeCustomer))

// 业务编号补齐（KH-年月-流水-校验位）：与 customerCode（拼音简称）是两个字段，前者标识记录、后者供人工速记
stampBizCode(mockCustomers, 'customer')

let nextCustomerId = 46

// 行业线字典（供筛选/表单下拉，替换旧 INDUSTRY_OPTIONS）
export const INDUSTRY_LINE_OPTIONS = NEW_INDUSTRY_LINES

// ==================== 客户 Mock 函数 ====================

/** 获取客户列表（分页） */
export function getCustomerListMock(params = {}) {
  const {
    name,
    taxNumber,
    industryLine,
    category,
    customerType,
    customerStatus,
    customerGrade,
    source,
    ownerId,
    parentName,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  let filtered = [...mockCustomers]
  if (name) filtered = filtered.filter((c) => c.name.includes(name))
  if (taxNumber) filtered = filtered.filter((c) => c.taxNumber === taxNumber)
  if (industryLine) filtered = filtered.filter((c) => c.industryLine === industryLine)
  if (category) filtered = filtered.filter((c) => c.category === category)
  if (customerType) filtered = filtered.filter((c) => c.customerType === customerType)
  if (customerStatus) filtered = filtered.filter((c) => c.customerStatus === Number(customerStatus))
  if (customerGrade) filtered = filtered.filter((c) => c.customerGrade === customerGrade)
  if (source) filtered = filtered.filter((c) => c.source === Number(source))
  if (ownerId) filtered = filtered.filter((c) => c.ownerId === Number(ownerId))
  if (parentName) filtered = filtered.filter((c) => c.parentName.includes(parentName))
  if (startTime) filtered = filtered.filter((c) => c.createTime >= startTime)
  if (endTime) filtered = filtered.filter((c) => c.createTime <= endTime + ' 23:59:59')
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 获取客户详情 */
export function getCustomerDetailMock(id) {
  const customer = mockCustomers.find((c) => c.id === id)
  if (!customer) throw new Error('客户不存在')
  return customer
}

/** 计算客户层级深度 */
function calcCustomerLevel(parentId) {
  if (!parentId) return 1
  const parent = mockCustomers.find((c) => c.id === parentId)
  return parent ? parent.level + 1 : 1
}

/** 新增客户 */
export function addCustomerMock(data) {
  // 客户税号唯一性校验
  if (data.taxNumber && mockCustomers.some((c) => c.taxNumber === data.taxNumber)) {
    throw new Error('该客户税号已存在，请检查')
  }
  // 客户编码唯一性校验（若未传由简称拼音首字母生成）
  const customerCode = data.customerCode || genCustomerCode(data.shortName || data.name || '')
  if (mockCustomers.some((c) => c.customerCode === customerCode)) {
    throw new Error('该客户编码已存在，请检查')
  }
  const parent = data.parentId ? mockCustomers.find((c) => c.id === data.parentId) : null
  const level = calcCustomerLevel(data.parentId)
  if (level > 5) throw new Error('客户层级不得超过5级')
  const customerId = nextCustomerId++
  const createdAt = new Date().toLocaleString('zh-CN')
  const newCustomer = {
    id: customerId,
    code: nextBizCode('customer', customerId, createdAt),
    customerStatus: data.customerStatus ?? 1,
    name: data.name || '',
    shortName: data.shortName || '',
    customerCode,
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
    departmentId: data.departmentId ?? null,
    departmentName: data.departmentName || '',
    ownerId: data.ownerId ?? 1,
    ownerName: data.ownerName || '超级管理员',
    customerGrade: data.customerGrade || 'C',
    source: data.source ?? 8,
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
    summary: `新增客户「${newCustomer.name}」`
  })
  return newCustomer
}

/** 更新客户 */
export function updateCustomerMock(id, data) {
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  // 客户税号唯一性校验（排除自身）
  if (
    data.taxNumber &&
    mockCustomers.some((c) => c.taxNumber === data.taxNumber && c.id !== id)
  ) {
    throw new Error('该客户税号已存在，请检查')
  }
  // 客户编码唯一性校验（排除自身）
  if (
    data.customerCode &&
    mockCustomers.some((c) => c.customerCode === data.customerCode && c.id !== id)
  ) {
    throw new Error('该客户编码已存在，请检查')
  }
  const current = mockCustomers[index]
  // 合作客户且有未完成合同不可改回潜在客户
  if (current.customerStatus === 2 && current.hasContract && Number(data.customerStatus) === 1) {
    throw new Error('该客户有未完成合同，无法改为潜在客户')
  }
  const parent = data.parentId ? mockCustomers.find((c) => c.id === data.parentId) : null
  const level = data.parentId !== undefined ? calcCustomerLevel(data.parentId) : current.level
  if (level > 5) throw new Error('客户层级不得超过5级')
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  mockCustomers[index] = {
    ...current,
    ...data,
    parentName: data.parentId !== undefined ? (parent ? parent.name : '') : current.parentName,
    level,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('customer', id, mockCustomers[index].name, before, data)
  return true
}

/** 删除客户 */
export function deleteCustomerMock(id) {
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  // 存在下级客户不可删除
  if (mockCustomers.some((c) => c.parentId === id)) {
    throw new Error('该客户存在下级客户，无法删除')
  }
  // 存在关联业务数据不可删除
  if (mockCustomers[index].hasContract) {
    throw new Error('该客户存在关联的商机/合同/招投标项目，无法删除')
  }
  const removed = mockCustomers[index]
  mockCustomers.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'customer',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除客户「${removed.name}」`
  })
  return true
}

/** 配置客户层级关系（设置上级客户） */
export function setCustomerParentMock(id, parentId) {
  const index = mockCustomers.findIndex((c) => c.id === id)
  if (index === -1) throw new Error('客户不存在')
  const level = calcCustomerLevel(parentId)
  if (level > 5) throw new Error('客户层级不得超过5级')
  const parent = parentId ? mockCustomers.find((c) => c.id === parentId) : null
  mockCustomers[index].parentId = parentId ?? null
  mockCustomers[index].parentName = parent ? parent.name : ''
  mockCustomers[index].level = level
  mockCustomers[index].updateTime = new Date().toLocaleString('zh-CN')
  // 记录设置上级客户操作日志
  recordAudit({
    entityType: 'customer',
    entityId: id,
    entityName: mockCustomers[index].name,
    action: 'action',
    summary: parent ? `设置上级客户为「${parent.name}」` : '取消上级客户'
  })
  return true
}

/** 获取客户组织树（供层级选择/组织树查看） */
export function getCustomerTreeMock() {
  const map = new Map()
  const roots = []
  mockCustomers.forEach((c) => map.set(c.id, { ...c, children: [] }))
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
export function getCustomerOptionsMock() {
  return mockCustomers.map((c) => ({ id: c.id, name: c.name, level: c.level }))
}

/**
 * 获取客户详情聚合数据（基本信息 + 关联商机/合同/拜访/下级客户）
 * 关联数据按 customerId 精确匹配组装
 */
export function getCustomerRelationsMock(id) {
  const customer = mockCustomers.find((c) => c.id === id)
  if (!customer) throw new Error('客户不存在')

  // 关联商机：列展示 编号/名称/地区/来源/创建时间/状态（阶段），来源编码预转文案
  const opportunities = getOpportunitiesByCustomerMock(id).map((o) => ({
    id: o.id,
    code: o.code,
    name: o.name,
    region: o.businessRegion || '',
    source: opportunitySourceMap[o.source] || '',
    stage: o.stage,
    createTime: o.createTime
  }))
  // 关联线索：列展示 编号/名称/地区/来源/创建时间/状态（分配状态），地区路径拼接、来源类型转文案
  const clues = getCluesByCustomerMock(id).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.customerName,
    region: formatClueRegion(c.regionPath),
    source: clueSourceTypeMap[c.sourceType] || '',
    assignStatus: c.assignStatus,
    createTime: c.createTime
  }))
  const contracts = getContractsByCustomerMock(id).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    amount: c.amount,
    signDate: c.signDate,
    status: c.status
  }))
  const visits = getVisitsByCustomerMock(id).map((v) => ({
    id: v.id,
    code: v.code,
    visitDate: v.visitDate,
    applicant: v.applicant,
    keyContact: v.keyContact,
    visitMethod: v.visitMethod,
    communication: v.communication,
    // 带出待办清单（含反馈结果），供客户档案拜访 Tab 展示
    todoList: (v.todoList || []).map((t) => ({ ...t }))
  }))
  const subCustomers = mockCustomers
    .filter((c) => c.parentId === id)
    .map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      industryLine: c.industryLine,
      customerStatus: c.customerStatus,
      ownerName: c.ownerName
    }))

  return { customer, opportunities, clues, contracts, visits, subCustomers }
}
