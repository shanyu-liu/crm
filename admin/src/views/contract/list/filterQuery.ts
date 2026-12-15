// 合同列表筛选表单与查询参数映射：列表查询与 Excel 导出共用的单一真相源
// 零运行时依赖（仅类型导入），可被探针在 node 里直接实跑

/** 合同列表筛选表单（与列表页 filterForm 同构） */
export interface ContractFilterForm {
  code: string
  name: string
  customerName: string
  /** 合同类型（中文值，见 CONTRACT_TYPES） */
  contractType?: string
  status: string
  /** 合同经办人人员档案编号（精确匹配，D1） */
  ownerId?: number | null
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
  partyAContractNo: string
  renewFlag: string
  customerCategory: string
  signSubjectId: number | undefined
  /** 部门树多选：叶子 + 子孙全选的父/中间层部门 id（组件侧补齐） */
  handlerDeptIds: number[]
  deliveryDeptIds: number[]
  marketUserId: number | undefined
  archivistId: number | undefined
  projectManager: string
  customerContact: string
  biddingName: string
  archiveOriginal: string
  archiveScan: string
  pendingAction: string
  voidReason: number | undefined
  expiryRange?: [string, string]
}

/** 筛选表单初始值：页面初始化与重置共用，新增筛选项只改这一处 */
export function createContractFilterForm(): ContractFilterForm {
  return {
    code: '',
    name: '',
    customerName: '',
    ownerId: null,
    contractType: '',
    status: '',
    dateRange: undefined,
    partyAContractNo: '',
    renewFlag: '',
    customerCategory: '',
    signSubjectId: undefined,
    handlerDeptIds: [],
    deliveryDeptIds: [],
    marketUserId: undefined,
    archivistId: undefined,
    projectManager: '',
    customerContact: '',
    biddingName: '',
    archiveOriginal: '',
    archiveScan: '',
    pendingAction: '',
    voidReason: undefined,
    expiryRange: undefined
  }
}

/** 部门树节点最小形状 */
interface DeptKeyNode {
  id: number
  children?: DeptKeyNode[]
}

/**
 * 补齐部门勾选集合：ElTreeSelect 非严格勾选只回传叶子 id，而合同可挂在非叶子部门上，
 * 故把「子孙叶子全被勾选」的父/中间层部门 id 一并补回，否则挂在父部门上的合同会漏命中
 * @param tree 部门树
 * @param leaves 组件回传的勾选 id
 */
export function completeDeptKeys(tree: DeptKeyNode[], leaves: number[]): number[] {
  const picked = new Set(leaves)
  const out: number[] = []
  // map 而非 some/every：必须遍历全部子树，不能短路
  const walk = (node: DeptKeyNode): boolean => {
    const all = node.children?.length ? node.children.map(walk).every(Boolean) : picked.has(node.id)
    if (all) out.push(node.id)
    return all
  }
  tree.forEach(walk)
  return out
}

/** 可选数值：null（输入框清空）/undefined 统一视为未筛选，0 保留 */
const optNum = (v: number | null | undefined) => (v == null ? undefined : v)

/**
 * 筛选表单 → 列表查询参数：列表与导出共用，避免两处各写一份导致「界面筛 20 条、导出拿全量」
 * @param f 筛选表单
 */
export function buildContractQuery(f: ContractFilterForm) {
  return {
    code: f.code || undefined,
    name: f.name || undefined,
    customerName: f.customerName || undefined,
    contractType: f.contractType || undefined,
    status: f.status || undefined,
    ownerId: optNum(f.ownerId),
    startTime: f.dateRange?.[0],
    endTime: f.dateRange?.[1],
    partyAContractNo: f.partyAContractNo || undefined,
    renewFlag: f.renewFlag || undefined,
    customerCategory: f.customerCategory || undefined,
    signSubjectId: optNum(f.signSubjectId),
    handlerDeptIds: f.handlerDeptIds?.length ? f.handlerDeptIds.join(',') : undefined,
    deliveryDeptIds: f.deliveryDeptIds?.length ? f.deliveryDeptIds.join(',') : undefined,
    marketUserId: optNum(f.marketUserId),
    archivistId: optNum(f.archivistId),
    projectManager: f.projectManager || undefined,
    customerContact: f.customerContact || undefined,
    biddingName: f.biddingName || undefined,
    archiveOriginal: f.archiveOriginal || undefined,
    archiveScan: f.archiveScan || undefined,
    pendingAction: f.pendingAction || undefined,
    voidReason: optNum(f.voidReason),
    expiryStart: f.expiryRange?.[0],
    expiryEnd: f.expiryRange?.[1]
  }
}
