/**
 * FollowTimeline - 跟进记录时间线（线索 / 商机共用）
 * 列表按倒序返回，最早一条为第 1 轮
 */
import { Empty } from 'antd-mobile'
import { isOverdue } from '@/utils/date'
import styles from './biz.module.css'

/**
 * @param {object} props
 * @param {object[]} props.list 跟进记录（倒序）
 * @param {(item:object) => React.ReactNode} [props.renderTag] 每条附加标签（如商机阶段）
 */
export default function FollowTimeline({ list = [], renderTag }) {
  if (!list.length) return <Empty description="暂无跟进记录" />
  return (
    <ol className={styles.timeline}>
      {list.map((f, i) => (
        <li key={f.id} className={styles.follow}>
          <div className={styles.followHead}>
            <span className={styles.followRound}>第 {list.length - i} 轮</span>
            <span>{f.followType}</span>
            {renderTag?.(f)}
            <time className={styles.followTime}>{f.createTime}</time>
          </div>
          <p className={styles.followContent}>{f.content}</p>
          {/* 下次计划 / 下次跟进：原型 .tp 提示框 */}
          {(f.nextPlan || f.nextFollowTime) && (
            <div className={styles.followPlan}>
              {f.nextPlan && <div><b>下次计划</b>{f.nextPlan}</div>}
              {f.nextFollowTime && (
                <div className={i === 0 && isOverdue(f.nextFollowTime) ? styles.overdue : undefined}><b>下次跟进</b>{f.nextFollowTime}</div>
              )}
            </div>
          )}
          <div className={styles.followMeta}>操作人：{f.operator || '-'}</div>
        </li>
      ))}
    </ol>
  )
}
