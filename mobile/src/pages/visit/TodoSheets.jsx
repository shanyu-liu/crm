/**
 * 拜访详情里的待办操作弹层
 * - TodoAddSheet：新增待办（内容 ≤100 字、负责人、截止时间）
 * - TodoFeedbackSheet：填写反馈（字段编排 customer/visit_record/todo_feedback，附件按编排显示）
 */
import { useState } from 'react'
import { TextArea, Toast } from 'antd-mobile'
import FormRow from '@/components/form/FormRow'
import PersonPicker from '@/components/common/PersonPicker'
import DateField from '@/components/common/DateField'
import FilePicker from '@/components/common/FilePicker'
import SheetForm from '@/components/biz/SheetForm'
import DynamicForm from '@/components/dynamic/DynamicForm'
import { useDynamicForm } from '@/components/dynamic/useDynamicForm'
import { addVisitTodo, submitVisitTodoFeedback } from '@/api/visit'
import { VISIT_ACCEPT, VISIT_MAX_FILES, toVisitAttachment } from './visitRules'

const FEEDBACK_LOC = { menu: 'customer', subPage: 'visit_record', subModule: 'todo_feedback' }

/** 新增待办（每次打开重新挂载） */
export function TodoAddSheet({ visitId, onClose, onDone }) {
  const [content, setContent] = useState('')
  const [owner, setOwner] = useState(null)
  const [dueDate, setDueDate] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    const errs = {}
    if (!content.trim()) errs.content = '请输入待办任务内容'
    if (!owner) errs.owner = '请选择负责人'
    if (!dueDate) errs.dueDate = '请选择截止时间'
    setErrors(errs)
    const first = Object.values(errs)[0]
    if (first) return Toast.show({ content: first })
    setSubmitting(true)
    try {
      await addVisitTodo({ visitId, content: content.trim(), assigneeId: owner.id, dueDate })
      Toast.show({ content: '待办已新增', icon: 'success' })
      onDone()
      onClose()
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetForm visible title="新增待办任务" dirty={!!(content || owner || dueDate)} submitting={submitting} onClose={onClose} onSubmit={submit}>
      <FormRow label="待办内容" vertical required error={errors.content} hint={`${content.length}/100`}>
        <TextArea value={content} onChange={setContent} maxLength={100} placeholder="请输入待办任务内容" autoSize={{ minRows: 3, maxRows: 6 }} />
      </FormRow>
      <FormRow label="负责人" required error={errors.owner}>
        <PersonPicker value={owner?.id ?? null} valueName={owner?.name} onChange={(id, p) => setOwner({ id, name: p?.name })} title="选择负责人" />
      </FormRow>
      <FormRow label="截止时间" required error={errors.dueDate}>
        <DateField type="minute" value={dueDate} onChange={setDueDate} min={new Date()} placeholder="请选择截止时间" />
      </FormRow>
    </SheetForm>
  )
}

/** 填写待办反馈（每次打开重新挂载） */
export function TodoFeedbackSheet({ visitId, todo, onClose, onDone }) {
  const [files, setFiles] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const form = useDynamicForm(FEEDBACK_LOC)

  const renderField = (f) =>
    (f.dataKey || f.dictCode) === 'feedbackAttachments'
      ? <FilePicker value={files} onChange={setFiles} accept={VISIT_ACCEPT} max={VISIT_MAX_FILES} toItem={toVisitAttachment} />
      : undefined

  const submit = async () => {
    // 附件由页面自管（files 状态），编排必填时单独校验
    const fileField = form.fields.find((f) => (f.dataKey || f.dictCode) === 'feedbackAttachments')
    const fileErr = fileField?.required === 1 && !files.length ? `请填写${fileField.dictName}` : ''
    if (!form.validate({ feedbackAttachments: fileErr }, ['feedbackAttachments'])) return
    setSubmitting(true)
    try {
      await submitVisitTodoFeedback({ visitId, todoId: todo.id, feedback: String(form.model.feedback ?? ''), feedbackAttachments: files })
      Toast.show({ content: '反馈已提交', icon: 'success' })
      onDone()
      onClose()
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetForm
      visible
      title="填写待办反馈"
      subtitle={todo.content ? `待办任务 ${todo.content}` : undefined}
      dirty={form.dirty || files.length > 0}
      submitting={submitting}
      submitText="提交反馈"
      onClose={onClose}
      onSubmit={submit}
    >
      {/* 完全按字段编排显示：编排里没有附件字段就不显示反馈附件 */}
      <DynamicForm form={form} renderField={renderField} />
    </SheetForm>
  )
}
