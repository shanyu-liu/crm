import request from '@/utils/http'
import type { UnitDeliveryProject } from './customerBusinessUnit'

/** 合同数据结构 */
export interface Contract {
  id: number
  code: string
  name: string
  customerId: number | null
  customerName: string
  /**
   * 客户业务编号（KH-年月-流水-校验位），读取时按 customerId 从客户档案实时反查
   *
   * 非快照是有意为之：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查结果恒等于现值，
   * 落快照要改上千条种子字面量且无收益。客户档案已删时为空串（与 customerName 空值口径一致）
   */
  customerCode: string
  /** 合同类型：单项合同/框架合同/子合同/订单/备忘录/附件/增补（见 config/contractRules） */
  contractType: string
  /** 上级合同 ID：独立签订类型为 null，其余按 CONTRACT_PARENT_TYPES 挂靠 */
  parentId: number | null
  /** 上级合同名称，读取时按 parentId 实时反查（上级合同可改名，不落快照） */
  parentName?: string
  /** 上级合同业务编号，读取时按 parentId 实时反查 */
  parentCode?: string
  /** 续签原合同 ID：由原合同「发起续签」起拟时落，仅新建可写 */
  renewSourceId?: number | null
  /** 续签原合同名称/编号，读取时按 renewSourceId 实时反查 */
  renewSourceName?: string
  renewSourceCode?: string
  /** 顺延到期日期：顺延审批通过回写，原结束日期不动 */
  extendedExpiryDate?: string | null
  /** 合同总金额（元） */
  amount: number
  /** 含增补合计（元）：自身金额 + 审批通过的下级增补金额，读取时派生 */
  totalWithSupplement?: number
  effectiveDate: string
  expiryDate: string
  /** 合同状态（9 值，见 CONTRACT_STATUSES） */
  status: string
  /** 作废/终止流程在审标记：作废审批中 | 终止审批中，无在审为 null */
  pendingAction?: string | null
  archiveStatus: string
  /** 合同经办人 ID：发起合同的人，新建默认当前用户 */
  ownerId: number
  /** 合同经办人姓名 */
  ownerName: string
  /** 合同经办部门 ID（组织架构多选） */
  handlerDeptIds?: number[]
  /** 合同经办部门名称（与 handlerDeptIds 同序） */
  handlerDeptNames?: string[]
  /** 交付部门 ID（组织架构多选） */
  deliveryDeptIds?: number[]
  /** 交付部门名称（与 deliveryDeptIds 同序） */
  deliveryDeptNames?: string[]
  /** 项目经理/负责人：合同约定的甲方/项目人员，非公司内部员工，手填 */
  projectManager?: string
  /** 市场人员 ID（系统用户） */
  marketUserId?: number | null
  /** 市场人员姓名 */
  marketUserName?: string
  /** 市场人员部门 ID（随市场人员带出） */
  marketDeptId?: number | null
  /** 市场人员部门名称 */
  marketDeptName?: string
  /** 归档人 ID（组织架构人员，必填单选）：负责该合同的档案归档，可查看合同但不能编辑 */
  archivistId?: number | null
  /** 归档人姓名：读取时按 archivistId 从人员档案实时反查 */
  archivistName?: string
  /** 当前用户仅凭归档人身份可见该合同（不在经办人数据范围内）：只读，隐藏一切写操作入口，读取时派生 */
  viewOnly?: boolean
  /** 甲方合同编号（选填） */
  partyAContractNo?: string
  /** 上一级公司：按 customerId 从客户档案实时派生，只读 */
  customerParentName?: string
  /** 客户所属类别（国企/民营/非法人）：按 customerId 从客户档案实时派生，只读 */
  customerCategory?: string
  /** 履约保证金（元）：按 biddingId 汇总招投标费用中「履约保证金」，读取时派生 */
  performanceBond?: number
  /** 客户经办人 */
  customerContact?: string
  /** 客户联系电话 */
  customerPhone?: string
  /** 顺延月数：续签方式为「自动顺延一次」时必填 */
  renewMonths?: number | null
  /** 备注 */
  remark?: string
  /** 附件（图片/word/excel/pdf），原型阶段仅记录文件名与大小(KB) */
  attachments?: { name: string; size: number }[]
  /** 是否扫描件归档：是 | 否，由归档流程回写 */
  archiveScan?: string
  /** 合同终止原因（status=合同终止 或终止审批中时有值） */
  terminateReason?: string
  /** 负责人工号（GH-年月-流水-校验位），读取时按 ownerId 从用户档案实时反查，与 ownerName 成对 */
  ownerCode?: string
  paymentAccount: string
  /** 合同内容技术标准服务要求：服务内容、员工岗位、项目人数、服务地等项目概要 */
  terms: string
  /** 合同新续：新签 | 续签 */
  renewFlag?: string
  /** 合同预估毛利（元） */
  grossProfit?: number
  /** 续签方式：无 | 一次性合同 | 自动顺延一次 */
  renewMode?: string
  /** 关联招投标项目 ID */
  biddingId?: number | null
  /** 关联招投标项目名称：与 biddingId 成对存在，供详情/导出展示真实名，无关联为 null */
  biddingName?: string | null
  /** 关联招投标项目业务编号（ZB-年月-流水-校验位），按 biddingId 实时反查，无关联为空串 */
  biddingCode?: string
  /** 是否原件归档：是 | 否 */
  archiveOriginal?: string
  /** 交付业务类别：支撑型/自营型 | 紧密型 */
  deliveryCategory?: string
  /** 交付信息（字段随交付业务类别不同，详见交付信息 schema） */
  deliveryInfo?: Record<string, unknown>
  /** 合同预计签订时间（YYYY-MM-DD），无合同报备起拟时填写，用于后续到期提醒补齐正式合同 */
  expectedSignDate?: string
  /** 我方签订主体 ID（关联合同主体配置，收入合同签订时选择） */
  signSubjectId?: number | null
  /** 我方签订主体名称（冗余存储，便于列表/详情直接展示） */
  signSubjectName?: string
  /** 我方签订主体业务编号（ZT-年月-流水-校验位），按 signSubjectId 实时反查，未选择为空串 */
  signSubjectCode?: string
  /** 是否已生成到期跟进线索（幂等标记，防止重复生成） */
  clueGenerated?: boolean
  /** 已生成的跟进线索 ID（clueGenerated 为 true 时有值） */
  generatedClueId?: number | null
  /** 作废原因（流程作废/合同作废时有值，1-5，见 CONTRACT_VOID_REASON_OPTIONS） */
  voidReason?: number | null
  /** 作废原因说明（作废时选填补充） */
  voidReasonDesc?: string
  /** 甲方经营单元 ID（选填，标记本合同归属甲方哪个分公司/部门），未标记为 null */
  businessUnitId?: number | null
  /**
   * 甲方经营单元名称，读取时按 businessUnitId 实时反查
   *
   * 非快照是有意为之：单元名称可编辑，落快照会在改名后静默过期且四种静态检查都查不出。
   * 未标记单元时为空串（与 businessUnitId 为 null 成对）
   */
  businessUnitName?: string
  createTime: string
  updateTime: string
}

