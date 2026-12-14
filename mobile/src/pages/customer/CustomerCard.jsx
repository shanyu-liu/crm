/**
 * 客户详情的卡片组件
 * - InfoCard：白底卡片（标题 + 计数 + 右上文字操作）
 * - RecordRow：卡片内的记录行（标题 + 右侧状态 / 说明 / 箭头）
 * - FoldList：超过 N 条时折叠，底部「展开全部」
 */
import { useState } from 'react'
import { RightOutline } from 'antd-mobile-icons'
import styles from './customer.module.css'

/**
 * @param {object} props
 * @param {string} props.title
 * @param {number} [props.count]
 * @param {{text:React.ReactNode, onClick:() => void}} [props.action]
 */
export function InfoCard({ title, count, action, children }) {
  return (
    <section className={styles.card} aria-label={title}>
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>
          {title}
          {count != null && <span className={styles.cardCount}>{count}</span>}
        </h3>
        {action && <button type="button" className={styles.cardAction} onClick={action.onClick}>{action.text}</button>}
      </div>
      <div className={styles.cardBody}>{children}</div>
    </section>
  )
}

/**
 * @param {object} props
 * @param {React.ReactNode} props.title
 * @param {React.ReactNode} [props.tag]
 * @param {string} [props.desc]
 * @param {() => void} [props.onClick]
 */
export function RecordRow({ title, tag, desc, onClick }) {
  return (
    <button type="button" className={styles.row} onClick={onClick} disabled={!onClick}>
      <span className={styles.rowMain}>
        <span className={styles.rowTop}>
          <span className={styles.rowTitle}>{title}</span>
          {tag}
        </span>
        {desc && <span className={styles.rowDesc}>{desc}</span>}
      </span>
      {onClick && <RightOutline className={styles.rowArrow} />}
    </button>
  )
}

/**
 * @param {object} props
 * @param {any[]} props.list
 * @param {(item:any) => React.ReactNode} props.render
 * @param {string} props.empty
 * @param {number} [props.size]
 */
export function FoldList({ list, render, empty, size = 5 }) {
  const [open, setOpen] = useState(false)
  if (!list.length) return <p className={styles.cardEmpty}>{empty}</p>
  const shown = open ? list : list.slice(0, size)
  return (
    <>
      {shown.map(render)}
      {list.length > size && (
        <button type="button" className={styles.cardMore} onClick={() => setOpen((v) => !v)}>
          {open ? '收起' : `展开全部 ${list.length} 条`}
        </button>
      )}
    </>
  )
}
