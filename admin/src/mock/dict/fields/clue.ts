// @ts-nocheck
import { loc } from '../placementCatalog'

export const clueFields = [
  {
    id: 81101,
    dictCode: 'customerGrade',
    dictName: '客户等级',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'text',
    status: 1,
    remark: '选择所属客户后只读带出当前客户等级',
    createTime: '2026-11-10 00:00:00',
    updateTime: '2026-11-10 00:00:00'
  },
  {
    id: 81110,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'file',
    status: 1,
    remark: '线索附件，选填',
    createTime: '2026-11-12 00:00:00',
    updateTime: '2026-11-12 00:00:00'
  },
  {
    id: 81111,
    dictCode: 'attachments',
    dictName: '附件',
    ...loc('clue', 'clue_list', 'clue_detail'),
    fieldType: 'file',
    status: 1,
    remark: '线索附件',
    createTime: '2026-11-12 00:00:00',
    updateTime: '2026-11-12 00:00:00'
  },
  {
    id: 81109,
    dictCode: 'ownerDeptName',
    dictName: '负责人所属部门',
    ...loc('clue', 'clue_list', 'clue_detail'),
    fieldType: 'text',
    status: 1,
    remark: '按负责人组织架构自动带出，只读',
    createTime: '2026-11-12 00:00:00',
    updateTime: '2026-11-12 00:00:00'
  },
  // ===== 线索录入：真实业务字段（clue/clue_list/clue_basic）=====
  {
    id: 118,
    dictCode: 'customerId',
    dictName: '所属客户',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'select',
    placeholder: '请选择所属客户',
    validation: { required: true },
    searchable: 1,
    status: 1,
    remark: '线索关联的所属客户（录入必填）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 119,
    dictCode: 'regionPath',
    dictName: '区域',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'address',
    placeholder: '请选择省 / 市',
    validation: { required: true },
    status: 1,
    remark: '线索所在省市',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 120,
    dictCode: 'detail',
    dictName: '线索详情',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'textarea',
    placeholder: '请输入线索详情',
    validation: { required: true, maxLength: 1000 },
    status: 1,
    remark: '线索详细描述',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // 联系人姓名、电话与商机同规则（姓名 ≤50 字、电话 6-20 位指定字符），线索里仍为选填；
  // 转商机时带入商机表单不会再因规则不同而报错
  {
    id: 2302,
    dictCode: 'contactPhone',
    dictName: '联系人电话',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'phone',
    placeholder: '请输入联系人电话',
    validation: { regexPreset: 'custom', regexCustom: '^[\\d\\-+() ]{6,20}$' },
    status: 1,
    remark: '联系人电话（选填）',
    createTime: '2026-11-09 09:00:00',
    updateTime: '2026-11-09 09:00:00'
  },
  ...[
    [2301, 'contactName', '联系人姓名', '请输入联系人姓名', 50],
    [2303, 'contactAddress', '联系人地址', '请输入联系人地址', 200]
  ].map(([id, dictCode, dictName, placeholder, maxLength]) => ({
    id,
    dictCode,
    dictName,
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'text',
    placeholder,
    validation: { maxLength },
    status: 1,
    remark: `${dictName}（选填）`,
    createTime: '2026-11-09 09:00:00',
    updateTime: '2026-11-09 09:00:00'
  })),
  // ===== 作废抽屉（clue/clue_list/clue_void）=====
  // 作废原因为自由填写文本（原「下拉枚举 + 原因说明」双字段已合为此单字段）
  {
    id: 1110,
    dictCode: 'invalidReason',
    dictName: '作废原因',
    ...loc('clue', 'clue_list', 'clue_void'),
    fieldType: 'textarea',
    placeholder: '请填写作废原因',
    validation: { maxLength: 500 },
    status: 1,
    remark: '线索作废的原因（自由填写）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2244,
    dictCode: 'recentFollowTime',
    dictName: '最近跟进时间',
    ...loc('clue', 'clue_list', 'list_column'),
    fieldType: 'date',
    status: 1,
    remark: '跟进记录中最新一条记录的跟进时间',
    createTime: '2026-11-09 09:00:00',
    updateTime: '2026-11-09 09:00:00'
  }
]
