import assert from 'node:assert/strict'
import { test } from 'node:test'

import { filterArchiveRecords } from './contractArchiveFilter'

test('filters archive records by archive type', () => {
  const records = [{ archiveType: '原件' }, { archiveType: '扫描件' }, { archiveType: '原件' }]

  assert.deepEqual(filterArchiveRecords(records, '原件'), [records[0], records[2]])
  assert.deepEqual(filterArchiveRecords(records, '扫描件'), [records[1]])
  assert.equal(filterArchiveRecords(records, '').length, records.length)
})
