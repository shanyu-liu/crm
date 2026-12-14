/**
 * 工作台提醒的取数与展示规则（首页「待处理」卡与「我的提醒」页共用）
 */
import dayjs from 'dayjs'
import { getReminderList, FOLLOW_SOURCES } from '@/api/reminder'
import { byDeadline, groupOf } from './reminderRules'

// 提醒行左侧图标块（原型 .ri）：线索紫色旗子、商机蓝色图表；拜访待办为绿色待办
const FOLLOW_ICON = {
  clue: { icon: 'flag', iconTone: 'violet' },
  opportunity: { icon: 'chart', iconTone: 'blue' }
}

/**
 * 取待处理提醒，分成跟进提醒与拜访待办（按截止时间升序，逾期在前）
 * 两类都只取当前登录人可处理的（非只读）：上级能看到的下属提醒不出现在这里
 */
export async function loadReminders() {
  const { data } = await getReminderList({ status: 1 })
  const list = Array.isArray(data) ? data : []
  return {
    follows: list.filter((r) => FOLLOW_SOURCES[r.sourceType] && r.sourceId != null && !r.readOnly).sort(byDeadline),
    // 拜访待办反馈按 sourceTodoId 提交，缺失的不展示
    todos: list.filter((r) => r.sourceType === 'visit' && r.sourceId != null && r.sourceTodoId != null && !r.readOnly).sort(byDeadline)
  }
}

/** 提醒时间文案：逾期 N 天 / 今天 10:00 / 明天 14:30 / 12-10 09:00 */
export function timeText(deadline, now = dayjs()) {
  const d = dayjs(deadline)
  if (!d.isValid()) return ''
  if (d.isBefore(now)) {
    const days = now.startOf('day').diff(d.startOf('day'), 'day')
    return days >= 1 ? `逾期 ${days} 天` : `今天 ${d.format('HH:mm')} 已过`
  }
  if (d.isSame(now, 'day')) return `今天 ${d.format('HH:mm')}`
  if (d.isSame(now.add(1, 'day'), 'day')) return `明天 ${d.format('HH:mm')}`
  return d.format(d.isSame(now, 'year') ? 'MM-DD HH:mm' : 'YYYY-MM-DD')
}

/** 时间文字颜色档位：逾期红、今天橙、其余灰（原型 .rd / .rd.today / .rd.plan） */
function timeTone(deadline, now) {
  const g = groupOf(deadline, now)
  return g === 'overdue' || g === 'today' ? g : 'normal'
}

/** 跟进提醒行：名称为客户，说明为下次计划（提醒内容形如「线索「xx」需跟进：计划」） */
export function followRowProps(t, now) {
  const src = FOLLOW_SOURCES[t.sourceType]
  const plan = String(t.content || '').replace(/^(线索|商机)「[^」]*」需跟进：?/, '')
  return {
    name: t.customerName || t.project || '未命名',
    desc: plan || '按计划跟进',
    time: timeText(t.deadline, now),
    tone: timeTone(t.deadline, now),
    ...(FOLLOW_ICON[src?.kind] || FOLLOW_ICON.opportunity),
    actionText: '去跟进'
  }
}

/** 拜访待办行：名称为客户，说明为「待办内容 · 派发人」 */
export function todoRowProps(t, now) {
  return {
    name: t.customerName || t.project || t.content || '未命名',
    desc: [t.content, t.assigner && `${t.assigner}派发`].filter(Boolean).join(' · '),
    time: timeText(t.deadline, now),
    tone: timeTone(t.deadline, now),
    icon: 'todo',
    iconTone: 'green',
    actionText: '去反馈'
  }
}

/**
 * 提醒对应的来源详情页：跟进提醒进线索 / 商机详情，拜访待办进拜访详情并带上待办编号（底部「填写反馈」直接反馈这一条）
 * 统一带 from=task：详情页据此隐藏概览卡快捷操作、拜访删除，只保留跟进 / 反馈
 */
export function detailPath(kind, t) {
  const id = encodeURIComponent(t.sourceId)
  if (kind === 'follow') return `/${FOLLOW_SOURCES[t.sourceType].kind}/${id}?from=task`
  // 缺待办编号时不拼 todoId，避免出现 ?todoId=undefined
  return t.sourceTodoId != null ? `/visit/${id}?from=task&todoId=${encodeURIComponent(t.sourceTodoId)}` : `/visit/${id}?from=task`
}