/**
 * ListSearchContext - 列表搜索二级页上下文（与工作台「写跟进 · 选择对象」一致）：
 * 搜索页把来源列表组件包在 Provider 里原样复用（卡片、点进详情都不变），结果就地显示在搜索页；
 * 外壳换成「搜索」返回栏，头部换成「搜索框 + 搜索按钮」，未提交搜索词时列表不发请求
 */
import { createContext, useContext } from 'react'

/** 值为 null：普通列表页；为 { keyword, setKeyword }：在搜索二级页内 */
export const ListSearchContext = createContext(null)

/** 搜索二级页状态；普通列表页返回 null */
export function useListSearch() {
  return useContext(ListSearchContext)
}

/**
 * 列表的搜索词：普通列表页恒为空（搜索只在二级页进行），搜索二级页取已提交的搜索词
 * @returns {string}
 */
export function useListKeyword() {
  return useListSearch()?.keyword || ''
}