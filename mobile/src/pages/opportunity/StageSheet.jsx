/**
 * StageSheet - 调整商机状态：目标状态点选（剔除当前状态和作废，作废走单独的「作废」入口）
 * 已输单 / 已终止需填调整原因（≤200 字）
 */
import { useState } from 'react'
import { TextArea, Toast } from 'antd-mobile'
import StatusTag from '@/components/common/StatusTag'
import FormRow from '@/components/form/FormRow'
import OptionPicker from '@/components/common/OptionPicker'
import SheetForm from '@/components/biz/SheetForm'
import { STAGE_ADJUST_OPTIONS, stageTagMap, adjustOpportunityStage } from '@/api/opportunity'
import { tagColorOf } from '@/utils/tag'

/**
 * @param {object} props
 * @param {object|null} props.opp 目标商机（null 时关闭）
 * @param {() => void} props.onClose
 * @param {() => void} props.onDone 调整成功
 */
export default function StageSheet({ opp, onClose, onDone }) {
  const [stage, setStage] = useState(null)
  const [remark, setRemark] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [lastOpp, setLastOpp] = useState(opp)

  // 每次打开都重置（含再次打开同一条）；关闭时保留上一条用于收起动画期间展示，避免闪变
  const [wasOpen, setWasOpen] = useState(!!opp)
  if (!!opp !== wasOpen) {
    setWasOpen(!!opp)
    if (opp) {
      setLastOpp(opp)
      setStage(null)
      setRemark('')
      setErrors({})
    }
  }
  const shown = opp || lastOpp

  const needRemark = stage === 6 || stage === 7
  const current = stageTagMap[shown?.stage]

  const submit = async () => {
    const errs = {}
    if (stage == null) errs.stage = '请选择目标状态'
    if (needRemark && !remark.trim()) errs.remark = '请填写调整原因'
    setErrors(errs)
    const first = Object.values(errs)[0]
    if (first) return Toast.show({ content: first })
    setSubmitting(true)
    try {
      await adjustOpportunityStage(opp.id, { stage, remark: needRemark ? remark.trim() : '' })
      Toast.show({ content: '状态已调整', icon: 'success' })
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
      visible={!!opp}
      title="调整商机状态"
      subtitle={shown && <>{shown.name} · 当前 {current && <StatusTag color={tagColorOf(current.tagType)}>{current.label}</StatusTag>}</>}
      dirty={stage != null}
      submitting={submitting}
      submitText="确认调整"
      onClose={onClose}
      onSubmit={submit}
    >
      <FormRow label="目标状态" required error={errors.stage}>
        <OptionPicker
          options={STAGE_ADJUST_OPTIONS.filter((o) => o.value !== 8 && o.value !== shown?.stage)}
          value={stage}
          onChange={(v) => { setStage(v); setErrors({}) }}
        />
      </FormRow>
      {needRemark && (
        <FormRow label="调整原因" vertical required error={errors.remark} hint={`${remark.length}/200`}>
          <TextArea value={remark} onChange={setRemark} maxLength={200} placeholder="请填写调整原因" autoSize={{ minRows: 3, maxRows: 6 }} />
        </FormRow>
      )}
    </SheetForm>
  )
}
