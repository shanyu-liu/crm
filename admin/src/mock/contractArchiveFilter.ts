/**
 * 按归档类型筛选归档记录（不传类型时原样返回）
 * @param records 归档记录
 * @param archiveType 归档类型：原件 / 扫描件
 */
export function filterArchiveRecords<T extends { archiveType: string }>(
  records: T[],
  archiveType?: string
): T[] {
  return records.filter((record) => !archiveType || record.archiveType === archiveType)
}
