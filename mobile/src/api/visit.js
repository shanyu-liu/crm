/**
 * 客户拜访 API（复用 admin 接口定义，路径与后台一致）
 * - getVisitList：GET /admin/crm/visit/list
 * - getVisitDetail：GET /admin/crm/visit/detail/:id
 * - getVisitApplicant：GET /admin/crm/visit/applicant 申请人与部门（当前登录人）
 * - addVisit：POST /admin/crm/visit/add；updateVisit：PUT /admin/crm/visit/update
 * - updateVisitVisibility：PUT /admin/crm/visit/visibility
 * - deleteVisit：DELETE /admin/crm/visit/delete/:id
 * - addVisitTodo / submitVisitTodoFeedback / discardVisitTodo：/admin/crm/visit/todo/*
 */
export * from '@admin/api/visit'
export { getVisitVisibilityLabel, isVisitReadOnly, VISIT_VISIBILITY_LABELS } from '@admin/utils/visitVisibility'
