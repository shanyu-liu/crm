/**
 * PickerTrigger - 选择类字段的点击区：显示已选文本或占位，右侧箭头
 */
import { RightOutline } from 'antd-mobile-icons'
import styles from './common.module.css'

/**
 * @param {object} props
 * @param {string} [props.text] 已选文本
 * @param {string} [props.placeholder] 占位
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.arrow] 是否显示右侧箭头，默认显示
 * @param {() => void} props.onClick
 */
export default function PickerTrigger({ text, placeholder = '请选择', disabled, arrow = true, onClick }) {
  return (
    <button type="button" className={`${styles.trigger} picker-trigger`} disabled={disabled} onClick={onClick}>
      <span className={text ? styles.triggerText : `${styles.triggerText} ${styles.placeholder}`}>
        {text || placeholder}
      </span>
      {!disabled && arrow && <RightOutline className={styles.arrow} />}
    </button>
  )
}
