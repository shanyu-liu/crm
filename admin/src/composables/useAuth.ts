import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/store/modules/user'
import { useCommon } from '@/composables/useCommon'
import type { AppRouteRecord } from '@/types/router'

type AuthItem = NonNullable<AppRouteRecord['meta']['authList']>[number]

/**
 * 按钮权限（前后端模式通用）
 * 用法：
 * const { hasAuth } = useAuth()
 * hasAuth('add') // 检查是否拥有新增权限
 */
export const useAuth = () => {
  const route = useRoute()
  const { isFrontendMode } = useCommon()
  // store 在调用时取：模块顶层取会在 app.use(pinia) 之前求值（页面模块被提前 import 时即抛 no active Pinia）
  const { buttons, isSuperAdmin } = storeToRefs(useUserStore())

  // 后端路由 meta 配置的权限列表（例如：[{ authMark: 'add' }]），随路由切换实时取
  const backendAuthList = computed<AuthItem[]>(() =>
    Array.isArray(route.meta.authList) ? (route.meta.authList as AuthItem[]) : []
  )

  /**
   * 检查是否拥有某权限标识（前后端模式通用）
   * 超级管理员恒有全部权限；前端模式读登录人按角色实时计算的按钮权限（store 响应式，切换账号即生效）
   * @param auth 权限标识
   * @returns 是否有权限
   */
  const hasAuth = (auth: string): boolean => {
    if (isSuperAdmin.value) return true

    // 前端模式
    if (isFrontendMode.value) {
      return buttons.value.includes(auth)
    }

    // 后端模式
    return backendAuthList.value.some((item) => item?.authMark === auth)
  }

  return {
    hasAuth
  }
}
