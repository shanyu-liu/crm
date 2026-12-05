import type { DictFieldPlacement, PlacementFieldItem } from '@/api/dictionary'

/** 列表列草稿：可编辑的列属性（保存时按这些字段比对差异） */
export type ColumnProps = Pick<
  DictFieldPlacement,
  'columnLabel' | 'columnWidth' | 'columnAlign' | 'columnFormat' | 'visible'
>

const PROP_KEYS = ['columnLabel', 'columnWidth', 'columnAlign', 'columnFormat', 'visible'] as const

/** 归一化列属性：缺省值与后端/新增列的默认值保持一致，避免 undefined 与默认值被误判为改动 */
export function columnProps(c: Partial<PlacementFieldItem>): ColumnProps {
  return {
    columnLabel: c.columnLabel || '',
    columnWidth: c.columnWidth ?? null,
    columnAlign: c.columnAlign || 'center',
    columnFormat: c.columnFormat || 'text',
    visible: c.visible ?? 1
  }
}

/** 草稿新增列用负数临时 id，保存时才真正落库 */
export function isDraftColumn(c: Pick<PlacementFieldItem, 'id'>): boolean {
  return c.id < 0
}

export interface ColumnDiff {
  /** 需删除的已落库列 id */
  removed: number[]
  /** 需新增的草稿列（临时负 id） */
  added: PlacementFieldItem[]
  /** 已落库列中属性有变化的，只带变化的字段 */
  updated: (Partial<ColumnProps> & { id: number })[]
  /** 是否需要重新保存顺序：有新增列，或已落库列的相对顺序变了 */
  orderChanged: boolean
}

/** 对比加载时的快照与当前草稿，得出保存时要调用的增 / 删 / 改 / 排序 */
export function diffColumns(
  original: readonly PlacementFieldItem[],
  draft: readonly PlacementFieldItem[]
): ColumnDiff {
  const draftIds = new Set(draft.map((c) => c.id))
  const removed = original.filter((c) => !draftIds.has(c.id)).map((c) => c.id)
  const added = draft.filter(isDraftColumn)
  const originalById = new Map(original.map((c) => [c.id, c]))
  const updated: ColumnDiff['updated'] = []
  for (const c of draft) {
    const before = originalById.get(c.id)
    if (!before) continue
    const prev = columnProps(before)
    const next = columnProps(c)
    const changed: Partial<ColumnProps> = {}
    for (const key of PROP_KEYS) {
      if (prev[key] !== next[key]) (changed as Record<string, unknown>)[key] = next[key]
    }
    if (Object.keys(changed).length) updated.push({ id: c.id, ...changed })
  }
  const keptOriginal = original.filter((c) => draftIds.has(c.id)).map((c) => c.id)
  const keptDraft = draft.filter((c) => originalById.has(c.id)).map((c) => c.id)
  const orderChanged = added.length > 0 || keptOriginal.join() !== keptDraft.join()
  return { removed, added, updated, orderChanged }
}

/** 草稿是否有未保存的改动 */
export function hasColumnChanges(diff: ColumnDiff): boolean {
  return !!(diff.removed.length || diff.added.length || diff.updated.length || diff.orderChanged)
}

/**
 * 生成排序请求：草稿顺序在前，服务端有、草稿里没有的列（他人同时新增的）按服务端顺序排到末尾，
 * 保证整个位置的 orderNum 连续不重复。extraIds 用于提示用户。
 * 调用前草稿临时列应已换成真实 id；server 需按 orderNum 升序。
 */
export function buildSortPayload(
  draft: readonly Pick<PlacementFieldItem, 'id'>[],
  server: readonly Pick<PlacementFieldItem, 'id'>[]
): { items: { id: number; orderNum: number }[]; extraIds: number[] } {
  const draftIds = new Set(draft.map((c) => c.id))
  const serverIds = new Set(server.map((c) => c.id))
  const extraIds = server.filter((c) => !draftIds.has(c.id)).map((c) => c.id)
  // 草稿里服务端已不存在的列（他人刚删掉的）不进排序请求，避免带上不存在的 id
  const kept = draft.filter((c) => serverIds.has(c.id)).map((c) => c.id)
  const items = [...kept, ...extraIds].map((id, i) => ({ id, orderNum: i + 1 }))
  return { items, extraIds }
}

/**
 * 保存中途刷新快照时，找出他人同时删掉的列：草稿里是已落库列（正 id）、旧快照有、服务端已经没有。
 * 这些列要从草稿剔除，否则会变成「幽灵列」：比对时看不到它的改动，排序请求却带着不存在的 id。
 */
export function findGoneColumns<T extends Pick<PlacementFieldItem, 'id'>>(
  prevOriginal: readonly Pick<PlacementFieldItem, 'id'>[],
  server: readonly Pick<PlacementFieldItem, 'id'>[],
  draft: readonly T[]
): T[] {
  const prevIds = new Set(prevOriginal.map((c) => c.id))
  const serverIds = new Set(server.map((c) => c.id))
  return draft.filter((c) => !isDraftColumn(c) && prevIds.has(c.id) && !serverIds.has(c.id))
}

/**
 * 保存中途刷新快照时，找出他人同时新增的列：服务端有、旧快照没有、草稿里也没有（没被临时列认领）。
 * 这些列要并进草稿，否则快照换成服务端现状后，它们会被当成「用户删掉的列」，下次保存时被删除。
 * 调用前草稿临时列应已换成真实 id。
 */
export function findForeignColumns<T extends Pick<PlacementFieldItem, 'id'>>(
  prevOriginal: readonly Pick<PlacementFieldItem, 'id'>[],
  server: readonly T[],
  draft: readonly Pick<PlacementFieldItem, 'id'>[]
): T[] {
  const seen = new Set([...prevOriginal.map((c) => c.id), ...draft.map((c) => c.id)])
  return server.filter((c) => !seen.has(c.id))
}

/**
 * 保存后按 dictCode 给草稿临时列找回服务端真实 id，返回「临时 id → 真实 id」。
 * knownIds 是本次保存前就已存在的列 id，这些 id 不会被认领：
 * 「删掉又拖回来」时如果删除失败，服务端仍留着旧列，临时列不会被认成旧列，
 * 重试时仍按「删除 + 新增」提交；服务端同编码的旧重复列同理不会被认领。
 */
export function matchServerIds(
  draft: readonly Pick<PlacementFieldItem, 'id' | 'dictCode'>[],
  server: readonly Pick<PlacementFieldItem, 'id' | 'dictCode'>[],
  knownIds: ReadonlySet<number>
): Map<number, number> {
  const idByCode = new Map<string, number>()
  for (const c of server) {
    if (knownIds.has(c.id) || idByCode.has(c.dictCode)) continue
    idByCode.set(c.dictCode, c.id)
  }
  const mapping = new Map<number, number>()
  for (const c of draft) {
    if (!isDraftColumn(c)) continue
    const realId = idByCode.get(c.dictCode)
    if (realId !== undefined) mapping.set(c.id, realId)
  }
  return mapping
}
