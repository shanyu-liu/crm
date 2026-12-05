import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getContractSubjectListMock } from './contractSubject'

test('支持按合同主体名称模糊筛选', () => {
  const byContractSubject = getContractSubjectListMock({ contractSubject: '人才浙江' })
  assert.ok(byContractSubject.pagination.total > 1)
  assert.ok(byContractSubject.list.every((item) => item.subjectName.includes('人才浙江')))
})
