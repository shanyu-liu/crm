/**
 * 拜访规则与工具（与后台 VisitInfoEdit / VisitDetailDrawer 同口径）
 */
import dayjs from 'dayjs'

/** 拜访日期最早可选：今天往前 14 天 */
export const VISIT_DATE_LOOKBACK_DAYS = 14

/** 拜访日期下限（含当天） */
export const visitDateMin = () => dayjs().subtract(VISIT_DATE_LOOKBACK_DAYS, 'day').startOf('day').toDate()

/** 日期是否早于下限 */
export const isVisitDateTooEarly = (v) => !!v && dayjs(v).isBefore(dayjs(visitDateMin()), 'day')

/** 附件格式与数量（与后台拜访附件一致） */
export const VISIT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar'
export const VISIT_MAX_FILES = 5

/** 文件转拜访附件记录：{ name, format, size(KB) } */
export const toVisitAttachment = (f) => ({
  name: f.name,
  format: f.name.includes('.') ? f.name.split('.').pop().toLowerCase() : '',
  size: Math.round(f.size / 1024)
})

/** 展平客户树，保留节点引用（含 children / parentName） */
export function flattenTree(nodes, out = []) {
  for (const n of nodes || []) {
    out.push(n)
    if (n.children?.length) flattenTree(n.children, out)
  }
  return out
}

/** 由客户节点带出：名称、上级、客户等级、直接下级（「、」连接） */
export const deriveFromCustomer = (node) => ({
  customerName: node?.name || '',
  parentCustomer: node?.parentName || '',
  customerGrade: node?.customerGrade || '',
  subCustomers: (node?.children || []).map((c) => c.name).join('、')
})

/**
 * 待办清单校验（与后台同口径），返回首个错误文案或空串
 * 负责人只校验新增（无编号）的待反馈待办；已有待办负责人为空且未改时服务端放行，这里也不拦；已反馈 / 已废弃的只读待办豁免
 * @param {object[]} list
 */
export function checkTodos(list = []) {
  if (list.some((t) => !String(t.content || '').trim())) return '待办任务内容不能为空'
  const missing = list.find((t) => (t.status || 'pending') === 'pending' && t.id == null && t.assigneeId == null)
  if (missing) return `请选择待办「${missing.content}」的负责人`
  if (list.some((t) => (t.status || 'pending') === 'pending' && !t.dueDate)) return '请选择待办任务的截止时间'
  return ''
}

/** 待办状态展示：超时优先 */
export function todoStatusOf(t) {
  if ((t.status || 'pending') === 'pending' && t.overdue) return { label: '已超时', color: 'danger' }
  if (t.status === 'done') return { label: '已反馈', color: 'success' }
  if (t.status === 'discarded') return { label: '已废弃', color: 'default' }
  return { label: '待反馈', color: 'warning' }
}

/**
 * 列表卡片底栏右侧的待办状态：超时优先，其次未完成数，再次全部完成；没有待办时私密拜访显示「仅自己可见」
 * @param {object} v 拜访记录
 * @returns {{text:string, tone?:'danger'|'warning'|'success'}|null}
 */
export function visitTodoState(v) {
  // 后台缺省或返回异常类型时按无待办处理，避免整张卡片渲染失败
  const list = Array.isArray(v.todoList) ? v.todoList : []
  const pending = list.filter((t) => (t.status || 'pending') === 'pending').length
  if (v.overdue) return { text: '待办超时', tone: 'danger' }
  if (pending) return { text: `${pending} 项待办`, tone: 'warning' }
  if (list.length) return { text: '待办已完成', tone: 'success' }
  if (v.visibility === 'private') return { text: '仅自己可见' }
  return null
}
