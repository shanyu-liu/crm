// @ts-nocheck
import { loc } from '../placementCatalog'

export const materialFields = [
  // ==================== 标书材料库-材料信息（bidding_material/material_edit）====================
  {
    id: 364,
    dictCode: 'name',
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
    id: 365,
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
    id: 366,
    dictCode: 'description',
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
]
