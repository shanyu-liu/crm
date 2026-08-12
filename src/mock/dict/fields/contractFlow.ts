// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 合同流程模块字段定义：待审批/归档记录两实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：待审批 980-987，归档记录 990-1002。
 */
export const contractFlowFields = [
  // ===== 合同管理 / 合同审批 / 待审批信息 =====
  { id: 980, dictCode: 'contractCode', dictName: '合同编号', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 981, dictCode: 'contractName', dictName: '合同名称', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 982, dictCode: 'customerName', dictName: '客户名称', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 983, dictCode: 'amount', dictName: '合同金额(万元)', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'number', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 984, dictCode: 'initiator', dictName: '发起人', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 985, dictCode: 'initiateTime', dictName: '发起时间', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 986, dictCode: 'currentNode', dictName: '当前审批节点', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 987, dictCode: 'status', dictName: '审批状态', ...loc('contract', 'contract_approval', 'approval_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // ===== 合同管理 / 合同归档 / 归档记录信息 =====
  { id: 990, dictCode: 'contractCode', dictName: '合同编号', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 991, dictCode: 'contractName', dictName: '合同名称', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 992, dictCode: 'customerName', dictName: '客户名称', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 993, dictCode: 'archivist', dictName: '档案管理员', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 994, dictCode: 'applyNote', dictName: '归档说明', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'textarea', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 995, dictCode: 'paperCount', dictName: '纸质份数', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'number', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 996, dictCode: 'receivedCount', dictName: '实际接收份数', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'number', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 997, dictCode: 'archiveNo', dictName: '档案编号', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 998, dictCode: 'location', dictName: '存放位置', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 999, dictCode: 'archiveNote', dictName: '归档备注', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'textarea', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1000, dictCode: 'status', dictName: '归档状态', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1001, dictCode: 'applyTime', dictName: '申请时间', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1002, dictCode: 'archiveTime', dictName: '归档时间', ...loc('contract', 'contract_archive', 'archive_basic'), fieldType: 'text', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // ===== 合同管理 / 合同归档 / 归档申请（表单弹窗，id 1003-1006）=====
  // contractId 为关联合同选择（合同列表数据源走页面 #field 插槽）；archivist 选项走 extraOptions 注入
  { id: 1003, dictCode: 'contractId', dictName: '关联合同', ...loc('contract', 'contract_archive', 'archive_apply'), fieldType: 'select', placeholder: '请选择合同', searchable: 1, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1004, dictCode: 'archivist', dictName: '档案管理员', ...loc('contract', 'contract_archive', 'archive_apply'), fieldType: 'select', placeholder: '请选择档案管理员', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1005, dictCode: 'paperCount', dictName: '纸质合同份数', ...loc('contract', 'contract_archive', 'archive_apply'), fieldType: 'number', defaultValue: 1, validation: { min: 1, max: 99 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1006, dictCode: 'applyNote', dictName: '归档说明', ...loc('contract', 'contract_archive', 'archive_apply'), fieldType: 'textarea', placeholder: '选填归档说明', validation: { maxLength: 500 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // ===== 合同管理 / 合同归档 / 归档确认（表单弹窗，id 1007-1010）=====
  { id: 1007, dictCode: 'receivedCount', dictName: '实际接收份数', ...loc('contract', 'contract_archive', 'archive_confirm'), fieldType: 'number', validation: { min: 0, max: 99 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1008, dictCode: 'archiveNo', dictName: '档案编号', ...loc('contract', 'contract_archive', 'archive_confirm'), fieldType: 'text', placeholder: '请输入归档后的档案编号', validation: { maxLength: 50 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1009, dictCode: 'location', dictName: '存放位置', ...loc('contract', 'contract_archive', 'archive_confirm'), fieldType: 'text', placeholder: '请输入档案存放位置', validation: { maxLength: 100 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1010, dictCode: 'archiveNote', dictName: '归档备注', ...loc('contract', 'contract_archive', 'archive_confirm'), fieldType: 'textarea', placeholder: '选填归档备注', validation: { maxLength: 500 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  // ===== 合同管理 / 无合同起拟审批 / 发起申请（表单弹窗，id 1011-1017）=====
  // images/attachments/approver 走页面 #field 逃生舱（上传控件/审批人数据源）；applyItem 默认「无合同报备」
  { id: 1011, dictCode: 'applyContent', dictName: '申请内容', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'text', placeholder: '请输入申请内容', validation: { maxLength: 200 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1012, dictCode: 'applyItem', dictName: '申请事项', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'text', placeholder: '请输入申请事项', defaultValue: '无合同报备', validation: { maxLength: 50 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1013, dictCode: 'detail', dictName: '详细说明', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'textarea', placeholder: '请填写详细说明', validation: { maxLength: 500 }, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1014, dictCode: 'expectedSignDate', dictName: '合同预计签订时间', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'date', placeholder: '请选择合同预计签订时间', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1015, dictCode: 'images', dictName: '图片', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'image', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1016, dictCode: 'attachments', dictName: '附件', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'file', status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' },
  { id: 1017, dictCode: 'approver', dictName: '审批人', ...loc('contract', 'contract_blank_draft_approval', 'apply_form'), fieldType: 'select', placeholder: '请选择审批人', searchable: 1, status: 1, createTime: '2024-01-05 09:00:00', updateTime: '2025-03-01 09:00:00' }
]
