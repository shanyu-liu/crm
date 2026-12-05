// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 合同流程模块字段定义：归档记录等实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：归档记录 990-1002（980-987 原合同审批待审批信息，页面移除后释放）。
 */
export const contractFlowFields = [
  // ===== 合同管理 / 合同归档 / 归档记录信息 =====
  {
    id: 990,
    dictCode: 'contractCode',
    dictName: '合同编号',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 991,
    dictCode: 'contractName',
    dictName: '合同名称',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 992,
    dictCode: 'archiveCustomerName',
    dataKey: 'customerName',
    dictName: '所属客户',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 993,
    dictCode: 'archivist',
    dictName: '档案管理员',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 994,
    dictCode: 'applyNote',
    dictName: '归档说明',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 995,
    dictCode: 'paperCount',
    dictName: '纸质份数',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 996,
    dictCode: 'receivedCount',
    dictName: '实际接收份数',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 997,
    dictCode: 'archiveNo',
    dictName: '档案编号',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 998,
    dictCode: 'location',
    dictName: '存放位置',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 999,
    dictCode: 'archiveNote',
    dictName: '归档备注',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1000,
    dictCode: 'archiveApprovalStatus',
    dataKey: 'status',
    dictName: '审批状态',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1001,
    dictCode: 'applyTime',
    dictName: '申请时间',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1002,
    dictCode: 'archiveTime',
    dictName: '归档时间',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 归档类型：原件 | 扫描件（确认归档时分别回写合同「是否原件归档」「是否扫描件归档」）
  {
    id: 1265,
    dictCode: 'archiveType',
    dictName: '归档类型',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-09-21 09:00:00',
    updateTime: '2026-09-21 09:00:00'
  },
  {
    id: 1267,
    dictCode: 'voidStatus',
    dictName: '是否作废',
    ...loc('contract', 'contract_archive', 'archive_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-11-20 09:00:00',
    updateTime: '2026-11-20 09:00:00'
  },
  // ===== 合同管理 / 合同归档 / 归档申请（表单弹窗，id 1003-1006）=====
  // contractId 为关联合同选择（合同列表数据源走页面 #field 插槽）；archivist 选项走 extraOptions 注入
  {
    id: 1003,
    dictCode: 'contractId',
    dictName: '关联合同',
    ...loc('contract', 'contract_archive', 'archive_apply'),
    fieldType: 'select',
    placeholder: '请选择合同',
    searchable: 1,
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1004,
    dictCode: 'archivist',
    dictName: '档案管理员',
    ...loc('contract', 'contract_archive', 'archive_apply'),
    fieldType: 'select',
    placeholder: '请选择档案管理员',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 归档类型选项（原件/扫描件）走页面 extraOptions 注入
  {
    id: 1266,
    dictCode: 'archiveType',
    dictName: '归档类型',
    ...loc('contract', 'contract_archive', 'archive_apply'),
    fieldType: 'select',
    placeholder: '请选择归档类型',
    status: 1,
    createTime: '2026-09-21 09:00:00',
    updateTime: '2026-09-21 09:00:00'
  },
  {
    id: 1005,
    dictCode: 'paperCount',
    dictName: '纸质份数',
    ...loc('contract', 'contract_archive', 'archive_apply'),
    fieldType: 'number',
    defaultValue: 1,
    validation: { min: 1, max: 99 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1006,
    dictCode: 'applyNote',
    dictName: '归档说明',
    ...loc('contract', 'contract_archive', 'archive_apply'),
    fieldType: 'textarea',
    placeholder: '选填归档说明',
    validation: { maxLength: 500 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 合同管理 / 无合同报备审批 / 发起申请（表单弹窗，id 1011-1017）=====
  // images/attachments 走页面 #field 逃生舱（上传控件）；applyItem 默认「无合同报备」；1017 审批人已移除（审批人固定默认值）
  {
    id: 1011,
    dictCode: 'applyContent',
    dictName: '申请内容',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入申请内容',
    validation: { maxLength: 200 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1012,
    dictCode: 'applyItem',
    dictName: '申请事项',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入申请事项',
    defaultValue: '无合同报备',
    validation: { maxLength: 50 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1013,
    dictCode: 'blankApplyDetail',
    // 记录属性名沿用旧名，编码带实体前缀以与线索详情、商机详情区分
    dataKey: 'detail',
    dictName: '详细说明',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'textarea',
    placeholder: '请填写详细说明',
    validation: { maxLength: 500 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    // 列表列位置的同名定义：数据键只认本位置自己的定义，列表列必须自带 dataKey
    id: 83001,
    dictCode: 'blankApplyDetail',
    dataKey: 'detail',
    dictName: '详细说明',
    ...loc('contract', 'contract_blank_draft_approval', 'list_column'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  {
    id: 1014,
    dictCode: 'expectedSignDate',
    dictName: '合同预计签订时间',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'date',
    placeholder: '请选择合同预计签订时间',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1015,
    dictCode: 'images',
    dictName: '图片',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'image',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1016,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'file',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 无合同报备发起申请补充字段（id 1018-1027）=====
  // invoiceTaxRate/needAdvance 选项走页面 extraOptions 注入；ourSignSubject（我方签约主体，取合同主体档案）走页面 #field 逃生舱接签约主体数据源；partnerSignSubject（贵司签约主体）自由填写
  {
    id: 1018,
    dictCode: 'unsignedReason',
    dictName: '未签合同原因',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'textarea',
    placeholder: '请填写未签合同原因',
    validation: { maxLength: 500 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1019,
    dictCode: 'businessContent',
    dictName: '业务内容',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'textarea',
    placeholder: '请填写业务内容',
    validation: { maxLength: 500 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1020,
    dictCode: 'ourSignSubject',
    dictName: '我方签约主体',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'select',
    placeholder: '请选择我方签约主体',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1021,
    dictCode: 'partnerSignSubject',
    dictName: '贵司签约主体',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入贵司签约主体',
    validation: { maxLength: 100 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1022,
    dictCode: 'invoiceContent',
    dictName: '开票内容',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入开票内容',
    validation: { maxLength: 200 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1023,
    dictCode: 'invoiceTaxRate',
    dictName: '开票税率',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'select',
    placeholder: '请选择开票税率',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1024,
    dictCode: 'taxMgmtFeeStandard',
    dictName: '税金及管理费标准',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入税金及管理费标准',
    validation: { maxLength: 200 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1025,
    dictCode: 'settleMode',
    dictName: '结算模式',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'text',
    placeholder: '请输入结算模式',
    validation: { maxLength: 200 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1026,
    dictCode: 'needAdvance',
    dictName: '是否垫资',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'select',
    placeholder: '请选择是否垫资',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1027,
    dictCode: 'advanceRemark',
    dictName: '垫资备注',
    ...loc('contract', 'contract_blank_draft_approval', 'apply_form'),
    fieldType: 'textarea',
    placeholder: '选填垫资备注',
    validation: { maxLength: 200 },
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
