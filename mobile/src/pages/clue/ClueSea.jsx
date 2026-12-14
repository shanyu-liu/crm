/**
 * ClueSea - 线索公海池：没有负责人的线索，任何人都可以认领为自己负责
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
import { useRequest } from '@/hooks/useRequest'
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { buildQuery } from '@/utils/query'
import { getClueSeaPoolList, getClueCreatorOptions, CLUE_SOURCE_TYPE_OPTIONS, sourceTypeMap } from '@/api/clue'
import { clueTitle, clueRegion } from './clueRules'

const RANGES = { createRange: ['startTime', 'endTime'] }

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function ClueSea({ embedded, segment, add }) {
  const navigate = useNavigate()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('clue-sea-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const { data: creators } = useRequest(() => getClueCreatorOptions('sea').then(({ data }) => data || []).catch(() => []), 'clue-creators-sea')

  const filters = useMemo(() => [
    { key: 'sourceType', label: '线索来源', type: 'select', options: CLUE_SOURCE_TYPE_OPTIONS },
    { key: 'regionPath', label: '所在区域', type: 'region' },
    { key: 'code', label: '线索编号', type: 'text' },
    { key: 'contactName', label: '联系人姓名', type: 'text' },
    { key: 'creatorName', label: '创建人', type: 'select', options: (creators || []).map((n) => ({ label: n, value: n })) },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [creators])

  const query = { ...buildQuery(values, RANGES), customerUnitName: keyword || undefined }
  const queryKey = JSON.stringify(query)

  // 卡片只展示信息，认领在详情页吸底操作
  const renderItem = (c) => (
    <ListCard
      title={clueTitle(c)}
      tag={c.customerGrade ? <StatusTag>{c.customerGrade} 级客户</StatusTag> : null}
      meta={[{ icon: 'pin', parts: [clueRegion(c), sourceTypeMap[c.sourceType]] }]}
      foot={{ text: c.createTime ? `创建于 ${String(c.createTime).slice(0, 10)}` : undefined }}
      onClick={() => navigate(`/clue/${c.id}?from=sea`)}
    />
  )

  return (
    <ListShell embedded={embedded} title="线索公海池">
      <ListHeader
        embedded={embedded}
        searchKey="clue-sea-kw"
        placeholder="搜索客户名称"
        filterCount={countActive(filters, values)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => getClueSeaPoolList({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="公海池暂无线索"
      />
      <FilterPage visible={filterOpen} filters={filters} values={values} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}