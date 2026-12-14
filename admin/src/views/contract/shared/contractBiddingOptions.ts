export interface ContractBiddingChoice {
  id: number | string
  name: string
}

/** 关联招投标项目下拉「无」的表单内取值，定义在 config/contractRules（前后端共用） */
import { NO_BIDDING_VALUE } from '@/config/contractRules'

export { NO_BIDDING_VALUE }
/** 「无」的展示文案；批量起拟导入该列填此文案表示不关联项目 */
export const NO_BIDDING_LABEL = '无'

export function buildBiddingChoices(
  options: readonly ContractBiddingChoice[],
  currentId: number | null | undefined,
  currentName?: string | null
): ContractBiddingChoice[] {
  const choices: ContractBiddingChoice[] = [{ id: NO_BIDDING_VALUE, name: NO_BIDDING_LABEL }]
  if (currentId != null && !options.some((option) => option.id === currentId)) {
    choices.push({ id: currentId, name: currentName || `项目#${currentId}` })
  }
  return choices.concat(options)
}
