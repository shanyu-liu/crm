// @ts-nocheck
/**
 * 数据字典 Mock 数据
 * 覆盖：字典分类、字典项、枚举映射三类实体的增删改查
 * 列表返回统一结构 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册字典分类实体的审计字段中文名（含启用/停用状态枚举）
registerEntityFields(
  'dictDefinition',
  {
    dictCode: '字典编码',
    dictName: '字典名称',
    module: '所属模块',
    status: '状态',
    remark: '备注'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// 注册字典项实体的审计字段中文名
registerEntityFields(
  'dictItem',
  {
    dictCode: '所属字典',
    itemCode: '字典项编码',
    itemName: '字典项名称',
    orderNum: '排序号',
    parentItemId: '上级字典项',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// 注册枚举映射实体的审计字段中文名
registerEntityFields(
  'dictMapping',
  {
    mappingName: '映射名称',
    parentDictCode: '上级字典',
    childDictCode: '下级字典',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// ==================== 字典分类数据 ====================
export const mockDictDefinitions = [
  {
    id: 1,
    dictCode: 'customer_category',
    dictName: '客户大类',
    module: '客户管理',
    isSystem: 1,
    status: 1,
    remark: '客户按行业属性划分的大类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2,
    dictCode: 'customer_sub_category',
    dictName: '客户小类',
    module: '客户管理',
    isSystem: 1,
    status: 1,
    remark: '隶属客户大类的细分小类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 3,
    dictCode: 'project_type',
    dictName: '项目类型',
    module: '招投标管理',
    isSystem: 1,
    status: 1,
    remark: '招投标项目类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 4,
    dictCode: 'contract_type',
    dictName: '合同类型',
    module: '合同管理',
    isSystem: 1,
    status: 1,
    remark: '合同分类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 5,
    dictCode: 'delivery_business',
    dictName: '交付业务类别',
    module: '合同管理',
    isSystem: 1,
    status: 1,
    remark: '合同交付业务类别',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 6,
    dictCode: 'business_type',
    dictName: '业务类型',
    module: '合同管理',
    isSystem: 1,
    status: 1,
    remark: '交付业务类别下的具体业务类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 7,
    dictCode: 'invoice_type',
    dictName: '发票类型',
    module: '合同管理',
    isSystem: 1,
    status: 1,
    remark: '开票发票类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 8,
    dictCode: 'license_type',
    dictName: '证照类型',
    module: '招投标管理',
    isSystem: 0,
    status: 1,
    remark: '企业资信库证照类型',
    createTime: '2024-06-10 14:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 9,
    dictCode: 'material_type',
    dictName: '资料类型',
    module: '招投标管理',
    isSystem: 0,
    status: 0,
    remark: '标书材料资料类型（已停用）',
    createTime: '2024-06-10 14:00:00',
    updateTime: '2025-05-01 09:00:00'
  },
  {
    id: 10,
    dictCode: 'opportunity_source',
    dictName: '商机来源',
    module: '商机管理',
    isSystem: 1,
    status: 1,
    remark: '商机线索的来源渠道',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 11,
    dictCode: 'opportunity_stage',
    dictName: '商机阶段',
    module: '商机管理',
    isSystem: 1,
    status: 1,
    remark: '商机推进的阶段划分',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 12,
    dictCode: 'notify_channel',
    dictName: '通知渠道',
    module: '系统配置',
    isSystem: 0,
    status: 1,
    remark: '系统消息通知的下发渠道',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]

// ==================== 字典项数据（dictCode 关联所属字典）====================
export const mockDictItems = [
  // 客户大类
  {
    id: 101,
    dictCode: 'customer_category',
    itemCode: 'energy',
    itemName: '能源化工',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-01-05 09:10:00'
  },
  {
    id: 102,
    dictCode: 'customer_category',
    itemCode: 'power',
    itemName: '电力能源',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-01-05 09:10:00'
  },
  {
    id: 103,
    dictCode: 'customer_category',
    itemCode: 'it',
    itemName: '信息技术',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-01-05 09:10:00'
  },
  {
    id: 104,
    dictCode: 'customer_category',
    itemCode: 'transport',
    itemName: '交通运输',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-10-05 09:10:00'
  },
  {
    id: 105,
    dictCode: 'customer_category',
    itemCode: 'finance',
    itemName: '金融保险',
    orderNum: 5,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-01-05 09:10:00'
  },
  {
    id: 106,
    dictCode: 'customer_category',
    itemCode: 'manufacture',
    itemName: '装备制造',
    orderNum: 6,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:10:00',
    updateTime: '2024-01-05 09:10:00'
  },
  // 客户小类（上级为客户大类）
  {
    id: 121,
    dictCode: 'customer_sub_category',
    itemCode: 'oil_gas',
    itemName: '石油天然气',
    orderNum: 1,
    parentItemId: 101,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-01-05 09:12:00'
  },
  {
    id: 122,
    dictCode: 'customer_sub_category',
    itemCode: 'coal_chem',
    itemName: '煤化工',
    orderNum: 2,
    parentItemId: 101,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-01-05 09:12:00'
  },
  {
    id: 123,
    dictCode: 'customer_sub_category',
    itemCode: 'thermal',
    itemName: '火力发电',
    orderNum: 3,
    parentItemId: 102,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-01-05 09:12:00'
  },
  {
    id: 124,
    dictCode: 'customer_sub_category',
    itemCode: 'new_energy',
    itemName: '新能源发电',
    orderNum: 4,
    parentItemId: 102,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-01-05 09:12:00'
  },
  {
    id: 125,
    dictCode: 'customer_sub_category',
    itemCode: 'refine',
    itemName: '炼油化工',
    orderNum: 5,
    parentItemId: 101,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-10-05 09:12:00'
  },
  {
    id: 126,
    dictCode: 'customer_sub_category',
    itemCode: 'bank',
    itemName: '银行业',
    orderNum: 6,
    parentItemId: 105,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:12:00',
    updateTime: '2024-01-05 09:12:00'
  },
  // 项目类型
  {
    id: 141,
    dictCode: 'project_type',
    itemCode: 'goods',
    itemName: '货物类',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:14:00',
    updateTime: '2024-01-05 09:14:00'
  },
  {
    id: 142,
    dictCode: 'project_type',
    itemCode: 'service',
    itemName: '服务类',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:14:00',
    updateTime: '2024-01-05 09:14:00'
  },
  {
    id: 143,
    dictCode: 'project_type',
    itemCode: 'project',
    itemName: '工程类',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:14:00',
    updateTime: '2024-01-05 09:14:00'
  },
  {
    id: 144,
    dictCode: 'project_type',
    itemCode: 'consult',
    itemName: '咨询类',
    orderNum: 4,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:14:00',
    updateTime: '2024-01-05 09:14:00'
  },
  {
    id: 145,
    dictCode: 'project_type',
    itemCode: 'integrate',
    itemName: '集成类',
    orderNum: 5,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:14:00',
    updateTime: '2024-10-05 09:14:00'
  },
  // 交付业务类别
  {
    id: 161,
    dictCode: 'delivery_business',
    itemCode: 'support',
    itemName: '支撑型',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:16:00',
    updateTime: '2024-01-05 09:16:00'
  },
  {
    id: 162,
    dictCode: 'delivery_business',
    itemCode: 'self',
    itemName: '自营型',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:16:00',
    updateTime: '2024-01-05 09:16:00'
  },
  {
    id: 163,
    dictCode: 'delivery_business',
    itemCode: 'close',
    itemName: '紧密型',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:16:00',
    updateTime: '2024-01-05 09:16:00'
  },
  {
    id: 164,
    dictCode: 'delivery_business',
    itemCode: 'agent',
    itemName: '代理型',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:16:00',
    updateTime: '2024-10-05 09:16:00'
  },
  // 业务类型（上级为交付业务类别）
  {
    id: 181,
    dictCode: 'business_type',
    itemCode: 'labor',
    itemName: '人力支撑',
    orderNum: 1,
    parentItemId: 161,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:18:00',
    updateTime: '2024-01-05 09:18:00'
  },
  {
    id: 182,
    dictCode: 'business_type',
    itemCode: 'tech',
    itemName: '技术支撑',
    orderNum: 2,
    parentItemId: 161,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:18:00',
    updateTime: '2024-01-05 09:18:00'
  },
  {
    id: 183,
    dictCode: 'business_type',
    itemCode: 'operate',
    itemName: '自营运营',
    orderNum: 3,
    parentItemId: 162,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:18:00',
    updateTime: '2024-01-05 09:18:00'
  },
  {
    id: 184,
    dictCode: 'business_type',
    itemCode: 'maintain',
    itemName: '运维托管',
    orderNum: 4,
    parentItemId: 163,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:18:00',
    updateTime: '2024-01-05 09:18:00'
  },
  {
    id: 185,
    dictCode: 'business_type',
    itemCode: 'consulting',
    itemName: '咨询服务',
    orderNum: 5,
    parentItemId: 163,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:18:00',
    updateTime: '2024-10-05 09:18:00'
  },
  // 合同类型
  {
    id: 191,
    dictCode: 'contract_type',
    itemCode: 'sales',
    itemName: '销售合同',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:19:00',
    updateTime: '2024-01-05 09:19:00'
  },
  {
    id: 192,
    dictCode: 'contract_type',
    itemCode: 'purchase',
    itemName: '采购合同',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:19:00',
    updateTime: '2024-01-05 09:19:00'
  },
  {
    id: 193,
    dictCode: 'contract_type',
    itemCode: 'framework',
    itemName: '框架合同',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:19:00',
    updateTime: '2024-01-05 09:19:00'
  },
  {
    id: 194,
    dictCode: 'contract_type',
    itemCode: 'service_contract',
    itemName: '服务合同',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:19:00',
    updateTime: '2024-10-05 09:19:00'
  },
  // 发票类型
  {
    id: 201,
    dictCode: 'invoice_type',
    itemCode: 'special',
    itemName: '增值税专用发票',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:20:00',
    updateTime: '2024-01-05 09:20:00'
  },
  {
    id: 202,
    dictCode: 'invoice_type',
    itemCode: 'normal',
    itemName: '增值税普通发票',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-01-05 09:20:00',
    updateTime: '2024-01-05 09:20:00'
  },
  {
    id: 203,
    dictCode: 'invoice_type',
    itemCode: 'electronic',
    itemName: '电子普通发票',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-01-05 09:20:00',
    updateTime: '2024-01-05 09:20:00'
  },
  {
    id: 204,
    dictCode: 'invoice_type',
    itemCode: 'none',
    itemName: '不开票',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-01-05 09:20:00',
    updateTime: '2024-10-05 09:20:00'
  },
  // 证照类型
  {
    id: 221,
    dictCode: 'license_type',
    itemCode: 'business',
    itemName: '营业执照',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-06-10 14:05:00',
    updateTime: '2024-06-10 14:05:00'
  },
  {
    id: 222,
    dictCode: 'license_type',
    itemCode: 'qualification',
    itemName: '资质证书',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-06-10 14:05:00',
    updateTime: '2024-06-10 14:05:00'
  },
  {
    id: 223,
    dictCode: 'license_type',
    itemCode: 'tax',
    itemName: '税务登记证',
    orderNum: 3,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-06-10 14:05:00',
    updateTime: '2024-10-10 14:05:00'
  },
  {
    id: 224,
    dictCode: 'license_type',
    itemCode: 'safety',
    itemName: '安全生产许可证',
    orderNum: 4,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-06-10 14:05:00',
    updateTime: '2024-06-10 14:05:00'
  },
  // 资料类型（已停用字典，字典项含停用/引用组合）
  {
    id: 241,
    dictCode: 'material_type',
    itemCode: 'tender_doc',
    itemName: '招标文件',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-06-10 14:10:00',
    updateTime: '2024-06-10 14:10:00'
  },
  {
    id: 242,
    dictCode: 'material_type',
    itemCode: 'bid_doc',
    itemName: '投标文件',
    orderNum: 2,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-06-10 14:10:00',
    updateTime: '2024-10-10 14:10:00'
  },
  // 商机来源
  {
    id: 261,
    dictCode: 'opportunity_source',
    itemCode: 'referral',
    itemName: '客户转介绍',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-07-01 09:10:00',
    updateTime: '2024-07-01 09:10:00'
  },
  {
    id: 262,
    dictCode: 'opportunity_source',
    itemCode: 'exhibition',
    itemName: '展会活动',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-07-01 09:10:00',
    updateTime: '2024-07-01 09:10:00'
  },
  {
    id: 263,
    dictCode: 'opportunity_source',
    itemCode: 'online',
    itemName: '线上推广',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-07-01 09:10:00',
    updateTime: '2024-07-01 09:10:00'
  },
  {
    id: 264,
    dictCode: 'opportunity_source',
    itemCode: 'coldcall',
    itemName: '陌生拜访',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-07-01 09:10:00',
    updateTime: '2024-10-01 09:10:00'
  },
  // 商机阶段
  {
    id: 271,
    dictCode: 'opportunity_stage',
    itemCode: 'clue',
    itemName: '线索确认',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-07-01 09:12:00',
    updateTime: '2024-07-01 09:12:00'
  },
  {
    id: 272,
    dictCode: 'opportunity_stage',
    itemCode: 'proposal',
    itemName: '方案报价',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-07-01 09:12:00',
    updateTime: '2024-07-01 09:12:00'
  },
  {
    id: 273,
    dictCode: 'opportunity_stage',
    itemCode: 'won',
    itemName: '赢单',
    orderNum: 3,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-07-01 09:12:00',
    updateTime: '2024-07-01 09:12:00'
  },
  {
    id: 274,
    dictCode: 'opportunity_stage',
    itemCode: 'lost',
    itemName: '输单',
    orderNum: 4,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-07-01 09:12:00',
    updateTime: '2024-10-01 09:12:00'
  },
  // 通知渠道
  {
    id: 281,
    dictCode: 'notify_channel',
    itemCode: 'sms',
    itemName: '短信通知',
    orderNum: 1,
    parentItemId: null,
    status: 1,
    referenced: 1,
    createTime: '2024-07-01 09:14:00',
    updateTime: '2024-07-01 09:14:00'
  },
  {
    id: 282,
    dictCode: 'notify_channel',
    itemCode: 'email',
    itemName: '邮件通知',
    orderNum: 2,
    parentItemId: null,
    status: 1,
    referenced: 0,
    createTime: '2024-07-01 09:14:00',
    updateTime: '2024-07-01 09:14:00'
  },
  {
    id: 283,
    dictCode: 'notify_channel',
    itemCode: 'station',
    itemName: '站内信',
    orderNum: 3,
    parentItemId: null,
    status: 0,
    referenced: 0,
    createTime: '2024-07-01 09:14:00',
    updateTime: '2024-10-01 09:14:00'
  }
]

// ==================== 枚举映射数据 ====================
// mappingItems: 映射明细，每条为 上级字典项 → 下级字典项（一个上级对应多个下级）
export const mockDictMappings = [
  {
    id: 301,
    mappingName: '客户大类→客户小类',
    parentDictCode: 'customer_category',
    childDictCode: 'customer_sub_category',
    status: 1,
    createTime: '2024-01-06 10:00:00',
    updateTime: '2024-01-06 10:00:00',
    mappingItems: [
      { parentItemId: 101, childItemIds: [121, 122, 125] },
      { parentItemId: 102, childItemIds: [123, 124] },
      { parentItemId: 105, childItemIds: [126] }
    ]
  },
  {
    id: 302,
    mappingName: '交付业务类别→业务类型',
    parentDictCode: 'delivery_business',
    childDictCode: 'business_type',
    status: 1,
    createTime: '2024-01-06 10:05:00',
    updateTime: '2024-01-06 10:05:00',
    mappingItems: [
      { parentItemId: 161, childItemIds: [181, 182] },
      { parentItemId: 162, childItemIds: [183] },
      { parentItemId: 163, childItemIds: [184, 185] }
    ]
  },
  {
    id: 303,
    mappingName: '客户大类→项目类型',
    parentDictCode: 'customer_category',
    childDictCode: 'project_type',
    status: 1,
    createTime: '2024-07-02 10:00:00',
    updateTime: '2024-07-02 10:00:00',
    mappingItems: [
      { parentItemId: 101, childItemIds: [141, 143] },
      { parentItemId: 105, childItemIds: [142, 144] }
    ]
  },
  {
    id: 304,
    mappingName: '商机来源→商机阶段（停用）',
    parentDictCode: 'opportunity_source',
    childDictCode: 'opportunity_stage',
    status: 0,
    createTime: '2024-07-02 10:05:00',
    updateTime: '2024-10-02 10:05:00',
    mappingItems: [
      { parentItemId: 261, childItemIds: [271, 272] },
      { parentItemId: 263, childItemIds: [271] }
    ]
  }
]

mockDictDefinitions.push(
  ...[
    {
      dictCode: 'opportunity_priority',
      dictName: '商机优先级',
      module: '商机管理',
      status: 1
    },
    {
      dictCode: 'contract_risk_level',
      dictName: '合同风险等级',
      module: '合同管理',
      status: 1
    },
    {
      dictCode: 'legacy_delivery_mode',
      dictName: '历史交付模式',
      module: '系统配置',
      status: 0
    }
  ].map((definition, index) => ({
    ...mockDictDefinitions[index],
    ...definition,
    id: index + 30,
    isSystem: 0,
    remark: `${definition.dictName}演示字典`,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockDictItems.push(
  ...Array.from({ length: 9 }, (_, index) => ({
    ...mockDictItems[index],
    id: index + 400,
    dictCode: ['opportunity_priority', 'contract_risk_level', 'legacy_delivery_mode'][
      Math.floor(index / 3)
    ],
    itemCode: `demo_item_${index + 1}`,
    itemName: ['高', '中', '低', '高风险', '中风险', '低风险', '驻场', '远程', '混合'][index],
    orderNum: (index % 3) + 1,
    parentItemId: null,
    status: index >= 6 ? 0 : 1,
    referenced: index % 2,
    createTime: '2026-07-01 09:10:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockDictMappings.push(
  ...Array.from({ length: 4 }, (_, index) => ({
    ...mockDictMappings[index],
    id: index + 400,
    mappingName: `业务枚举联动演示${index + 1}`,
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 10:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

let nextDefId = 33
let nextItemId = 409
let nextMappingId = 404

const MODULE_OPTIONS = ['客户管理', '商机管理', '招投标管理', '合同管理', '系统配置']

const now = () => new Date().toLocaleString('zh-CN')

// ==================== 字典分类 Mock 函数 ====================

/** 获取字典分类列表（分页，附带启用字典项数量） */
export function getDictDefinitionListMock(params = {}) {
  const { dictName, module, page = 1, pageSize = 20 } = params || {}
  let filtered = [...mockDictDefinitions]
  if (dictName) filtered = filtered.filter((d) => d.dictName.includes(dictName))
  if (module) filtered = filtered.filter((d) => d.module === module)
  // 计算每个字典下"启用"的字典项数量
  const withCount = filtered.map((d) => ({
    ...d,
    itemCount: mockDictItems.filter((it) => it.dictCode === d.dictCode && it.status === 1).length
  }))
  const start = (page - 1) * pageSize
  const list = withCount.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: withCount.length }
  }
}

