import request from '@/utils/http'
import type { VisitTodo } from './visit'
import type { VisitVisibility } from '@/utils/visitVisibility'
import type { ApprovalMeta, ApprovalSubmitResult } from './customerApproval'
import { getDepartmentTree } from './organization'

/** 客户附件（原型阶段仅记录文件名与大小） */
export interface CustomerAttachment {
  name: string
  size: number
  type?: string
}

/** 客户协同归属项：人员或部门 */
export interface CustomerAssignee {
  type: 'user' | 'dept'
  id: number
  /** 档案名称（读取时反查，提交时可不传） */
  name?: string
  /** 系统区域映射派生的本应归属人，不可移除 */
  isExpectedOwner?: boolean
}

/** 客户档案数据结构 */
export interface Customer {
  id: number
  /** 客户业务编号（KH-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  /** 客户状态：1 潜在客户 / 2 合作客户 */
  customerStatus: number
  name: string
  /** 客户简称 */
  shortName: string
  /** 客户税号：唯一 */
  taxNumber: string
  /** 所属类别：国企 / 民营上市 / 民营非上市 / 非法人 */
  category: string
  /** 客户类型：全国级 / 省级 / 地市级 / 县级 / 乡镇级 */
  customerType: string
  /** 客户所在地-省 */
  province: string
  /** 客户所在地-市 */
  city: string
  /** 客户所在地-详细地址（自填） */
  address: string
  /** 行业线 */
  industryLine: string
  parentId: number | null
  parentName: string
  /**
   * 上级客户业务编号（KH-年月-流水-校验位），读取时按 parentId 从客户档案实时反查
   *
   * 非快照是有意为之：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查结果恒等于现值。
   * 无上级客户（顶层）或上级已删时为空串，与 parentName 空值口径一致
   */
  parentCode: string
  level: number
  /** 所属部门（关联部门） */
  departmentId: number | null
  departmentName: string
  /** 所属部门编码（BM-年月-流水-校验位），读取时按 departmentId 从部门档案实时反查，未挂部门时为空串 */
  departmentCode?: string
  /** 客户经理（原负责人） */
  ownerId: number
  ownerName: string
  /** 交付负责人（组织架构人员，多选） */
  deliveryOwnerIds: number[]
  deliveryOwnerNames?: string
  /** 客户经理工号（GH-年月-流水-校验位），读取时按 ownerId 从用户档案实时反查，与 ownerName 成对 */
  ownerCode?: string
  /**
   * 协同归属：主客户经理之外的人员或部门（部门 = 其下所有在职人员都算客户经理）
   * 服务端只存 type+id，name 读取时实时反查
   */
  assignees: CustomerAssignee[]
  /** 协同归属展示文本（读取时派生，如「张三、销售部（部门）」），列表/详情/导出用 */
  assigneesText?: string
  /** 客户等级：A重点客户 / B成长客户 / C普通客户 */
  customerGrade: 'A' | 'B' | 'C'
  /** 客户来源：1-8 见 SOURCE_OPTIONS */
  source: number
  // ==================== 非国企补充信息（category ≠ 国企 时录入，全部非必填） ====================
  /** 公司成立时间（精确到日，YYYY-MM-DD） */
  establishDate: string
  /** 无欠税证明：有 / 无；空串表示未填 */
  taxClearanceStatus: string
  /** 无欠税证明附件（taxClearanceStatus=有 时提供，原型阶段仅记录文件名与大小） */
  taxClearanceFiles: CustomerAttachment[]
  /** 无欠税证明的缺失原因（taxClearanceStatus=无 时填写） */
  taxClearanceReason: string
  /** 是否承接过国企项目：是 / 否；空串表示未填 */
  soeProjectExperience: string
  /** 承接过的国企项目举例（soeProjectExperience=是 时填写） */
  soeProjectExample: string
  /** 客户单位的甲方客户名称（soeProjectExperience=是 时填写，该客户自己的甲方，自由填写） */
  clientPartyAName: string
  // ==================== 客户需求信息 ====================
  /** 人力资源服务业务需求 */
  hrServiceDemand: string
  /** 资金预算情况 */
  budgetInfo: string
  /** 竞争情况 */
  competitionInfo: string
  /** 合作情况 */
  cooperationInfo: string
  /** 附件（政府工作报告、讲话或新闻动态等） */
  attachments: CustomerAttachment[]
  remark: string
  hasContract: boolean
  createTime: string
  updateTime: string
  children?: Customer[]
  /** 新增审批状态（读取时派生，存量为审批通过） */
  approvalStatus?: ApprovalMeta['approvalStatus']
  /** 是否有审批中的变更申请（读取时派生） */
  pendingChange?: boolean
}

