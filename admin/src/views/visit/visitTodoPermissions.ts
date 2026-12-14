export type VisitTodoActionContext = 'visit-management' | 'workbench'
export type VisitTodoActionStatus = 'pending' | 'done' | 'discarded'

export function shouldShowDiscardVisitTodoAction(
  status: VisitTodoActionStatus,
  context: VisitTodoActionContext
): boolean {
  return status === 'pending' && context === 'visit-management'
}

/**
 * 详情里是否显示「可见范围切换」：服务端判定可切换（申请人本人），且不在工作台只读入口
 * （与编辑、新增待办、废弃同口径：工作台打开的拜访详情一律只读）
 * @param record 拜访记录
 * @param context 打开详情的入口
 */
export function shouldShowVisibilityToggle(
  record: { canChangeVisibility?: boolean } | null | undefined,
  context: VisitTodoActionContext
): boolean {
  return record?.canChangeVisibility === true && context !== 'workbench'
}

/**
 * 能否编辑/删除拜访、布置/废弃待办：以服务端返回的 canEdit 为准（仅申请人本人）；
 * 上级、待办负责人等只能查看，缺省按不可操作处理
 * @param record 拜访记录（列表行、客户详情拜访分区行或详情）
 */
export function canManageVisitRecord(record?: { canEdit?: boolean } | null): boolean {
  return record?.canEdit === true
}

/**
 * 能否填写这条待办的反馈：只有待反馈状态、且服务端判定当前登录人是该待办负责人
 * @param todo 待办行
 */
export function canFeedbackVisitTodo(
  todo?: { id?: number; status?: string; canFeedback?: boolean } | null
): boolean {
  return !!todo && todo.id != null && todo.status === 'pending' && todo.canFeedback === true
}
