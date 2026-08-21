// @ts-nocheck
import { loc } from '../placementCatalog'

export const clueFields = [
  // ===== 线索录入：真实业务字段（clue/clue_list/clue_basic）=====
  {
    // id 全局唯一（避开 opportunity.ts name 字段 id=121 冲突，防字典管理页误改）
    id: 928,
    dictCode: 'customerName',
    dictName: '客户名称',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'input',
    placeholder: '请输入客户名称',
    validation: { maxLength: 100 },
    status: 1,
    remark: '线索客户名称（用户自由填写，线索主标识）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 118,
    dictCode: 'customerId',
    dictName: '客户单位',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'select',
    placeholder: '请选择客户单位（选填，转商机时必填）',
    searchable: 1,
    status: 1,
    remark: '线索关联的客户单位（客户下拉数据源，录入选填、转商机必填）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 119,
    dictCode: 'regionPath',
    dictName: '地区',
    ...loc('clue', 'clue_list', 'clue_basic'),
    fieldType: 'address',
    placeholder: '请选择省 / 市',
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
    validation: { maxLength: 1000 },
    status: 1,
    remark: '线索详细描述',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
]
