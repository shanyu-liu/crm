/**
 * 登录账号绑定的人员档案启用状态查询：organization.ts 加载时注入，auth.ts 登录时读取。
 * 单独成模块且不 import 任何模块：放在 auth.ts 里时，一旦出现 auth → … → organization → auth 的引用环，
 * organization 顶层注入会早于 auth 的 let 声明执行（TDZ 报错）；无依赖的模块不会处在环中，任何引用方执行前它都已求值完毕
 */

let accountActiveResolver: ((personId: number) => boolean) | null = null

/**
 * 注入人员档案启用状态查询，供登录时判断账号是否已停用
 * @param resolver 按档案编号返回是否启用；档案已被删除时应返回 false（按停用拦下登录）
 */
export function registerAccountActiveResolver(resolver: (personId: number) => boolean) {
  accountActiveResolver = resolver
}

/**
 * 账号绑定的人员档案是否启用；尚未注入查询时视为启用
 *
 * 前提：mock 入口已加载 organization.ts（admin 的 mock/index.ts 静态引入了它，路由可用时注入必已完成）。
 * 只引入 auth/captcha 而不引入 organization 的入口（如单测）会跳过档案停用判断，只剩账号自身状态一道检查
 * @param personId 人员档案编号
 * @returns 是否启用
 */
export function isAccountActive(personId: number): boolean {
  return !accountActiveResolver || accountActiveResolver(personId)
}
