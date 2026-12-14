/**
 * Segmented - 分段切换（原型 .seg）：白底细描边胶囊，选中项浅蓝底主色字；可带数量徽标
 */
import styles from './Segmented.module.css'

/**
 * @param {object} props
 * @param {{value:string,label:string,count?:number}[]} props.options count 有值时显示数量徽标
 * @param {string} props.value
 * @param {(v:string) => void} props.onChange
 * @param {boolean} [props.bare] 不带外层留白（嵌在卡片内时用）
 * @param {string} [props.className] 外层附加样式
 */
export default function Segmented({ options, value, onChange, bare, className }) {
  const wrapCls = [bare ? styles.bare : styles.wrap, className].filter(Boolean).join(' ')
  return (
    <div className={wrapCls}>
      <div className={styles.seg} role="tablist">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={value === o.value}
            className={value === o.value ? `${styles.item} ${styles.on}` : styles.item}
            onClick={() => onChange(o.value)}
          >
            {o.label}
            {o.count != null && <em className={styles.count}>{o.count}</em>}
          </button>
        ))}
      </div>
    </div>
  )
}