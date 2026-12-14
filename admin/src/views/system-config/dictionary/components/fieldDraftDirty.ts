// 字段属性面板草稿判脏（纯函数）：失焦保存与离开页面前的 flush 共用，
// 与「已同步」快照比较，只有真正改过才上抛保存（从 FieldPropertyPanel.vue 抽出，便于单测）
import type { PlacementFieldItem } from '@/api/dictionary'

/** 默认值控件形态：开关 / 数字 / 文本 / 不提供 */
export type DefaultValueKind = 'switch' | 'number' | 'text' | 'none'

/** 落库形态的默认值 */
export type FieldDefaultValue = PlacementFieldItem['defaultValue']

/** 属性面板的文本类草稿 */
export interface FieldTextDraft {
  dictName: string
  placeholder: string
  defaultText: string
  defaultBool: boolean
}

/** 最近一次回填或已上抛的取值（已归一化） */
export interface FieldSyncedSnapshot {
  dictName: string
  placeholder: string
  defaultValue: FieldDefaultValue
}

/** 快照失效哨兵：输入框录入不了该字符，保存失败后让判脏必定成立、下次失焦或离开时重发 */
export const SYNCED_INVALID = '\u0000'

/**
 * 按控件类型确定默认值控件形态：开关类为 switch，数字/金额为 number，基础文本类为 text，其余一期不提供
 * @param fieldType 控件类型
 * @returns 默认值控件形态
 */
export function defaultValueKindOf(fieldType: string | undefined): DefaultValueKind {
  if (fieldType === 'switch') return 'switch'
  if (fieldType === 'number' || fieldType === 'amount') return 'number'
  if (['text', 'textarea', 'phone', 'email'].includes(fieldType ?? '')) return 'text'
  return 'none'
}

/**
 * 把默认值草稿归并为落库形态（按控件形态取对应草稿字段）
 * @param kind 默认值控件形态
 * @param draft 默认值草稿
 * @returns 落库形态的默认值；数字非法或为空时为 null
 */
export function resolveDefaultValue(
  kind: DefaultValueKind,
  draft: Pick<FieldTextDraft, 'defaultText' | 'defaultBool'>
): FieldDefaultValue {
  if (kind === 'switch') return draft.defaultBool
  if (kind === 'number') {
    const n = Number(draft.defaultText)
    return draft.defaultText === '' || Number.isNaN(n) ? null : n
  }
  if (kind === 'text') return draft.defaultText || null
  return null
}

/**
 * 取草稿的归一化快照（名称、提示语去首尾空格，默认值归并为落库形态）
 * @param kind 默认值控件形态
 * @param draft 文本类草稿
 * @returns 归一化后的取值
 */
export function snapshotOf(kind: DefaultValueKind, draft: FieldTextDraft): FieldSyncedSnapshot {
  return {
    dictName: draft.dictName.trim(),
    placeholder: draft.placeholder.trim(),
    defaultValue: resolveDefaultValue(kind, draft)
  }
}

/**
 * 字段草稿相对「已同步」快照是否有未保存改动（两边同样归一化，避免空格、数字字符串误判）
 * @param kind 默认值控件形态
 * @param draft 当前草稿
 * @param synced 已同步快照
 * @returns 有改动返回 true
 */
export function isFieldDraftDirty(
  kind: DefaultValueKind,
  draft: FieldTextDraft,
  synced: FieldSyncedSnapshot
): boolean {
  const current = snapshotOf(kind, draft)
  return (
    current.dictName !== synced.dictName ||
    current.placeholder !== synced.placeholder ||
    current.defaultValue !== synced.defaultValue
  )
}

/**
 * 分组标题草稿是否有未保存改动
 * @param title 当前标题草稿
 * @param synced 已同步的标题（已去首尾空格）
 * @returns 有改动返回 true
 */
export function isTitleDirty(title: string, synced: string): boolean {
  return title.trim() !== synced
}
