/**
 * DetailHero - 详情页顶部概览卡：标题 + 状态标签 + 3 项关键信息 + 快捷操作按钮（最多 3 个）
 * 线索 / 商机 / 客户 / 拜访详情共用，替代 PC 式的「标题 + 底部大按钮」
 */
import styles from './DetailHero.module.css'

/**
 * @param {object} props
 * @param {React.ReactNode} props.title
 * @param {boolean} [props.smallTitle] 长标题（如商机名）用小一档字号
 * @param {React.ReactNode} [props.tags]
 * @param {React.ReactNode} [props.highlight] 标题下的关键数值（如金额）
 * @param {{label:string, value:React.ReactNode}[]} [props.facts]
 * @param {{key:string, text:React.ReactNode, primary?:boolean, disabled?:boolean, onClick:() => void}[]} [props.actions]
 */
export default function DetailHero({ title, smallTitle = false, tags, highlight, facts = [], actions = [] }) {
  return (
    <section className={styles.hero} aria-label="概览">
      <h2 className={smallTitle ? `${styles.title} ${styles.titleSm}` : styles.title}>{title}</h2>
      {tags && <div className={styles.tags}>{tags}</div>}
      {highlight && <div className={styles.highlight}>{highlight}</div>}
      {facts.length > 0 && (
        <div className={styles.facts}>
          {facts.map((f) => (
            <div key={f.label} className={styles.fact}>
              <div className={styles.factLabel}>{f.label}</div>
              <div className={styles.factValue}>{f.value || '-'}</div>
            </div>
          ))}
        </div>
      )}
      {actions.length > 0 && (
        <div className={styles.ops} style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
          {actions.map((a) => (
            <button key={a.key} type="button" className={a.primary ? `${styles.op} ${styles.opPrimary}` : styles.op} disabled={a.disabled} onClick={a.onClick}>
              {a.text}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
