import request from '@/utils/http'
// 类型从 dictionary 引入并用 import type：编译期擦除，避免与 dictionary.ts
// 对本模块的 re-export 构成运行时循环依赖
import type { DictOption } from './dictionary'

/** 枚举映射可选字典查询参数 */
export interface DictEnumOptionsParams {
  /** 传 1 时连同已停用、无启用项的字典一起返回（编辑旧映射时回显名称用） */
  all?: number
}

/**
 * 获取枚举映射可选的上级 / 下级字典
 * 包含：有启用项的启用枚举字典，以及未配置枚举字典、按自身 dictCode 挂项的字段字典
 * GET /admin/sys/dict/enum/options
 */
export function getDictEnumOptions(params?: DictEnumOptionsParams) {
  return request.get<DictOption[]>({
    url: '/admin/sys/dict/enum/options',
    params
  })
}
