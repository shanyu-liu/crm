/**
 * ListCard - 列表卡片（原型 .lcard）：名称 + 右上状态 chip；商机金额；带图标的信息行；正文
 * 底栏（原型 .lfoot）：负责人头像 +「负责人 · 时间」，右侧一个主操作（认领 / 分配）
 * 整卡点按进详情：按钮用样式撑满整卡，底栏操作按钮叠在上层，不嵌套可交互元素；长按进入多选；不提供滑动操作
 */
import { Fragment, useEffect, useRef } from 'react'
import Icon from '@/components/common/Icon'
import styles from './ListCard.module.css'

const LONG_PRESS_MS = 500
// 按住时手指的自然抖动有 1~3px，超过 10px 才算在滑动 / 滚动，取消长按
const MOVE_TOLERANCE = 10
// 头像渐变四色（原型 .av.b / .v / .g / .o）
const AVATAR_TONES = [styles.avB, styles.avV, styles.avG, styles.avO]
const TONE_CLS = { danger: styles.danger, success: styles.success, warning: styles.warning }

/** 头像配色：按姓名取固定色，同一个人每次颜色一样 */
function avatarTone(name) {
  let sum = 0
  for (const ch of name) sum += ch.codePointAt(0)
  return AVATAR_TONES[sum % AVATAR_TONES.length]
}

/**
 * 长按：按住 500ms 触发；位移超过阈值（滑动、滚动）、系统打断（touchcancel）或卡片卸载时取消
 * consumeFired：长按后紧随的那次 click 要忽略，返回 true 表示本次点击应吞掉
 */
function useLongPress(onLongPress) {
  // 计时器与「已触发长按」放 ref：按住期间重渲染不丢计时器
  const timerRef = useRef(null)
  const firedRef = useRef(false)
  const startRef = useRef(null)
  const cancel = () => clearTimeout(timerRef.current)
  // 按住期间列表刷新、卡片被移除时，不再对已不存在的卡片触发
  useEffect(() => {
    const timer = timerRef
    return () => clearTimeout(timer.current)
  }, [])

  const press = onLongPress
    ? {
        onTouchStart: (e) => {
          firedRef.current = false
          cancel()
          const t = e.touches[0]
          startRef.current = t ? { x: t.clientX, y: t.clientY } : null
          timerRef.current = setTimeout(() => {
            firedRef.current = true
            onLongPress()
          }, LONG_PRESS_MS)
        },
        onTouchMove: (e) => {
          const s = startRef.current
          const t = e.touches[0]
          if (!s || !t || Math.hypot(t.clientX - s.x, t.clientY - s.y) > MOVE_TOLERANCE) cancel()
        },
        onTouchEnd: cancel,
        onTouchCancel: cancel,
        onContextMenu: (e) => e.preventDefault()
      }
    : {}
  const consumeFired = () => {
    if (!firedRef.current) return false
    firedRef.current = false
    return true
  }
  return { press, consumeFired }
}

/** 信息行（原型 .lmeta）：图标 + 用「·」连接的若干项，空项不显示 */
function MetaRow({ icon, parts = [] }) {
  const shown = parts.filter((p) => p != null && p !== '' && p !== false)
  if (!shown.length) return null
  return (
    <span className={styles.meta}>
      {icon && <Icon name={icon} size={14} className={styles.metaIcon} />}
      <span className={styles.metaText}>
        {shown.map((p, i) => <Fragment key={i}>{i > 0 && ' · '}{p}</Fragment>)}
      </span>
    </span>
  )
}

/** 底栏：没有负责人时整行弱色、不显示头像；选择模式下不显示右侧操作 */
function Foot({ foot, action, onAction, hideAction }) {
  const { name, empty = '暂无负责人', text, tone } = foot
  const who = name != null && name !== '' ? String(name) : ''
  return (
    <div className={styles.foot}>
      <span className={styles.owner}>
        {who && <span className={`${styles.av} ${avatarTone(who)}`} aria-hidden="true">{who.slice(0, 1)}</span>}
        <span className={who ? styles.ownerText : `${styles.ownerText} ${styles.faint}`}>
          {who || empty}
          {text && <> · <span className={TONE_CLS[tone]}>{text}</span></>}
        </span>
      </span>
      {action && !hideAction && (
        <button type="button" className={action.tone === 'green' ? `${styles.qa} ${styles.qaGreen}` : styles.qa} onClick={onAction}>
          {action.icon && <Icon name={action.icon} size={14} />}
          {action.text}
        </button>
      )}
    </div>
  )
}

/**
 * @param {object} props
 * @param {React.ReactNode} props.title
 * @param {React.ReactNode} [props.tag] 右上状态 chip
 * @param {React.ReactNode} [props.amount] 金额（商机）
 * @param {{icon?:string, parts:React.ReactNode[]}[]} [props.meta] 信息行
 * @param {React.ReactNode} [props.desc] 正文（拜访沟通内容）
 * @param {{name?:string, empty?:string, text?:React.ReactNode, tone?:'danger'|'success'|'warning'}} [props.foot] 底栏
 * @param {{text:string, icon?:string, tone?:'green', onClick:() => void}} [props.action] 底栏右侧主操作
 * @param {boolean} [props.selectable]
 * @param {boolean} [props.selected]
 * @param {() => void} props.onClick
 * @param {() => void} [props.onLongPress]
 */
export default function ListCard({ title, tag, amount, meta = [], desc, foot, action, selectable, selected, onClick, onLongPress }) {
  const { press, consumeFired } = useLongPress(onLongPress)
  const handleClick = () => {
    if (!consumeFired()) onClick()
  }
  // 在操作按钮上长按进入多选后，系统若再派发 click，不能顺带执行认领 / 分配
  const handleAction = () => {
    if (!consumeFired()) action?.onClick()
  }

  const cls = [styles.card, selected && styles.selected, !foot && styles.plain].filter(Boolean).join(' ')
  return (
    <div className={cls} {...press}>
      <button type="button" className={styles.open} onClick={handleClick} aria-pressed={selectable ? !!selected : undefined}>
        {selectable && (
          <span className={selected ? `${styles.check} ${styles.checkOn}` : styles.check} aria-hidden="true">
            {selected && <Icon name="check" size={14} />}
          </span>
        )}
        <span className={styles.main}>
          <span className={styles.top}>
            <span className={styles.name}>{title || '-'}</span>
            {tag && <span className={styles.tags}>{tag}</span>}
          </span>
          {amount && <span className={styles.amt}>{amount}</span>}
          {meta.map((m, i) => <MetaRow key={i} icon={m.icon} parts={m.parts} />)}
          {desc && <span className={styles.desc}>{desc}</span>}
        </span>
      </button>
      {foot && <Foot foot={foot} action={action} onAction={handleAction} hideAction={selectable} />}
    </div>
  )
}
