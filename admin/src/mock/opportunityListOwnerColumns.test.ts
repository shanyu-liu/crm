import assert from 'node:assert/strict'
import test from 'node:test'

import { mockFieldPlacements } from './dict/fieldPlacements'

test('负责人所属部门紧跟商机三个列表的负责人列', () => {
  const opportunityLists = ['opportunity_list', 'opportunity_pending', 'opportunity_sea']

  for (const subPage of opportunityLists) {
    const columns = mockFieldPlacements
      .filter(
        (field) =>
          field.menu === 'opportunity' &&
          field.subPage === subPage &&
          field.subModule === 'list_column' &&
          field.nodeType === 'column'
      )
      .sort((left, right) => left.orderNum - right.orderNum)

    const ownerIndex = columns.findIndex((field) => field.dictCode === 'opportunityOwnerName')
    const departmentIndex = columns.findIndex((field) => field.dictCode === 'ownerDeptName')

    assert.ok(ownerIndex >= 0, `${subPage} 应包含负责人列`)
    assert.equal(departmentIndex, ownerIndex + 1, `${subPage} 的负责人所属部门应紧跟负责人`)
  }
})
