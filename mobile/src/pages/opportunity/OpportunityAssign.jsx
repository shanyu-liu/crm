/**
 * OpportunityAssign - 待分配（管理者，页面标题与视图名一致）：默认显示全部参与分配的商机（待分配 + 已分配），单条指派或多选批量指派
 * 卡片底栏右侧「分配 / 调整负责人」；长按进入多选批量；批量含已分配商机时先提示并二次确认
 * 批量结果与 Web 端同口径：全部成功提示成功与无需改动条数，有失败时弹窗逐条列出原因
 */
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog, Toast } from 'antd-mobile'
import ListShell from '@/components/layout/ListShell'
import PagedList from '@/components/list/PagedList'
import ListHeader from '@/components/list/ListHeader'
import FilterPage from '@/components/list/FilterPage'
import ListCard from '@/components/list/ListCard'
import BatchBar from '@/components/list/BatchBar'
import { countActive } from '@/components/list/filterRules'
import AssignSheet from '@/components/biz/AssignSheet'
import StatusTag from '@/components/common/StatusTag'
import { useSelection } from '@/hooks/useSelection'
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { buildQuery } from '@/utils/query'
import { shortAmount } from '@/utils/format'
import { getPendingAssignList, manualAssign, batchAssign, STAGE_OPTIONS, SOURCE_FILTER_OPTIONS, LEAD_LEVEL_OPTIONS, BUSINESS_TYPE_OPTIONS, ASSIGN_STATUS_OPTIONS, sourceMap } from '@/api/opportunity'

const RANGES = { createRange: ['startTime', 'endTime'] }
// 默认不限分配状态，显示全部参与分配的商机（与 Web 端一致）
const DEFAULTS = {}

/** 批量含已分配商机时的提示文案（同 Web opportunityBatchAssignTip） */
const batchAssignTip = (assignedCount) => `已选商机中有 ${assignedCount} 条已分配，确认后其负责人将改为所选人员；负责人与所选人员相同的商机不做改动`

/** 批量分配二次确认（同 Web confirmOpportunityBatchAssign）：返回是否继续 */
function confirmBatchAssign(total, assignedCount, ownerName) {
  return Dialog.confirm({
    title: '批量分配确认',
    content: `已选 ${total} 条商机中有 ${assignedCount} 条已分配，确认后其负责人将改为「${ownerName}」，负责人已是「${ownerName}」的商机不做改动。是否继续？`,
    confirmText: '确认分配',
    cancelText: '取消'
  })
}

/** 失败明细一行：原因里已带「名称」时（如越权提示只带商机编号）只显示原因，避免编号重复出现 */
function failureLine(f) {
  const label = `「${f.name}」`
  return String(f.reason || '').includes(label) ? f.reason : `${label}：${f.reason}`
}

