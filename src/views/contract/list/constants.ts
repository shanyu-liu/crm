// 收入合同管理列表页共享常量：枚举选项、标签配色、列显示配置
// 单一真相源，供 index.vue / ContractDetail.vue / exportConfig.ts 复用，避免多处口径漂移

/** 合同状态筛选选项 */
export const STATUS_OPTIONS = ['草稿', '审批中', '已生效', '已到期', '已终止']

/** 合同状态标签配色 */
export const statusTagMap: Record<string, 'info' | 'warning' | 'success' | 'danger'> = {
  草稿: 'info',
  审批中: 'warning',
  已生效: 'success',
  已到期: 'info',
  已终止: 'danger'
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

/** 列表列显示配置：重要字段默认显示，其余默认隐藏 */
export const CONTRACT_LIST_COLUMNS = [
  { prop: 'id', label: '合同ID', defaultVisible: true },
  { prop: 'code', label: '合同编号', defaultVisible: true },
  { prop: 'contractType', label: '合同类型', defaultVisible: false },
  { prop: 'draftMode', label: '起拟方式', defaultVisible: true },
  { prop: 'signStatus', label: '签订状态', defaultVisible: true },
  { prop: 'renewFlag', label: '合同新续', defaultVisible: false },
  { prop: 'customerName', label: '客户名称', defaultVisible: true },
  { prop: 'amount', label: '合同金额(万元)', defaultVisible: true },
  { prop: 'grossProfit', label: '预估毛利(万元)', defaultVisible: false },
  { prop: 'signDate', label: '签订日期', defaultVisible: true },
  { prop: 'effectiveDate', label: '生效日期', defaultVisible: false },
  { prop: 'expiryDate', label: '到期日期', defaultVisible: true },
  { prop: 'renewMode', label: '续签方式', defaultVisible: false },
  { prop: 'deliveryCategory', label: '交付业务类别', defaultVisible: false },
  { prop: 'legalReview', label: '是否法务审核', defaultVisible: false },
  { prop: 'archiveOriginal', label: '是否原件归档', defaultVisible: false },
  { prop: 'status', label: '合同状态', defaultVisible: true },
  { prop: 'ownerName', label: '负责人', defaultVisible: true },
  { prop: 'createTime', label: '创建时间', defaultVisible: true },
  { prop: 'updateTime', label: '更新时间', defaultVisible: true }
]
