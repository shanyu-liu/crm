/**
 * MainLayout - 底部四页签主布局：工作台 / 线索 / 商机 / 客户（「我的」改为从工作台顶部用户名进入）
 * 切回某个页签时恢复它上次的子视图（如 商机 停在「公海池」）
 */
import { useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import Icon from '@/components/common/Icon'
import styles from './MainLayout.module.css'

const LAST_SEARCH = 'crm_mobile_tab_search_'

// 页签与图标按原型 TABS 顺序
const tabs = [
  { key: '/', title: '工作台', icon: 'home' },
  { key: '/clues', title: '线索', icon: 'flag' },
  { key: '/opportunities', title: '商机', icon: 'chart' },
  { key: '/customers', title: '客户', icon: 'briefcase' }
]

export default function MainLayout() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const activeKey = tabs.slice(1).find((t) => pathname.startsWith(t.key))?.key || '/'
  // 记住每个页签最后的查询参数（本次会话内），切回时恢复
  useEffect(() => {
    if (search) sessionStorage.setItem(`${LAST_SEARCH}${activeKey}`, search)
    else sessionStorage.removeItem(`${LAST_SEARCH}${activeKey}`)
  }, [activeKey, search])
  const lastSearchOf = (key) => sessionStorage.getItem(`${LAST_SEARCH}${key}`) || ''

  return (
    <div className={styles.layout}>
      <main className={styles.content}>
        <Outlet />
      </main>
      <nav className={styles.tabbar} aria-label="主导航">
        {tabs.map((tab) => {
          const on = tab.key === activeKey
          return (
            <button
              key={tab.key}
              type="button"
              className={on ? `${styles.tab} ${styles.tabOn}` : styles.tab}
              aria-current={on ? 'page' : undefined}
              onClick={() => navigate(tab.key + lastSearchOf(tab.key))}
            >
              <Icon name={tab.icon} className={styles.tabIcon} />
              <span>{tab.title}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}