/** 批量分配结果（同 Web showOpportunityBatchAssignResult）：全部成功只提示条数，有失败时弹窗逐条列原因 */
function showBatchAssignResult(result) {
  const count = Number(result?.count) || 0
  const failures = Array.isArray(result?.failures) ? result.failures : []
  // 负责人已是所选人员而跳过的，单独说明，不算失败
  const skippedText = result?.skipped ? `，${result.skipped} 条无需改动` : ''
  if (!failures.length) {
    Toast.show({ content: `已分配 ${count} 条商机${skippedText}`, icon: 'success' })
    return
  }
  Dialog.alert({
    title: '批量分配结果',
    content: (
      <div>
        <p>{`成功 ${count} 条${skippedText}，失败 ${failures.length} 条：`}</p>
        {failures.map((f, i) => <p key={f.id ?? i}>{failureLine(f)}</p>)}
      </div>
    )
  })
}

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function OpportunityAssign({ embedded, segment, add }) {
  const navigate = useNavigate()
  const listRef = useRef(null)
  const sel = useSelection()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('opp-assign-filter', DEFAULTS)
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const [assign, setAssign] = useState(null)

  const filters = useMemo(() => [
    { key: 'assignStatus', label: '分配状态', type: 'select', options: ASSIGN_STATUS_OPTIONS },
    { key: 'stage', label: '商机状态', type: 'select', options: STAGE_OPTIONS },
    { key: 'leadLevel', label: '商机等级', type: 'select', options: LEAD_LEVEL_OPTIONS },
    { key: 'businessType', label: '项目类型', type: 'select', options: BUSINESS_TYPE_OPTIONS },
    { key: 'source', label: '商机来源', type: 'select', options: SOURCE_FILTER_OPTIONS },
    { key: 'code', label: '商机编号', type: 'text' },
    { key: 'ownerIds', label: '负责人', type: 'person', multiple: true },
    { key: 'creatorId', label: '创建人', type: 'person' },
    { key: 'customerName', label: '所属客户', type: 'customerName' },
    { key: 'regionPath', label: '所在区域', type: 'region' },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [])

  // 负责人已改为多选 ownerIds：旧会话里的单值 ownerId 直接丢弃，回到「不限」
  const effectiveValues = useMemo(() => {
    if (values.ownerId == null) return values
    const next = { ...values }
    delete next.ownerId
    return next
  }, [values])
  const query = { ...buildQuery(effectiveValues, RANGES), name: keyword || undefined }
  const queryKey = JSON.stringify(query)
  // 查询条件变化时退出多选：已选项可能已不在当前列表里，不能再被批量提交
  const [selKey, setSelKey] = useState(queryKey)
  if (selKey !== queryKey) {
    setSelKey(queryKey)
    if (sel.active) sel.exit()
  }

  // 调整负责人：显示原负责人，负责人候选里排除他（与线索分配同口径）
  const openAssign = (o) => setAssign({ mode: 'single', opp: o, initial: null, current: o.ownerId != null ? { id: o.ownerId, name: o.ownerName } : null })

  const submitAssign = async (owner) => {
    if (assign.mode === 'single') {
      await manualAssign(assign.opp.id, owner.id, owner.name)
      Toast.show({ content: '分配成功', icon: 'success' })
    } else {
      const ids = assign.items.map((x) => x.id)
      // 含已分配商机时二次确认；取消则抛错让弹层保持打开、保留所选负责人
      if (assign.assignedCount > 0 && !(await confirmBatchAssign(ids.length, assign.assignedCount, owner.name))) {
        throw new Error('cancelled')
      }
      const { data } = await batchAssign(ids, owner.id, owner.name)
      showBatchAssignResult(data)
      sel.exit()
    }
    listRef.current?.reload()
  }

  const renderItem = (o) => {
    const assigned = o.assignStatus === 2
    return (
      <ListCard
        title={o.name}
        tag={assigned ? <StatusTag color="success">已分配</StatusTag> : <StatusTag color="warning">待分配</StatusTag>}
        amount={shortAmount(o.budget)}
        meta={[{ icon: 'building', parts: [o.customerName, sourceMap[o.source]] }]}
        foot={{ name: o.ownerName, text: o.createTime ? `创建于 ${String(o.createTime).slice(0, 10)}` : undefined }}
        action={{ text: assigned ? '调整负责人' : '分配', icon: 'users', onClick: () => openAssign(o) }}
        selectable={sel.active}
        selected={sel.has(o.id)}
        onLongPress={sel.active ? undefined : () => sel.start(o)}
        onClick={() => (sel.active ? sel.toggle(o) : navigate(`/opportunity/${o.id}`))}
      />
    )
  }

  return (
    <ListShell
      embedded={embedded}
      title="待分配"
      footer={sel.active ? <BatchBar count={sel.count} actionText="批量分配" onCancel={sel.exit} onAction={() => setAssign({ mode: 'batch', items: sel.items, assignedCount: sel.items.filter((x) => x.assignStatus === 2).length })} /> : null}
    >
      <ListHeader
        embedded={embedded}
        searchKey="opp-assign-kw"
        placeholder="搜索商机名称"
        filterCount={countActive(filters, effectiveValues, DEFAULTS)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        ref={listRef}
        queryKey={queryKey}
        fetcher={(page, pageSize) => getPendingAssignList({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="暂无需要分配的商机"
      />
      <FilterPage visible={filterOpen} filters={filters} values={effectiveValues} defaults={DEFAULTS} onClose={() => setFilterOpen(false)} onApply={setValues} />
      <AssignSheet
        visible={!!assign}
        title={assign?.mode === 'batch' ? '批量分配负责人' : '分配负责人'}
        subtitle={assign?.mode === 'batch' ? `共 ${assign.items.length} 条商机` : assign?.opp?.name}
        initial={assign?.initial || null}
        tip={assign?.mode === 'batch' && assign.assignedCount > 0 ? batchAssignTip(assign.assignedCount) : undefined}
        current={assign?.current || null}
        onClose={() => setAssign(null)}
        onSubmit={submitAssign}
      />
    </ListShell>
  )
}