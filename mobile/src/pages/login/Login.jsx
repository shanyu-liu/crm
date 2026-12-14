/**
 * Login - 登录页
 * 使用 CRM 后台账号登录，登录后回到跳转前的页面
 */
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Toast } from 'antd-mobile'
import Icon from '@/components/common/Icon'
import { useUser } from '@/store/userContext'
import styles from './Login.module.css'

/** 登录后回跳地址：只接受站内路径，拒绝 //host、/\host 这类协议相对地址 */
function safeFrom(from) {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) return '/'
  return from
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useUser()
  // 与 Web 端一致：预填默认账号
  const [account, setAccount] = useState('admin')
  const [password, setPassword] = useState('123456')
  const [loading, setLoading] = useState(false)

  // 提交登录；错误提示由请求层统一弹出
  const onSubmit = async (e) => {
    e.preventDefault()
    if (!account.trim()) return Toast.show({ content: '请输入账号', icon: 'fail' })
    if (!password) return Toast.show({ content: '请输入密码', icon: 'fail' })
    setLoading(true)
    try {
      await login(account.trim(), password)
      Toast.show({ content: '登录成功', icon: 'success' })
      navigate(safeFrom(location.state?.from), { replace: true })
    } catch (err) {
      // 请求层错误已提示；业务层抛出的错误（如未取到令牌）在此提示
      if (err?.message && !err.code && !err.isAxiosError) Toast.show({ content: err.message, icon: 'fail' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      {/* 品牌区：原型 .lgin .logo / h1 / .sub */}
      <header className={styles.header}>
        <div className={styles.logo} aria-hidden="true"><Icon name="briefcase" /></div>
        <h1 className={styles.title}>CRM 移动办公</h1>
        <p className={styles.subtitle}>线索 · 商机 · 客户 · 拜访</p>
      </header>

      {/* 登录卡：原型 .lgin .box，贴底 */}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>账号登录</h2>
        <p className={styles.cardDesc}>请使用 CRM 后台账号登录</p>

        <form onSubmit={onSubmit} className={styles.form}>
          <label className={styles.srOnly} htmlFor="login-account">账号</label>
          <div className={styles.inputWrap}>
            <Icon name="user" />
            <input
              id="login-account"
              className={styles.input}
              type="text"
              placeholder="请输入账号"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              autoComplete="username"
            />
          </div>

          <label className={styles.srOnly} htmlFor="login-password">密码</label>
          <div className={styles.inputWrap}>
            <Icon name="lock" />
            <input
              id="login-password"
              className={styles.input}
              type="password"
              placeholder="请输入密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {loading ? (
              <span className={styles.loadingWrap}>
                <span className={styles.spinner} />
                登录中...
              </span>
            ) : (
              <>
                <Icon name="send" />
                登 录
              </>
            )}
          </button>
        </form>
        <p className={styles.defaultAccount}>默认账号：admin / 123456</p>
      </section>
    </div>
  )
}