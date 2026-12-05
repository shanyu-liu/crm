// @ts-nocheck
import { loc } from '../placementCatalog'

export const feeFields = [
  // ==================== 投标费用-费用录入（bidding_fee/fee_form）====================
  {
    id: 1171,
    dictCode: 'biddingId',
    dictName: '关联招投标项目',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'select',
    placeholder: '请选择项目',
    status: 1,
    remark: '关联投标项目（可锁定，联动项目名称，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1172,
    dictCode: 'feeType',
    enumCode: 'fee_type',
    dictName: '费用类型',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'select',
    placeholder: '请选择费用类型',
    status: 1,
    remark: '费用类型（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1173,
    dictCode: 'feeAmount',
    dataKey: 'amount',
    dictName: '申请金额(含税)',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'amount',
    placeholder: '请输入申请金额',
    validation: { min: 0 },
    status: 1,
    remark: '申请金额（含税，元）：账号清单金额汇总，只读（走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1174,
    dictCode: 'payDate',
    dictName: '缴纳日期',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'date',
    placeholder: '请选择缴纳日期',
    status: 1,
    remark: '缴纳日期',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1175,
    dictCode: 'feeStatus',
    dataKey: 'status',
    dictName: '费用状态',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'select',
    placeholder: '请选择状态',
    status: 1,
    remark: '费用状态（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  ...[
    // [id, dictCode, dictName, fieldType, remark]
    // 投标负责人部门/出款单位/行业线：取关联项目（负责人部门/投标单位/行业线），走只读插槽
    [2202, 'businessSegment', '投标负责人部门', 'text', '取关联项目投标负责人部门，只读（走插槽）'],
    [2207, 'payerUnit', '出款单位', 'text', '取关联项目投标单位，只读（走插槽）'],
    [2210, 'payoutDate', '出款时间', 'date', '只能选当日及以后（走插槽限制日期下限）'],
    [2206, 'applyDeptId', '申请部门', 'department', '按发起人所在部门自动带出，只读（走插槽）'],
    [2204, 'industryLine', '行业线', 'text', '取关联项目行业线，只读（走插槽）'],
    [
      2218,
      'contractId',
      '关联合同',
      'select',
      '仅履约保证金显示，选填（未选归项目首份合同汇总）；选择时须为本项目已签订且客户一致的收入合同（走插槽）'
    ],
    [
      2214,
      'promisedInvoiceDate',
      '承诺提供发票时间',
      'date',
      '仅招标代理费显示且提交必填；当日及以后，提交后给发起人生成提醒待办'
    ]
  ].map(([id, dictCode, dictName, fieldType, remark]) => ({
    id,
    dictCode,
    dictName,
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType,
    placeholder: `${fieldType === 'text' ? '请输入' : '请选择'}${dictName}`,
    status: 1,
    remark,
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  })),
  {
    id: 2211,
    dictCode: 'feeApplicant',
    // 记录属性名沿用旧名，编码带实体前缀以与拜访申请人区分
    dataKey: 'applicant',
    dictName: '发起人',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'text',
    placeholder: '请输入发起人',
    status: 1,
    remark: '当前登录人，只读（走插槽）',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    // 列表列位置的同名定义：数据键只认本位置自己的定义，列表列必须自带 dataKey
    id: 83002,
    dictCode: 'feeApplicant',
    dataKey: 'applicant',
    dictName: '发起人',
    ...loc('bidding', 'bidding_fee', 'fee_list_column'),
    fieldType: 'text',
    status: 1,
    createTime: '2026-11-30 09:00:00',
    updateTime: '2026-11-30 09:00:00'
  },
  // ==================== 投标费用-其他信息（bidding_fee/fee_extra）：账号清单之下 ====================
  {
    id: 2212,
    dictCode: 'feeRemark',
    dataKey: 'remark',
    dictName: '备注',
    ...loc('bidding', 'bidding_fee', 'fee_extra'),
    fieldType: 'textarea',
    placeholder: '请输入备注',
    validation: { maxLength: 500 },
    status: 1,
    remark: '费用申请备注',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    id: 2213,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('bidding', 'bidding_fee', 'fee_extra'),
    fieldType: 'file',
    placeholder: '请上传附件',
    status: 1,
    remark: '费用申请附件（多文件，走插槽）',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  // ==================== 投标费用-延期申请（bidding_fee/extension_apply）====================
  {
    id: 1177,
    dictCode: 'newDueDate',
    dictName: '延期后预计回款时间',
    ...loc('bidding', 'bidding_fee', 'extension_apply'),
    fieldType: 'date',
    placeholder: '请选择延期后预计回款时间',
    status: 1,
    remark: '晚于原预计回款时间，最长延期 6 个月（走插槽限制日期范围）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1179,
    dictCode: 'reason',
    dictName: '延期原因',
    ...loc('bidding', 'bidding_fee', 'extension_apply'),
    fieldType: 'textarea',
    placeholder: '请填写延期原因',
    validation: { maxLength: 1000 },
    status: 1,
    remark: '延期申请原因',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  ...[
    [
      2219,
      'repayUnconfirmedAmount',
      '申请单未确认金额(元)',
      'amount',
      '只读：可申请还款的上限（未确认金额 − 确认流程中金额），走插槽'
    ],
    [2220, 'repayAmount', '本次还款金额(元)', 'amount', '大于 0 且不超过可还款金额'],
    [2221, 'repayRemark', '备注', 'textarea', '还款备注'],
    [2222, 'repayAttachments', '附件', 'file', '还款凭证等附件（走插槽）']
  ].map(([id, dictCode, dictName, fieldType, remark]) => ({
    id,
    dictCode,
    dictName,
    ...loc('bidding', 'bidding_fee', 'repay_apply'),
    fieldType,
    placeholder:
      fieldType === 'amount' ? '请输入还款金额' : fieldType === 'textarea' ? '请填写备注' : '',
    ...(fieldType === 'textarea' ? { validation: { maxLength: 500 } } : {}),
    status: 1,
    remark,
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  })),
  ...[
    [2215, 'extContractId', '关联合同', 'select', '履约保证金须关联本项目下的合同（走插槽）'],
    [2216, 'extNoContractReason', '无法关联合同原因', 'textarea', '履约保证金未关联合同时必填'],
    [2217, 'extAttachments', '附件', 'file', '履约保证金未关联合同时必传（走插槽）']
  ].map(([id, dictCode, dictName, fieldType, remark]) => ({
    id,
    dictCode,
    dictName,
    ...loc('bidding', 'bidding_fee', 'extension_apply'),
    fieldType,
    placeholder: `${fieldType === 'textarea' ? '请填写' : '请选择'}${dictName}`,
    ...(fieldType === 'textarea' ? { validation: { maxLength: 500 } } : {}),
    status: 1,
    remark,
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  })),
  // ===== 保证金信息分区（bidding/bidding_fee/fee_bond）=====
  // 仅投标保证金/履约保证金显示，整块条件由页面控制
  {
    id: 1114,
    dictCode: 'originalDueDate',
    dictName: '原到期日期',
    ...loc('bidding', 'bidding_fee', 'fee_bond'),
    fieldType: 'date',
    placeholder: '请选择原到期日期',
    status: 1,
    remark: '保证金原到期日期',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2209,
    dictCode: 'expectedRefundDate',
    dictName: '预计回款时间',
    ...loc('bidding', 'bidding_fee', 'fee_bond'),
    fieldType: 'date',
    placeholder: '请选择预计回款时间',
    status: 1,
    remark: '保证金预计回款时间',
    createTime: '2026-10-16 09:00:00',
    updateTime: '2026-10-16 09:00:00'
  },
  {
    id: 1115,
    dictCode: 'refundDate',
    dictName: '回款日期',
    ...loc('bidding', 'bidding_fee', 'fee_bond'),
    fieldType: 'date',
    placeholder: '请选择回款日期',
    status: 1,
    remark: '保证金回款日期',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1116,
    dictCode: 'refundAmount',
    dictName: '回款金额',
    ...loc('bidding', 'bidding_fee', 'fee_bond'),
    fieldType: 'amount',
    placeholder: '请输入回款金额',
    validation: { min: 0 },
    status: 1,
    remark: '保证金回款金额（元）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1117,
    dictCode: 'refundVoucher',
    dictName: '回款凭证',
    ...loc('bidding', 'bidding_fee', 'fee_bond'),
    fieldType: 'text',
    placeholder: '请输入文件名（PDF/JPG/JPEG/PNG）',
    status: 1,
    remark: '保证金回款凭证文件名（走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
