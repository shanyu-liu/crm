/**
 * 商机状态标签：阶段标签始终显示；有转化状态时再并排显示转化状态标签（与 Web 端「商机状态 / 转化状态」两列一致）
 */
import StatusTag from '@/components/common/StatusTag'
import { stageTagMap, convertStatusMap } from '@/api/opportunity'
import { tagColorOf } from '@/utils/tag'

// 转化状态 → 标签色（按文案语义对齐 Web businessStatusTagColor：审批中橙、已驳回红、已转招投标绿、未发起 / 已撤回灰）
const CONVERT_COLOR = { none: 'default', pending: 'warning', rejected: 'danger', withdrawn: 'default', converted: 'success' }

/** 阶段标签：颜色取 stageTagMap 的 tagType */
export function StageTag({ stage }) {
  const s = stageTagMap[stage]
  return s ? <StatusTag color={tagColorOf(s.tagType)}>{s.label}</StatusTag> : null
}

/** 转化状态标签：无值或未知值不显示 */
export function ConvertStatusTag({ status }) {
  const label = status ? convertStatusMap[status] : ''
  return label ? <StatusTag color={CONVERT_COLOR[status]}>{label}</StatusTag> : null
}

/** 卡片右上状态：阶段 + 转化状态 */
export function OppStatusTag({ opp }) {
  return (
    <>
      <StageTag stage={opp.stage} />
      <ConvertStatusTag status={opp.convertStatus} />
    </>
  )
}

/** 详情页：阶段 + 转化状态 + 商机等级 */
export default function OpportunityTags({ opp }) {
  return (
    <>
      <OppStatusTag opp={opp} />
      {opp.leadLevel && <StatusTag>{opp.leadLevel} 级商机</StatusTag>}
    </>
  )
}