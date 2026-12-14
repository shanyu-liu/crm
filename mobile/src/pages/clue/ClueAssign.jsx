/**
 * ClueAssign - 线索分配（管理者）：默认显示全部参与分配的线索（待分配 + 已分配），单条指派（按地域规则推荐负责人）或多选批量指派
 * 卡片底栏右侧「分配 / 调整负责人」；长按进入多选批量；批量含已分配线索时先提示并二次确认；批量结果逐条展示失败原因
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
import { useRequest } from '@/hooks/useRequest'
import { useSelection } from '@/hooks/useSelection'
import { useSessionState } from '@/hooks/useSessionState'
import { useListKeyword } from '@/components/list/ListSearchContext'
import { buildQuery } from '@/utils/query'
import { getCluePendingList, assignClue, batchAssignClue, recommendClueOwner, getClueCreatorOptions, CLUE_SOURCE_TYPE_OPTIONS, CLUE_ASSIGN_STATUS_OPTIONS, sourceTypeMap } from '@/api/clue'
import { clueTitle, clueRegion } from './clueRules'

const RANGES = { createRange: ['startTime', 'endTime'] }
// 与 Web 端线索分配页一致：默认不限分配状态，显示全部参与分配的线索
const DEFAULTS = {}

/** 批量含已分配线索时的提示文案（同 Web ClueAssignDrawer batchTip） */
const batchAssignTip = (assignedCount) => `已选线索中有 ${assignedCount} 条已分配，确认后其负责人将改为所选人员；负责人与所选人员相同的线索不做改动`

/** 批量分配二次确认（同 Web ClueAssignDrawer）：返回是否继续 */
function confirmBatchAssign(total, assignedCount, ownerName) {
  return Dialog.confirm({
    title: '批量分配确认',
    content: `已选 ${total} 条线索中有 ${assignedCount} 条已分配，确认后其负责人将改为「${ownerName}」，负责人已是「${ownerName}」的线索不做改动。是否继续？`,
    confirmText: '确认分配',
    cancelText: '取消'
  })
}

/** 批量结果：全部成功提示条数（无需改动的单独说明）；有失败时逐条列出原因 */
function showBatchResult(result, items) {
  const count = result?.count ?? 0
  const skipped = Number(result?.skipped) || 0
  const failures = result?.failures || []
  const skipText = skipped ? `，${skipped} 条无需改动` : ''
  if (!failures.length) return Toast.show({ content: `已分配 ${count} 条线索${skipText}`, icon: count ? 'success' : undefined })
  const nameOf = (f) => {
    const hit = items.find((x) => x.id === f.id)
    return hit ? clueTitle(hit) : f.name
  }
  /**
   * 失败明细一行：原因里已带服务端返回的「名称」时（如越权提示只带线索编号）只显示原因，避免编号重复出现
   * @param {{id?: number, name?: string, reason?: string}} f 失败明细
   * @returns {string}
   */
  const failureLine = (f) => (String(f.reason || '').includes(`「${f.name}」`) ? f.reason : `「${nameOf(f)}」：${f.reason}`)
  Dialog.alert({
    title: '批量分配结果',
    content: <div style={{ whiteSpace: 'pre-line' }}>{`成功 ${count} 条，失败 ${failures.length} 条：\n${failures.map(failureLine).join('\n')}`}</div>
  })
}

/**
 * @param {object} props
 * @param {boolean} [props.embedded]
 * @param {object} [props.segment] 分段切换（嵌入时由页签提供）
 * @param {{label:string, onClick:() => void}} [props.add] 头部新增（嵌入时由页签提供）
 */
