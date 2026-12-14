/**
 * 线索状态标签（移动端只显示一个最关键的状态）
 * 优先级：已作废 > 已转商机 > 转商机审批中 > 转商机已驳回 > 待分配 / 公海 > 未转化（文案与 Web 端「转化状态」一致）
 */
import StatusTag from '@/components/common/StatusTag'
import { isConvertPending } from './clueRules'

/** 是否提交过转商机（已转商机 / 审批中 / 已驳回）：详情页由单独的转化状态标签展示 */
const hasConvertState = (clue) => clue.converted || isConvertPending(clue) || clue.convertApprovalStatus === '已驳回'

/** 卡片右上状态 */
export function ClueStatusTag({ clue }) {
  if (clue.validStatus === 2) return <StatusTag>已作废</StatusTag>
  if (clue.converted) return <StatusTag color="success">已转商机</StatusTag>
  if (isConvertPending(clue)) return <StatusTag color="warning">转商机审批中</StatusTag>
  if (clue.convertApprovalStatus === '已驳回') return <StatusTag color="danger">转商机已驳回</StatusTag>
  if (clue.ownerId == null) return <StatusTag color="purple">{clue.assignStatus === 1 ? '待分配' : '公海'}</StatusTag>
  // 与列表「转化状态」筛选项同口径：未转化
  return <StatusTag color="primary">未转化</StatusTag>
}

/**
 * 详情页：线索状态 + 客户等级（等级用中性灰，不抢状态的颜色）
 * 转化状态由详情页单独的标签展示，这里不再重复显示同一个转化状态
 */
export function ClueTags({ clue }) {
  const showStatus = clue.validStatus === 2 || !hasConvertState(clue)
  return (
    <>
      {showStatus && <ClueStatusTag clue={clue} />}
      {clue.customerGrade && <StatusTag>{clue.customerGrade} 级客户</StatusTag>}
    </>
  )
}
