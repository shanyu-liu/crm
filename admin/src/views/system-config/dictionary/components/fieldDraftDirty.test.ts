// 字段属性面板判脏纯函数单测：覆盖失焦保存与离开页面前 flush 共用的判脏口径
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SYNCED_INVALID,
  defaultValueKindOf,
  isFieldDraftDirty,
  isTitleDirty,
  resolveDefaultValue,
  snapshotOf,
  type FieldTextDraft
} from './fieldDraftDirty'

/** 构造一份文本类草稿，未传字段取空值 */
function makeDraft(patch: Partial<FieldTextDraft> = {}): FieldTextDraft {
  return { dictName: '', placeholder: '', defaultText: '', defaultBool: false, ...patch }
}

test('控件类型映射到默认值控件形态', () => {
  assert.equal(defaultValueKindOf('switch'), 'switch')
  assert.equal(defaultValueKindOf('number'), 'number')
  assert.equal(defaultValueKindOf('amount'), 'number')
  assert.equal(defaultValueKindOf('textarea'), 'text')
  assert.equal(defaultValueKindOf('select'), 'none')
  assert.equal(defaultValueKindOf(undefined), 'none')
})

test('默认值草稿按控件形态归并为落库形态', () => {
  assert.equal(resolveDefaultValue('number', makeDraft({ defaultText: '12' })), 12)
  assert.equal(resolveDefaultValue('number', makeDraft({ defaultText: 'abc' })), null)
  assert.equal(resolveDefaultValue('number', makeDraft({ defaultText: '' })), null)
  assert.equal(resolveDefaultValue('text', makeDraft({ defaultText: '' })), null)
  assert.equal(resolveDefaultValue('switch', makeDraft({ defaultBool: true })), true)
  assert.equal(resolveDefaultValue('none', makeDraft({ defaultText: 'x' })), null)
})

test('未改动的草稿不判脏（回填后立即失焦或离开不发请求）', () => {
  const draft = makeDraft({ dictName: '客户名称', placeholder: '请输入', defaultText: '5' })
  const synced = snapshotOf('number', draft)
  assert.equal(isFieldDraftDirty('number', draft, synced), false)
})

test('仅首尾空格或数字写法差异不判脏', () => {
  const synced = snapshotOf('number', makeDraft({ dictName: '金额', defaultText: '5' }))
  const draft = makeDraft({ dictName: '  金额 ', defaultText: '5.0' })
  assert.equal(isFieldDraftDirty('number', draft, synced), false)
})

test('名称、提示语、文本默认值任一改动即判脏', () => {
  const base = makeDraft({ dictName: '电话', placeholder: '请输入', defaultText: '' })
  const synced = snapshotOf('text', base)
  assert.equal(isFieldDraftDirty('text', { ...base, dictName: '手机' }, synced), true)
  assert.equal(isFieldDraftDirty('text', { ...base, placeholder: '请填写' }, synced), true)
  assert.equal(isFieldDraftDirty('text', { ...base, defaultText: '1' }, synced), true)
})

test('保存失败使快照失效后必定判脏，离开时重发', () => {
  const draft = makeDraft({ dictName: '地址' })
  const synced = { ...snapshotOf('text', draft), dictName: SYNCED_INVALID }
  assert.equal(isFieldDraftDirty('text', draft, synced), true)
  assert.equal(isTitleDirty('基本信息', SYNCED_INVALID), true)
})

test('分组标题按去首尾空格后比较', () => {
  assert.equal(isTitleDirty(' 基本信息 ', '基本信息'), false)
  assert.equal(isTitleDirty('联系信息', '基本信息'), true)
})
