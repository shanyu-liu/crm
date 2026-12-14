import assert from 'node:assert/strict'
import test from 'node:test'
import {
  shouldShowDiscardVisitTodoAction,
  shouldShowVisibilityToggle
} from './visitTodoPermissions'

// 3.5.7.2-2：工作台只读打开拜访详情时不显示可见范围切换，与编辑/新增待办/废弃一致
test('工作台拜访详情不显示可见范围切换', () => {
  assert.equal(shouldShowVisibilityToggle({ canChangeVisibility: true }, 'workbench'), false)
})

test('拜访记录管理页申请人可切换可见范围', () => {
  assert.equal(shouldShowVisibilityToggle({ canChangeVisibility: true }, 'visit-management'), true)
  assert.equal(
    shouldShowVisibilityToggle({ canChangeVisibility: false }, 'visit-management'),
    false
  )
})

test('工作台拜访待办不显示废弃操作', () => {
  assert.equal(shouldShowDiscardVisitTodoAction('pending', 'workbench'), false)
})

test('拜访记录管理页仍可废弃待反馈待办', () => {
  assert.equal(shouldShowDiscardVisitTodoAction('pending', 'visit-management'), true)
})

test('已反馈或已废弃的待办均不显示废弃操作', () => {
  assert.equal(shouldShowDiscardVisitTodoAction('done', 'visit-management'), false)
  assert.equal(shouldShowDiscardVisitTodoAction('discarded', 'visit-management'), false)
})