/** 获取字典分类下拉选项（供枚举映射的上级/下级字典选择） */
export function getDictDefinitionOptionsMock() {
  return mockDictDefinitions
    .filter((d) => d.status === 1)
    .map((d) => ({ dictCode: d.dictCode, dictName: d.dictName }))
}

/** 获取所属模块下拉选项 */
export function getDictModuleOptionsMock() {
  return MODULE_OPTIONS.map((m) => ({ label: m, value: m }))
}

/** 新增字典分类（字典编码全局唯一） */
export function addDictDefinitionMock(data) {
  if (mockDictDefinitions.some((d) => d.dictCode === data.dictCode)) {
    throw new Error('该字典编码已存在，请检查')
  }
  const item = {
    id: nextDefId++,
    dictCode: data.dictCode || '',
    dictName: data.dictName || '',
    module: data.module || '',
    isSystem: 0,
    status: data.status ?? 1,
    remark: data.remark || '',
    createTime: now(),
    updateTime: now()
  }
  mockDictDefinitions.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: item.id,
    entityName: item.dictName,
    action: 'create',
    summary: `新增字典分类「${item.dictName}」`
  })
  return item
}

/** 更新字典分类（字典编码不可修改） */
export function updateDictDefinitionMock(id, data) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  const { dictCode, ...editable } = data || {}
  // 变更前快照，用于计算字段级差异
  const before = { ...mockDictDefinitions[index] }
  mockDictDefinitions[index] = { ...mockDictDefinitions[index], ...editable, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictDefinition', id, mockDictDefinitions[index].dictName, before, editable)
  return mockDictDefinitions[index]
}

