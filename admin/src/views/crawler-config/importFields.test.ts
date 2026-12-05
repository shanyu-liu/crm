import assert from 'node:assert/strict'
import test from 'node:test'
import { CRAWLER_IMPORT_FIELDS } from './importFields'

test('crawler import template treats the login password as optional', () => {
  const passwordField = CRAWLER_IMPORT_FIELDS.find((field) => field.prop === 'password')
  assert.equal(passwordField?.required, false)
})
