import test from 'node:test'
import assert from 'node:assert/strict'
import { CLUE_IMPORT_FIELDS } from './clueImportFields'

test('clue import fields match the writable fields on the create form', () => {
  const fieldsByProp = new Map(CLUE_IMPORT_FIELDS.map((field) => [field.prop, field]))

  assert.deepEqual(
    [...fieldsByProp.keys()],
    [
      'customerUnitName',
      'contactName',
      'contactPhone',
      'contactAddress',
      'regionPath',
      'detail'
    ]
  )
  assert.equal(fieldsByProp.get('customerUnitName')?.required, true)
  assert.equal(fieldsByProp.get('contactName')?.required, false)
  assert.equal(fieldsByProp.get('contactPhone')?.required, false)
  assert.equal(fieldsByProp.get('contactAddress')?.required, false)
  assert.equal(fieldsByProp.get('regionPath')?.required, true)
  assert.equal(fieldsByProp.get('detail')?.required, true)
})
