export function filterArchiveRecords<T extends { archiveType: string; voidStatus?: string }>(
  records: T[],
  archiveType?: string,
  voidStatus?: string
): T[] {
  return records.filter(
    (record) =>
      (!archiveType || record.archiveType === archiveType) &&
      (!voidStatus || record.voidStatus === voidStatus)
  )
}
