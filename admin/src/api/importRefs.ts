/**
 * 批量导入通用关联反查
 * 导入时前端只把文件里出现过的名称交给后端，后端按与单条录入相同的口径返回命中的候选；
 * 是否必填、查不到如何处理等逐行判断仍由各导入页按候选完成
 */
import request from '@/utils/http'

/** 批量反查入参：各类名称列表，未传的类别不查询 */
export interface ImportRefQuery {
  /** 客户单位名称（仅审批通过的客户） */
  customerUnitNames?: string[]
  /** 历史兼容：客户名称（仅审批通过的客户） */
  customerNames?: string[]
  /** 部门名称 */
  deptNames?: string[]
  /** 用户姓名（全部状态） */
  userNames?: string[]
  /** 用户姓名（仅启用） */
  activeUserNames?: string[]
  /** 用户工号（全部状态）：同名人员按工号区分 */
  userCodes?: string[]
  /** 用户工号（仅启用） */
  activeUserCodes?: string[]
  /** 待查重的客户名称：返回其中已被占用的（客户名称全系统唯一） */
  takenCustomerNames?: string[]
}

/** 命中的客户：附带拜访等导入需带出的冗余字段 */
export interface ImportRefCustomer {
  id: number
  name: string
  /** 客户等级 */
  customerGrade: string
  /** 上级客户名称 */
  parentName: string
  /** 下级客户名称（仅审批通过） */
  childNames: string[]
}

/** 命中的用户：附带所在部门（客户导入按客户经理带出所属部门） */
export interface ImportRefUser {
  id: number
  name: string
  /** 工号：同名人员的唯一区分依据 */
  code?: string
  /** 所在部门 ID（档案未挂部门时为 null） */
  departmentId?: number | null
  /** 所在部门名称 */
  departmentName?: string
}

/** 批量反查结果：各类命中的候选，同名时可能多条 */
export interface ImportRefResult {
  customers: ImportRefCustomer[]
  depts: Array<{ id: number; name: string }>
  users: ImportRefUser[]
  activeUsers: ImportRefUser[]
  /** 已被占用的客户名称（全部审批状态 + 在途改名） */
  takenCustomerNames: string[]
}

/**
 * 批量导入关联名称反查
 * POST /admin/sys/import/resolve-refs
 * 失败提示由导入流程统一给出，故关闭请求层的默认错误弹窗
 */
export function resolveImportRefs(data: ImportRefQuery) {
  return request.post<ImportRefResult>({
    url: '/admin/sys/import/resolve-refs',
    data,
    showErrorMessage: false
  })
}

/** 反查失败时统一抛出的提示：中止本次解析，避免整批行被误报「不存在」 */
export function importRefsLoadError(what: string): Error {
  return new Error(`加载${what}等关联数据失败，导入已中止，请稍后重试`)
}
