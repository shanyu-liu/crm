interface DeliveryOwners {
  deliveryOwnerIds?: number[]
  deliveryOwnerId?: number | null
}

/** 将历史单人姓名或已保存的多人名单还原为表单选项。 */
export function splitBiddingOwnerNames(names?: string | null): string[] {
  return (names ?? '')
    .split('、')
    .map((name) => name.trim())
    .filter(Boolean)
}

/** 优先读取多人名单，兼容旧项目的单个交付负责人。 */
export function getDeliveryOwnerIds(project: DeliveryOwners): number[] {
  const { deliveryOwnerIds, deliveryOwnerId } = project
  return deliveryOwnerIds ?? (deliveryOwnerId == null ? [] : [deliveryOwnerId])
}

/** 根据组织人员 ID 生成交付负责人存储字段。 */
export function resolveDeliveryOwners(project: DeliveryOwners, findName: (id: number) => string) {
  const deliveryOwnerIds = [...new Set(getDeliveryOwnerIds(project).map(Number))]
  const names = deliveryOwnerIds.map((id) => {
    const name = findName(id)
    if (!name) throw new Error('所选交付负责人不存在，请重新选择')
    return name
  })
  return {
    deliveryOwnerIds,
    deliveryOwnerId: deliveryOwnerIds[0] ?? null,
    deliveryOwnerName: names.join('、')
  }
}