/**
 * 非国企补充信息里被联动隐藏的字段，按条件算出应清空的键
 *
 * 三对互斥关系（与 non_soe_info 位置下的四条联动规则一一对应）：
 * 无欠税证明≠有 → 清附件；≠无 → 清原因；是否承接过国企项目≠是 → 清举例与甲方客户名称。
 *
 * 为什么必须有这一层：联动规则只屏渲染不屏 model——`DynamicFormRuntime.getModel()`
 * 返回的是全量 model，被隐藏字段的值照样进 payload。而清空原先只挂在 change 事件上，
 * 加载路径（编辑态回填）不做过滤，于是「库里已有矛盾记录 → 打开编辑 → 不碰源字段直接保存」
 * 会把矛盾值原样写回，用户全程看不见那个字段。
 *
 * 放 api 层由前端与 mock 共用而非各写一份：判据是三对字段名 + 字面量 '是'/'有'/'无'，
 * 两份实现漂移的后果是「前端清了服务端没清」或反之，且四种静态检查全查不出。
 * mock 层 import 应用层模块有先例（见 src/mock/customer.ts 对 @/api/opportunity 的引用）。
 *
 * @param info 七个键的当前值（前端取草稿/model，服务端取合并后的记录——不能取请求体，
 *   局部更新的请求体里可能没有源字段，按它判会误清）
 * @returns 仅包含需要清空的键，无冲突时为空对象（供调用方直接展开合并）
 */
export function pruneHiddenNonSoeFields(
  info: Partial<
    Pick<
      Customer,
      | 'taxClearanceStatus'
      | 'taxClearanceFiles'
      | 'taxClearanceReason'
      | 'soeProjectExperience'
      | 'soeProjectExample'
      | 'clientPartyAName'
    >
  >
): Partial<Customer> {
  const patch: Partial<Customer> = {}
  if (info.taxClearanceStatus !== '有' && info.taxClearanceFiles?.length) {
    patch.taxClearanceFiles = []
  }
  if (info.taxClearanceStatus !== '无' && info.taxClearanceReason) {
    patch.taxClearanceReason = ''
  }
  if (info.soeProjectExperience !== '是') {
    if (info.soeProjectExample) patch.soeProjectExample = ''
    if (info.clientPartyAName) patch.clientPartyAName = ''
  }
  return patch
}

