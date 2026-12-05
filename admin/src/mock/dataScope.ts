/** 统一的人员数据范围：本人、所有层级下属、超管。 */
export function canAccessUserData(
  actor: { id?: number | string | null; isSuperAdmin?: boolean } | null | undefined,
  ownerId: number | string | null | undefined,
  isSubordinate: (superiorId: number | string, userId: number | string) => boolean
): boolean {
  if (actor?.isSuperAdmin) return true
  if (actor?.id == null || ownerId == null) return false
  if (Number(actor.id) === Number(ownerId)) return true
  return isSubordinate(actor.id, ownerId)
}

export function filterByUserDataScope<T>(
  records: T[],
  getOwnerId: (record: T) => number | string | null | undefined,
  actor: { id?: number | string | null; isSuperAdmin?: boolean } | null | undefined,
  isSubordinate: (superiorId: number | string, userId: number | string) => boolean
): T[] {
  return records.filter((record) => canAccessUserData(actor, getOwnerId(record), isSubordinate))
}