/** 合同全景-关联合同精简信息 */
export interface PanoramaRelatedContract {
  id: number
  code: string
  name: string
  /** 合同类型（替代原关联关系：类型即决定其在关联组中的角色） */
  contractType: string
  amount: number
  status: string
}

/** 合同全景-经营数据统计（单位：元/份） */
export interface PanoramaStats {
  /** 关联合同数量（含最上层合同自身） */
  contractCount: number
  /** 签约总额 */
  totalAmount: number
  /** 交付项目数（不含作废合同下的项目） */
  deliveryProjectCount: number
  /** 各状态交付项目数：进行中 / 已完成 / 已暂停 */
  deliveryStatusCount: Record<string, number>
  /** 在岗服务人数（仅进行中项目，已完成/已暂停的人员已撤场） */
  serviceHeadcount: number
  /** 交付项目金额合计（各项目分摊金额之和） */
  deliveryAmount: number
  /** 已生效合同下的交付项目金额（「占签约总额」比例的分子） */
  effectiveDeliveryAmount?: number
}

/**
 * 合同全景-交付项目
 *
 * 数据来自甲方经营单元的交付项目，按关联组内全部合同的 contractId 汇总；
 * 合同编号/名称、经营单元名称均为读取时反查（源字段可编辑，不落快照）
 */
