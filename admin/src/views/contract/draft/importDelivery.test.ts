import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SUPPORT_DELIVERY_FIELDS,
  TIGHT_DELIVERY_FIELDS,
  DELIVERY_IMPORT_ENUM_CODES
} from './importDelivery'

test('交付信息每个枚举导入列都登记了枚举字典编码', () => {
  const missing = [...SUPPORT_DELIVERY_FIELDS, ...TIGHT_DELIVERY_FIELDS]
    .filter((field) => field.type === 'enum' || field.type === 'multiEnum')
    .filter((field) => !DELIVERY_IMPORT_ENUM_CODES[field.prop])
    .map((field) => field.prop)

  assert.deepEqual(missing, [])
})

test('交付信息导入字段的表头在两张字段表之间不重名', () => {
  const propsByLabel = new Map<string, string[]>()
  for (const field of [...SUPPORT_DELIVERY_FIELDS, ...TIGHT_DELIVERY_FIELDS]) {
    propsByLabel.set(field.label, [...(propsByLabel.get(field.label) ?? []), field.prop])
  }
  const duplicates = [...propsByLabel.entries()].filter(([, props]) => props.length > 1)

  assert.deepEqual(duplicates, [])
})

test('交付信息导入字段的 prop 不重复', () => {
  const fields = [...SUPPORT_DELIVERY_FIELDS, ...TIGHT_DELIVERY_FIELDS]
  const props = fields.map((field) => field.prop)

  assert.equal(new Set(props).size, props.length)
})
