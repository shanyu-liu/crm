export interface BidDocPersonOption {
  label: string
  value: string
  disabled: boolean
}

/** Build name-valued options while keeping unmatched legacy names visible during edits. */
export function buildBidDocPersonOptions(
  users: Array<{ id: number; name: string }>,
  historicalNames: string[] = []
): BidDocPersonOption[] {
  const byName = new Map<string, BidDocPersonOption>()
  users.forEach((user) => {
    if (user.name && !byName.has(user.name)) {
      byName.set(user.name, { label: user.name, value: user.name, disabled: false })
    }
  })
  historicalNames.forEach((name) => {
    if (name && !byName.has(name)) {
      byName.set(name, { label: `${name}（历史人员）`, value: name, disabled: true })
    }
  })
  return [...byName.values()]
}
