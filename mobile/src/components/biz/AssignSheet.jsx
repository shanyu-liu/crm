/**
 * AssignSheet - 分配负责人（单条 / 批量），线索与商机共用
 * 只列启用人员；单条可预填当前负责人或推荐负责人；批量可在负责人下方给出提示（如含已分配商机）
 */
import { useState } from 'react'
import { Toast } from 'antd-mobile'
import FormRow from '@/components/form/FormRow'
import { ReadonlyValue } from '@/components/form/FormGroup'
import PersonPicker from '@/components/common/PersonPicker'
import SheetForm from './SheetForm'
import styles from './biz.module.css'

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {{id:number, name:string}|null} [props.initial] 预填负责人
 * @param {string} [props.initialHint] 预填说明（如「已按地域规则推荐，可修改」）
 * @param {string} [props.tip] 负责人下方的提示；预填说明显示时优先显示预填说明
 * @param {{id:number, name:string}|null} [props.current] 原负责人（调整时显示，且不能再选他）
 * @param {(owner:{id:number,name:string}) => Promise<void>} props.onSubmit 抛错则保持打开（请求失败或调用方中止）
 * @param {() => void} props.onClose
 */
export default function AssignSheet({ visible, title, subtitle, initial, initialHint, tip, current, onSubmit, onClose }) {
  const [owner, setOwner] = useState(initial || null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [lastVisible, setLastVisible] = useState(visible)

  // 每次打开都按本次预填值重置，不沿用上一次选择的负责人
  if (visible !== lastVisible) {
    setLastVisible(visible)
    if (visible) {
      setOwner(initial || null)
      setError('')
    }
  }

  const submit = async () => {
    if (!owner) {
      setError('请选择负责人')
      Toast.show({ content: '请选择负责人' })
      return
    }
    setSubmitting(true)
    try {
      await onSubmit(owner)
      onClose()
    } catch {
      // 请求层已提示，或调用方中止（如二次确认点了取消），保持打开并保留所选负责人
    } finally {
      setSubmitting(false)
    }
  }

  const showInitialHint = owner && initial && owner.id === initial.id && initialHint
  return (
    <SheetForm visible={visible} title={title} subtitle={subtitle} submitting={submitting} submitText="确认分配" onClose={onClose} onSubmit={submit}>
      {/* 叫法与 Web 端 ClueAssignDrawer 一致：原负责人 / 负责人 */}
      {current && (
        <FormRow label="原负责人">
          <ReadonlyValue value={current.name} />
        </FormRow>
      )}
      <FormRow label="负责人" required error={error} hint={showInitialHint ? <span className={styles.recommend}>{initialHint}</span> : tip}>
        <PersonPicker
          value={owner?.id ?? null}
          valueName={owner?.name}
          filter={current ? (p) => p.id !== current.id : undefined}
          onChange={(id, p) => { setOwner({ id, name: p?.name || '' }); setError('') }}
          title="选择负责人"
        />
      </FormRow>
    </SheetForm>
  )
}