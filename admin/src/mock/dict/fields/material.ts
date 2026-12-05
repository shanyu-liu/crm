// @ts-nocheck
import { loc } from '../placementCatalog'

export const materialFields = [
  // ==================== 标书材料库-材料信息（bidding_material/material_edit）====================
  {
    id: 1168,
    dictCode: 'materialName',
    dictName: '材料名称',
    ...loc('bidding', 'bidding_material', 'material_edit'),
    fieldType: 'text',
    placeholder: '请输入材料名称',
    validation: { maxLength: 100 },
    status: 1,
    remark: '材料名称',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1169,
    dictCode: 'categoryId',
    dictName: '所属分类',
    ...loc('bidding', 'bidding_material', 'material_edit'),
    fieldType: 'select',
    placeholder: '请选择所属分类',
    status: 1,
    remark: '所属分类（分类树，走插槽渲染）',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 1170,
    dictCode: 'materialDescription',
    dataKey: 'description',
    dictName: '材料说明',
    ...loc('bidding', 'bidding_material', 'material_edit'),
    fieldType: 'textarea',
    placeholder: '请输入材料说明',
    validation: { maxLength: 500 },
    status: 1,
    remark: '材料说明',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ==================== 标书材料库-材料详情（bidding_material/material_detail）====================
  // 详情位置的 name/code 若无本位置定义，会按 dictCode 降级命中客户名称/项目编号，字典页与编排页显示串位
  {
    id: 2240,
    dictCode: 'materialName',
    dictName: '材料名称',
    ...loc('bidding', 'bidding_material', 'material_detail'),
    fieldType: 'text',
    status: 1,
    remark: '材料名称（只读详情）',
    createTime: '2026-10-27 09:00:00',
    updateTime: '2026-10-27 09:00:00'
  },
  {
    id: 2241,
    dictCode: 'materialCode',
    dictName: '材料编号',
    ...loc('bidding', 'bidding_material', 'material_detail'),
    fieldType: 'text',
    status: 1,
    remark: '材料业务编号，系统生成不可编辑',
    createTime: '2026-10-27 09:00:00',
    updateTime: '2026-10-27 09:00:00'
  }
]
