/**
 * TodoEditor - 拜访表单内的待办清单：逐条添加内容、负责人、截止时间
 * 已反馈 / 已废弃的存量待办内容只读；与后台一致，每条待办都可从清单中删除（删除需确认）
 */
import { Button, Dialog, Input } from 'antd-mobile'
import { AddOutline, DeleteOutline } from 'antd-mobile-icons'
import FormRow from '@/components/form/FormRow'
import PersonPicker from '@/components/common/PersonPicker'
import DateField from '@/components/common/DateField'
import styles from './visit.module.css'

const STATUS_TEXT = { done: '已反馈', discarded: '已废弃' }

/**
 * @param {object} props
 * @param {object[]} props.value 待办列表
 * @param {(list:object[]) => void} props.onChange
 */
export default function TodoEditor({ value = [], onChange }) {
  const update = (i, patch) => onChange(value.map((t, idx) => (idx === i ? { ...t, ...patch } : t)))
  // 已有内容的待办删除前确认，空白新行直接删
  const remove = async (i) => {
    const t = value[i]
    if ((t.id != null || t.content) && !(await Dialog.confirm({ content: `确定从清单中删除待办「${t.content || i + 1}」吗？保存后生效` }))) return
    onChange(value.filter((_, idx) => idx !== i))
  }
  const add = () => onChange([...value, { content: '', assigneeId: null, assignee: '', dueDate: '' }])

  return (
    <div>
      {value.map((t, i) => {
        const readonly = t.status && t.status !== 'pending'
        return (
          <div key={t.id ?? `new-${i}`} className={styles.todoCard}>
            <div className={styles.todoHead}>
              <span>待办 {i + 1}{readonly ? `（${STATUS_TEXT[t.status]}）` : ''}</span>
              <Button size="small" fill="none" color="danger" onClick={() => remove(i)} aria-label={`删除待办${i + 1}`}>
                <DeleteOutline /> 删除
              </Button>
            </div>
            <FormRow label="待办内容" required>
              <Input value={t.content} onChange={(v) => update(i, { content: v })} maxLength={100} placeholder="请输入待办任务内容" disabled={readonly} clearable />
            </FormRow>
            <FormRow label="负责人" required>
              <PersonPicker value={t.assigneeId ?? null} valueName={t.assignee} disabled={readonly} onChange={(id, p) => update(i, { assigneeId: id, assignee: p?.name || '' })} title="选择负责人" />
            </FormRow>
            <FormRow label="截止时间" required>
              <DateField type="minute" value={t.dueDate} onChange={(v) => update(i, { dueDate: v })} disabled={readonly} placeholder="请选择截止时间" min={new Date()} />
            </FormRow>
          </div>
        )
      })}
      <Button block fill="outline" color="primary" onClick={add}>
        <AddOutline /> 添加待办任务
      </Button>
    </div>
  )
}
