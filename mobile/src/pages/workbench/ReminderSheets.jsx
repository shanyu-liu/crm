/**
 * ReminderSheets - 提醒行「去跟进 / 去反馈」的处理面板（工作台与「我的提醒」页共用）
 */
import FollowSheet from '@/components/biz/FollowSheet'
import { TodoFeedbackSheet } from '@/pages/visit/TodoSheets'
import { FOLLOW_SOURCES } from '@/api/reminder'
import { addClueFollow } from '@/api/clue'
import { addFollow } from '@/api/opportunity'

/**
 * @param {object} props
 * @param {{type:'follow'|'todo', task:object}|null} props.sheet 当前要处理的提醒
 * @param {() => void} props.onClose
 * @param {() => void} props.onDone 提交成功后刷新列表
 */
export default function ReminderSheets({ sheet, onClose, onDone }) {
  const task = sheet?.task
  return (
    <>
      <FollowSheet
        visible={sheet?.type === 'follow'}
        subtitle={task && (task.customerName || task.project)}
        onClose={onClose}
        onSubmit={async (form) => {
          // 显式判断来源，未知来源不提交，避免以后新增来源时被误当成商机跟进
          const kind = FOLLOW_SOURCES[task.sourceType]?.kind
          if (kind === 'clue') await addClueFollow({ clueId: task.sourceId, ...form })
          else if (kind === 'opportunity') await addFollow({ opportunityId: task.sourceId, ...form })
          else return
          onDone()
        }}
      />
      {sheet?.type === 'todo' && (
        <TodoFeedbackSheet visitId={task.sourceId} todo={{ id: task.sourceTodoId, content: task.content }} onClose={onClose} onDone={onDone} />
      )}
    </>
  )
}