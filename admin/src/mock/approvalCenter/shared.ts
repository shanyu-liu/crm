// @ts-nocheck
/**
 * 工作台审批中心 Mock 公共工具：任务结构、时间归一、操作人与超管口径
 *
 * 依赖方向：本目录只被 src/mock/index.ts 注册时 import，适配器只在函数体内读取业务模块数据，
 * 模块顶层不调用任何业务函数（顶层调用会撞 TDZ，见 crm-mock-reverse-import-tdz）
 */
import { getAuditOperator } from '../auditLog'
// currentUser 只依赖 auditLog 与 organization，不引业务模块，模块顶层不调用，不会成环
import { currentUser, isSuperAdmin } from '../currentUser'

/** 超级管理员 id：演示环境无角色接口，与各业务 mock 同一口径 */
export const SUPER_ADMIN_ID = 1

/**
 * 操作人上下文：一律以 mock 侧当前登录人为准，不信任请求参数
 * 请求里的 operatorId 只是前端回传的同一个登录人编号；以它判定身份会让任何人填 operatorId=1 冒充超管、
 * 或填审批人编号替他处理审批（越权），故完全不采信，参数保留仅为兼容调用方签名
 * @param _params 请求参数（不再读取 operatorId）
 */
export function operatorOf(_params?: unknown) {
  const me = currentUser()
  const id = me.id != null ? Number(me.id) : null
  return {
    id,
    name: getAuditOperator(),
    isAdmin: isSuperAdmin()
  }
}

/** 两位补零 */
const pad = (n) => String(n).padStart(2, '0')

/**
 * 时间文本归一为 YYYY-MM-DD HH:mm（兼容 toLocaleString 的 `2026/9/1 10:05:03` 与 ISO 形态），
 * 跨来源排序与日历落点依赖统一格式；无法解析原样返回
 */
export function normalizeTime(text) {
  if (!text) return ''
  const m = String(text).match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/)
  if (!m) return String(text)
  const [, y, mo, d, h, mi] = m
  return `${y}-${pad(mo)}-${pad(d)}${h ? ` ${pad(h)}:${mi}` : ''}`
}

/**
 * 构造统一审批任务
 * @param base 各适配器给出的字段，sourceType/sourceId 必填
 */
export function makeTask(base) {
  return {
    key: `${base.sourceType}:${base.sourceId}`,
    applicantName: '',
    currentNode: '',
    handleable: false,
    summary: '',
    ...base,
    // 申请人 ID：各来源缺字段时统一为 null（演示种子无 ID，按初始档案姓名定位）
    applicantId: base.applicantId ?? null,
    submitTime: normalizeTime(base.submitTime)
  }
}

/** 审批动作参数校验：动作合法、驳回必填意见（各来源处理函数守卫不一，统一在入口兜底） */
export function assertAction(action, comment) {
  if (action !== 'approve' && action !== 'reject' && action !== 'withdraw') {
    throw new Error('审批结果无效')
  }
  if (action === 'reject' && !String(comment ?? '').trim()) throw new Error('驳回时请填写审批意见')
}

/** 超管口径来源的权限校验 */
export function assertAdmin(op) {
  if (!op.isAdmin) throw new Error('仅指定审批人可处理该审批')
}

/** 提交步骤 */
export function submitStep(operator, time, comment = '') {
  return {
    node: '提交申请',
    operator: operator || '-',
    result: '提交',
    comment,
    time: normalizeTime(time)
  }
}

/**
 * 业务侧节点结论文本 → 审批记录结论
 * @param text 各来源词表（通过/退回/驳回/已驳回/审批中/待审核/待审批/…）
 * @param current 是否为当前在途节点（区分「待处理」与「未开始」）
 */
export function stepResult(text, current = false) {
  if (['通过', '已通过', '审批通过', '已借出'].includes(text)) return '通过'
  if (['退回', '驳回', '已驳回', '已退回'].includes(text)) return '驳回'
  if (['已撤回', '撤回', '已作废'].includes(text)) return '撤回'
  return current ? '待处理' : '未开始'
}

/** 单节点审批步骤（材料/借阅/作废/报备等无节点数组的来源） */
export function singleStep(node, status, pendingText, operator, comment, time) {
  const pending = status === pendingText
  return {
    node,
    operator: operator || '-',
    result: pending ? '待处理' : stepResult(status),
    comment: comment || '',
    time: pending ? null : normalizeTime(time)
  }
}

/** approve/reject → 业务侧「通过」/「驳回」 */
export const resultText = (action) => (action === 'approve' ? '通过' : '驳回')

/**
 * 「我发起的」判定：只按申请人编号与当前登录人档案编号比较，记录或登录人缺编号一律不算。
 * 不按姓名：重名时同名的另一个人会在「我发起的」里看到别人的单
 * @param applicantId 记录上的申请人人员编号
 * @param op operatorOf 生成的操作人上下文（op.id 即 currentUser().id）
 */
export function isMyApplication(applicantId, op) {
  if (applicantId == null || applicantId === '' || op?.id == null) return false
  return Number(applicantId) === Number(op.id)
}

/**
 * 「我已审批」判定：只按处理人编号与当前登录人档案编号比较（与 isMyApplication 同口径），
 * 记录或登录人缺编号一律不算。不按姓名：重名时同名的另一个人会在「我已审批」里看到别人处理过的单。
 * 超管代审时处理记录写的是超管本人编号，代审单只进超管的「我已审批」
 * @param handlerId 处理记录上的处理人人员编号
 * @param op operatorOf 生成的操作人上下文
 */
export function isMyHandlerId(handlerId, op) {
  return isMyApplication(handlerId, op)
}
