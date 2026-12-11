import assert from 'node:assert/strict'
import test from 'node:test'
import { createImportIssue } from './importIssue'

test('import issue keeps the Excel field, original value, and validation reason separate', () => {
  assert.deepEqual(createImportIssue('项目金额', 'abc', '「项目金额」必须为数字'), {
    field: '项目金额',
    value: 'abc',
    message: '「项目金额」必须为数字'
  })
  assert.deepEqual(createImportIssue('客户名称', '', '「客户名称」为必填项'), {
    field: '客户名称',
    value: '',
    message: '「客户名称」为必填项'
  })
})
