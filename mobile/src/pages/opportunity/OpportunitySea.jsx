/**
 * OpportunitySea - 公海池（页面标题与视图名一致）：没有负责人的商机，任何人都可以认领为自己负责
 * 卡片不放操作，点击进入详情（?from=sea），在详情吸底「认领」；认领后归入「我的」
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ListShell from '@/components/layout/ListShell'
import PagedList from '@/components/list/PagedList'
import ListHeader from '@/components/list/ListHeader'
import FilterPage from '@/components/list/FilterPage'
import ListCard from '@/components/list/ListCard'
import { countActive } from '@/components/list/filterRules'
import StatusTag from '@/components/common/StatusTag'
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { buildQuery } from '@/utils/query'
import { shortAmount } from '@/utils/format'
import { getSeaPoolList, SOURCE_FILTER_OPTIONS, LEAD_LEVEL_OPTIONS, sourceMap } from '@/api/opportunity'

const RANGES = { createRange: ['startTime', 'endTime'] }

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function OpportunitySea({ embedded, segment, add }) {
  const navigate = useNavigate()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('opp-sea-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)

  const filters = useMemo(() => [
    { key: 'leadLevel', label: '商机等级', type: 'select', options: LEAD_LEVEL_OPTIONS },
    { key: 'source', label: '商机来源', type: 'select', options: SOURCE_FILTER_OPTIONS },
    { key: 'customerName', label: '所属客户', type: 'customerName' },
    { key: 'regionPath', label: '所在区域', type: 'region' },
    { key: 'code', label: '商机编号', type: 'text' },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [])

  const query = { ...buildQuery(values, RANGES), name: keyword || undefined }
  const queryKey = JSON.stringify(query)

  // 卡片只展示信息，认领在详情页吸底操作
  const renderItem = (o) => (
    <ListCard
      title={o.name}
      tag={o.leadLevel ? <StatusTag>{o.leadLevel} 级商机</StatusTag> : null}
      amount={shortAmount(o.budget)}
      meta={[{ icon: 'building', parts: [o.customerName, sourceMap[o.source]] }]}
      foot={{ text: o.createTime ? `创建于 ${String(o.createTime).slice(0, 10)}` : undefined }}
      onClick={() => navigate(`/opportunity/${o.id}?from=sea`)}
    />
  )

  return (
    <ListShell embedded={embedded} title="公海池">
      <ListHeader
        embedded={embedded}
        searchKey="opp-sea-kw"
        placeholder="搜索商机名称"
        filterCount={countActive(filters, values)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => getSeaPoolList({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="公海池暂无商机"
      />
      <FilterPage visible={filterOpen} filters={filters} values={values} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}