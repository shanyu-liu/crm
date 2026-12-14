/**
 * VisitDetail - 拜访详情：拜访信息（字段编排 customer/visit_record/visit_basic）+ 附件 + TO DO 清单
 * 从客户 / 拜访列表进入：申请人本人（超级管理员可操作他人非私密拜访）可在概览卡「编辑」「新增 TO DO」，右上「更多」设置可见范围、删除，清单内废弃待反馈的待办
 * 各入口都有吸底「填写反馈」（服务端 canFeedback 口径：待办负责人本人，或超级管理员代填非私密拜访的待办；与 Web 端三处入口一致）；从工作台提醒进入（?from=task）不显示概览卡操作、「更多」与废弃
 * 拜访在后台无审批，不显示审批记录；私密且无权修改的记录只读
 */
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ActionSheet, Button, Dialog, Empty, ErrorBlock, DotLoading, Toast } from 'antd-mobile'
import { MoreOutline } from 'antd-mobile-icons'
import SubPage from '@/components/layout/SubPage'
import DetailHero from '@/components/detail/DetailHero'
import DetailSection, { DetailItem, DetailLink } from '@/components/detail/DetailSection'
import DynamicDetail from '@/components/detail/DynamicDetail'
import StatusTag from '@/components/common/StatusTag'
import { useRequest } from '@/hooks/useRequest'
import { gradeTagMap } from '@/api/customer'
import { getVisitDetail, deleteVisit, discardVisitTodo, updateVisitVisibility, isVisitReadOnly, getVisitVisibilityLabel, VISIT_VISIBILITY_LABELS } from '@/api/visit'
import { formatFiles } from '@/utils/format'
import { TodoAddSheet, TodoFeedbackSheet } from './TodoSheets'
import { todoStatusOf } from './visitRules'
import styles from './visit.module.css'

const LOC = { menu: 'customer', subPage: 'visit_record', subModule: 'visit_basic' }

/** 拜访字段定制展示（对应后台 #detail:xxx 插槽） */
function renderValue(f, v, r, navigate) {
  switch (f.dataKey || f.dictCode) {
    case 'applicantDeptId':
      return r.applicantDept || ''
    case 'customerId':
      return r.customerId ? <DetailLink onClick={() => navigate(`/customer/${r.customerId}`)}>{r.customerName}</DetailLink> : r.customerName || ''
    case 'customerGrade': {
      const g = gradeTagMap[v]
      return g ? `${g.label} 级` : ''
    }
    case 'parentCustomer':
      return r.parentCustomer || '无'
    case 'subCustomers':
      return r.subCustomers || '无'
    default:
      return undefined
  }
}

/**
 * 待办行：反馈走底部吸底按钮；传了 onDiscard 时显示「废弃」
 * @param {object} props
 * @param {object} props.todo 待办
 * @param {(todo: object) => void} [props.onDiscard] 废弃回调，不传不显示
 * @param {boolean} [props.discarding] 本行废弃请求中
 * @param {boolean} [props.disabled] 有废弃请求进行中时禁用
 */
function TodoRow({ todo, onDiscard, discarding, disabled }) {
  const s = todoStatusOf(todo)
  const pending = (todo.status || 'pending') === 'pending'
  return (
    <div className={styles.todoItem}>
      <div className={styles.todoTop}>
        <span className={styles.todoContent}>{todo.content}</span>
        <StatusTag color={s.color}>{s.label}</StatusTag>
      </div>
      <div className={styles.todoMeta}>
        负责人：{todo.assignee || '-'} · 截止：<span className={todo.overdue && pending ? styles.danger : undefined}>{todo.dueDate || '-'}</span>
      </div>
      {onDiscard && (
        <div className={styles.todoActions}>
          <Button size="mini" fill="none" color="danger" loading={discarding} disabled={disabled} onClick={() => onDiscard(todo)}>废弃</Button>
        </div>
      )}
      {todo.status === 'done' && (
        <div className={styles.todoFeedback}>
          {todo.feedback}
          {todo.feedbackAttachments?.length > 0 && `\n附件：${formatFiles(todo.feedbackAttachments)}`}
          {todo.feedbackTime && `\n反馈时间：${todo.feedbackTime}`}
        </div>
      )}
    </div>
  )
}

