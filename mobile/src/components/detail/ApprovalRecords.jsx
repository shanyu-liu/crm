/**
 * ApprovalRecords - 某条记录的审批记录（只读）：流程名称、状态、发起信息、变更明细、节点时间轴
 * 数据：GET /admin/sys/approval-flow/list?entityType=&entityId=
 * 移动端不处理审批，只查看
 */
import { DotLoading, Empty, Steps } from 'antd-mobile'
import StatusTag from '@/components/common/StatusTag'
import { getApprovalFlows } from '@/api/common'
import { useRequest } from '@/hooks/useRequest'
import DetailSection from './DetailSection'
import styles from './detail.module.css'

const STATUS_COLOR = { 审批中: 'warning', 审批通过: 'success', 已退回: 'danger', 已撤回: 'default', 未发起: 'default' }
const NODE_STATUS = { 通过: 'finish', 退回: 'error', 审批中: 'process', 待审批: 'wait' }

/**
 * @param {object} props
 * @param {'clue'|'opportunity'|'customer'} props.entityType
 * @param {number} props.entityId
 * @param {(flows:object[]) => object[]} [props.filter] 只展示部分流程（如某关键人的审批）
 * @param {number} [props.version] 变化时重新拉取
 * @param {string} [props.title]
 */
export default function ApprovalRecords({ entityType, entityId, filter, version = 0, title = '审批记录' }) {
  // 无权限或失败时显示空态，不弹错（详情其他内容照常可看）
  const { data, loading } = useRequest(
    () => getApprovalFlows({ entityType, entityId }, { showErrorMessage: false }).then(({ data: d }) => (Array.isArray(d) ? d : [])).catch(() => []),
    entityId == null ? null : `${entityType}/${entityId}/${version}`
  )
  const flows = data || []
  const list = filter ? filter(flows) : flows

  return (
    <DetailSection title={title} count={loading ? undefined : list.length}>
      {loading && <DotLoading />}
      {!loading && !list.length && <Empty description="暂无审批记录" />}
      {list.map((flow) => (
        <article key={flow.id} className={styles.flow}>
          <div className={styles.flowHead}>
            <span className={styles.flowName}>{flow.flowName || flow.category}</span>
            <StatusTag color={STATUS_COLOR[flow.status] || 'default'}>{flow.status}</StatusTag>
          </div>
          <p className={styles.flowMeta}>
            {[flow.subject, flow.serialNo, `${flow.initiator || '-'} 发起于 ${flow.initiateTime || '-'}`].filter(Boolean).join(' · ')}
          </p>
          {flow.changes?.length > 0 && (
            <div className={styles.change}>
              {flow.changes.map((c) => (
                <div key={c.field}>{c.label || c.field}：{c.before || '空'} → {c.after || '空'}</div>
              ))}
            </div>
          )}
          <Steps direction="vertical">
            {(flow.nodes || []).map((n) => (
              <Steps.Step
                key={n.id}
                status={NODE_STATUS[n.result] || 'wait'}
                title={`${n.nodeName} · ${n.approver || '-'}`}
                description={
                  <div className={styles.nodeDesc}>
                    <div>{n.result}{n.time ? ` · ${n.time}` : ''}</div>
                    {n.comment && <div>意见：{n.comment}</div>}
                  </div>
                }
              />
            ))}
          </Steps>
        </article>
      ))}
    </DetailSection>
  )
}
