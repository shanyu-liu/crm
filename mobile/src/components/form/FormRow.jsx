/**
 * FormRow - 移动端表单行
 * 默认横排：左侧标签（必填红星）、右侧取值右对齐，选择类右侧带箭头（与主流移动 CRM 一致）
 * vertical：标签在上、控件占满整行，用于长文本、附件、按钮组
 * 错误提示 / 辅助说明在行下方
 */
import { forwardRef } from 'react'
import styles from './form.module.css'

/**
 * @param {object} props
 * @param {string} props.label
 * @param {boolean} [props.required]
 * @param {boolean} [props.vertical]
 * @param {string} [props.error]
 * @param {React.ReactNode} [props.hint]
 * @param {React.ReactNode} [props.extra] 标签右侧内容（仅上下结构时）
 */
const FormRow = forwardRef(function FormRow({ label, required, vertical, error, hint, extra, children }, ref) {
  const cls = [styles.row, vertical ? styles.vertical : styles.horizontal, error && styles.rowError].filter(Boolean).join(' ')
  return (
    <div ref={ref} className={cls}>
      <div className={styles.rowMain}>
        <span className={styles.label}>
          {required && <span className={styles.star} aria-hidden="true">*</span>}
          {label}
        </span>
        {vertical && extra}
        <div className={styles.control}>{children}</div>
      </div>
      {error ? <p className={styles.error} role="alert">{error}</p> : hint ? <p className={styles.hint}>{hint}</p> : null}
    </div>
  )
})

export default FormRow
