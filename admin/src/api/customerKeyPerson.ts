import request from '@/utils/http'
import type { ApprovalMeta, ApprovalSubmitResult } from './customerApproval'

/** 客户关键人信息数据结构 */
export interface KeyPerson {
  id: number
  /** 归属客户 ID */
  customerId: number
  /** 姓名 */
  name: string
  /** 所属类别：国企 / 民营 / 非法人 */
  category: string
  /** 所在部门 */
  department: string
  /** 职务层级：高层 / 中层 / 基层 / 其他 */
  title: string
  /** 联系电话（手机号或座机） */
  phone: string
  /** 认可度：支持 / 不支持 */
  attitude: string
  /** 性格类型 */
  personality: string
  /** 个人爱好 */
  hobby: string
  /** 生日 YYYY-MM-DD */
  birthday: string
  /** 录入人 */
  creatorName: string
  /** 录入部门 */
  creatorDept: string
  /** 状态：1 启用 / 0 停用 */
  status: number
  createTime: string
  updateTime: string
}

/** 关键人列表项（含关联交付项目数量、审批派生字段） */
export interface KeyPersonListItem extends KeyPerson, ApprovalMeta {
  /** 关联的交付项目数量 */
  deliveryProjectCount: number
}

/** 关键人列表查询参数 */
export interface KeyPersonListParams {
  customerId: number
  name?: string
  status?: number
}

/** 关键人关联的交付项目（回源经营单元下的同一份交付项目数据） */
export interface DeliveryProject {
  id: number
  /** 归属关键人 ID */
  keyPersonId: number
  /** 交付项目所属经营单元 ID */
  businessUnitId: number
  /** 关联合同 ID */
  contractId: number
  /** 在岗服务人数 */
  serviceHeadcount: number
  /** 项目名称 */
  name: string
  /** 所属合同名称 */
  contractName: string
  /** 所属合同编号 */
  contractCode: string
  /** 交付类别：支撑型/自营型 / 紧密型 */
  deliveryCategory: string
  /** 项目金额（元）：合同金额中分摊给本项目的部分 */
  amount: number
  /** 交付负责人 */
  managerName: string
  /** 项目状态：进行中 / 已完成 / 已暂停 */
  status: string
  /** 项目开始日期 YYYY-MM-DD */
  startDate: string
  /** 项目结束日期 YYYY-MM-DD */
  endDate: string
  /** 项目进度百分比 0-100 */
  progress: number
}

/** 关键人关联交付项目汇总 */
export interface DeliveryProjectSummary {
  /** 项目总数 */
  total: number
  /** 项目总金额（元） */
  totalAmount: number
  /** 进行中数量 */
  inProgress: number
  /** 已完成数量 */
  completed: number
}

/** 关键人关联交付项目查询结果 */
export interface KeyPersonDeliveryProjectsResult {
  list: DeliveryProject[]
  summary: DeliveryProjectSummary
}

/**
 * 获取指定客户的关键人列表（列表项含关联交付项目数量）
 * GET /admin/crm/customer/key-person/list
 */
export function getKeyPersonList(params: KeyPersonListParams) {
  return request.get<KeyPersonListItem[]>({
    url: '/admin/crm/customer/key-person/list',
    params
  })
}

/**
 * 获取指定关键人关联的交付项目明细与汇总
 * GET /admin/crm/customer/key-person/delivery-projects
 */
export function getKeyPersonDeliveryProjects(keyPersonId: number) {
  return request.get<KeyPersonDeliveryProjectsResult>({
    url: '/admin/crm/customer/key-person/delivery-projects',
    params: { keyPersonId }
  })
}

/**
 * 新增客户关键人
 * POST /admin/crm/customer/key-person/add
 */
export function addKeyPerson(data: Partial<KeyPerson>) {
  return request.post<KeyPerson>({
    url: '/admin/crm/customer/key-person/add',
    data
  })
}

/**
 * 变更客户关键人（有改动时转待生效变更；仅切换状态直接生效）
 * PUT /admin/crm/customer/key-person/update
 */
export function updateKeyPerson(data: Partial<KeyPerson> & { id: number }) {
  return request.put<ApprovalSubmitResult>({
    url: '/admin/crm/customer/key-person/update',
    data
  })
}

/**
 * 删除客户关键人
 * DELETE /admin/crm/customer/key-person/delete/:id
 */
export function deleteKeyPerson(id: number) {
  return request.del({
    url: `/admin/crm/customer/key-person/delete/${id}`
  })
}

/** 所属类别选项 */
export const CATEGORY_OPTIONS = ['国企', '民营', '非法人']

/** 职务层级选项 */
export const TITLE_OPTIONS = ['高层', '中层', '基层', '其他']

/** 认可度选项 */
export const ATTITUDE_OPTIONS = ['支持', '不支持']

/** 状态选项 */
export const KEY_PERSON_STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 }
]

/** 状态值 → 中文映射（由状态选项派生，供列表/导出统一取用，避免各处硬编码） */
export const keyPersonStatusMap: Record<number, string> = KEY_PERSON_STATUS_OPTIONS.reduce(
  (acc, cur) => {
    acc[cur.value] = cur.label
    return acc
  },
  {} as Record<number, string>
)

/** 认可度标签样式映射 */
export const attitudeTagMap: Record<string, 'success' | 'danger'> = {
  支持: 'success',
  不支持: 'danger'
}

/** 交付项目状态标签样式映射 */
export const projectStatusTagMap: Record<string, 'primary' | 'success' | 'info'> = {
  进行中: 'primary',
  已完成: 'success',
  已暂停: 'info'
}
