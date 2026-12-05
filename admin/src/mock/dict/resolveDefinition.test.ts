import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dataKeyOf, resolvePlacementDefinition } from './resolveDefinition'

// 合成数据：同编码 shared 在两个位置各有定义，只有 A 位置的定义填了 dataKey
const posA = { menu: 'm', subPage: 'pa', subModule: 'sa' }
const posB = { menu: 'm', subPage: 'pb', subModule: 'sb' }
const defs = [
  { id: 1, dictCode: 'entityShared', dataKey: 'shared', ...posA },
  { id: 2, dictCode: 'entityPlain', ...posB }
]

test('定义精确命中本位置时采用其 dataKey', () => {
  const p = { dictCode: 'entityShared', ...posA }
  assert.equal(dataKeyOf(resolvePlacementDefinition(p, defs), p), 'shared')
})

test('降级借到别位置的定义时不采用其 dataKey，退回编码', () => {
  const p = { dictCode: 'entityShared', ...posB }
  const def = resolvePlacementDefinition(p, defs)
  assert.equal(def?.id, 1)
  assert.equal(dataKeyOf(def, p), 'entityShared')
})

test('精确命中但定义未填 dataKey 时与编码相同', () => {
  const p = { dictCode: 'entityPlain', ...posB }
  assert.equal(dataKeyOf(resolvePlacementDefinition(p, defs), p), 'entityPlain')
})

test('找不到定义退回编码，编排无编码返回空串', () => {
  const p = { dictCode: 'unknown', ...posA }
  assert.equal(dataKeyOf(resolvePlacementDefinition(p, defs), p), 'unknown')
  assert.equal(dataKeyOf(undefined, { ...posA }), '')
})

test('定义与编排都缺位置时不算精确命中，退回编码', () => {
  const p = { dictCode: 'entityNoPos' }
  const def = { id: 3, dictCode: 'entityNoPos', dataKey: 'noPos' }
  assert.equal(dataKeyOf(def, p), 'entityNoPos')
})

test('同位置不同编码的定义不算精确命中，退回编排编码', () => {
  const p = { dictCode: 'entityOther', ...posA }
  assert.equal(dataKeyOf(defs[0], p), 'entityOther')
})
