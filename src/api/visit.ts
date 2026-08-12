import request from '@/utils/http'

/** 拜访附件（仅记录文件名与格式，不做真实上传） */
export interface VisitAttachment {
  name: string
  format: string
  size: number
}

/** 待办任务状态：pending 待反馈 / done 已反馈完成 */
export type VisitTodoStatus = 'pending' | 'done'

/** TO DO 清单待办任务 */
export interface VisitTodo {
  /** 待办唯一标识（落库时由后端生成，用于关联工作台待办） */
  id?: number
  content: string
  assignee: string
  dueDate: string
  /** 处理状态 */
  status?: VisitTodoStatus
  /** 反馈结果（自定义填写文本） */
  feedback?: string
  /** 反馈附件清单 */
  feedbackAttachments?: VisitAttachment[]
  /** 反馈时间 */
  feedbackTime?: string
}

/** 客户拜访数据结构（字段对照客户拜访管理清单） */
export interface Visit {
  id: number
  /** 拜访日期 */
  visitDate: string
  /** 申请人 */
  applicant: string
  /** 申请部门 */
  applicantDept: string
  /** 客户 ID */
  customerId: number | null
  /** 客户名称 */
  customerName: string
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
  customerName?: string
  applicant?: string
  visitMethod?: string
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<Visit>>({ url: '/admin/crm/visit/list', params })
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
