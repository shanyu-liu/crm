export interface FollowTimeRecord {
  createTime?: string | null
}

/** 返回跟进记录中最新一条记录的跟进时间。 */
export function getLatestFollowTime(records: FollowTimeRecord[]): string | null {
  const times = records
    .map((record) => record.createTime || '')
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))
  return times[0] || null
}

/** 判断最近跟进时间是否落在日期范围内（起止日期均包含）。 */
export function matchesFollowTimeRange(
  latestTime: string | null | undefined,
  startTime?: string,
  endTime?: string
): boolean {
  if (!startTime && !endTime) return true
  if (!latestTime) return false
  const day = latestTime.slice(0, 10)
  if (startTime && day < startTime) return false
  if (endTime && day > endTime) return false
  return true
}
