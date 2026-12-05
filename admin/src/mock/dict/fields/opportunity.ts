// @ts-nocheck
import { loc } from '../placementCatalog'

export const opportunityFields = [
  {
    id: 81102,
    dictCode: 'customerGrade',
    dictName: '客户等级',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    status: 1,
    remark: '选择所属客户后只读带出当前客户等级',
    createTime: '2026-11-10 00:00:00',
    updateTime: '2026-11-10 00:00:00'
  },
  // ==================== 商机基本信息字段（opportunity/opportunity_detail/basic_info）====================
  // 复用通用 dictCode（name/customerId/industryLine/source），靠位置精确匹配区分，不与客户/线索撞车
  {
    id: 121,
    dictCode: 'opportunityName',
    dataKey: 'name',
    dictName: '商机名称',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '请输入商机名称',
    validation: { minLength: 2, maxLength: 100 },
    status: 1,
    remark: '商机名称',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 122,
    dictCode: 'customerId',
    dictName: '所属客户',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择所属客户',
    status: 1,
    remark: '关联客户档案（走客户树插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 123,
    dictCode: 'contactName',
    dictName: '联系人姓名',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '请输入联系人姓名',
    validation: { maxLength: 50 },
    status: 1,
    remark: '商机联系人姓名',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 124,
    dictCode: 'contactPhone',
    dictName: '联系人电话',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'phone',
    placeholder: '请输入联系人电话',
    // 宽松电话格式：兼容座机/分机（复现原商机表单校验，非仅手机号）
    validation: { regexPreset: 'custom', regexCustom: '^[\\d\\-+() ]{6,20}$' },
    status: 1,
    remark: '商机联系人电话',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 125,
    dictCode: 'opportunityContactAddress',
    // 记录属性名沿用旧名，编码带实体前缀以与线索的联系人地址区分
    dataKey: 'contactAddress',
    dictName: '联系地址',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '请输入联系地址',
    validation: { maxLength: 200 },
    status: 1,
    remark: '商机联系地址',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 126,
    dictCode: 'businessRegion',
    dictName: '业务区域',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'address',
    placeholder: '请选择省 / 市',
    status: 1,
    remark: '与线索地区共用省市级联字典；按省市路径保存',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 82004,
    dictCode: 'opportunityDetail',
    // 记录属性名沿用旧名，编码带实体前缀以与线索详情区分
    dataKey: 'detail',
    dictName: '商机详情',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'textarea',
    placeholder: '请输入商机详情',
    validation: { maxLength: 1000 },
    status: 1,
    remark: '商机详细描述，可编辑',
    createTime: '2026-11-12 00:00:00',
    updateTime: '2026-11-12 00:00:00'
  },
  {
    id: 82005,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'file',
    status: 1,
    remark: '商机附件，选填',
    createTime: '2026-11-12 00:00:00',
    updateTime: '2026-11-12 00:00:00'
  },
  {
    id: 127,
    dictCode: 'opportunityBudget',
    // 记录属性名沿用旧名，编码带实体前缀以与投标项目预算区分
    dataKey: 'budget',
    // 带单位「(万元)」与列表列 columnLabel 同名（详情/表单读 title||dictName，此处统一口径消除单位后缀异名）
    dictName: '商机金额(万元)',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'amount',
    placeholder: '万元',
    validation: { min: 0 },
    status: 1,
    remark: '商机金额（万元）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 列表列位置的同名定义：数据键只认本位置自己的定义，列表列必须自带 dataKey
  {
    id: 83003,
    dictCode: 'opportunityBudget',
    dataKey: 'budget',
    dictName: '商机金额(万元)',
    ...loc('opportunity', 'opportunity_list', 'list_column'),
    fieldType: 'amount',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 83004,
    dictCode: 'opportunityBudget',
    dataKey: 'budget',
    dictName: '商机金额(万元)',
    ...loc('opportunity', 'opportunity_pending', 'list_column'),
    fieldType: 'amount',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 83005,
    dictCode: 'opportunityBudget',
    dataKey: 'budget',
    dictName: '商机金额(万元)',
    ...loc('opportunity', 'opportunity_sea', 'list_column'),
    fieldType: 'amount',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 128,
    dictCode: 'businessTypes',
    enumCode: 'business_type',
    dictName: '项目类型',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'multiSelect',
    placeholder: '请选择项目类型（可多选）',
    status: 1,
    remark: '项目类型多选：1支撑型 2紧密型；新增态必填由组件补校验，位置层不设必填以放开老商机编辑',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 129,
    dictCode: 'industryLine',
    enumCode: 'industry_line',
    dictName: '行业线',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择行业线',
    status: 1,
    remark: '商机行业线',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1148,
    dictCode: 'relatedTenderUrl',
    dictName: '招投标项目',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '招投标项目由立项后自动关联',
    validation: { maxLength: 500 },
    status: 1,
    remark: '招投标项目由招投标立项后自动关联，详情中可点击打开项目抽屉',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1149,
    dictCode: 'opportunitySource',
    dataKey: 'source',
    enumCode: 'opportunity_source',
    dictName: '商机来源',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择商机来源',
    status: 1,
    remark: '商机来源',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 82006,
    dictCode: 'leadLevel',
    enumCode: 'lead_level',
    dictName: '商机等级',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择商机等级',
    status: 1,
    remark: '商机等级',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
