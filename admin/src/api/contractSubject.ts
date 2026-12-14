import request from '@/utils/http'

/** 合同主体（收入合同签订时选择的我方签订主体） */
export interface ContractSubject {
  /** 合同主体编号（系统生成，列表/导出展示用） */
  id: number
  /** 合同主体编号（ZT-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  /** 合同主体名称 */
  subjectName: string
  /** 注册地 */
  registerPlace: string
  /** 数据项代码 */
  dataCode: string
  /** 启用状态：1 启用 0 停用 */
  status: number
  /** 财务编码 */
  financeCode: string
  /** 备注 */
  remark: string
  /** 扩展属性 */
  extAttr: string
  /** 创建人 */
  creatorName: string
  /** 创建人人员档案编号（D82），非人员创建人为 null */
  creatorId?: number | null
  createTime: string
  /** 修改人 */
  updaterName: string
  updateTime: string
}

/** 合同主体列表查询参数 */
export interface ContractSubjectListParams {
  /** 合同主体编号（ZT-年月-流水-校验位，模糊匹配） */
  code?: string
  /** 合同主体名称（模糊匹配） */
  subjectName?: string
  /** 合同主体（名称模糊匹配） */
  contractSubject?: string
  /** 启用状态 */
  status?: number
  /** 注册地（模糊匹配） */
  registerPlace?: string
  /** 数据项代码（模糊匹配） */
  dataCode?: string
  /** 财务编码（模糊匹配） */
  financeCode?: string
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  /** 创建时间起（含），格式 yyyy-MM-dd */
  startTime?: string
  /** 创建时间止（含），格式 yyyy-MM-dd */
  endTime?: string
  page?: number
  pageSize?: number
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取合同主体列表（分页）
 * GET /admin/crm/contract-subject/list
 */
export function getContractSubjectList(params?: ContractSubjectListParams) {
  return request.get<PageData<ContractSubject>>({
    url: '/admin/crm/contract-subject/list',
    params
  })
}

/**
 * 新增合同主体
 * POST /admin/crm/contract-subject/add
 */
export function addContractSubject(data: Partial<ContractSubject>) {
  return request.post({ url: '/admin/crm/contract-subject/add', data })
}

/**
 * 更新合同主体
 * PUT /admin/crm/contract-subject/update
 */
export function updateContractSubject(data: Partial<ContractSubject> & { id: number }) {
  return request.put({ url: '/admin/crm/contract-subject/update', data })
}

/**
 * 启用/停用合同主体
 * PUT /admin/crm/contract-subject/update-status
 */
export function updateContractSubjectStatus(id: number, status: number) {
  return request.put({ url: '/admin/crm/contract-subject/update-status', data: { id, status } })
}

/**
 * 删除合同主体
 * DELETE /admin/crm/contract-subject/delete/:id
 */
export function deleteContractSubject(id: number) {
  return request.del({ url: `/admin/crm/contract-subject/delete/${id}` })
}
