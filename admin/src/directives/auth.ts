import { router } from '@/router'
import { useUserStore } from '@/store/modules/user'
import { App, Directive, DirectiveBinding } from 'vue'

/**
 * 权限指令（前后端模式通用）
 * 超级管理员恒显示；前端模式读登录人按角色计算的按钮权限，后端模式读当前路由 meta.authList
 * 用法：
 * <ElButton v-auth="'add'">按钮</ElButton>
 */

interface AuthBinding extends DirectiveBinding {
  value: string
}

/** 是否前端控制模式（指令不在组件 setup 内执行，直接读环境变量，不走 useCommon） */
const IS_FRONTEND_MODE = import.meta.env.VITE_ACCESS_MODE === 'frontend'

function hasAuthMark(mark: string): boolean {
  const userStore = useUserStore()
  if (userStore.isSuperAdmin) return true
  if (IS_FRONTEND_MODE) return userStore.buttons.includes(mark)

  // 后端模式：当前路由的权限列表
  const authList = (router.currentRoute.value.meta.authList as Array<{ authMark: string }>) || []
  return authList.some((item) => item.authMark === mark)
}

function checkAuthPermission(el: HTMLElement, binding: AuthBinding): void {
  // 检查是否有对应的权限标识
  const hasPermission = hasAuthMark(binding.value)

  // 如果没有权限，移除元素
  if (!hasPermission) {
    removeElement(el)
  }
}

function removeElement(el: HTMLElement): void {
  if (el.parentNode) {
    el.parentNode.removeChild(el)
  }
}

const authDirective: Directive = {
  mounted: checkAuthPermission,
  updated: checkAuthPermission
}

export function setupAuthDirective(app: App): void {
  app.directive('auth', authDirective)
}
