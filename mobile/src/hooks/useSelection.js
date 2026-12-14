/**
 * useSelection - 列表多选：长按进入多选模式，点卡片切换勾选，退出时清空
 */
import { useCallback, useState } from 'react'

export function useSelection() {
  const [active, setActive] = useState(false)
  const [selected, setSelected] = useState(() => new Map())

  /** 长按：未进入多选时进入并勾选该条；已在多选中则切换该条（不清空已选） */
  const start = useCallback((item) => {
    setActive(true)
    setSelected((prev) => {
      if (!active) return new Map([[item.id, item]])
      const next = new Map(prev)
      if (next.has(item.id)) next.delete(item.id)
      else next.set(item.id, item)
      return next
    })
  }, [active])

  /** 切换某条勾选 */
  const toggle = useCallback((item) => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(item.id)) next.delete(item.id)
      else next.set(item.id, item)
      return next
    })
  }, [])

  /** 进入多选（不预先勾选） */
  const enter = useCallback(() => {
    setActive(true)
    setSelected(new Map())
  }, [])

  /** 退出多选 */
  const exit = useCallback(() => {
    setActive(false)
    setSelected(new Map())
  }, [])

  return { active, selected, count: selected.size, items: [...selected.values()], start, enter, toggle, exit, has: (id) => selected.has(id) }
}
