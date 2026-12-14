/**
 * FollowSheet - 写跟进（线索 / 商机共用），底部半屏，写完留在原页面
 * 字段与校验同后台：跟进方式必选（电话/微信/邮件/面谈）、内容 10-1000 字、下次计划 ≤500 字、下次跟进时间选填且不能早于当前时间
 * 便捷：跟进方式默认上次所用；内容显示还差几个字
 */
import { useState } from 'react'
import { TextArea, Toast } from 'antd-mobile'
import FormRow from '@/components/form/FormRow'
import OptionPicker from '@/components/common/OptionPicker'
import DateField from '@/components/common/DateField'
import { readRecent, pushRecent } from '@/hooks/useRecent'
import { isOverdue } from '@/utils/date'
import SheetForm from './SheetForm'

const FOLLOW_TYPES = ['电话', '微信', '邮件', '面谈']
const MIN = 10
const MAX = 1000

/** 初始表单：跟进方式取上次所用 */
const initForm = () => ({ followType: readRecent('followType')[0] || '', content: '', nextPlan: '', nextFollowTime: '' })

/** 下次跟进时间可选下限：下一整分钟（选择器精度到分钟且秒数置零，放行当前分钟会导致提交时判为已过期） */
const nextMinute = () => new Date((Math.floor(Date.now() / 60000) + 1) * 60000)

/** 内容字数提示 */
function contentHint(len) {
  if (len === 0) return `请填写 ${MIN}-${MAX} 字`
  if (len < MIN) return `还差 ${MIN - len} 个字`
  return `${len}/${MAX}`
}

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {string} [props.subtitle] 跟进对象名称
 * @param {React.ReactNode} [props.extra] 额外只读信息（如商机当前阶段）
 * @param {(form:object) => Promise<void>} props.onSubmit 提交（抛错则保持打开）
 * @param {() => void} props.onClose
 */
export default function FollowSheet({ visible, subtitle, extra, onSubmit, onClose }) {
  const [form, setForm] = useState(initForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [lastVisible, setLastVisible] = useState(visible)
  // 时间下限在打开时取一次并存入状态，保证同一次打开内多次渲染结果稳定
  const [minTime, setMinTime] = useState(nextMinute)

  // 每次打开重置为初始表单（渲染期比对，避免在 effect 里改状态）
  if (visible !== lastVisible) {
    setLastVisible(visible)
    if (visible) {
      setForm(initForm())
      setErrors({})
      setMinTime(nextMinute())
    }
  }

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }))
  }
  const dirty = !!(form.content || form.nextPlan || form.nextFollowTime)

  // 校验文案与后台一致
  const check = () => {
    const errs = {}
    if (!form.followType) errs.followType = '请选择跟进方式'
    const len = form.content.trim().length
    if (!len) errs.content = '请输入跟进内容'
    else if (len < MIN || len > MAX) errs.content = '跟进内容长度为10-1000字'
    if (form.nextPlan.trim().length > 500) errs.nextPlan = '下次计划不能超过500字'
    // 选择器已限制不能选过去的时间；面板停留过久时所选时间可能已过，提交时再校验一次
    if (form.nextFollowTime && isOverdue(form.nextFollowTime)) errs.nextFollowTime = '下次跟进时间不能早于当前时间'
    setErrors(errs)
    const first = Object.values(errs)[0]
    if (first) Toast.show({ content: first })
    return !first
  }

  const submit = async () => {
    if (!check()) return
    setSubmitting(true)
    try {
      await onSubmit({ ...form, content: form.content.trim(), nextPlan: form.nextPlan.trim(), nextFollowTime: form.nextFollowTime || null })
      pushRecent('followType', form.followType)
      Toast.show({ content: '跟进记录已添加', icon: 'success' })
      onClose()
    } catch {
      // 请求层已提示，保留已填内容
    } finally {
      setSubmitting(false)
    }
  }

  const len = form.content.trim().length
  return (
    <SheetForm visible={visible} title="写跟进" subtitle={subtitle} dirty={dirty} submitting={submitting} onClose={onClose} onSubmit={submit}>
      {extra}
      <FormRow label="跟进方式" vertical required error={errors.followType}>
        <OptionPicker inline options={FOLLOW_TYPES.map((t) => ({ label: t, value: t }))} value={form.followType} onChange={(v) => set('followType', v)} />
      </FormRow>
      <FormRow label="跟进内容" vertical required error={errors.content} hint={contentHint(len)}>
        <TextArea value={form.content} onChange={(v) => set('content', v)} placeholder="记录本次沟通内容和进展" autoSize={{ minRows: 4, maxRows: 10 }} maxLength={MAX} />
      </FormRow>
      <FormRow label="下次计划" vertical error={errors.nextPlan}>
        <TextArea value={form.nextPlan} onChange={(v) => set('nextPlan', v)} placeholder="选填" autoSize={{ minRows: 2, maxRows: 6 }} maxLength={500} />
      </FormRow>
      <FormRow label="下次跟进时间" error={errors.nextFollowTime}>
        <DateField type="datetime" value={form.nextFollowTime} onChange={(v) => set('nextFollowTime', v)} min={minTime} placeholder="选填" />
      </FormRow>
    </SheetForm>
  )
}