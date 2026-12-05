// @ts-nocheck
import { loc } from '../placementCatalog'

export const visitFields = [
  // ==================== 客户拜访-拜访基本信息（customer/visit_record/visit_basic）====================
  {
    id: 1184,
    dictCode: 'visitDate',
    dictName: '拜访日期',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'date',
    placeholder: '请选择拜访日期',
    status: 1,
    remark: '拜访日期',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1185,
    dictCode: 'visitMethod',
    enumCode: 'visit_method',
    dictName: '拜访方式',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'select',
    placeholder: '请选择拜访方式',
    status: 1,
    remark: '拜访方式（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1186,
    dictCode: 'applicant',
    dictName: '申请人',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'select',
    placeholder: '请选择申请人',
    status: 1,
    remark: '申请人（取当前登录人只读，不可代填，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1187,
    dictCode: 'applicantDeptId',
    dictName: '申请部门',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'select',
    placeholder: '请选择申请部门',
    status: 1,
    remark: '申请部门（随申请人带出只读，提交剔除，服务端按登录人取，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 382,
    dictCode: 'customerId',
    dictName: '所属客户',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'select',
    placeholder: '请选择客户',
    status: 1,
    remark: '客户名称（客户树，联动带出上级/下级/等级，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 383,
    dictCode: 'customerGrade',
    dictName: '客户等级',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'text',
    placeholder: '选客户后自动带出',
    status: 1,
    remark: '客户等级（选客户后派生只读展示，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 384,
    dictCode: 'parentCustomer',
    dictName: '上级客户',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'text',
    placeholder: '选客户后自动带出',
    status: 1,
    remark: '上级客户（选客户后派生只读展示，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 385,
    dictCode: 'subCustomers',
    dictName: '下级客户',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'text',
    placeholder: '选客户后自动带出',
    status: 1,
    remark: '下级客户（选客户后派生只读展示，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 386,
    dictCode: 'keyContact',
    dictName: '客户关键人',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'text',
    placeholder: '请输入关键人姓名',
    validation: { maxLength: 50 },
    status: 1,
    remark: '客户关键人',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 387,
    dictCode: 'contactDept',
    dictName: '所在部门',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'text',
    placeholder: '请输入关键人所在部门',
    validation: { maxLength: 50 },
    status: 1,
    remark: '关键人所在部门',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 388,
    dictCode: 'jobLevel',
    enumCode: 'job_level',
    dictName: '职务层级',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'select',
    placeholder: '请选择职务层级',
    status: 1,
    remark: '职务层级（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 389,
    dictCode: 'communication',
    dictName: '沟通内容',
    ...loc('customer', 'visit_record', 'visit_basic'),
    fieldType: 'textarea',
    placeholder: '请输入本次拜访的沟通内容',
    validation: { maxLength: 1000 },
    status: 1,
    remark: '沟通内容',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ==================== 待办反馈填写（customer/visit_record/todo_feedback）====================
  {
    id: 390,
    dictCode: 'feedback',
    dictName: '反馈结果',
    ...loc('customer', 'visit_record', 'todo_feedback'),
    fieldType: 'textarea',
    placeholder: '请填写该待办任务的处理反馈结果',
    validation: { maxLength: 500 },
    status: 1,
    remark: '待办反馈结果',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 391,
    dictCode: 'feedbackAttachments',
    dictName: '反馈附件',
    ...loc('customer', 'visit_record', 'todo_feedback'),
    fieldType: 'file',
    placeholder: '最多 5 个文件，单个不超过 20MB',
    status: 1,
    remark: '待办反馈附件（多文件上传，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
