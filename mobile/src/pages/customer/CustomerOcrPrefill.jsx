/**
 * CustomerOcrPrefill - 新增客户「拍照识别」（与后台新增客户的「从图片填写」同口径）
 * 先选资料类型（营业执照 / 企查查截图），再拍照或选图；识别结果先核对，只填入空白字段，已填内容保留
 * 成立日期在「非国企补充信息」里：未选类别时先带入，选非国企类别后显示；已选国企类别时不预填
 */
import { useState } from 'react'
import { Selector, Toast } from 'antd-mobile'
import { ScanningOutline } from 'antd-mobile-icons'
import SheetForm from '@/components/biz/SheetForm'
import FormRow from '@/components/form/FormRow'
import { getCustomerPrefillRows, recognizeCustomerImage, recognitionLabels } from '@/api/customerOcr'
import styles from './CustomerOcr.module.css'

const SOURCES = [
  { label: '营业执照', value: '营业执照' },
  { label: '企查查截图', value: '企查查截图' }
]
// 基本信息里可预填的字段（成立日期在非国企补充信息里，单独处理）
const BASIC_KEYS = ['name', 'taxNumber', 'address']
const keyOf = (f) => f.dataKey || f.dictCode

/** 可预填字段的当前值，以及成立日期是否可用（pending 未选类别 / visible 非国企 / hidden 国企） */
function prefillState(basic, nonSoe, showNonSoe) {
  const date = !basic.model.category ? 'pending' : showNonSoe ? 'visible' : 'hidden'
  const current = {}
  BASIC_KEYS.forEach((k) => {
    if (basic.fields.some((f) => keyOf(f) === k)) current[k] = basic.model[k]
  })
  // 非国企补充信息没编排成立日期时不预填，避免提交多出字段
  const hasDate = !nonSoe.allFields.length || nonSoe.allFields.some((f) => keyOf(f) === 'establishDate')
  if (date !== 'hidden' && hasDate) current.establishDate = nonSoe.model.establishDate
  return { current, date }
}

/** 识别结果核对弹层 */
function ReviewSheet({ source, result, rows, onClose, onApply }) {
  const toFill = rows.filter((r) => r.fill)
  const shown = new Set(rows.map((r) => r.key))
  const others = Object.keys(recognitionLabels).filter((k) => !shown.has(k) && result[k])
  const hintOf = (r) => (!r.fill ? '已有内容，保留不变' : r.deferred ? '选择非国企类别后显示' : undefined)
  return (
    <SheetForm
      visible
      title="核对识别结果"
      subtitle={`${source} · 模拟识别（示例数据）`}
      submitText={toFill.length ? `填入 ${toFill.length} 项` : '无需填入'}
      onClose={onClose}
      onSubmit={() => (toFill.length ? onApply(toFill) : onClose())}
    >
      {rows.length === 0 && <div className={styles.empty}>当前表单没有可预填字段</div>}
      {rows.map((r) => (
        <FormRow key={r.key} label={r.label} hint={hintOf(r)}>
          <span className={styles.value}>{r.fill ? r.value : r.existing}</span>
        </FormRow>
      ))}
      {others.length > 0 && <div className={styles.subTitle}>其他识别信息（仅供参考，不填入）</div>}
      {others.map((k) => (
        <FormRow key={k} label={recognitionLabels[k]}>
          <span className={styles.value}>{result[k]}</span>
        </FormRow>
      ))}
    </SheetForm>
  )
}

/**
 * @param {object} props
 * @param {ReturnType<import('@/components/dynamic/useDynamicForm').useDynamicForm>} props.basic 基本信息表单
 * @param {ReturnType<import('@/components/dynamic/useDynamicForm').useDynamicForm>} props.nonSoe 非国企补充信息表单
 * @param {boolean} props.showNonSoe 当前类别是否显示非国企补充信息
 */
export default function CustomerOcrPrefill({ basic, nonSoe, showNonSoe }) {
  const [source, setSource] = useState(SOURCES[0].value)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const { current, date } = prefillState(basic, nonSoe, showNonSoe)

  // 选图后识别；清空选择框，便于再次选同一张图
  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setLoading(true)
    try {
      setResult(await recognizeCustomerImage(file, source))
    } catch (err) {
      Toast.show({ content: err?.message || '识别失败，请重新选择图片' })
    } finally {
      setLoading(false)
    }
  }

  // 只写需要填入的行：成立日期进非国企补充信息，其余进基本信息
  const apply = (rows) => {
    rows.forEach((r) => (r.key === 'establishDate' ? nonSoe : basic).setField(r.key, r.value))
    Toast.show({ content: `已填入 ${rows.length} 项`, icon: 'success' })
    setResult(null)
  }

  return (
    <section className={styles.card} aria-label="拍照识别客户资料">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true"><ScanningOutline /></span>
        <div className={styles.text}>
          <div className={styles.title}>拍照识别</div>
          <div className={styles.desc}>识别营业执照或企查查截图，只填入空白字段</div>
        </div>
        <label className={[styles.pick, loading && styles.pickDisabled].filter(Boolean).join(' ')}>
          {loading ? '识别中…' : '选择图片'}
          <input className={styles.file} type="file" accept="image/png,image/jpeg,image/webp" disabled={loading} onChange={onPick} />
        </label>
      </div>
      <Selector className={styles.source} columns={2} options={SOURCES} value={[source]} onChange={(v) => v.length && setSource(v[0])} />
      {result && (
        <ReviewSheet
          source={source}
          result={result}
          rows={getCustomerPrefillRows(result, current, date)}
          onClose={() => setResult(null)}
          onApply={apply}
        />
      )}
    </section>
  )
}