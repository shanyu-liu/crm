import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error Node's native TypeScript loader needs the explicit extension.
import { formatMaterialFileSize, getMaterialFileNames } from './materialLibrary.ts'

test('material preview lists uploaded attachments and falls back for legacy records', () => {
  assert.deepEqual(
    getMaterialFileNames({
      materialName: '企业资质',
      attachments: [{ fileName: '营业执照.pdf' }, { fileName: '资质说明.docx' }]
    }),
    ['营业执照.pdf', '资质说明.docx']
  )
  assert.deepEqual(getMaterialFileNames({ materialName: '企业资质', attachments: [] }), [
    '企业资质.pdf'
  ])
})

test('material preview formats sizes in readable units', () => {
  assert.equal(formatMaterialFileSize(0), '0 KB')
  assert.equal(formatMaterialFileSize(350), '350 KB')
  assert.equal(formatMaterialFileSize(1536), '1.5 MB')
})
