import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatUploadAccept,
  isUploadOversize,
  UPLOAD_MAX_SIZE_MB,
  uploadOversizeMessage
} from './uploadFormat'

test('单文件上限统一 50MB：等于上限放行、超出拦截、大小未知放行', () => {
  const MB = 1024 * 1024
  assert.equal(UPLOAD_MAX_SIZE_MB, 50)
  assert.equal(uploadOversizeMessage('合同.pdf'), '文件「合同.pdf」超过 50MB，已移除')
  assert.equal(isUploadOversize(50 * MB), false)
  assert.equal(isUploadOversize(50 * MB + 1), true)
  assert.equal(isUploadOversize(30 * MB), false)
  assert.equal(isUploadOversize(undefined), false)
})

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
