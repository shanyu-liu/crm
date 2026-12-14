/**
 * TaskList - 我的提醒（原型 pgReminders）：切换 跟进提醒 / 拜访待办，按「已逾期 / 今天 / 本周内」分组，本周之后和截止时间无法识别的不展示
 * 返回栏右侧进筛选（来源类型、时间），筛选条件记在地址参数 kind / src / range 上
 * 点整行进来源详情，点「去跟进 / 去反馈」直接处理
 */
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DotLoading, Empty, PullToRefresh } from 'antd-mobile'
import dayjs from 'dayjs'
import SubPage from '@/components/layout/SubPage'
import Segmented from '@/components/layout/Segmented'
import Icon from '@/components/common/Icon'
import { useRequest } from '@/hooks/useRequest'
import { FOLLOW_SOURCES } from '@/api/reminder'
import TaskRow, { TaskRows } from './TaskRow'
import ReminderSheets from './ReminderSheets'
import TaskFilter from './TaskFilter'
import { GROUPS, SRC_KEYS, RANGE_KEYS, groupOf } from './reminderRules'
import { loadReminders, followRowProps, todoRowProps, detailPath } from './taskRules'
import styles from './TaskList.module.css'

/** 从地址参数读筛选条件，非法值按「全部」处理；来源类型只对跟进提醒生效 */
function readFilter(params, kind) {
  const src = params.get('src')
  const range = params.get('range')
  return {
    src: kind === 'follow' && SRC_KEYS.includes(src) ? src : '',
    range: RANGE_KEYS.includes(range) ? range : ''
  }
}

/** 筛选条件写回地址参数（空值不写） */
function toParams(kind, { src, range }) {
  return { kind, ...(src ? { src } : {}), ...(range ? { range } : {}) }
}

/**
 * 按互斥时间分组渲染，每组一张卡片；逾期组标题红色带条数，拜访待办的逾期组叫「已超时」（原型 .gh）
 * @param {object} props
 * @param {'follow'|'todo'} props.kind
 * @param {object[]} props.list 已筛选的提醒
 * @param {dayjs.Dayjs} props.now
 * @param {(t:object) => void} props.onOpen 点整行
 * @param {(t:object) => void} props.onAction 点「去跟进 / 去反馈」
 */
function ReminderGroups({ kind, list, now, onOpen, onAction }) {
  const toRow = kind === 'follow' ? followRowProps : todoRowProps
  return (
    <div className={styles.groups}>
      {GROUPS.map((g) => {
        const items = list.filter((t) => groupOf(t.deadline, now) === g.key)
        if (!items.length) return null
        const overdue = g.key === 'overdue'
        const label = overdue && kind === 'todo' ? '已超时' : g.label
        return (
          <section key={g.key} aria-label={label}>
            <h4 className={overdue ? `${styles.gh} ${styles.ghRed}` : styles.gh}>
              {label}
              {overdue && <em>{items.length}</em>}
            </h4>
            <div className={styles.card}>
              <TaskRows>
                {items.map((t) => (
                  <li key={t.id}>
                    <TaskRow {...toRow(t, now)} onClick={() => onOpen(t)} onAction={() => onAction(t)} />
                  </li>
                ))}
              </TaskRows>
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default function TaskList() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const kind = params.get('kind') === 'todo' ? 'todo' : 'follow'
  const filter = readFilter(params, kind)
  const [filterOpen, setFilterOpen] = useState(false)
  const [sheet, setSheet] = useState(null)
  // reload 重新请求期间保留旧数据，下拉刷新与处理完成都只发一次请求
  const { data, loading, reload } = useRequest(() => loadReminders().catch(() => ({ follows: [], todos: [] })), 'reminders')
  const now = dayjs()
  const all = (kind === 'follow' ? data?.follows : data?.todos) || []
  // 只展示能归入三组的提醒（本周之后、时间无效的不展示）
  const shown = all.filter((t) => groupOf(t.deadline, now))
  const list = shown.filter(
    (t) => (!filter.src || FOLLOW_SOURCES[t.sourceType]?.kind === filter.src) && (!filter.range || groupOf(t.deadline, now) === filter.range)
  )

  // 分段数量为筛选前总数，与工作台一致；切换分段时去掉只对跟进提醒有效的来源类型
  const kinds = [
    { value: 'follow', label: '跟进提醒', count: data?.follows.length },
    { value: 'todo', label: '拜访待办', count: data?.todos.length }
  ]
  const filterBtn = (
    <button type="button" className={styles.ibtn} aria-label="筛选" onClick={() => setFilterOpen(true)}>
      <Icon name="filter" />
    </button>
  )

  return (
    <SubPage title="我的提醒" right={filterBtn}>
      <Segmented options={kinds} value={kind} onChange={(v) => setParams(toParams(v, { range: filter.range }), { replace: true })} />
      <PullToRefresh onRefresh={async () => reload()}>
        {loading && !data ? (
          <div className={styles.loading}><DotLoading /></div>
        ) : !shown.length ? (
          <Empty className={styles.empty} description={kind === 'follow' ? '暂无跟进提醒' : '暂无拜访待办'} />
        ) : !list.length ? (
          <Empty className={styles.empty} description="没有符合条件的提醒" />
        ) : (
          <ReminderGroups
            kind={kind}
            list={list}
            now={now}
            onOpen={(t) => navigate(detailPath(kind, t))}
            onAction={(t) => setSheet({ type: kind, task: t })}
          />
        )}
      </PullToRefresh>

      <ReminderSheets sheet={sheet} onClose={() => setSheet(null)} onDone={reload} />
      <TaskFilter
        visible={filterOpen}
        kind={kind}
        value={filter}
        onClose={() => setFilterOpen(false)}
        onApply={(f) => setParams(toParams(kind, f), { replace: true })}
      />
    </SubPage>
  )
}