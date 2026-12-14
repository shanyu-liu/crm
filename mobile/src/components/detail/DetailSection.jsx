/**
 * DetailSection - 详情分组（白底，标题 + 可选计数 + 右侧文字操作）
 * DetailItem - 横排键值行：左标签右取值；长文本自动改为上下排；空值显示「-」
 */
import { isEmpty, EMPTY } from '@/utils/format'
import styles from './detail.module.css'

/**
 * @param {object} props
 * @param {string} [props.title]
 * @param {number} [props.count] 标题后的条数
 * @param {React.ReactNode} [props.extra] 右侧操作
 */
export default function DetailSection({ title, count, extra, children }) {
  return (
    <section className={styles.section} aria-label={title}>
      {(title || extra) && (
        <div className={styles.head}>
          <h3 className={styles.title}>
            {title}
            {count != null && <span className={styles.count}>{count}</span>}
          </h3>
          {extra}
        </div>
      )}
      <div className={styles.body}>{children}</div>
    </section>
  )
}

/** 超过这个长度的纯文本改为上下排 */
const LONG = 24

/**
 * @param {object} props
 * @param {string} props.label
 * @param {React.ReactNode} props.value 字符串 / 节点；空值显示「-」
 * @param {boolean} [props.block] 强制上下排
 */
export function DetailItem({ label, value, block }) {
  const plain = typeof value === 'string' || value == null || Array.isArray(value)
  const empty = plain ? isEmpty(value) : false
  // 长文本、多行、或标签超过 6 个字时上下排，避免标签被挤成多行
  const stacked = block || String(label).length > 6 || (typeof value === 'string' && (value.length > LONG || value.includes('\n')))
  return (
    <div className={stacked ? `${styles.item} ${styles.itemBlock}` : styles.item}>
      <span className={styles.label}>{label}</span>
      <span className={empty ? `${styles.value} ${styles.empty}` : styles.value}>{empty ? EMPTY : value}</span>
    </div>
  )
}

/** 详情里的可点链接（跳转关联记录） */
export function DetailLink({ children, onClick }) {
  return (
    <button type="button" className={styles.link} onClick={onClick}>
      {children}
    </button>
  )
}

/** 区块标题右侧的文字操作 */
export function SectionAction({ children, onClick }) {
  return (
    <button type="button" className={styles.headAction} onClick={onClick}>
      {children}
    </button>
  )
}
