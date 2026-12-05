// 收入合同管理列表页共享常量：枚举选项、标签配色、列显示配置
// 单一真相源，供 index.vue / ContractDetail.vue / exportConfig.ts 复用，避免多处口径漂移

/** 合同状态筛选不包含归档阶段；归档信息由独立列展示 */
import { CONTRACT_STATUSES } from '@/config/contractRules'

export const STATUS_OPTIONS = CONTRACT_STATUSES.filter((status) => status !== '扫描件已归档')

export {
  CONTRACT_STATUS_TAG as statusTagMap,
  CONTRACT_STATUS_COLOR as statusColorMap
} from '@/config/contractRules'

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
