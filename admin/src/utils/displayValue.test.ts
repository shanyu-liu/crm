import test from 'node:test'
import assert from 'node:assert/strict'
import { formatDisplayValue } from './displayValue'

test('formats attachment objects as readable file names', () => {
  assert.equal(
    formatDisplayValue([
      { name: '招标文件.pdf', size: 1024 },
      { fileName: '技术方案.docx', url: 'https://files.example.test/2' }
    ]),
    '招标文件.pdf、技术方案.docx'
  )
})

test('formats primitive arrays and avoids leaking object stringification', () => {
  assert.equal(formatDisplayValue(['华东', '华南']), '华东、华南')
  assert.equal(formatDisplayValue({ url: 'https://example.test' }), '-')
  assert.equal(formatDisplayValue(null), '-')
})
