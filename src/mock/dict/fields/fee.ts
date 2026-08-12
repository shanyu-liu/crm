// @ts-nocheck
import { loc } from '../placementCatalog'

export const feeFields = [
  // ==================== 投标费用-费用录入（bidding_fee/fee_form）====================
  {
    id: 367,
    dictCode: 'biddingId',
    dictName: '关联投标项目',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'select',
    placeholder: '请选择项目',
    status: 1,
    remark: '关联投标项目（可锁定，联动项目名称，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 368,
    dictCode: 'feeType',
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
    id: 369,
    dictCode: 'amount',
    dictName: '费用金额',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'amount',
    placeholder: '请输入费用金额',
    validation: { min: 0 },
    status: 1,
    remark: '费用金额（元）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 370,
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
    id: 371,
    dictCode: 'status',
    dictName: '费用状态',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'select',
    placeholder: '请选择状态',
    status: 1,
    remark: '费用状态（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 372,
    dictCode: 'payVoucher',
    dictName: '缴纳凭证',
    ...loc('bidding', 'bidding_fee', 'fee_form'),
    fieldType: 'text',
    placeholder: '请输入文件名（PDF/图片）',
    status: 1,
    remark: '缴纳凭证文件名（走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ==================== 投标费用-延期申请（bidding_fee/extension_apply）====================
  {
    id: 373,
    dictCode: 'newDueDate',
    dictName: '申请延期后到期日',
    ...loc('bidding', 'bidding_fee', 'extension_apply'),
    fieldType: 'date',
    placeholder: '请选择延期后到期日期',
    status: 1,
    remark: '延期后的新到期日',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 374,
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
  // ==================== 投标费用-用章申请（bidding_fee/seal_form）====================
  {
    id: 373,
    dictCode: 'biddingId',
    dictName: '关联项目',
    ...loc('bidding', 'bidding_fee', 'seal_form'),
    fieldType: 'select',
    placeholder: '请选择项目',
    status: 1,
    remark: '关联项目（可锁定，联动项目名称，走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 374,
    dictCode: 'sealType',
    dictName: '用印类型',
    ...loc('bidding', 'bidding_fee', 'seal_form'),
    fieldType: 'select',
    placeholder: '请选择用印类型',
    status: 1,
    remark: '用印类型（编码枚举走 extraOptions）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 375,
    dictCode: 'copies',
    dictName: '用印份数',
    ...loc('bidding', 'bidding_fee', 'seal_form'),
    fieldType: 'number',
    placeholder: '请输入用印份数',
    validation: { min: 1, max: 99 },
    status: 1,
    remark: '用印份数（1-99，走插槽保真步进器）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 376,
    dictCode: 'reason',
    dictName: '用印事由',
    ...loc('bidding', 'bidding_fee', 'seal_form'),
    fieldType: 'textarea',
    placeholder: '请填写用印事由（10-500字）',
    validation: { minLength: 10, maxLength: 500 },
    status: 1,
    remark: '用印事由（10-500字）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 377,
    dictCode: 'attachment',
    dictName: '附件',
    ...loc('bidding', 'bidding_fee', 'seal_form'),
    fieldType: 'text',
    placeholder: '请输入文件名（PDF/图片）',
    status: 1,
    remark: '附件文件名（走插槽）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
]
