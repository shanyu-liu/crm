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

/** 市场负责人条目：按填写顺序保存，认人只按人员编号 */
export interface MarketOwnerRef {
  /** 人员编号；历史只存姓名且姓名在档案中不唯一或查无此人时为 null */
  id: number | null
  /** 有编号时为保存时的档案姓名（读取时按编号取现名）；无编号时为历史原文 */
  name: string
}

/** 人员档案中参与认人的字段 */
export interface PersonArchiveItem {
  id: number
  name?: string
  /** 工号 */
  code?: string
}

/** 人员档案查询：同名判定的范围由调用方给定的人员清单决定 */
export interface PersonLookup {
  /** 按编号取姓名，查无此人返回空串 */
  nameOf(id: number): string
  /** 按编号取工号，查无此人返回空串 */
  codeOf(id: number): string
  /** 姓名在档案中唯一时返回编号，重名或查无此人返回 null */
  uniqueIdOf(name: string): number | null
}

/**
 * 由人员清单构造档案查询
 * @param users 人员清单
 */
export function createPersonLookup(users: PersonArchiveItem[]): PersonLookup {
  const byId = new Map<number, PersonArchiveItem>()
  const idsByName = new Map<string, number[]>()
  users.forEach((user) => {
    const id = Number(user.id)
    byId.set(id, user)
    if (user.name) idsByName.set(user.name, [...(idsByName.get(user.name) || []), id])
  })
  return {
    nameOf: (id) => byId.get(Number(id))?.name || '',
    codeOf: (id) => byId.get(Number(id))?.code || '',
    uniqueIdOf: (name) => {
      const ids = idsByName.get(name) || []
      return ids.length === 1 ? ids[0] : null
    }
  }
}

/**
 * 人员展示名：同名人员在姓名后附工号，写成「姓名（工号）」
 * @param id 人员编号
 * @param lookup 人员档案查询
 * @returns 展示名；查无此人返回空串
 */
export function formatPersonLabel(id: number, lookup: PersonLookup): string {
  const name = lookup.nameOf(id)
  if (!name) return ''
  const code = lookup.codeOf(id)
  return lookup.uniqueIdOf(name) === Number(id) || !code ? name : `${name}（${code}）`
}

/**
 * 市场负责人各条展示文案：有编号按档案现名（同名附工号），无编号的历史项照原文
 * @param refs 市场负责人条目
 * @param lookup 人员档案查询
 */
export function formatMarketOwnerLabels(refs: MarketOwnerRef[], lookup: PersonLookup): string[] {
  return refs.map((ref) =>
    ref.id == null ? ref.name : formatPersonLabel(ref.id, lookup) || ref.name || String(ref.id)
  )
}

/**
 * 历史只存姓名的市场负责人回填编号：仅姓名在档案中唯一时回填，重名或查无此人保留原文、编号留空
 * @param names 按填写顺序的姓名
 * @param lookup 人员档案查询
 */
export function backfillMarketOwnerRefs(names: string[], lookup: PersonLookup): MarketOwnerRef[] {
  return names.map((name) => ({ id: lookup.uniqueIdOf(name), name }))
}

/** 去掉空项与重复项（编号相同或无编号的原文相同），保留填写顺序 */
export function dedupeMarketOwnerRefs(refs: MarketOwnerRef[]): MarketOwnerRef[] {
  const seen = new Set<string>()
  return refs.filter((ref) => {
    const key = ref.id == null ? `name:${ref.name}` : `id:${ref.id}`
    if ((ref.id == null && !ref.name) || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * 读取项目上的市场负责人条目：已按编号保存的直接用；只存了姓名串的存量项目按唯一姓名回填
 * @param project 招投标项目
 * @param lookup 人员档案查询
 */
export function getMarketOwnerRefs(
  project: { marketOwners?: MarketOwnerRef[] | null; marketOwner?: string | null },
  lookup: PersonLookup
): MarketOwnerRef[] {
  if (Array.isArray(project.marketOwners)) return project.marketOwners
  return backfillMarketOwnerRefs(splitBiddingOwnerNames(project.marketOwner), lookup)
}

/**
 * 认人：有编号按编号；无编号的历史项仅在姓名唯一时认人，重名或查无此人返回 null
 * @param ref 市场负责人条目
 * @param uniqueIdOf 按姓名唯一取编号（范围由调用方决定）
 */
export function resolveMarketOwnerId(
  ref: MarketOwnerRef,
  uniqueIdOf: (name: string) => number | null
): number | null {
  return ref.id ?? uniqueIdOf(ref.name)
}

/** 市场负责人下拉的值：人员编号；无编号的历史项为原文 */
export type MarketOwnerValue = number | string

/** 条目 → 下拉值 */
export function toMarketOwnerValues(refs: MarketOwnerRef[]): MarketOwnerValue[] {
  return refs.map((ref) => ref.id ?? ref.name)
}

/** 下拉值 → 提交条目：姓名由服务端按编号取档案，不采信前端 */
export function fromMarketOwnerValues(values: MarketOwnerValue[]): MarketOwnerRef[] {
  return values.map((value) =>
    typeof value === 'number' ? { id: value, name: '' } : { id: null, name: value }
  )
}

/**
 * 市场负责人下拉候选：启用人员（同名附工号），另补当前仍选中的停用人员与历史原文，移除后即从候选消失
 * @param activeUsers 启用人员
 * @param lookup 人员档案查询（含停用人员，用于同名判定）
 * @param savedRefs 项目已保存的条目
 * @param selected 当前选中的值
 */
export function buildMarketOwnerOptions(
  activeUsers: PersonArchiveItem[],
  lookup: PersonLookup,
  savedRefs: MarketOwnerRef[],
  selected: MarketOwnerValue[]
): Array<{ value: MarketOwnerValue; label: string }> {
  const options: Array<{ value: MarketOwnerValue; label: string }> = activeUsers.map((user) => ({
    value: Number(user.id),
    label: formatPersonLabel(user.id, lookup) || user.name || String(user.id)
  }))
  savedRefs.forEach((ref) => {
    const value = ref.id ?? ref.name
    if (!selected.includes(value) || options.some((option) => option.value === value)) return
    options.push({ value, label: formatMarketOwnerLabels([ref], lookup)[0] })
  })
  return options
}
