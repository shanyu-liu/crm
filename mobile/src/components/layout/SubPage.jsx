/**
 * SubPage - 二级页面骨架：顶部返回栏 + 可滚动内容区 + 可选底部操作栏
 * onBack 返回 false 时拦截返回（如表单有未提交内容需确认）
 */
import { NavBar } from 'antd-mobile'
import { useNavigate } from 'react-router-dom'
import styles from './SubPage.module.css'

/**
 * @param {object} props
 * @param {string} props.title 页面标题
 * @param {React.ReactNode} [props.right] 返回栏右侧内容
 * @param {React.ReactNode} [props.footer] 底部固定操作区
 * @param {() => boolean|Promise<boolean>|void} [props.onBack] 返回前回调
 * @param {React.Ref} [props.scrollRef] 内容滚动容器 ref（列表滚动加载用）
 */
export default function SubPage({ title, right, footer, onBack, scrollRef, children }) {
  const navigate = useNavigate()

  // 返回：没有历史记录时回工作台
  const handleBack = async () => {
    if (onBack && (await onBack()) === false) return
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <NavBar onBack={handleBack} right={right}>
          {title}
        </NavBar>
      </header>
      <main className={styles.body} ref={scrollRef}>
        {children}
      </main>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </div>
  )
}
