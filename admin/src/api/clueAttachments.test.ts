import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeClueAttachments } from '../utils/clueAttachments'

test('normalizeClueAttachments keeps file metadata without source URLs', () => {
  assert.deepEqual(
    normalizeClueAttachments([
      { name: '招标文件.pdf', size: 2048, url: 'https://bid.example.com/files/a.pdf' },
      {
        name: '公告截图.png',
        size: 512,
        url: 'http://bid.example.com/screens/a.png',
        type: 'image/png'
      }
    ]),
    [
      { name: '招标文件.pdf', size: 2048 },
      { name: '公告截图.png', size: 512, type: 'image/png' }
    ]
  )
})

test('normalizeClueAttachments ignores URL values and skips unnamed files', () => {
  assert.deepEqual(
    normalizeClueAttachments([
      { name: '历史附件.docx', size: 100 },
      { name: '无效协议.zip', size: 100, url: 'javascript:alert(1)' },
      { name: '', size: 100, url: 'https://bid.example.com/empty' },
      { name: '缺少地址.pdf', size: 100, url: '' }
    ]),
    [
      { name: '历史附件.docx', size: 100 },
      { name: '无效协议.zip', size: 100 },
      { name: '缺少地址.pdf', size: 100 }
    ]
  )
})
