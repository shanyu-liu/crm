export interface BondPeriod {
  key: string
  kind: 'month' | 'quarter'
  end: string
}

const DAY_MS = 86_400_000
const isoDay = (date: Date) => date.toISOString().slice(0, 10)

function closedPeriod(year: number, nextMonth: number, kind: BondPeriod['kind']): BondPeriod {
  const end = new Date(Date.UTC(year, nextMonth, 0))
  return {
    key:
      kind === 'month'
        ? isoDay(end).slice(0, 7)
        : `${end.getUTCFullYear()}-Q${Math.floor(end.getUTCMonth() / 3) + 1}`,
    kind,
    end: isoDay(end)
  }
}

/** 审批日期所属的自然月或季度。 */
export function bondPeriodContaining(day: string, kind: BondPeriod['kind']) {
  const [year, month] = day.split('-').map(Number)
  return closedPeriod(year, kind === 'month' ? month : Math.ceil(month / 3) * 3, kind)
}

/** 取上一个完整自然月和自然季度。原型的工作日按周一至周五计算。 */
export function completedBondPeriods(today: string) {
  const [year, month] = today.split('-').map(Number)
  return {
    month: closedPeriod(year, month - 1, 'month'),
    quarter: closedPeriod(year, Math.floor((month - 1) / 3) * 3, 'quarter')
  }
}

export function bondOverdueDays(due: string, asOf: string) {
  return (Date.parse(asOf) - Date.parse(due.slice(0, 10))) / DAY_MS
}

export function summarizeBondBalances(rows: { overdueDays: number; balance: number }[]) {
  let within30 = 0
  let within90 = 0
  let over90 = 0
  for (const row of rows) {
    const cents = Math.round(row.balance * 100)
    if (row.overdueDays <= 30) within30 += cents
    else if (row.overdueDays <= 90) within90 += cents
    else over90 += cents
  }
  return {
    count: rows.length,
    balance: (within30 + within90 + over90) / 100,
    within30: within30 / 100,
    within90: within90 / 100,
    over90: over90 / 100
  }
}
