import request from '@/utils/http'
import type { VisitVisibility } from '@/utils/visitVisibility'

/** 拜访附件（仅记录文件名与格式，不做真实上传） */
export interface VisitAttachment {
  name: string
  format: string
  size: number
}

/** 待办任务状态：pending 待反馈 / done 已反馈完成 / discarded 已废弃 */
export type VisitTodoStatus = 'pending' | 'done' | 'discarded'

/** TO DO 清单待办任务 */
export interface VisitTodo {
  /** 待办唯一标识（落库时由后端生成，用于关联工作台待办） */
  id?: number
  content: string
  /** 负责人人员编号（认人只按编号） */
  assigneeId?: number | null
  /** 负责人姓名：服务端按编号从档案取，仅供展示 */
  assignee: string
  dueDate: string
  overdue?: boolean
  /** 处理状态 */
  status?: VisitTodoStatus
  /** 反馈结果（自定义填写文本） */
  feedback?: string
  /** 反馈附件清单 */
  feedbackAttachments?: VisitAttachment[]
  /** 反馈时间 */
  feedbackTime?: string
  /** 创建时间 */
  createTime?: string
  /** 更新时间 */
  updateTime?: string
  /** 当前登录人能否填写这条待办的反馈：只有该待办负责人可以，由服务端按人员编号判断 */
  canFeedback?: boolean
}

/** 客户拜访数据结构（字段对照客户拜访管理清单） */
export interface Visit {
  id: number
  /** 拜访业务编号（BF-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  /** 拜访日期 */
  visitDate: string
  /** 申请人 */
  applicant: string
  /** 申请部门 */
  applicantDept: string
  /** 可见范围，历史记录缺省为本人及上级可见 */
  visibility?: VisitVisibility
  /** 当前登录人是否可以切换可见范围，由服务端按申请人身份判断 */
  canChangeVisibility?: boolean
  /** 当前登录人能否编辑/删除拜访、布置/废弃待办：仅申请人本人，上级与待办负责人只读 */
  canEdit?: boolean
  /** 客户 ID */
  customerId: number | null
  /** 客户名称 */
  customerName: string
  /**
   * 客户业务编号（KH-年月-流水-校验位），读取时按 customerId 从客户档案实时反查
   *
   * 非快照是有意为之：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查结果恒等于现值。
   * 客户档案已删时为空串，与 customerName 空值口径一致
   */
  customerCode: string
  /** 上级客户（选中客户后自动带出） */
  parentCustomer: string
  /** 下级客户（选中客户后自动带出，多个用逗号分隔） */
  subCustomers: string
  /** 客户等级（A重点/B成长/C普通，与客户档案一致，选中客户后自动带出） */
  customerGrade: 'A' | 'B' | 'C' | ''
  /** 客户关键人 */
  keyContact: string
  /** 关键人所在部门 */
  contactDept: string
  /** 关键人职务层级 */
  jobLevel: string
  /** 拜访方式 */
  visitMethod: string
  /** 沟通内容 */
  communication: string
  /** 附件清单 */
  attachments: VisitAttachment[]
  /** TO DO 清单 */
  todoList: VisitTodo[]
  createTime: string
  updateTime: string
  overdue?: boolean
}

/** 职务层级枚举 */
export const JOB_LEVEL_OPTIONS = ['决策层', '管理层', '执行层']

/** 拜访方式枚举 */
export const VISIT_METHOD_OPTIONS = ['上门拜访', '电话拜访', '视频会议', '展会活动', '其他']

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取客户拜访列表（分页）
 * GET /admin/crm/visit/list
 */
