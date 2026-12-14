/**
 * ClueList - 我的线索（嵌入「线索」页签或独立打开）
 * 默认不限负责人，显示服务端按数据范围给出的全部可见有效线索（普通人 = 本人，上级 = 本人 + 所有层级下属，超管 = 全部）
 * 筛选子页面里切换转化状态 / 已作废；超管可按任意负责人筛选，有下属时可按本人或下属筛选
 * 卡片：客户名 + 状态；区域 · 来源；底栏负责人 · 最近跟进（写跟进、转商机、作废、恢复有效在详情页操作）
 */
import { useState } from 'react'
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
import { getClueList, sourceTypeMap } from '@/api/clue'
import { ClueStatusTag } from './clueHelpers'
import { clueTitle, clueRegion } from './clueRules'
import { useClueFilters } from './useClueFilters'

const RANGES = { createRange: ['startTime', 'endTime'], followRange: ['recentFollowStartTime', 'recentFollowEndTime'] }

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.scopeInfo] useScope 结果（我的编号、下属编号、是否超管）
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function ClueList({ embedded, scopeInfo, segment, add }) {
  const navigate = useNavigate()
  const { profile } = useUser()
  // 搜索词只在搜索二级页生效（记在地址上）；筛选在本次会话内保留，进详情再返回不丢
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('clue-mine-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const { filters, effectiveValues } = useClueFilters(values, scopeInfo, profile)
  const isVoid = values.status === 'void'
  const { status, ...rest } = effectiveValues
  const query = {
    ...buildQuery(rest, RANGES),
    customerUnitName: keyword || undefined,
    validStatus: isVoid ? 2 : 1,
    convertState: !isVoid && status ? status : undefined
  }
  const queryKey = JSON.stringify(query)

  const renderItem = (c) => (
    <ListCard
      title={clueTitle(c)}
      tag={<ClueStatusTag clue={c} />}
      meta={[{ icon: 'pin', parts: [clueRegion(c), sourceTypeMap[c.sourceType]] }]}
      foot={{ name: c.ownerName, text: c.recentFollowTime ? `最近跟进 ${String(c.recentFollowTime).slice(5, 16)}` : '暂未跟进' }}
      onClick={() => navigate(`/clue/${c.id}`)}
    />
  )

  return (
    <ListShell embedded={embedded} title="我的线索" add={{ icon: <AddOutline />, label: '新增线索', onClick: () => navigate('/clue/new') }}>
      <ListHeader
        embedded={embedded}
        searchKey="clue-mine-kw"
        placeholder="搜索客户名称"
        filterCount={countActive(filters, effectiveValues)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => getClueList({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText={isVoid ? '暂无已作废线索' : '暂无线索，可以去「公海池」认领'}
      />

      <FilterPage visible={filterOpen} filters={filters} values={effectiveValues} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}