/** 切换字典分类状态（启用/停用） */
export function updateDictDefinitionStatusMock(id, status) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  mockDictDefinitions[index].status = status
  mockDictDefinitions[index].updateTime = now()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: mockDictDefinitions[index].dictName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字典分类「${mockDictDefinitions[index].dictName}」`
  })
  return true
}

/** 删除字典分类（系统内置不可删除） */
export function deleteDictDefinitionMock(id) {
  const index = mockDictDefinitions.findIndex((d) => d.id === id)
  if (index === -1) throw new Error('字典分类不存在')
  if (mockDictDefinitions[index].isSystem === 1) {
    throw new Error('系统内置字典不可删除')
  }
  const { dictCode } = mockDictDefinitions[index]
  const removed = mockDictDefinitions[index]
  mockDictDefinitions.splice(index, 1)
  // 级联清理该字典下的字典项
  for (let i = mockDictItems.length - 1; i >= 0; i--) {
    if (mockDictItems[i].dictCode === dictCode) mockDictItems.splice(i, 1)
  }
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictDefinition',
    entityId: id,
    entityName: removed.dictName,
    action: 'delete',
    summary: `删除字典分类「${removed.dictName}」`
  })
  return true
}

// ==================== 字典项 Mock 函数 ====================

/** 获取指定字典下的字典项列表（按排序号升序，附解析后的上级字典项名称） */
export function getDictItemListMock(params = {}) {
  const { dictCode } = params || {}
  if (!dictCode) return { list: [] }
  const list = mockDictItems
    .filter((it) => it.dictCode === dictCode)
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((it) => {
      // 上级字典项可能指向其他字典（如客户小类→客户大类），需全局解析名称
      const parent = it.parentItemId ? mockDictItems.find((p) => p.id === it.parentItemId) : null
      return { ...it, parentItemName: parent ? parent.itemName : '' }
    })
  return { list }
}

/** 新增字典项（字典项编码在所属字典内唯一） */
export function addDictItemMock(data) {
  if (mockDictItems.some((it) => it.dictCode === data.dictCode && it.itemCode === data.itemCode)) {
    throw new Error('该字典项编码在当前字典下已存在，请检查')
  }
  const item = {
    id: nextItemId++,
    dictCode: data.dictCode || '',
    itemCode: data.itemCode || '',
    itemName: data.itemName || '',
    orderNum: data.orderNum ?? 0,
    parentItemId: data.parentItemId ?? null,
    status: data.status ?? 1,
    referenced: 0,
    createTime: now(),
    updateTime: now()
  }
  mockDictItems.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: item.id,
    entityName: item.itemName,
    action: 'create',
    summary: `新增字典项「${item.itemName}」`
  })
  return item
}

/** 更新字典项（编码在字典内唯一校验，排除自身） */
export function updateDictItemMock(id, data) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  const current = mockDictItems[index]
  if (
    data.itemCode &&
    mockDictItems.some(
      (it) => it.id !== id && it.dictCode === current.dictCode && it.itemCode === data.itemCode
    )
  ) {
    throw new Error('该字典项编码在当前字典下已存在，请检查')
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  mockDictItems[index] = { ...current, ...data, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictItem', id, mockDictItems[index].itemName, before, data)
  return mockDictItems[index]
}

/** 切换字典项状态（启用/停用） */
export function updateDictItemStatusMock(id, status) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  mockDictItems[index].status = status
  mockDictItems[index].updateTime = now()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: mockDictItems[index].itemName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字典项「${mockDictItems[index].itemName}」`
  })
  return true
}