/** 客户列表查询参数 */
export interface CustomerListParams {
  /** 客户编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  taxNumber?: string
  industryLine?: string
  category?: string
  customerType?: string
  customerStatus?: number
  approvalStatus?: string
  customerGrade?: 'A' | 'B' | 'C'
  source?: number
  /** 客户经理：主客户经理或协同归属（含协同部门下的在职人员）命中即算 */
  ownerId?: number
  /**
   * 客户经理多选：命中其中任一人即匹配（每人按 ownerId 同一口径判定）；
   * 空数组或不传时不按客户经理过滤；与 ownerId 同传时取交集
   */
  ownerIds?: number[]
  parentName?: string
  /** 客户所在地省市路径（与省市字典 CHINA_REGIONS 同源；只选省时命中该省全部客户，选到市时精确到市） */
  regionPath?: string[]
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 获取客户列表（分页）
 * GET /admin/crm/customer/list
 */
export function getCustomerList(params?: CustomerListParams) {
  return request.get<{
    list: Customer[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/crm/customer/list',
    params
  })
}

/**
 * 获取客户详情
 * GET /admin/crm/customer/detail/:id
 */
export function getCustomerDetail(id: number) {
  return request.get<Customer>({
    url: `/admin/crm/customer/detail/${id}`
  })
}

/**
 * 新增客户（须审批：入库即「审批中」，审批通过前下游不可选）
 * POST /admin/crm/customer/add
 */
export function addCustomer(data: Partial<Customer>) {
  return request.post<Customer>({
    url: '/admin/crm/customer/add',
    data
  })
}

/**
 * 更新客户（有改动时转待生效变更，审批通过才写入；无改动直接返回 pending=false）
 * PUT /admin/crm/customer/update
 */
export function updateCustomer(data: Partial<Customer> & { id: number }) {
  return request.put<ApprovalSubmitResult>({
    url: '/admin/crm/customer/update',
    data
  })
}

/**
 * 删除客户
 * DELETE /admin/crm/customer/delete/:id
 */
export function deleteCustomer(id: number) {
  return request.del({
    url: `/admin/crm/customer/delete/${id}`
  })
}

/**
 * 配置客户层级关系（设置上级客户）
 * PUT /admin/crm/customer/set-parent
 */
export function setCustomerParent(id: number, parentId: number | null) {
  return request.put({
    url: '/admin/crm/customer/set-parent',
    data: { id, parentId }
  })
}

/**
 * 获取客户组织树
 * GET /admin/crm/customer/tree
 * @param params.includePending 是否包含未审批通过的客户；默认只给审批通过的（供下游选择），
 *   客户全景等查看场景传 true
 */
export function getCustomerTree(params?: { includePending?: boolean }) {
  return request.get<Customer[]>({
    url: '/admin/crm/customer/tree',
    params
  })
}

/** 客户全景经营数据概览（金额单位：元） */
export interface CustomerPanoramaStats {
  /** 商机数量（不含作废） */
  opportunityCount: number
  /** 跟进商机数（待跟进/跟进中/谈判中） */
  activeOpportunities: number
  /** 合同数量（不含未提交/已驳回/作废） */
  contractCount: number
  /** 签约总额（元） */
  totalAmount: number
  /** 履约合同数（审批通过/扫描件已归档） */
  activeContracts: number
  /** 已回款金额（元） */
  receivedAmount: number
  /** 拜访次数 */
  visitCount: number
}

/**
 * 获取客户全景经营数据概览（按客户汇总商机/合同/回款/拜访真实数据）
 * GET /admin/crm/customer/panorama/stats/:id
 */
export function getCustomerPanoramaStats(id: number) {
  return request.get<CustomerPanoramaStats>({ url: `/admin/crm/customer/panorama/stats/${id}` })
}

/**
 * 获取客户下拉选项（供商机/合同/招投标引用）
 * GET /admin/crm/customer/options
 * @param params.keyword 客户名称关键字（模糊匹配），不传返回全部
 * @param params.limit 最多返回条数，不传不限制
 */
export function getCustomerOptions(params?: { keyword?: string; limit?: number }) {
  return request.get<
    {
      id: number
      name: string
      level: number
      customerGrade: 'A' | 'B' | 'C' | ''
      industryLine: string
    }[]
  >({
    url: '/admin/crm/customer/options',
    params
  })
}

/** 客户关联商机精简信息（列展示：编号/名称/地区/来源/创建时间/状态，可跳转商机详情） */
export interface RelatedOpportunity {
  id: number
  /** 商机业务编号（SJ-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  name: string
  /** 业务地区（商机 businessRegion 单字段带出） */
  region: string
  /** 来源文案（mock 层按 sourceMap 预转，便于表格直接展示） */
  source: string
  /** 阶段即商机状态（1-8），列内经 stageTagMap 渲染带色标签 */
  stage: number
  createTime: string
}

/** 客户关联线索精简信息（列展示：编号/名称/地区/来源/创建时间/状态，可跳转线索详情） */
export interface RelatedClue {
  id: number
  /** 线索业务编号（XS-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  /** 线索名称：取关联客户名称（线索无独立名称字段） */
  name: string
  /** 地区文案（mock 层按 regionPath 拼接） */
  region: string
  /** 来源文案（mock 层按 sourceTypeMap 预转） */
  source: string
  /** 分配状态（1待分配 2已分配），列内经 clueAssignStatusMap 渲染带色标签 */
  assignStatus: number
  createTime: string
}

/** 客户关联合同精简信息 */
export interface RelatedContract {
  id: number
  code: string
  name: string
  amount: number
  status: string
  /** 在审流程：作废审批中 | 终止审批中 | 变更审批中 | 顺延审批中；null 表示无在审流程 */
  pendingAction?: string | null
  /** 扫描件是否已归档：是 | 否 */
  archiveScan?: string | null
  /** 原件是否已归档：是 | 否 */
  archiveOriginal?: string | null
}

/** 客户关联招投标项目精简信息（按项目所属客户匹配，可跳转招投标详情） */
export interface RelatedBidding {
  id: number
  /** 招投标项目业务编号，列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  name: string
  ownerName: string
  bidDeadline: string
  /** 项目状态（立项审批）：待提交/已提交/审批中/审批通过/已驳回 */
  approvalStatus: string
  /** 是否已作废：作废时项目状态列显示「项目作废」 */
  voided: boolean
  /** 投标结果（已中标/未中标/已流标/已废标，未出结果为空串；作废不影响投标结果） */
  bidResult: string
  createTime: string
}

/** 客户关联拜访精简信息 */
export interface RelatedVisit {
  id: number
  /** 拜访业务编号（BF-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  visitDate: string
  applicant: string
  /** 拜访记录的可见范围 */
  visibility?: VisitVisibility
  /** 当前登录人是否为可调整范围的申请人 */
  canChangeVisibility?: boolean
  /** 当前登录人能否编辑/删除该拜访：仅申请人本人 */
  canEdit?: boolean
  keyContact: string
  visitMethod: string
  communication: string
  overdue?: boolean
  /** 待办清单（含反馈结果），供拜访 Tab 展开展示 */
  todoList: VisitTodo[]
}

/** 客户下级精简信息 */
export interface SubCustomer {
  id: number
  /** 客户业务编号（KH-年月-流水-校验位），列表标识列取此字段，数字 id 仅内部跳转用 */
  code: string
  name: string
  industryLine: string
  /** 不在当前用户数据范围内时为 null（只返回名称） */
  customerStatus: number | null
  ownerName: string
  /** 负责人工号（GH-），与 ownerName 成对，服务端按 ownerId 实时反查 */
  ownerCode?: string
  /** 当前用户能否打开该客户详情；false 时只显示名称，其余字段置空 */
  accessible?: boolean
}

/**
 * 客户上级精简信息
 *
 * 字段与下级客户完全同构（两者都是客户档案自身的精简投影），故复用同一结构；
 * 两者在详情页合并为一个「上下级客户」Tab 展示（位置 rel_hierarchy 共用一套列编排），
 * 方向由页面读取时派生的「关系」列区分，接口仍按上级链 / 下级两个字段分别返回。
 */
export type ParentCustomer = SubCustomer

/** 客户详情聚合数据（基本信息 + 关联业务） */
export interface CustomerRelations {
  customer: Customer
  opportunities: RelatedOpportunity[]
  clues: RelatedClue[]
  contracts: RelatedContract[]
  biddings: RelatedBidding[]
  visits: RelatedVisit[]
  subCustomers: SubCustomer[]
  /**
   * 上级客户链路：按 parentId 逐级上溯，由近到远（第一条即直接上级）。
   * 只含本客户自身的挂靠链，不含兄弟节点与其它分支——与「组织树查看全量结构」不同。
   */
  parentCustomers: ParentCustomer[]
}

/**
 * 获取客户详情聚合数据（基本信息 + 关联商机/合同/拜访/下级客户）
 * GET /admin/crm/customer/relations/:id
 */
export function getCustomerRelations(id: number) {
  return request.get<CustomerRelations>({ url: `/admin/crm/customer/relations/${id}` })
}

/** 客户等级标签映射（A重点/B成长/C普通） */
export const gradeTagMap: Record<
  string,
  { label: string; tagType: 'success' | 'primary' | 'info' }
> = {
  A: { label: 'A', tagType: 'success' },
  B: { label: 'B', tagType: 'primary' },
  C: { label: 'C', tagType: 'info' }
}

/** 客户等级下拉选项（供筛选/表单） */
export const GRADE_OPTIONS = [
  { label: 'A（重点客户）', value: 'A' },
  { label: 'B（成长客户）', value: 'B' },
  { label: 'C（普通客户）', value: 'C' }
]

/**
 * 获取部门树（供「所属部门」级联选择）
 * GET /admin/sys/department/tree
 */
export function getCustomerDeptTree() {
  return getDepartmentTree()
}

/** 客户经理选项 */
export interface ManagerOption {
  id: number
  name: string
  /** 工号：同名人员按工号区分 */
  code?: string
  departmentId: number | null
  /** 账号状态：1 启用 / 0 停用（协同归属只能新加在职人员） */
  status?: number
}

/**
 * 获取指定部门下的人员（供「客户经理」按部门筛选）
 * GET /admin/sys/user/list
 * 分页接口，需要全量时用 fetchAllPages 翻页拉取
 * @param departmentId 部门 ID，不传则返回全部人员
 * @param page 分页参数
 */
export function getManagerOptions(
  departmentId: number | undefined,
  page: { page: number; pageSize: number }
) {
  return request.get<{
    list: ManagerOption[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/user/list',
    params: { departmentId, ...page }
  })
}
