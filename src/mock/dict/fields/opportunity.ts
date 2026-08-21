// @ts-nocheck
import { loc } from '../placementCatalog'

export const opportunityFields = [
  // ==================== 商机基本信息字段（opportunity/opportunity_detail/basic_info）====================
  // 复用通用 dictCode（name/customerId/industryLine/source），靠位置精确匹配区分，不与客户/线索撞车
  {
    id: 121,
    dictCode: 'name',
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
    dictName: '客户单位',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择客户单位',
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
    dictCode: 'contactAddress',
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
    fieldType: 'text',
    placeholder: '如：华东、华南',
    validation: { maxLength: 50 },
    status: 1,
    remark: '商机业务区域',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 127,
    dictCode: 'budget',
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
  {
    id: 128,
    dictCode: 'businessTypes',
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
    id: 130,
    dictCode: 'relatedTenderUrl',
    dictName: '关联招标',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'text',
    placeholder: '请输入关联招标信息或链接',
    validation: { maxLength: 500 },
    status: 1,
    remark: '关联招标信息或链接',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 131,
    dictCode: 'source',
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
    id: 132,
    dictCode: 'leadLevel',
    dictName: '线索等级',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'select',
    placeholder: '请选择线索级别',
    status: 1,
    remark: '线索级别',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 133,
    dictCode: 'deptId',
    dictName: '所属部门',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'department',
    placeholder: '请选择所属部门',
    status: 1,
    remark: '商机所属部门（部门树）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 134,
    dictCode: 'leadObtainDate',
    dictName: '线索获取日期',
    ...loc('opportunity', 'opportunity_detail', 'basic_info'),
    fieldType: 'date',
    placeholder: '请选择线索获取日期',
    status: 1,
    remark: '线索获取日期',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
]
