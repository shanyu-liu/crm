// @ts-nocheck
/** 通用分类字段(id 1-12)。必须置于 mockDictDefinitions 拼装第一位:
 * [0]=customer_category(searchable:1),演示字段 push 用 ...mockDictDefinitions[0] 作模板隐式继承 searchable */
import { loc } from '../placementCatalog'

export const legacyFields = [
  {
    id: 1,
    dictCode: 'customer_category',
    dictName: '客户大类',
    ...loc('customer', 'customer_detail', 'basic_info'),
    fieldType: 'select',
    searchable: 1,
    status: 1,
    remark: '客户按行业属性划分的大类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2,
    dictCode: 'customer_sub_category',
    dictName: '客户小类',
    ...loc('customer', 'customer_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '隶属客户大类的细分小类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 3,
    dictCode: 'project_type',
    dictName: '项目类型',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    searchable: 1,
    status: 1,
    remark: '招投标项目类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 4,
    dictCode: 'contract_type',
    dictName: '合同类型',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '合同分类',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 5,
    dictCode: 'delivery_business',
    dictName: '交付业务类别',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '合同交付业务类别',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 6,
    dictCode: 'business_type',
    dictName: '业务类型',
    ...loc('contract', 'contract_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '交付业务类别下的具体业务类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 7,
    dictCode: 'invoice_type',
    dictName: '发票类型',
    ...loc('contract', 'contract_detail', 'payment_plan'),
    fieldType: 'select',
    status: 1,
    remark: '开票发票类型',
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 8,
    dictCode: 'license_type',
    dictName: '证照类型',
    ...loc('bidding', 'bidding_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '企业资信库证照类型',
    createTime: '2024-06-10 14:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 9,
    dictCode: 'material_type',
    dictName: '资料类型',
    ...loc('bidding', 'bidding_detail', 'bid_document'),
    fieldType: 'select',
    status: 0,
    remark: '标书材料资料类型（已停用）',
    createTime: '2024-06-10 14:00:00',
    updateTime: '2025-05-01 09:00:00'
  },
  {
    id: 10,
    dictCode: 'opportunity_source',
    dictName: '商机来源',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '商机线索的来源渠道',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 11,
    dictCode: 'opportunity_stage',
    dictName: '商机阶段',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    status: 1,
    remark: '商机推进的阶段划分',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 12,
    dictCode: 'notify_channel',
    dictName: '通知渠道',
    ...loc('opportunity', 'opportunity_detail', 'follow_record'),
    fieldType: 'select',
    status: 1,
    remark: '系统消息通知的下发渠道',
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
]
