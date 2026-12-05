export type VisitTodoActionContext = 'visit-management' | 'workbench'
export type VisitTodoActionStatus = 'pending' | 'done' | 'discarded'

export function shouldShowDiscardVisitTodoAction(
  status: VisitTodoActionStatus,
  context: VisitTodoActionContext
): boolean {
  return status === 'pending' && context === 'visit-management'
}
