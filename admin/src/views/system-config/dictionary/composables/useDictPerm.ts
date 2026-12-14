/**
 * 字典侧按钮权限：字典项 / 枚举映射 / 位置配置等弹窗被数据字典页与页面字段编排页复用，
 * 按组件创建时所属页面取对应权限前缀，两页使用同一组动作词（见 menus.system.ts 的 B17 块）
 */
import { useRoute } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

/** 页面字段编排页的路由名；数据字典页跳转、FieldPlacementDialog 的 canGoLayout 判断与跳转统一引用此常量 */
export const FIELD_LAYOUT_ROUTE = 'DictFieldLayout'

/**
 * 返回按所在页判断按钮权限的 can(action)。
 * 超管由 hasAuth 恒放行；接口写操作另由 apiPerms 守卫兜底
 */
export function useDictPerm() {
  const route = useRoute()
  const { hasAuth } = useAuth()
  // 前缀在 setup 时按所属页定死：两页均 keepAlive，组件实例始终只属于创建它的那一页；
  // 若跟随当前路由取前缀，停用页残留在 body 上的弹窗会按另一页的权限显示按钮
  const prefix =
    route.name === FIELD_LAYOUT_ROUTE ? 'system:dict-field-layout' : 'system:dictionary'
  const can = (action: string) => hasAuth(`${prefix}:${action}`)
  return { can }
}
