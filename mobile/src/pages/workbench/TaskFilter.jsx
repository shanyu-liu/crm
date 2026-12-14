/**
 * TaskFilter - 「我的提醒」筛选（原型 pgFilter）：右侧滑入的全屏子页面，来源类型 + 时间，底部「重置 / 查看结果」
 * 用全屏弹层而不是独立路由：「查看结果」直接改列表页地址参数，返回栈里不会多出一条筛选前的列表
 */
import { useState } from 'react'
import { Button, Popup } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import styles from './TaskFilter.module.css'

const SRC_OPTS = [
  { value: '', label: '全部' },
  { value: 'clue', label: '线索' },
  { value: 'opportunity', label: '商机' }
]

/** 时间选项：拜访待办的逾期叫「已超时」，与列表分组一致 */
function rangeOpts(kind) {
  return [
    { value: '', label: '全部' },
    { value: 'overdue', label: kind === 'todo' ? '已超时' : '已逾期' },
    { value: 'today', label: '今天' },
    { value: 'week', label: '本周内' }
  ]
}

/** 一组单选胶囊（原型 .fl + .opts / .opt） */
function OptGroup({ label, options, value, onChange }) {
  return (
    <>
      <div className={styles.fl}>{label}</div>
      <div className={styles.opts} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value || 'all'}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={value === o.value ? `${styles.opt} ${styles.on}` : styles.opt}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </>
  )
}

/** 弹层内容：草稿只在「查看结果」时提交；随弹层关闭销毁，下次打开从当前条件重新起草 */
function FilterBody({ kind, value, onClose, onApply }) {
  const [draft, setDraft] = useState(value)
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }))
  const apply = () => {
    onApply(draft)
    onClose()
  }
  const footer = (
    <>
      <Button onClick={() => setDraft({ src: '', range: '' })}>重置</Button>
      <Button color="primary" onClick={apply}>查看结果</Button>
    </>
  )
  return (
    <SubPage title="筛选" footer={footer} onBack={() => { onClose(); return false }}>
      <div className={styles.body}>
        <section className={styles.sec}>
          {kind === 'follow' && <OptGroup label="来源类型" options={SRC_OPTS} value={draft.src} onChange={set('src')} />}
          <OptGroup label="时间" options={rangeOpts(kind)} value={draft.range} onChange={set('range')} />
        </section>
      </div>
    </SubPage>
  )
}

/**
 * @param {object} props
 * @param {boolean} props.visible
 * @param {'follow'|'todo'} props.kind 当前分段（拜访待办不显示来源类型）
 * @param {{src:string, range:string}} props.value 当前生效的筛选条件
 * @param {() => void} props.onClose
 * @param {(f:{src:string, range:string}) => void} props.onApply
 */
export default function TaskFilter({ visible, kind, value, onClose, onApply }) {
  return (
    <Popup visible={visible} position="right" destroyOnClose bodyStyle={{ width: '100%' }} onMaskClick={onClose}>
      <FilterBody kind={kind} value={value} onClose={onClose} onApply={onApply} />
    </Popup>
  )
}