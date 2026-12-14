/**
 * StatusTag - 移动端状态标签：浅色底 + 同色文字，无边框（替代带描边的 PC 风格标签）
 * color 兼容 antd Tag 的取值：primary / success / warning / danger / default，另加 purple
 */
import styles from './StatusTag.module.css'

const KNOWN = ['primary', 'success', 'warning', 'danger', 'default', 'purple']

/**
 * @param {object} props
 * @param {string} [props.color]
 * @param {boolean} [props.solid] 实心强调（如上下级关系）
 */
export default function StatusTag({ color = 'default', solid, children }) {
  const c = KNOWN.includes(color) ? color : 'default'
  return <span className={`${styles.tag} ${styles[c]} ${solid ? styles.solid : ''}`}>{children}</span>
}
