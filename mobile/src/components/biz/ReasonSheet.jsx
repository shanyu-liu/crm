/**
 * ReasonSheet - 填写原因后提交（如线索作废）
 */
import { useState } from 'react'
import { TextArea, Toast } from 'antd-mobile'
import FormRow from '@/components/form/FormRow'
import SheetForm from './SheetForm'

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {string} props.label 原因字段名
 * @param {string} props.requiredMessage 未填提示
 * @param {number} [props.maxLength]
 * @param {string} [props.submitText]
 * @param {(reason:string) => Promise<void>} props.onSubmit
 * @param {() => void} props.onClose
 */
export default function ReasonSheet({ visible, title, subtitle, label, requiredMessage, maxLength = 500, submitText = '确认', onSubmit, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [lastVisible, setLastVisible] = useState(visible)

  if (visible !== lastVisible) {
    setLastVisible(visible)
    if (visible) {
      setReason('')
      setError('')
    }
  }

  const submit = async () => {
    if (!reason.trim()) {
      setError(requiredMessage)
      Toast.show({ content: requiredMessage })
      return
    }
    setSubmitting(true)
    try {
      await onSubmit(reason.trim())
      onClose()
    } catch {
      // 请求层已提示
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetForm visible={visible} title={title} subtitle={subtitle} dirty={!!reason} submitting={submitting} submitText={submitText} onClose={onClose} onSubmit={submit}>
      <FormRow label={label} vertical required error={error} hint={`${reason.length}/${maxLength}`}>
        <TextArea value={reason} onChange={(v) => { setReason(v); setError('') }} placeholder={`请填写${label}`} autoSize={{ minRows: 4, maxRows: 8 }} maxLength={maxLength} />
      </FormRow>
    </SheetForm>
  )
}
