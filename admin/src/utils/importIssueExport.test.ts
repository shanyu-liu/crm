import assert from 'node:assert/strict'
import test from 'node:test'
import { buildImportIssueExport } from './importIssueExport'

test('failed import export repeats row context and exports one row per issue', () => {
  const result = buildImportIssueExport(
    [
      {
        index: 7,
        raw: { 项目名称: '项目甲', 项目金额: 'abc' },
        errors: ['金额格式错误', '金额超过范围'],
        issues: [
          { field: '项目金额', value: 'abc', message: '必须为数字' },
          { field: '项目金额', value: 'abc', message: '金额超过范围' }
        ]
      }
    ],
    [
      { prop: 'name', label: '项目名称', required: true, type: 'text' },
      { prop: 'amount', label: '项目金额', required: true, type: 'number' }
    ]
  )

  assert.deepEqual(result.columns.map((column) => column.label), [
    'Excel行号',
    '问题字段',
    '单元格内容',
    '问题说明',
    '项目名称',
    '项目金额'
  ])
  assert.equal(result.rows.length, 2)
  assert.equal(result.rows[0].__row, 7)
  assert.equal(result.rows[0].__value, 'abc')
  assert.equal(result.rows[1].__message, '金额超过范围')
  assert.equal(result.rows[1]['项目名称'], '项目甲')
})