export default function ClueAssign({ embedded, segment, add }) {
  const navigate = useNavigate()
  const listRef = useRef(null)
  const sel = useSelection()
  const keyword = useListKeyword()
  const [values, setValues] = useSessionState('clue-assign-filter', DEFAULTS)
  const [filterOpen, setFilterOpen] = useState(false)
  const [total, setTotal] = useState(null)
  const [assign, setAssign] = useState(null)
  const { data: creators } = useRequest(() => getClueCreatorOptions('pending').then(({ data }) => data || []).catch(() => []), 'clue-creators-pending')

  const filters = useMemo(() => [
    { key: 'assignStatus', label: '分配状态', type: 'select', options: CLUE_ASSIGN_STATUS_OPTIONS },
    { key: 'sourceType', label: '线索来源', type: 'select', options: CLUE_SOURCE_TYPE_OPTIONS },
    // 所在区域：省市路径，只选省命中全省
    { key: 'regionPath', label: '所在区域', type: 'region' },
    { key: 'ownerIds', label: '负责人', type: 'person', multiple: true },
    { key: 'code', label: '线索编号', type: 'text' },
    { key: 'contactName', label: '联系人姓名', type: 'text' },
    { key: 'creatorName', label: '创建人', type: 'select', picker: true, options: (creators || []).map((n) => ({ label: n, value: n })) },
    { key: 'createRange', label: '创建时间', type: 'dateRange' }
  ], [creators])

  // 负责人已改为多选 ownerIds：旧会话里的单值 ownerId 直接丢弃，回到「不限」
  const effectiveValues = useMemo(() => {
    if (values.ownerId == null) return values
    const next = { ...values }
    delete next.ownerId
    return next
  }, [values])
  const query = { ...buildQuery(effectiveValues, RANGES), customerUnitName: keyword || undefined }
  const queryKey = JSON.stringify(query)
  // 查询条件变化时退出多选：已选项可能已不在当前列表里，不能再被批量提交
  const [selKey, setSelKey] = useState(queryKey)
  if (selKey !== queryKey) {
    setSelKey(queryKey)
    if (sel.active) sel.exit()
  }

  // 单条分配：已分配不预填、显示原负责人；待分配按地域规则推荐
  // reqSeq：只采纳最后一次点击的推荐结果，避免慢请求把弹层替换成前一条
  const reqSeq = useRef(0)
  const closeAssign = () => {
    reqSeq.current += 1
    setAssign(null)
  }
  const openAssign = async (c) => {
    const seq = ++reqSeq.current
    // 调整负责人：不能选回原负责人（服务端同样拦截），不预填，候选里排除原负责人
    if (c.assignStatus === 2 && c.ownerId != null) {
      setAssign({ mode: 'single', clue: c, initial: null, current: { id: c.ownerId, name: c.ownerName } })
      return
    }
    Toast.show({ icon: 'loading', content: '读取推荐负责人', duration: 0 })
    let initial = null
    try {
      const { data } = await recommendClueOwner(c.id)
      if (data?.ownerId != null) initial = { id: data.ownerId, name: data.ownerName }
    } catch {
      // 推荐失败留空，由用户选择
    } finally {
      if (seq === reqSeq.current) Toast.clear()
    }
    if (seq !== reqSeq.current) return
    setAssign({ mode: 'single', clue: c, initial, recommended: !!initial })
  }
  const submitAssign = async (owner) => {
    if (assign.mode === 'single') {
      await assignClue(assign.clue.id, owner.id, owner.name)
      Toast.show({ content: '分配成功', icon: 'success' })
    } else {
      const ids = assign.items.map((x) => x.id)
      // 含已分配线索时二次确认；取消则抛错让弹层保持打开、保留所选负责人
      if (assign.assignedCount > 0 && !(await confirmBatchAssign(ids.length, assign.assignedCount, owner.name))) {
        throw new Error('cancelled')
      }
      const { data } = await batchAssignClue(ids, owner.id, owner.name)
      showBatchResult(data, assign.items)
      sel.exit()
    }
    listRef.current?.reload()
  }

  const renderItem = (c) => {
    const assigned = c.assignStatus === 2
    return (
      <ListCard
        title={clueTitle(c)}
        tag={assigned ? <StatusTag color="success">已分配</StatusTag> : <StatusTag color="warning">待分配</StatusTag>}
        meta={[{ icon: 'pin', parts: [clueRegion(c), sourceTypeMap[c.sourceType]] }]}
        foot={{ name: assigned ? c.ownerName : undefined, text: c.createTime ? `创建于 ${String(c.createTime).slice(0, 10)}` : undefined }}
        action={{ text: assigned ? '调整负责人' : '分配', icon: 'users', onClick: () => openAssign(c) }}
        selectable={sel.active}
        selected={sel.has(c.id)}
        onLongPress={sel.active ? undefined : () => sel.start(c)}
        onClick={() => (sel.active ? sel.toggle(c) : navigate(`/clue/${c.id}`))}
      />
    )
  }

  return (
    <ListShell
      embedded={embedded}
      title="线索分配"
      footer={sel.active ? <BatchBar count={sel.count} actionText="批量分配" onCancel={sel.exit} onAction={() => setAssign({ mode: 'batch', items: sel.items, assignedCount: sel.items.filter((x) => x.assignStatus === 2).length })} /> : null}
    >
      <ListHeader
        embedded={embedded}
        searchKey="clue-assign-kw"
        placeholder="搜索客户名称"
        filterCount={countActive(filters, effectiveValues, DEFAULTS)}
        onFilter={() => setFilterOpen(true)}
        add={add}
        segment={segment}
        total={total}
      />
      <PagedList
        ref={listRef}
        queryKey={queryKey}
        fetcher={(page, pageSize) => getCluePendingList({ ...query, page, pageSize })}
        renderItem={renderItem}
        onLoaded={({ total: t }) => setTotal(t)}
        emptyText="暂无需要分配的线索"
      />
      <FilterPage visible={filterOpen} filters={filters} values={effectiveValues} defaults={DEFAULTS} onClose={() => setFilterOpen(false)} onApply={setValues} />
      <AssignSheet
        visible={!!assign}
        title={assign?.mode === 'batch' ? '批量分配负责人' : '分配负责人'}
        subtitle={assign?.mode === 'batch' ? `共 ${assign.items.length} 条线索` : assign && clueTitle(assign.clue)}
        initial={assign?.initial || null}
        tip={assign?.mode === 'batch' && assign.assignedCount > 0 ? batchAssignTip(assign.assignedCount) : undefined}
        current={assign?.current || null}
        initialHint={assign?.recommended ? '已按地域规则推荐，可修改' : undefined}
        onClose={closeAssign}
        onSubmit={submitAssign}
      />
    </ListShell>
  )
}