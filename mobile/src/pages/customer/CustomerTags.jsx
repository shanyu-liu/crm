/**
 * 客户状态标签：审批在途优先，其次客户状态（合作客户绿、潜在客户灰）
 */
import StatusTag from '@/components/common/StatusTag'
import { customerApprovalLabel } from '@/api/customer'

const APPROVAL_COLOR = { 审批中: 'warning', 变更审批中: 'warning', 已驳回: 'danger' }

/**
 * @param {object} props
 * @param {object} props.customer
 * @param {Record<string,string>} props.statusLabels 客户状态字典「值 → 名称」
 */
export function CustomerStatusTag({ customer, statusLabels = {} }) {
  const approval = customerApprovalLabel(customer)
  if (approval !== '审批通过') return <StatusTag color={APPROVAL_COLOR[approval] || 'default'}>{approval}</StatusTag>
  const label = statusLabels[String(customer.customerStatus)]
  return label ? <StatusTag color={customer.customerStatus === 2 ? 'success' : 'default'}>{label}</StatusTag> : null
}

/** 详情页：状态 + 客户等级 */
export default function CustomerTags({ customer, statusLabels = {} }) {
  return (
    <>
      <CustomerStatusTag customer={customer} statusLabels={statusLabels} />
      {customer.customerGrade && <StatusTag>{customer.customerGrade} 级客户</StatusTag>}
    </>
  )
}
