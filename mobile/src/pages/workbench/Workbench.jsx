/**
 * Workbench - 工作台（原型 pgHome）：蓝色渐变头（头像 + 用户名，点击进「我的」）+ 4 个快捷入口 + 「待处理」卡
 * 待处理：卡内切换「跟进提醒 / 拜访待办」，按用户意见全部展示（逾期在前），「全部」进「我的提醒」
 *   点整行进来源详情，点「去跟进 / 去反馈」直接处理
 * 数据：GET /admin/crm/reminder/list（只取待处理）
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DotLoading, PullToRefresh } from 'antd-mobile'
import dayjs from 'dayjs'
import Icon from '@/components/common/Icon'
import Segmented from '@/components/layout/Segmented'
import { useRequest } from '@/hooks/useRequest'
import { useUser } from '@/store/userContext'
import TaskRow, { TaskRows } from './TaskRow'
import ReminderSheets from './ReminderSheets'
import { loadReminders, followRowProps, todoRowProps, detailPath } from './taskRules'
import styles from './Workbench.module.css'

// 快捷入口（原型 .card.quick）：图标块配色 blue / green / violet / orange
const ENTRIES = [
  { key: 'follow', label: '写跟进', icon: 'edit', tone: 'blue', to: '/search?mode=follow' },
  { key: 'visit', label: '写拜访', icon: 'calendar', tone: 'green', to: '/visit/new' },
  { key: 'clue', label: '录线索', icon: 'flag', tone: 'violet', to: '/clue/new' },
  { key: 'opp', label: '新商机', icon: 'plus', tone: 'orange', to: '/opportunity/new' }
]

// 头部日期的星期文案（不依赖 dayjs 语言包）
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

/** 按当前小时返回问候语 */
function greeting(now) {
  const h = now.hour()
  if (h < 12) return '早上好'
  if (h < 18) return '下午好'
  return '晚上好'
}

export default function Workbench() {
  const navigate = useNavigate()
  const { profile } = useUser()
  const [kind, setKind] = useState('follow')
  const [sheet, setSheet] = useState(null)
  // reload 重新请求期间保留旧数据，下拉刷新与处理完成都只发一次请求；首次获取失败时显示重试
  const { data, error, loading, reload } = useRequest(() => loadReminders(), 'reminders')
  const list = (kind === 'follow' ? data?.follows : data?.todos) || []
  const now = dayjs()
  const name = profile?.name || '-'

  // 分段数量：数据未到时不显示徽标
  const kinds = [
    { value: 'follow', label: '跟进提醒', count: data?.follows.length },
    { value: 'todo', label: '拜访待办', count: data?.todos.length }
  ]

  const row = (t) => {
    const p = kind === 'follow' ? followRowProps(t, now) : todoRowProps(t, now)
    return (
      <li key={t.id}>
        <TaskRow {...p} onClick={() => navigate(detailPath(kind, t))} onAction={() => setSheet({ type: kind, task: t })} />
      </li>
    )
  }

  return (
    <PullToRefresh onRefresh={async () => reload()}>
      <div className={styles.page}>
        {/* 顶部蓝色渐变头：头像 + 问候 + 用户名，点击进入「我的」（底部「我的」页签已去掉） */}
        <header className={styles.hero}>
          <button type="button" className={styles.user} onClick={() => navigate('/profile')}>
            <span className={styles.avatar} aria-hidden="true">{name.charAt(0)}</span>
            <span className={styles.userText}>
              <span className={styles.greet}>{greeting(now)}</span>
              <span className={styles.name}>
                {name}
                <Icon name="chev-r" size={16} />
              </span>
            </span>
          </button>
          <p className={styles.sub}>
            {profile?.dept ? `${profile.dept} · ` : ''}
            {now.format('M月D日')} {WEEKDAYS[now.day()]}
          </p>
        </header>

        <nav className={`${styles.card} ${styles.quick}`} aria-label="快捷入口">
          {ENTRIES.map((e) => (
            <button key={e.key} type="button" className={styles.entry} onClick={() => navigate(e.to)}>
              <span className={`${styles.entryIcon} ${styles[e.tone]}`}><Icon name={e.icon} size={22} /></span>
              {e.label}
            </button>
          ))}
        </nav>

        <section className={styles.card} aria-label="待处理">
          <div className={styles.chead}>
            <h3 className={styles.ctitle}>待处理</h3>
            <button type="button" className={styles.more} onClick={() => navigate(`/tasks?kind=${kind}`)}>
              全部 <Icon name="chev-r" size={14} />
            </button>
          </div>
          <Segmented bare className={styles.seg} options={kinds} value={kind} onChange={setKind} />
          {loading && !data ? (
            <div className={styles.empty}><DotLoading /></div>
          ) : error && !data ? (
            <p className={styles.empty}>
              <button type="button" className={styles.more} onClick={reload}>加载失败，点击重试</button>
            </p>
          ) : !list.length ? (
            <p className={styles.empty}>{kind === 'follow' ? '暂无跟进提醒' : '暂无拜访待办'}</p>
          ) : (
            <TaskRows>{list.map(row)}</TaskRows>
          )}
        </section>
      </div>

      <ReminderSheets sheet={sheet} onClose={() => setSheet(null)} onDone={reload} />
    </PullToRefresh>
  )
}