export interface PanoramaDeliveryProject extends UnitDeliveryProject {
  /** 交付归属经营单元名称 */
  businessUnitName: string
  /** 所属合同是否已作废（作废合同下的项目仍展示，但不计入统计） */
  contractVoided: boolean
}

/** 合同全景聚合数据 */
export interface ContractPanorama {
  /** 当前点击查看的合同（随节点切换） */
  currentContract: Contract
  /** 经营数据统计（关联组合计口径） */
  stats: PanoramaStats
  /** 交付项目（关联组内全部合同） */
  deliveryProjects: PanoramaDeliveryProject[]
  /** 关联合同清单（含最上层合同自身） */
  relatedContracts: PanoramaRelatedContract[]
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 合同列表扩展筛选参数（按合同字段筛选，均可选） */
export interface ContractListExtraParams {
  /** 甲方合同编号（模糊匹配） */
  partyAContractNo?: string
  /** 合同新续：新签 | 续签 */
  renewFlag?: string
  /** 客户所属类别：国企 | 民营 | 非法人（读取时派生字段） */
  customerCategory?: string
  /** 我方签订主体 ID */
  signSubjectId?: number
  /** 合同经办部门 ID（逗号分隔，前端已补齐子孙全选的父部门），合同任一经办部门命中即可 */
  handlerDeptIds?: string
  /** 交付部门 ID（逗号分隔，前端已补齐子孙全选的父部门），合同任一交付部门命中即可 */
  deliveryDeptIds?: string
  /** 市场人员 ID */
  marketUserId?: number
  /** 归档人 ID（精确匹配） */
  archivistId?: number
  /** 项目经理/负责人（模糊匹配） */
  projectManager?: string
  /** 客户经办人（模糊匹配） */
  customerContact?: string
  /** 关联招投标项目名称（模糊匹配） */
  biddingName?: string
  /** 是否原件归档：是 | 否 */
  archiveOriginal?: string
  /** 是否扫描件归档：是 | 否 */
  archiveScan?: string
  /** 在审流程：作废审批中 | 终止审批中 | 变更审批中 | 顺延审批中 | 无 */
  pendingAction?: string
  /** 作废原因（1-5） */
  voidReason?: number
  /** 到期日期起（YYYY-MM-DD，含） */
  expiryStart?: string
  /** 到期日期止（YYYY-MM-DD，含） */
  expiryEnd?: string
}

/**
 * 获取合同列表（分页）
 * GET /admin/crm/contract/list
 */
export function getContractList(params?: ContractListParams) {
  return request.get<PageData<Contract>>({ url: '/admin/crm/contract/list', params })
}

/** 合同列表查询参数：基础筛选 + 分页 + 按合同字段扩展的筛选 */
export interface ContractListParams extends ContractListExtraParams {
  code?: string
  name?: string
  customerName?: string
  contractType?: string
  /** 关联招投标项目 ID（精确匹配） */
  biddingId?: number
  /** 多个类型（逗号分隔），供上级合同下拉按挂靠表过滤 */
  contractTypes?: string
  status?: string
  /** 多个状态（逗号分隔），供下拉按有效状态过滤 */
  statuses?: string
  /** 是否包含失效终态（流程作废/合同作废/合同终止），默认包含 */
  excludeDead?: boolean
  archiveStatus?: string
  /** 合同经办人人员档案编号（精确匹配；缺编号的历史记录不命中） */
  ownerId?: number | string
  /** 创建时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 创建时间范围止（YYYY-MM-DD，含当日全天） */
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 流程作废（未提交/已驳回 → 流程作废，无需审批；须填作废原因）
 * POST /admin/crm/contract/process-void/:id
 */
export function processVoidContract(
  id: number,
  data: { voidReason: number; voidReasonDesc?: string }
) {
  return request.post({ url: `/admin/crm/contract/process-void/${id}`, data })
}

/**
 * 发起合同作废审批（审批通过且原件/扫描件均未归档；审批期间状态不变，挂「作废审批中」标记）
 * POST /admin/crm/contract/apply-void/:id
 */
export function applyVoidContract(
  id: number,
  data: { voidReason: number; voidReasonDesc?: string }
) {
  return request.post({ url: `/admin/crm/contract/apply-void/${id}`, data })
}

/**
 * 发起合同终止审批（已生效合同；审批期间状态不变，挂「终止审批中」标记）
 * POST /admin/crm/contract/apply-terminate/:id
 */
export function applyTerminateContract(id: number, data: { terminateReason: string }) {
  return request.post({ url: `/admin/crm/contract/apply-terminate/${id}`, data })
}

/**
 * 获取合同详情
 * GET /admin/crm/contract/detail/:id
 */
export function getContractDetail(id: number) {
  return request.get<Contract>({ url: `/admin/crm/contract/detail/${id}` })
}

/**
 * 新增合同
 * POST /admin/crm/contract/add
 */
export function addContract(data: Partial<Contract>) {
  return request.post({ url: '/admin/crm/contract/add', data })
}

/** 合同导入关联名称批量反查入参：只传文件里出现过的名称/编号 */
export interface ContractImportRefQuery {
  customerNames: string[]
  subjectNames: string[]
  deptNames: string[]
  userNames: string[]
  /** 市场人员工号：同名人员按工号区分 */
  userCodes?: string[]
  parentCodes: string[]
  biddingRefs: string[]
}

/** 合同导入关联名称批量反查结果：各类匹配到的候选，同名部门/用户可能多条 */
export interface ContractImportRefResult {
  /** 客户：按编号或名称命中，code 为客户编号（同名客户按编号区分） */
  customers: Array<{ id: number; name: string; code?: string }>
  subjects: Array<{ id: number; name: string }>
  depts: Array<{ id: number; name: string }>
  /** 市场人员：按工号或姓名命中，code 为工号（同名人员按工号区分） */
  users: Array<{ id: number; name: string; code?: string }>
  parents: Array<{ id: number; code: string; contractType: string }>
  biddings: Array<{ id: number; code: string; name: string; voided: boolean; bidResult: string }>
}

/**
 * 合同批量导入：关联名称批量反查
 * POST /admin/crm/contract/import/resolve-refs
 * 失败提示由导入流程统一给出，故关闭请求层的默认错误弹窗
 */
export function resolveContractImportRefs(data: ContractImportRefQuery) {
  return request.post<ContractImportRefResult>({
    url: '/admin/crm/contract/import/resolve-refs',
    data,
    showErrorMessage: false
  })
}

/**
 * 更新合同
 * PUT /admin/crm/contract/update
 */
export function updateContract(data: Partial<Contract> & { id: number }) {
  return request.put({ url: '/admin/crm/contract/update', data })
}

/**
 * 发起合同变更审批（已生效且无在审流程的合同编辑基本信息）
 * 改动只存审批单，期间合同状态不变、挂「变更审批中」标记；审批通过才生效，驳回丢弃
 * POST /admin/crm/contract/apply-change/:id
 */
export function applyContractChange(id: number, data: Partial<Contract>) {
  return request.post({ url: `/admin/crm/contract/apply-change/${id}`, data })
}

/**
 * 获取合同全景聚合数据（关联合同 + 交付项目 + 收款/开票统计）
 * GET /admin/crm/contract/panorama/:id
 */
export function getContractPanorama(id: number) {
  return request.get<ContractPanorama>({ url: `/admin/crm/contract/panorama/${id}` })
}
