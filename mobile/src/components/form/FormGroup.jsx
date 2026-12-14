/**
 * FormGroup - 表单分组：灰底小标题 + 白底内容（移动端分组列表样式）
 */
import styles from './form.module.css'

export default function FormGroup({ title, children }) {
  return (
    <section className={styles.group} aria-label={title}>
      {title && <h3 className={styles.groupTitle}>{title}</h3>}
      {children}
    </section>
  )
}

/** 只读值展示（自动带出 / 系统字段），空值显示占位 */
export function ReadonlyValue({ value, placeholder = '-' }) {
  const empty = value == null || value === ''
  return <div className={empty ? `${styles.readonly} ${styles.readonlyMuted}` : styles.readonly}>{empty ? placeholder : value}</div>
}
