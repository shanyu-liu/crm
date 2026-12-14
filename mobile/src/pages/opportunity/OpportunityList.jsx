/**
 * OpportunityList - 我的商机（嵌入「商机」页签或独立打开）
 * 默认不限负责人，显示服务端按数据范围给出的全部可见商机（普通人 = 本人，上级 = 本人 + 所有层级下属，超管 = 全部）
 * 筛选子页面里切换阶段（含已作废）、转化状态、创建人；超管可按任意负责人筛选，有下属时可按本人或下属筛选
 * 卡片：商机名 + 阶段 / 转化状态；金额；客户 · 来源；底栏负责人（无则公海池）· 下次跟进（逾期标红）；已作废显示作废原因
 * 写跟进、调整状态、转招投标、作废、恢复在详情页操作
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AddOutline } from 'antd-mobile-icons'
import ListShell from '@/components/layout/ListShell'
import PagedList from '@/components/list/PagedList'
import ListHeader from '@/components/list/ListHeader'
import FilterPage from '@/components/list/FilterPage'
import ListCard from '@/components/list/ListCard'
import { countActive } from '@/components/list/filterRules'
import { useUser } from '@/store/userContext'
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { buildQuery } from '@/utils/query'
import { shortAmount } from '@/utils/format'
import { getOpportunityList, getVoidOpportunityList, STAGE_OPTIONS, SOURCE_FILTER_OPTIONS, LEAD_LEVEL_OPTIONS, sourceMap, convertStatusMap } from '@/api/opportunity'
import { OppStatusTag } from './OpportunityTags'
import { ownerText, oppFollowFoot } from './opportunityRules'

const RANGES = { createRange: ['startTime', 'endTime'], followRange: ['recentFollowStartTime', 'recentFollowEndTime'] }
// 「阶段」：阶段 + 已作废（作废商机单独查询）
const STAGE_FILTER = [...STAGE_OPTIONS, { label: '已作废', value: 'void' }]
// 「转化状态」：选项同 Web 端 convertStatusMap
const CONVERT_OPTIONS = Object.entries(convertStatusMap).map(([value, label]) => ({ label, value }))


/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.scopeInfo] useScope 结果
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function OpportunityList({ embedded, scopeInfo, segment, add }) {
  const navigate = useNavigate()
  const { profile } = useUser()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('opp-mine-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const myId = scopeInfo?.myId ?? profile?.id
  const isAdmin = scopeInfo?.isAdmin ?? !!profile?.isAdmin
  const subIds = useMemo(() => scopeInfo?.subordinateIds || [], [scopeInfo?.subordinateIds])
  const hasTeam = subIds.length > 0
  const isVoid = values.stage === 'void'

  // 「负责人」「创建人」可选范围：超管不限；有下属时为本人 + 下属；都不是时不提供这两个筛选
  const canPickPerson = isAdmin || hasTeam
  const personFilters = useMemo(() => {
    if (!canPickPerson) return []
    const personFilter = isAdmin ? undefined : (p) => p.id === myId || subIds.includes(p.id)
    return [
      { key: 'ownerIds', label: '负责人', type: 'person', multiple: true, personFilter },
      { key: 'creatorId', label: '创建人', type: 'person', personFilter }
    ]
  }, [canPickPerson, isAdmin, myId, subIds])

  const filters = useMemo(() => [
    { key: 'stage', label: '阶段', type: 'select', options: STAGE_FILTER },
    { key: 'convertStatus', label: '转化状态', type: 'select', options: CONVERT_OPTIONS },
    ...personFilters,
    { key: 'leadLevel', label: '商机等级', type: 'select', options: LEAD_LEVEL_OPTIONS },
    { key: 'source', label: '商机来源', type: 'select', options: SOURCE_FILTER_OPTIONS },
    { key: 'customerName', label: '所属客户', type: 'customerName' },
    { key: 'regionPath', label: '所在区域', type: 'region' },
    { key: 'code', label: '商机编号', type: 'text' },
    { key: 'createRange', label: '创建时间', type: 'dateRange' },
    { key: 'followRange', label: '最近跟进时间', type: 'dateRange' }
  ], [personFilters])

  // 默认不传负责人 / 创建人，由服务端按数据范围返回；会话里残留的无效人员（如换账号前选的）剔除后回到「不限」
  // 剔除后的值同时用于筛选徽标、筛选页草稿与实际查询，三者保持一致
  const effectiveValues = useMemo(() => {
    // 旧会话里的单值 ownerId 与可选范围无关，不论权限数据是否就绪都先丢弃，避免成为隐藏查询条件
    let base = values
    if ('ownerId' in values) {
      base = { ...values }
      delete base.ownerId
    }
    // 权限数据（人员、部门树）未就绪时不剔除，避免误删会话里合法的负责人 / 创建人；服务端仍按数据范围兜底
    if (scopeInfo && !scopeInfo.ready && !isAdmin) return base
    const inScope = (id) => id == null || (canPickPerson && (isAdmin || id === myId || subIds.includes(id)))
    // 负责人多选：逐个剔除不在可选范围内的人员，全部剔除时回到「不限」
    const rawOwners = Array.isArray(base.ownerIds) ? base.ownerIds : []
    const ownerIds = rawOwners.filter((id) => id != null && inScope(id))
    const ownerOk = ownerIds.length === rawOwners.length
    if (ownerOk && inScope(base.creatorId)) return base
    return {
      ...base,
      ownerIds: ownerIds.length ? ownerIds : undefined,
      creatorId: inScope(base.creatorId) ? base.creatorId : undefined
    }
  }, [values, scopeInfo, canPickPerson, isAdmin, myId, subIds])
  const { stage, ...rest } = effectiveValues
  const query = { ...buildQuery(rest, RANGES), name: keyword || undefined, stage: isVoid ? undefined : stage }
  const queryKey = JSON.stringify({ query, isVoid })

  const renderItem = (o) => (
    <ListCard
      title={o.name}
      tag={<OppStatusTag opp={o} />}
      amount={shortAmount(o.budget)}
      meta={[{ icon: 'building', parts: [o.customerName, sourceMap[o.source]] }]}
      desc={isVoid && o.voidReason ? `作废原因：${o.voidReason}` : undefined}
      foot={{ name: o.ownerName, empty: ownerText(o), ...oppFollowFoot(o, isVoid) }}
      onClick={() => navigate(`/opportunity/${o.id}`)}
    />
  )

  return (
    <ListShell embedded={embedded} title="我的商机" add={{ icon: <AddOutline />, label: '新增商机', onClick: () => navigate('/opportunity/new') }}>
      <ListHeader
        embedded={embedded}
        searchKey="opp-mine-kw"
        placeholder="搜索商机名称"
        filterCount={countActive(filters, effectiveValues)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => (isVoid ? getVoidOpportunityList : getOpportunityList)({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText={isVoid ? '暂无已作废商机' : '暂无商机，可以去「公海池」认领'}
      />
      <FilterPage visible={filterOpen} filters={filters} values={effectiveValues} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}