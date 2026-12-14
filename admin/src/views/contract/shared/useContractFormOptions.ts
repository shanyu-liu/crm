/**
 * 合同基本信息表单的候选数据源：客户树、招投标、签订主体、部门树、用户、候选上级合同、经营单元。
 * 由 ContractBasicForm 独占使用，抽出来只为控制组件行数。
 */
import { ref } from 'vue'
import { getContractList, type Contract } from '@/api/contract'
import { getCustomerTree, type Customer } from '@/api/customer'
import { getBusinessUnitTree, type BusinessUnitTreeNode } from '@/api/customerBusinessUnit'
import { getBiddingList, type Bidding } from '@/api/bidding'
import { getFeeList } from '@/api/biddingFee'
import { getContractSubjectList, type ContractSubject } from '@/api/contractSubject'
import { getDepartmentTree, getUserList } from '@/api/organization'
import { CONTRACT_PARENT_TYPES } from '@/config/contractRules'
import { fetchAllPages } from '@/utils/http/pagination'

/** 部门树节点（组织架构接口返回的最小形状） */
export interface DeptNode {
  id: number
  name: string
  children?: DeptNode[]
}

/** 市场人员候选：系统用户 + 工号 + 所属部门 */
export interface MarketUserOption {
  id: number
  name: string
  code?: string
  departmentId: number | null
  departmentName: string
}

/** 在树中按 id 查找节点（客户树/部门树通用） */
export function findInTree<T extends { id: number; children?: T[] }>(
  tree: T[],
  id: number | null | undefined
): T | undefined {
  if (id == null) return undefined
  for (const node of tree) {
    if (node.id === id) return node
    if (node.children?.length) {
      const hit = findInTree(node.children, id)
      if (hit) return hit
    }
  }
  return undefined
}

/** 合同基本信息表单的候选数据 */
export function useContractFormOptions() {
  const customerTree = ref<Customer[]>([])
  const biddingOptions = ref<Bidding[]>([])
  const signSubjectOptions = ref<ContractSubject[]>([])
  const deptTree = ref<DeptNode[]>([])
  const marketUsers = ref<MarketUserOption[]>([])
  // 全部可作上级合同的候选（未作废/未终止），按当前合同类型在组件内二次过滤
  const parentCandidates = ref<Contract[]>([])
  const businessUnitTree = ref<BusinessUnitTreeNode[]>([])

  /** 一次性拉取全部候选；任一失败不阻断填写 */
  async function loadOptions() {
    // 可作为父合同的类型并集：子合同/订单/备忘录/附件/增补的父类型全集
    const parentTypes = Array.from(new Set(Object.values(CONTRACT_PARENT_TYPES).flat()))
    const results = await Promise.allSettled([
      getCustomerTree(),
      fetchAllPages((p) => getBiddingList(p)),
      // 仅拉取启用状态的合同主体作为签订主体候选
      fetchAllPages((p) => getContractSubjectList({ status: 1, ...p })),
      getDepartmentTree(),
      fetchAllPages((p) => getUserList({ status: 1, ...p })),
      fetchAllPages((p) =>
        getContractList({ contractTypes: parentTypes.join(','), excludeDead: true, ...p })
      )
    ])
    const [cust, bid, subject, dept, users, parents] = results
    if (cust.status === 'fulfilled') customerTree.value = cust.value.data || []
    // 关联项目只能选「未作废且已中标」的（一个项目可关联多份收入合同），服务端同样校验；
    // 列表接口默认排除已作废，这里仍显式判断，不依赖接口默认值
    if (bid.status === 'fulfilled') {
      biddingOptions.value = bid.value.filter((b) => !b.voided && b.bidResult === '已中标')
    }
    if (subject.status === 'fulfilled') signSubjectOptions.value = subject.value
    if (dept.status === 'fulfilled') deptTree.value = (dept.value.data as DeptNode[]) || []
    if (users.status === 'fulfilled') {
      marketUsers.value = users.value.map((u: any) => ({
        id: u.id,
        name: u.name,
        code: u.code || '',
        departmentId: u.department?.id ?? u.departmentId ?? null,
        departmentName: u.department?.name || ''
      }))
    }
    if (parents.status === 'fulfilled') parentCandidates.value = parents.value
  }

  /** 加载指定客户的经营单元树（仅启用状态），未选客户时清空候选 */
  async function loadBusinessUnitTree(customerId: number | null) {
    if (!customerId) {
      businessUnitTree.value = []
      return
    }
    try {
      // 只取启用且审批通过的单元：审批中的新单元尚未生效，不能被合同引用
      const { data } = await getBusinessUnitTree({ customerId, status: 1, approvedOnly: true })
      businessUnitTree.value = data || []
    } catch {
      // 候选加载失败不阻断填写：该字段选填
      businessUnitTree.value = []
    }
  }

  /**
   * 预估本合同的履约保证金（元），口径与 mock 读取时派生的 performanceBond 一致：
   * 一个项目可关联多份收入合同，履约保证金按费用指定的合同计；未指定合同的归项目首份合同
   * （未作废中 id 最小者）。新建合同（无 id）时，项目尚无其他合同才算项目首份合同
   * @param biddingId 关联项目
   * @param contractId 本合同 id（新建为空）
   */
  async function sumPerformanceBond(
    biddingId: number | null | undefined,
    contractId?: number | null
  ): Promise<number> {
    if (!biddingId) return 0
    try {
      const [fees, contracts] = await Promise.all([
        fetchAllPages((p) => getFeeList({ biddingId, feeType: '履约保证金', ...p })),
        fetchAllPages((p) => getContractList({ biddingId, excludeDead: true, ...p }))
      ])
      const others = contracts.filter((c) => c.id !== contractId)
      const primaryId = others.length
        ? Math.min(...others.map((c) => c.id), contractId ?? Infinity)
        : (contractId ?? null)
      const isPrimary = primaryId === (contractId ?? null)
      // 费用指定的合同不属于本项目（存量错挂）按未指定处理，与服务端同口径
      const projectIds = new Set([...others.map((c) => c.id), ...(contractId ? [contractId] : [])])
      const ownerOf = (cid: number | null) => (cid != null && projectIds.has(cid) ? cid : null)
      return fees
        .filter((f) => f.voidStatus !== '已作废')
        .filter((f) => {
          const owner = ownerOf(f.contractId)
          return owner != null ? owner === contractId : isPrimary
        })
        .reduce((sum, f) => sum + (Number(f.amount) || 0), 0)
    } catch {
      return 0
    }
  }

  return {
    customerTree,
    biddingOptions,
    signSubjectOptions,
    deptTree,
    marketUsers,
    parentCandidates,
    businessUnitTree,
    loadOptions,
    loadBusinessUnitTree,
    sumPerformanceBond
  }
}
