/**
 * TaskRow - 提醒行（原型 remRow）：左侧浅色图标块 + 名称 / 说明 + 右侧时间与「去跟进 / 去反馈」
 * 点整行进来源详情，点右侧按钮直接处理（写跟进 / 填反馈）
 */
import Icon from '@/components/common/Icon'
import styles from './TaskRow.module.css'

const TONE_CLS = { overdue: styles.timeOverdue, today: styles.timeToday, normal: styles.timeNormal }

/**
 * 提醒行列表容器，行间细线由它负责
 * @param {object} props
 * @param {React.ReactNode} props.children 一组 <li><TaskRow/></li>
 */
export function TaskRows({ children }) {
  return <ul className={styles.rows}>{children}</ul>
}

/**
 * @param {object} props
 * @param {string} props.name 名称（客户）
 * @param {string} [props.desc] 说明
 * @param {string} props.time 时间文案
 * @param {'overdue'|'today'|'normal'} props.tone 时间颜色档位
 * @param {string} props.icon 图标名
 * @param {'violet'|'blue'|'green'} props.iconTone 图标块配色
 * @param {string} props.actionText 右侧按钮文字
 * @param {() => void} props.onClick 点整行（进详情）
 * @param {() => void} props.onAction 点右侧按钮（处理）
 */
export default function TaskRow({ name, desc, time, tone, icon, iconTone, actionText, onClick, onAction }) {
  // 两个并列按钮：「进详情」按钮用样式撑满整行，处理按钮叠在上层，不嵌套可交互元素
  return (
    <div className={styles.row}>
      <button type="button" className={styles.open} onClick={onClick}>
        <span className={`${styles.icon} ${styles[iconTone] || ''}`}><Icon name={icon} /></span>
        <span className={styles.main}>
          <span className={styles.name}>{name}</span>
          {desc && <span className={styles.desc}>{desc}</span>}
        </span>
      </button>
      <span className={styles.side}>
        <span className={`${styles.time} ${TONE_CLS[tone] || styles.timeNormal}`}>{time}</span>
        <button type="button" className={styles.go} onClick={onAction}>
          {actionText}
        </button>
      </span>
    </div>
  )
}