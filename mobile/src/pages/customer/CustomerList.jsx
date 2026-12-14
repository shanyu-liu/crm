/**
 * CustomerList - 客户档案列表：只显示当前账号有权限的客户（服务端按「本人及下属，以及本人或本部门协同的客户」过滤）
 * 卡片：客户名 + 状态；等级 · 行业线 · 所在地；底栏客户经理 · 上级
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
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { useDictOptions } from '@/hooks/useDictOptions'
import { buildQuery } from '@/utils/query'
import { getCustomerList, formatCustomerRegion, CUSTOMER_APPROVAL_LABELS, GRADE_OPTIONS, CUSTOMER_ENUM } from '@/api/customer'
import { CustomerStatusTag } from './CustomerTags'

const RANGES = { createRange: ['startTime', 'endTime'] }
// 默认排序：按创建时间倒序，新建的客户在前（客户列表接口暂无排序参数约定，当前 mock 不处理排序）
const DEFAULT_SORT = { sortField: 'createTime', sortOrder: 'desc' }

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function CustomerList({ embedded, segment, add }) {
  const navigate = useNavigate()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('customer-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const status = useDictOptions(CUSTOMER_ENUM.status)
  const category = useDictOptions(CUSTOMER_ENUM.category)
  const industry = useDictOptions(CUSTOMER_ENUM.industryLine)
  const type = useDictOptions(CUSTOMER_ENUM.type)
  const source = useDictOptions(CUSTOMER_ENUM.source)

  const filters = useMemo(() => [
    { key: 'customerStatus', label: '状态', type: 'select', options: status.options },
    { key: 'customerGrade', label: '客户等级', type: 'select', options: GRADE_OPTIONS },
    { key: 'industryLine', label: '行业线', type: 'select', options: industry.options },
    { key: 'category', label: '所属类别', type: 'select', options: category.options },
    { key: 'customerType', label: '客户类型', type: 'select', options: type.options },
    { key: 'source', label: '客户来源', type: 'select', options: source.options },
    { key: 'approvalStatus', label: '审批状态', type: 'select', options: CUSTOMER_APPROVAL_LABELS.map((x) => ({ label: x, value: x })) },
    { key: 'code', label: '客户编号', type: 'text' },
    { key: 'taxNumber', label: '税号', type: 'text' },
    { key: 'regionPath', label: '客户所在地', type: 'region' },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [status.options, category.options, industry.options, type.options, source.options])

  // 只显示当前账号有权限的客户：数据范围由服务端按「本人及下属，以及本人或本部门协同的客户」过滤，不再提供「全部」切换
  const query = { ...buildQuery(values, RANGES), name: keyword || undefined }
  const queryKey = JSON.stringify(query)

  const renderItem = (c) => (
    <ListCard
      title={c.name}
      tag={<CustomerStatusTag customer={c} statusLabels={status.labelMap} />}
      meta={[{ icon: 'briefcase', parts: [c.customerGrade && `${c.customerGrade} 级`, c.industryLine, formatCustomerRegion(c)] }]}
      foot={{ name: c.ownerName, empty: '暂无客户经理', text: c.parentName ? `上级 ${c.parentName}` : undefined }}
      onClick={() => navigate(`/customer/${c.id}`)}
    />
  )

  return (
    <ListShell embedded={embedded} title="客户档案" add={{ icon: <AddOutline />, label: '新增客户', onClick: () => navigate('/customer/new') }}>
      <ListHeader
        embedded={embedded}
        searchKey="customer-kw"
        placeholder="搜索客户名称"
        filterCount={countActive(filters, values)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => getCustomerList({ ...query, ...DEFAULT_SORT, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="暂无客户"
      />
      <FilterPage visible={filterOpen} filters={filters} values={values} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}