export function getVisitList(params?: {
  /** 拜访编号（模糊匹配，大小写不敏感） */
  code?: string
  customerName?: string
  /** 所属客户编号（精确匹配，可与 customerName 同时传，条件为“与”） */
  customerId?: number | string
  /** 申请人的人员档案编号（精确匹配，不按姓名匹配；缺编号的历史记录不命中） */
  applicantId?: number | string
  /** 申请部门（文本模糊匹配） */
  applicantDept?: string
  visitMethod?: string
  /** 客户等级（A重点/B成长/C普通，精确匹配） */
  customerGrade?: 'A' | 'B' | 'C'
  /** 关键人职务层级（决策层/管理层/执行层，精确匹配） */
  jobLevel?: string
  startDate?: string
  endDate?: string
  /** 创建时间起（YYYY-MM-DD，按日期部分含当天比较） */
  createStartTime?: string
  /** 创建时间止（YYYY-MM-DD，按日期部分含当天比较） */
  createEndTime?: string
  overdue?: boolean | 'true' | 'false' | ''
  visibility?: VisitVisibility
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<Visit>>({ url: '/admin/crm/visit/list', params })
}

/**
 * 获取单条拜访记录详情（供外部页面携带 id 跳转后打开详情）
 * GET /admin/crm/visit/detail/:id
 */
export function getVisitDetail(id: number) {
  return request.get<Visit>({ url: `/admin/crm/visit/detail/${id}` })
}

/**
 * 获取拜访申请人（当前登录人及其所属部门）。申请人由服务端按登录人写入，不可代填
 * GET /admin/crm/visit/applicant
 */
export function getVisitApplicant() {
  return request.get<{ applicant: string; applicantDept: string }>({
    url: '/admin/crm/visit/applicant'
  })
}

/**
 * 新增客户拜访
 * POST /admin/crm/visit/add
 */
export function addVisit(data: Partial<Visit>) {
  return request.post({ url: '/admin/crm/visit/add', data })
}

/**
 * 更新客户拜访
 * PUT /admin/crm/visit/update
 */
export function updateVisit(data: Partial<Visit> & { id: number }) {
  return request.put({ url: '/admin/crm/visit/update', data })
}

/** 由申请人设置拜访记录可见范围。PUT /admin/crm/visit/visibility */
export function updateVisitVisibility(id: number, visibility: VisitVisibility) {
  return request.put<Pick<Visit, 'visibility' | 'updateTime'>>({
    url: '/admin/crm/visit/visibility',
    data: { id, visibility }
  })
}

/**
 * 删除客户拜访
 * DELETE /admin/crm/visit/delete/:id
 */
export function deleteVisit(id: number) {
  return request.del({ url: `/admin/crm/visit/delete/${id}` })
}

/** 待办反馈提交参数 */
export interface VisitTodoFeedbackParams {
  /** 拜访记录 ID */
  visitId: number
  /** 待办任务 ID */
  todoId: number
  /** 反馈结果文本 */
  feedback: string
  /** 反馈附件 */
  feedbackAttachments?: VisitAttachment[]
}

/**
 * 提交拜访待办的反馈结果（拜访详情/工作台待办均调用此接口）
 * 提交后自动将待办标记为已反馈，并关闭对应的工作台待办提醒
 * POST /admin/crm/visit/todo/feedback
 */
export function submitVisitTodoFeedback(data: VisitTodoFeedbackParams) {
  return request.post({ url: '/admin/crm/visit/todo/feedback', data })
}

/** 待办新增/编辑参数（编辑时携带 todoId） */
export interface VisitTodoSaveParams {
  /** 拜访记录 ID */
  visitId: number
  /** 待办任务 ID（编辑时必传，新增时不传） */
  todoId?: number
  /** 待办内容 */
  content: string
  /** 负责人人员编号（服务端按编号取档案姓名，不采信回传姓名） */
  assigneeId: number
  /** 截止时间 YYYY-MM-DD HH:mm（必填，服务端校验） */
  dueDate: string
}

/**
 * 新增拜访待办任务（新增后自动生成对应的工作台待办提醒）
 * POST /admin/crm/visit/todo/add
 */
export function addVisitTodo(data: VisitTodoSaveParams) {
  return request.post<VisitTodo>({ url: '/admin/crm/visit/todo/add', data })
}

/**
 * 编辑拜访待办任务（仅待反馈的待办可编辑，同步刷新工作台待办提醒）
 * PUT /admin/crm/visit/todo/update
 */
export function updateVisitTodo(data: VisitTodoSaveParams & { todoId: number }) {
  return request.put<VisitTodo>({ url: '/admin/crm/visit/todo/update', data })
}

/**
 * 废弃拜访待办任务（软删除，标记为已废弃并关闭对应工作台待办提醒）
 * POST /admin/crm/visit/todo/discard
 */
export function discardVisitTodo(data: { visitId: number; todoId: number }) {
  return request.post<VisitTodo>({ url: '/admin/crm/visit/todo/discard', data })
}