/** 删除字典项（已被业务引用的不可删除，仅可停用） */
export function deleteDictItemMock(id) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  if (mockDictItems[index].referenced === 1) {
    throw new Error('该字典项已被业务数据引用，仅可停用')
  }
  const removed = mockDictItems[index]
  mockDictItems.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: removed.itemName,
    action: 'delete',
    summary: `删除字典项「${removed.itemName}」`
  })
  return true
}

// ==================== 枚举映射 Mock 函数 ====================

/** 获取枚举映射列表 */
export function getDictMappingListMock(params = {}) {
  const { mappingName } = params || {}
  let list = [...mockDictMappings]
  if (mappingName) list = list.filter((m) => m.mappingName.includes(mappingName))
  return { list }
}

/** 新增枚举映射 */
export function addDictMappingMock(data) {
  const item = {
    id: nextMappingId++,
    mappingName: data.mappingName || '',
    parentDictCode: data.parentDictCode || '',
    childDictCode: data.childDictCode || '',
    status: data.status ?? 1,
    mappingItems: Array.isArray(data.mappingItems) ? data.mappingItems : [],
    createTime: now(),
    updateTime: now()
  }
  mockDictMappings.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictMapping',
    entityId: item.id,
    entityName: item.mappingName,
    action: 'create',
    summary: `新增枚举映射「${item.mappingName}」`
  })
  return item
}

/** 更新枚举映射 */
export function updateDictMappingMock(id, data) {
  const index = mockDictMappings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('枚举映射不存在')
  // 变更前快照，用于计算字段级差异
  const before = { ...mockDictMappings[index] }
  mockDictMappings[index] = { ...mockDictMappings[index], ...data, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictMapping', id, mockDictMappings[index].mappingName, before, data)
  return mockDictMappings[index]
}

/** 删除枚举映射 */
export function deleteDictMappingMock(id) {
  const index = mockDictMappings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('枚举映射不存在')
  const removed = mockDictMappings[index]
  mockDictMappings.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictMapping',
    entityId: id,
    entityName: removed.mappingName,
    action: 'delete',
    summary: `删除枚举映射「${removed.mappingName}」`
  })
  return true
}
