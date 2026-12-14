/**
 * Profile - 我的：当前登录人信息 + 退出登录
 * 按用户意见去掉底部「我的」页签，改为从工作台顶部用户名进入的二级页
 */
import { useNavigate } from 'react-router-dom'
import { Dialog } from 'antd-mobile'
import SubPage from '@/components/layout/SubPage'
import Icon from '@/components/common/Icon'
import { useUser } from '@/store/userContext'
import styles from './Profile.module.css'

export default function Profile() {
  const navigate = useNavigate()
  const { profile, logout } = useUser()
  const name = profile?.name || '-'
  const username = profile?.username || '-'
  const dept = profile?.dept || '-'

  // 退出登录需确认
  const onLogout = async () => {
    const ok = await Dialog.confirm({ content: '确定退出登录吗？' })
    if (!ok) return
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <SubPage title="我的">
      <div className={styles.page}>
        {/* 头部卡：原型 .mhead，渐变底 + 半透明头像 */}
        <section className={styles.mhead}>
          <div className={styles.avatar} aria-hidden="true">{name.charAt(0)}</div>
          <div className={styles.info}>
            <p className={styles.name}>{name}</p>
            <p className={styles.meta}>{username} · {dept}</p>
            {profile?.isAdmin && <span className={styles.role}>超级管理员</span>}
          </div>
        </section>

        {/* 账号信息：原型 .group + .mrow */}
        <section className={styles.group}>
          <h2 className={styles.groupTitle}>账号信息</h2>
          <div className={styles.row}>
            <span className={`${styles.icon} ${styles.blue}`}><Icon name="user" /></span>
            登录账号
            <span className={styles.rowValue}>{username}</span>
          </div>
          <div className={styles.row}>
            <span className={`${styles.icon} ${styles.cyan}`}><Icon name="building" /></span>
            所属部门
            <span className={styles.rowValue}>{dept}</span>
          </div>
        </section>

        {/* 退出登录：原型 .mrow.danger */}
        <section className={styles.group}>
          <button type="button" className={`${styles.row} ${styles.logoutRow}`} onClick={onLogout}>
            <span className={styles.icon}><Icon name="logout" /></span>
            退出登录
          </button>
        </section>
      </div>
    </SubPage>
  )
}