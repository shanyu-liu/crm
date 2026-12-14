/**
 * useOpportunityActions - 商机详情的操作：写跟进、调整状态、作废、转招投标、恢复
 * 返回操作函数与需挂载的弹层节点
 */
import { useState } from 'react'
import { Dialog, Toast } from 'antd-mobile'
import StatusTag from '@/components/common/StatusTag'
import FollowSheet from '@/components/biz/FollowSheet'
import ReasonSheet from '@/components/biz/ReasonSheet'
import { addFollow, adjustOpportunityStage, convertToBidding, restoreOpportunity, stageTagMap } from '@/api/opportunity'
import { tagColorOf } from '@/utils/tag'
import StageSheet from './StageSheet'

/**
 * @param {() => void} onChanged 操作成功后刷新（重拉详情与跟进）
 */
export function useOpportunityActions(onChanged) {
  const [followTarget, setFollowTarget] = useState(null)
  const [stageTarget, setStageTarget] = useState(null)
  const [voidTarget, setVoidTarget] = useState(null)

  // 转招投标：确认后提交审批
  const toBidding = async (o) => {
    // 审批中不派跟进提醒（服务端对账关闭已有提醒），提交前告知
    const ok = await Dialog.confirm({ content: `确认将商机「${o.name}」转为招投标项目吗？审批期间该商机不再生成跟进待办，已有的跟进待办同步关闭。` })
    if (!ok) return
    try {
      await convertToBidding(o.id)
      Toast.show({ content: '已提交转招投标审批', icon: 'success' })
      onChanged()
    } catch {
      // 请求层已提示
    }
  }

  // 恢复作废商机
  const restore = async (o) => {
    const ok = await Dialog.confirm({ content: `确定恢复作废商机「${o.name}」吗？` })
    if (!ok) return
    try {
      await restoreOpportunity(o.id)
      Toast.show({ content: '已恢复', icon: 'success' })
      onChanged()
    } catch {
      // 请求层已提示
    }
  }

  const stage = stageTagMap[followTarget?.stage]
  const sheets = (
    <>
      <FollowSheet
        visible={!!followTarget}
        subtitle={followTarget?.name}
        extra={stage && (
          <div style={{ padding: '12px 16px 0', fontSize: 14, color: 'var(--text-secondary)' }}>
            当前阶段 <StatusTag color={tagColorOf(stage.tagType)}>{stage.label}</StatusTag>
          </div>
        )}
        onClose={() => setFollowTarget(null)}
        onSubmit={async (form) => {
          await addFollow({ opportunityId: followTarget.id, ...form })
          onChanged()
        }}
      />
      <StageSheet opp={stageTarget} onClose={() => setStageTarget(null)} onDone={onChanged} />
      {/* 作废：单独入口，填作废原因后按状态调整接口置为作废(8)，与后台同口径 */}
      <ReasonSheet
        visible={!!voidTarget}
        title="作废商机"
        subtitle={voidTarget?.name}
        label="作废原因"
        requiredMessage="请填写作废原因"
        maxLength={500}
        submitText="确认作废"
        onClose={() => setVoidTarget(null)}
        onSubmit={async (reason) => {
          await adjustOpportunityStage(voidTarget.id, { stage: 8, remark: '', voidReason: reason })
          Toast.show({ content: '已作废', icon: 'success' })
          onChanged()
        }}
      />
    </>
  )

  return { follow: setFollowTarget, adjustStage: setStageTarget, voidOpp: setVoidTarget, toBidding, restore, sheets }
}
