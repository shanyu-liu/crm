import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SUPPORT_DELIVERY_FIELDS,
  TIGHT_DELIVERY_FIELDS,
  DELIVERY_IMPORT_ENUM_CODES,
  validateDeliveryInfo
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

// 3.5.6.1-2：税金收取标准为「其他」时，支撑型/自营型须填其他说明，紧密型非必填（与表单编排一致）
test('税金收取标准其他说明按合同类别区分必填', () => {
  const msg = '税金收取标准为其他时须填写其他说明'
  const base = { businessType: '岗位外包', taxStandard: '其他' }
  assert.ok(validateDeliveryInfo('支撑型/自营型', { ...base }).includes(msg))
  assert.ok(!validateDeliveryInfo('紧密型', { ...base }).includes(msg))
  assert.ok(
    !validateDeliveryInfo('支撑型/自营型', { ...base, taxStandardOther: '说明' }).includes(msg)
  )
})

// 紧密型残保金收取规则始终必填，与是否收取无关；支撑型/自营型不走此条
test('紧密型缺残保金收取规则时提示请填写残保金收取规则', () => {
  const msg = '请填写残保金收取规则'
  const base = { businessType: '岗位外包', disabilityFund: '否' }
  assert.ok(validateDeliveryInfo('紧密型', { ...base }).includes(msg))
  assert.ok(
    !validateDeliveryInfo('紧密型', { ...base, disabilityFundRule: '不收取' }).includes(msg)
  )
  assert.ok(!validateDeliveryInfo('支撑型/自营型', { ...base }).includes(msg))
})