/**
 * TO DO 清单：标题计数「N 项待反馈」；可管理时待反馈的待办可废弃（与 Web 端同口径：申请人本人、非工作台进入）
 * @param {object} props
 * @param {object} props.visit 拜访记录
 * @param {boolean} props.canManage 是否可废弃待办
 * @param {() => void} props.onChanged 废弃成功后刷新详情
 */
function TodoListSection({ visit, canManage, onChanged }) {
  const [discardingId, setDiscardingId] = useState(null)
  // 已废弃成功、等待详情刷新的待办编号：刷新回来前不再提供废弃，避免重复提交
  const [discardedIds, setDiscardedIds] = useState([])
  const list = visit.todoList || []
  const pendingCount = list.filter((t) => (t.status || 'pending') === 'pending' && t.id != null && !discardedIds.includes(t.id)).length
  const discardable = (t) => canManage && (t.status || 'pending') === 'pending' && t.id != null && !discardedIds.includes(t.id)

  const discard = async (t) => {
    const ok = await Dialog.confirm({ title: '废弃待办', content: `确定废弃待办任务「${t.content}」吗？`, confirmText: '确定废弃' })
    if (!ok) return
    setDiscardingId(t.id)
    try {
      await discardVisitTodo({ visitId: visit.id, todoId: t.id })
      Toast.show({ content: '待办已废弃', icon: 'success' })
      setDiscardedIds((ids) => [...ids, t.id])
      onChanged()
    } catch {
      // 请求层已提示
    } finally {
      setDiscardingId(null)
    }
  }

  return (
    <DetailSection title="TO DO 清单" count={pendingCount ? `${pendingCount} 项待反馈` : list.length}>
      {!list.length ? <Empty description="暂无待办" /> : list.map((t, i) => (
        <TodoRow
          key={t.id ?? i}
          todo={t}
          onDiscard={discardable(t) ? discard : undefined}
          discarding={discardingId === t.id}
          disabled={discardingId != null}
        />
      ))}
    </DetailSection>
  )
}

