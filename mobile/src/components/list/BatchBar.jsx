/**
 * BatchBar - 多选模式底部操作栏：已选条数 + 取消 + 批量操作
 */
import { Button } from 'antd-mobile'
import styles from './list.module.css'

/**
 * @param {object} props
 * @param {number} props.count
 * @param {string} props.actionText
 * @param {() => void} props.onAction
 * @param {() => void} props.onCancel
 */
export default function BatchBar({ count, actionText, onAction, onCancel }) {
  return (
    <div className={styles.batchBar}>
      <span className={styles.batchInfo}>已选 {count} 条</span>
      <Button onClick={onCancel}>取消</Button>
      <Button color="primary" disabled={!count} onClick={onAction}>{actionText}{count ? `（${count}）` : ''}</Button>
    </div>
  )
}
