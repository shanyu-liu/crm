/**
 * ListShell - 列表页外壳：独立打开时用带返回栏的 SubPage（新增等放在返回栏右侧）；
 * 嵌入底部页签时直接渲染内容（新增放在页签导航栏右侧，由外层页签提供）；footer（批量栏）吸底
 */
import { Button } from 'antd-mobile'
import SubPage from './SubPage'
import { useListSearch } from '@/components/list/ListSearchContext'
import styles from './ListShell.module.css'
// 嵌入页签时复用 SubPage 的底部操作栏样式，保证批量栏在两种入口下外观一致
import barStyles from './SubPage.module.css'

/**
 * @param {object} props
 * @param {boolean} [props.embedded] 是否嵌入页签
 * @param {string} props.title
 * @param {{icon:React.ReactNode, label:string, onClick:() => void}} [props.add] 独立打开时返回栏右侧的新增
 * @param {React.ReactNode} [props.footer]
 */
export default function ListShell({ embedded, title, add, footer, children }) {
  const searching = useListSearch()
  // 搜索二级页：返回栏固定为「搜索」，不放新增；批量栏照常吸底
  if (searching) return <SubPage title="搜索" footer={footer}>{children}</SubPage>
  if (!embedded) {
    const right = add ? <Button fill="none" size="small" aria-label={add.label} onClick={add.onClick} style={{ fontSize: 22 }}>{add.icon}</Button> : null
    return <SubPage title={title} right={right} footer={footer}>{children}</SubPage>
  }
  return (
    <>
      {children}
      {footer && <div className={`${barStyles.footer} ${styles.footer}`}>{footer}</div>}
    </>
  )
}
