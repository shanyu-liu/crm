/**
 * DateField - 日期 / 日期时间选择，值为字符串（YYYY-MM-DD / YYYY-MM-DD HH:mm:ss / YYYY-MM-DD HH:mm）
 * 横排行里右对齐显示「已选 ›」，点击底部弹出滚轮选择器
 * shortcuts 传入时（只在上下结构的行里用）上方给出胶囊快捷项，如：明天 / 3天后 / 1周后
 */
import { useState } from 'react'
import { DatePicker } from 'antd-mobile'
import dayjs from 'dayjs'
import PickerTrigger from './PickerTrigger'
import { toDate, toDateStr, DATETIME_FMT } from '@/utils/date'
import styles from './common.module.css'

/**
 * @param {object} props
 * @param {string} props.value
 * @param {(v:string) => void} props.onChange
 * @param {'date'|'datetime'|'minute'} [props.type] minute：精确到分（YYYY-MM-DD HH:mm）
 * @param {Date} [props.min]
 * @param {Date} [props.max]
 * @param {{label:string, value:string}[]} [props.shortcuts]
 * @param {boolean} [props.disabled] 禁用时不可点击、不显示快捷项和箭头
 * @param {string} [props.placeholder] 未选择时的占位文字，默认「请选择」
 * @param {string} [props.title] 弹出选择器的标题
 * @param {boolean} [props.arrow] 是否显示右侧箭头，默认显示；日期区间内不显示
 */
export default function DateField({ value, onChange, type = 'date', min, max, shortcuts, disabled, placeholder = '请选择', title, arrow = true }) {
  const [visible, setVisible] = useState(false)
  const precision = type === 'date' ? 'day' : 'minute'
  const fmt = (d) => {
    if (type === 'date') return toDateStr(d)
    if (type === 'minute') return dayjs(d).format('YYYY-MM-DD HH:mm')
    return dayjs(d).second(0).format(DATETIME_FMT)
  }
  const text = value ? (type === 'datetime' ? String(value).slice(0, 16) : value) : ''
  const hitShortcut = shortcuts?.find((s) => s.value === value)

  return (
    <div style={{ width: '100%' }}>
      {shortcuts?.length > 0 && !disabled && (
        <div className={styles.chips} style={{ marginBottom: 4 }}>
          {shortcuts.map((s) => (
            <button key={s.label} type="button" className={value === s.value ? `${styles.chip} ${styles.chipOn}` : styles.chip} onClick={() => onChange(value === s.value ? '' : s.value)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      <PickerTrigger text={hitShortcut ? `${hitShortcut.label}（${text}）` : text} placeholder={placeholder} disabled={disabled} arrow={arrow} onClick={() => setVisible(true)} />
      <DatePicker
        visible={visible}
        title={title}
        precision={precision}
        min={min || dayjs().subtract(10, 'year').toDate()}
        max={max || dayjs().add(10, 'year').toDate()}
        value={toDate(value) || new Date()}
        onClose={() => setVisible(false)}
        onConfirm={(d) => onChange(fmt(d))}
      />
    </div>
  )
}