export default function VisitDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // 从工作台提醒进入只为填写反馈：不显示编辑 / 新增 TO DO / 更多
  const fromTask = params.get('from') === 'task'
  const visitId = Number(id)
  const valid = Number.isFinite(visitId)
  const detail = useRequest(() => getVisitDetail(visitId).then(({ data }) => data), valid ? `visit/${visitId}` : null)
  const [sheet, setSheet] = useState(null)
  const r = detail.data

  if (valid && detail.loading && !r) return <SubPage title="拜访详情"><div style={{ padding: 48, textAlign: 'center' }}><DotLoading /></div></SubPage>
  if (!r) return <SubPage title="拜访详情"><ErrorBlock status="default" title="拜访记录不存在或无权查看" description="" /></SubPage>

  const readOnly = isVisitReadOnly(r)

  // 切换可见范围（仅申请人本人）
  const toggleVisibility = async () => {
    const next = r.visibility === 'private' ? 'superiors' : 'private'
    const label = VISIT_VISIBILITY_LABELS[next]
    const ok = await Dialog.confirm({
      title: '修改可见范围',
      content: next === 'private' ? '设为仅自己可见后，超级管理员仍可查看。确定设置吗？' : `确定将这条拜访记录设为「${label}」吗？`
    })
    if (!ok) return
    try {
      await updateVisitVisibility(r.id, next)
      Toast.show({ content: `已设为${label}`, icon: 'success' })
      detail.reload()
    } catch {
      // 请求层已提示
    }
  }

  const remove = async () => {
    const ok = await Dialog.confirm({ content: '确定删除该拜访记录吗？' })
    if (!ok) return
    try {
      await deleteVisit(r.id)
      Toast.show({ content: '删除成功', icon: 'success' })
      // 深链接直接打开时没有上一页，回到拜访列表
      if (window.history.state?.idx > 0) navigate(-1)
      else navigate('/customers?tab=visit', { replace: true })
    } catch {
      // 请求层已提示
    }
  }

  // 右上「更多」：可见范围（申请人）/ 删除（服务端 canEdit）；工作台进入或没有可选项时不显示按钮
  const moreActions = fromTask ? [] : [
    ...(r.canChangeVisibility ? [{ key: 'vis', text: r.visibility === 'private' ? '恢复本人及上级可见' : '设为仅自己可见', onClick: toggleVisibility }] : []),
    ...(r.canEdit ? [{ key: 'del', text: '删除拜访记录', danger: true, onClick: remove }] : [])
  ]
  const more = () => ActionSheet.show({ cancelText: '取消', closeOnAction: true, actions: moreActions })
  // 概览卡：编辑 / 新增 TO DO，申请人本人（超级管理员可操作他人非私密拜访，服务端 canEdit），工作台进入时不显示
  const canManage = !fromTask && !readOnly && r.canEdit
  const heroActions = canManage
    ? [
        { key: 'edit', text: '编辑', onClick: () => navigate(`/visit/${r.id}/edit`) },
        { key: 'todo', text: '新增 TO DO', primary: true, onClick: () => setSheet({ type: 'add' }) }
      ]
    : []
  // 可反馈的待反馈待办（服务端 canFeedback：负责人本人，或超级管理员代填非私密拜访的待办）：各入口都可填写反馈，与 Web 端三处入口一致
  const myTodos = (r.todoList || []).filter((t) => (t.status || 'pending') === 'pending' && t.id != null && t.canFeedback)

  // 填写反馈：URL 带 todoId 时直接反馈那一条；只有一条时直接打开；多条时先选
  const openFeedback = () => {
    const target = myTodos.find((t) => String(t.id) === params.get('todoId')) || (myTodos.length === 1 ? myTodos[0] : null)
    if (target) {
      setSheet({ type: 'feedback', todo: target })
      return
    }
    ActionSheet.show({
      extra: '选择要反馈的待办',
      cancelText: '取消',
      closeOnAction: true,
      // 没有内容的项显示截止时间，不暴露内部编号
      actions: myTodos.map((t) => ({ key: String(t.id), text: t.content || `截止：${t.dueDate || '-'}`, onClick: () => setSheet({ type: 'feedback', todo: t }) }))
    })
  }

  // 吸底：有本人可反馈的待办时显示「填写反馈」；从工作台进入但没有时显示说明
  const footer = myTodos.length > 0
    ? <Button block size="large" color="primary" shape="rounded" onClick={openFeedback}>填写反馈</Button>
    : fromTask ? <div className={styles.footerHint}>暂无需要你反馈的待办</div> : null

  return (
    <SubPage
      title="拜访详情"
      right={!readOnly && moreActions.length > 0 ? <Button size="small" fill="none" onClick={more} aria-label="更多操作" style={{ fontSize: 22 }}><MoreOutline /></Button> : null}
      footer={footer}
    >
      <DetailHero
        title={r.customerName || '拜访记录'}
        tags={
          <>
            {r.overdue && <StatusTag color="danger">待办超时</StatusTag>}
            {r.visibility === 'private' && <StatusTag>仅自己可见</StatusTag>}
          </>
        }
        facts={[
          { label: '拜访日期', value: r.visitDate },
          { label: '拜访方式', value: r.visitMethod },
          { label: '关键人', value: r.keyContact }
        ]}
        actions={heroActions}
      />

      <DetailSection title="拜访信息">
        <DynamicDetail loc={LOC} entity={r} hiddenCodes={['visitDate', 'visitMethod']} renderValue={(f, v) => renderValue(f, v, r, navigate)} />
        <DetailItem label="附件" value={formatFiles(r.attachments)} />
      </DetailSection>

      <DetailSection title="其他信息">
        <DetailItem label="拜访编号" value={r.code} />
        <DetailItem label="可见范围" value={r.visibility === 'private' ? '仅自己可见（超级管理员可查看）' : getVisitVisibilityLabel(r.visibility)} />
        <DetailItem label="客户编号" value={r.customerCode} />
        <DetailItem label="创建时间" value={r.createTime} />
        <DetailItem label="更新时间" value={r.updateTime} />
      </DetailSection>

      <TodoListSection key={r.id} visit={r} canManage={canManage} onChanged={detail.reload} />
      <div style={{ height: 16 }} />

      {sheet?.type === 'add' && <TodoAddSheet visitId={r.id} onClose={() => setSheet(null)} onDone={detail.reload} />}
      {sheet?.type === 'feedback' && <TodoFeedbackSheet visitId={r.id} todo={sheet.todo} onClose={() => setSheet(null)} onDone={detail.reload} />}
    </SubPage>
  )
}
