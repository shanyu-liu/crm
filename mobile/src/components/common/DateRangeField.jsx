/**
 * DateRangeField - 日期区间：一行两个日期（开始 — 结束），值为 [start, end] 字符串数组
 */
import DateField from './DateField'
import styles from './common.module.css'

export default function DateRangeField({ value, onChange }) {
  const [start, end] = Array.isArray(value) ? value : []
  return (
    <div className={styles.range}>
      {/* 区间内两个日期都不显示右侧箭头，文字在各自半区居中 */}
      <DateField value={start} onChange={(v) => onChange([v, end])} placeholder="开始日期" arrow={false} />
      <span className={styles.rangeSep}>—</span>
      <DateField value={end} onChange={(v) => onChange([start, v])} placeholder="结束日期" arrow={false} />
    </div>
  )
}
