import assert from 'node:assert/strict'
import test from 'node:test'
import { getTodoCustomerUnitName } from './workbench'

test('todo customer unit shows the customer name or a dash when no customer is linked', () => {
  assert.equal(getTodoCustomerUnitName(' 华能能源有限公司 '), '华能能源有限公司')
  assert.equal(getTodoCustomerUnitName(''), '-')
  assert.equal(getTodoCustomerUnitName(undefined), '-')
})
