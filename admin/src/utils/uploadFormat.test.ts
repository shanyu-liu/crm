import assert from 'node:assert/strict'
import test from 'node:test'
import { formatUploadAccept } from './uploadFormat'

test('formats accepted extensions as explicit readable file types', () => {
  assert.equal(
    formatUploadAccept('.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png'),
    'PDF、DOC、DOCX、XLS、XLSX、JPG、JPEG、PNG'
  )
})

test('deduplicates formats and reports unrestricted accept values', () => {
  assert.equal(formatUploadAccept('.pdf,.PDF,image/png'), 'PDF、PNG')
  assert.equal(formatUploadAccept(''), '不限格式')
})
