// 收入合同管理列表页共享常量：枚举选项、标签配色、列显示配置
// 单一真相源，供 index.vue / ContractDetail.vue / exportConfig.ts 复用，避免多处口径漂移

/** 合同状态筛选选项（不含「已作废」——作废合同由列表页「已作废」Tab 单独承载） */
export const STATUS_OPTIONS = ['草稿', '审批中', '已生效', '已到期', '已终止']

/** 合同状态标签配色（含作废态，供作废 Tab 状态列展示） */
export const statusTagMap: Record<string, 'info' | 'warning' | 'success' | 'danger'> = {
  草稿: 'info',
  审批中: 'warning',
  已生效: 'success',
  已到期: 'info',
  已终止: 'danger',
  已作废: 'danger'
}

/** 合同作废原因下拉选项（作废合同时必填，语义贴合同场景） */
export const CONTRACT_VOID_REASON_OPTIONS = [
  { label: '录入错误', value: 1 },
  { label: '重复合同', value: 2 },
  { label: '客户取消', value: 3 },
  { label: '条款变更重签', value: 4 },
  { label: '其他', value: 5 }
]

/** 合同作废原因枚举映射（value → 文案） */
export const contractVoidReasonMap: Record<number, string> = {
  1: '录入错误',
  2: '重复合同',
  3: '客户取消',
  4: '条款变更重签',
  5: '其他'
}

/** 起拟方式筛选选项（区分合同来源） */
export const DRAFT_MODE_OPTIONS = [
  { label: '有合同起拟', value: 'existing' },
  { label: '无合同报备', value: 'blank' },
  { label: '批量导入', value: 'batch' }
]

/** 起拟方式中文映射 */
export const DRAFT_MODE_MAP: Record<string, string> = {
  existing: '有合同起拟',
  blank: '无合同报备',
  batch: '批量导入'
}

/** 起拟方式标签配色 */
export const draftModeTagMap: Record<string, 'primary' | 'warning' | 'info'> = {
  existing: 'primary',
  blank: 'warning',
  batch: 'info'
}

/** 签订状态筛选选项（无合同报备起拟合同区分是否已补签正式合同） */
export const SIGN_STATUS_OPTIONS = ['已签订', '未签订']
