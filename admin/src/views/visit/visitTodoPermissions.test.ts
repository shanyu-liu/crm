import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldShowDiscardVisitTodoAction } from './visitTodoPermissions'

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
