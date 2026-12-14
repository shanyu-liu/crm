/**
 * VisitList - 拜访记录列表：显示当前账号有权限看的拜访记录（服务端按可见范围与数据范围过滤）
 * 卡片：客户名；日期 · 方式 · 关键人；沟通内容两行；底栏申请人 · 待办状态（删除在详情页操作）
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
import { buildQuery } from '@/utils/query'
import { GRADE_OPTIONS } from '@/api/customer'
import { getVisitList, VISIT_METHOD_OPTIONS, JOB_LEVEL_OPTIONS, VISIT_VISIBILITY_LABELS } from '@/api/visit'
import { visitTodoState } from './visitRules'

const RANGES = { dateRange: ['startDate', 'endDate'], createRange: ['createStartTime', 'createEndTime'] }
// 默认排序：按创建时间倒序，新建的拜访记录在前（拜访列表接口暂无排序参数约定，当前 mock 不处理排序）
const DEFAULT_SORT = { sortField: 'createTime', sortOrder: 'desc' }
const toOptions = (arr) => arr.map((x) => ({ label: x, value: x }))

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function VisitList({ embedded, segment, add }) {
  const navigate = useNavigate()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('visit-filter', {})
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)

  const filters = useMemo(() => [
    { key: 'customerId', label: '所属客户', type: 'customer' },
    { key: 'visitMethod', label: '拜访方式', type: 'select', options: toOptions(VISIT_METHOD_OPTIONS) },
    { key: 'dateRange', label: '拜访日期', type: 'dateRange' },
    { key: 'customerGrade', label: '客户等级', type: 'select', options: GRADE_OPTIONS },
    { key: 'jobLevel', label: '职务层级', type: 'select', options: toOptions(JOB_LEVEL_OPTIONS) },
    { key: 'overdue', label: '是否超时', type: 'select', options: [{ label: '是', value: 'true' }, { label: '否', value: 'false' }] },
    { key: 'visibility', label: '可见范围', type: 'select', options: Object.entries(VISIT_VISIBILITY_LABELS).map(([value, label]) => ({ value, label })) },
    // 申请人按所选人员的人员档案编号精确匹配（D1），不再传姓名
    { key: 'applicantId', label: '申请人', type: 'person' },
    { key: 'applicantDept', label: '申请部门', type: 'deptName' },
    { key: 'code', label: '拜访编号', type: 'text' },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [])

  const query = { ...buildQuery(values, RANGES), customerName: keyword || undefined }
  const queryKey = JSON.stringify(query)

  const renderItem = (v) => {
    const todo = visitTodoState(v)
    return (
      <ListCard
        title={v.customerName}
        meta={[{ icon: 'calendar', parts: [v.visitDate, v.visitMethod, v.keyContact] }]}
        desc={v.communication || undefined}
        foot={{ name: v.applicant, empty: '暂无申请人', text: todo?.text, tone: todo?.tone }}
        onClick={() => navigate(`/visit/${v.id}`)}
      />
    )
  }

  return (
    <ListShell embedded={embedded} title="拜访记录" add={{ icon: <AddOutline />, label: '写拜访', onClick: () => navigate('/visit/new') }}>
      <ListHeader
        embedded={embedded}
        searchKey="visit-kw"
        placeholder="搜索客户名称"
        filterCount={countActive(filters, values)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        queryKey={queryKey}
        fetcher={(page, pageSize) => getVisitList({ ...query, ...DEFAULT_SORT, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="暂无拜访记录"
      />
      <FilterPage visible={filterOpen} filters={filters} values={values} onClose={() => setFilterOpen(false)} onApply={setValues} />
    </ListShell>
  )
}
