export interface ContractBiddingChoice {
  id: number | string
  name: string
}

export const NO_BIDDING_VALUE = '__no_bidding__'

export function buildBiddingChoices(
  options: readonly ContractBiddingChoice[],
  currentId: number | null | undefined,
  currentName?: string | null
): ContractBiddingChoice[] {
  const choices: ContractBiddingChoice[] = [{ id: NO_BIDDING_VALUE, name: '无' }]
  if (currentId != null && !options.some((option) => option.id === currentId)) {
    choices.push({ id: currentId, name: currentName || `项目#${currentId}` })
  }
  return choices.concat(options)
}
