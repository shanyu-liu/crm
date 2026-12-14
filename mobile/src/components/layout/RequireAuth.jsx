/**
 * 路由守卫：未登录跳转登录页，登录后回到原页面
 */
import { Navigate, useLocation } from 'react-router-dom'
import { useUser } from '@/store/userContext'

export default function RequireAuth({ children }) {
  const { token } = useUser()
  const location = useLocation()
  if (token) return children
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}
